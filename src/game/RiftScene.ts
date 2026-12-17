import Phaser from 'phaser';
import { audioFx } from '../systems/audioFx';
import { skillsCatalog } from '../systems/contentLoader';
import { ELEMENTAL_FUSION_RECIPES, WEAPON_EVOLUTION_RECIPES } from '../systems/saveSystem';
import type {
  AssistSquadId,
  ComputedHeroStats,
  DamageBreakdownEntry,
  ElementType,
  SkillDefinition,
  StageDefinition,
} from '../types/game';

export interface BannerAlertPayload {
  kind: 'elite' | 'boss' | 'phase' | 'shrine';
  title: string;
  subtitle: string;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  xp: number;
  xpToNext: number;
  level: number;
  kills: number;
  elapsedSec: number;
  riftClosurePct: number;
  bossActive: boolean;
  bossName: string;
  bossHpPct: number;
  bossShieldPct: number;
  bossStaggered: boolean;
  bossPhase: 1 | 2;
  shrineState: 'none' | 'igniting' | 'trial';
  shrineFlamesLit: number;
  shrineTrialSec: number;
  dashReadyPct: number;
  assistReadyPct: number;
  assistActiveSec: number;
  bonusCredits: number;
  dashUnlocked: boolean;
  assistUnlocked: boolean;
  eliteSurgeActive: boolean;
  eliteSurgeRemaining: number;
  activeSkills: Record<string, number>;
  evolvedSkills: string[];
  fusedSkills: string[];
  killStreak: number;
  overdriveSec: number;
  rerollsLeft: number;
}

export interface ArenaBridge {
  stage: StageDefinition;
  heroStats: ComputedHeroStats;
  arenaImageUrl: string;
  spriteUrls?: {
    hero: string;
    isabella: string;
    crawler: string;
    stalker: string;
    wisp: string;
    brute: string;
    elena: string;
    pillar: string;
    crate: string;
    vfxCombat?: string;
  };
  activeAssistId: AssistSquadId;
  assistCooldownMs: number;
  assistActiveDurationMs?: number;
  assistDamageMult?: number;
  maxRerolls?: number;
  isFirstStage1Run: boolean;
  shouldTriggerAwakeFinisher?: boolean;
  devQuickAwakeBoss?: boolean;
  devGodMode?: boolean;
  batterySaver?: boolean;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onLevelUpChoices: (choices: Array<{ skill: SkillDefinition; nextLevel: number }>) => void;
  onAssistActivated: (assistId: AssistSquadId, fromTutorial?: boolean) => void;
  onDashTutorialPrompt: () => void;
  onAssistTutorialPrompt: () => void;
  onWeaponEvolved: (evolutionName: string) => void;
  onAwakePrompt?: (bossName: string) => void;
  onRiftSealedBanner?: (active: boolean) => void;
  onBannerAlert?: (alert: BannerAlertPayload) => void;
  onRunFinished: (result: {
    victory: boolean;
    elapsedSec: number;
    kills: number;
    levelReached: number;
    riftClosurePct: number;
    killsByType: Record<string, number>;
    bonusCredits: number;
    damageBreakdown: DamageBreakdownEntry[];
  }) => void;
}

const CHUNK_SIZE = 540;
const DASH_COOLDOWN_MS = 2200;
const DASH_DURATION_MS = 220;

const ENEMY_WEAKNESS_MAP: Record<string, ElementType> = {
  crawler: 'Fire',
  stalker: 'Water',
  void_wisp: 'Wind',
  brute: 'Earth',
};

const ELEMENT_HEX_COLOR: Record<ElementType, number> = {
  Physical: 0x38bdf8,
  Fire: 0xf97316,
  Water: 0x38bdf8,
  Earth: 0xd97706,
  Wind: 0x34d399,
};

const ELEMENT_TEXT_COLOR: Record<ElementType, string> = {
  Physical: '#e2e8f0',
  Fire: '#fb923c',
  Water: '#38bdf8',
  Earth: '#fbbf24',
  Wind: '#34d399',
};

interface ActiveHazardZone {
  kind: 'cinder' | 'magma' | 'frost_tempest' | 'inferno_cyclone' | 'steam' | 'sandstorm';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  lifeMs: number;
  maxLifeMs: number;
  tickTimerMs: number;
  tickIntervalMs: number;
  damage: number;
  elementA: ElementType;
  elementB?: ElementType;
  isFusion: boolean;
  spinAngle: number;
}

interface ActiveWaterWave {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  width: number;
  lifeMs: number;
  damage: number;
  hitIds: Set<Phaser.Physics.Arcade.Sprite>;
}

interface ActiveGaleBoomerang {
  x: number;
  y: number;
  startX: number;
  startY: number;
  dirX: number;
  dirY: number;
  speed: number;
  maxDist: number;
  returning: boolean;
  spinAngle: number;
  lifeMs: number;
  damage: number;
  hitOutIds: Set<Phaser.Physics.Arcade.Sprite>;
  hitBackIds: Set<Phaser.Physics.Arcade.Sprite>;
  tickMs?: number;
}

interface ActiveBlightOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  lifeMs: number;
  damage: number;
  variant?: 'orb' | 'elena_wave';
  angle?: number;
}

interface ActiveRiftShrine {
  chunkKey: string;
  x: number;
  y: number;
  state: 'idle' | 'igniting' | 'trial' | 'completed';
  chargeProgress: number; // 0..5
  litCount: number; // 0..5
  trialLeftMs: number;
  trialMaxMs: number;
  trialElites: Phaser.Physics.Arcade.Sprite[];
  pulsePhase: number;
}

export class RiftScene extends Phaser.Scene {
  private bridge!: ArenaBridge;
  private player!: Phaser.Physics.Arcade.Sprite;
  private enemies!: Phaser.Physics.Arcade.Group;
  private daggers!: Phaser.Physics.Arcade.Group;
  private xpGems!: Phaser.Physics.Arcade.Group;
  private pillars!: Phaser.Physics.Arcade.Group;
  private crates!: Phaser.Physics.Arcade.Group;
  private pickups!: Phaser.Physics.Arcade.Group;

  private arenaFloorTile: Phaser.GameObjects.TileSprite | null = null;
  private shadowGraphics!: Phaser.GameObjects.Graphics;
  private hpBarGraphics!: Phaser.GameObjects.Graphics;
  private orbitGraphics!: Phaser.GameObjects.Graphics;
  private fxGraphics!: Phaser.GameObjects.Graphics;
  private joyGraphics!: Phaser.GameObjects.Graphics;

  // Infinite deterministic chunk streaming pools (flat mobile RAM usage)
  private runSeed = 1337;
  private lastChunkX = Number.NaN;
  private lastChunkY = Number.NaN;
  private activeChunkPillars: Map<string, Phaser.Physics.Arcade.Sprite[]> = new Map();
  private activeChunkCrates: Map<string, Phaser.Physics.Arcade.Sprite> = new Map();
  private brokenCrateChunks: Set<string> = new Set();
  private activeChunkShrines: Map<string, ActiveRiftShrine> = new Map();
  private completedShrineChunks: Set<string> = new Set();
  private activeTrialShrine: ActiveRiftShrine | null = null;

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;
  private pressedKeys: Set<string> = new Set();
  private winKeyDownHandler: ((e: KeyboardEvent) => void) | null = null;
  private winKeyUpHandler: ((e: KeyboardEvent) => void) | null = null;
  private winBlurHandler: (() => void) | null = null;

  private joyActive = false;
  private joyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private joyDx = 0;
  private joyDy = 0;
  private curVelX = 0;
  private curVelY = 0;
  private footDustTimerMs = 0;
  private facingX = 1;
  private facingY = 0;
  private heroBaseScaleX = 1;
  private heroBaseScaleY = 1;
  private heroAttackAnimUntilMs = 0;
  private usingHeroSheet = false;
  private devGodMode = false;

  // Dash & 3-Stage Sequenced Tag-In Assist Companion state
  private dashUnlocked = true;
  private dashTutorialTriggered = false;
  private dashTutorialVanguardSpawned = false;
  private dashTutorialAwaitingTap = false;
  private lastTapAtMs = -1000;
  private lastTapX = 0;
  private lastTapY = 0;
  private pressStartMs = 0;
  private dashCooldownLeftMs = 0;
  private dashTimeLeftMs = 0;
  private dashDirX = 1;
  private dashDirY = 0;
  private dashGhostTimerMs = 0;
  private assistUnlocked = true;
  private assistCooldownTotalMs = 36000;
  private assistCooldownLeftMs = 0;
  private assistActiveLeftMs = 0;
  private assistCutInFrozen = false;
  private pendingAssistLaunch: { id: AssistSquadId; fromTutorial: boolean } | null = null;
  private assistFallbackTimeoutId: number | null = null;
  private assistCompanion: Phaser.Physics.Arcade.Sprite | null = null;
  private assistCompanionId: AssistSquadId = 'isabella_brooks';
  private assistCompanionAttackCdMs = 0;
  private assistCompanionAnimUntilMs = 0;
  private assistCompanionBaseScaleX = 1;
  private assistCompanionBaseScaleY = 1;
  private assistTutorialTriggered = false;
  private assistTutorialAwaitingTap = false;
  private eliteSurgeSiegeActive = false;
  private eliteReinforceTimerMs = -1;
  private eliteCrossBarrageTimerMs = -1;
  private siegeForceTriggerTimerMs = -1;

  // Mid-stage Vanguard Elite Supply Pod state
  private midEliteSpawned = false;
  private midEliteSprite: Phaser.Physics.Arcade.Sprite | null = null;
  private midEliteSlamTimerMs = 2600;

  // Run combat state
  private hp = 100;
  private maxHp = 100;
  private baseAttack = 16;
  private moveSpeed = 185;
  private critChance = 8;

  private xp = 0;
  private xpToNext = 24;
  private level = 1;
  private kills = 0;
  private killsByType: Record<string, number> = {};
  private bonusCredits = 0;
  private magnetActiveUntilMs = 0;
  private hitStopLeftMs = 0;
  private lastHitStopAtMs = 0;
  private elapsedMs = 0;
  private riftClosurePct = 0;
  private runEnded = false;
  private riftSealFinaleActive = false;
  private killStreak = 0;
  private killStreakDecayMs = 0;
  private overdriveLeftMs = 0;
  private rerollsLeft = 2;
  private lastOfferedSkillIds: string[] = [];
  private damageBySource: Record<string, number> = {};
  private lowFpsMode = false;
  private batterySaver = false;
  private fpsSampleMs = 0;
  private fpsFrames = 0;

  private skillLevels: Record<string, number> = { dual_daggers: 1 };
  private evolvedSkills: Set<string> = new Set();
  private fusedSkills: Set<string> = new Set();
  private daggerTimerMs = 0;
  private novaTimerMs = 0;
  private arcTimerMs = 0;
  private fanTimerMs = 0;
  private emberTimerMs = 0;
  private seismicTimerMs = 0;
  private tidalTimerMs = 0;
  private galeTimerMs = 0;
  private magmaTimerMs = 0;
  private steamTimerMs = 0;
  private thunderTimerMs = 0;
  private sandTimerMs = 0;
  private frostTempestTimerMs = 0;
  private infernoCycloneTimerMs = 0;
  private quakeTsunamiTimerMs = 0;
  private activeHazards: ActiveHazardZone[] = [];
  private activeWaves: ActiveWaterWave[] = [];
  private activeBoomerangs: ActiveGaleBoomerang[] = [];
  private activeBlightOrbs: ActiveBlightOrb[] = [];

  private spawnTimerMs = 0;
  private regenTimerMs = 0;
  private orbitAngle = 0;
  private hudSyncTimerMs = 0;
  private playerInvulnMs = 0;
  private activeDamageTexts = 0;
  public showDamageNumbers = true;
  private lastShakeAtMs = 0;

  private isBossStage = false;
  private bossSpawned = false;
  private eliteSurgeTriggered = false;
  private eliteSurgeTotal = 0;
  private eliteSurgeKilled = 0;
  private bossSprite: Phaser.Physics.Arcade.Sprite | null = null;
  private bossMaxHp = 520;
  private bossAbilityTimerMs = 2400;
  private bossPatternToggle = false;
  private bossPatternIndex = 0;
  private bossPausedMoveMs = 0;
  private bossShieldHp = 0;
  private bossShieldMaxHp = 0;
  private bossShieldBroken = false;
  private bossStaggerUntilMs = 0;
  private bossPhase: 1 | 2 = 1;
  private bossPhaseTransitionUntilMs = 0;
  private overdriveGhostTimerMs = 0;
  private handSparkTimerMs = 0;

