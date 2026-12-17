export type RankTier = 'F' | 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export type EvolutionStage = 'Subject Zero' | 'Awakened' | 'Soulbinder' | 'Sovereign';

export type GearSlot = 'weapon' | 'armor' | 'relic';

export type ItemRarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary';

export type ElementType = 'Physical' | 'Fire' | 'Water' | 'Earth' | 'Wind';

export type PanelAnchor = 'top' | 'bottom' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface AssetManifest {
  version: string;
  images: Record<string, string>;
  audio: Record<string, string>;
}

export type ManhwaBubbleStyle =
  | 'caption'
  | 'speech'
  | 'thought'
  | 'burst'
  | 'aura'
  | 'broadcast';

export interface ComicTextBox {
  id: string;
  speaker?: string;
  speakerImageId?: string;
  text: string;
  anchor: PanelAnchor;
  tone?: 'narration' | 'dialogue' | 'aura';
  style?: ManhwaBubbleStyle;
  align?: 'left' | 'center' | 'right';
}

export interface ComicPanelSfx {
  text: string;
  tone?: 'fire' | 'ice' | 'crimson';
  position?: 'top-right' | 'mid-left' | 'mid-right' | 'bottom-left';
  rotateDeg?: number;
}

export interface ComicPanel {
  id: string;
  imageId: string;
  chapterTag: string;
  boxes: ComicTextBox[];
  sfx?: ComicPanelSfx;
  requiresNameInput?: boolean;
}

export interface StorySequence {
  id: string;
  title: string;
  panels: ComicPanel[];
}

export interface StarObjective {
  id: string;
  label: string;
  type: 'clear' | 'no_death' | 'reach_level';
  targetValue?: number;
}

export interface StageWaveConfig {
  startSec: number;
  endSec: number;
  spawnIntervalMs: number;
  enemyType: 'crawler' | 'stalker' | 'void_wisp' | 'brute';
  hpMultiplier: number;
  speedMultiplier: number;
  countPerSpawn: number;
}

export interface StageDefinition {
  id: string;
  chapter: number;
  stageNumber: number;
  code: string;
  name: string;
  subtitle: string;
  playable: boolean;
  isMidBoss?: boolean;
  isChapterBoss?: boolean;
  bossName?: string;
  briefingStoryId?: string;
  postVictoryStoryId?: string;
  durationSec: number;
  arenaImageId: string;
  recommendedPower: number;
  starObjectives: StarObjective[];
  rewards: {
    credits: number;
    rankXp: number;
    firstClearBonusXp: number;
    autoAttackBonus: number;
    autoHpBonus: number;
    dropChancePct: number;
    firstClearItemId?: string;
    dropPoolItemIds: string[];
  };
  waves: StageWaveConfig[];
}

export interface ChapterDefinition {
  id: string;
  number: number;
  name: string;
  domainLayer: string;
  description: string;
  starMilestones: Array<{
    starsRequired: number;
    label: string;
    creditReward: number;
  }>;
  stages: StageDefinition[];
}

export interface WorldMapRegion {
  number: number;
  name: string;
  environment: string;
  unlocked: boolean;
  mergeCap: ItemRarity;
  threatNote: string;
  unlockHint: string;
}

export interface SkillDefinition {
  id: string;
  name: string;
  category: 'weapon' | 'skill' | 'passive';
  element?: ElementType;
  maxLevel: number;
  shortTag: string;
  description: string;
  levelDescriptions: string[];
}

export interface GearItem {
  id: string;
  name: string;
  slot: GearSlot;
  rarity: ItemRarity;
  setId?: string;
  setName?: string;
  attackBonus: number;
  hpBonus: number;
  speedBonusPct: number;
  critBonusPct: number;
  description: string;
}

export interface GearOwnedState {
  rarity: ItemRarity;
  copies: number;
}

export interface CodexUpdate {
  id: string;
  label: string;
  text: string;
  unlockStageId?: string;
  unlockStoryId?: string;
}

export interface CodexEntry {
  id: string;
  name: string;
  role: string;
  imageId: string;
  summary: string;
  details: string;
  unlockedByDefault: boolean;
  unlockStageId?: string;
  unlockHint?: string;
  updates?: CodexUpdate[];
}

export interface CharacterProfile {
  id: string;
  name: string;
  role: string;
  imageId: string;
  casualImageId?: string;
  summary: string;
  details: string;
  unlockedByDefault: boolean;
  unlockStoryId?: string;
}