  // Interactive AWAKE Boss Finisher state
  private awakeSequenceActive = false;
  private awakeAwaitingTap = false;
  private awakeBossTarget: Phaser.Physics.Arcade.Sprite | null = null;
  private awakeOverlayRect: Phaser.GameObjects.Rectangle | null = null;
  private awakeRingObjects: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super({ key: 'RiftScene' });
  }

  public preload(): void {
    this.bridge = this.registry.get('bridge') as ArenaBridge;
    if (this.bridge?.arenaImageUrl) {
      this.load.image('arena_floor', this.bridge.arenaImageUrl);
    }
    const sprites = this.bridge?.spriteUrls;
    if (sprites) {
      const sheetCfg = { frameWidth: 160, frameHeight: 160 };
      this.load.spritesheet('sprite_hero_real', sprites.hero, sheetCfg);
      if (sprites.isabella) {
        this.load.spritesheet('sprite_isabella_real', sprites.isabella, sheetCfg);
      }
      this.load.spritesheet('sprite_crawler_real', sprites.crawler, sheetCfg);
      this.load.spritesheet('sprite_stalker_real', sprites.stalker, sheetCfg);
      this.load.spritesheet('sprite_wisp_real', sprites.wisp, sheetCfg);
      this.load.spritesheet('sprite_brute_real', sprites.brute, sheetCfg);
      this.load.spritesheet('sprite_elena_real', sprites.elena, sheetCfg);
      if (sprites.pillar) {
        this.load.image('prop_pillar_real', sprites.pillar);
      }
      if (sprites.crate) {
        this.load.image('prop_crate_real', sprites.crate);
      }
      if (sprites.vfxCombat) {
        this.load.spritesheet('vfx_combat_sheet', sprites.vfxCombat, {
          frameWidth: 128,
          frameHeight: 128,
        });
      }
    }
  }

  public create(): void {
    this.bridge = this.registry.get('bridge') as ArenaBridge;
    const stats = this.bridge.heroStats;

    this.maxHp = stats.maxHp;
    this.hp = stats.maxHp;
    this.baseAttack = stats.attack;
    this.moveSpeed = stats.moveSpeed;
    this.critChance = stats.critChance;

    this.xp = 0;
    this.xpToNext = 24;
    this.level = 1;
    this.kills = 0;
    this.killsByType = {};
    this.bonusCredits = 0;
    this.magnetActiveUntilMs = 0;
    this.runSeed = Math.floor(Math.random() * 99999) + 17;
    this.lastChunkX = Number.NaN;
    this.lastChunkY = Number.NaN;
    this.activeChunkPillars = new Map();
    this.activeChunkCrates = new Map();
    this.brokenCrateChunks = new Set();
    this.activeChunkShrines = new Map();
    this.completedShrineChunks = new Set();
    this.activeTrialShrine = null;
    this.hitStopLeftMs = 0;
    this.lastHitStopAtMs = 0;
    this.curVelX = 0;
    this.curVelY = 0;
    this.footDustTimerMs = 0;
    this.elapsedMs = 0;
    this.riftClosurePct = 0;
    this.runEnded = false;
    this.riftSealFinaleActive = false;
    this.killStreak = 0;
    this.killStreakDecayMs = 0;
    this.overdriveLeftMs = 0;
    this.overdriveGhostTimerMs = 0;
    this.handSparkTimerMs = 0;
    this.rerollsLeft = this.bridge.maxRerolls ?? 2;
    this.lastOfferedSkillIds = [];
    this.damageBySource = {};
    this.batterySaver = Boolean(this.bridge.batterySaver);
    this.lowFpsMode = this.batterySaver;
    this.fpsSampleMs = 0;
    this.fpsFrames = 0;
    this.isBossStage = Boolean(this.bridge.stage.isMidBoss || this.bridge.stage.isChapterBoss);
    this.bossSpawned = false;
    this.eliteSurgeTriggered = false;
    this.eliteSurgeTotal = 0;
    this.eliteSurgeKilled = 0;
    this.bossSprite = null;
    this.bossAbilityTimerMs = 2600;
    this.bossPatternToggle = false;
    this.bossPatternIndex = 0;
    this.bossPausedMoveMs = 0;
    this.bossShieldHp = 0;
    this.bossShieldMaxHp = 0;
    this.bossShieldBroken = false;
    this.bossStaggerUntilMs = 0;
    this.bossPhase = 1;
    this.bossPhaseTransitionUntilMs = 0;
    this.midEliteSpawned = false;
    this.midEliteSprite = null;
    this.midEliteSlamTimerMs = 2600;
    this.lastShakeAtMs = 0;
    this.heroAttackAnimUntilMs = 0;
    const firstStage1 = Boolean(this.bridge.isFirstStage1Run);
    this.dashUnlocked = !firstStage1;
    this.dashTutorialTriggered = false;
    this.dashTutorialVanguardSpawned = false;
    this.dashTutorialAwaitingTap = false;
    this.dashCooldownLeftMs = 0;
    this.dashTimeLeftMs = 0;
    this.assistUnlocked = !firstStage1;
    this.assistCooldownTotalMs = Math.max(15000, this.bridge.assistCooldownMs || 36000);
    this.assistCooldownLeftMs = 0;
    this.assistActiveLeftMs = 0;
    this.assistCutInFrozen = false;
    this.devGodMode = Boolean(this.bridge.devGodMode);
    this.pendingAssistLaunch = null;
    if (this.assistFallbackTimeoutId !== null) {
      window.clearTimeout(this.assistFallbackTimeoutId);
      this.assistFallbackTimeoutId = null;
    }
    this.assistCompanion = null;
    this.assistCompanionAttackCdMs = 0;
    this.assistCompanionAnimUntilMs = 0;
    this.assistTutorialTriggered = false;
    this.assistTutorialAwaitingTap = false;
    this.eliteSurgeSiegeActive = false;
    this.eliteReinforceTimerMs = -1;
    this.eliteCrossBarrageTimerMs = -1;
    this.siegeForceTriggerTimerMs = -1;
    this.skillLevels = { dual_daggers: 1 };
    this.evolvedSkills = new Set();
    this.fusedSkills = new Set();
    this.emberTimerMs = 0;
    this.seismicTimerMs = 0;
    this.tidalTimerMs = 0;
    this.galeTimerMs = 0;
    this.magmaTimerMs = 0;
    this.steamTimerMs = 0;
    this.thunderTimerMs = 0;
    this.sandTimerMs = 0;
    this.frostTempestTimerMs = 0;
    this.infernoCycloneTimerMs = 0;
    this.quakeTsunamiTimerMs = 0;
    this.activeHazards = [];
    this.activeWaves = [];
    this.activeBoomerangs = [];
    this.activeBlightOrbs = [];

    this.buildProceduralTextures();
    this.createSpriteAnimations();
    this.buildArenaFloor();

    this.usingHeroSheet = this.textures.exists('sprite_hero_real');
    const heroTexKey = this.usingHeroSheet ? 'sprite_hero_real' : 'hero_tex';
    this.player = this.physics.add.sprite(0, 0, heroTexKey, 0);
    this.player.setDepth(10);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    if (this.usingHeroSheet) {
      this.player.setDisplaySize(66, 66);
      this.heroBaseScaleX = this.player.scaleX;
      this.heroBaseScaleY = this.player.scaleY;
      body.setCircle(36, 44, 48);
    } else {
      this.heroBaseScaleX = 1;
      this.heroBaseScaleY = 1;
      body.setCircle(14, 8, 8);
    }

    // True Infinite Roaming Camera (No world walls or boss arena lock)
    this.cameras.main.startFollow(this.player, true, 0.14, 0.14);

    this.enemies = this.physics.add.group({
      classType: Phaser.Physics.Arcade.Sprite,
      maxSize: 135,
      runChildUpdate: false,
    });
    this.daggers = this.physics.add.group({
      classType: Phaser.Physics.Arcade.Sprite,
      maxSize: 135,
      runChildUpdate: false,
    });
    this.xpGems = this.physics.add.group({
      classType: Phaser.Physics.Arcade.Sprite,
      maxSize: 185,
      runChildUpdate: false,
    });
    this.pillars = this.physics.add.group({
      classType: Phaser.Physics.Arcade.Sprite,
      maxSize: 120,
      immovable: true,
      runChildUpdate: false,
    });
    this.crates = this.physics.add.group({
      classType: Phaser.Physics.Arcade.Sprite,
      maxSize: 18,
      runChildUpdate: false,
    });
    this.pickups = this.physics.add.group({
      classType: Phaser.Physics.Arcade.Sprite,
      maxSize: 22,
      runChildUpdate: false,
    });

    this.updateStreamingChunks();

    this.shadowGraphics = this.add.graphics().setDepth(4);
    this.fxGraphics = this.add.graphics().setDepth(7);
    this.orbitGraphics = this.add.graphics().setDepth(11);
    this.hpBarGraphics = this.add.graphics().setDepth(15);
    this.joyGraphics = this.add.graphics().setDepth(50).setScrollFactor(0);

    // Tactical Sanctum Breach cover: blocks Hero, Enemies, and line-of-sight thrown Daggers!
    this.physics.add.collider(this.player, this.pillars);
    this.physics.add.collider(this.enemies, this.pillars);
    this.physics.add.overlap(
      this.daggers,
      this.pillars,
      this.handleDaggerHitWall as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );

    this.physics.add.overlap(
      this.daggers,
      this.enemies,
      this.handleDaggerHitEnemy as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );

    this.physics.add.overlap(
      this.daggers,
      this.crates,
      this.handleDaggerHitCrate as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );

    this.physics.add.overlap(
      this.player,
      this.pickups,
      this.handlePlayerTouchPickup as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );

    this.physics.add.overlap(
      this.player,
      this.enemies,
      this.handlePlayerTouchEnemy as Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
      undefined,
      this
    );

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W, false),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A, false),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S, false),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D, false),
      };
    }

    // Rock-solid native window keyboard tracking so WASD/Arrows/Space/E work across every stage & modal transition
    this.pressedKeys.clear();
    const detachWindowKeys = () => {
      if (this.winKeyDownHandler) {
        window.removeEventListener('keydown', this.winKeyDownHandler);
        this.winKeyDownHandler = null;
      }
      if (this.winKeyUpHandler) {
        window.removeEventListener('keyup', this.winKeyUpHandler);
        this.winKeyUpHandler = null;
      }
      if (this.winBlurHandler) {
        window.removeEventListener('blur', this.winBlurHandler);
        this.winBlurHandler = null;
      }
      this.pressedKeys.clear();
    };
    detachWindowKeys();

    this.winKeyDownHandler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const code = e.code;
      const key = e.key.toLowerCase();
      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        this.pressedKeys.add(code);
        if (code.startsWith('Arrow')) e.preventDefault();
      }
      if (key === 'w' || key === 'a' || key === 's' || key === 'd') {
        this.pressedKeys.add(`key_${key}`);
      }

      if (
        this.runEnded ||
        this.scene.isPaused() ||
        this.assistCutInFrozen ||
        this.riftSealFinaleActive ||
        this.awakeSequenceActive
      ) {
        return;
      }

      if ((code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') && !e.repeat) {
        if (!this.dashTutorialAwaitingTap) {
          e.preventDefault();
          this.triggerDash();
        }
      } else if ((code === 'KeyE' || key === 'e') && !e.repeat) {
        if (!this.assistTutorialAwaitingTap) {
          this.triggerSquadAssist();
        }
      }
    };

    this.winKeyUpHandler = (e: KeyboardEvent) => {
      this.pressedKeys.delete(e.code);
      this.pressedKeys.delete(`key_${e.key.toLowerCase()}`);
    };

    this.winBlurHandler = () => {
      this.pressedKeys.clear();
    };

    window.addEventListener('keydown', this.winKeyDownHandler);
    window.addEventListener('keyup', this.winKeyUpHandler);
    window.addEventListener('blur', this.winBlurHandler);
    this.events.once('shutdown', detachWindowKeys);
    this.events.once('destroy', detachWindowKeys);

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.runEnded) return;
      // Double-tap = dash toward the tapped spot, so the whole game works with one thumb
      const sinceTap = this.time.now - this.lastTapAtMs;
      if (sinceTap < 300 && Math.hypot(pointer.x - this.lastTapX, pointer.y - this.lastTapY) < 70) {
        this.lastTapAtMs = -1000;
        this.triggerDash(pointer.worldX - this.player.x, pointer.worldY - this.player.y);
      }
      this.pressStartMs = this.time.now;
      this.joyActive = true;
      this.joyPointerId = pointer.id;
      this.joyOriginX = pointer.x;
      this.joyOriginY = pointer.y;
      this.joyDx = 0;
      this.joyDy = 0;
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.joyActive || pointer.id !== this.joyPointerId) return;
      const dx = pointer.x - this.joyOriginX;
      const dy = pointer.y - this.joyOriginY;
      const dist = Math.hypot(dx, dy);
      const maxR = 46;
      if (dist > 4) {
        const clamped = Math.min(dist, maxR) / maxR;
        this.joyDx = (dx / dist) * clamped;
        this.joyDy = (dy / dist) * clamped;
      } else {
        this.joyDx = 0;
        this.joyDy = 0;
      }
    });

    const releaseJoy = (pointer: Phaser.Input.Pointer) => {
      if (pointer.id !== this.joyPointerId) return;
      // Only short, still touches count as a tap; drags are movement
      const moved = Math.hypot(pointer.x - this.joyOriginX, pointer.y - this.joyOriginY);
      if (this.time.now - this.pressStartMs < 220 && moved < 14) {
        this.lastTapAtMs = this.time.now;
        this.lastTapX = pointer.x;
        this.lastTapY = pointer.y;
      }
      this.joyActive = false;
      this.joyPointerId = null;
      this.joyDx = 0;
      this.joyDy = 0;
    };

    this.input.on('pointerup', releaseJoy);
    this.input.on('pointerupoutside', releaseJoy);

    if (this.bridge.devQuickAwakeBoss && this.isBossStage) {
      this.riftClosurePct = 82;
      this.spawnStageBoss();
      const spawnedBoss = this.bossSprite as Phaser.Physics.Arcade.Sprite | null;
      if (spawnedBoss) {
        spawnedBoss.setData('hp', Math.max(36, Math.round(this.bossMaxHp * 0.1)));
      }
    }

    this.emitHud();
  }

  public setDevGodMode(enabled: boolean): void {
    this.devGodMode = enabled;
  }

  public setBatterySaver(enabled: boolean): void {
    this.batterySaver = enabled;
    this.lowFpsMode = enabled;
  }

  public clearPressedKeys(): void {
    this.pressedKeys.clear();
    this.joyActive = false;
    this.joyDx = 0;
    this.joyDy = 0;
    this.joyGraphics?.clear();
  }

  public triggerDash(aimX?: number, aimY?: number): void {
    if (this.runEnded) return;
    const fromTutorial = this.dashTutorialAwaitingTap;
    if (!this.dashUnlocked && !fromTutorial) return;
    if (this.scene.isPaused() && !fromTutorial) return;
    if (!fromTutorial && (this.dashCooldownLeftMs > 0 || this.dashTimeLeftMs > 0)) return;

    if (fromTutorial) {
      this.dashTutorialAwaitingTap = false;
      this.dashUnlocked = true;
      this.dashCooldownLeftMs = 0;
      this.dashTimeLeftMs = 0;
      this.scene.resume();
    }

    this.dashCooldownLeftMs = DASH_COOLDOWN_MS;
    this.dashTimeLeftMs = DASH_DURATION_MS;
    this.dashGhostTimerMs = 0;
    this.playerInvulnMs = Math.max(this.playerInvulnMs, DASH_DURATION_MS + (fromTutorial ? 220 : 90));

    if (aimX !== undefined && aimY !== undefined && Math.hypot(aimX, aimY) > 12) {
      this.facingX = aimX;
      this.facingY = aimY;
    }
    const len = Math.hypot(this.facingX, this.facingY) || 1;
    this.dashDirX = this.facingX / len;
    this.dashDirY = this.facingY / len;

    audioFx.dash();
    this.spawnDashBurst(this.player.x, this.player.y);
    this.emitHud();
  }

  public triggerSquadAssist(): void {
    if (this.runEnded || this.assistCutInFrozen || this.pendingAssistLaunch) return;
    const fromTutorial = this.assistTutorialAwaitingTap;
    if (!this.assistUnlocked && !fromTutorial) return;
    if (this.scene.isPaused() && !fromTutorial) return;
    if (!fromTutorial && (this.assistCooldownLeftMs > 0 || this.assistActiveLeftMs > 0)) return;

    if (fromTutorial) {
      this.assistTutorialAwaitingTap = false;
      this.assistUnlocked = true;
      this.scene.resume();
    }

    const assistId = this.bridge.activeAssistId ?? 'isabella_brooks';

    // Stage 1: Freeze arena action cleanly while the anime Cut-In plays
    this.assistCutInFrozen = true;
    this.pendingAssistLaunch = { id: assistId, fromTutorial };
    this.joyActive = false;
    this.joyDx = 0;
    this.joyDy = 0;
    this.joyGraphics.clear();
    const pBody = this.player.body as Phaser.Physics.Arcade.Body | null;
    pBody?.setVelocity(0, 0);
    this.physics.world.pause();
    this.playerInvulnMs = Math.max(this.playerInvulnMs, 2200);

    this.bridge.onAssistActivated(assistId, fromTutorial);

    // Safety fallback in case UI Cut-In callback is delayed
    if (this.assistFallbackTimeoutId !== null) {
      window.clearTimeout(this.assistFallbackTimeoutId);
    }
    this.assistFallbackTimeoutId = window.setTimeout(() => {
      this.onAssistCutInComplete();
    }, fromTutorial ? 1500 : 1250);

    this.emitHud();
  }

  public onAssistCutInComplete(): void {
    if (!this.pendingAssistLaunch || this.runEnded) return;
    if (this.assistFallbackTimeoutId !== null) {
      window.clearTimeout(this.assistFallbackTimeoutId);
      this.assistFallbackTimeoutId = null;
    }

    const { id, fromTutorial } = this.pendingAssistLaunch;
    this.pendingAssistLaunch = null;
    this.assistCutInFrozen = false;
    this.physics.world.resume();

    // Stage 2: Tag-In Drop beside Hero, brief dramatic landing beat, THEN signature ultimate impact
    this.assistCooldownLeftMs = 0;
    this.assistActiveLeftMs = this.bridge.assistActiveDurationMs ?? 9500;
    this.playerInvulnMs = Math.max(this.playerInvulnMs, 1500);

    this.spawnAssistCompanion(id);
    this.emitHud();

    this.time.delayedCall(180, () => {
      if (!this.runEnded) {
        this.executeAssistUltimateCleave(id, fromTutorial);
      }
    });
  }

  private executeAssistUltimateCleave(assistId: AssistSquadId, fromTutorial: boolean): void {
    const isElena = assistId === 'elena_voss';
    const element: ElementType = isElena ? 'Wind' : 'Fire';
    const anchorX = this.assistCompanion?.active ? this.assistCompanion.x : this.player.x;
    const anchorY = this.assistCompanion?.active ? this.assistCompanion.y : this.player.y;

    if (this.assistCompanion?.active) {
      const atkKey = isElena ? 'elena_attack' : 'isabella_attack';
      if (this.anims.exists(atkKey)) {
        this.assistCompanion.anims.play(atkKey, true);
      }
      this.assistCompanionAnimUntilMs = this.elapsedMs + 360;
    }

    audioFx.assistVoice(assistId);
    audioFx.assistSlash(isElena);
    this.triggerMicroShake(260, 0.013, true);
    this.cameras.main.flash(
      240,
      isElena ? 220 : 250,
      isElena ? 255 : 105,
      isElena ? 235 : 70,
      false
    );

    // Full-screen visible signature blade cleave VFX centered on the dropped companion
    const slash = this.add.graphics().setDepth(23);
    if (!isElena) {
      // Isabella Brooks (Fire): blazing crimson-flame & gold diagonal katana cleave arc
      slash.lineStyle(28, 0xf43f5e, 0.36);
      slash.lineBetween(anchorX - 330, anchorY + 135, anchorX + 330, anchorY - 135);
      slash.lineStyle(14, 0xf97316, 0.9);
      slash.lineBetween(anchorX - 320, anchorY + 125, anchorX + 320, anchorY - 125);
      slash.lineStyle(5, 0xfffbeb, 1);
      slash.lineBetween(anchorX - 305, anchorY + 115, anchorX + 305, anchorY - 115);

      const fireRing = this.add.circle(anchorX, anchorY, 22, 0xf97316, 0.25).setDepth(22);
      fireRing.setStrokeStyle(4, 0xfbbf24, 0.95);
      this.tweens.add({
        targets: fireRing,
        radius: 230,
        alpha: 0,
        duration: 360,
        onComplete: () => fireRing.destroy(),
      });

      for (let i = 0; i < 20; i++) {
        const t = i / 19 - 0.5;
        const sx = anchorX + t * 540;
        const sy = anchorY - t * 210;
        const ember = this.add
          .rectangle(sx, sy, 12, 3.5, i % 2 === 0 ? 0xfbbf24 : 0xf97316, 0.95)
          .setRotation(-0.36 + (Math.random() - 0.5) * 0.4)
          .setDepth(24);
        this.tweens.add({
          targets: ember,
          x: sx + (Math.random() - 0.5) * 100,
          y: sy + (Math.random() - 0.5) * 100,
          alpha: 0,
          scaleX: 2.3,
          duration: 420 + Math.random() * 180,
          onComplete: () => ember.destroy(),
        });
      }
    } else {
      // Elena Voss (Wind): blazing emerald-silver & royal-gold twin longsword X-cleave
      slash.lineStyle(24, 0x34d399, 0.34);
      slash.lineBetween(anchorX - 310, anchorY - 195, anchorX + 310, anchorY + 195);
      slash.lineBetween(anchorX - 310, anchorY + 195, anchorX + 310, anchorY - 195);
      slash.lineStyle(11, 0xf8fafc, 0.96);
      slash.lineBetween(anchorX - 295, anchorY - 185, anchorX + 295, anchorY + 185);
      slash.lineBetween(anchorX - 295, anchorY + 185, anchorX + 295, anchorY - 185);
      slash.lineStyle(4, 0xfde68a, 1);
      slash.lineBetween(anchorX - 280, anchorY - 175, anchorX + 280, anchorY + 175);
      slash.lineBetween(anchorX - 280, anchorY + 175, anchorX + 280, anchorY - 175);

      const galeRing = this.add.circle(anchorX, anchorY, 24, 0x34d399, 0.2).setDepth(22);
      galeRing.setStrokeStyle(4, 0xfde68a, 0.95);
      this.tweens.add({
        targets: galeRing,
        radius: 255,
        alpha: 0,
        duration: 380,
        onComplete: () => galeRing.destroy(),
      });

      for (let i = 0; i < 24; i++) {
        const angle = (Math.PI * 2 * i) / 24;
        const dist = 95 + Math.random() * 170;
        const shard = this.add
          .rectangle(anchorX, anchorY, 13, 3, i % 2 === 0 ? 0xf8fafc : 0x34d399, 0.95)
          .setRotation(angle)
          .setDepth(24);
        this.tweens.add({
          targets: shard,
          x: anchorX + Math.cos(angle) * dist,
          y: anchorY + Math.sin(angle) * dist,
          alpha: 0,
          scaleX: 1.9,
          duration: 440 + Math.random() * 180,
          onComplete: () => shard.destroy(),
        });
      }
    }
    this.tweens.add({
      targets: slash,
      alpha: 0,
      duration: 500,
      onComplete: () => slash.destroy(),
    });

    // Shatter nearby supply crates caught in the ultimate cleave
    const crates = [...(this.crates.getChildren() as Phaser.Physics.Arcade.Sprite[])];
    for (const crate of crates) {
      if (!crate.active) continue;
      if (Phaser.Math.Distance.Between(anchorX, anchorY, crate.x, crate.y) <= 300) {
        this.damageSupplyCrate(crate, 2);
      }
    }

    // Apply elemental Assist ultimate opening damage & stun
    const enemies = [...(this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[])];
    for (const enemy of enemies) {
      if (!enemy.active) continue;
      const isBoss = Boolean(enemy.getData('isBoss'));
      const isElite = Boolean(enemy.getData('isEliteSurge') || enemy.getData('isMidElitePod'));
      const maxEnemyHp = (enemy.getData('maxHp') as number) || 60;
      const curEnemyHp = (enemy.getData('hp') as number) || 30;
      const assistMult = this.bridge.assistDamageMult ?? 1;

      if (!isBoss && !isElite) {
        this.damageEnemy(enemy, curEnemyHp + 999, element, true, 'squad_assist');
      } else if (isElite) {
        const basePct = assistId === 'isabella_brooks' ? 0.45 : 0.62;
        const pct = Math.min(0.95, basePct * assistMult);
        if (assistId === 'isabella_brooks') {
          enemy.setData('stunUntilMs', this.elapsedMs + 1500);
        }
        this.damageEnemy(enemy, Math.round(maxEnemyHp * pct), element, true, 'squad_assist');
      } else if (isBoss) {
        const basePct = assistId === 'isabella_brooks' ? 0.12 : 0.16;
        const pct = Math.min(0.24, basePct * assistMult);
        if (assistId === 'isabella_brooks') {
          enemy.setData('stunUntilMs', this.elapsedMs + 1350);
          this.bossPausedMoveMs = Math.max(this.bossPausedMoveMs, 1350);
        }
        this.damageEnemy(enemy, Math.round(maxEnemyHp * pct), element, true, 'squad_assist');
      }
    }

    // If Stage 1-1 first-time tutorial wave was triggered, finish sweep cleanly after letting player witness the strike!
    if (fromTutorial && !this.runEnded) {
      this.hp = Math.max(this.hp, Math.round(this.maxHp * 0.35));
      this.playerInvulnMs = 2400;
      this.time.delayedCall(1200, () => {
        if (!this.runEnded) {
          this.executeRiftSealFinish();
        }
      });
    }

    this.emitHud();
  }

  private spawnAssistCompanion(assistId: AssistSquadId): void {
    if (this.assistCompanion) {
      this.assistCompanion.destroy();
      this.assistCompanion = null;
    }

    const isElena = assistId === 'elena_voss';
    const realTex = isElena ? 'sprite_elena_real' : 'sprite_isabella_real';
    const hasReal = this.textures.exists(realTex);
    const tex = hasReal ? realTex : 'boss_elena_tex';

    const spawnX = this.player.x + (this.facingX >= 0 ? 54 : -54);
    const spawnY = this.player.y - 14;

    const comp = this.physics.add.sprite(spawnX, spawnY, tex, 0);
    comp.setDepth(11);

    if (hasReal) {
      comp.setDisplaySize(78, 78);
      this.assistCompanionBaseScaleX = comp.scaleX;
      this.assistCompanionBaseScaleY = comp.scaleY;
      const body = comp.body as Phaser.Physics.Arcade.Body;
      body.setCircle(36, 44, 48);
    } else {
      comp.setScale(1.0);
      this.assistCompanionBaseScaleX = 1.0;
      this.assistCompanionBaseScaleY = 1.0;
      const body = comp.body as Phaser.Physics.Arcade.Body;
      body.setCircle(18, 16, 16);
    }

    // Smooth pillar gliding for the summoned companion
    this.physics.add.collider(comp, this.pillars);

    this.assistCompanion = comp;
    this.assistCompanionId = assistId;
    this.assistCompanionAttackCdMs = 420;
    this.assistCompanionAnimUntilMs = this.elapsedMs + 340;

    const animKey = isElena ? 'elena_attack' : 'isabella_attack';
    if (hasReal && this.anims.exists(animKey)) {
      comp.anims.play(animKey, true);
    }

    // Radiant Tag-In arrival beam & landing ring
    const accent = isElena ? 0x34d399 : 0xf43f5e;
    const beam = this.add.rectangle(spawnX, spawnY - 120, 38, 280, accent, 0.62).setDepth(22);
    this.tweens.add({
      targets: beam,
      scaleX: 0.1,
      alpha: 0,
      duration: 340,
      ease: 'Cubic.easeOut',
      onComplete: () => beam.destroy(),
    });

    const ring = this.add.circle(spawnX, spawnY + 12, 16, accent, 0.3).setDepth(15);
    ring.setStrokeStyle(3, 0xfbbf24, 0.95);
    this.tweens.add({
      targets: ring,
      radius: 82,
      alpha: 0,
      duration: 360,
      onComplete: () => ring.destroy(),
    });
  }

  private updateAssistCompanion(dt: number): void {
    this.assistActiveLeftMs = Math.max(0, this.assistActiveLeftMs - dt);
    if (this.assistActiveLeftMs <= 0) {
      this.dismissAssistCompanion();
      return;
    }

    const comp = this.assistCompanion;
    if (!comp || !comp.active) return;

    const isElena = this.assistCompanionId === 'elena_voss';
    const walkKey = isElena ? 'elena_walk' : 'isabella_walk';
    const atkKey = isElena ? 'elena_attack' : 'isabella_attack';
    const body = comp.body as Phaser.Physics.Arcade.Body;

    this.assistCompanionAttackCdMs = Math.max(0, this.assistCompanionAttackCdMs - dt);

    // Pick nearest active enemy within 460px of companion (or near Hero)
    const enemies = this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];
    let best: Phaser.Physics.Arcade.Sprite | null = null;
    let bestDist = 480;
    for (const enemy of enemies) {
      if (!enemy.active) continue;
      const d = Phaser.Math.Distance.Between(comp.x, comp.y, enemy.x, enemy.y);
      if (d < bestDist) {
        bestDist = d;
        best = enemy;
      }
    }

    const isSwinging = this.elapsedMs < this.assistCompanionAnimUntilMs;

    if (best) {
      const dx = best.x - comp.x;
      const dy = best.y - comp.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (Math.abs(dx) > 5) {
        comp.setFlipX(dx < 0);
      }

      if (dist > 64) {
        const chaseSpd = 250;
        body.setVelocity((dx / dist) * chaseSpd, (dy / dist) * chaseSpd);
      } else {
        body.setVelocity((dx / dist) * 55, (dy / dist) * 55);
      }

      if (dist <= 104 && this.assistCompanionAttackCdMs <= 0) {
        this.assistCompanionAttackCdMs = 490;
        this.assistCompanionAnimUntilMs = this.elapsedMs + 270;
        if (this.anims.exists(atkKey)) {
          comp.anims.play(atkKey, true);
        }

        const slashAngle = Math.atan2(dy, dx);
        this.spawnCompanionSlashArc(comp.x, comp.y, slashAngle, isElena);
        audioFx.daggerThrow();

        const assistMult = this.bridge.assistDamageMult ?? 1;
        const cleaveDmg = this.getEffectiveAttack() * (isElena ? 1.55 : 1.4) * assistMult;
        const compElement: ElementType = isElena ? 'Wind' : 'Fire';

        for (const enemy of [...enemies]) {
          if (!enemy.active) continue;
          const ed = Phaser.Math.Distance.Between(comp.x, comp.y, enemy.x, enemy.y);
          if (ed <= 110) {
            this.damageEnemy(enemy, cleaveDmg, compElement, false, 'squad_assist');
          }
        }

        // Let companion shatter crates in slash reach too
        const crates = [...(this.crates.getChildren() as Phaser.Physics.Arcade.Sprite[])];
        for (const crate of crates) {
          if (!crate.active) continue;
          if (Phaser.Math.Distance.Between(comp.x, comp.y, crate.x, crate.y) <= 98) {
            this.damageSupplyCrate(crate, 1);
          }
        }
      } else if (!isSwinging && this.anims.exists(walkKey)) {
        comp.anims.play(walkKey, true);
      }
    } else {
      // Escort Hero smoothly when battlefield is clear
      const anchorX = this.player.x + (this.player.flipX ? 54 : -54);
      const anchorY = this.player.y - 10;
      const dx = anchorX - comp.x;
      const dy = anchorY - comp.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 28) {
        const spd = Math.min(250, dist * 4.5);
        body.setVelocity((dx / dist) * spd, (dy / dist) * spd);
        if (Math.abs(dx) > 4) comp.setFlipX(dx < 0);
        if (!isSwinging && this.anims.exists(walkKey)) {
          comp.anims.play(walkKey, true);
        }
      } else {
        body.setVelocity(0, 0);
        if (!isSwinging && comp.anims.isPlaying) {
          comp.anims.stop();
          comp.setFrame(0);
        }
      }
    }

    // Natural stride pulse while moving
    const speedMag = Math.hypot(body.velocity.x, body.velocity.y);
    if (speedMag > 16) {
      const bounce = Math.abs(Math.sin(this.elapsedMs * 0.015));
      comp.setScale(
        this.assistCompanionBaseScaleX * (1 + bounce * 0.04),
        this.assistCompanionBaseScaleY * (1 - bounce * 0.05)
      );
    } else {
      comp.setScale(this.assistCompanionBaseScaleX, this.assistCompanionBaseScaleY);
    }
  }

  private spawnCompanionSlashArc(x: number, y: number, angle: number, isElena: boolean): void {
    const sx = x + Math.cos(angle) * 26;
    const sy = y + Math.sin(angle) * 26;
    const g = this.add.graphics().setDepth(15);
    const outerColor = isElena ? 0xfbbf24 : 0xf43f5e;
    const coreColor = isElena ? 0xf8fafc : 0xfde68a;
    g.lineStyle(7, outerColor, 0.9);
    g.beginPath();
    g.arc(sx, sy, 38, angle - 1.05, angle + 1.05, false);
    g.strokePath();
    g.lineStyle(2.5, coreColor, 1);
    g.beginPath();
    g.arc(sx, sy, 35, angle - 0.82, angle + 0.82, false);
    g.strokePath();

    this.tweens.add({
      targets: g,
      alpha: 0,
      duration: 165,
      onComplete: () => g.destroy(),
    });
  }

  private dismissAssistCompanion(): void {
    const comp = this.assistCompanion;
    const isElena = this.assistCompanionId === 'elena_voss';
    if (comp && comp.active) {
      const cx = comp.x;
      const cy = comp.y;
      const accent = isElena ? 0xfde68a : 0xf43f5e;
      const beam = this.add.rectangle(cx, cy - 110, 28, 240, accent, 0.5).setDepth(22);
      this.tweens.add({
        targets: beam,
        scaleX: 0.05,
        alpha: 0,
        duration: 280,
        onComplete: () => beam.destroy(),
      });
      const ring = this.add.circle(cx, cy, 20, accent, 0.25).setDepth(15);
      ring.setStrokeStyle(2.5, 0xfbbf24, 0.9);
      this.tweens.add({
        targets: ring,
        radius: 62,
        alpha: 0,
        duration: 260,
        onComplete: () => ring.destroy(),
      });
      comp.destroy();
    }
    this.assistCompanion = null;
    this.assistActiveLeftMs = 0;
    // Start full cooldown strictly AFTER departure!
    this.assistCooldownLeftMs = this.assistCooldownTotalMs;
    this.emitHud();
  }

  public applyUpgradeSelection(skillId: string): void {
    const current = this.skillLevels[skillId] ?? 0;
    const def = skillsCatalog.find((s) => s.id === skillId);
    const maxLvl = def?.maxLevel ?? 5;
    const nextLvl = Math.min(maxLvl, current + 1);
    this.skillLevels[skillId] = nextLvl;

    if (skillId === 'vital_core') {
      const bonusHp = nextLvl === 1 ? 20 : nextLvl === 2 ? 28 : 38;
      const heal = nextLvl === 1 ? 20 : 25;
      this.maxHp += bonusHp;
      this.hp = Math.min(this.maxHp, this.hp + heal);
    }

    this.checkWeaponEvolutions();
    this.clearPressedKeys();
    this.emitHud();
    this.scene.resume();
  }

  private checkWeaponEvolutions(): void {
    for (const recipe of WEAPON_EVOLUTION_RECIPES) {
      if (this.evolvedSkills.has(recipe.baseSkillId)) continue;
      const weaponLvl = this.skillLevels[recipe.baseSkillId] ?? 0;
      const passiveLvl = this.skillLevels[recipe.pairedPassiveId] ?? 0;
      if (weaponLvl >= recipe.baseMaxLevel && passiveLvl >= 1) {
        this.evolvedSkills.add(recipe.baseSkillId);
        audioFx.levelUp();
        this.bridge.onWeaponEvolved(recipe.name);
      }
    }

    for (const fusion of ELEMENTAL_FUSION_RECIPES) {
      if (this.fusedSkills.has(fusion.id)) continue;
      const lvlA = this.skillLevels[fusion.skillAId] ?? 0;
      const lvlB = this.skillLevels[fusion.skillBId] ?? 0;
      if (lvlA >= 3 && lvlB >= 3) {
        this.fusedSkills.add(fusion.id);
        audioFx.levelUp();
        this.bridge.onWeaponEvolved(`Fusion · ${fusion.name}`);
      }
    }
  }

  private createSpriteAnimations(): void {
    // Hero uses upgraded 5-frame sheet: Frame 0 = Composed Standing Idle, [1,2] = Run, [3,4] = Attack
    if (this.textures.exists('sprite_hero_real')) {
      const heroTex = this.textures.get('sprite_hero_real');
      const totalHeroFrames = Math.max(4, heroTex.frameTotal - 1);
      const walkFrames = totalHeroFrames >= 5 ? [1, 2] : [0, 1];
      const atkFrames = totalHeroFrames >= 5 ? [3, 4] : [2, 3];
      if (!this.anims.exists('hero_walk')) {
        this.anims.create({
          key: 'hero_walk',
          frames: this.anims.generateFrameNumbers('sprite_hero_real', { frames: walkFrames }),
          frameRate: 8.5,
          repeat: -1,
        });
      }
      if (!this.anims.exists('hero_attack')) {
        this.anims.create({
          key: 'hero_attack',
          frames: this.anims.generateFrameNumbers('sprite_hero_real', { frames: atkFrames }),
          frameRate: 14,
          repeat: 0,
        });
      }
    }

    const defs: Array<{ key: string; tex: string; walkFps: number; atkFps: number }> = [
      { key: 'isabella', tex: 'sprite_isabella_real', walkFps: 9, atkFps: 13 },
      { key: 'crawler', tex: 'sprite_crawler_real', walkFps: 6, atkFps: 10 },
      { key: 'stalker', tex: 'sprite_stalker_real', walkFps: 8, atkFps: 11 },
      { key: 'wisp', tex: 'sprite_wisp_real', walkFps: 6, atkFps: 10 },
      { key: 'brute', tex: 'sprite_brute_real', walkFps: 5, atkFps: 8 },
      { key: 'elena', tex: 'sprite_elena_real', walkFps: 8, atkFps: 11 },
    ];

    for (const def of defs) {
      if (!this.textures.exists(def.tex)) continue;
      const walkKey = `${def.key}_walk`;
      const atkKey = `${def.key}_attack`;
      if (!this.anims.exists(walkKey)) {
        this.anims.create({
          key: walkKey,
          frames: this.anims.generateFrameNumbers(def.tex, { frames: [0, 1] }),
          frameRate: def.walkFps,
          repeat: -1,
        });
      }
      if (!this.anims.exists(atkKey)) {
        this.anims.create({
          key: atkKey,
          frames: this.anims.generateFrameNumbers(def.tex, { frames: [2, 3] }),
          frameRate: def.atkFps,
          repeat: 0,
        });
      }
    }
  }

  private chunkHash(cx: number, cy: number, salt: number): number {
    const h = Math.sin(cx * 127.1 + cy * 311.7 + this.runSeed * 0.13 + salt * 74.7) * 43758.5453123;
    return h - Math.floor(h);
  }

  private spawnWallBlock(
    x: number,
    y: number,
    hasWallTex: boolean
  ): Phaser.Physics.Arcade.Sprite | null {
    const wall = this.pillars.get() as Phaser.Physics.Arcade.Sprite | null;
    if (!wall) return null;
    wall.setTexture(hasWallTex ? 'prop_pillar_real' : 'pillar_fallback_tex');
    wall.enableBody(true, x, y, true, true);
    wall.setDepth(9);
    const pBody = wall.body as Phaser.Physics.Arcade.Body;
    pBody.setImmovable(true);
    pBody.moves = false;
    if (hasWallTex) {
      wall.setDisplaySize(68, 68);
      // Tight rectangular collision block inside 144x144 sprite so walls lock seamlessly with zero gaps
      pBody.setSize(108, 86, true);
    } else {
      wall.setScale(1);
      pBody.setSize(52, 44, true);
    }
    return wall;
  }

  private updateStreamingChunks(): void {
    const pcx = Math.floor(this.player.x / CHUNK_SIZE);
    const pcy = Math.floor(this.player.y / CHUNK_SIZE);
    if (pcx === this.lastChunkX && pcy === this.lastChunkY) return;
    this.lastChunkX = pcx;
    this.lastChunkY = pcy;

    // 1. Recycle wall formations & crates outside the active 5x5 neighborhood around Hero (flat mobile RAM!)
    for (const [key, blocks] of this.activeChunkPillars.entries()) {
      const [cx, cy] = key.split(',').map(Number);
      if (Math.abs(cx - pcx) > 2 || Math.abs(cy - pcy) > 2) {
        for (const block of blocks) {
          if (block.active) block.disableBody(true, true);
        }
        this.activeChunkPillars.delete(key);
      }
    }
    for (const [key, crate] of this.activeChunkCrates.entries()) {
      const [cx, cy] = key.split(',').map(Number);
      if (Math.abs(cx - pcx) > 2 || Math.abs(cy - pcy) > 2) {
        if (crate.active) crate.disableBody(true, true);
        this.activeChunkCrates.delete(key);
      }
    }
    for (const [key, shrine] of this.activeChunkShrines.entries()) {
      if (shrine.state === 'trial' || shrine.state === 'igniting') continue;
      const [cx, cy] = key.split(',').map(Number);
      if (Math.abs(cx - pcx) > 2 || Math.abs(cy - pcy) > 2) {
        this.activeChunkShrines.delete(key);
      }
    }

    const hasWallTex = this.textures.exists('prop_pillar_real');
    const STEP = 54;

    // 2. Deterministically stream Tactical Urban-Eden Wall Formations & 1-Entrance Risk-Reward Vault Alcoves
    for (let dx = -2; dx <= 2; dx++) {
      for (let dy = -2; dy <= 2; dy++) {
        const cx = pcx + dx;
        const cy = pcy + dy;
        const key = `${cx},${cy}`;

        if (cx === 0 && cy === 0) continue; // Keep starting plaza completely open
        if (this.activeChunkPillars.has(key)) continue;

        const inStartingSafeZone = Math.abs(cx) <= 1 && Math.abs(cy) <= 1;
        const roll = this.chunkHash(cx, cy, 11);
        const anchorX = cx * CHUNK_SIZE + 160 + this.chunkHash(cx, cy, 13) * (CHUNK_SIZE - 320);
        const anchorY = cy * CHUNK_SIZE + 160 + this.chunkHash(cx, cy, 17) * (CHUNK_SIZE - 320);

        const spawnedBlocks: Phaser.Physics.Arcade.Sprite[] = [];

        if (!inStartingSafeZone && roll < 0.24) {
          // TYPE 1: 1-Entrance Risk-Reward Vault Alcove (U-shaped 3-wall enclosure guarding a Supply Crate!)
          // Entering gives high-value loot, but walls block outward daggers & funnel enemies through the single opening.
          const dir = Math.floor(this.chunkHash(cx, cy, 23) * 4); // 0=South, 1=North, 2=East, 3=West entrance
          const offsets: Array<[number, number]> =
            dir === 0
              ? [
                  [-STEP, -STEP],
                  [0, -STEP],
                  [STEP, -STEP],
                  [-STEP, 0],
                  [STEP, 0],
                ]
              : dir === 1
              ? [
                  [-STEP, STEP],
                  [0, STEP],
                  [STEP, STEP],
                  [-STEP, 0],
                  [STEP, 0],
                ]
              : dir === 2
              ? [
                  [-STEP, -STEP],
                  [-STEP, 0],
                  [-STEP, STEP],
                  [0, -STEP],
                  [0, STEP],
                ]
              : [
                  [STEP, -STEP],
                  [STEP, 0],
                  [STEP, STEP],
                  [0, -STEP],
                  [0, STEP],
                ];

          for (const [ox, oy] of offsets) {
            const b = this.spawnWallBlock(anchorX + ox, anchorY + oy, hasWallTex);
            if (b) spawnedBlocks.push(b);
          }

          if (!this.brokenCrateChunks.has(key) && !this.activeChunkCrates.has(key)) {
            const crate = this.spawnSupplyCrate(anchorX, anchorY, key);
            if (crate) {
              this.activeChunkCrates.set(key, crate);
            }
          }
        } else if (roll < 0.48) {
          // TYPE 2: 3-Segment Fractured Plaza Barricade Wall (blocks Blight orbs & shapes real kiting lanes)
          const horizontal = this.chunkHash(cx, cy, 29) < 0.55;
          const offsets: Array<[number, number]> = horizontal
            ? [
                [-STEP, 0],
                [0, 0],
                [STEP, 0],
              ]
            : [
                [0, -STEP],
                [0, 0],
                [0, STEP],
              ];
          for (const [ox, oy] of offsets) {
            const b = this.spawnWallBlock(anchorX + ox, anchorY + oy, hasWallTex);
            if (b) spawnedBlocks.push(b);
          }
        } else if (roll < 0.68) {
          // TYPE 3: L-Shaped Ruined Street Corner (great for Hades-style corner jukes & splitting Zealot flankers)
          const flipX = this.chunkHash(cx, cy, 31) < 0.5 ? 1 : -1;
          const flipY = this.chunkHash(cx, cy, 33) < 0.5 ? 1 : -1;
          const offsets: Array<[number, number]> = [
            [0, 0],
            [STEP * flipX, 0],
            [0, STEP * flipY],
            [STEP * flipX * 2, 0],
          ];
          for (const [ox, oy] of offsets) {
            const b = this.spawnWallBlock(anchorX + ox, anchorY + oy, hasWallTex);
            if (b) spawnedBlocks.push(b);
          }
        } else if (
          !this.bridge.isFirstStage1Run &&
          !this.completedShrineChunks.has(key) &&
          !this.activeChunkShrines.has(key) &&
          !this.activeChunkCrates.has(key) &&
          this.chunkHash(cx, cy, 43) < 0.42
        ) {
          // TYPE 4: Procedural 5-Flame Rift Shrine (Risk/Reward Altar on open non-starting plaza chunks)
          this.activeChunkShrines.set(key, {
            chunkKey: key,
            x: anchorX,
            y: anchorY,
            state: 'idle',
            chargeProgress: 0,
            litCount: 0,
            trialLeftMs: 10000,
            trialMaxMs: 10000,
            trialElites: [],
            pulsePhase: this.chunkHash(cx, cy, 47) * Math.PI * 2,
          });
        } else if (
          !inStartingSafeZone &&
          !this.brokenCrateChunks.has(key) &&
          !this.activeChunkCrates.has(key) &&
          this.chunkHash(cx, cy, 37) < 0.14
        ) {
          // Rare exposed field supply case in open plaza chunks
          const crate = this.spawnSupplyCrate(anchorX, anchorY, key);
          if (crate) {
            this.activeChunkCrates.set(key, crate);
          }
        }

        if (spawnedBlocks.length > 0) {
          this.activeChunkPillars.set(key, spawnedBlocks);
        }
      }
    }
  }

  private spawnSupplyCrate(
    x: number,
    y: number,
    chunkKey?: string
  ): Phaser.Physics.Arcade.Sprite | null {
    const crate = this.crates.get() as Phaser.Physics.Arcade.Sprite | null;
    if (!crate) return null;
    const hasReal = this.textures.exists('prop_crate_real');
    crate.setTexture(hasReal ? 'prop_crate_real' : 'crate_fallback_tex');
    crate.enableBody(true, x, y, true, true);
    crate.setDepth(8);
    crate.clearTint();
    if (hasReal) {
      crate.setDisplaySize(54, 54);
      const body = crate.body as Phaser.Physics.Arcade.Body;
      body.setImmovable(true);
      body.setCircle(42, 22, 22);
    } else {
      const body = crate.body as Phaser.Physics.Arcade.Body;
      body.setImmovable(true);
      body.setCircle(18, 2, 2);
    }
    crate.setData('hp', 2);
    crate.setData('chunkKey', chunkKey ?? '');
    return crate;
  }

  private handleDaggerHitWall(
    daggerObj: Phaser.GameObjects.GameObject,
    _wallObj: Phaser.GameObjects.GameObject
  ): void {
    const dagger = daggerObj as Phaser.Physics.Arcade.Sprite;
    if (!dagger.active) return;
    this.spawnWallHitSpark(dagger.x, dagger.y, 0x38bdf8);
    audioFx.wallRicochet();
    dagger.disableBody(true, true);
  }

  private spawnWallHitSpark(x: number, y: number, color: number): void {
    const ring = this.add.circle(x, y, 4, color, 0.7).setDepth(14);
    this.tweens.add({
      targets: ring,
      scale: 2.6,
      alpha: 0,
      duration: 150,
      onComplete: () => ring.destroy(),
    });
  }

  private handleDaggerHitCrate(
    daggerObj: Phaser.GameObjects.GameObject,
    crateObj: Phaser.GameObjects.GameObject
  ): void {
    const dagger = daggerObj as Phaser.Physics.Arcade.Sprite;
    const crate = crateObj as Phaser.Physics.Arcade.Sprite;
    if (!dagger.active || !crate.active) return;

    const hitSet = dagger.getData('hitCrates') as Set<Phaser.Physics.Arcade.Sprite> | undefined;
    if (hitSet?.has(crate)) return;
    if (hitSet) {
      hitSet.add(crate);
    } else {
      dagger.setData('hitCrates', new Set([crate]));
    }
    this.damageSupplyCrate(crate, 1);
  }

  private damageSupplyCrate(crate: Phaser.Physics.Arcade.Sprite, dmg = 1): void {
    if (!crate.active || this.runEnded) return;
    const nextHp = ((crate.getData('hp') as number) || 1) - dmg;
    crate.setData('hp', nextHp);
    crate.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(70, () => {
      if (crate.active) {
        crate.clearTint();
        crate.setTintMode(Phaser.TintModes.MULTIPLY);
      }
    });
    audioFx.enemyHit();

    if (nextHp <= 0) {
      const cx = crate.x;
      const cy = crate.y;
      const chunkKey = crate.getData('chunkKey') as string;
      if (chunkKey) {
        this.brokenCrateChunks.add(chunkKey);
        this.activeChunkCrates.delete(chunkKey);
      }
      crate.disableBody(true, true);
      audioFx.critHit();
      this.spawnImpactSparks(cx, cy, true, 'Physical');
      this.spawnCrateDropPickup(cx, cy);
    }
  }

  private spawnCrateDropPickup(x: number, y: number): void {
    const pickup = this.pickups.get() as Phaser.Physics.Arcade.Sprite | null;
    if (!pickup) return;

    const needHeal = this.hp < this.maxHp * 0.72;
    const roll = Math.random();
    const kind: 'magnet' | 'medkit' | 'credits' =
      needHeal && roll < 0.45 ? 'medkit' : roll < 0.36 ? 'magnet' : roll < 0.68 ? 'credits' : 'medkit';

    const tex =
      kind === 'magnet'
        ? 'pickup_magnet_tex'
        : kind === 'medkit'
        ? 'pickup_medkit_tex'
        : 'pickup_credits_tex';

    pickup.setTexture(tex);
    pickup.enableBody(true, x, y, true, true);
    pickup.setDepth(9);
    pickup.setScale(0.3);
    pickup.setData('kind', kind);

    this.tweens.add({
      targets: pickup,
      scale: 1,
      y: y - 10,
      duration: 240,
      ease: 'Back.easeOut',
    });
  }

  private spawnSupplyPodPickup(x: number, y: number): void {
    const pickup = this.pickups.get() as Phaser.Physics.Arcade.Sprite | null;
    if (!pickup) return;
    pickup.setTexture('pickup_pod_tex');
    pickup.enableBody(true, x, y, true, true);
    pickup.setDepth(10);
    pickup.setScale(0.35);
    pickup.setData('kind', 'supply_pod');

    const flare = this.add.circle(x, y, 16, 0xfbbf24, 0.35).setDepth(16);
    flare.setStrokeStyle(3, 0x38bdf8, 1);
    this.tweens.add({
      targets: flare,
      radius: 90,
      alpha: 0,
      duration: 420,
      onComplete: () => flare.destroy(),
    });

    this.tweens.add({
      targets: pickup,
      scale: 1.15,
      y: y - 12,
      duration: 280,
      ease: 'Back.easeOut',
    });
  }

  private handlePlayerTouchPickup(
    _playerObj: Phaser.GameObjects.GameObject,
    pickupObj: Phaser.GameObjects.GameObject
  ): void {
    const pickup = pickupObj as Phaser.Physics.Arcade.Sprite;
    if (!pickup.active || this.runEnded) return;
    const kind =
      (pickup.getData('kind') as 'magnet' | 'medkit' | 'credits' | 'supply_pod') ?? 'credits';
    const px = pickup.x;
    const py = pickup.y;
    pickup.disableBody(true, true);

    if (kind === 'supply_pod') {
      const heal = Math.max(20, Math.round(this.maxHp * 0.25));
      this.hp = Math.min(this.maxHp, this.hp + heal);
      this.bonusCredits += 40;
      this.level += 1;
      audioFx.supplyPickup('supply_pod');
      this.spawnStatusPopup(px, py - 18, `AURA POD · +${heal} HP · +40 CR`, '#fbbf24');
      this.emitHud();
      this.presentUpgradeChoices();
      return;
    }

    if (kind === 'magnet') {
      this.magnetActiveUntilMs = this.elapsedMs + 3600;
      audioFx.supplyPickup('magnet');
      const wave = this.add.circle(this.player.x, this.player.y, 18, 0x38bdf8, 0.25).setDepth(16);
      wave.setStrokeStyle(3, 0x7dd3fc, 0.95);
      this.tweens.add({
        targets: wave,
        radius: 260,
        alpha: 0,
        duration: 380,
        onComplete: () => wave.destroy(),
      });
      this.spawnStatusPopup(px, py - 14, 'AURA MAGNET!', '#38bdf8');
    } else if (kind === 'medkit') {
      const heal = Math.max(20, Math.round(this.maxHp * 0.3));
      this.hp = Math.min(this.maxHp, this.hp + heal);
      audioFx.supplyPickup('medkit');
      this.spawnStatusPopup(px, py - 14, `+${heal} HP`, '#34d399');
    } else {
      const cr = 30;
      this.bonusCredits += cr;
      audioFx.xpPickup();
      this.spawnStatusPopup(px, py - 14, `+${cr} CR`, '#fbbf24');
    }
    this.emitHud();
  }

  private spawnStatusPopup(x: number, y: number, text: string, color: string): void {
    const label = this.add
      .text(x, y, text, {
        fontFamily: 'JetBrains Mono, monospace',
        fontSize: '13px',
        color,
        fontStyle: 'bold',
        stroke: '#090b10',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(22);

    this.tweens.add({
      targets: label,
      y: y - 34,
      alpha: 0,
      duration: 680,
      ease: 'Cubic.easeOut',
      onComplete: () => label.destroy(),
    });
  }

  private buildArenaFloor(): void {
    const texKey = this.textures.exists('arena_floor') ? 'arena_floor' : 'floor_grid_fallback';
    this.arenaFloorTile = this.add
      .tileSprite(210, this.scale.height / 2, 480, this.scale.height + 80, texKey)
      .setScrollFactor(0)
      .setTileScale(0.62)
      .setDepth(0)
      .setAlpha(1);
  }

  private buildProceduralTextures(): void {
    if (!this.textures.exists('hero_tex')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      // Tactical cloak shoulders & torso silhouette
      g.fillStyle(0x111827, 1);
      g.fillRoundedRect(6, 12, 32, 22, 10);
      g.lineStyle(2, 0xf59e0b, 0.95);
      g.strokeRoundedRect(6, 12, 32, 22, 10);
      // Hood & scarf
      g.fillStyle(0x090b10, 1);
      g.fillCircle(22, 20, 11);
      g.lineStyle(2, 0x38bdf8, 0.9);
      g.strokeCircle(22, 20, 11);
      // Focused cyan eyes
      g.fillStyle(0x38bdf8, 1);
      g.fillRect(17, 18, 3.5, 2.5);
      g.fillRect(24, 18, 3.5, 2.5);
      g.generateTexture('hero_tex', 44, 44);
      g.destroy();
    }

    if (!this.textures.exists('dagger_tex')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      // Luminous electric-cyan trail glow behind blade for crisp combat readability
      g.fillStyle(0x38bdf8, 0.35);
      g.fillEllipse(18, 9, 34, 14);
      // Razor silver-white top edge & electric cyan lower edge
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(37, 9, 10, 2, 16, 9);
      g.fillStyle(0x38bdf8, 1);
      g.fillTriangle(37, 9, 10, 16, 16, 9);
      // Golden hilt accent
      g.fillStyle(0xfbbf24, 1);
      g.fillRect(4, 7, 8, 4);
      g.generateTexture('dagger_tex', 38, 18);
      g.destroy();
    }

    if (!this.textures.exists('enemy_crawler')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      // Chitin carapace + claws
      g.fillStyle(0x33141f, 1);
      g.fillEllipse(17, 17, 22, 18);
      g.lineStyle(2, 0xf43f5e, 0.95);
      g.strokeEllipse(17, 17, 22, 18);
      g.fillStyle(0xfb7185, 1);
      g.fillTriangle(6, 8, 12, 12, 7, 15);
      g.fillTriangle(28, 8, 22, 12, 27, 15);
      g.fillStyle(0xfef08a, 1);
      g.fillCircle(14, 15, 2);
      g.fillCircle(20, 15, 2);
      g.generateTexture('enemy_crawler', 34, 34);
      g.destroy();
    }

    if (!this.textures.exists('enemy_stalker')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      // Razor-wing hunter silhouette
      g.fillStyle(0x27141a, 1);
      g.fillTriangle(18, 2, 33, 28, 18, 22);
      g.fillTriangle(18, 2, 3, 28, 18, 22);
      g.lineStyle(2, 0xf97316, 0.95);
      g.strokeTriangle(18, 2, 33, 28, 18, 22);
      g.strokeTriangle(18, 2, 3, 28, 18, 22);
      g.fillStyle(0xfde047, 1);
      g.fillCircle(18, 14, 2.8);
      g.generateTexture('enemy_stalker', 36, 32);
      g.destroy();
    }

    if (!this.textures.exists('enemy_wisp')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0x3b101b, 0.92);
      g.fillCircle(18, 18, 12);
      g.lineStyle(2.5, 0xfb7185, 1);
      g.strokeCircle(18, 18, 13);
      g.lineStyle(1.5, 0xf59e0b, 0.85);
      g.strokeCircle(18, 18, 7);
      g.fillStyle(0xfef08a, 1);
      g.fillCircle(18, 18, 4);
      g.generateTexture('enemy_wisp', 36, 36);
      g.destroy();
    }

    if (!this.textures.exists('enemy_brute')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0x380c17, 1);
      g.fillRoundedRect(6, 8, 46, 42, 16);
      g.lineStyle(3.5, 0xf43f5e, 1);
      g.strokeRoundedRect(6, 8, 46, 42, 16);
      g.fillStyle(0xf59e0b, 0.85);
      g.fillCircle(29, 29, 7);
      g.fillStyle(0xfecdd3, 1);
      g.fillCircle(21, 21, 3);
      g.fillCircle(37, 21, 3);
      g.generateTexture('enemy_brute', 58, 58);
      g.destroy();
    }

    if (!this.textures.exists('boss_alpha_tex')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      // Dread Crawler Alpha: spiked obsidian beast with glowing crimson chest core
      g.fillStyle(0x1f0910, 1);
      g.fillRoundedRect(10, 12, 56, 52, 20);
      g.lineStyle(4, 0xf43f5e, 1);
      g.strokeRoundedRect(10, 12, 56, 52, 20);
      // Horns / Claws
      g.fillStyle(0xfb7185, 1);
      g.fillTriangle(4, 16, 16, 20, 12, 30);
      g.fillTriangle(72, 16, 60, 20, 64, 30);
      // Glowing chest core
      g.fillStyle(0xef4444, 1);
      g.fillCircle(38, 40, 10);
      g.fillStyle(0xfef08a, 1);
      g.fillCircle(38, 40, 4);
      g.fillCircle(28, 26, 3.2);
      g.fillCircle(48, 26, 3.2);
      g.generateTexture('boss_alpha_tex', 76, 76);
      g.destroy();
    }

    if (!this.textures.exists('boss_elena_tex')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      // Elena Voss: Ivory-Silver & Royal-Gold Eden Knight silhouette with twin silver longswords
      g.lineStyle(2.5, 0xfbbf24, 0.9);
      g.strokeCircle(34, 34, 29);
      g.fillStyle(0xf8fafc, 1);
      g.fillRoundedRect(16, 14, 36, 40, 14);
      g.lineStyle(3, 0xd97706, 1);
      g.strokeRoundedRect(16, 14, 36, 40, 14);
      // Charcoal-silver ponytail crown + glowing corrupted red eyes in boss fight
      g.fillStyle(0x1e293b, 1);
      g.fillCircle(34, 22, 8);
      g.fillStyle(0xf43f5e, 1);
      g.fillRect(29, 23, 3.5, 2.5);
      g.fillRect(36, 23, 3.5, 2.5);
      // Twin full-length silver-steel longswords crossed gleam
      g.lineStyle(3, 0xe2e8f0, 1);
      g.lineBetween(8, 52, 60, 10);
      g.lineBetween(60, 52, 8, 10);
      g.generateTexture('boss_elena_tex', 68, 68);
      g.destroy();
    }

    if (!this.textures.exists('xp_gem_tex')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0x38bdf8, 1);
      g.fillTriangle(7, 0, 14, 7, 7, 14);
      g.fillStyle(0x0284c7, 1);
      g.fillTriangle(7, 0, 0, 7, 7, 14);
      g.generateTexture('xp_gem_tex', 14, 14);
      g.destroy();
    }

    if (!this.textures.exists('pillar_fallback_tex')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0x334155, 1);
      g.fillRoundedRect(8, 8, 48, 48, 10);
      g.lineStyle(3, 0x64748b, 0.9);
      g.strokeRoundedRect(8, 8, 48, 48, 10);
      g.lineStyle(2, 0x38bdf8, 0.55);
      g.strokeCircle(32, 32, 12);
      g.generateTexture('pillar_fallback_tex', 64, 64);
      g.destroy();
    }

    if (!this.textures.exists('crate_fallback_tex')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0x1e293b, 1);
      g.fillRoundedRect(4, 4, 32, 32, 6);
      g.lineStyle(2.5, 0xfbbf24, 0.95);
      g.strokeRoundedRect(4, 4, 32, 32, 6);
      g.lineStyle(2, 0x38bdf8, 0.85);
      g.lineBetween(10, 20, 30, 20);
      g.generateTexture('crate_fallback_tex', 40, 40);
      g.destroy();
    }

    if (!this.textures.exists('pickup_magnet_tex')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0x0ea5e9, 0.25);
      g.fillCircle(14, 14, 13);
      g.lineStyle(2.5, 0x38bdf8, 1);
      g.strokeCircle(14, 14, 11);
      g.fillStyle(0xe0f2fe, 1);
      g.fillCircle(14, 14, 5);
      g.generateTexture('pickup_magnet_tex', 28, 28);
      g.destroy();
    }

    if (!this.textures.exists('pickup_medkit_tex')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0x064e3b, 0.92);
      g.fillRoundedRect(3, 3, 22, 22, 6);
      g.lineStyle(2, 0x34d399, 1);
      g.strokeRoundedRect(3, 3, 22, 22, 6);
      g.fillStyle(0xecfdf5, 1);
      g.fillRect(11, 7, 6, 14);
      g.fillRect(7, 11, 14, 6);
      g.generateTexture('pickup_medkit_tex', 28, 28);
      g.destroy();
    }

    if (!this.textures.exists('pickup_credits_tex')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0x78350f, 0.9);
      g.fillCircle(14, 14, 11);
      g.lineStyle(2.5, 0xfbbf24, 1);
      g.strokeCircle(14, 14, 11);
      g.fillStyle(0xfef08a, 1);
      g.fillTriangle(14, 6, 20, 14, 14, 22);
      g.fillTriangle(14, 6, 8, 14, 14, 22);
      g.generateTexture('pickup_credits_tex', 28, 28);
      g.destroy();
    }

    if (!this.textures.exists('pickup_pod_tex')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0x0f172a, 0.95);
      g.fillRoundedRect(4, 4, 28, 28, 8);
      g.lineStyle(3, 0xfbbf24, 1);
      g.strokeRoundedRect(4, 4, 28, 28, 8);
      g.lineStyle(2, 0x38bdf8, 0.95);
      g.strokeCircle(18, 18, 8);
      g.fillStyle(0xe0f2fe, 1);
      g.fillCircle(18, 18, 4);
      g.generateTexture('pickup_pod_tex', 36, 36);
      g.destroy();
    }

    if (!this.textures.exists('floor_grid_fallback')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0x2c3645, 1);
      g.fillRect(0, 0, 64, 64);
      g.lineStyle(1, 0x3b485c, 0.6);
      g.strokeRect(0, 0, 64, 64);
      g.generateTexture('floor_grid_fallback', 64, 64);
      g.destroy();
    }
  }

  public update(_time: number, delta: number): void {
    if (
      this.runEnded ||
      this.awakeSequenceActive ||
      this.assistCutInFrozen ||
      this.riftSealFinaleActive
    ) {
      return;
    }
    const dt = Math.min(delta, 50);

    // Mobile rolling FPS guard & Battery Saver lock
    if (this.batterySaver) {
      this.lowFpsMode = true;
    } else {
      this.fpsSampleMs += delta;
      this.fpsFrames += 1;
      if (this.fpsSampleMs >= 1500) {
        const avgFps = (this.fpsFrames * 1000) / Math.max(1, this.fpsSampleMs);
        if (avgFps < 50) {
          this.lowFpsMode = true;
        } else if (avgFps >= 56) {
          this.lowFpsMode = false;
        }
        this.fpsSampleMs = 0;
        this.fpsFrames = 0;
      }
    }

    // Subtle micro hit-stop for punchy combat weight on crits (never blocks inputs)
    if (this.hitStopLeftMs > 0) {
      this.hitStopLeftMs = Math.max(0, this.hitStopLeftMs - dt);
      return;
    }

    this.elapsedMs += dt;
    if (this.playerInvulnMs > 0) this.playerInvulnMs -= dt;
    if (this.dashCooldownLeftMs > 0) this.dashCooldownLeftMs = Math.max(0, this.dashCooldownLeftMs - dt);
    if (this.overdriveLeftMs > 0) {
      this.overdriveLeftMs = Math.max(0, this.overdriveLeftMs - dt);
    } else if (this.killStreak > 0) {
      this.killStreakDecayMs -= dt;
      if (this.killStreakDecayMs <= 0) {
        this.killStreak = 0;
      }
    }
    if (this.assistActiveLeftMs > 0) {
      this.updateAssistCompanion(dt);
    } else if (this.assistCooldownLeftMs > 0) {
      this.assistCooldownLeftMs = Math.max(0, this.assistCooldownLeftMs - dt);
    }
    if (this.bossPausedMoveMs > 0) this.bossPausedMoveMs = Math.max(0, this.bossPausedMoveMs - dt);

    // Seamless infinite floor scroll + deterministic 5x5 chunk streaming
    if (this.arenaFloorTile) {
      this.arenaFloorTile.tilePositionX = this.cameras.main.scrollX / 0.62;
      this.arenaFloorTile.tilePositionY = this.cameras.main.scrollY / 0.62;
    }
    this.updateStreamingChunks();

    // Dash (Space/Shift) and Assist (E) are triggered instantaneously via native window keydown listener above.

    this.updateMovement(dt);
    this.drawJoystick();
    this.updateWaveSpawning(dt);
    this.updateEnemies(dt);
    this.updateRiftShrines(dt);
    this.drawContactShadows();
    this.drawEnemyHpBars();
    this.updateBossBehavior(dt);
    this.updateMidEliteBehavior(dt);
    this.updateWeaponsAndSkills(dt);
    this.updateElementalEntities(dt);
    this.updateDaggers(dt);
    this.updateXpGems(dt);
    this.updateRegen(dt);

    const elapsedSec = this.elapsedMs / 1000;
    const durationSec = this.bridge.stage.durationSec;

    // Stage 1-1 Mid-Run Vanguard Red-Zone Dash Tutorial (~34% Rift Closure or 28s):
    // Spawns a heavy Vanguard Brute that telegraphs a clear red circle under the player, then AURA unlocks DASH!
    if (
      this.bridge.isFirstStage1Run &&
      !this.dashTutorialVanguardSpawned &&
      !this.dashTutorialTriggered &&
      (this.riftClosurePct >= 34 || elapsedSec >= 28)
    ) {
      this.dashTutorialVanguardSpawned = true;
      this.spawnEnemy('brute', 1.15, 0.95, false, null, false);
      audioFx.bossAlert();
      this.castRedZoneSlam(this.player.x, this.player.y, 108, 22, 1180);
      this.time.delayedCall(420, () => {
        if (!this.runEnded && !this.dashTutorialTriggered && this.bridge.isFirstStage1Run) {
          this.triggerDashTutorialMoment();
        }
      });
    }

    // Mid-Stage Vanguard Elite + AURA Supply Pod on Stages 1-2+ (~48% Rift Closure)
    if (
      !this.bridge.isFirstStage1Run &&
      !this.midEliteSpawned &&
      this.riftClosurePct >= 48
    ) {
      this.midEliteSpawned = true;
      const elite = this.spawnEnemy('brute', 2.25, 1.04, false, null, false, undefined, true);
      this.midEliteSprite = elite;
      this.midEliteSlamTimerMs = 2400;
      audioFx.warningPing(false);
      audioFx.bossAlert();
      audioFx.setBossMusicIntensity(true);
      this.triggerMicroShake(150, 0.006, true);
      this.bridge.onBannerAlert?.({
        kind: 'elite',
        title: 'WARNING · SANCTUM WARDEN',
        subtitle: 'Defeat the Vanguard Elite for an AURA Supply Pod',
      });
      this.spawnStatusPopup(this.player.x, this.player.y - 44, 'SANCTUM WARDEN INBOUND!', '#fbbf24');
    }

    // Stage 1-1 First-Time Squad Assist Tutorial Siege Escalation (100% guaranteed rescue trigger):
    if (this.eliteReinforceTimerMs > 0) {
      this.eliteReinforceTimerMs -= dt;
      if (this.eliteReinforceTimerMs <= 0) {
        this.eliteReinforceTimerMs = -1;
        if (this.bridge.isFirstStage1Run && !this.assistTutorialTriggered && !this.runEnded) {
          for (let i = 0; i < 8; i++) {
            const ang = (Math.PI * 2 * i) / 8;
            this.spawnEnemy(i % 2 === 0 ? 'stalker' : 'crawler', 1.1, 1.45, false, null, false, {
              x: this.player.x + Math.cos(ang) * 195,
              y: this.player.y + Math.sin(ang) * 195,
            });
          }
          this.castRedZoneSlam(this.player.x, this.player.y, 130, 32, 820);
        }
      }
    }

    if (this.eliteCrossBarrageTimerMs > 0) {
      this.eliteCrossBarrageTimerMs -= dt;
      if (this.eliteCrossBarrageTimerMs <= 0) {
        this.eliteCrossBarrageTimerMs = -1;
        if (this.bridge.isFirstStage1Run && !this.assistTutorialTriggered && !this.runEnded) {
          const offsets = [
            { dx: 0, dy: 0 },
            { dx: -95, dy: 0 },
            { dx: 95, dy: 0 },
          ];
          for (const off of offsets) {
            this.castRedZoneSlam(this.player.x + off.dx, this.player.y + off.dy, 112, 38, 720);
          }
        }
      }
    }

    // Guaranteed Siege Shockwave fallback: even if the player dodges everything like a pro,
    // after 4.2s of encirclement the Siege overwhelms the perimeter to 18% HP and triggers Isabella's rescue!
    if (this.siegeForceTriggerTimerMs > 0) {
      this.siegeForceTriggerTimerMs -= dt;
      if (this.siegeForceTriggerTimerMs <= 0) {
        this.siegeForceTriggerTimerMs = -1;
        if (this.bridge.isFirstStage1Run && !this.assistTutorialTriggered && !this.runEnded) {
          this.triggerSiegeCornerShockwave();
        }
      }
    }

    // Smooth Vampire Survivors time-paced Rift Closure (kills only nudge slightly, never skipping full waves)
    if (this.isBossStage) {
      if (!this.bossSpawned) {
        const timeFloorPct = Math.min(82, (elapsedSec / Math.max(1, durationSec - 24)) * 82);
        if (timeFloorPct > this.riftClosurePct) {
          this.riftClosurePct = timeFloorPct;
        }
      }
      if (!this.bossSpawned && (this.riftClosurePct >= 82 || elapsedSec >= durationSec - 24)) {
        this.spawnStageBoss();
      }
      if (this.bossSpawned && this.bossSprite?.active) {
        const curBossHp = (this.bossSprite.getData('hp') as number) || 0;
        const bossProgress = Math.max(0, Math.min(1, 1 - curBossHp / Math.max(1, this.bossMaxHp)));
        this.riftClosurePct = Math.max(this.riftClosurePct, 82 + Math.round(bossProgress * 17));
      }
    } else {
      if (!this.eliteSurgeTriggered) {
        const timeFloorPct = Math.min(86, (elapsedSec / Math.max(1, durationSec - 14)) * 86);
        if (timeFloorPct > this.riftClosurePct) {
          this.riftClosurePct = timeFloorPct;
        }
      }

      if (!this.eliteSurgeTriggered && (this.riftClosurePct >= 86 || elapsedSec >= durationSec - 14)) {
        this.spawnEliteSurgeWave();
      }

      // Safety fallback if an Elite Surge somehow stalls far past stage time (never bypasses 1-1 Assist Siege)
      if (
        this.eliteSurgeTriggered &&
        elapsedSec >= durationSec + 28 &&
        !(this.bridge.isFirstStage1Run && !this.assistTutorialTriggered)
      ) {
        this.executeRiftSealFinish();
        return;
      }
    }

    this.hudSyncTimerMs += dt;
    if (this.hudSyncTimerMs >= 110) {
      this.hudSyncTimerMs = 0;
      this.emitHud();
    }
  }

  private updateMovement(dt: number): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;

    if (this.dashTimeLeftMs > 0) {
      this.dashTimeLeftMs = Math.max(0, this.dashTimeLeftMs - dt);
      const dashSpeed = this.moveSpeed * 3.05;
      this.curVelX = this.dashDirX * dashSpeed;
      this.curVelY = this.dashDirY * dashSpeed;
      body.setVelocity(this.curVelX, this.curVelY);

      this.dashGhostTimerMs += dt;
      if (this.dashGhostTimerMs >= 55) {
        this.dashGhostTimerMs = 0;
        this.spawnDashAfterimage();
      }
      return;
    }

    let vx = this.joyDx;
    let vy = this.joyDy;

    let kx = 0;
    let ky = 0;
    const leftDown =
      this.pressedKeys.has('KeyA') ||
      this.pressedKeys.has('ArrowLeft') ||
      this.pressedKeys.has('key_a') ||
      Boolean(this.cursors?.left.isDown) ||
      Boolean(this.wasd?.A.isDown);
    const rightDown =
      this.pressedKeys.has('KeyD') ||
      this.pressedKeys.has('ArrowRight') ||
      this.pressedKeys.has('key_d') ||
      Boolean(this.cursors?.right.isDown) ||
      Boolean(this.wasd?.D.isDown);
    const upDown =
      this.pressedKeys.has('KeyW') ||
      this.pressedKeys.has('ArrowUp') ||
      this.pressedKeys.has('key_w') ||
      Boolean(this.cursors?.up.isDown) ||
      Boolean(this.wasd?.W.isDown);
    const downDown =
      this.pressedKeys.has('KeyS') ||
      this.pressedKeys.has('ArrowDown') ||
      this.pressedKeys.has('key_s') ||
      Boolean(this.cursors?.down.isDown) ||
      Boolean(this.wasd?.S.isDown);

    if (leftDown) kx -= 1;
    if (rightDown) kx += 1;
    if (upDown) ky -= 1;
    if (downDown) ky += 1;
    if (kx !== 0 || ky !== 0) {
      const len = Math.hypot(kx, ky);
      vx = kx / len;
      vy = ky / len;
    }

    const hasteLevel = this.skillLevels.kinetic_haste ?? 0;
    const hasteMult = 1 + (hasteLevel === 1 ? 0.08 : hasteLevel === 2 ? 0.15 : hasteLevel >= 3 ? 0.22 : 0);
    const overdriveSpeedMult = this.overdriveLeftMs > 0 ? 1.18 : 1;
    const speed = this.moveSpeed * hasteMult * overdriveSpeedMult;

    // Silky Hades-style velocity smoothing with snappy deceleration
    const targetVx = vx * speed;
    const targetVy = vy * speed;
    const moving = Math.hypot(vx, vy) > 0.1;
    const smoothFactor = Math.min(1, dt * (moving ? 0.022 : 0.032));
    this.curVelX += (targetVx - this.curVelX) * smoothFactor;
    this.curVelY += (targetVy - this.curVelY) * smoothFactor;
    if (!moving && Math.hypot(this.curVelX, this.curVelY) < 5) {
      this.curVelX = 0;
      this.curVelY = 0;
    }
    body.setVelocity(this.curVelX, this.curVelY);

    const isAttacking = this.elapsedMs < this.heroAttackAnimUntilMs;

    if (moving) {
      const len = Math.hypot(vx, vy);
      this.facingX = vx / len;
      this.facingY = vy / len;
      if (!isAttacking && Math.abs(vx) > 0.08) {
        this.player.setFlipX(vx < 0);
      }
      if (this.usingHeroSheet && !isAttacking && this.anims.exists('hero_walk')) {
        this.player.anims.play('hero_walk', true);
      }
      const bounce = Math.abs(Math.sin(this.elapsedMs * 0.014));
      this.player.setScale(
        this.heroBaseScaleX * (1 + bounce * 0.038),
        this.heroBaseScaleY * (1 - bounce * 0.045)
      );
      this.player.setAngle(0);

      // Subtle grounded stone dust puffs beneath boots while sprinting
      if (!this.lowFpsMode) {
        this.footDustTimerMs += dt;
        if (this.footDustTimerMs >= 210) {
          this.footDustTimerMs = 0;
          this.spawnFootDust(this.player.x, this.player.y + 24);
        }
        // Golden-cyan Overdrive speed afterimages while sprinting in AURA Overdrive
        if (this.overdriveLeftMs > 0) {
          this.overdriveGhostTimerMs += dt;
          if (this.overdriveGhostTimerMs >= 130) {
            this.overdriveGhostTimerMs = 0;
            this.spawnOverdriveAfterimage();
          }
        }
      }
    } else {
      this.footDustTimerMs = 150;
      if (this.usingHeroSheet && !isAttacking) {
        if (this.player.anims.isPlaying) {
          this.player.anims.stop();
        }
        this.player.setFrame(0);
      }
      const breath = Math.sin(this.elapsedMs * 0.005) * 0.025;
      this.player.setScale(this.heroBaseScaleX, this.heroBaseScaleY * (1 + breath));
      this.player.setAngle(0);
    }

    // Progressive Kill Streak rising hand embers (10+ streak or Overdrive)
    if (!this.lowFpsMode && (this.overdriveLeftMs > 0 || this.killStreak >= 10)) {
      const interval = this.overdriveLeftMs > 0 ? 70 : this.killStreak >= 25 ? 105 : 175;
      this.handSparkTimerMs += dt;
      if (this.handSparkTimerMs >= interval) {
        this.handSparkTimerMs = 0;
        this.spawnHandStreakSpark();
      }
    }
  }

  private spawnOverdriveAfterimage(): void {
    const ghost = this.add.image(
      this.player.x,
      this.player.y,
      this.player.texture.key,
      this.player.frame.name
    );
    ghost.setDisplaySize(this.player.displayWidth, this.player.displayHeight);
    ghost.setFlipX(this.player.flipX);
    ghost.setDepth(9);
    ghost.setAlpha(0.32);
    ghost.setTint(0xfbbf24).setTintMode(Phaser.TintModes.FILL);
    this.tweens.add({
      targets: ghost,
      alpha: 0,
      scaleX: ghost.scaleX * 0.9,
      scaleY: ghost.scaleY * 0.9,
      duration: 185,
      onComplete: () => ghost.destroy(),
    });
  }

  private spawnHandStreakSpark(): void {
    const flip = this.player.flipX ? -1 : 1;
    const isOverdrive = this.overdriveLeftMs > 0;
    const isHigh = isOverdrive || this.killStreak >= 25;
    const handSide = Math.random() < 0.5 ? 1 : -1;
    const hx = this.player.x + flip * (handSide > 0 ? 15 : -13) + (Math.random() - 0.5) * 5;
    const hy = this.player.y + (handSide > 0 ? 2 : 5) + (Math.random() - 0.5) * 4;
    const color = isOverdrive
      ? Math.random() < 0.55
        ? 0xfbbf24
        : 0x38bdf8
      : isHigh && Math.random() < 0.45
      ? 0xfbbf24
      : 0x38bdf8;
    const dot = this.add.circle(hx, hy, isOverdrive ? 3.2 : isHigh ? 2.6 : 2, color, 0.92).setDepth(14);
    this.tweens.add({
      targets: dot,
      x: hx + (Math.random() - 0.5) * 12,
      y: hy - (isOverdrive ? 24 : 16),
      scale: 0.2,
      alpha: 0,
      duration: isOverdrive ? 260 : 210,
      ease: 'Cubic.easeOut',
      onComplete: () => dot.destroy(),
    });
  }

  private spawnFootDust(x: number, y: number): void {
    const puff = this.add.circle(
      x + (Math.random() - 0.5) * 10,
      y + (Math.random() - 0.5) * 4,
      4.5,
      0x94a3b8,
      0.34
    );
    puff.setDepth(5);
    this.tweens.add({
      targets: puff,
      scale: 2.1,
      alpha: 0,
      y: y - 4,
      duration: 260,
      onComplete: () => puff.destroy(),
    });
  }

  private spawnDashAfterimage(): void {
    const ghost = this.add.image(
      this.player.x,
      this.player.y,
      this.player.texture.key,
      this.player.frame.name
    );
    ghost.setDisplaySize(this.player.displayWidth, this.player.displayHeight);
    ghost.setFlipX(this.player.flipX);
    ghost.setDepth(9);
    ghost.setAlpha(0.5);
    ghost.setTint(0x38bdf8).setTintMode(Phaser.TintModes.FILL);
    this.tweens.add({
      targets: ghost,
      alpha: 0,
      scaleX: ghost.scaleX * 0.86,
      scaleY: ghost.scaleY * 0.86,
      duration: 210,
      onComplete: () => ghost.destroy(),
    });
  }

  private spawnDashBurst(x: number, y: number): void {
    const ring = this.add.circle(x, y, 10, 0x38bdf8, 0.22);
    ring.setStrokeStyle(2, 0xf59e0b, 0.85);
    ring.setDepth(9);
    this.tweens.add({
      targets: ring,
      radius: 42,
      alpha: 0,
      duration: 200,
      onComplete: () => ring.destroy(),
    });
  }

  private drawJoystick(): void {
    this.joyGraphics.clear();
    if (!this.joyActive) return;

    this.joyGraphics.lineStyle(2, 0xf59e0b, 0.48);
    this.joyGraphics.fillStyle(0x131720, 0.35);
    this.joyGraphics.fillCircle(this.joyOriginX, this.joyOriginY, 44);
    this.joyGraphics.strokeCircle(this.joyOriginX, this.joyOriginY, 44);

    const thumbX = this.joyOriginX + this.joyDx * 44;
    const thumbY = this.joyOriginY + this.joyDy * 44;
    this.joyGraphics.fillStyle(0xf59e0b, 0.85);
    this.joyGraphics.fillCircle(thumbX, thumbY, 16);
  }

  private updateWaveSpawning(dt: number): void {
    // Pause normal wave spawning during 1-5 & 1-10 Boss duels so the fight stays clean and readable
    if (this.bossSpawned) return;

    const elapsedSec = this.elapsedMs / 1000;
    const waves = this.bridge.stage.waves;
    const activeWave =
      waves.find((w) => elapsedSec >= w.startSec && elapsedSec < w.endSec) ??
      waves[waves.length - 1];

    if (!activeWave) return;

    this.spawnTimerMs += dt;
    if (this.spawnTimerMs >= activeWave.spawnIntervalMs) {
      this.spawnTimerMs = 0;
      for (let i = 0; i < activeWave.countPerSpawn; i++) {
        this.spawnEnemy(
          activeWave.enemyType,
          activeWave.hpMultiplier,
          activeWave.speedMultiplier,
          false
        );
      }
    }
  }

  private spawnEnemy(
    type: 'crawler' | 'stalker' | 'void_wisp' | 'brute',
    hpMult: number,
    speedMult: number,
    isBoss: boolean,
    bossKind: 'alpha' | 'elena' | null = null,
    isEliteSurge = false,
    customPos?: { x: number; y: number },
    isMidElitePod = false
  ): Phaser.Physics.Arcade.Sprite | null {
    const enemy = this.enemies.get() as Phaser.Physics.Arcade.Sprite | null;
    if (!enemy) return null;

    const isEliteVisual = isEliteSurge || isMidElitePod;
    const angle = Math.random() * Math.PI * 2;
    const dist = isBoss ? 280 : isEliteVisual ? 275 : 320 + Math.random() * 90;
    const spawnX = customPos ? customPos.x : this.player.x + Math.cos(angle) * dist;
    const spawnY = customPos ? customPos.y : this.player.y + Math.sin(angle) * dist * (this.scale.height / 740);

    const hasReal = (key: string) => this.textures.exists(key);
    let tex = 'enemy_crawler';
    let animPrefix: string | null = null;
    let targetDisplaySize = 52;
    let usingRealSprite = false;

    if (bossKind === 'elena') {
      usingRealSprite = hasReal('sprite_elena_real');
      tex = usingRealSprite ? 'sprite_elena_real' : 'boss_elena_tex';
      animPrefix = usingRealSprite ? 'elena' : null;
      targetDisplaySize = 96;
    } else if (bossKind === 'alpha') {
      usingRealSprite = hasReal('sprite_brute_real');
      tex = usingRealSprite ? 'sprite_brute_real' : 'boss_alpha_tex';
      animPrefix = usingRealSprite ? 'brute' : null;
      targetDisplaySize = 112;
    } else if (type === 'stalker') {
      usingRealSprite = hasReal('sprite_stalker_real');
      tex = usingRealSprite ? 'sprite_stalker_real' : 'enemy_stalker';
      animPrefix = usingRealSprite ? 'stalker' : null;
      targetDisplaySize = isEliteVisual ? 76 : 62;
    } else if (type === 'void_wisp') {
      usingRealSprite = hasReal('sprite_wisp_real');
      tex = usingRealSprite ? 'sprite_wisp_real' : 'enemy_wisp';
      animPrefix = usingRealSprite ? 'wisp' : null;
      targetDisplaySize = isEliteVisual ? 74 : 62;
    } else if (type === 'brute') {
      usingRealSprite = hasReal('sprite_brute_real');
      tex = usingRealSprite ? 'sprite_brute_real' : 'enemy_brute';
      animPrefix = usingRealSprite ? 'brute' : null;
      targetDisplaySize = isEliteVisual ? 96 : 80;
    } else {
      usingRealSprite = hasReal('sprite_crawler_real');
      tex = usingRealSprite ? 'sprite_crawler_real' : 'enemy_crawler';
      animPrefix = usingRealSprite ? 'crawler' : null;
      targetDisplaySize = isEliteVisual ? 68 : 54;
    }

    enemy.setTexture(tex, 0);
    enemy.enableBody(true, spawnX, spawnY, true, true);
    enemy.clearTint();
    enemy.setAngle(0);
    enemy.setFlipX(false);
    if (isEliteVisual) {
      enemy.setTint(0xfef08a).setTintMode(Phaser.TintModes.MULTIPLY);
    } else {
      enemy.setTintMode(Phaser.TintModes.MULTIPLY);
    }
    enemy.setDepth(isBoss ? 12 : isEliteVisual ? 10 : 8);

    // Fixed Hades / Solo Leveling style Boss HP so Hub upgrades feel genuinely rewarding
    const baseHp =
      bossKind === 'elena'
        ? 3200
        : bossKind === 'alpha'
        ? 1800
        : type === 'brute'
        ? 76
        : type === 'void_wisp'
        ? 40
        : type === 'stalker'
        ? 32
        : 24;

    const baseSpeed =
      bossKind === 'elena'
        ? 172
        : bossKind === 'alpha'
        ? 138
        : type === 'stalker'
        ? 92
        : type === 'void_wisp'
        ? 80
        : type === 'brute'
        ? 64
        : 72;

    const finalHp = isBoss ? baseHp : Math.round(baseHp * hpMult);
    enemy.setData('hp', finalHp);
    enemy.setData('maxHp', finalHp);
    enemy.setData('speed', baseSpeed * speedMult);
    enemy.setData('damage', isBoss ? 18 : isEliteVisual ? 13 : type === 'brute' ? 12 : 7);
    enemy.setData('xpValue', isBoss ? 60 : isEliteVisual ? 22 : type === 'brute' ? 14 : 6);
    enemy.setData('isBoss', isBoss);
    enemy.setData('isEliteSurge', isEliteSurge);
    enemy.setData('isMidElitePod', isMidElitePod);
    enemy.setData('bossKind', bossKind);
    enemy.setData('enemyType', type);
    enemy.setData('animPrefix', animPrefix);
    enemy.setData('orbitCd', 0);
    enemy.setData('stunUntilMs', 0);
    enemy.setData('chillUntilMs', 0);
    enemy.setData('attackAnimUntilMs', 0);
    enemy.setData('attackCdUntilMs', 0);
    enemy.setData('castCdUntilMs', this.elapsedMs + 1400 + Math.random() * 1400);
    enemy.setData('animOffset', Math.random() * Math.PI * 2);

    const body = enemy.body as Phaser.Physics.Arcade.Body;
    if (usingRealSprite) {
      enemy.setDisplaySize(targetDisplaySize, targetDisplaySize);
      enemy.setData('baseScaleX', enemy.scaleX);
      enemy.setData('baseScaleY', enemy.scaleY);
      const texW = 160;
      const hitRatio = isBoss ? 0.28 : type === 'brute' ? 0.3 : 0.27;
      const r = Math.round(texW * hitRatio);
      const off = Math.round(texW * 0.5 - r);
      body.setCircle(r, off, off);
      if (animPrefix && this.anims.exists(`${animPrefix}_walk`)) {
        enemy.anims.play(`${animPrefix}_walk`, true);
      }
      if (isBoss) {
        this.bossMaxHp = finalHp;
        this.bossSprite = enemy;
      }
    } else if (isBoss) {
      enemy.setScale(1.1);
      enemy.setData('baseScaleX', 1.1);
      enemy.setData('baseScaleY', 1.1);
      body.setCircle(26, 8, 8);
      this.bossMaxHp = finalHp;
      this.bossSprite = enemy;
    } else if (isEliteVisual) {
      enemy.setScale(1.18);
      enemy.setData('baseScaleX', 1.18);
      enemy.setData('baseScaleY', 1.18);
      const radius = type === 'brute' ? 24 : 15;
      body.setCircle(radius, 4, 4);
    } else {
      enemy.setScale(1);
      enemy.setData('baseScaleX', 1);
      enemy.setData('baseScaleY', 1);
      const radius = type === 'brute' ? 22 : 13;
      body.setCircle(radius, 4, 4);
    }

    return enemy;
  }

  private spawnEliteSurgeWave(): void {
    this.eliteSurgeTriggered = true;
    this.riftClosurePct = Math.max(this.riftClosurePct, 86);
    this.eliteSurgeTotal = 4;
    this.eliteSurgeKilled = 0;

    const isScriptedSiege = this.bridge.isFirstStage1Run && !this.assistTutorialTriggered;

    if (isScriptedSiege) {
      this.eliteSurgeSiegeActive = true;
      this.eliteReinforceTimerMs = 1500;
      this.eliteCrossBarrageTimerMs = 2600;
      this.siegeForceTriggerTimerMs = 4200;

      // 360-degree overwhelming Siege ambush surrounding the player from every angle
      const eliteTypes: Array<'brute' | 'stalker'> = ['brute', 'brute', 'stalker', 'stalker'];
      for (let i = 0; i < eliteTypes.length; i++) {
        const ang = (Math.PI * 2 * i) / eliteTypes.length + Math.PI / 4;
        this.spawnEnemy(eliteTypes[i], 2.4, 1.22, false, null, true, {
          x: this.player.x + Math.cos(ang) * 235,
          y: this.player.y + Math.sin(ang) * 235,
        });
      }
      for (let i = 0; i < 12; i++) {
        const ang = (Math.PI * 2 * i) / 12;
        this.spawnEnemy(i % 3 === 0 ? 'stalker' : 'crawler', 1.0, 1.38, false, null, false, {
          x: this.player.x + Math.cos(ang) * 215,
          y: this.player.y + Math.sin(ang) * 215,
        });
      }
      // Immediate first danger slam right as the Siege closes in
      this.castRedZoneSlam(this.player.x, this.player.y, 122, 26, 850);
    } else {
      this.spawnEnemy('brute', 1.85, 1.05, false, null, true);
      this.spawnEnemy('brute', 1.75, 1.08, false, null, true);
      this.spawnEnemy('stalker', 1.6, 1.22, false, null, true);
      this.spawnEnemy('stalker', 1.6, 1.22, false, null, true);
    }

    audioFx.bossAlert();
    this.triggerMicroShake(180, 0.008, true);
    this.emitHud();
  }

  private triggerSiegeCornerShockwave(): void {
    if (this.assistTutorialTriggered || this.runEnded) return;
    audioFx.slamImpact();
    this.triggerMicroShake(220, 0.011, true);
    this.cameras.main.flash(240, 225, 29, 72, false);

    // Expanding crimson ambush shockwave closing around Hero
    const ring = this.add.circle(this.player.x, this.player.y, 165, 0xf43f5e, 0.24).setDepth(18);
    ring.setStrokeStyle(4, 0xf43f5e, 0.95);
    this.tweens.add({
      targets: ring,
      radius: 18,
      alpha: 0,
      duration: 240,
      onComplete: () => ring.destroy(),
    });

    const targetHp = Math.max(15, Math.round(this.maxHp * 0.18));
    this.hp = Math.min(this.hp, targetHp);
    this.playerInvulnMs = 900;
    this.triggerAssistTutorialMoment();
  }

  private triggerAssistTutorialMoment(): void {
    if (this.assistTutorialTriggered || this.runEnded) return;
    this.assistTutorialTriggered = true;
    this.assistTutorialAwaitingTap = true;
    this.assistUnlocked = true;
    this.dashUnlocked = true;
    this.assistCooldownLeftMs = 0;
    this.clearPressedKeys();
    this.emitHud();
    this.scene.pause();
    this.bridge.onAssistTutorialPrompt();
  }

  private clearLesserMobsOnBossArrival(kind: 'alpha' | 'elena'): void {
    const boss = this.bossSprite;
    const bx = boss?.x ?? this.player.x;
    const by = boss?.y ?? this.player.y - 180;

    if (kind === 'alpha') {
      // Sanctum Warden arrives with a heavy golden-marble tremor that scatters & crushes lesser husks
      const tremor = this.add.circle(bx, by, 24, 0xfbbf24, 0.24).setDepth(17);
      tremor.setStrokeStyle(5, 0xfde68a, 0.96);
      this.tweens.add({
        targets: tremor,
        radius: 520,
        alpha: 0,
        duration: 540,
        ease: 'Cubic.easeOut',
        onComplete: () => tremor.destroy(),
      });
    } else {
      // Elena Voss cuts cleanly across the plaza in a decisive silver-crimson X-slash, clearing lesser mobs
      const slash = this.add.graphics().setDepth(18);
      const px = this.player.x;
      const py = this.player.y;
      slash.lineStyle(14, 0xf43f5e, 0.45);
      slash.lineBetween(px - 240, py - 240, px + 240, py + 240);
      slash.lineBetween(px + 240, py - 240, px - 240, py + 240);
      slash.lineStyle(4.5, 0xf8fafc, 0.98);
      slash.lineBetween(px - 240, py - 240, px + 240, py + 240);
      slash.lineBetween(px + 240, py - 240, px - 240, py + 240);
      this.tweens.add({
        targets: slash,
        alpha: 0,
        duration: 420,
        ease: 'Cubic.easeOut',
        onComplete: () => slash.destroy(),
      });
      audioFx.assistSlash(true);
    }

    // If a Rift Shrine trial is mid-progress, cleanly cancel it so clearing trial elites never false-triggers a reward over the Boss entrance
    if (this.activeTrialShrine) {
      this.activeTrialShrine.state = 'idle';
      this.activeTrialShrine.chargeProgress = 0;
      this.activeTrialShrine.litCount = 0;
      this.activeTrialShrine.trialElites = [];
      this.activeTrialShrine.trialLeftMs = 0;
      this.activeTrialShrine = null;
    }

    // Clear all non-boss mobs and hostile stray projectiles so the boss duel begins cleanly
    this.activeBlightOrbs = [];
    const enemies = this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];
    for (const enemy of enemies) {
      if (!enemy.active || enemy === boss || enemy.getData('isBoss')) continue;
      const ex = enemy.x;
      const ey = enemy.y;
      enemy.disableBody(true, true);
      const puff = this.add
        .circle(ex, ey, 11, kind === 'alpha' ? 0xfbbf24 : 0xf43f5e, 0.65)
        .setDepth(16);
      this.tweens.add({
        targets: puff,
        scale: 2.1,
        alpha: 0,
        duration: 280,
        onComplete: () => puff.destroy(),
      });
    }
  }

  private spawnStageBoss(): void {
    this.bossSpawned = true;
    const isChapterBoss = Boolean(this.bridge.stage.isChapterBoss);
    const kind: 'alpha' | 'elena' = isChapterBoss ? 'elena' : 'alpha';
    this.spawnEnemy('brute', 1.0, 1.0, true, kind, false);

    // Initialize boss-specific mechanics (1-5 Marble Aegis Shield vs. 1-10 Elena 2-Phase Duel)
    this.bossPhase = 1;
    this.bossPatternIndex = 0;
    this.bossStaggerUntilMs = 0;
    this.bossPhaseTransitionUntilMs = 0;
    this.bossShieldBroken = false;

    if (kind === 'alpha') {
      this.bossShieldMaxHp = 650;
      this.bossShieldHp = this.bossShieldMaxHp;
      this.bossAbilityTimerMs = 1350;
      this.bridge.onBannerAlert?.({
        kind: 'boss',
        title: 'WARNING · SANCTUM WARDEN',
        subtitle: 'Shatter the Marble Aegis Shield · Watch for Bull-Rush & Shock Rings',
      });
    } else {
      this.bossShieldMaxHp = 0;
      this.bossShieldHp = 0;
      this.bossAbilityTimerMs = 1250;
      this.bridge.onBannerAlert?.({
        kind: 'boss',
        title: 'WARNING · ELENA VOSS',
        subtitle: 'Fallen Knight of Eden · High-Speed Twin-Blade Duel',
      });
    }

    this.clearLesserMobsOnBossArrival(kind);

    audioFx.warningPing(true);
    audioFx.bossAlert();
    audioFx.setBossMusicIntensity(true);
    this.triggerMicroShake(220, 0.009, true);
    this.cameras.main.flash(220, kind === 'elena' ? 225 : 251, kind === 'elena' ? 29 : 191, kind === 'elena' ? 72 : 36, false);
    this.emitHud();
  }

  private triggerBossShieldBreak(boss: Phaser.Physics.Arcade.Sprite): void {
    this.bossShieldHp = 0;
    this.bossShieldBroken = true;
    this.bossStaggerUntilMs = this.elapsedMs + 2100;
    boss.setData('stunUntilMs', this.bossStaggerUntilMs);
    boss.setData('speed', Math.round(((boss.getData('speed') as number) || 138) * 1.18));
    this.bossAbilityTimerMs = 950;
    this.bossPatternIndex = 0;

    this.lastHitStopAtMs = this.elapsedMs;
    this.hitStopLeftMs = 65;
    audioFx.shieldBreak();
    this.triggerMicroShake(220, 0.01, true);
    this.cameras.main.flash(180, 251, 191, 36, false);

    // Expanding golden-marble shatter ring + shards
    const ring = this.add.circle(boss.x, boss.y, 26, 0xfbbf24, 0.32).setDepth(18);
    ring.setStrokeStyle(5, 0xfef08a, 1);
    this.tweens.add({
      targets: ring,
      radius: 170,
      alpha: 0,
      duration: 420,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    const shardCount = this.lowFpsMode ? 8 : 16;
    for (let i = 0; i < shardCount; i++) {
      const ang = (Math.PI * 2 * i) / shardCount + (Math.random() - 0.5) * 0.25;
      const dist = 55 + Math.random() * 65;
      const shard = this.add
        .rectangle(boss.x, boss.y, 8, 5, i % 2 === 0 ? 0xfbbf24 : 0xfef08a, 0.96)
        .setRotation(ang)
        .setDepth(19);
      this.tweens.add({
        targets: shard,
        x: boss.x + Math.cos(ang) * dist,
        y: boss.y + Math.sin(ang) * dist,
        angle: shard.angle + 180,
        alpha: 0,
        scale: 0.2,
        duration: 440,
        ease: 'Cubic.easeOut',
        onComplete: () => shard.destroy(),
      });
    }

    this.spawnStatusPopup(boss.x, boss.y - 54, 'SHIELD BREAK · STAGGERED!', '#fbbf24');
    this.bridge.onBannerAlert?.({
      kind: 'phase',
      title: 'AEGIS SHATTERED',
      subtitle: 'Warden Staggered · 1.5x Bonus Damage Window',
    });
    this.emitHud();
  }

  private triggerElenaPhaseTwo(boss: Phaser.Physics.Arcade.Sprite): void {
    this.bossPhase = 2;
    this.bossPhaseTransitionUntilMs = this.elapsedMs + 850;
    this.bossPausedMoveMs = 900;
    this.bossAbilityTimerMs = 1150;
    this.bossPatternIndex = 0;

    // Aggressive Phase II speed surge so Elena relentlessly pressures a dashing Hero
    const curSpd = (boss.getData('speed') as number) || 172;
    boss.setData('speed', Math.round(curSpd * 1.22));

    this.lastHitStopAtMs = this.elapsedMs;
    this.hitStopLeftMs = 72;
    audioFx.phaseShift();
    this.triggerMicroShake(260, 0.011, true);
    this.cameras.main.flash(240, 244, 63, 94, false);

    // Clear active enemy orbs & gently push Hero outward without dealing damage
    this.activeBlightOrbs = [];
    const dist = Phaser.Math.Distance.Between(boss.x, boss.y, this.player.x, this.player.y);
    if (dist < 165 && dist > 1) {
      const push = 165 - dist;
      const nx = (this.player.x - boss.x) / dist;
      const ny = (this.player.y - boss.y) / dist;
      this.player.x += nx * Math.min(90, push);
      this.player.y += ny * Math.min(90, push);
    }

    // Crimson-gold twin shockwave rings around Elena
    const outer = this.add.circle(boss.x, boss.y, 20, 0xf43f5e, 0.24).setDepth(18);
    outer.setStrokeStyle(5, 0xfbbf24, 0.98);
    this.tweens.add({
      targets: outer,
      radius: 260,
      alpha: 0,
      duration: 540,
      ease: 'Cubic.easeOut',
      onComplete: () => outer.destroy(),
    });
    const inner = this.add.circle(boss.x, boss.y, 16, 0xfef08a, 0.34).setDepth(19);
    inner.setStrokeStyle(3, 0xf43f5e, 0.96);
    this.tweens.add({
      targets: inner,
      radius: 175,
      alpha: 0,
      delay: 110,
      duration: 420,
      ease: 'Cubic.easeOut',
      onComplete: () => inner.destroy(),
    });

    this.spawnStatusPopup(boss.x, boss.y - 54, 'PHASE II · FALLEN BLADE', '#fb7185');
    this.bridge.onBannerAlert?.({
      kind: 'phase',
      title: 'PHASE II · FALLEN BLADE',
      subtitle: 'Elena Voss Unleashes Twin Cross-Slash & Sword Fan',
    });
    this.emitHud();
  }

  /** Predict where a fast-moving Hero will be in `leadSec` seconds so boss skills can intercept runners */
  private getPredictedPlayerPos(leadSec: number): { x: number; y: number } {
    return {
      x: this.player.x + this.curVelX * leadSec,
      y: this.player.y + this.curVelY * leadSec,
    };
  }

  private updateBossBehavior(dt: number): void {
    if (!this.bossSprite || !this.bossSprite.active) return;
    const stunUntil = (this.bossSprite.getData('stunUntilMs') as number) || 0;
    if (this.elapsedMs < stunUntil || this.elapsedMs < this.bossPhaseTransitionUntilMs) return;

    this.bossAbilityTimerMs -= dt;
    if (this.bossAbilityTimerMs > 0) return;

    const kind = (this.bossSprite.getData('bossKind') as 'alpha' | 'elena') ?? 'alpha';
    // Face the player and raise weapon into windup frame (frame 2) during telegraph
    this.bossSprite.setFlipX(this.player.x < this.bossSprite.x);
    if (this.bossSprite.getData('animPrefix')) {
      this.bossSprite.anims.stop();
      this.bossSprite.setFrame(2);
    }

    if (kind === 'alpha') {
      const pattern = this.bossPatternIndex % 3;
      this.bossPatternIndex += 1;

      if (this.bossShieldBroken) {
        // Enraged Post-Shield-Break: fast, multi-lane & gap-closing pressure
        this.bossAbilityTimerMs = 1950;
        if (pattern === 0) {
          this.bossPausedMoveMs = 760;
          this.castWardenSeismicLine(this.bossSprite);
        } else if (pattern === 1) {
          this.bossPausedMoveMs = 640;
          this.castWardenBullRush(this.bossSprite, true);
        } else {
          // Twin staggered predictive slams cutting off escape routes
          this.bossPausedMoveMs = 680;
          const p1 = this.getPredictedPlayerPos(0.35);
          const p2 = this.getPredictedPlayerPos(0.68);
          this.castRedZoneSlam(p1.x, p1.y, 100, 24, 580, this.bossSprite);
          this.castRedZoneSlam(p2.x, p2.y, 104, 24, 800, null);
        }
      } else {
        // Shielded Warden: Bull-Rush gap-closer + Expanding Shockwave Ring + Lead-Aim Slam
        this.bossAbilityTimerMs = 2350;
        if (pattern === 0) {
          this.bossPausedMoveMs = 650;
          this.castWardenBullRush(this.bossSprite, false);
        } else if (pattern === 1) {
          this.bossPausedMoveMs = 660;
          this.castWardenShockRing(this.bossSprite);
        } else {
          this.bossPausedMoveMs = 640;
          const lead = this.getPredictedPlayerPos(0.42);
          this.castRedZoneSlam(lead.x, lead.y, 108, 22, 650, this.bossSprite);
        }
      }
    } else if (this.bossPhase === 2) {
      // Elena Voss Phase II: relentless high-tempo Shadow-Blink, Cross-Slash, 7-Blade Fan & Converging Zones
      this.bossAbilityTimerMs = 1650;
      const pattern = this.bossPatternIndex % 3;
      this.bossPatternIndex += 1;
      if (pattern === 0) {
        this.bossPausedMoveMs = 680;
        this.castElenaCrossSlash(this.bossSprite);
      } else if (pattern === 1) {
        this.bossPausedMoveMs = 580;
        this.castElenaSwordFan(this.bossSprite, 7, 345);
      } else {
        this.bossPausedMoveMs = 620;
        const p1 = this.getPredictedPlayerPos(0.25);
        const p2 = this.getPredictedPlayerPos(0.55);
        const p3 = this.getPredictedPlayerPos(0.82);
        this.castRedZoneSlam(p1.x, p1.y, 92, 24, 540, this.bossSprite);
        this.castRedZoneSlam(p2.x, p2.y, 92, 24, 700, null);
        this.castRedZoneSlam(p3.x, p3.y, 96, 26, 860, null);
      }
    } else {
      // Elena Voss Phase I: Shadow-Blink Dash-Slash + 3-Blade Crescent Wave + Lead Zone
      this.bossAbilityTimerMs = 2050;
      const pattern = this.bossPatternIndex % 3;
      this.bossPatternIndex += 1;
      if (pattern === 0) {
        this.bossPausedMoveMs = 620;
        this.castElenaLineSlash(this.bossSprite);
      } else if (pattern === 1) {
        this.bossPausedMoveMs = 560;
        this.castElenaSwordFan(this.bossSprite, 3, 315);
      } else {
        this.bossPausedMoveMs = 600;
        const lead = this.getPredictedPlayerPos(0.38);
        this.castRedZoneSlam(lead.x, lead.y, 114, 24, 620, this.bossSprite);
      }
    }
  }

  /** Warden fast directional Bull-Rush charge that closes distance instantly on a running Hero */
  private castWardenBullRush(boss: Phaser.Physics.Arcade.Sprite, enraged: boolean): void {
    const lead = this.getPredictedPlayerPos(0.32);
    const angle = Math.atan2(lead.y - boss.y, lead.x - boss.x);
    const dist = enraged ? 360 : 320;
    const width = enraged ? 64 : 56;
    const midX = boss.x + Math.cos(angle) * (dist * 0.5);
    const midY = boss.y + Math.sin(angle) * (dist * 0.5);

    const lane = this.add.rectangle(midX, midY, dist, width, 0xf59e0b, 0.22);
    lane.setStrokeStyle(2.5, enraged ? 0xf43f5e : 0xfbbf24, 0.96);
    lane.setRotation(angle);
    lane.setDepth(5);

    this.tweens.add({
      targets: lane,
      fillAlpha: 0.5,
      duration: enraged ? 520 : 580,
      onComplete: () => {
        lane.destroy();
        if (this.runEnded || !boss.active) return;

        const startX = boss.x;
        const startY = boss.y;
        const endX = startX + Math.cos(angle) * dist;
        const endY = startY + Math.sin(angle) * dist;

        if (boss.getData('animPrefix')) {
          boss.anims.stop();
          boss.setFrame(3);
          boss.setData('attackAnimUntilMs', this.elapsedMs + 360);
        }

        // Dust & marble rush trail
        const trail = this.add.graphics().setDepth(13);
        trail.lineStyle(18, 0xfbbf24, 0.38);
        trail.lineBetween(startX, startY, endX, endY);
        trail.lineStyle(5, 0xfef08a, 0.95);
        trail.lineBetween(startX, startY, endX, endY);
        this.tweens.add({
          targets: trail,
          alpha: 0,
          duration: 280,
          onComplete: () => trail.destroy(),
        });

        audioFx.slamImpact();
        this.triggerMicroShake(160, 0.007, true);
        boss.setPosition(endX, endY);

        // Segment collision along rush path
        const vx = endX - startX;
        const vy = endY - startY;
        const segLenSq = vx * vx + vy * vy || 1;
        const t = Phaser.Math.Clamp(
          ((this.player.x - startX) * vx + (this.player.y - startY) * vy) / segLenSq,
          0,
          1
        );
        const nearX = startX + vx * t;
        const nearY = startY + vy * t;
        const hitDist = Phaser.Math.Distance.Between(this.player.x, this.player.y, nearX, nearY);
        if (hitDist <= width * 0.62 && this.dashTimeLeftMs <= 0 && this.playerInvulnMs <= 0) {
          this.applyDamageToPlayer(enraged ? 26 : 22);
        }

        // Arrival shockwave impact
        const arrival = this.add.circle(endX, endY, 24, 0xf59e0b, 0.32).setDepth(12);
        arrival.setStrokeStyle(3.5, 0xfef08a, 0.95);
        this.tweens.add({
          targets: arrival,
          radius: enraged ? 130 : 96,
          alpha: 0,
          duration: 260,
          onComplete: () => arrival.destroy(),
        });

        if (enraged) {
          const endDist = Phaser.Math.Distance.Between(this.player.x, this.player.y, endX, endY);
          if (endDist <= 115 && this.dashTimeLeftMs <= 0 && this.playerInvulnMs <= 0) {
            this.applyDamageToPlayer(24);
          }
        }
      },
    });
  }

  /** Warden Expanding Seismic Shockwave Ring — forces the Hero to actively DASH THROUGH the wave */
  private castWardenShockRing(boss: Phaser.Physics.Arcade.Sprite): void {
    const cx = boss.x;
    const cy = boss.y;
    const warn = this.add.circle(cx, cy, 48, 0xf59e0b, 0.22).setDepth(5);
    warn.setStrokeStyle(3, 0xfbbf24, 0.95);

    this.tweens.add({
      targets: warn,
      radius: 82,
      fillAlpha: 0.44,
      duration: 580,
      onComplete: () => {
        warn.destroy();
        if (this.runEnded || !boss.active) return;

        audioFx.slamImpact();
        this.triggerMicroShake(170, 0.0075, true);

        const waveObj = { r: 44, hit: false };
        const ringGfx = this.add.graphics().setDepth(13);

        this.tweens.add({
          targets: waveObj,
          r: 285,
          duration: 620,
          ease: 'Cubic.easeOut',
          onUpdate: () => {
            ringGfx.clear();
            const alpha = Math.max(0.15, 1 - (waveObj.r - 44) / 260);
            ringGfx.lineStyle(12, 0xf59e0b, alpha * 0.45);
            ringGfx.strokeCircle(cx, cy, waveObj.r);
            ringGfx.lineStyle(4, 0xfef08a, alpha);
            ringGfx.strokeCircle(cx, cy, waveObj.r);

            if (!waveObj.hit && !this.runEnded && this.dashTimeLeftMs <= 0 && this.playerInvulnMs <= 0) {
              const pDist = Phaser.Math.Distance.Between(this.player.x, this.player.y, cx, cy);
              if (Math.abs(pDist - waveObj.r) <= 22) {
                waveObj.hit = true;
                this.applyDamageToPlayer(22);
              }
            }
          },
          onComplete: () => ringGfx.destroy(),
        });
      },
    });
  }

  /** Enraged Warden 3-Way Diverging Seismic Fissure Fan */
  private castWardenSeismicLine(boss: Phaser.Physics.Arcade.Sprite): void {
    const lead = this.getPredictedPlayerPos(0.32);
    const centerAngle = Math.atan2(lead.y - boss.y, lead.x - boss.x);
    const laneAngles = [centerAngle - 0.48, centerAngle, centerAngle + 0.48];
    const stepDistances = [96, 192, 288];

    laneAngles.forEach((ang, laneIdx) => {
      stepDistances.forEach((dist, stepIdx) => {
        const tx = boss.x + Math.cos(ang) * dist;
        const ty = boss.y + Math.sin(ang) * dist;
        this.castRedZoneSlam(
          tx,
          ty,
          64,
          22,
          560 + stepIdx * 175,
          laneIdx === 1 && stepIdx === 0 ? boss : null
        );
      });
    });
  }

  /** Elena shadow-step blink to close large distance before unleashing blade combos */
  private elenaShadowBlinkNearPlayer(boss: Phaser.Physics.Arcade.Sprite): void {
    const dist = Phaser.Math.Distance.Between(boss.x, boss.y, this.player.x, this.player.y);
    if (dist <= 165) return;
    const oldX = boss.x;
    const oldY = boss.y;

    const lead = this.getPredictedPlayerPos(0.25);
    const ang = Math.atan2(lead.y - boss.y, lead.x - boss.x);
    const blinkX = lead.x - Math.cos(ang) * 125;
    const blinkY = lead.y - Math.sin(ang) * 125;

    const ghost = this.add.circle(oldX, oldY, 22, 0xf43f5e, 0.45).setDepth(13);
    this.tweens.add({
      targets: ghost,
      scale: 0.25,
      alpha: 0,
      duration: 240,
      onComplete: () => ghost.destroy(),
    });

    boss.setPosition(blinkX, blinkY);
    audioFx.dash();

    const arrive = this.add.circle(blinkX, blinkY, 16, 0xf43f5e, 0.38).setDepth(13);
    arrive.setStrokeStyle(3, 0xfef08a, 0.95);
    this.tweens.add({
      targets: arrive,
      scale: 2.2,
      alpha: 0,
      duration: 220,
      onComplete: () => arrive.destroy(),
    });
  }

  private castElenaCrossSlash(boss: Phaser.Physics.Arcade.Sprite): void {
    this.elenaShadowBlinkNearPlayer(boss);
    const lead = this.getPredictedPlayerPos(0.32);
    const baseAngle = Math.atan2(lead.y - boss.y, lead.x - boss.x);
    const laneAngles = [baseAngle - 0.38, baseAngle + 0.38];
    const targetX = lead.x;
    const targetY = lead.y;
    const length = 290;
    const width = 52;

    laneAngles.forEach((ang, idx) => {
      const startX = targetX - Math.cos(ang) * (length * 0.5);
      const startY = targetY - Math.sin(ang) * (length * 0.5);
      const endX = targetX + Math.cos(ang) * (length * 0.5);
      const endY = targetY + Math.sin(ang) * (length * 0.5);

      const rect = this.add.rectangle(targetX, targetY, length, width, 0xf43f5e, 0.22);
      rect.setStrokeStyle(2.5, idx === 0 ? 0xf43f5e : 0xfbbf24, 0.95);
      rect.setRotation(ang);
      rect.setDepth(5);

      this.tweens.add({
        targets: rect,
        fillAlpha: 0.48,
        duration: 540 + idx * 190,
        onComplete: () => {
          rect.destroy();
          if (this.runEnded || !boss.active) return;

          if (boss.getData('animPrefix')) {
            boss.anims.stop();
            boss.setFrame(3);
            boss.setData('attackAnimUntilMs', this.elapsedMs + 280);
          }

          const slash = this.add.graphics().setDepth(14);
          slash.lineStyle(12, 0xf43f5e, 0.45);
          slash.lineBetween(startX, startY, endX, endY);
          slash.lineStyle(4.5, 0xfef08a, 0.98);
          slash.lineBetween(startX, startY, endX, endY);
          this.tweens.add({
            targets: slash,
            alpha: 0,
            duration: 240,
            onComplete: () => slash.destroy(),
          });

          const vx = endX - startX;
          const vy = endY - startY;
          const segLenSq = vx * vx + vy * vy || 1;
          const t = Phaser.Math.Clamp(
            ((this.player.x - startX) * vx + (this.player.y - startY) * vy) / segLenSq,
            0,
            1
          );
          const nearX = startX + vx * t;
          const nearY = startY + vy * t;
          const hitDist = Phaser.Math.Distance.Between(this.player.x, this.player.y, nearX, nearY);

          boss.setPosition(endX, endY);
          audioFx.assistSlash(false);

          if (hitDist <= 34 && this.dashTimeLeftMs <= 0 && this.playerInvulnMs <= 0) {
            this.applyDamageToPlayer(26);
          }
        },
      });
    });
  }

  private castElenaSwordFan(boss: Phaser.Physics.Arcade.Sprite, count = 5, speed = 325): void {
    const lead = this.getPredictedPlayerPos(0.28);
    const baseAngle = Math.atan2(lead.y - boss.y, lead.x - boss.x);
    const spread = count >= 7 ? 0.19 : 0.24;
    const half = Math.floor(count / 2);

    const telegraph = this.add.graphics().setDepth(5);
    telegraph.lineStyle(3, 0xf43f5e, 0.8);
    for (let i = -half; i <= half; i++) {
      const a = baseAngle + i * spread;
      telegraph.lineBetween(boss.x, boss.y, boss.x + Math.cos(a) * 210, boss.y + Math.sin(a) * 210);
    }

    this.tweens.add({
      targets: telegraph,
      alpha: 0.2,
      duration: 540,
      onComplete: () => {
        telegraph.destroy();
        if (this.runEnded || !boss.active) return;

        if (boss.getData('animPrefix')) {
          boss.anims.stop();
          boss.setFrame(3);
          boss.setData('attackAnimUntilMs', this.elapsedMs + 300);
        }
        audioFx.assistSlash(count >= 7);

        for (let i = -half; i <= half; i++) {
          const a = baseAngle + i * spread;
          this.activeBlightOrbs.push({
            x: boss.x + Math.cos(a) * 26,
            y: boss.y + Math.sin(a) * 26,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            lifeMs: 2200,
            damage: 18,
            variant: 'elena_wave',
            angle: a,
          });
        }
      },
    });
  }

  private updateRiftShrines(dt: number): void {
    if (this.activeChunkShrines.size === 0) return;
    const activationRadius = 74;

    for (const shrine of this.activeChunkShrines.values()) {
      shrine.pulsePhase += dt * 0.004;

      if (shrine.state === 'idle' || shrine.state === 'igniting') {
        if (this.activeTrialShrine || this.bossSpawned) {
          if (shrine.chargeProgress > 0) {
            shrine.chargeProgress = Math.max(0, shrine.chargeProgress - (dt / 550) * 0.45);
            shrine.litCount = Math.floor(shrine.chargeProgress);
            if (shrine.chargeProgress <= 0) shrine.state = 'idle';
          }
          continue;
        }

        const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, shrine.x, shrine.y);
        if (dist <= activationRadius) {
          shrine.state = 'igniting';
          shrine.chargeProgress = Math.min(5, shrine.chargeProgress + dt / 550);
          const nextLit = Math.floor(shrine.chargeProgress);
          if (nextLit > shrine.litCount) {
            shrine.litCount = nextLit;
            audioFx.shrineFlame(nextLit);
            const ang = -Math.PI / 2 + ((nextLit - 1) * Math.PI * 2) / 5;
            const bx = shrine.x + Math.cos(ang) * 58;
            const by = shrine.y + Math.sin(ang) * 58;
            const spark = this.add.circle(bx, by, 8, 0xfbbf24, 0.72).setDepth(16);
            spark.setStrokeStyle(2, 0x38bdf8, 0.96);
            this.tweens.add({
              targets: spark,
              scale: 2.5,
              alpha: 0,
              duration: 280,
              onComplete: () => spark.destroy(),
            });
          }
          if (shrine.chargeProgress >= 5) {
            this.startShrineTrial(shrine);
          }
        } else if (shrine.chargeProgress > 0) {
          // Gentle cooldown if player dodges out briefly (never resets abruptly)
          shrine.chargeProgress = Math.max(0, shrine.chargeProgress - (dt / 550) * 0.4);
          shrine.litCount = Math.floor(shrine.chargeProgress);
          if (shrine.chargeProgress <= 0) {
            shrine.state = 'idle';
          }
        }
      } else if (shrine.state === 'trial') {
        shrine.trialLeftMs = Math.max(0, shrine.trialLeftMs - dt);
        const allElitesDown =
          shrine.trialElites.length > 0 && shrine.trialElites.every((e) => !e.active);
        if (allElitesDown || shrine.trialLeftMs <= 0) {
          this.completeShrineTrial(shrine);
        }
      }
    }
  }

  private startShrineTrial(shrine: ActiveRiftShrine): void {
    shrine.state = 'trial';
    shrine.trialLeftMs = shrine.trialMaxMs;
    shrine.trialElites = [];
    this.activeTrialShrine = shrine;

    this.triggerMicroShake(180, 0.007, true);
    const wave = this.add.circle(shrine.x, shrine.y, 24, 0xfbbf24, 0.25).setDepth(16);
    wave.setStrokeStyle(4, 0xf43f5e, 0.95);
    this.tweens.add({
      targets: wave,
      radius: 230,
      alpha: 0,
      duration: 440,
      ease: 'Cubic.easeOut',
      onComplete: () => wave.destroy(),
    });

    // Spawn 2 focused Sanctum mini-elites + 5 fast swarmers around the altar
    const eliteSpecs: Array<{ type: 'stalker' | 'brute'; ang: number }> = [
      { type: 'brute', ang: 0.4 },
      { type: 'stalker', ang: Math.PI + 0.4 },
    ];
    for (const spec of eliteSpecs) {
      const ex = shrine.x + Math.cos(spec.ang) * 195;
      const ey = shrine.y + Math.sin(spec.ang) * 195;
      const elite = this.spawnEnemy(spec.type, 1.45, 1.08, false, null, false, { x: ex, y: ey });
      if (elite) {
        elite.setTint(0xfef08a).setTintMode(Phaser.TintModes.MULTIPLY);
        elite.setData('isShrineElite', true);
        shrine.trialElites.push(elite);
      }
    }
    for (let i = 0; i < 5; i++) {
      const ang = (Math.PI * 2 * i) / 5 + 0.2;
      this.spawnEnemy('crawler', 0.95, 1.18, false, null, false, {
        x: shrine.x + Math.cos(ang) * 215,
        y: shrine.y + Math.sin(ang) * 215,
      });
    }

    this.spawnStatusPopup(shrine.x, shrine.y - 42, 'SANCTUM TRIAL · 10s!', '#fbbf24');
    this.bridge.onBannerAlert?.({
      kind: 'shrine',
      title: 'RIFT SHRINE AWAKENED',
      subtitle: 'Survive 10s or Slay Both Wardens for an AURA Supply Pod',
    });
    this.emitHud();
  }

  private completeShrineTrial(shrine: ActiveRiftShrine): void {
    shrine.state = 'completed';
    shrine.trialLeftMs = 0;
    this.completedShrineChunks.add(shrine.chunkKey);
    if (this.activeTrialShrine === shrine) {
      this.activeTrialShrine = null;
    }

    audioFx.shrineComplete();
    this.triggerMicroShake(150, 0.006, true);

    const burst = this.add.circle(shrine.x, shrine.y, 20, 0x34d399, 0.3).setDepth(17);
    burst.setStrokeStyle(4, 0xfbbf24, 0.98);
    this.tweens.add({
      targets: burst,
      radius: 200,
      alpha: 0,
      duration: 460,
      ease: 'Cubic.easeOut',
      onComplete: () => burst.destroy(),
    });

    // Reward: Immediate 15% HP + 20 CR, plus dropped AURA Supply Pod (+25% HP, +40 CR, free Skill Pick = +40% HP & +60 CR total)
    const heal = Math.max(15, Math.round(this.maxHp * 0.15));
    this.hp = Math.min(this.maxHp, this.hp + heal);
    this.bonusCredits += 20;
    this.spawnSupplyPodPickup(shrine.x, shrine.y);

    this.spawnStatusPopup(shrine.x, shrine.y - 44, `SHRINE CLEARED · +${heal} HP · +20 CR`, '#34d399');
    this.bridge.onBannerAlert?.({
      kind: 'shrine',
      title: 'SHRINE TRIAL COMPLETE',
      subtitle: 'AURA Supply Pod Dropped — Collect for Full Reward',
    });
    this.emitHud();
  }

  private updateMidEliteBehavior(dt: number): void {
    const elite = this.midEliteSprite;
    if (!elite || !elite.active) return;
    const stunUntil = (elite.getData('stunUntilMs') as number) || 0;
    if (this.elapsedMs < stunUntil) return;

    this.midEliteSlamTimerMs -= dt;
    if (this.midEliteSlamTimerMs <= 0) {
      this.midEliteSlamTimerMs = 3600;
      const dist = Phaser.Math.Distance.Between(elite.x, elite.y, this.player.x, this.player.y);
      if (dist <= 420) {
        this.castRedZoneSlam(this.player.x, this.player.y, 92, 18, 940, elite);
      }
    }
  }

  private castRedZoneSlam(
    targetX: number,
    targetY: number,
    radius: number,
    damage: number,
    windupMs: number,
    caster?: Phaser.Physics.Arcade.Sprite | null
  ): void {
    const outer = this.add.circle(targetX, targetY, radius, 0xf43f5e, 0.16);
    outer.setStrokeStyle(3, 0xf43f5e, 0.95);
    outer.setDepth(5);

    const inner = this.add.circle(targetX, targetY, 6, 0xf43f5e, 0.38);
    inner.setDepth(5);

    this.tweens.add({
      targets: inner,
      radius,
      duration: windupMs,
      onComplete: () => {
        outer.destroy();
        inner.destroy();
        if (this.runEnded) return;

        if (caster && caster.active && caster.getData('animPrefix')) {
          caster.anims.stop();
          caster.setFrame(3);
          caster.setData('attackAnimUntilMs', this.elapsedMs + 320);
        }

        audioFx.slamImpact();
        this.triggerMicroShake(140, 0.006, true);

        const blast = this.add.circle(targetX, targetY, radius, 0xfb7185, 0.42);
        blast.setStrokeStyle(3.5, 0xfbbf24, 0.92);
        blast.setDepth(9);
        this.tweens.add({
          targets: blast,
          alpha: 0,
          scale: 1.09,
          duration: 230,
          onComplete: () => blast.destroy(),
        });

        const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, targetX, targetY);
        if (dist <= radius && this.playerInvulnMs <= 0) {
          this.applyDamageToPlayer(damage);
        }
      },
    });
  }

  private castElenaLineSlash(boss: Phaser.Physics.Arcade.Sprite): void {
    this.elenaShadowBlinkNearPlayer(boss);
    const lead = this.getPredictedPlayerPos(0.3);
    const angle = Math.atan2(lead.y - boss.y, lead.x - boss.x);
    const length = 300;
    const width = 56;
    const midX = boss.x + Math.cos(angle) * (length * 0.5);
    const midY = boss.y + Math.sin(angle) * (length * 0.5);

    const rect = this.add.rectangle(midX, midY, length, width, 0xf43f5e, 0.22);
    rect.setStrokeStyle(2.5, 0xf43f5e, 0.95);
    rect.setRotation(angle);
    rect.setDepth(5);

    this.tweens.add({
      targets: rect,
      fillAlpha: 0.48,
      duration: 540,
      onComplete: () => {
        rect.destroy();
        if (this.runEnded || !boss.active) return;

        const endX = boss.x + Math.cos(angle) * 260;
        const endY = boss.y + Math.sin(angle) * 260;

        if (boss.getData('animPrefix')) {
          boss.anims.stop();
          boss.setFrame(3);
          boss.setData('attackAnimUntilMs', this.elapsedMs + 300);
        }

        const slash = this.add.graphics().setDepth(13);
        slash.lineStyle(12, 0xfbbf24, 0.42);
        slash.lineBetween(boss.x, boss.y, endX, endY);
        slash.lineStyle(5, 0xf8fafc, 0.98);
        slash.lineBetween(boss.x, boss.y, endX, endY);
        this.tweens.add({
          targets: slash,
          alpha: 0,
          duration: 240,
          onComplete: () => slash.destroy(),
        });

        const vx = endX - boss.x;
        const vy = endY - boss.y;
        const segLenSq = vx * vx + vy * vy || 1;
        const t = Phaser.Math.Clamp(
          ((this.player.x - boss.x) * vx + (this.player.y - boss.y) * vy) / segLenSq,
          0,
          1
        );
        const nearX = boss.x + vx * t;
        const nearY = boss.y + vy * t;
        const hitDist = Phaser.Math.Distance.Between(this.player.x, this.player.y, nearX, nearY);

        boss.setPosition(endX, endY);
        audioFx.assistSlash(false);

        if (hitDist <= 36 && this.dashTimeLeftMs <= 0 && this.playerInvulnMs <= 0) {
          this.applyDamageToPlayer(28);
        }
      },
    });
  }

  private triggerDashTutorialMoment(): void {
    if (this.dashTutorialTriggered || this.runEnded) return;
    this.dashTutorialTriggered = true;
    this.dashUnlocked = true;
    this.dashTutorialAwaitingTap = true;
    this.dashCooldownLeftMs = 0;
    this.clearPressedKeys();
    this.emitHud();
    this.scene.pause();
    this.bridge.onDashTutorialPrompt();
  }

  private applyDamageToPlayer(dmg: number): void {
    if (this.runEnded || this.playerInvulnMs > 0) return;
    if (this.devGodMode) {
      this.playerInvulnMs = 360;
      this.spawnStatusPopup(this.player.x, this.player.y - 34, `GOD · 0 (-${dmg})`, '#34d399');
      return;
    }
    const criticalHpThreshold = Math.max(15, Math.round(this.maxHp * 0.2));
    const minSurviveHp = Math.max(15, Math.round(this.maxHp * 0.15));
    const isFirstAssistTutorialRescue =
      this.bridge.isFirstStage1Run &&
      !this.assistTutorialTriggered &&
      this.hp - dmg <= criticalHpThreshold &&
      (this.eliteSurgeSiegeActive || this.riftClosurePct >= 80);

    if (isFirstAssistTutorialRescue) {
      // Prevent player death at critical ~15-20% HP and trigger Isabella's heroic last-second rescue
      this.hp = Math.max(minSurviveHp, this.hp - dmg);
      this.playerInvulnMs = 800;
      this.player.setTint(0xf43f5e).setTintMode(Phaser.TintModes.FILL);
      this.triggerMicroShake(150, 0.009, true);
      this.time.delayedCall(120, () => {
        if (this.player.active) {
          this.player.clearTint();
          this.player.setTintMode(Phaser.TintModes.MULTIPLY);
        }
      });
      this.triggerAssistTutorialMoment();
      return;
    }

    // Safety floor before mid-run Dash tutorial in Stage 1-1 so player never dies to early mobs
    const earlyTutorialShield = this.bridge.isFirstStage1Run && !this.dashTutorialTriggered;
    this.hp = earlyTutorialShield ? Math.max(Math.round(this.maxHp * 0.35), this.hp - dmg) : Math.max(0, this.hp - dmg);
    this.playerInvulnMs = 460;

    this.player.setTint(0xf43f5e).setTintMode(Phaser.TintModes.FILL);
    this.triggerMicroShake(125, 0.0065, true);
    this.time.delayedCall(120, () => {
      if (this.player.active) {
        this.player.clearTint();
        this.player.setTintMode(Phaser.TintModes.MULTIPLY);
      }
    });

    this.emitHud();
    if (this.hp <= 0) {
      this.finishRun(false);
    }
  }

  private triggerMicroShake(durationMs: number, intensity: number, force = false): void {
    const now = this.elapsedMs;
    if (!force && now - this.lastShakeAtMs < 140) return;
    this.lastShakeAtMs = now;
    this.cameras.main.shake(durationMs, intensity, false);
  }

  private updateEnemies(dt: number): void {
    const px = this.player.x;
    const py = this.player.y;
    const children = this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];

    for (const enemy of children) {
      if (!enemy.active) continue;

      const orbitCd = (enemy.getData('orbitCd') as number) || 0;
      if (orbitCd > 0) {
        enemy.setData('orbitCd', orbitCd - dt);
      }

      if (this.elapsedMs < ((enemy.getData('burnUntilMs') as number) || 0)) {
        const burnTick = ((enemy.getData('burnTickMs') as number) ?? 500) - dt;
        enemy.setData('burnTickMs', burnTick <= 0 ? 500 : burnTick);
        if (burnTick <= 0) {
          this.damageEnemy(enemy, (enemy.getData('burnDmg') as number) || 1, 'Fire', false, 'ember_zone');
          if (!enemy.active) continue;
        }
      }

      const stunUntil = (enemy.getData('stunUntilMs') as number) || 0;
      if (this.elapsedMs < stunUntil) {
        const body = enemy.body as Phaser.Physics.Arcade.Body;
        body.setVelocity(0, 0);
        enemy.setTint(0xfbbf24).setTintMode(Phaser.TintModes.MULTIPLY);
        continue;
      }

      const isBoss = Boolean(enemy.getData('isBoss'));
      const isMidElite = Boolean(enemy.getData('isMidElitePod'));
      if (isBoss && this.bossPausedMoveMs > 0) {
        const body = enemy.body as Phaser.Physics.Arcade.Body;
        body.setVelocity(0, 0);
        continue;
      }

      const dx = px - enemy.x;
      const dy = py - enemy.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 660 && !isBoss && !isMidElite) {
        const angle = Math.random() * Math.PI * 2;
        enemy.setPosition(px + Math.cos(angle) * 340, py + Math.sin(angle) * 340);
        continue;
      }

      if (dist > 1) {
        const chilled = this.elapsedMs < ((enemy.getData('chillUntilMs') as number) || 0);
        const baseSpd = (enemy.getData('speed') as number) || 85;
        const spd = chilled ? baseSpd * 0.65 : baseSpd;
        const body = enemy.body as Phaser.Physics.Arcade.Body;
        body.setVelocity((dx / dist) * spd, (dy / dist) * spd);

        if (chilled) {
          enemy.setTint(0x7dd3fc).setTintMode(Phaser.TintModes.MULTIPLY);
        } else if (enemy.getData('isEliteSurge') || isMidElite) {
          enemy.setTint(0xfef08a).setTintMode(Phaser.TintModes.MULTIPLY);
        }

        // All 6 animated sprite sheets face RIGHT natively -> clean uniform flip
        if (Math.abs(dx) > 6) {
          enemy.setFlipX(dx < 0);
        }

        const animPrefix = enemy.getData('animPrefix') as string | null;
        const baseSx = (enemy.getData('baseScaleX') as number) || enemy.scaleX || 1;
        const baseSy = (enemy.getData('baseScaleY') as number) || enemy.scaleY || 1;
        const attackAnimUntil = (enemy.getData('attackAnimUntilMs') as number) || 0;
        const attackCdUntil = (enemy.getData('attackCdUntilMs') as number) || 0;
        const eType = enemy.getData('enemyType') as string;
        const strikeRange = isBoss ? 116 : eType === 'brute' ? 96 : eType === 'stalker' ? 84 : 74;

        // Blight Cantor (void_wisp) ranged crimson orb cast at mid-range
        if (
          eType === 'void_wisp' &&
          !isBoss &&
          dist >= 130 &&
          dist <= 295 &&
          this.activeBlightOrbs.length < 8
        ) {
          const castCdUntil = (enemy.getData('castCdUntilMs') as number) || 0;
          if (this.elapsedMs >= castCdUntil) {
            enemy.setData('castCdUntilMs', this.elapsedMs + 3400 + Math.random() * 900);
            enemy.setData('attackAnimUntilMs', this.elapsedMs + 360);
            if (animPrefix && this.anims.exists(`${animPrefix}_attack`)) {
              enemy.anims.play(`${animPrefix}_attack`, true);
            }
            const castAngle = Math.atan2(dy, dx);
            this.activeBlightOrbs.push({
              x: enemy.x + Math.cos(castAngle) * 18,
              y: enemy.y + Math.sin(castAngle) * 18,
              vx: Math.cos(castAngle) * 168,
              vy: Math.sin(castAngle) * 168,
              lifeMs: 2500,
              damage: 9,
            });
          }
        }

        // Trigger close-range attack animation + crimson swipe arc when engaging Hero
        if (dist <= strikeRange && this.elapsedMs >= attackCdUntil) {
          enemy.setData('attackAnimUntilMs', this.elapsedMs + 290);
          enemy.setData('attackCdUntilMs', this.elapsedMs + (isBoss ? 1150 : 950));
          if (animPrefix && this.anims.exists(`${animPrefix}_attack`)) {
            enemy.anims.play(`${animPrefix}_attack`, true);
          }
          const swipeAngle = Math.atan2(dy, dx);
          this.spawnEnemySlashArc(
            enemy.x + Math.cos(swipeAngle) * 20,
            enemy.y + Math.sin(swipeAngle) * 20,
            swipeAngle,
            isBoss || eType === 'brute'
          );
        } else if (this.elapsedMs >= attackAnimUntil) {
          if (animPrefix && this.anims.exists(`${animPrefix}_walk`)) {
            enemy.anims.play(`${animPrefix}_walk`, true);
          }
        }

        // Smooth levitation glide for Blight Cantor; elastic stride bounce for grounded units
        const phase = ((enemy.getData('animOffset') as number) || 0) + this.elapsedMs * 0.013;
        const atkBoost = this.elapsedMs < attackAnimUntil ? 1.09 : 1;
        if (eType === 'void_wisp' && !isBoss) {
          const hover = Math.sin(phase * 0.55) * 0.025;
          enemy.setScale(baseSx * (1 + hover) * atkBoost, baseSy * (1 - hover * 0.5) * atkBoost);
        } else {
          const bounce = Math.abs(Math.sin(phase));
          enemy.setScale(
            baseSx * (1 + bounce * 0.035) * atkBoost,
            baseSy * (1 - bounce * 0.045) * atkBoost
          );
        }
        enemy.setAngle(0);
      }
    }
  }

  private spawnHeroSlashArc(angle: number, isHeavy = false): void {
    const sx = this.player.x + Math.cos(angle) * 26;
    const sy = this.player.y + Math.sin(angle) * 26;
    if (this.textures.exists('vfx_combat_sheet')) {
      const fx = this.add
        .sprite(sx, sy, 'vfx_combat_sheet', 0)
        .setDepth(14)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setRotation(angle)
        .setDisplaySize(isHeavy ? 88 : 66, isHeavy ? 88 : 66)
        .setAlpha(0.95);
      this.tweens.add({
        targets: fx,
        scaleX: fx.scaleX * 1.24,
        scaleY: fx.scaleY * 1.15,
        alpha: 0,
        duration: 165,
        ease: 'Cubic.easeOut',
        onComplete: () => fx.destroy(),
      });
      return;
    }

    const g = this.add.graphics().setDepth(14);
    const radius = isHeavy ? 34 : 26;
    g.lineStyle(isHeavy ? 6 : 4.5, 0x38bdf8, 0.92);
    g.beginPath();
    g.arc(sx, sy, radius, angle - 0.95, angle + 0.95, false);
    g.strokePath();
    g.lineStyle(2, 0xffffff, 1);
    g.beginPath();
    g.arc(sx, sy, radius - 2, angle - 0.72, angle + 0.72, false);
    g.strokePath();

    this.tweens.add({
      targets: g,
      alpha: 0,
      duration: 145,
      onComplete: () => g.destroy(),
    });
  }

  private spawnEnemySlashArc(x: number, y: number, angle: number, isHeavy: boolean): void {
    if (this.textures.exists('vfx_combat_sheet')) {
      const fx = this.add
        .sprite(x, y, 'vfx_combat_sheet', 1)
        .setDepth(13)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setRotation(angle)
        .setDisplaySize(isHeavy ? 86 : 58, isHeavy ? 86 : 58)
        .setAlpha(0.9);
      this.tweens.add({
        targets: fx,
        scaleX: fx.scaleX * 1.18,
        scaleY: fx.scaleY * 1.18,
        alpha: 0,
        duration: 175,
        ease: 'Cubic.easeOut',
        onComplete: () => fx.destroy(),
      });
      return;
    }

    const g = this.add.graphics().setDepth(13);
    const radius = isHeavy ? 34 : 22;
    g.lineStyle(isHeavy ? 5 : 3.5, 0xf43f5e, 0.85);
    g.beginPath();
    g.arc(x, y, radius, angle - 0.85, angle + 0.85, false);
    g.strokePath();
    g.lineStyle(1.8, 0xfde047, 0.95);
    g.beginPath();
    g.arc(x, y, radius - 2, angle - 0.55, angle + 0.55, false);
    g.strokePath();

    this.tweens.add({
      targets: g,
      alpha: 0,
      duration: 165,
      onComplete: () => g.destroy(),
    });
  }

  private spawnAdditiveBurstVfx(
    x: number,
    y: number,
    frameIdx: 2 | 3,
    size: number,
    durationMs = 360
  ): void {
    if (!this.textures.exists('vfx_combat_sheet')) return;
    const fx = this.add
      .sprite(x, y, 'vfx_combat_sheet', frameIdx)
      .setDepth(11)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(size * 0.55, size * 0.55)
      .setAlpha(0.92);
    this.tweens.add({
      targets: fx,
      displayWidth: size,
      displayHeight: size,
      angle: frameIdx === 3 ? 110 : 18,
      alpha: 0,
      duration: durationMs,
      ease: 'Cubic.easeOut',
      onComplete: () => fx.destroy(),
    });
  }

  private drawContactShadows(): void {
    this.shadowGraphics.clear();

    // Procedural 5-Flame Rift Shrines (marble dais + activation rune ring + 5 sequential braziers)
    for (const shrine of this.activeChunkShrines.values()) {
      const sx = shrine.x;
      const sy = shrine.y;
      const isTrial = shrine.state === 'trial';
      const isCompleted = shrine.state === 'completed';
      const isIgniting = shrine.state === 'igniting';
      const ringPulse = 0.58 + Math.sin(shrine.pulsePhase * 2) * 0.22;

      // Cracked Eden marble floor dais & rune circle
      this.shadowGraphics.fillStyle(0x0b0d12, isCompleted ? 0.26 : 0.45);
      this.shadowGraphics.fillCircle(sx, sy, 74);
      const ringColor = isCompleted
        ? 0x34d399
        : isTrial
        ? 0xf43f5e
        : isIgniting
        ? 0xfbbf24
        : 0x38bdf8;
      this.shadowGraphics.lineStyle(isTrial || isIgniting ? 3 : 2, ringColor, isCompleted ? 0.35 : ringPulse);
      this.shadowGraphics.strokeCircle(sx, sy, 74);

      // Subtle inner sanctum glyph ring + central marble pedestal
      this.shadowGraphics.lineStyle(1.5, ringColor, isCompleted ? 0.2 : 0.45);
      this.shadowGraphics.strokeCircle(sx, sy, 32);
      this.shadowGraphics.fillStyle(0x1e293b, 0.92);
      this.shadowGraphics.fillRoundedRect(sx - 13, sy - 13, 26, 26, 6);
      this.shadowGraphics.lineStyle(2, isCompleted ? 0x34d399 : 0xe2e8f0, 0.85);
      this.shadowGraphics.strokeRoundedRect(sx - 13, sy - 13, 26, 26, 6);
      this.shadowGraphics.fillStyle(ringColor, isCompleted ? 0.45 : 0.95);
      this.shadowGraphics.fillCircle(sx, sy, 5);

      // 5 Stone Braziers lighting sequentially 1->2->3->4->5 (and extinguishing 5->0 over 10s trial)
      const activeFlames = isCompleted
        ? 0
        : isTrial
        ? Math.ceil((shrine.trialLeftMs / Math.max(1, shrine.trialMaxMs)) * 5)
        : Math.floor(shrine.chargeProgress);
      const nextChargeFrac =
        !isCompleted && !isTrial ? shrine.chargeProgress - Math.floor(shrine.chargeProgress) : 0;

      for (let i = 0; i < 5; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        const bx = sx + Math.cos(ang) * 58;
        const by = sy + Math.sin(ang) * 58;
        const lit = i < activeFlames;
        const chargingThis = !isTrial && !isCompleted && i === activeFlames && nextChargeFrac > 0.02;

        // Stone brazier basin
        this.shadowGraphics.fillStyle(0x0f172a, 0.95);
        this.shadowGraphics.fillCircle(bx, by, 10);
        this.shadowGraphics.lineStyle(2, lit ? (isTrial ? 0xf43f5e : 0xfbbf24) : 0x64748b, lit ? 1 : 0.7);
        this.shadowGraphics.strokeCircle(bx, by, 10);

        if (chargingThis) {
          this.shadowGraphics.lineStyle(3, 0x38bdf8, 0.95);
          this.shadowGraphics.beginPath();
          this.shadowGraphics.arc(bx, by, 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * nextChargeFrac, false);
          this.shadowGraphics.strokePath();
        }

        if (lit) {
          const flicker = 1 + Math.sin(this.elapsedMs * 0.02 + i * 1.4) * 0.16;
          this.shadowGraphics.fillStyle(isTrial ? 0xf43f5e : 0xf97316, 0.35);
          this.shadowGraphics.fillCircle(bx, by - 2, 14 * flicker);
          this.shadowGraphics.fillStyle(isTrial ? 0xfb7185 : 0xfbbf24, 0.94);
          this.shadowGraphics.fillCircle(bx, by - 3, 6.8 * flicker);
          this.shadowGraphics.fillStyle(0xfef9c3, 0.98);
          this.shadowGraphics.fillCircle(bx, by - 4, 3.2);
        }
      }
    }

    // Grounded rectangular ambient occlusion beneath Sanctum barricade wall blocks
    const pillars = this.pillars.getChildren() as Phaser.Physics.Arcade.Sprite[];
    for (const pillar of pillars) {
      if (!pillar.active) continue;
      this.shadowGraphics.fillStyle(0x000000, 0.42);
      this.shadowGraphics.fillRoundedRect(pillar.x - 30, pillar.y + 8, 60, 22, 8);
    }

    // Subtle golden highlight ring beneath active breakable supply crates
    const crates = this.crates.getChildren() as Phaser.Physics.Arcade.Sprite[];
    for (const crate of crates) {
      if (!crate.active) continue;
      this.shadowGraphics.fillStyle(0x000000, 0.36);
      this.shadowGraphics.fillEllipse(crate.x, crate.y + 18, 44, 16);
      this.shadowGraphics.lineStyle(1.6, 0xfbbf24, 0.62);
      this.shadowGraphics.strokeEllipse(crate.x, crate.y + 18, 48, 18);
    }

    // Pulsing ground shimmer beneath dropped field pickups
    const pickups = this.pickups.getChildren() as Phaser.Physics.Arcade.Sprite[];
    const pulse = 0.7 + Math.sin(this.elapsedMs * 0.01) * 0.25;
    for (const p of pickups) {
      if (!p.active) continue;
      const kind = p.getData('kind') as string;
      if (kind === 'supply_pod') {
        this.shadowGraphics.lineStyle(3, 0xfbbf24, pulse);
        this.shadowGraphics.strokeCircle(p.x, p.y, 26);
        this.shadowGraphics.lineStyle(2, 0x38bdf8, pulse);
        this.shadowGraphics.strokeCircle(p.x, p.y, 19);
      } else {
        const color = kind === 'magnet' ? 0x38bdf8 : kind === 'medkit' ? 0x34d399 : 0xfbbf24;
        this.shadowGraphics.lineStyle(2, color, pulse);
        this.shadowGraphics.strokeCircle(p.x, p.y, 18);
      }
    }

    if (this.player?.active) {
      // High-contrast dark shadow + bright electric-cyan AURA hero beacon ring (gold pulse during Overdrive)
      const py = this.player.y + 24;
      const inOverdrive = this.overdriveLeftMs > 0;
      this.shadowGraphics.fillStyle(0x000000, 0.45);
      this.shadowGraphics.fillEllipse(this.player.x, py, 38, 15);
      this.shadowGraphics.fillStyle(inOverdrive ? 0xfbbf24 : 0x38bdf8, inOverdrive ? 0.24 : 0.16);
      this.shadowGraphics.fillEllipse(this.player.x, py, inOverdrive ? 56 : 48, inOverdrive ? 24 : 20);
      this.shadowGraphics.lineStyle(inOverdrive ? 3 : 2.5, inOverdrive ? 0xfbbf24 : 0x38bdf8, 0.92);
      this.shadowGraphics.strokeEllipse(this.player.x, py, inOverdrive ? 56 : 48, inOverdrive ? 24 : 20);
    }

    // Active Tag-In Squad Companion beacon ring
    if (this.assistCompanion?.active) {
      const cy = this.assistCompanion.y + 24;
      const isElena = this.assistCompanionId === 'elena_voss';
      const ringColor = isElena ? 0x34d399 : 0xf97316;
      this.shadowGraphics.fillStyle(0x000000, 0.45);
      this.shadowGraphics.fillEllipse(this.assistCompanion.x, cy, 38, 15);
      this.shadowGraphics.fillStyle(ringColor, 0.22);
      this.shadowGraphics.fillEllipse(this.assistCompanion.x, cy, 50, 22);
      this.shadowGraphics.lineStyle(2.6, 0xfbbf24, 0.94);
      this.shadowGraphics.strokeEllipse(this.assistCompanion.x, cy, 50, 22);
    }

    const enemies = this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];
    for (const enemy of enemies) {
      if (!enemy.active) continue;
      const isBoss = Boolean(enemy.getData('isBoss'));
      const isElite = Boolean(
        enemy.getData('isEliteSurge') || enemy.getData('isMidElitePod') || enemy.getData('isShrineElite')
      );
      const w = Math.max(24, enemy.displayWidth * 0.56);
      const h = Math.max(10, w * 0.34);
      const sy = enemy.y + enemy.displayHeight * 0.38;

      this.shadowGraphics.fillStyle(0x000000, isBoss ? 0.5 : 0.38);
      this.shadowGraphics.fillEllipse(enemy.x, sy, w, h);

      if (isBoss) {
        const isElena = enemy.getData('bossKind') === 'elena';
        const phase2 = isElena && this.bossPhase === 2;
        this.shadowGraphics.lineStyle(phase2 ? 3.5 : 2.8, phase2 ? 0xf43f5e : isElena ? 0xfbbf24 : 0xf43f5e, 0.94);
        this.shadowGraphics.strokeEllipse(enemy.x, sy, w + (phase2 ? 24 : 16), h + (phase2 ? 10 : 7));
      } else if (isElite) {
        this.shadowGraphics.lineStyle(2.4, 0xfbbf24, 0.9);
        this.shadowGraphics.strokeEllipse(enemy.x, sy, w + 10, h + 5);
      } else {
        this.shadowGraphics.lineStyle(1.5, 0xf43f5e, 0.52);
        this.shadowGraphics.strokeEllipse(enemy.x, sy, w + 4, h + 2);
      }
    }
  }

  private drawEnemyHpBars(): void {
    this.hpBarGraphics.clear();

    // Progressive Kill Streak "Glowing Hands" & AURA Overdrive twin-hand flares on Hero
    if (this.player?.active && !this.riftSealFinaleActive) {
      const inOverdrive = this.overdriveLeftMs > 0;
      const streak = this.killStreak;
      if (inOverdrive || streak >= 10) {
        const flip = this.player.flipX ? -1 : 1;
        const pulse = 1 + Math.sin(this.elapsedMs * (inOverdrive ? 0.026 : 0.018)) * 0.22;
        const leftHandX = this.player.x - flip * 14;
        const leftHandY = this.player.y + 6;
        const rightHandX = this.player.x + flip * 16;
        const rightHandY = this.player.y + 3;
        const hands: Array<[number, number]> = [
          [leftHandX, leftHandY],
          [rightHandX, rightHandY],
        ];
        const tier = inOverdrive ? 3 : streak >= 25 ? 2 : 1;
        const outerColor = tier === 3 ? 0xfbbf24 : 0x38bdf8;
        const coreColor = tier >= 2 ? 0xfef08a : 0xe0f2fe;
        const outerR = (tier === 3 ? 11.5 : tier === 2 ? 8.5 : 6) * pulse;
        const innerR = (tier === 3 ? 5.2 : tier === 2 ? 3.8 : 2.6) * pulse;

        for (const [hx, hy] of hands) {
          this.hpBarGraphics.fillStyle(outerColor, tier === 3 ? 0.42 : tier === 2 ? 0.34 : 0.26);
          this.hpBarGraphics.fillCircle(hx, hy, outerR);
          this.hpBarGraphics.fillStyle(coreColor, 0.95);
          this.hpBarGraphics.fillCircle(hx, hy, innerR);
          if (tier === 3) {
            this.hpBarGraphics.lineStyle(1.8, 0x38bdf8, 0.92);
            this.hpBarGraphics.strokeCircle(hx, hy, outerR + 2.5);
          }
        }
      }

      // Diegetic compact under-hero HP & Dash charge bar so mobile eyes never leave combat
      const hpPct = Phaser.Math.Clamp(this.hp / Math.max(1, this.maxHp), 0, 1);
      const barW = 40;
      const bx = this.player.x - barW / 2;
      const by = this.player.y + 34;
      const hpColor = hpPct > 0.55 ? 0x34d399 : hpPct > 0.28 ? 0xfbbf24 : 0xf43f5e;
      this.hpBarGraphics.fillStyle(0x090b10, 0.82);
      this.hpBarGraphics.fillRect(bx - 1, by - 1, barW + 2, 6);
      this.hpBarGraphics.fillStyle(hpColor, 0.96);
      this.hpBarGraphics.fillRect(bx, by, Math.max(2, barW * hpPct), 4);

      if (this.dashUnlocked) {
        const dashPct = Phaser.Math.Clamp(
          (DASH_COOLDOWN_MS - this.dashCooldownLeftMs) / DASH_COOLDOWN_MS,
          0,
          1
        );
        this.hpBarGraphics.fillStyle(0x090b10, 0.72);
        this.hpBarGraphics.fillRect(bx, by + 6, barW, 2);
        this.hpBarGraphics.fillStyle(dashPct >= 1 ? 0x38bdf8 : 0x64748b, 0.92);
        this.hpBarGraphics.fillRect(bx, by + 6, barW * dashPct, 2);
      }
    }

    // Diegetic Boss Aegis Hexagonal Barrier (1-5 Warden) & Phase II Crimson Aura (1-10 Elena)
    if (this.bossSprite?.active && !this.riftSealFinaleActive) {
      const boss = this.bossSprite;
      const kind = boss.getData('bossKind') as 'alpha' | 'elena' | null;
      if (kind === 'alpha' && this.bossShieldHp > 0 && this.bossShieldMaxHp > 0) {
        const shieldFrac = this.bossShieldHp / this.bossShieldMaxHp;
        const rot = this.elapsedMs * 0.0014;
        const hexR = 54 + Math.sin(this.elapsedMs * 0.008) * 2.5;
        this.hpBarGraphics.fillStyle(0xfbbf24, 0.08 + shieldFrac * 0.1);
        this.hpBarGraphics.lineStyle(2.8, 0xfbbf24, 0.72 + shieldFrac * 0.26);
        this.hpBarGraphics.beginPath();
        for (let i = 0; i <= 6; i++) {
          const a = rot + (i * Math.PI) / 3;
          const px = boss.x + Math.cos(a) * hexR;
          const py = boss.y + Math.sin(a) * hexR;
          if (i === 0) this.hpBarGraphics.moveTo(px, py);
          else this.hpBarGraphics.lineTo(px, py);
        }
        this.hpBarGraphics.closePath();
        this.hpBarGraphics.fillPath();
        this.hpBarGraphics.strokePath();
      } else if (kind === 'alpha' && this.elapsedMs < this.bossStaggerUntilMs) {
        // Spinning stagger stars above Warden while vulnerable
        const spin = this.elapsedMs * 0.009;
        for (let i = 0; i < 3; i++) {
          const a = spin + (i * Math.PI * 2) / 3;
          const sx = boss.x + Math.cos(a) * 22;
          const sy = boss.y - 46 + Math.sin(a) * 7;
          this.hpBarGraphics.fillStyle(0xfef08a, 0.96);
          this.hpBarGraphics.fillCircle(sx, sy, 3.6);
        }
      } else if (kind === 'elena' && this.bossPhase === 2) {
        const rot = this.elapsedMs * 0.0055;
        this.hpBarGraphics.lineStyle(2.4, 0xf43f5e, 0.72);
        this.hpBarGraphics.beginPath();
        this.hpBarGraphics.arc(boss.x, boss.y, 44, rot, rot + 2.1, false);
        this.hpBarGraphics.strokePath();
        this.hpBarGraphics.lineStyle(2, 0xfbbf24, 0.85);
        this.hpBarGraphics.beginPath();
        this.hpBarGraphics.arc(boss.x, boss.y, 44, rot + Math.PI, rot + Math.PI + 2.1, false);
        this.hpBarGraphics.strokePath();
      }
    }

    const enemies = this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];
    for (const enemy of enemies) {
      if (!enemy.active) continue;
      const isBoss = Boolean(enemy.getData('isBoss'));
      if (isBoss) continue; // Boss already has a top HUD bar
      const hp = (enemy.getData('hp') as number) || 0;
      const maxHp = (enemy.getData('maxHp') as number) || 1;
      const isElite = Boolean(
        enemy.getData('isEliteSurge') || enemy.getData('isMidElitePod') || enemy.getData('isShrineElite')
      );
      if (!isElite && hp >= maxHp) continue;

      const pct = Phaser.Math.Clamp(hp / Math.max(1, maxHp), 0, 1);
      const barW = isElite ? 44 : 28;
      const barH = isElite ? 5 : 4;
      const bx = enemy.x - barW / 2;
      const by = enemy.y - enemy.displayHeight * 0.52;

      this.hpBarGraphics.fillStyle(0x090b10, 0.82);
      this.hpBarGraphics.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
      this.hpBarGraphics.fillStyle(isElite ? 0xfbbf24 : 0xf43f5e, 0.95);
      this.hpBarGraphics.fillRect(bx, by, Math.max(2, barW * pct), barH);
    }
  }

  private updateWeaponsAndSkills(dt: number): void {
    const hasteLvl = this.skillLevels.kinetic_haste ?? 0;
    const baseCdMult = hasteLvl === 1 ? 0.94 : hasteLvl === 2 ? 0.88 : hasteLvl >= 3 ? 0.82 : 1;
    const cdMult = baseCdMult * (this.overdriveLeftMs > 0 ? 0.78 : 1);

    // Calmer starter Combat Dagger tempo so early waves stay engaging and skills/fusions shine!
    const daggerLvl = this.skillLevels.dual_daggers ?? 1;
    const baseCd = this.baseAttack >= 38 ? 460 : 540;
    this.daggerTimerMs += dt;
    if (this.daggerTimerMs >= baseCd * cdMult) {
      this.daggerTimerMs = 0;
      this.fireDualDaggers(daggerLvl);
    }

    const orbitLvl = this.skillLevels.orbiting_blades ?? 0;
    this.orbitGraphics.clear();
    if (orbitLvl > 0) {
      this.updateOrbitingBlades(orbitLvl, dt);
    }

    const novaLvl = this.skillLevels.rift_nova ?? 0;
    if (novaLvl > 0) {
      const novaCd = novaLvl >= 3 ? 2100 : 2700;
      this.novaTimerMs += dt;
      if (this.novaTimerMs >= novaCd * cdMult) {
        this.novaTimerMs = 0;
        this.triggerRiftNova(novaLvl);
      }
    }

    const arcLvl = this.skillLevels.neural_arc ?? 0;
    if (arcLvl > 0) {
      const arcCd = arcLvl >= 3 ? 1450 : 1850;
      this.arcTimerMs += dt;
      if (this.arcTimerMs >= arcCd * cdMult) {
        this.arcTimerMs = 0;
        this.triggerNeuralArc(arcLvl);
      }
    }

    const fanLvl = this.skillLevels.blade_fan ?? 0;
    if (fanLvl > 0) {
      const fanCd = fanLvl >= 4 ? 1450 : 2000;
      this.fanTimerMs += dt;
      if (this.fanTimerMs >= fanCd * cdMult) {
        this.fanTimerMs = 0;
        this.fireBladeFan(fanLvl);
      }
    }

    // 4 Elemental Active Arts (Fire / Earth / Water / Wind)
    const emberLvl = this.skillLevels.ember_zone ?? 0;
    if (emberLvl > 0) {
      const emberCd = emberLvl >= 3 ? 2350 : 2950;
      this.emberTimerMs += dt;
      if (this.emberTimerMs >= emberCd * cdMult) {
        this.emberTimerMs = 0;
        this.castEmberZone(emberLvl);
      }
    }

    const seismicLvl = this.skillLevels.seismic_slam ?? 0;
    if (seismicLvl > 0) {
      const seismicCd = seismicLvl >= 3 ? 2450 : 3000;
      this.seismicTimerMs += dt;
      if (this.seismicTimerMs >= seismicCd * cdMult) {
        this.seismicTimerMs = 0;
        this.castSeismicSlam(seismicLvl);
      }
    }

    const tidalLvl = this.skillLevels.tidal_wave ?? 0;
    if (tidalLvl > 0) {
      const tidalCd = tidalLvl >= 3 ? 2050 : 2550;
      this.tidalTimerMs += dt;
      if (this.tidalTimerMs >= tidalCd * cdMult) {
        this.tidalTimerMs = 0;
        this.castTidalWave(tidalLvl);
      }
    }

    const galeLvl = this.skillLevels.gale_blades ?? 0;
    if (galeLvl > 0) {
      const galeCd = galeLvl >= 3 ? 1750 : 2200;
      this.galeTimerMs += dt;
      if (this.galeTimerMs >= galeCd * cdMult) {
        this.galeTimerMs = 0;
        this.castGaleBlades(galeLvl);
      }
    }

    // Cross-element fusions (auto-active once both paired elements reach Lv.3)
    if (this.fusedSkills.has('steam_burst')) {
      this.steamTimerMs += dt;
      if (this.steamTimerMs >= 4200 * cdMult) {
        this.steamTimerMs = 0;
        this.castAuraStormFusion('steam');
      }
    }
    if (this.fusedSkills.has('sandstorm')) {
      this.sandTimerMs += dt;
      if (this.sandTimerMs >= 6000 * cdMult) {
        this.sandTimerMs = 0;
        this.castAuraStormFusion('sandstorm');
      }
    }
    if (this.fusedSkills.has('thunderstorm')) {
      this.thunderTimerMs += dt;
      if (this.thunderTimerMs >= 3600 * cdMult) {
        this.thunderTimerMs = 0;
        this.castThunderstormFusion();
      }
    }
    if (this.fusedSkills.has('magma_field')) {
      this.magmaTimerMs += dt;
      if (this.magmaTimerMs >= 3200 * cdMult) {
        this.magmaTimerMs = 0;
        this.castMagmaFieldFusion();
      }
    }
    if (this.fusedSkills.has('frost_tempest')) {
      this.frostTempestTimerMs += dt;
      if (this.frostTempestTimerMs >= 3400 * cdMult) {
        this.frostTempestTimerMs = 0;
        this.castFrostTempestFusion();
      }
    }
    if (this.fusedSkills.has('inferno_cyclone')) {
      this.infernoCycloneTimerMs += dt;
      if (this.infernoCycloneTimerMs >= 3300 * cdMult) {
        this.infernoCycloneTimerMs = 0;
        this.castInfernoCycloneFusion();
      }
    }
    if (this.fusedSkills.has('quake_tsunami')) {
      this.quakeTsunamiTimerMs += dt;
      if (this.quakeTsunamiTimerMs >= 3500 * cdMult) {
        this.quakeTsunamiTimerMs = 0;
        this.castQuakeTsunamiFusion();
      }
    }
  }

  private pickClusterTargetPos(maxRange = 320): { x: number; y: number } {
    const enemies = (this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[]).filter(
      (e) => e.active && Phaser.Math.Distance.Between(this.player.x, this.player.y, e.x, e.y) <= maxRange
    );
    if (enemies.length === 0) {
      return {
        x: this.player.x + this.facingX * 115,
        y: this.player.y + this.facingY * 115,
      };
    }
    const picked = enemies[Math.floor(Math.random() * enemies.length)];
    return { x: picked.x, y: picked.y };
  }

  private castEmberZone(level: number): void {
    const count = level >= 2 ? 2 : 1;
    const radius = level >= 3 ? 82 : level >= 2 ? 72 : 62;
    const dmg = this.getEffectiveAttack() * (level >= 3 ? 0.92 : level >= 2 ? 0.72 : 0.56);
    for (let i = 0; i < count; i++) {
      const pos = this.pickClusterTargetPos(300);
      this.activeHazards.push({
        kind: 'cinder',
        x: pos.x + (i > 0 ? (Math.random() - 0.5) * 60 : 0),
        y: pos.y + (i > 0 ? (Math.random() - 0.5) * 60 : 0),
        vx: 0,
        vy: 0,
        radius,
        lifeMs: 3600,
        maxLifeMs: 3600,
        tickTimerMs: 0,
        tickIntervalMs: 420,
        damage: dmg,
        elementA: 'Fire',
        isFusion: false,
        spinAngle: 0,
      });
    }
  }

  private castSeismicSlam(level: number): void {
    const count = level >= 3 ? 2 : 1;
    const radius = level >= 2 ? 98 : 80;
    const dmg = this.getEffectiveAttack() * (level >= 3 ? 2.2 : level >= 2 ? 1.85 : 1.45);
    const enemies = [...(this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[])];
    const crates = [...(this.crates.getChildren() as Phaser.Physics.Arcade.Sprite[])];

    for (let i = 0; i < count; i++) {
      const pos = this.pickClusterTargetPos(290);
      const tx = pos.x + (i > 0 ? (Math.random() - 0.5) * 70 : 0);
      const ty = pos.y + (i > 0 ? (Math.random() - 0.5) * 70 : 0);

      this.spawnRockSpikes(tx, ty, radius);
      this.spawnAdditiveBurstVfx(tx, ty, 2, radius * 1.5, 320);

      for (const enemy of enemies) {
        if (!enemy.active) continue;
        if (Phaser.Math.Distance.Between(tx, ty, enemy.x, enemy.y) <= radius) {
          if (!enemy.getData('isBoss')) {
            enemy.setData(
              'stunUntilMs',
              Math.max((enemy.getData('stunUntilMs') as number) || 0, this.elapsedMs + 450)
            );
          }
          this.damageEnemy(enemy, dmg, 'Earth', false, 'seismic_slam');
        }
      }
      for (const crate of crates) {
        if (!crate.active) continue;
        if (Phaser.Math.Distance.Between(tx, ty, crate.x, crate.y) <= radius) {
          this.damageSupplyCrate(crate, 2);
        }
      }
    }

    audioFx.slamImpact();
    this.triggerMicroShake(115, 0.005);
  }

  private castTidalWave(level: number): void {
    const target = this.findNearestEnemy(440);
    const baseAngle = target
      ? Math.atan2(target.y - this.player.y, target.x - this.player.x)
      : Math.atan2(this.facingY, this.facingX);
    const angles =
      level >= 3
        ? [baseAngle, baseAngle + 0.5, baseAngle - 0.5]
        : level >= 2
        ? [baseAngle, baseAngle + Math.PI]
        : [baseAngle];
    const dmg = this.getEffectiveAttack() * (level >= 3 ? 1.55 : level >= 2 ? 1.32 : 1.12);
    const speed = 320;

    for (const ang of angles) {
      this.activeWaves.push({
        x: this.player.x + Math.cos(ang) * 20,
        y: this.player.y + Math.sin(ang) * 20,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        angle: ang,
        width: level >= 2 ? 66 : 54,
        lifeMs: 1150,
        damage: dmg,
        hitIds: new Set(),
      });
    }
    audioFx.dash();
  }

  private castGaleBlades(level: number): void {
    const count = level >= 3 ? 3 : level >= 2 ? 2 : 1;
    const target = this.findNearestEnemy(440);
    const baseAngle = target
      ? Math.atan2(target.y - this.player.y, target.x - this.player.x)
      : Math.atan2(this.facingY, this.facingX);
    const dmg = this.getEffectiveAttack() * (level >= 3 ? 1.38 : level >= 2 ? 1.18 : 1.0);

    for (let i = 0; i < count; i++) {
      const ang = baseAngle + (i - (count - 1) / 2) * 0.9;
      this.activeBoomerangs.push({
        x: this.player.x,
        y: this.player.y,
        startX: this.player.x,
        startY: this.player.y,
        dirX: Math.cos(ang),
        dirY: Math.sin(ang),
        speed: 92,
        maxDist: level >= 3 ? 58 : level >= 2 ? 52 : 46,
        returning: false,
        spinAngle: ang,
        lifeMs: 2600,
        damage: dmg,
        hitOutIds: new Set(),
        hitBackIds: new Set(),
      });
    }
    audioFx.daggerThrow();
  }

  /** Steam Burst and Sandstorm: a storm that travels with the hero. */
  private castAuraStormFusion(kind: 'steam' | 'sandstorm'): void {
    const steam = kind === 'steam';
    const lifeMs = steam ? 2200 : 3500;
    this.activeHazards.push({
      kind,
      x: this.player.x,
      y: this.player.y,
      vx: 0,
      vy: 0,
      radius: steam ? 125 : 155,
      lifeMs,
      maxLifeMs: lifeMs,
      tickTimerMs: 0,
      tickIntervalMs: steam ? 400 : 500,
      damage: this.getEffectiveAttack() * (steam ? 0.85 : 0.65),
      elementA: steam ? 'Fire' : 'Earth',
      elementB: steam ? 'Water' : 'Wind',
      isFusion: true,
      spinAngle: 0,
    });
    audioFx.fusionBurst();
  }

  private castThunderstormFusion(): void {
    const targets = (this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[])
      .filter((e) => e.active && Phaser.Math.Distance.Between(this.player.x, this.player.y, e.x, e.y) <= 380)
      .slice(0, 6);
    if (targets.length === 0) return;
    const g = this.add.graphics().setDepth(12).setBlendMode(Phaser.BlendModes.ADD);
    for (const enemy of targets) {
      this.drawLightningBolt(g, enemy.x + Phaser.Math.Between(-40, 40), enemy.y - 260, enemy.x, enemy.y, 0x60a5fa, 1.2);
      if (!enemy.getData('isBoss')) enemy.setData('stunUntilMs', this.elapsedMs + 500);
      this.damageEnemy(enemy, this.getEffectiveAttack() * 2.3, 'Wind', true, 'thunderstorm');
    }
    this.tweens.add({ targets: g, alpha: 0, delay: 120, duration: 220, onComplete: () => g.destroy() });
    audioFx.fusionBurst();
    this.triggerMicroShake(130, 0.006);
  }

  private castMagmaFieldFusion(): void {
    const pos = this.pickClusterTargetPos(280);
    this.activeHazards.push({
      kind: 'magma',
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      radius: 122,
      lifeMs: 4800,
      maxLifeMs: 4800,
      tickTimerMs: 0,
      tickIntervalMs: 440,
      damage: this.getEffectiveAttack() * 1.55,
      elementA: 'Fire',
      elementB: 'Earth',
      isFusion: true,
      spinAngle: 0,
    });
    this.spawnRockSpikes(pos.x, pos.y, 105);
    this.spawnAdditiveBurstVfx(pos.x, pos.y, 2, 265, 520);
    audioFx.fusionBurst();
    this.triggerMicroShake(130, 0.0055);
  }

  private castFrostTempestFusion(): void {
    const target = this.findNearestEnemy(380);
    const ang = target
      ? Math.atan2(target.y - this.player.y, target.x - this.player.x)
      : Math.atan2(this.facingY, this.facingX);
    this.spawnAdditiveBurstVfx(this.player.x + Math.cos(ang) * 44, this.player.y + Math.sin(ang) * 44, 3, 215, 480);
    audioFx.fusionBurst();
    this.activeHazards.push({
      kind: 'frost_tempest',
      x: this.player.x + Math.cos(ang) * 44,
      y: this.player.y + Math.sin(ang) * 44,
      vx: Math.cos(ang) * 115,
      vy: Math.sin(ang) * 115,
      radius: 108,
      lifeMs: 4200,
      maxLifeMs: 4200,
      tickTimerMs: 0,
      tickIntervalMs: 360,
      damage: this.getEffectiveAttack() * 1.35,
      elementA: 'Water',
      elementB: 'Wind',
      isFusion: true,
      spinAngle: 0,
    });
  }

  private castInfernoCycloneFusion(): void {
    const target = this.findNearestEnemy(380);
    const ang = target
      ? Math.atan2(target.y - this.player.y, target.x - this.player.x)
      : Math.atan2(this.facingY, this.facingX);
    this.spawnAdditiveBurstVfx(this.player.x + Math.cos(ang) * 40, this.player.y + Math.sin(ang) * 40, 2, 200, 440);
    audioFx.fusionBurst();
    this.activeHazards.push({
      kind: 'inferno_cyclone',
      x: this.player.x + Math.cos(ang) * 40,
      y: this.player.y + Math.sin(ang) * 40,
      vx: Math.cos(ang) * 145,
      vy: Math.sin(ang) * 145,
      radius: 96,
      lifeMs: 4000,
      maxLifeMs: 4000,
      tickTimerMs: 0,
      tickIntervalMs: 340,
      damage: this.getEffectiveAttack() * 1.45,
      elementA: 'Fire',
      elementB: 'Wind',
      isFusion: true,
      spinAngle: 0,
    });
  }

  private castQuakeTsunamiFusion(): void {
    const px = this.player.x;
    const py = this.player.y;
    const radius = 245;
    const dmg = this.getEffectiveAttack() * 3.1;

    const ring = this.add.circle(px, py, 24, 0x78350f, 0.4).setDepth(9);
    ring.setStrokeStyle(8, 0xa16207, 0.96);
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      this.spawnRockSpikes(px + Math.cos(a) * 140, py + Math.sin(a) * 140, 46);
    }
    this.tweens.add({
      targets: ring,
      radius,
      alpha: 0,
      duration: 420,
      onComplete: () => ring.destroy(),
    });

    const enemies = [...(this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[])];
    for (const enemy of enemies) {
      if (!enemy.active) continue;
      const dist = Phaser.Math.Distance.Between(px, py, enemy.x, enemy.y);
      if (dist <= radius) {
        enemy.setData('chillUntilMs', Math.max((enemy.getData('chillUntilMs') as number) || 0, this.elapsedMs + 3000));
        if (!enemy.getData('isBoss')) {
          enemy.setData('stunUntilMs', Math.max((enemy.getData('stunUntilMs') as number) || 0, this.elapsedMs + 500));
        }
        const eType = (enemy.getData('enemyType') as string) || 'crawler';
        const chosenEl: ElementType = ENEMY_WEAKNESS_MAP[eType] === 'Earth' ? 'Earth' : 'Water';
        this.damageEnemy(enemy, dmg, chosenEl, true, 'quake_tsunami');
      }
    }
    const crates = [...(this.crates.getChildren() as Phaser.Physics.Arcade.Sprite[])];
    for (const crate of crates) {
      if (!crate.active) continue;
      if (Phaser.Math.Distance.Between(px, py, crate.x, crate.y) <= radius) {
        this.damageSupplyCrate(crate, 2);
      }
    }
    audioFx.slamImpact();
    this.triggerMicroShake(150, 0.0065);
  }

  private updateElementalEntities(dt: number): void {
    this.fxGraphics.clear();
    const dtSec = dt / 1000;
    const enemies = this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];
    const crates = this.crates.getChildren() as Phaser.Physics.Arcade.Sprite[];

    // 1. Update Active Ground Hazards & Fusion Vortices
    for (let i = this.activeHazards.length - 1; i >= 0; i--) {
      const h = this.activeHazards[i];
      h.lifeMs -= dt;
      if (h.lifeMs <= 0) {
        this.activeHazards.splice(i, 1);
        continue;
      }
      if (h.kind === 'steam' || h.kind === 'sandstorm') {
        h.x = this.player.x;
        h.y = this.player.y;
      }
      h.x += h.vx * dtSec;
      h.y += h.vy * dtSec;
      h.spinAngle += dt * 0.009;
      const fade = Math.min(1, h.lifeMs / 550);

      if (h.kind === 'cinder') {
        this.drawFirePatch(h.x, h.y, h.radius, fade, false);
      } else if (h.kind === 'magma') {
        this.drawFirePatch(h.x, h.y, h.radius, fade, true);
      } else if (h.kind === 'frost_tempest') {
        this.drawTornado(h.x, h.y, h.radius * 0.7, h.spinAngle, fade, 0xbae6fd, 0xffffff, 0x38bdf8);
      } else if (h.kind === 'inferno_cyclone') {
        this.drawTornado(h.x, h.y, h.radius * 0.7, h.spinAngle * 1.3, fade, 0xf97316, 0xfde047, 0xef4444);
      } else {
        this.drawStormCloud(h.x, h.y, h.radius, h.spinAngle, fade, h.kind === 'steam');
      }

      h.tickTimerMs -= dt;
      if (h.tickTimerMs <= 0) {
        h.tickTimerMs = h.tickIntervalMs;
        for (const enemy of [...enemies]) {
          if (!enemy.active) continue;
          const dist = Phaser.Math.Distance.Between(h.x, h.y, enemy.x, enemy.y);
          if (dist <= h.radius) {
            const eType = (enemy.getData('enemyType') as string) || 'crawler';
            const weakEl = ENEMY_WEAKNESS_MAP[eType];
            const el = h.elementB && weakEl === h.elementB ? h.elementB : h.elementA;
            if (h.kind === 'inferno_cyclone') {
              enemy.setData('burnUntilMs', this.elapsedMs + 2000);
              enemy.setData('burnDmg', h.damage * 0.3);
              if (!enemy.getData('isBoss') && dist > 16) {
                enemy.x += ((h.x - enemy.x) / dist) * 16;
                enemy.y += ((h.y - enemy.y) / dist) * 16;
              }
            }
            if (h.kind === 'sandstorm') {
              enemy.setData('chillUntilMs', Math.max((enemy.getData('chillUntilMs') as number) || 0, this.elapsedMs + 900));
            }
            if (h.kind === 'steam' && !enemy.getData('isBoss') && dist > 1) {
              enemy.setData('stunUntilMs', Math.max((enemy.getData('stunUntilMs') as number) || 0, this.elapsedMs + 220));
              enemy.x += ((enemy.x - h.x) / dist) * 14;
              enemy.y += ((enemy.y - h.y) / dist) * 14;
            }
            if (h.kind === 'frost_tempest') {
              if (!enemy.getData('isBoss')) enemy.setData('stunUntilMs', this.elapsedMs + 150);
              enemy.setData('chillUntilMs', Math.max((enemy.getData('chillUntilMs') as number) || 0, this.elapsedMs + 2400));
              if (!enemy.getData('isBoss') && dist > 16) {
                enemy.x += ((h.x - enemy.x) / dist) * 18;
                enemy.y += ((h.y - enemy.y) / dist) * 18;
              }
            }
            const hazardSrc =
              h.kind === 'cinder' ? 'ember_zone' : h.kind === 'magma' ? 'magma_field' : h.kind === 'steam' ? 'steam_burst' : h.kind;
            if (h.kind === 'cinder' || h.kind === 'magma') {
              enemy.setData('burnUntilMs', this.elapsedMs + 2000);
              enemy.setData('burnDmg', h.damage * 0.3);
            }
            this.damageEnemy(enemy, h.damage, el, h.isFusion, hazardSrc);
          }
        }
        for (const crate of [...crates]) {
          if (!crate.active) continue;
          if (Phaser.Math.Distance.Between(h.x, h.y, crate.x, crate.y) <= h.radius) {
            this.damageSupplyCrate(crate, 1);
          }
        }
      }
    }

    // 2. Update Sweeping Abyssal Surge Water Waves
    for (let i = this.activeWaves.length - 1; i >= 0; i--) {
      const w = this.activeWaves[i];
      w.lifeMs -= dt;
      if (w.lifeMs <= 0) {
        this.activeWaves.splice(i, 1);
        continue;
      }
      w.x += w.vx * dtSec;
      w.y += w.vy * dtSec;
      w.width += 34 * dtSec;
      this.drawWaterWave(w.x, w.y, w.angle, w.width, Math.min(1, w.lifeMs / 350));

      for (const enemy of [...enemies]) {
        if (!enemy.active || w.hitIds.has(enemy)) continue;
        if (Phaser.Math.Distance.Between(w.x, w.y, enemy.x, enemy.y) <= w.width * 0.82) {
          w.hitIds.add(enemy);
          if (!enemy.getData('isBoss')) {
            enemy.x += Math.cos(w.angle) * 58;
            enemy.y += Math.sin(w.angle) * 58;
          }
          enemy.setData('chillUntilMs', Math.max((enemy.getData('chillUntilMs') as number) || 0, this.elapsedMs + 2400));
          this.damageEnemy(enemy, w.damage, 'Water', false, 'tidal_wave');
        }
      }
      for (const crate of [...crates]) {
        if (!crate.active) continue;
        if (Phaser.Math.Distance.Between(w.x, w.y, crate.x, crate.y) <= w.width * 0.72) {
          this.damageSupplyCrate(crate, 2);
        }
      }
    }

    // 3. Update Returning Tempest Gale Boomerangs
    for (let i = this.activeBoomerangs.length - 1; i >= 0; i--) {
      const b = this.activeBoomerangs[i];
      b.lifeMs -= dt;
      if (b.lifeMs <= 0) {
        this.activeBoomerangs.splice(i, 1);
        continue;
      }
      b.spinAngle += dt * 0.012;
      b.x += b.dirX * b.speed * dtSec;
      b.y += b.dirY * b.speed * dtSec;
      const radius = b.maxDist;
      this.drawTornado(b.x, b.y, radius, b.spinAngle, Math.min(1, b.lifeMs / 400));

      b.tickMs = (b.tickMs ?? 0) - dt;
      const tick = b.tickMs <= 0;
      if (tick) b.tickMs = 350;

      // The funnel drags nearby enemies into its core, which sets up area attacks
      for (const enemy of [...enemies]) {
        if (!enemy.active) continue;
        const dist = Phaser.Math.Distance.Between(b.x, b.y, enemy.x, enemy.y);
        if (dist <= radius * 1.8 && dist > 10 && !enemy.getData('isBoss')) {
          enemy.x += ((b.x - enemy.x) / dist) * 120 * dtSec;
          enemy.y += ((b.y - enemy.y) / dist) * 120 * dtSec;
        }
        if (tick && dist <= radius) {
          this.damageEnemy(enemy, b.damage * 0.4, 'Wind', false, 'gale_blades');
        }
      }
      if (tick) {
        for (const crate of [...crates]) {
          if (!crate.active) continue;
          if (Phaser.Math.Distance.Between(b.x, b.y, crate.x, crate.y) <= radius) {
            this.damageSupplyCrate(crate, 1);
          }
        }
      }
    }

    // 4. Update Blight Cantor Hostile Crimson Blight Orbs (blocked by Sanctum cover walls + Dash dodgeable!)
    const activeWalls = this.pillars.getChildren() as Phaser.Physics.Arcade.Sprite[];
    for (let i = this.activeBlightOrbs.length - 1; i >= 0; i--) {
      const orb = this.activeBlightOrbs[i];
      orb.lifeMs -= dt;
      if (orb.lifeMs <= 0) {
        this.activeBlightOrbs.splice(i, 1);
        continue;
      }
      orb.x += orb.vx * dtSec;
      orb.y += orb.vy * dtSec;

      let blockedByWall = false;
      for (const wall of activeWalls) {
        if (!wall.active) continue;
        if (Math.abs(orb.x - wall.x) <= 30 && Math.abs(orb.y - wall.y) <= 24) {
          blockedByWall = true;
          break;
        }
      }
      if (blockedByWall) {
        this.spawnWallHitSpark(orb.x, orb.y, 0xf43f5e);
        this.activeBlightOrbs.splice(i, 1);
        continue;
      }

      const pulse = 1 + Math.sin(this.elapsedMs * 0.018 + i) * 0.14;
      if (orb.variant === 'elena_wave') {
        const ang = orb.angle ?? Math.atan2(orb.vy, orb.vx);
        this.fxGraphics.lineStyle(6, 0xf43f5e, 0.88);
        this.fxGraphics.beginPath();
        this.fxGraphics.arc(orb.x, orb.y, 17, ang - 0.85, ang + 0.85, false);
        this.fxGraphics.strokePath();
        this.fxGraphics.lineStyle(2.5, 0xfef08a, 1);
        this.fxGraphics.beginPath();
        this.fxGraphics.arc(orb.x, orb.y, 17, ang - 0.58, ang + 0.58, false);
        this.fxGraphics.strokePath();
      } else {
        this.fxGraphics.fillStyle(0xf43f5e, 0.28);
        this.fxGraphics.fillCircle(orb.x, orb.y, 12 * pulse);
        this.fxGraphics.fillStyle(0x4c0519, 0.96);
        this.fxGraphics.fillCircle(orb.x, orb.y, 6.5);
        this.fxGraphics.lineStyle(2, 0xfb7185, 0.95);
        this.fxGraphics.strokeCircle(orb.x, orb.y, 8 * pulse);
        this.fxGraphics.fillStyle(0xfef08a, 0.9);
        this.fxGraphics.fillCircle(orb.x, orb.y, 2.5);
      }

      const hitRadius = orb.variant === 'elena_wave' ? 23 : 19;
      if (
        this.dashTimeLeftMs <= 0 &&
        this.playerInvulnMs <= 0 &&
        Phaser.Math.Distance.Between(orb.x, orb.y, this.player.x, this.player.y) <= hitRadius
      ) {
        this.activeBlightOrbs.splice(i, 1);
        this.applyDamageToPlayer(orb.damage);
      }
    }
  }

  private getEffectiveAttack(): number {
    const edgeLvl = this.skillLevels.lethal_edge ?? 0;
    const dmgMult = edgeLvl === 1 ? 1.08 : edgeLvl === 2 ? 1.16 : edgeLvl >= 3 ? 1.24 : 1;
    return this.baseAttack * dmgMult;
  }

  private getEffectiveCritChance(): number {
    const edgeLvl = this.skillLevels.lethal_edge ?? 0;
    const bonus = edgeLvl === 1 ? 6 : edgeLvl === 2 ? 12 : edgeLvl >= 3 ? 18 : 0;
    return this.critChance + bonus;
  }

  private findNearestEnemy(maxRange = 420): Phaser.Physics.Arcade.Sprite | null {
    const children = this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];
    let best: Phaser.Physics.Arcade.Sprite | null = null;
    let bestDist = maxRange;

    for (const enemy of children) {
      if (!enemy.active) continue;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, enemy.x, enemy.y);
      if (d < bestDist) {
        bestDist = d;
        best = enemy;
      }
    }
    return best;
  }

  private fireDualDaggers(level: number): void {
    const target = this.findNearestEnemy(460);
    const baseAngle = target
      ? Math.atan2(target.y - this.player.y, target.x - this.player.x)
      : Math.atan2(this.facingY, this.facingX);

    // Face target, play crisp attack slash animation, and draw vivid cyan slash crescent
    this.player.setFlipX(Math.cos(baseAngle) < 0);
    this.heroAttackAnimUntilMs = this.elapsedMs + 210;
    if (this.usingHeroSheet && this.anims.exists('hero_attack')) {
      this.player.anims.play('hero_attack', true);
    }
    this.spawnHeroSlashArc(baseAngle, false);

    // Close-quarters Hades-style Combat Dagger cleave (tuned so early swarms stay lively)
    const cleaveDmg = this.getEffectiveAttack() * 0.45;
    const enemies = [...(this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[])];
    for (const enemy of enemies) {
      if (!enemy.active) continue;
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, enemy.x, enemy.y);
      if (dist <= 94) {
        const angToEnemy = Math.atan2(enemy.y - this.player.y, enemy.x - this.player.x);
        const diff = Math.abs(Phaser.Math.Angle.Wrap(angToEnemy - baseAngle));
        if (diff <= 1.15) {
          this.damageEnemy(enemy, cleaveDmg, 'Physical', false, 'dual_daggers');
        }
      }
    }
    const crates = [...(this.crates.getChildren() as Phaser.Physics.Arcade.Sprite[])];
    for (const crate of crates) {
      if (!crate.active) continue;
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, crate.x, crate.y) <= 102) {
        this.damageSupplyCrate(crate, 1);
      }
    }

    // Base Combat Dagger scales cleanly with Hub Gear Attack (never enters level-up card pool)
    const gearBladeCount = this.baseAttack >= 50 ? 3 : this.baseAttack >= 30 ? 2 : 1;
    const count = Math.max(gearBladeCount, level >= 4 ? 3 : level >= 2 ? 2 : 1);
    const pierce = this.baseAttack >= 38 ? 3 : 2;
    const ricochet = this.baseAttack >= 44 ? 1 : 0;
    const dmgScale = 1.02;

    const spreadStep = 0.13;
    const startOffset = -((count - 1) * spreadStep) / 2;

    for (let i = 0; i < count; i++) {
      this.spawnDaggerProjectile(
        baseAngle + startOffset + i * spreadStep,
        510,
        this.getEffectiveAttack() * dmgScale,
        pierce,
        ricochet,
        'dual_daggers'
      );
    }
    audioFx.daggerThrow();
  }

  private fireBladeFan(level: number): void {
    const evolved = this.evolvedSkills.has('blade_fan');
    const count = evolved ? 8 : level >= 4 ? 6 : level >= 2 ? 4 : 3;
    const baseAngle = Math.atan2(this.facingY, this.facingX);
    const spread = evolved ? 0.16 : 0.18;
    const startOffset = -((count - 1) * spread) / 2;
    const pierce = evolved ? 4 : level >= 3 ? 3 : 2;
    const speed = evolved ? 540 : level >= 3 ? 480 : 420;

    this.player.setFlipX(Math.cos(baseAngle) < 0);
    this.heroAttackAnimUntilMs = this.elapsedMs + 240;
    if (this.usingHeroSheet && this.anims.exists('hero_attack')) {
      this.player.anims.play('hero_attack', true);
    }
    this.spawnHeroSlashArc(baseAngle, true);

    for (let i = 0; i < count; i++) {
      this.spawnDaggerProjectile(
        baseAngle + startOffset + i * spread,
        speed,
        this.getEffectiveAttack() * (evolved ? 1.65 : level >= 3 ? 1.4 : 1.25),
        pierce,
        0,
        'blade_fan'
      );
    }
    audioFx.daggerThrow();
  }

  private spawnDaggerProjectile(
    angle: number,
    speed: number,
    damage: number,
    pierceLeft: number,
    ricochetLeft: number,
    sourceId: 'dual_daggers' | 'blade_fan' = 'dual_daggers'
  ): void {
    const dagger = this.daggers.get() as Phaser.Physics.Arcade.Sprite | null;
    if (!dagger) return;

    dagger.setTexture('dagger_tex');
    dagger.enableBody(true, this.player.x, this.player.y, true, true);
    dagger.setRotation(angle);
    dagger.setDepth(11);
    dagger.setData('damage', damage);
    dagger.setData('pierce', pierceLeft);
    dagger.setData('ricochet', ricochetLeft);
    dagger.setData('sourceId', sourceId);
    dagger.setData('lifeMs', 1200);
    dagger.setData('hitIds', new Set<Phaser.Physics.Arcade.Sprite>());

    const body = dagger.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
  }

  private updateDaggers(dt: number): void {
    const children = this.daggers.getChildren() as Phaser.Physics.Arcade.Sprite[];
    for (const d of children) {
      if (!d.active) continue;
      const life = ((d.getData('lifeMs') as number) || 0) - dt;
      if (life <= 0) {
        d.disableBody(true, true);
      } else {
        d.setData('lifeMs', life);
      }
    }
  }

  /** Flickering flame tongues over a scorched floor (Cinder Scorch / Magma Field). */
  private drawFirePatch(x: number, y: number, radius: number, fade: number, molten: boolean): void {
    const g = this.fxGraphics;
    const t = this.elapsedMs * 0.001;

    g.fillStyle(molten ? 0x431407 : 0x1c0a05, (molten ? 0.55 : 0.38) * fade);
    g.fillCircle(x, y, radius * 0.92);
    g.fillStyle(0xea580c, 0.16 * fade);
    g.fillCircle(x, y, radius);

    // Glowing floor cracks keep the damage area readable without a hard outline
    g.lineStyle(molten ? 3 : 2, molten ? 0xfbbf24 : 0xf97316, 0.7 * fade);
    for (let ray = 0; ray < 6; ray++) {
      const ang = (Math.PI * 2 * ray) / 6 + 0.35;
      const mx = x + Math.cos(ang + 0.22) * radius * 0.5;
      const my = y + Math.sin(ang + 0.22) * radius * 0.5;
      g.lineBetween(x, y, mx, my);
      g.lineBetween(mx, my, x + Math.cos(ang) * radius * 0.94, y + Math.sin(ang) * radius * 0.94);
    }

    const count = molten ? 16 : 12;
    for (let i = 0; i < count; i++) {
      // Golden-angle spread fills the circle evenly and stays stable frame to frame
      const ang = i * 2.39996;
      const dist = radius * 0.86 * Math.sqrt((i + 0.5) / count);
      const bx = x + Math.cos(ang) * dist;
      const by = y + Math.sin(ang) * dist;
      const flicker = 0.75 + 0.25 * Math.sin(t * 13 + i * 1.7);
      const w = (5 + (i % 3) * 1.8) * (molten ? 1.2 : 1);
      const height = w * 3.1 * flicker;
      const sway = Math.sin(t * 7 + i) * w * 0.55;

      g.fillStyle(0xdc2626, 0.62 * fade);
      g.fillCircle(bx, by, w);
      g.fillTriangle(bx - w, by, bx + w, by, bx + sway, by - height);
      g.fillStyle(0xf97316, 0.8 * fade);
      g.fillCircle(bx, by, w * 0.68);
      g.fillTriangle(bx - w * 0.68, by, bx + w * 0.68, by, bx + sway * 0.7, by - height * 0.7);
      g.fillStyle(0xfef08a, 0.9 * fade);
      g.fillCircle(bx, by, w * 0.34);

      // Rising ember
      const rise = (t * 0.9 + i * 0.137) % 1;
      g.fillStyle(0xfdba74, (1 - rise) * fade);
      g.fillCircle(bx + sway, by - height - rise * 22, 1.6);
    }
  }

  /** Drifting puffs (Steam Burst) or flying grit (Sandstorm) circling the hero. */
  private drawStormCloud(x: number, y: number, radius: number, spin: number, fade: number, steam: boolean): void {
    const g = this.fxGraphics;
    g.lineStyle(3, steam ? 0xf1f5f9 : 0xd6a756, 0.5 * fade);
    g.strokeCircle(x, y, radius);
    const count = steam ? 16 : 46;
    for (let i = 0; i < count; i++) {
      const a = spin * (steam ? 0.5 : 1.6) + i * 2.4;
      const r = radius * (0.35 + ((i * 37) % 65) / 100);
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (steam) {
        g.fillStyle(0xf8fafc, 0.22 * fade);
        g.fillCircle(px, py, 14 + ((i * 7) % 12));
      } else {
        g.lineStyle(3, i % 3 ? 0xd6a756 : 0x92400e, 0.85 * fade);
        g.lineBetween(px, py, px - Math.sin(a) * 14, py + Math.cos(a) * 14);
      }
    }
  }

  /** A real dagger silhouette flying tangentially with a short motion trail. */
  private drawOrbitBlade(bx: number, by: number, orbit: number, radius: number, evolved: boolean): void {
    const g = this.orbitGraphics;
    const heading = orbit + Math.PI / 2;
    const fx = Math.cos(heading);
    const fy = Math.sin(heading);
    const size = evolved ? 1.3 : 1;
    // Local blade space: u along the blade, v across it
    const px = (u: number, v: number) => bx + (fx * u - fy * v) * size;
    const py = (u: number, v: number) => by + (fy * u + fx * v) * size;
    const glow = evolved ? 0xf59e0b : 0x38bdf8;

    for (let k = 3; k >= 1; k--) {
      g.lineStyle(7 - k * 1.5, glow, 0.5 - k * 0.12);
      g.beginPath();
      g.arc(this.player.x, this.player.y, radius, orbit - k * 0.17, orbit - (k - 1) * 0.17, false);
      g.strokePath();
    }

    g.fillStyle(glow, 0.3);
    g.fillTriangle(px(20, 0), py(20, 0), px(-4, -8), py(-4, -8), px(-4, 8), py(-4, 8));
    // Two-tone steel blade
    g.fillStyle(0xffffff, 1);
    g.fillTriangle(px(17, 0), py(17, 0), px(-3, -4.5), py(-3, -4.5), px(-3, 0), py(-3, 0));
    g.fillStyle(evolved ? 0xfde68a : 0x94a3b8, 1);
    g.fillTriangle(px(17, 0), py(17, 0), px(-3, 4.5), py(-3, 4.5), px(-3, 0), py(-3, 0));
    // Crossguard and grip
    g.lineStyle(3 * size, 0xfbbf24, 1);
    g.lineBetween(px(-4, -7), py(-4, -7), px(-4, 7), py(-4, 7));
    g.lineStyle(3.5 * size, 0x3f2a14, 1);
    g.lineBetween(px(-5, 0), py(-5, 0), px(-12, 0), py(-12, 0));
  }


  /** A cresting wave: filled water body, bright foam lip and spray. */
  private drawWaterWave(x: number, y: number, angle: number, width: number, fade: number): void {
    const g = this.fxGraphics;
    const steps = 14;
    const crest = (spread: number, depth: number, lag: number) => {
      const pts: Phaser.Math.Vector2[] = [];
      for (let i = 0; i <= steps; i++) {
        const k = (i / steps) * 2 - 1;
        const ripple = Math.sin(i * 1.9 + this.elapsedMs * 0.02) * 3;
        const u = width * 0.55 * (1 - k * k * 0.75) - lag + ripple;
        const v = k * width * spread;
        pts.push(
          new Phaser.Math.Vector2(x + Math.cos(angle) * u - Math.sin(angle) * v, y + Math.sin(angle) * u + Math.cos(angle) * v)
        );
      }
      for (let i = steps; i >= 0; i--) {
        const k = (i / steps) * 2 - 1;
        const u = width * 0.55 * (1 - k * k * 0.75) - lag - depth * (1 - k * k);
        const v = k * width * spread;
        pts.push(
          new Phaser.Math.Vector2(x + Math.cos(angle) * u - Math.sin(angle) * v, y + Math.sin(angle) * u + Math.cos(angle) * v)
        );
      }
      return pts;
    };

    g.fillStyle(0x075985, 0.45 * fade);
    g.fillPoints(crest(1.0, width * 0.95, 8), true);
    g.fillStyle(0x0ea5e9, 0.7 * fade);
    g.fillPoints(crest(0.88, width * 0.55, 2), true);
    g.fillStyle(0xbae6fd, 0.9 * fade);
    g.fillPoints(crest(0.82, width * 0.16, 0), true);

    for (let i = 0; i < 12; i++) {
      const k = (i / 11) * 2 - 1;
      const u = width * 0.55 * (1 - k * k * 0.75) + 4 + ((this.elapsedMs * 0.05 + i * 7) % 12);
      const v = k * width * 0.85;
      g.fillStyle(0xffffff, 0.85 * fade);
      g.fillCircle(
        x + Math.cos(angle) * u - Math.sin(angle) * v,
        y + Math.sin(angle) * u + Math.cos(angle) * v,
        1.5 + (i % 3)
      );
    }
  }

  /** Stacked swirling rings that widen upward, like a small tornado. */
  private drawTornado(
    x: number,
    y: number,
    radius: number,
    spin: number,
    fade: number,
    mist = 0xa7f3d0,
    bright = 0xecfdf5,
    edge = 0x6ee7b7
  ): void {
    const g = this.fxGraphics;
    g.fillStyle(0x0f172a, 0.3 * fade);
    g.fillEllipse(x, y + 4, radius * 1.3, radius * 0.45);

    const layers = 7;
    for (let i = 0; i < layers; i++) {
      const k = i / (layers - 1);
      const w = radius * (0.35 + k * 1.35);
      const cx = x + Math.sin(spin * 1.4 + i * 0.8) * 7 * k;
      const cy = y - k * radius * 1.5;
      g.fillStyle(mist, 0.14 * fade);
      g.fillEllipse(cx, cy, w, w * 0.34);
      for (let arc = 0; arc < 2; arc++) {
        const start = spin * 2.2 + i * 0.9 + arc * Math.PI;
        g.lineStyle(2.5 + k * 2, arc ? bright : edge, 0.85 * fade);
        g.beginPath();
        for (let step = 0; step <= 8; step++) {
          const a = start + (step / 8) * 2.1;
          const px = cx + Math.cos(a) * w * 0.5;
          const py = cy + Math.sin(a) * w * 0.17;
          if (step === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.strokePath();
      }
    }

    // Debris orbiting the base
    for (let i = 0; i < 6; i++) {
      const a = spin * 3 + i * 1.05;
      g.fillStyle(0x94a3b8, 0.9 * fade);
      g.fillRect(x + Math.cos(a) * radius * 0.9, y - 6 + Math.sin(a) * radius * 0.3, 3, 3);
    }
  }

  /** Stone spikes punching out of the floor. */
  private spawnRockSpikes(x: number, y: number, radius: number): void {
    const g = this.add.graphics({ x, y }).setDepth(8);
    g.lineStyle(3, 0x1c0f06, 0.85);
    for (let i = 0; i < 7; i++) {
      const a = (Math.PI * 2 * i) / 7 + 0.2;
      g.lineBetween(0, 0, Math.cos(a) * radius * 0.95, Math.sin(a) * radius * 0.95);
    }
    const spikes: Array<[number, number, number]> = [[0, 0, radius * 0.34]];
    for (let i = 0; i < 9; i++) {
      const a = (Math.PI * 2 * i) / 9;
      spikes.push([Math.cos(a) * radius * 0.66, Math.sin(a) * radius * 0.66, radius * (i % 2 ? 0.22 : 0.29)]);
    }
    spikes.sort((p, q) => p[1] - q[1]);
    for (const [sx, sy, h] of spikes) {
      const w = h * 0.45;
      g.fillStyle(0x000000, 0.35);
      g.fillEllipse(sx, sy + 3, w * 2.6, w);
      g.fillStyle(0xa8a29e, 1);
      g.fillTriangle(sx - w, sy, sx, sy - h * 1.35, sx, sy + w * 0.35);
      g.fillStyle(0x57534e, 1);
      g.fillTriangle(sx, sy - h * 1.35, sx + w, sy, sx, sy + w * 0.35);
      g.lineStyle(1.5, 0xfbbf24, 0.8);
      g.lineBetween(sx - w, sy, sx, sy - h * 1.35);
    }
    g.setScale(0.35);
    this.tweens.add({ targets: g, scaleX: 1, scaleY: 1, duration: 150, ease: 'Back.easeOut' });
    this.tweens.add({ targets: g, alpha: 0, delay: 420, duration: 260, onComplete: () => g.destroy() });
  }

  /** Thick jagged bolt with side forks and an impact flash. */
  private drawLightningBolt(
    g: Phaser.GameObjects.Graphics,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    glow: number,
    scale: number
  ): void {
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const nx = -(y2 - y1) / len;
    const ny = (x2 - x1) / len;
    const segs = Math.max(4, Math.round(len / 28));
    const pts: Array<[number, number]> = [[x1, y1]];
    for (let i = 1; i < segs; i++) {
      const k = i / segs;
      const off = (i % 2 ? 1 : -1) * (6 + Math.random() * 14);
      pts.push([x1 + (x2 - x1) * k + nx * off, y1 + (y2 - y1) * k + ny * off]);
    }
    pts.push([x2, y2]);

    const passes: Array<[number, number, number]> = [[14, glow, 0.25], [7, glow, 0.8], [2.5, 0xffffff, 1]];
    for (const [width, color, alpha] of passes) {
      g.lineStyle(width * scale, color, alpha);
      for (let i = 1; i < pts.length; i++) g.lineBetween(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
    }
    g.lineStyle(2 * scale, glow, 0.8);
    for (let i = 2; i < pts.length - 1; i += 3) {
      const [px, py] = pts[i];
      const side = i % 2 ? 1 : -1;
      const mx = px + nx * side * 16 + Math.random() * 10 - 5;
      const my = py + ny * side * 16 + Math.random() * 10 - 5;
      g.lineBetween(px, py, mx, my);
      g.lineBetween(mx, my, mx + nx * side * 10, my + ny * side * 10 + 12);
    }
    g.fillStyle(glow, 0.45);
    g.fillCircle(x2, y2, 22 * scale);
    g.fillStyle(0xffffff, 0.9);
    g.fillCircle(x2, y2, 8 * scale);
  }

  private updateOrbitingBlades(level: number, dt: number): void {
    const evolved = this.evolvedSkills.has('orbiting_blades');
    const count = evolved ? 5 : level >= 4 ? 4 : level >= 2 ? 3 : 2;
    const radius = evolved ? 96 : level >= 2 ? 80 : 66;
    const rotSpeed = evolved ? 0.0058 : level >= 3 ? 0.0048 : 0.0038;
    this.orbitAngle += rotSpeed * dt;

    const dmg = this.getEffectiveAttack() * (evolved ? 1.7 : level >= 3 ? 1.4 : 1.2);
    const enemies = this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];
    const crates = this.crates.getChildren() as Phaser.Physics.Arcade.Sprite[];

    for (let i = 0; i < count; i++) {
      const a = this.orbitAngle + (i * Math.PI * 2) / count;
      const bx = this.player.x + Math.cos(a) * radius;
      const by = this.player.y + Math.sin(a) * radius;

      this.drawOrbitBlade(bx, by, a, radius, evolved);

      for (const enemy of enemies) {
        if (!enemy.active) continue;
        const cd = (enemy.getData('orbitCd') as number) || 0;
        if (cd > 0) continue;
        if (Phaser.Math.Distance.Between(bx, by, enemy.x, enemy.y) < 32) {
          enemy.setData('orbitCd', evolved ? 220 : 270);
          this.damageEnemy(enemy, dmg, 'Physical', evolved, 'orbiting_blades');
        }
      }

      for (const crate of crates) {
        if (!crate.active) continue;
        const nextAllowed = (crate.getData('orbitHitUntilMs') as number) || 0;
        if (this.elapsedMs < nextAllowed) continue;
        if (Phaser.Math.Distance.Between(bx, by, crate.x, crate.y) < 36) {
          crate.setData('orbitHitUntilMs', this.elapsedMs + 340);
          this.damageSupplyCrate(crate, 1);
        }
      }
    }
  }

  private triggerRiftNova(level: number): void {
    const evolved = this.evolvedSkills.has('rift_nova');
    const radius = evolved ? 205 : level >= 2 ? 165 : 135;
    const dmg = this.getEffectiveAttack() * (evolved ? 2.6 : level >= 2 ? 2.05 : 1.75);

    if (evolved) {
      this.hp = Math.min(this.maxHp, this.hp + 3);
    }

    const ring = this.add.circle(this.player.x, this.player.y, 18, evolved ? 0x38bdf8 : 0xf59e0b, 0.28);
    ring.setStrokeStyle(4, evolved ? 0xfbbf24 : 0xf43f5e, 0.95);
    ring.setDepth(9);

    this.triggerMicroShake(120, 0.0055);

    this.tweens.add({
      targets: ring,
      radius,
      alpha: 0,
      duration: 280,
      onComplete: () => ring.destroy(),
    });

    const enemies = this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];
    for (const enemy of enemies) {
      if (!enemy.active) continue;
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, enemy.x, enemy.y);
      if (dist <= radius) {
        this.damageEnemy(enemy, dmg, 'Physical', evolved, 'rift_nova');
        if (!enemy.getData('isBoss') && dist > 1) {
          const knock = evolved ? 55 : level >= 4 ? 42 : 32;
          enemy.x += ((enemy.x - this.player.x) / dist) * knock;
          enemy.y += ((enemy.y - this.player.y) / dist) * knock;
        }
      }
    }

    const crates = [...(this.crates.getChildren() as Phaser.Physics.Arcade.Sprite[])];
    for (const crate of crates) {
      if (!crate.active) continue;
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, crate.x, crate.y) <= radius) {
        this.damageSupplyCrate(crate, 2);
      }
    }
  }

  private triggerNeuralArc(level: number): void {
    const evolved = this.evolvedSkills.has('neural_arc');
    const jumps = evolved ? 7 : level >= 4 ? 5 : level >= 2 ? 4 : 3;
    const dmg = this.getEffectiveAttack() * (evolved ? 2.1 : level >= 2 ? 1.65 : 1.45);

    const hitList: Phaser.Physics.Arcade.Sprite[] = [];
    let currentX = this.player.x;
    let currentY = this.player.y;

    const enemies = this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];
    for (let j = 0; j < jumps; j++) {
      let best: Phaser.Physics.Arcade.Sprite | null = null;
      let bestDist = evolved ? 290 : 240;
      for (const enemy of enemies) {
        if (!enemy.active || hitList.includes(enemy)) continue;
        const d = Phaser.Math.Distance.Between(currentX, currentY, enemy.x, enemy.y);
        if (d < bestDist) {
          bestDist = d;
          best = enemy;
        }
      }
      if (!best) break;
      hitList.push(best);
      currentX = best.x;
      currentY = best.y;
    }

    if (hitList.length === 0) return;

    const bolt = this.add.graphics().setDepth(15).setBlendMode(Phaser.BlendModes.ADD);
    const glow = evolved ? 0xfbbf24 : 0x38bdf8;
    // Strike from the sky, then jump from victim to victim
    let prevX = hitList[0].x - 30;
    let prevY = hitList[0].y - 260;

    for (const target of hitList) {
      this.drawLightningBolt(bolt, prevX, prevY, target.x, target.y, glow, evolved ? 1.35 : 1);
      prevX = target.x;
      prevY = target.y;
      if (evolved && !target.getData('isBoss')) {
        target.setData('stunUntilMs', Math.max((target.getData('stunUntilMs') as number) || 0, this.elapsedMs + 350));
      }
      this.damageEnemy(target, dmg, 'Wind', evolved, 'neural_arc');
    }

    this.tweens.add({
      targets: bolt,
      alpha: 0,
      duration: 240,
      ease: 'Cubic.easeIn',
      onComplete: () => bolt.destroy(),
    });
  }

  private handleDaggerHitEnemy(
    daggerObj: Phaser.GameObjects.GameObject,
    enemyObj: Phaser.GameObjects.GameObject
  ): void {
    const dagger = daggerObj as Phaser.Physics.Arcade.Sprite;
    const enemy = enemyObj as Phaser.Physics.Arcade.Sprite;
    if (!dagger.active || !enemy.active) return;

    const hitIds = dagger.getData('hitIds') as Set<Phaser.Physics.Arcade.Sprite>;
    if (hitIds && hitIds.has(enemy)) return;
    hitIds?.add(enemy);

    const baseDmg = (dagger.getData('damage') as number) || this.baseAttack;
    const srcId = (dagger.getData('sourceId') as string) || 'dual_daggers';
    const isEvoFan = srcId === 'blade_fan' && this.evolvedSkills.has('blade_fan');
    this.damageEnemy(enemy, baseDmg, 'Physical', isEvoFan, srcId);

    // Subtle directional knockback on non-boss enemies
    if (!enemy.getData('isBoss')) {
      const dist = Math.hypot(enemy.x - this.player.x, enemy.y - this.player.y) || 1;
      enemy.x += ((enemy.x - this.player.x) / dist) * 5;
      enemy.y += ((enemy.y - this.player.y) / dist) * 5;
    }

    const pierce = (dagger.getData('pierce') as number) || 1;
    const ricochet = (dagger.getData('ricochet') as number) || 0;

    if (pierce > 1) {
      dagger.setData('pierce', pierce - 1);
    } else if (ricochet > 0) {
      dagger.setData('ricochet', ricochet - 1);
      const nextTarget = this.findOtherEnemy(enemy, 200);
      if (nextTarget) {
        const angle = Math.atan2(nextTarget.y - dagger.y, nextTarget.x - dagger.x);
        dagger.setRotation(angle);
        const body = dagger.body as Phaser.Physics.Arcade.Body;
        body.setVelocity(Math.cos(angle) * 430, Math.sin(angle) * 430);
      } else {
        dagger.disableBody(true, true);
      }
    } else {
      dagger.disableBody(true, true);
    }
  }

  private findOtherEnemy(
    exclude: Phaser.Physics.Arcade.Sprite,
    maxRange: number
  ): Phaser.Physics.Arcade.Sprite | null {
    const enemies = this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];
    for (const enemy of enemies) {
      if (!enemy.active || enemy === exclude) continue;
      if (Phaser.Math.Distance.Between(exclude.x, exclude.y, enemy.x, enemy.y) <= maxRange) {
        return enemy;
      }
    }
    return null;
  }

  private spawnImpactSparks(
    x: number,
    y: number,
    isCrit: boolean,
    element: ElementType = 'Physical'
  ): void {
    const color = isCrit ? 0xfbbf24 : ELEMENT_HEX_COLOR[element] ?? 0x38bdf8;
    const flash = this.add.circle(x, y, isCrit ? 12 : 7, color, 0.72);
    flash.setDepth(16);
    this.tweens.add({
      targets: flash,
      scale: 1.7,
      alpha: 0,
      duration: 120,
      onComplete: () => flash.destroy(),
    });

    const count = this.lowFpsMode ? (isCrit ? 2 : 1) : isCrit ? 5 : 3;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = isCrit ? 22 + Math.random() * 18 : 14 + Math.random() * 12;
      const line = this.add
        .rectangle(x, y, isCrit ? 9 : 6, 2.2, i === 0 ? 0xffffff : color, 0.95)
        .setRotation(ang)
        .setDepth(17);
      this.tweens.add({
        targets: line,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist,
        alpha: 0,
        duration: isCrit ? 190 : 140,
        onComplete: () => line.destroy(),
      });
    }
  }

  private damageEnemy(
    enemy: Phaser.Physics.Arcade.Sprite,
    rawDmg: number,
    element: ElementType = 'Physical',
    isFusionOrEvo = false,
    sourceId = 'dual_daggers'
  ): void {
    if (!enemy.active || this.runEnded || this.riftSealFinaleActive) return;

    const eType = (enemy.getData('enemyType') as string) || 'crawler';
    const bossKind = enemy.getData('bossKind') as 'alpha' | 'elena' | null;
    const isThisBoss = enemy === this.bossSprite;

    // Brief i-frame guard during Elena's 0.85s Phase II transition cut-in
    if (isThisBoss && bossKind === 'elena' && this.elapsedMs < this.bossPhaseTransitionUntilMs) {
      return;
    }

    const weakEl = bossKind === 'alpha' ? 'Earth' : ENEMY_WEAKNESS_MAP[eType];
    const isElementalWeak =
      (bossKind !== 'elena' && element !== 'Physical' && weakEl === element) ||
      (bossKind === 'elena' && isFusionOrEvo);
    const weaknessMult = isElementalWeak ? (bossKind === 'elena' ? 1.2 : 1.45) : 1;
    const staggerMult =
      isThisBoss && bossKind === 'alpha' && this.elapsedMs < this.bossStaggerUntilMs ? 1.5 : 1;

    const isCrit = Math.random() * 100 < this.getEffectiveCritChance();
    const baseDmg = Math.round(rawDmg * weaknessMult * staggerMult * (isCrit ? 1.65 : 1));
    const prevHp = (enemy.getData('hp') as number) || 0;

    // 1-5 Sanctum Warden Breakable Marble Aegis Shield:
    // Physical hits chip shield cleanly (1.0x), Elemental hits deal 1.75x, Earth deals 2.1x!
    if (isThisBoss && bossKind === 'alpha' && this.bossShieldHp > 0) {
      const shieldMult = element === 'Earth' ? 2.1 : element !== 'Physical' ? 1.75 : 1.0;
      const shieldDmg = Math.max(1, Math.round(baseDmg * shieldMult));
      const hpBleed = Math.min(Math.max(0, prevHp - 1), Math.max(1, Math.round(baseDmg * 0.15)));
      this.bossShieldHp = Math.max(0, this.bossShieldHp - shieldDmg);
      this.damageBySource[sourceId] = (this.damageBySource[sourceId] ?? 0) + shieldDmg;
      enemy.setData('hp', prevHp - hpBleed);

      enemy.setTint(0xfef08a).setTintMode(Phaser.TintModes.FILL);
      this.time.delayedCall(60, () => {
        if (enemy.active) {
          enemy.clearTint();
          enemy.setTintMode(Phaser.TintModes.MULTIPLY);
        }
      });

      this.spawnImpactSparks(enemy.x, enemy.y, true, element === 'Physical' ? 'Earth' : element);
      this.spawnFloatingDamage(enemy.x, enemy.y - 18, shieldDmg, isCrit, 'Earth', element !== 'Physical');

      if (this.bossShieldHp <= 0) {
        this.triggerBossShieldBreak(enemy);
      } else {
        audioFx.shieldHit();
      }
      return;
    }

    const dmg = baseDmg;
    const recordedDmg = Math.max(1, Math.min(dmg, Math.max(1, prevHp)));
    this.damageBySource[sourceId] = (this.damageBySource[sourceId] ?? 0) + recordedDmg;

    let nextHp = prevHp - dmg;

    // 1-10 Elena Voss 50% HP Phase II Transition Gate (prevents skipping Phase II on massive crits)
    if (
      isThisBoss &&
      bossKind === 'elena' &&
      this.bossPhase === 1 &&
      nextHp <= this.bossMaxHp * 0.5
    ) {
      nextHp = Math.max(Math.round(this.bossMaxHp * 0.5), 1);
      enemy.setData('hp', nextHp);
      this.spawnFloatingDamage(enemy.x, enemy.y - 14, dmg, isCrit, element, isElementalWeak);
      this.triggerElenaPhaseTwo(enemy);
      return;
    }

    enemy.setData('hp', nextHp);

    enemy.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(65, () => {
      if (enemy.active) {
        enemy.clearTint();
        enemy.setTintMode(Phaser.TintModes.MULTIPLY);
      }
    });

    this.spawnImpactSparks(enemy.x, enemy.y, isCrit || isElementalWeak, element);

    if (isCrit) {
      this.triggerMicroShake(85, 0.0038);
      if (this.elapsedMs - this.lastHitStopAtMs >= 260) {
        this.lastHitStopAtMs = this.elapsedMs;
        this.hitStopLeftMs = 24;
      }
      audioFx.critHit();
    }

    this.spawnFloatingDamage(enemy.x, enemy.y - 14, dmg, isCrit || staggerMult > 1, element, isElementalWeak);

    if (nextHp <= 0) {
      this.handleEnemyKilled(enemy);
    } else if (!isCrit) {
      audioFx.elementalHit(element);
    }
  }

  private spawnFloatingDamage(
    x: number,
    y: number,
    dmg: number,
    isCrit: boolean,
    element: ElementType = 'Physical',
    isWeak = false
  ): void {
    if (!this.showDamageNumbers) return;
    // Keep the field readable: ordinary hits are capped lower than crits and weak hits
    if (this.activeDamageTexts >= (isCrit || isWeak ? 10 : 6)) return;
    this.activeDamageTexts += 1;

    const textStr = isWeak ? `${dmg}!` : isCrit ? `${dmg}!` : `${dmg}`;
    const color = isWeak
      ? ELEMENT_TEXT_COLOR[element]
      : isCrit
      ? '#fbbf24'
      : element !== 'Physical'
      ? ELEMENT_TEXT_COLOR[element]
      : '#e2e8f0';

    const label = this.add
      .text(x, y, textStr, {
        fontFamily: 'JetBrains Mono, monospace',
        fontSize: isWeak || isCrit ? '14px' : '11px',
        color,
        fontStyle: 'bold',
        stroke: '#090b10',
        strokeThickness: isWeak ? 3 : 2,
      })
      .setOrigin(0.5)
      .setDepth(20);

    this.tweens.add({
      targets: label,
      y: y - 24,
      alpha: 0,
      duration: isWeak ? 460 : 380,
      onComplete: () => {
        this.activeDamageTexts = Math.max(0, this.activeDamageTexts - 1);
        label.destroy();
      },
    });
  }

  private spawnEnemyDeathBurst(x: number, y: number, isHeavy: boolean): void {
    const core = this.add
      .circle(x, y, isHeavy ? 22 : 12, isHeavy ? 0xfbbf24 : 0xf43f5e, 0.55)
      .setDepth(15);
    this.tweens.add({
      targets: core,
      scale: isHeavy ? 2.1 : 1.75,
      alpha: 0,
      duration: isHeavy ? 280 : 190,
      onComplete: () => core.destroy(),
    });

    const shards = isHeavy ? 8 : 5;
    for (let i = 0; i < shards; i++) {
      const ang = (Math.PI * 2 * i) / shards + (Math.random() - 0.5) * 0.4;
      const dist = isHeavy ? 34 + Math.random() * 24 : 18 + Math.random() * 14;
      const dot = this.add
        .circle(x, y, isHeavy ? 4 : 2.8, i % 2 === 0 ? 0xf43f5e : 0xfbbf24, 0.92)
        .setDepth(16);
      this.tweens.add({
        targets: dot,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist,
        alpha: 0,
        scale: 0.2,
        duration: isHeavy ? 300 : 210,
        ease: 'Cubic.easeOut',
        onComplete: () => dot.destroy(),
      });
    }
  }

  private handleEnemyKilled(enemy: Phaser.Physics.Arcade.Sprite): void {
    const isBoss = Boolean(enemy.getData('isBoss'));
    const isElite = Boolean(enemy.getData('isEliteSurge'));
    const isMidElitePod = Boolean(enemy.getData('isMidElitePod'));
    const bossKind = enemy.getData('bossKind') as 'alpha' | 'elena' | null;
    const eType = (enemy.getData('enemyType') as string) || 'crawler';
    const bestiaryId = bossKind === 'elena' ? 'elena_boss' : bossKind === 'alpha' ? 'brute' : eType;
    const xpVal = (enemy.getData('xpValue') as number) || 6;
    const ex = enemy.x;
    const ey = enemy.y;

    this.killsByType[bestiaryId] = (this.killsByType[bestiaryId] ?? 0) + 1;

    if (isBoss && this.bridge.shouldTriggerAwakeFinisher && !this.awakeSequenceActive) {
      this.playElenaPreAwakeDefeat(enemy);
      return;
    }

    if (isBoss) {
      this.playBossDeathFinale(enemy, bossKind ?? 'alpha');
      return;
    }

    enemy.disableBody(true, true);
    this.kills += 1;
    this.spawnEnemyDeathBurst(ex, ey, isElite || isMidElitePod);
    audioFx.enemyDeathVoice(isElite || isMidElitePod || eType === 'brute' ? 'heavy' : 'mob');

    // Heavier tactile hitstop on Elite takedowns
    if ((isElite || isMidElitePod) && this.elapsedMs - this.lastHitStopAtMs >= 220) {
      this.lastHitStopAtMs = this.elapsedMs;
      this.hitStopLeftMs = 38;
      this.triggerMicroShake(130, 0.006, true);
    }

    // Kill Streak -> AURA Overdrive (40 rapid kills triggers 5.5s speed & attack surge)
    if (this.overdriveLeftMs <= 0) {
      this.killStreak += 1;
      this.killStreakDecayMs = 4200;
      if (this.killStreak >= 40) {
        this.killStreak = 0;
        this.overdriveLeftMs = 5500;
        audioFx.overdriveIgnite();
        this.triggerMicroShake(120, 0.005, true);
        const burst = this.add.circle(this.player.x, this.player.y, 18, 0xfbbf24, 0.25).setDepth(16);
        burst.setStrokeStyle(3.5, 0x38bdf8, 0.96);
        this.tweens.add({
          targets: burst,
          radius: 135,
          alpha: 0,
          duration: 340,
          onComplete: () => burst.destroy(),
        });
      }
    }

    if (isMidElitePod) {
      this.midEliteSprite = null;
      if (!this.bossSpawned) {
        audioFx.setBossMusicIntensity(false);
      }
      this.spawnSupplyPodPickup(ex, ey);
    }

    const gem = this.xpGems.get() as Phaser.Physics.Arcade.Sprite | null;
    if (gem) {
      gem.setTexture('xp_gem_tex');
      gem.enableBody(true, ex, ey, true, true);
      gem.setDepth(6);
      gem.setScale(0.45);
      gem.setData('xp', xpVal);
      this.tweens.add({
        targets: gem,
        scale: 1,
        x: ex + (Math.random() - 0.5) * 18,
        y: ey - 8 + (Math.random() - 0.5) * 14,
        duration: 180,
        ease: 'Back.easeOut',
      });
    }

    if (isBoss) {
      this.bossSprite = null;
      this.executeRiftSealFinish();
      return;
    }

    const elapsedSec = this.elapsedMs / 1000;
    const durationSec = this.bridge.stage.durationSec;

    if (this.isBossStage) {
      if (!this.bossSpawned) {
        const timeFloorPct = Math.min(82, (elapsedSec / Math.max(1, durationSec - 24)) * 82);
        this.riftClosurePct = Math.min(82, Math.min(timeFloorPct + 5, this.riftClosurePct + 0.16));
      }
      return;
    }

    if (isElite && this.eliteSurgeTriggered) {
      // Stage 1-1 First-Time Assist Siege lock: never let Stage 1-1 finish before Isabella rescues the player!
      if (this.bridge.isFirstStage1Run && !this.assistTutorialTriggered) {
        this.riftClosurePct = Math.min(96, this.riftClosurePct + 3);
        const ang = Math.random() * Math.PI * 2;
        this.spawnEnemy('brute', 2.2, 1.28, false, null, true, {
          x: this.player.x + Math.cos(ang) * 210,
          y: this.player.y + Math.sin(ang) * 210,
        });
        return;
      }

      this.eliteSurgeKilled += 1;
      const pct = 86 + Math.round((this.eliteSurgeKilled / Math.max(1, this.eliteSurgeTotal)) * 13);
      this.riftClosurePct = Math.min(99, Math.max(this.riftClosurePct, pct));

      if (this.eliteSurgeKilled >= this.eliteSurgeTotal) {
        this.executeRiftSealFinish();
      }
      return;
    }

    if (!this.eliteSurgeTriggered) {
      const timeFloorPct = Math.min(86, (elapsedSec / Math.max(1, durationSec - 14)) * 86);
      this.riftClosurePct = Math.min(86, Math.min(timeFloorPct + 5, this.riftClosurePct + 0.16));
    }
  }

  private executeRiftSealFinish(): void {
    if (this.runEnded || this.riftSealFinaleActive) return;
    this.riftSealFinaleActive = true;
    this.riftClosurePct = 100;
    this.joyActive = false;
    this.joyDx = 0;
    this.joyDy = 0;
    this.joyGraphics.clear();
    this.hpBarGraphics.clear();
    this.activeHazards = [];
    this.activeWaves = [];
    this.activeBoomerangs = [];
    this.activeBlightOrbs = [];

    const pBody = this.player.body as Phaser.Physics.Arcade.Body | null;
    pBody?.setVelocity(0, 0);
    this.physics.world.pause();

    // Beat 1 (0ms): Dramatic slow-mo climax + golden-cyan Service Tag AURA collapse wave
    audioFx.setBossMusicIntensity(false);
    audioFx.riftSeal();
    this.cameras.main.flash(260, 180, 240, 255, false);
    this.cameras.main.zoomTo(1.07, 420, 'Sine.easeOut');
    this.triggerMicroShake(220, 0.008, true);
    this.emitHud();
    this.bridge.onRiftSealedBanner?.(true);

    const outerWave = this.add.circle(this.player.x, this.player.y, 20, 0x38bdf8, 0.22).setDepth(24);
    outerWave.setStrokeStyle(5, 0xfbbf24, 0.96);
    this.tweens.add({
      targets: outerWave,
      radius: 520,
      alpha: 0,
      duration: 680,
      ease: 'Cubic.easeOut',
      onComplete: () => outerWave.destroy(),
    });

    const innerWave = this.add.circle(this.player.x, this.player.y, 14, 0xfde68a, 0.3).setDepth(25);
    innerWave.setStrokeStyle(3, 0x38bdf8, 0.95);
    this.tweens.add({
      targets: innerWave,
      radius: 340,
      alpha: 0,
      delay: 140,
      duration: 560,
      ease: 'Cubic.easeOut',
      onComplete: () => innerWave.destroy(),
    });

    // Beat 2 (220ms): Vaporize all leftover hostiles into golden-cyan embers & vacuum all XP into Hero
    this.time.delayedCall(220, () => {
      if (this.runEnded) return;
      const enemies = this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];
      for (const enemy of enemies) {
        if (!enemy.active) continue;
        const ex = enemy.x;
        const ey = enemy.y;
        enemy.disableBody(true, true);
        const ember = this.add.circle(ex, ey, 14, 0x38bdf8, 0.72).setDepth(18);
        ember.setStrokeStyle(2, 0xfbbf24, 0.95);
        this.tweens.add({
          targets: ember,
          scale: 2.1,
          alpha: 0,
          duration: 360,
          ease: 'Cubic.easeOut',
          onComplete: () => ember.destroy(),
        });
      }

      const gems = this.xpGems.getChildren() as Phaser.Physics.Arcade.Sprite[];
      const px = this.player.x;
      const py = this.player.y;
      for (const gem of gems) {
        if (!gem.active) continue;
        this.tweens.add({
          targets: gem,
          x: px,
          y: py,
          scale: 0.4,
          alpha: 0.2,
          duration: 540,
          ease: 'Cubic.easeIn',
          onComplete: () => {
            if (gem.active) gem.disableBody(true, true);
          },
        });
      }
    });

    // Beat 3 (1820ms): Smoothly transition into Victory Summary
    this.time.delayedCall(1820, () => {
      if (this.runEnded) return;
      this.cameras.main.zoomTo(1.0, 260, 'Sine.easeInOut');
      this.bridge.onRiftSealedBanner?.(false);
      this.physics.world.resume();
      this.finishRun(true);
    });
  }

  /** Dramatic multi-stage Boss Death Finale (1-5 Sanctum Warden & repeat 1-10 Elena clears) */
  private playBossDeathFinale(
    boss: Phaser.Physics.Arcade.Sprite,
    kind: 'alpha' | 'elena'
  ): void {
    if (this.riftSealFinaleActive || this.runEnded) return;
    this.riftSealFinaleActive = true;
    this.bossSprite = null;
    this.kills += 1;
    this.riftClosurePct = 99;
    this.activeBlightOrbs = [];
    this.clearPressedKeys();

    const bx = boss.x;
    const by = boss.y;
    const body = boss.body as Phaser.Physics.Arcade.Body | null;
    body?.setVelocity(0, 0);
    if (boss.getData('animPrefix')) {
      boss.anims.stop();
      boss.setFrame(2);
    }

    this.physics.world.pause();
    audioFx.setBossMusicIntensity(false);
    audioFx.bossDefeatVoice(kind);
    audioFx.shieldBreak();

    this.triggerMicroShake(320, 0.012, true);
    const accentHex = kind === 'elena' ? 0xf43f5e : 0xfbbf24;
    this.cameras.main.flash(220, kind === 'elena' ? 244 : 251, kind === 'elena' ? 63 : 191, kind === 'elena' ? 94 : 36, false);
    this.cameras.main.zoomTo(1.12, 260, 'Sine.easeOut');

    // Violent death stagger & bright white-accent flicker
    const baseX = bx;
    this.tweens.add({
      targets: boss,
      x: { from: baseX - 5, to: baseX + 5 },
      duration: 55,
      yoyo: true,
      repeat: 10,
    });

    // 3 staggered golden/crimson energy fracture bursts tearing across the defeated boss
    const crackDelays = [0, 210, 420];
    crackDelays.forEach((delay, idx) => {
      this.time.delayedCall(delay, () => {
        if (this.runEnded) return;
        boss.setTint(idx % 2 === 0 ? 0xffffff : accentHex).setTintMode(Phaser.TintModes.FILL);
        const crack = this.add.graphics().setDepth(22);
        const ang = (idx * Math.PI) / 3 + 0.35;
        const len = 72 + idx * 24;
        crack.lineStyle(10, accentHex, 0.55);
        crack.lineBetween(bx - Math.cos(ang) * len, by - Math.sin(ang) * len, bx + Math.cos(ang) * len, by + Math.sin(ang) * len);
        crack.lineStyle(3.5, 0xffffff, 0.98);
        crack.lineBetween(bx - Math.cos(ang) * len, by - Math.sin(ang) * len, bx + Math.cos(ang) * len, by + Math.sin(ang) * len);
        this.tweens.add({
          targets: crack,
          alpha: 0,
          duration: 300,
          onComplete: () => crack.destroy(),
        });
        if (idx > 0) {
          audioFx.critHit();
          this.triggerMicroShake(140, 0.008, true);
        }
      });
    });

    // Final dissolution explosion at 640ms
    this.time.delayedCall(640, () => {
      if (this.runEnded) return;
      audioFx.slamImpact();
      this.triggerMicroShake(260, 0.011, true);
      this.spawnStatusPopup(
        bx,
        by - 48,
        kind === 'elena' ? 'ELENA DEFEATED!' : 'WARDEN VANQUISHED!',
        kind === 'elena' ? '#fb7185' : '#fbbf24'
      );

      // Dissolve boss sprite upward into light & ash
      this.tweens.add({
        targets: boss,
        scaleX: boss.scaleX * 1.38,
        scaleY: boss.scaleY * 1.38,
        alpha: 0,
        duration: 340,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          boss.setAlpha(1);
          boss.disableBody(true, true);
        },
      });

      const outerRing = this.add.circle(bx, by, 22, accentHex, 0.34).setDepth(21);
      outerRing.setStrokeStyle(5, 0xffffff, 0.96);
      this.tweens.add({
        targets: outerRing,
        radius: 230,
        alpha: 0,
        duration: 480,
        ease: 'Cubic.easeOut',
        onComplete: () => outerRing.destroy(),
      });

      const emberCount = this.lowFpsMode ? 12 : 24;
      for (let i = 0; i < emberCount; i++) {
        const ang = (Math.PI * 2 * i) / emberCount + (Math.random() - 0.5) * 0.25;
        const dist = 55 + Math.random() * 115;
        const ember = this.add
          .circle(bx, by, 3 + Math.random() * 3.5, i % 2 === 0 ? accentHex : 0xf8fafc, 0.96)
          .setDepth(22);
        this.tweens.add({
          targets: ember,
          x: bx + Math.cos(ang) * dist,
          y: by + Math.sin(ang) * dist - 18,
          alpha: 0,
          scale: 0.15,
          duration: 460 + Math.random() * 220,
          ease: 'Cubic.easeOut',
          onComplete: () => ember.destroy(),
        });
      }
    });

    // Hand off seamlessly to the Rift Seal victory celebration
    this.time.delayedCall(1080, () => {
      if (this.runEnded) return;
      this.riftSealFinaleActive = false;
      this.cameras.main.zoomTo(1.0, 220, 'Sine.easeInOut');
      this.executeRiftSealFinish();
    });
  }

  /** Dramatic defeat stagger & pained warrior gasp BEFORE the golden [ AWAKE ] Service Tag prompt appears */
  private playElenaPreAwakeDefeat(boss: Phaser.Physics.Arcade.Sprite): void {
    this.awakeSequenceActive = true;
    this.awakeAwaitingTap = false;
    this.awakeBossTarget = boss;
    this.riftClosurePct = 99;
    this.activeBlightOrbs = [];
    this.clearPressedKeys();
    this.orbitGraphics.clear();
    this.hpBarGraphics.clear();

    const pBody = this.player.body as Phaser.Physics.Arcade.Body | null;
    pBody?.setVelocity(0, 0);
    const bBody = boss.body as Phaser.Physics.Arcade.Body | null;
    bBody?.setVelocity(0, 0);
    this.physics.world.pause();

    // Clear lesser hostiles so focus locks purely on Elena's defeat
    const enemies = this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];
    for (const enemy of enemies) {
      if (enemy.active && enemy !== boss) {
        enemy.disableBody(true, true);
      }
    }

    const bx = boss.x;
    const by = boss.y;
    const baseSx = (boss.getData('baseScaleX') as number) || boss.scaleX || 1;
    const baseSy = (boss.getData('baseScaleY') as number) || boss.scaleY || 1;
    boss.anims.stop();
    this.player.anims.stop();
    if (this.usingHeroSheet) this.player.setFrame(0);
    if (boss.getData('animPrefix')) boss.setFrame(2);
    boss.setData('hp', 0);

    audioFx.setBossMusicIntensity(false);
    audioFx.bossDefeatVoice('elena');
    audioFx.shieldBreak();
    this.triggerMicroShake(300, 0.011, true);
    this.cameras.main.flash(220, 244, 63, 94, false);
    this.cameras.main.zoomTo(1.12, 320, 'Sine.easeOut');
    this.spawnStatusPopup(bx, by - 50, 'ELENA DEFEATED!', '#fb7185');

    // Stagger shake + two crimson fracture bursts as her Blight armor gives way
    this.tweens.add({
      targets: boss,
      x: { from: bx - 5, to: bx + 5 },
      duration: 55,
      yoyo: true,
      repeat: 9,
      onComplete: () => {
        boss.setX(bx);
      },
    });

    [0, 320].forEach((delay, idx) => {
      this.time.delayedCall(delay, () => {
        if (this.runEnded) return;
        boss.setTint(idx === 0 ? 0xffffff : 0xf43f5e).setTintMode(Phaser.TintModes.FILL);
        const crack = this.add.graphics().setDepth(22);
        const ang = idx === 0 ? 0.55 : -0.65;
        const len = 82 + idx * 18;
        crack.lineStyle(9, 0xf43f5e, 0.52);
        crack.lineBetween(bx - Math.cos(ang) * len, by - Math.sin(ang) * len, bx + Math.cos(ang) * len, by + Math.sin(ang) * len);
        crack.lineStyle(3, 0xffffff, 0.96);
        crack.lineBetween(bx - Math.cos(ang) * len, by - Math.sin(ang) * len, bx + Math.cos(ang) * len, by + Math.sin(ang) * len);
        this.tweens.add({
          targets: crack,
          alpha: 0,
          duration: 320,
          onComplete: () => crack.destroy(),
        });
        if (idx > 0) {
          audioFx.critHit();
          this.triggerMicroShake(140, 0.007, true);
        }
      });
    });

    // Kneel down smoothly around 520ms before the [ AWAKE ] Service Tag prompt rises
    this.time.delayedCall(520, () => {
      if (this.runEnded) return;
      boss.setTint(0x9f1239).setTintMode(Phaser.TintModes.MULTIPLY);
      this.tweens.add({
        targets: boss,
        scaleX: baseSx * 1.04,
        scaleY: baseSy * 0.84,
        duration: 360,
        ease: 'Cubic.easeOut',
      });
    });

    // Transition smoothly into the interactive [ AWAKE ] Service Tag finisher at 980ms
    this.time.delayedCall(980, () => {
      if (this.runEnded) return;
      this.enterAwakeFinisherState(boss);
    });
  }

  private enterAwakeFinisherState(boss: Phaser.Physics.Arcade.Sprite): void {
    this.awakeSequenceActive = true;
    this.awakeAwaitingTap = true;
    this.awakeBossTarget = boss;
    this.kills += 1;
    this.riftClosurePct = 99;
    this.joyActive = false;
    this.joyDx = 0;
    this.joyDy = 0;
    this.joyGraphics.clear();
    this.orbitGraphics.clear();
    this.hpBarGraphics.clear();

    // Freeze physics while keeping Phaser tweens & dramatic arena visuals alive
    const pBody = this.player.body as Phaser.Physics.Arcade.Body | null;
    pBody?.setVelocity(0, 0);
    const bBody = boss.body as Phaser.Physics.Arcade.Body | null;
    bBody?.setVelocity(0, 0);
    this.physics.world.pause();

    // Clear lesser hostiles so focus stays exclusively on the Hero and Boss
    const enemies = this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];
    for (const enemy of enemies) {
      if (enemy.active && enemy !== boss) {
        enemy.disableBody(true, true);
      }
    }

    // Kneeling / staggered boss posture surrounded by pulsing dark crimson Blight rings
    boss.anims.stop();
    this.player.anims.stop();
    if (this.usingHeroSheet) this.player.setFrame(0);
    if (boss.getData('animPrefix')) boss.setFrame(0);
    const baseSx = (boss.getData('baseScaleX') as number) || boss.scaleX || 1;
    const baseSy = (boss.getData('baseScaleY') as number) || boss.scaleY || 1;
    boss.setData('awakeBaseScaleX', baseSx);
    boss.setData('awakeBaseScaleY', baseSy);
    boss.setData('hp', 0);
    boss.setDepth(21);
    boss.setTint(0x9f1239).setTintMode(Phaser.TintModes.MULTIPLY);
    boss.setScale(baseSx * 1.04, baseSy * 0.84);
    this.player.setDepth(21);

    // Dark atmospheric obsidian veil locked to viewport over infinite arena
    this.awakeOverlayRect = this.add
      .rectangle(210, this.scale.height / 2, 520, this.scale.height + 120, 0x05070c, 0)
      .setScrollFactor(0)
      .setDepth(18);
    this.tweens.add({
      targets: this.awakeOverlayRect,
      fillAlpha: 0.68,
      duration: 380,
    });

    // Pulsing dark crimson corruption aura around the boss
    const blightOuter = this.add.circle(boss.x, boss.y, 44, 0x881337, 0.24).setDepth(20);
    blightOuter.setStrokeStyle(3, 0xf43f5e, 0.9);
    const blightInner = this.add.circle(boss.x, boss.y, 26, 0x09090b, 0.32).setDepth(20);
    blightInner.setStrokeStyle(2, 0xfb7185, 0.8);
    this.tweens.add({
      targets: [blightOuter, blightInner],
      scale: { from: 0.92, to: 1.18 },
      alpha: { from: 0.85, to: 0.35 },
      duration: 720,
      yoyo: true,
      repeat: -1,
    });

    // Resonating ice-cyan Service Tag halo around the hero
    const tagHalo = this.add.circle(this.player.x, this.player.y, 32, 0x38bdf8, 0.16).setDepth(20);
    tagHalo.setStrokeStyle(2.5, 0x7dd3fc, 0.95);
    this.tweens.add({
      targets: tagHalo,
      scale: { from: 0.9, to: 1.28 },
      alpha: { from: 0.95, to: 0.3 },
      duration: 640,
      yoyo: true,
      repeat: -1,
    });

    this.awakeRingObjects = [blightOuter, blightInner, tagHalo];

    this.cameras.main.zoomTo(1.16, 420, 'Sine.easeOut');
    audioFx.awakePrompt();
    this.triggerMicroShake(180, 0.005, true);
    this.emitHud();
    this.bridge.onAwakePrompt?.(this.bridge.stage.bossName || 'Fallen Boss');
  }

  public triggerAwakeCommand(): void {
    if (!this.awakeAwaitingTap || this.runEnded) return;
    this.awakeAwaitingTap = false;

    const boss = this.awakeBossTarget;
    const bx = boss?.x ?? this.player.x;
    const by = boss?.y ?? this.player.y - 90;
    const px = this.player.x;
    const py = this.player.y;

    audioFx.awakeBurst();
    this.triggerMicroShake(320, 0.011, true);
    this.cameras.main.flash(360, 186, 230, 253, false);

    // Clear dark Blight rings
    for (const obj of this.awakeRingObjects) {
      obj.destroy();
    }
    this.awakeRingObjects = [];

    // Searing ice-cyan + golden-amber purification beam from Hero's Service Tag to Boss
    const beam = this.add.graphics().setDepth(23);
    beam.lineStyle(12, 0x38bdf8, 0.45);
    beam.lineBetween(px, py, bx, by);
    beam.lineStyle(5, 0xfef08a, 0.95);
    beam.lineBetween(px, py, bx, by);
    this.tweens.add({
      targets: beam,
      alpha: 0,
      duration: 520,
      onComplete: () => beam.destroy(),
    });

    // Dual expanding shockwave rings (Hero Service Tag pulse + Boss purification wave)
    const heroWave = this.add.circle(px, py, 20, 0x38bdf8, 0.25).setDepth(24);
    heroWave.setStrokeStyle(4, 0x7dd3fc, 1);
    this.tweens.add({
      targets: heroWave,
      radius: 460,
      alpha: 0,
      duration: 620,
      ease: 'Cubic.easeOut',
      onComplete: () => heroWave.destroy(),
    });

    const goldWave = this.add.circle(bx, by, 18, 0xfbbf24, 0.28).setDepth(24);
    goldWave.setStrokeStyle(5, 0xfde68a, 1);
    this.tweens.add({
      targets: goldWave,
      radius: 360,
      alpha: 0,
      duration: 760,
      delay: 120,
      ease: 'Cubic.easeOut',
      onComplete: () => goldWave.destroy(),
    });

    // Shattering dark Blight shards transforming into radiant cyan/gold sparks
    for (let i = 0; i < 28; i++) {
      const angle = (Math.PI * 2 * i) / 28 + (Math.random() - 0.5) * 0.2;
      const dist = 70 + Math.random() * 140;
      const color = i % 3 === 0 ? 0xfbbf24 : i % 3 === 1 ? 0x38bdf8 : 0xe0f2fe;
      const shard = this.add
        .rectangle(bx, by, 7, 7, color, 0.95)
        .setRotation(angle)
        .setDepth(25);
      this.tweens.add({
        targets: shard,
        x: bx + Math.cos(angle) * dist,
        y: by + Math.sin(angle) * dist,
        angle: shard.angle + 220,
        scale: 0.15,
        alpha: 0,
        duration: 580 + Math.random() * 340,
        ease: 'Cubic.easeOut',
        onComplete: () => shard.destroy(),
      });
    }

    // Purify boss sprite glow & upright stance
    if (boss && boss.active) {
      const baseSx = (boss.getData('awakeBaseScaleX') as number) || boss.scaleX || 1;
      const baseSy = (boss.getData('awakeBaseScaleY') as number) || boss.scaleY || 1;
      boss.setTint(0x7dd3fc).setTintMode(Phaser.TintModes.FILL);
      this.tweens.add({
        targets: boss,
        scaleX: baseSx * 1.08,
        scaleY: baseSy * 1.08,
        duration: 320,
        ease: 'Back.easeOut',
      });
      this.time.delayedCall(420, () => {
        if (boss.active) {
          boss.setTint(0xfde68a).setTintMode(Phaser.TintModes.MULTIPLY);
        }
      });
    }

    this.cameras.main.zoomTo(1.0, 680, 'Sine.easeInOut');

    if (this.awakeOverlayRect) {
      this.tweens.add({
        targets: this.awakeOverlayRect,
        fillAlpha: 0,
        duration: 750,
        delay: 420,
        onComplete: () => {
          this.awakeOverlayRect?.destroy();
          this.awakeOverlayRect = null;
        },
      });
    }

    this.time.delayedCall(1280, () => {
      if (this.runEnded) return;
      if (this.awakeBossTarget?.active) {
        this.awakeBossTarget.disableBody(true, true);
      }
      this.awakeBossTarget = null;
      this.bossSprite = null;
      this.riftClosurePct = 100;
      this.physics.world.resume();
      this.finishRun(true);
    });
  }

  private updateXpGems(dt: number): void {
    const magnetAll = this.elapsedMs < this.magnetActiveUntilMs;
    const magnetRadius = magnetAll ? 2400 : 128;
    const pullSpeed = magnetAll ? 620 : 360;
    const gems = this.xpGems.getChildren() as Phaser.Physics.Arcade.Sprite[];
    const px = this.player.x;
    const py = this.player.y;

    for (const gem of gems) {
      if (!gem.active) continue;
      const dist = Phaser.Math.Distance.Between(px, py, gem.x, gem.y);
      if (dist <= 24) {
        const gain = (gem.getData('xp') as number) || 6;
        gem.disableBody(true, true);
        this.gainXp(gain);
      } else if (dist > 1450 && !magnetAll) {
        // Recycle far-left-behind gems while roaming infinitely so the pool stays fresh
        gem.disableBody(true, true);
      } else if (dist <= magnetRadius) {
        const pull = pullSpeed * (dt / 1000);
        gem.x += ((px - gem.x) / dist) * pull;
        gem.y += ((py - gem.y) / dist) * pull;
      }
    }
  }

  private gainXp(amount: number): void {
    audioFx.xpPickup();
    this.xp += amount;
    if (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.xpToNext = Math.round(this.xpToNext * 1.34 + 12);
      this.presentUpgradeChoices();
    }
  }

  private pickUpgradeOptions(avoidIds: string[] = []): Array<{ skill: SkillDefinition; nextLevel: number }> {
    const eligible = skillsCatalog.filter((skill) => {
      // Base loadout weapon does not appear in upgrade cards
      if (skill.category === 'weapon' || skill.id === 'dual_daggers') return false;
      const currentLvl = this.skillLevels[skill.id] ?? 0;
      return currentLvl < skill.maxLevel;
    });

    if (eligible.length === 0) return [];

    const freshPool =
      avoidIds.length > 0 ? eligible.filter((skill) => !avoidIds.includes(skill.id)) : eligible;
    const primary = Phaser.Utils.Array.Shuffle([...(freshPool.length >= 3 ? freshPool : eligible)]);
    const picked = primary.slice(0, 3).map((skill) => ({
      skill,
      nextLevel: (this.skillLevels[skill.id] ?? 0) + 1,
    }));
    this.lastOfferedSkillIds = picked.map((p) => p.skill.id);
    return picked;
  }

  private presentUpgradeChoices(): void {
    const picked = this.pickUpgradeOptions();
    if (picked.length === 0) {
      this.hp = Math.min(this.maxHp, this.hp + 20);
      this.emitHud();
      return;
    }

    audioFx.levelUp();
    this.clearPressedKeys();
    this.emitHud();
    this.scene.pause();
    this.bridge.onLevelUpChoices(picked);
  }

  public rerollUpgradeChoices(): void {
    if (this.rerollsLeft <= 0 || this.runEnded) return;
    const picked = this.pickUpgradeOptions(this.lastOfferedSkillIds);
    if (picked.length === 0) return;
    this.rerollsLeft -= 1;
    audioFx.uiClick();
    this.emitHud();
    this.bridge.onLevelUpChoices(picked);
  }

  private getSourceDisplayLabel(sourceId: string): string {
    if (sourceId === 'dual_daggers') return 'Combat Dagger';
    if (sourceId === 'squad_assist') {
      return this.bridge.activeAssistId === 'elena_voss' ? 'Elena Voss' : 'Isabella Brooks';
    }
    const fusion = ELEMENTAL_FUSION_RECIPES.find((f) => f.id === sourceId);
    if (fusion) return fusion.name;
    if (this.evolvedSkills.has(sourceId)) {
      const evo = WEAPON_EVOLUTION_RECIPES.find((r) => r.baseSkillId === sourceId);
      if (evo) return evo.name;
    }
    return skillsCatalog.find((s) => s.id === sourceId)?.name ?? sourceId;
  }

  private buildDamageBreakdown(): DamageBreakdownEntry[] {
    const entries = Object.entries(this.damageBySource).filter(([, dmg]) => dmg > 0);
    const total = entries.reduce((sum, [, dmg]) => sum + dmg, 0);
    if (total <= 0) return [];
    return entries
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([id, damage]) => ({
        id,
        label: this.getSourceDisplayLabel(id),
        damage: Math.round(damage),
        pct: Math.max(1, Math.round((damage / total) * 100)),
      }));
  }

  private handlePlayerTouchEnemy(
    _playerObj: Phaser.GameObjects.GameObject,
    enemyObj: Phaser.GameObjects.GameObject
  ): void {
    if (this.runEnded || this.riftSealFinaleActive || this.playerInvulnMs > 0) return;
    const enemy = enemyObj as Phaser.Physics.Arcade.Sprite;
    if (!enemy.active) return;

    const dmg = (enemy.getData('damage') as number) || 10;
    this.applyDamageToPlayer(dmg);
  }

  private updateRegen(dt: number): void {
    if ((this.skillLevels.vital_core ?? 0) < 3) return;
    this.regenTimerMs += dt;
    if (this.regenTimerMs >= 1000) {
      this.regenTimerMs = 0;
      this.hp = Math.min(this.maxHp, this.hp + 1);
    }
  }

  private finishRun(victory: boolean): void {
    if (this.runEnded) return;
    this.runEnded = true;
    this.riftSealFinaleActive = false;
    this.clearPressedKeys();
    if (this.assistFallbackTimeoutId !== null) {
      window.clearTimeout(this.assistFallbackTimeoutId);
      this.assistFallbackTimeoutId = null;
    }
    this.assistCutInFrozen = false;
    this.pendingAssistLaunch = null;
    this.activeHazards = [];
    this.activeWaves = [];
    this.activeBoomerangs = [];
    this.activeBlightOrbs = [];
    audioFx.setBossMusicIntensity(false);
    if (this.assistCompanion) {
      this.assistCompanion.destroy();
      this.assistCompanion = null;
    }
    this.assistActiveLeftMs = 0;
    this.bridge.onRiftSealedBanner?.(false);

    if (victory) {
      audioFx.victory();
    } else {
      audioFx.defeat();
    }

    this.emitHud();
    this.scene.pause();
    this.bridge.onRunFinished({
      victory,
      elapsedSec: Math.round(this.elapsedMs / 1000),
      kills: this.kills,
      levelReached: this.level,
      riftClosurePct: Math.round(this.riftClosurePct),
      killsByType: { ...this.killsByType },
      bonusCredits: this.bonusCredits,
      damageBreakdown: this.buildDamageBreakdown(),
    });
  }

  private emitHud(): void {
    const bossHp = this.bossSprite?.active ? (this.bossSprite.getData('hp') as number) || 0 : 0;
    const dashReadyPct = Math.round(
      ((DASH_COOLDOWN_MS - this.dashCooldownLeftMs) / DASH_COOLDOWN_MS) * 100
    );
    const assistReadyPct =
      this.assistActiveLeftMs > 0
        ? 0
        : Math.round(
            ((this.assistCooldownTotalMs - this.assistCooldownLeftMs) /
              Math.max(1, this.assistCooldownTotalMs)) *
              100
          );

    // Compute active Rift Shrine HUD state (trial takes priority over igniting)
    let shrineState: 'none' | 'igniting' | 'trial' = 'none';
    let shrineFlamesLit = 0;
    let shrineTrialSec = 0;
    if (this.activeTrialShrine && this.activeTrialShrine.state === 'trial') {
      shrineState = 'trial';
      shrineTrialSec = Number((this.activeTrialShrine.trialLeftMs / 1000).toFixed(1));
      shrineFlamesLit = Math.ceil(
        (this.activeTrialShrine.trialLeftMs / Math.max(1, this.activeTrialShrine.trialMaxMs)) * 5
      );
    } else {
      for (const s of this.activeChunkShrines.values()) {
        if (s.state === 'igniting' && s.chargeProgress > 0.05) {
          shrineState = 'igniting';
          shrineFlamesLit = Math.min(5, Math.floor(s.chargeProgress));
          break;
        }
      }
    }

    const bossShieldPct =
      this.bossSprite?.active && this.bossShieldMaxHp > 0
        ? Math.max(0, Math.round((this.bossShieldHp / this.bossShieldMaxHp) * 100))
        : 0;

    this.bridge.onHudUpdate({
      hp: Math.round(this.hp),
      maxHp: Math.round(this.maxHp),
      xp: this.xp,
      xpToNext: this.xpToNext,
      level: this.level,
      kills: this.kills,
      elapsedSec: Math.round(this.elapsedMs / 1000),
      riftClosurePct: Math.round(this.riftClosurePct),
      bossActive: Boolean(this.bossSprite?.active),
      bossName: this.bridge.stage.bossName || 'Rift Alpha',
      bossHpPct: this.bossSprite?.active
        ? Math.max(0, Math.round((bossHp / this.bossMaxHp) * 100))
        : 0,
      bossShieldPct,
      bossStaggered: Boolean(this.bossSprite?.active && this.elapsedMs < this.bossStaggerUntilMs),
      bossPhase: this.bossPhase,
      shrineState,
      shrineFlamesLit,
      shrineTrialSec,
      dashReadyPct,
      assistReadyPct,
      assistActiveSec:
        this.assistActiveLeftMs > 0 ? Number((this.assistActiveLeftMs / 1000).toFixed(1)) : 0,
      bonusCredits: this.bonusCredits,
      dashUnlocked: this.dashUnlocked,
      assistUnlocked: this.assistUnlocked,
      eliteSurgeActive: this.eliteSurgeTriggered && !this.isBossStage,
      eliteSurgeRemaining: Math.max(0, this.eliteSurgeTotal - this.eliteSurgeKilled),
      activeSkills: { ...this.skillLevels },
      evolvedSkills: Array.from(this.evolvedSkills),
      fusedSkills: Array.from(this.fusedSkills),
      killStreak: this.killStreak,
      overdriveSec:
        this.overdriveLeftMs > 0 ? Number((this.overdriveLeftMs / 1000).toFixed(1)) : 0,
      rerollsLeft: this.rerollsLeft,
    });
  }
}