export interface HostileBestiaryEntry {
  id: string;
  name: string;
  threatTier: string;
  imageId: string;
  weakness: string;
  summary: string;
  behavior: string;
}

export type AssistSquadId = 'isabella_brooks' | 'elena_voss';

export interface SquadBondState {
  unlocked: boolean;
  bondLevel: number;
  bondPoints: number;
  lastTalkDateKey?: string;
}

export interface GiftItemDefinition {
  id: string;
  name: string;
  costCr: number;
  baseBondPoints: number;
  favoriteFor?: AssistSquadId | 'all';
  favoriteBonusPoints: number;
  description: string;
}

export interface WeaponEvolutionRecipe {
  id: string;
  name: string;
  baseSkillId: string;
  baseMaxLevel: number;
  pairedPassiveId: string;
  bonusSummary: string;
}

export interface ElementalFusionRecipe {
  id: string;
  name: string;
  skillAId: string;
  skillBId: string;
  elements: [ElementType, ElementType];
  bonusSummary: string;
}

export interface WorldLore {
  ranks: Array<{
    rank: RankTier;
    title: string;
    xpRequired: number;
    promotionBonusAtk: number;
    promotionBonusHp: number;
  }>;
  evolutions: Array<{
    stage: EvolutionStage;
    minRank: RankTier;
    summary: string;
  }>;
  worldMaps: WorldMapRegion[];
  characters: CharacterProfile[];
  codexEntries: CodexEntry[];
  hostiles: HostileBestiaryEntry[];
}

export interface StageSaveRecord {
  cleared: boolean;
  stars: number;
  earnedObjectiveIds: string[];
  bestTimeSec: number | null;
  clearsCount: number;
}

export interface BaseUpgradesSave {
  combatTraining: number;
  vitalityChamber: number;
  kineticRelay: number;
}

export interface DailyOpsSave {
  dateKey: string;
  kills: number;
  clears: number;
  actions: number;
  claimedIds: string[];
}

export interface PlayerSaveData {
  saveVersion: number;
  playerName: string;
  prologueCompleted: boolean;
  seenStoryIds: string[];
  rank: RankTier;
  rankXp: number;
  evolution: EvolutionStage;
  credits: number;
  lastReconTimestamp: number;
  autoStats: {
    attack: number;
    maxHp: number;
    speedPct: number;
  };
  baseUpgrades: BaseUpgradesSave;
  inventoryItemIds: string[];
  gearProgress: Record<string, GearOwnedState>;
  equipped: Record<GearSlot, string | null>;
  squadEquipped: Record<AssistSquadId, Record<GearSlot, string | null>>;
  stages: Record<string, StageSaveRecord>;
  claimedMilestones: string[];
  squadAwakened: boolean;
  activeAssistId: AssistSquadId;
  squadBonds: Record<string, SquadBondState>;
  /** conversation id -> index of the reply the player picked */
  phoneReplies?: Record<string, number>;
  giftInventory: Record<string, number>;
  seenGearIds: string[];
  seenCharacterIds: string[];
  seenCodexIds: string[];
  seenBestiaryIds: string[];
  enemyKills: Record<string, number>;
  dailyOps: DailyOpsSave;
  soundEnabled: boolean;
  musicVolume: number;
  sfxVolume: number;
  musicMuted: boolean;
  sfxMuted: boolean;
  batterySaver: boolean;
}

export interface ComputedHeroStats {
  maxHp: number;
  attack: number;
  moveSpeed: number;
  critChance: number;
  powerRating: number;
  squadPowerRating: number;
  totalPowerRating: number;
  passiveCrPerMin: number;
}

export interface DamageBreakdownEntry {
  id: string;
  label: string;
  damage: number;
  pct: number;
}

export interface RunSummary {
  stageId: string;
  stageCode: string;
  stageName: string;
  victory: boolean;
  elapsedSec: number;
  kills: number;
  levelReached: number;
  riftClosurePct: number;
  earnedStars: number;
  earnedObjectiveIds: string[];
  newlyEarnedStars: number;
  creditsAwarded: number;
  rankXpGained: number;
  promotedToRank: RankTier | null;
  autoAttackGained: number;
  autoHpGained: number;
  droppedItem: GearItem | null;
  droppedDuplicate?: boolean;
  bonusSalvageCredits?: number;
  bonusCrateCredits?: number;
  postVictoryStoryId?: string;
  bondPartnerId?: AssistSquadId;
  bondPointsGained?: number;
  bondLeveledUp?: boolean;
  damageBreakdown?: DamageBreakdownEntry[];
}
