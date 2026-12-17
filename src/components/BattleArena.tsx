import { useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import {
  RiftScene,
  type ArenaBridge,
  type BannerAlertPayload,
  type HudSnapshot,
} from '../game/RiftScene';
import { getImageAsset, getSkillById } from '../systems/contentLoader';
import { ELEMENTAL_FUSION_RECIPES, WEAPON_EVOLUTION_RECIPES } from '../systems/saveSystem';
import { audioFx } from '../systems/audioFx';
import { ResilientImage } from './ResilientImage';
import { SkillIcon } from './SkillIcon';
import { GameIcon } from './GameIcons';
import type {
  AssistSquadId,
  ComputedHeroStats,
  DamageBreakdownEntry,
  RunSummary,
  SkillDefinition,
  StageDefinition,
} from '../types/game';

interface BattleArenaProps {
  stage: StageDefinition;
  heroStats: ComputedHeroStats;
  activeAssistId: AssistSquadId;
  assistCooldownMs: number;
  assistActiveDurationMs: number;
  assistDamageMult: number;
  maxRerolls?: number;
  isFirstStage1Run: boolean;
  shouldTriggerAwakeFinisher?: boolean;
  devQuickAwakeBoss?: boolean;
  devGodMode?: boolean;
  batterySaver?: boolean;
  musicVolume?: number;
  sfxVolume?: number;
  musicMuted?: boolean;
  sfxMuted?: boolean;
  onUpdateSettings?: (patch: {
    soundEnabled?: boolean;
    musicVolume?: number;
    sfxVolume?: number;
    musicMuted?: boolean;
    sfxMuted?: boolean;
    batterySaver?: boolean;
  }) => void;
  playerName?: string;
  onCompleteRun: (outcome: {
    victory: boolean;
    elapsedSec: number;
    kills: number;
    levelReached: number;
    riftClosurePct: number;
    killsByType?: Record<string, number>;
    bonusCredits?: number;
    damageBreakdown?: DamageBreakdownEntry[];
  }) => RunSummary;
  onExitToHub: (postVictoryStoryId?: string) => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function BattleArena({
  stage,
  heroStats,
  activeAssistId,
  assistCooldownMs,
  assistActiveDurationMs,
  assistDamageMult,
  maxRerolls = 2,
  isFirstStage1Run,
  shouldTriggerAwakeFinisher = false,
  devQuickAwakeBoss = false,
  devGodMode = false,
  batterySaver = false,
  musicVolume = 0.44,
  sfxVolume = 0.96,
  musicMuted = false,
  sfxMuted = false,
  onUpdateSettings,
  playerName = 'Kael',
  onCompleteRun,
  onExitToHub,
}: BattleArenaProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const sceneRef = useRef<RiftScene | null>(null);
  const awakeTriggeredRef = useRef(false);

  const [runKey, setRunKey] = useState(0);
  const [paused, setPaused] = useState(false);
  const [upgradeChoices, setUpgradeChoices] = useState<
    Array<{ skill: SkillDefinition; nextLevel: number }> | null
  >(null);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [assistCutIn, setAssistCutIn] = useState<{
    id: AssistSquadId;
    dramatic: boolean;
  } | null>(null);
  const [dashTutorialPrompt, setDashTutorialPrompt] = useState(false);
  const [autoAssist, setAutoAssist] = useState(() => {
    try {
      return window.localStorage.getItem('loe_auto_assist') === '1';
    } catch {
      return false;
    }
  });
  const [assistTutorialPrompt, setAssistTutorialPrompt] = useState(false);
  const [evolvedToast, setEvolvedToast] = useState<string | null>(null);
  const [awakePromptBossName, setAwakePromptBossName] = useState<string | null>(null);
  const [awakeBursting, setAwakeBursting] = useState(false);
  const [riftSealedBanner, setRiftSealedBanner] = useState(false);
  const [bannerAlert, setBannerAlert] = useState<BannerAlertPayload | null>(null);
  const assistTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  const [hud, setHud] = useState<HudSnapshot>({
    hp: heroStats.maxHp,
    maxHp: heroStats.maxHp,
    xp: 0,
    xpToNext: 24,
    level: 1,
    kills: 0,
    elapsedSec: 0,
    riftClosurePct: 0,
    bossActive: false,
    bossName: stage.bossName || 'Rift Anomaly',
    bossHpPct: 0,
    bossShieldPct: 0,
    bossStaggered: false,
    bossPhase: 1,
    shrineState: 'none',
    shrineFlamesLit: 0,
    shrineTrialSec: 0,
    dashReadyPct: 100,
    assistReadyPct: 100,
    assistActiveSec: 0,
    bonusCredits: 0,
    dashUnlocked: !isFirstStage1Run,
    assistUnlocked: !isFirstStage1Run,
    eliteSurgeActive: false,
    eliteSurgeRemaining: 0,
    activeSkills: { dual_daggers: 1 },
    evolvedSkills: [],
    fusedSkills: [],
    killStreak: 0,
    overdriveSec: 0,
    rerollsLeft: maxRerolls,
  });

  const heroStatsRef = useRef(heroStats);
  const onCompleteRunRef = useRef(onCompleteRun);
  const onExitToHubRef = useRef(onExitToHub);
  const runConfigRef = useRef({
    stage,
    activeAssistId,
    assistCooldownMs,
    assistActiveDurationMs,
    assistDamageMult,
    maxRerolls,
    isFirstStage1Run,
    shouldTriggerAwakeFinisher,
    devQuickAwakeBoss,
    devGodMode,
    batterySaver,
  });
  heroStatsRef.current = heroStats;
  onCompleteRunRef.current = onCompleteRun;
  onExitToHubRef.current = onExitToHub;
  runConfigRef.current = {
    stage,
    activeAssistId,
    assistCooldownMs,
    assistActiveDurationMs,
    assistDamageMult,
    maxRerolls,
    isFirstStage1Run,
    shouldTriggerAwakeFinisher,
    devQuickAwakeBoss,
    devGodMode,
    batterySaver,
  };

  useEffect(() => {
    sceneRef.current?.setDevGodMode(devGodMode);
  }, [devGodMode]);

  useEffect(() => {
    sceneRef.current?.setBatterySaver(batterySaver);
  }, [batterySaver]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const cfg = runConfigRef.current;

    // Release any lingering DOM button focus (e.g. Deploy Stage 1-2) so WASD & Space work immediately
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    awakeTriggeredRef.current = false;
    setAwakePromptBossName(null);
    setAwakeBursting(false);
    setRiftSealedBanner(false);
    setBannerAlert(null);

    const scene = new RiftScene();
    sceneRef.current = scene;
    try {
      scene.showDamageNumbers = localStorage.getItem('loe_damage_numbers') !== '0';
    } catch {
      /* default stays on */
    }

    const bridge: ArenaBridge = {
      stage: cfg.stage,
      heroStats: heroStatsRef.current,
      arenaImageUrl: getImageAsset(cfg.stage.arenaImageId),
      spriteUrls: {
        hero: getImageAsset('sprite_hero'),
        isabella: getImageAsset('sprite_isabella'),
        crawler: getImageAsset('sprite_crawler'),
        stalker: getImageAsset('sprite_stalker'),
        wisp: getImageAsset('sprite_wisp'),
        brute: getImageAsset('sprite_brute'),
        elena: getImageAsset('sprite_elena'),
        pillar: getImageAsset('prop_pillar_ruin'),
        crate: getImageAsset('prop_crate_supply'),
        vfxCombat: getImageAsset('vfx_combat'),
      },
      activeAssistId: cfg.activeAssistId,
      assistCooldownMs: cfg.assistCooldownMs,
      assistActiveDurationMs: cfg.assistActiveDurationMs,
      assistDamageMult: cfg.assistDamageMult,
      maxRerolls: cfg.maxRerolls,
      isFirstStage1Run: cfg.isFirstStage1Run,
      shouldTriggerAwakeFinisher: cfg.shouldTriggerAwakeFinisher,
      devQuickAwakeBoss: cfg.devQuickAwakeBoss,
      devGodMode: cfg.devGodMode,
      batterySaver: cfg.batterySaver,
      onHudUpdate: (snap) => setHud(snap),
      onLevelUpChoices: (choices) => setUpgradeChoices(choices),
      onAssistActivated: (id, fromTutorial) => {
        let seenList: string[] = [];
        try {
          const raw = window.localStorage.getItem('rift_seen_cutins_v1');
          if (raw) seenList = JSON.parse(raw) as string[];
        } catch {
          seenList = [];
        }
        const isFirstShowcase = Boolean(fromTutorial) || !seenList.includes(id);
        if (!seenList.includes(id)) {
          try {
            window.localStorage.setItem('rift_seen_cutins_v1', JSON.stringify([...seenList, id]));
          } catch {
            // ignore storage errors
          }
        }
        if (assistTimerRef.current !== null) {
          window.clearTimeout(assistTimerRef.current);
        }
        setAssistCutIn({ id, dramatic: isFirstShowcase });
        assistTimerRef.current = window.setTimeout(
          () => {
            setAssistCutIn(null);
            assistTimerRef.current = null;
            sceneRef.current?.onAssistCutInComplete();
          },
          isFirstShowcase ? 1100 : 440
        );
      },
      onDashTutorialPrompt: () => {
        setDashTutorialPrompt(true);
      },
      onAssistTutorialPrompt: () => {
        setAssistTutorialPrompt(true);
      },
      onWeaponEvolved: (name) => {
        setEvolvedToast(name);
        window.setTimeout(() => {
          setEvolvedToast(null);
        }, 2800);
      },
      onAwakePrompt: (bossName) => {
        setAwakePromptBossName(bossName);
      },
      onRiftSealedBanner: (active) => {
        setRiftSealedBanner(active);
      },
      onBannerAlert: (alert) => {
        if (bannerTimerRef.current !== null) {
          window.clearTimeout(bannerTimerRef.current);
        }
        setBannerAlert(alert);
        bannerTimerRef.current = window.setTimeout(() => {
          setBannerAlert(null);
          bannerTimerRef.current = null;
        }, 1750);
      },
      onRunFinished: (outcome) => {
        audioFx.stopBattleMusic();
        setRiftSealedBanner(false);
        const result = onCompleteRunRef.current(outcome);
        setAwakeBursting(false);
        const storyToOpen = result.postVictoryStoryId || cfg.stage.postVictoryStoryId;
        if (awakeTriggeredRef.current && outcome.victory && storyToOpen) {
          onExitToHubRef.current(storyToOpen);
          return;
        }
        setSummary(result);
      },
    };

    // Match the device's portrait ratio so no black bands are left under the playfield
    const ratio = container.clientWidth > 0 ? container.clientHeight / container.clientWidth : 0;
    const gameHeight = Math.round(Math.min(960, Math.max(740, 420 * ratio)));

    const phaserGame = new Phaser.Game({
      type: Phaser.AUTO,
      parent: container,
      width: 420,
      height: gameHeight,
      backgroundColor: '#0A0C10',
      render: {
        antialias: false,
        powerPreference: cfg.batterySaver ? 'low-power' : 'high-performance',
      },
      fps: cfg.batterySaver
        ? { target: 30, limit: 30, forceSetTimeOut: true }
        : { target: 60 },
      physics: {
        default: 'arcade',
        arcade: {
          debug: false,
        },
      },
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [scene],
    });

    phaserGame.registry.set('bridge', bridge);
    gameRef.current = phaserGame;
    audioFx.startBattleMusic();

    return () => {
      audioFx.stopBattleMusic();
      if (assistTimerRef.current !== null) {
        window.clearTimeout(assistTimerRef.current);
        assistTimerRef.current = null;
      }
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = null;
      }
      phaserGame.destroy(true);
      gameRef.current = null;
      sceneRef.current = null;
    };
  }, [runKey, stage.id]);

  const handleTogglePause = () => {
    if (
      upgradeChoices ||
      summary ||
      dashTutorialPrompt ||
      assistTutorialPrompt ||
      awakePromptBossName ||
      awakeBursting ||
      !sceneRef.current
    ) {
      return;
    }
    audioFx.uiClick();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (paused) {
      sceneRef.current.scene.resume();
      audioFx.startBattleMusic();
      setPaused(false);
    } else {
      sceneRef.current.clearPressedKeys();
      sceneRef.current.scene.pause();
      audioFx.stopBattleMusic();
      setPaused(true);
    }
  };

  const handleSelectUpgrade = (skillId: string) => {
    audioFx.uiClick();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setUpgradeChoices(null);
    sceneRef.current?.applyUpgradeSelection(skillId);
  };

  const handleReplay = () => {
    audioFx.uiClick();
    setSummary(null);
    setUpgradeChoices(null);
    setDashTutorialPrompt(false);
    setAssistTutorialPrompt(false);
    setAssistCutIn(null);
    setEvolvedToast(null);
    setBannerAlert(null);
    setPaused(false);
    setRunKey((k) => k + 1);
  };

  const handleDash = () => {
    if (dashTutorialPrompt) {
      setDashTutorialPrompt(false);
    }
    sceneRef.current?.triggerDash();
  };

  const handleAssist = () => {
    if (assistTutorialPrompt) {
      setAssistTutorialPrompt(false);
    }
    sceneRef.current?.triggerSquadAssist();
  };

  const [damageNumbers, setDamageNumbers] = useState(() => {
    try {
      return localStorage.getItem('loe_damage_numbers') !== '0';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (sceneRef.current) sceneRef.current.showDamageNumbers = damageNumbers;
  }, [damageNumbers]);

  const toggleDamageNumbers = () => {
    setDamageNumbers((on) => {
      try {
        localStorage.setItem('loe_damage_numbers', on ? '0' : '1');
      } catch {
        /* preference is per-device only */
      }
      return !on;
    });
  };

  const toggleAutoAssist = () => {
    setAutoAssist((on) => {
      try {
        window.localStorage.setItem('loe_auto_assist', on ? '0' : '1');
      } catch {
        // storage can be unavailable in private windows
      }
      return !on;
    });
  };

  // Double-tap on the frozen dash tutorial; the hero sits at the centre of the view
  const lastTutorialTap = useRef(0);
  const handleTutorialTap = (e: React.PointerEvent<HTMLDivElement>) => {
    const now = e.timeStamp;
    if (now - lastTutorialTap.current > 350) {
      lastTutorialTap.current = now;
      return;
    }
    const box = e.currentTarget.getBoundingClientRect();
    setDashTutorialPrompt(false);
    sceneRef.current?.triggerDash(e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2);
  };

  const handleTriggerAwake = () => {
    if (!awakePromptBossName) return;
    awakeTriggeredRef.current = true;
    setAwakePromptBossName(null);
    setAwakeBursting(true);
    sceneRef.current?.triggerAwakeCommand();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (awakePromptBossName && (e.code === 'Space' || e.key === 'Enter')) {
        e.preventDefault();
        awakeTriggeredRef.current = true;
        setAwakePromptBossName(null);
        setAwakeBursting(true);
        sceneRef.current?.triggerAwakeCommand();
        return;
      }
      if (dashTutorialPrompt && (e.code === 'Space' || e.key === 'Shift')) {
        e.preventDefault();
        setDashTutorialPrompt(false);
        sceneRef.current?.triggerDash();
        return;
      }
      if (assistTutorialPrompt && (e.code === 'KeyE' || e.key === 'e' || e.key === 'E')) {
        e.preventDefault();
        setAssistTutorialPrompt(false);
        sceneRef.current?.triggerSquadAssist();
        return;
      }
      if (upgradeChoices && upgradeChoices.length > 0 && !summary) {
        if (e.key === '1' || e.key === '2' || e.key === '3') {
          const idx = Number(e.key) - 1;
          const choice = upgradeChoices[idx];
          if (choice) {
            e.preventDefault();
            audioFx.uiClick();
            setUpgradeChoices(null);
            sceneRef.current?.applyUpgradeSelection(choice.skill.id);
          }
        }
        return;
      }
      if (
        (e.code === 'Escape' || e.code === 'KeyP') &&
        !summary &&
        !dashTutorialPrompt &&
        !assistTutorialPrompt &&
        !awakePromptBossName &&
        !awakeBursting
      ) {
        e.preventDefault();
        if (!sceneRef.current) return;
        audioFx.uiClick();
        if (paused) {
          sceneRef.current.scene.resume();
          audioFx.startBattleMusic();
          setPaused(false);
        } else {
          sceneRef.current.clearPressedKeys();
          sceneRef.current.scene.pause();
          audioFx.stopBattleMusic();
          setPaused(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    dashTutorialPrompt,
    assistTutorialPrompt,
    awakePromptBossName,
    awakeBursting,
    upgradeChoices,
    summary,
    paused,
  ]);

  const hpPct = Math.max(0, Math.min(100, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100)));
  const xpPct = Math.max(0, Math.min(100, Math.round((hud.xp / Math.max(1, hud.xpToNext)) * 100)));
  const dashReady = hud.dashReadyPct >= 100 || dashTutorialPrompt;
  const assistOnField = hud.assistActiveSec > 0;
  const assistReady = (!assistOnField && hud.assistReadyPct >= 100) || assistTutorialPrompt;

  useEffect(() => {
    if (autoAssist && assistReady && !assistTutorialPrompt && !paused && !upgradeChoices && !summary) {
      sceneRef.current?.triggerSquadAssist();
    }
  }, [autoAssist, assistReady, assistTutorialPrompt, paused, upgradeChoices, summary]);

  const assistPortraitId =
    activeAssistId === 'elena_voss' ? 'char_elena_voss' : 'char_isabella_brooks';
  const assistLabel = activeAssistId === 'elena_voss' ? 'ELENA' : 'ISABELLA';

  const getDisplaySkillName = (skillId: string) => {
    if (hud.evolvedSkills.includes(skillId)) {
      const evo = WEAPON_EVOLUTION_RECIPES.find((r) => r.baseSkillId === skillId);
      if (evo) return evo.name;
    }
    return getSkillById(skillId)?.name ?? skillId;
  };

  const getElementTagColor = (element?: string) => {
    if (element === 'Fire') return 'text-orange-300';
    if (element === 'Water') return 'text-sky-300';
    if (element === 'Earth') return 'text-amber-300';
    if (element === 'Wind') return 'text-emerald-300';
    return 'text-sky-300';
  };

  const getUpgradeSynergyHint = (skillId: string): string | null => {
    for (const fusion of ELEMENTAL_FUSION_RECIPES) {
      if (hud.fusedSkills.includes(fusion.id)) continue;
      if (fusion.skillAId === skillId && (hud.activeSkills[fusion.skillBId] ?? 0) >= 1) {
        const partner = getSkillById(fusion.skillBId)?.name ?? fusion.skillBId;
        return `Fuses with ${partner} → ${fusion.name}`;
      }
      if (fusion.skillBId === skillId && (hud.activeSkills[fusion.skillAId] ?? 0) >= 1) {
        const partner = getSkillById(fusion.skillAId)?.name ?? fusion.skillAId;
        return `Fuses with ${partner} → ${fusion.name}`;
      }
    }
    for (const evo of WEAPON_EVOLUTION_RECIPES) {
      if (hud.evolvedSkills.includes(evo.baseSkillId)) continue;
      if (evo.baseSkillId === skillId && (hud.activeSkills[evo.pairedPassiveId] ?? 0) >= 1) {
        const partner = getSkillById(evo.pairedPassiveId)?.name ?? evo.pairedPassiveId;
        return `Evolves with ${partner} → ${evo.name}`;
      }
      if (evo.pairedPassiveId === skillId && (hud.activeSkills[evo.baseSkillId] ?? 0) >= 1) {
        const base = getSkillById(evo.baseSkillId)?.name ?? evo.baseSkillId;
        return `Evolves ${base} → ${evo.name}`;
      }
    }
    return null;
  };

  return (
    <div className="fixed inset-0 z-40 bg-[#06070A] flex items-center justify-center p-0 sm:p-4">
      {/* Portrait Tactical Playfield */}
      <div className="relative w-full h-full sm:h-[min(94vh,840px)] sm:max-w-[460px] overflow-hidden bg-[#08090D] border border-[#D9A441]/28 shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
        {/* Phaser Mount */}
        <div ref={mountRef} className="w-full h-full touch-none" />

        {/* Subtle Non-Blocking Edge Vignette Pulse During AURA Overdrive */}
        {hud.overdriveSec > 0 && (
          <div
            className="pointer-events-none absolute inset-0 z-15 transition-opacity duration-200 animate-pulse"
            style={{
              boxShadow:
                'inset 0 0 42px rgba(217, 164, 65, 0.36), inset 0 0 18px rgba(244, 63, 94, 0.24)',
            }}
          />
        )}

        {/* Top Combat HUD: XP hairline, one status row, rift closure */}
        <div className="pointer-events-none absolute top-0 inset-x-0 z-20 p-2.5 pt-safe space-y-1.5 bg-gradient-to-b from-[#07080C]/80 to-transparent">
          <div className="gauge-track h-1 overflow-hidden border-0">
            <div
              className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-150"
              style={{ width: `${xpPct}%` }}
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-tactical font-extrabold uppercase tracking-[0.1em] text-[#F3CA6E]">
              Lv.{hud.level}
            </span>
            <div className="relative flex-1 gauge-track h-3.5 overflow-hidden">
              <div
                className="gauge-fill h-full bg-gradient-to-r from-[#9F1239] via-[#E11D48] to-[#FB7185] transition-all duration-150"
                style={{ width: `${hpPct}%` }}
              />
              <span className="absolute inset-0 flex items-center justify-center text-[10px] leading-none font-mono font-bold tabular-nums text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
            <span className="text-[12px] font-mono font-bold tabular-nums text-[#F4EDE2]">
              {formatClock(hud.elapsedSec)}
            </span>
            <button
              type="button"
              onClick={handleTogglePause}
              aria-label="Pause battle"
              className="cut-btn-dark pointer-events-auto min-w-[40px] min-h-[40px] flex items-center justify-center text-[#F3CA6E] cursor-pointer"
            >
              <GameIcon name="pause" className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 text-[10px] font-mono font-bold tabular-nums">
            <div className="flex-1 gauge-track h-1.5 overflow-hidden">
              <div
                className={`gauge-fill h-full transition-all duration-200 ${
                  hud.eliteSurgeActive
                    ? 'bg-gradient-to-r from-rose-700 to-rose-400'
                    : 'bg-gradient-to-r from-[#B5791E] via-[#D9A441] to-[#FDE68A]'
                }`}
                style={{ width: `${hud.riftClosurePct}%` }}
              />
            </div>
            <span className={hud.eliteSurgeActive ? 'text-rose-300' : 'text-[#D9A441]'}>
              {hud.eliteSurgeActive ? `ELITE ${hud.eliteSurgeRemaining}` : `RIFT ${hud.riftClosurePct}%`}
            </span>
          </div>

          {hud.overdriveSec > 0 ? (
            <div className="text-center text-[11px] font-tactical font-extrabold uppercase tracking-[0.14em] tabular-nums text-[#F3CA6E]">
              Overdrive {Math.ceil(hud.overdriveSec)}s
            </div>
          ) : hud.killStreak >= 25 ? (
            <div className="text-center text-[10px] font-tactical font-bold uppercase tracking-[0.12em] tabular-nums text-sky-300/90">
              Streak {hud.killStreak}/40
            </div>
          ) : null}

          {/* Weapon Evolution & Elemental Fusion Toast */}
          {evolvedToast && (
            <div className="cut-panel px-3 py-2 border-[#F3CA6E]/70 flex items-center justify-center gap-2 text-xs font-tactical font-extrabold uppercase tracking-[0.14em] text-[#FDE68A]">
              <GameIcon name="resonance" className="w-4 h-4 text-[#F3CA6E]" />
              <span>
                {evolvedToast.startsWith('Fusion') ? evolvedToast : `Art Evolved · ${evolvedToast}`}
              </span>
            </div>
          )}

          {/* Boss Alert Bar (1-5 and 1-10 Boss Stages, Marble Aegis Shield & Phase II) */}
          {hud.bossActive && (
            <div className="cut-panel-crimson px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-display font-bold text-rose-100 flex items-center gap-1.5 min-w-0 tracking-wide">
                  <GameIcon name="boss_warning" className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span className="truncate">{hud.bossName}</span>
                  {hud.bossPhase === 2 && (
                    <span className="text-[10px] font-tactical font-extrabold tracking-[0.14em] text-[#F3CA6E] uppercase shrink-0">
                      · PHASE II
                    </span>
                  )}
                  {hud.bossStaggered && (
                    <span className="text-[10px] font-tactical font-extrabold tracking-[0.14em] text-[#F3CA6E] uppercase shrink-0">
                      · STAGGERED 1.5x
                    </span>
                  )}
                </span>
                <span className="font-mono tabular-nums text-rose-100 shrink-0 text-[11px]">
                  {hud.bossHpPct}%
                </span>
              </div>
              <div className="gauge-track h-2 overflow-hidden">
                <div
                  className="gauge-fill h-full bg-gradient-to-r from-[#881337] via-[#E11D48] to-[#FDA4AF] transition-all duration-100"
                  style={{ width: `${hud.bossHpPct}%` }}
                />
              </div>

              {hud.bossShieldPct > 0 && (
                <div className="space-y-0.5 pt-0.5">
                  <div className="flex items-center justify-between text-[10px] font-tactical font-bold uppercase tracking-[0.16em] tabular-nums text-[#F3CA6E]">
                    <span>MARBLE AEGIS</span>
                    <span className="font-mono">{hud.bossShieldPct}%</span>
                  </div>
                  <div className="gauge-track h-1.5 overflow-hidden">
                    <div
                      className="gauge-fill h-full bg-gradient-to-r from-[#B5791E] via-[#F3CA6E] to-[#FFF7D6] transition-all duration-100"
                      style={{ width: `${hud.bossShieldPct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Compact 5-Flame Rift Shrine Igniting / Trial Mini-Bar */}
          {hud.shrineState !== 'none' && !hud.bossActive && (
            <div
              className={`px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] ${
                hud.shrineState === 'trial' ? 'cut-panel-crimson text-rose-100' : 'cut-panel text-[#F3CA6E]'
              }`}
            >
              <span className="font-tactical font-extrabold uppercase tracking-[0.14em] flex items-center gap-1.5">
                <GameIcon
                  name="flame"
                  className={`w-3.5 h-3.5 ${
                    hud.shrineState === 'trial' ? 'text-rose-400' : 'text-[#F3CA6E]'
                  }`}
                />
                <span>
                  {hud.shrineState === 'trial'
                    ? `SHRINE TRIAL · ${hud.shrineTrialSec.toFixed(1)}s`
                    : `RIFT SHRINE · ${hud.shrineFlamesLit}/5`}
                </span>
              </span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((idx) => (
                  <span
                    key={idx}
                    className={`w-2 h-2 rotate-45 transition-colors duration-150 ${
                      idx <= hud.shrineFlamesLit
                        ? hud.shrineState === 'trial'
                          ? 'bg-rose-400 shadow-[0_0_6px_rgba(251,113,133,0.9)]'
                          : 'bg-[#F3CA6E] shadow-[0_0_6px_rgba(243,202,110,0.9)]'
                        : 'bg-white/15'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Non-Blocking Incoming Elite / Boss / Phase II / Shrine Alert Strip */}
        {bannerAlert && !riftSealedBanner && !assistCutIn && (
          <div className="pointer-events-none absolute top-32 inset-x-0 z-25 flex justify-center px-3">
            <div
              className={`w-full py-2.5 px-4 border-y text-center shadow-2xl transition-opacity duration-150 ${
                bannerAlert.kind === 'boss'
                  ? 'bg-[#180A10]/92 border-rose-400/80'
                  : bannerAlert.kind === 'phase'
                  ? 'bg-[#1A0D14]/94 border-amber-400/85'
                  : bannerAlert.kind === 'shrine'
                  ? 'bg-[#0C1714]/92 border-emerald-400/75'
                  : 'bg-[#15120B]/92 border-amber-400/75'
              }`}
              style={{ clipPath: 'polygon(0 10%, 100% 0%, 100% 90%, 0% 100%)' }}
            >
              <div
                className={`text-sm font-black tracking-[0.18em] font-display uppercase ${
                  bannerAlert.kind === 'boss'
                    ? 'text-rose-300'
                    : bannerAlert.kind === 'phase'
                    ? 'text-amber-300'
                    : bannerAlert.kind === 'shrine'
                    ? 'text-emerald-300'
                    : 'text-amber-300'
                }`}
              >
                {bannerAlert.title}
              </div>
              <div className="text-[11px] text-slate-200/95 font-medium mt-0.5">
                {bannerAlert.subtitle}
              </div>
            </div>
          </div>
        )}

        {/* Cinematic 2-Second RIFT SEALED Finale Banner */}
        {riftSealedBanner && (
          <div className="pointer-events-none absolute inset-0 z-35 flex items-center justify-center">
            <div
              className="w-full py-5 px-6 bg-gradient-to-r from-[#090B10]/90 via-[#101826]/95 to-[#090B10]/90 border-y border-amber-400/70 shadow-2xl text-center space-y-1"
              style={{ clipPath: 'polygon(0 8%, 100% 0%, 100% 92%, 0% 100%)' }}
            >
              <div className="text-[11px] font-mono tracking-[0.26em] text-sky-300 uppercase">
                Stage {stage.code} · {stage.name}
              </div>
              <div className="text-2xl font-black tracking-[0.22em] text-amber-300 font-display drop-shadow">
                RIFT SEALED
              </div>
            </div>
          </div>
        )}

        {/* Pure Text-Free Angled Anime Squad Assist Cut-In */}
        {assistCutIn && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden">
            {/* Ambient dramatic edge dim during first-time showcase */}
            <div
              className={`absolute inset-0 transition-opacity ${
                assistCutIn.dramatic ? 'bg-black/45' : 'bg-black/20'
              }`}
            />
            {/* Angled Diagonal Cut-In Slash Frame (Zero Text Clutter) */}
            <div
              className={`relative w-full ${
                assistCutIn.dramatic ? 'h-48 sm:h-52' : 'h-36 sm:h-40'
              } overflow-hidden shadow-2xl`}
              style={{
                clipPath: 'polygon(0 13%, 100% 0%, 100% 87%, 0% 100%)',
              }}
            >
              <ResilientImage
                src={getImageAsset(
                  assistCutIn.id === 'elena_voss' ? 'assist_elena_cutin' : 'assist_isabella_cutin'
                )}
                alt="Squad Assist"
                className={`w-full h-full object-cover ${
                  assistCutIn.dramatic ? 'scale-105 opacity-95' : 'opacity-90'
                } transition-transform duration-500`}
                fallbackLabel="Squad Assist"
              />
              {/* Crisp Energy Edge Highlights */}
              <div
                className={`absolute inset-0 bg-gradient-to-r ${
                  assistCutIn.id === 'elena_voss'
                    ? 'from-amber-200/35 via-transparent to-sky-200/30'
                    : 'from-rose-500/35 via-transparent to-amber-400/35'
                }`}
              />
              <div
                className={`absolute inset-x-0 top-0 h-1 ${
                  assistCutIn.id === 'elena_voss'
                    ? 'bg-gradient-to-r from-transparent via-amber-200 to-white'
                    : 'bg-gradient-to-r from-transparent via-amber-400 to-rose-500'
                }`}
              />
              <div
                className={`absolute inset-x-0 bottom-0 h-1 ${
                  assistCutIn.id === 'elena_voss'
                    ? 'bg-gradient-to-r from-white via-amber-200 to-transparent'
                    : 'bg-gradient-to-r from-rose-500 via-amber-400 to-transparent'
                }`}
              />
            </div>
          </div>
        )}

        {/* Stage 1-1 Mid-Run Red-Zone Evasive Dash Tutorial Prompt */}
        {dashTutorialPrompt && (
          <div onPointerDown={handleTutorialTap} className="absolute inset-0 touch-none z-25 bg-black/45 flex flex-col items-end justify-end pb-24 px-4">
            <div className="cut-panel max-w-[295px] p-3.5 border-sky-400/70 space-y-1">
              <div className="font-tactical font-extrabold text-[11px] text-sky-300 uppercase tracking-[0.16em]">
                AURA · Danger Zone Detected
              </div>
              <p className="text-xs text-[#F4EDE2] leading-snug">
                Heavy strike incoming inside the red zone. <span className="text-sky-300 font-bold">Double-tap</span> where you want
                to dash (or press <span className="font-mono text-sky-200">Space</span>).
              </p>
            </div>
          </div>
        )}

        {/* Stage 1-1 First-Time Assist Tutorial Prompt */}
        {assistTutorialPrompt && (
          <div className="pointer-events-none absolute inset-0 z-25 bg-black/45 flex flex-col items-end justify-end pb-24 px-4">
            <div className="cut-panel-crimson max-w-[300px] p-3.5 space-y-1">
              <div className="font-tactical font-extrabold text-[11px] text-rose-300 uppercase tracking-[0.16em]">
                {activeAssistId === 'elena_voss'
                  ? 'Elena Voss · Squad Comms'
                  : 'Isabella Brooks · Squad Comms'}
              </div>
              <p className="text-xs text-[#F4EDE2] leading-snug">
                {activeAssistId === 'elena_voss'
                  ? `Stay sharp, ${playerName}—I am flanking the breach! Watch my strike!`
                  : `Hold steady, ${playerName}—I will clear this breach! Watch my strike!`}
              </p>
            </div>
          </div>
        )}

        {/* Interactive In-Battle [ AWAKE ] Golden-Ivory Purge Finisher Overlay */}
        {awakePromptBossName && (
          <div className="absolute inset-0 z-35 flex flex-col items-center justify-end pb-14 px-5 bg-gradient-to-t from-black/88 via-black/30 to-transparent">
            <div className="w-full max-w-[320px] flex flex-col items-center text-center space-y-4">
              <div className="space-y-1">
                <div className="text-[11px] font-tactical font-bold uppercase tracking-[0.24em] text-[#F3CA6E] drop-shadow">
                  Service Tag · Golden Purge Ready
                </div>
                <div className="text-base font-display font-bold text-[#FAF5EB] drop-shadow">
                  {awakePromptBossName}
                </div>
              </div>

              <button
                type="button"
                onClick={handleTriggerAwake}
                className="cut-btn-gold group relative w-full max-w-[260px] min-h-[62px] shadow-[0_0_40px_rgba(243,202,110,0.55)] cursor-pointer flex items-center justify-center gap-3 overflow-hidden"
              >
                <GameIcon name="resonance" className="w-5 h-5 text-[#1A1105] relative z-10" />
                <span className="text-2xl font-extrabold tracking-[0.28em] text-[#140E05] font-display relative z-10">
                  AWAKE
                </span>
                <GameIcon name="resonance" className="w-5 h-5 text-[#1A1105] relative z-10" />
              </button>

              <p className="text-[11px] text-[#D4CFC5]">
                Tap to shatter the Blight and bring her into your squad
              </p>
            </div>
          </div>
        )}

        {/* One-thumb Assist Control (Hidden until unlocked in Stage 1-1 or during AWAKE) */}
        {hud.assistUnlocked && !awakePromptBossName && !awakeBursting && (
          <div className="pointer-events-none absolute bottom-3 inset-x-0 z-30 flex items-end justify-center gap-3">
            {hud.assistUnlocked && (
              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={handleAssist}
                  disabled={!assistReady}
                  aria-label={`Squad Assist (${assistLabel})`}
                  className={`pointer-events-auto relative overflow-hidden w-16 h-16 rounded-full border-2 flex items-center justify-center transition-all ${
                    assistTutorialPrompt
                      ? 'border-rose-400 ring-4 ring-rose-500/55 scale-105 shadow-xl cursor-pointer animate-bounce'
                      : assistOnField
                      ? 'border-[#F3CA6E] ring-4 ring-[#D9A441]/45 shadow-lg shadow-amber-500/35 cursor-default'
                      : assistReady
                      ? 'border-[#D9A441] hover:border-[#F3CA6E] shadow-lg shadow-amber-500/25 active:scale-95 cursor-pointer'
                      : 'border-white/20 opacity-75 cursor-not-allowed'
                  }`}
                >
                  <ResilientImage
                    src={getImageAsset(assistPortraitId)}
                    alt={assistLabel}
                    className="absolute inset-0 w-full h-full object-cover object-top"
                    fallbackLabel={assistLabel}
                  />
                  {assistTutorialPrompt && (
                    <div className="absolute top-1 right-1 z-20 px-1 py-0.2 bg-rose-600 text-[8px] font-tactical font-extrabold text-white shadow animate-pulse">
                      ASSIST
                    </div>
                  )}
                  {assistOnField ? (
                    <div className="absolute inset-0 bg-[#D9A441]/25 flex items-center justify-center">
                      <span className="text-[11px] font-mono font-black tabular-nums text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                        {hud.assistActiveSec.toFixed(1)}s
                      </span>
                    </div>
                  ) : (
                    !assistReady && (
                      <>
                        <div
                          className="absolute inset-x-0 bottom-0 bg-black/75 transition-all duration-150"
                          style={{ height: `${100 - hud.assistReadyPct}%` }}
                        />
                        <span className="relative z-10 text-[10px] font-mono font-bold tabular-nums text-white drop-shadow">
                          {hud.assistReadyPct}%
                        </span>
                      </>
                    )
                  )}
                </button>
              </div>
            )}

            {hud.assistUnlocked && (
              <button
                type="button"
                onClick={toggleAutoAssist}
                aria-pressed={autoAssist}
                className={`pointer-events-auto mb-3 min-h-[32px] px-2.5 rounded-full border text-[10px] font-tactical font-extrabold uppercase tracking-[0.1em] cursor-pointer ${
                  autoAssist ? 'bg-[#D9A441] border-[#F3CA6E] text-black' : 'bg-black/70 border-white/25 text-slate-300'
                }`}
              >
                Auto{autoAssist ? ' ✓' : ''}
              </button>
            )}
          </div>
        )}

        {/* Level Up Modal: Pick 1 of 3 Upgrades */}
        {upgradeChoices && (
          <div className="absolute inset-0 z-30 bg-black/82 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="cut-panel w-full p-4 space-y-3.5">
              <div className="text-center space-y-1">
                <div className="text-[11px] font-tactical font-bold uppercase tracking-[0.2em] text-[#D9A441]">
                  Service Tag · Resonance Lv.{hud.level}
                </div>
                <h3 className="text-lg font-bold text-[#F7F3EA] font-display tracking-wide">
                  Choose Combat Art
                </h3>
                <div className="sanctum-divider w-2/3 mx-auto" />
              </div>

              <div className="space-y-2.5">
                {upgradeChoices.map(({ skill, nextLevel }) => {
                  const desc =
                    skill.levelDescriptions[nextLevel - 1] ?? skill.description;
                  const synergyHint = getUpgradeSynergyHint(skill.id);
                  return (
                    <button
                      key={skill.id}
                      type="button"
                      onClick={() => handleSelectUpgrade(skill.id)}
                      className="cut-btn-dark w-full min-h-[78px] p-3.5 text-left cursor-pointer flex items-start gap-3"
                    >
                      <SkillIcon skillId={skill.id} element={skill.element} size="md" />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className={`${getElementTagColor(skill.element)} font-tactical font-bold uppercase tracking-[0.12em]`}>
                            {skill.shortTag}
                          </span>
                          <span className="font-mono text-[#F3CA6E] font-semibold tabular-nums text-[11px]">
                            Lv.{nextLevel} / {skill.maxLevel}
                          </span>
                        </div>
                        <div className="text-sm font-display font-bold text-[#F7F3EA] tracking-wide">
                          {skill.name}
                        </div>
                        <p className="text-xs text-[#C7C2B8] leading-snug">{desc}</p>
                        {synergyHint && (
                          <div className="text-[11px] font-tactical font-bold uppercase tracking-[0.08em] text-[#F3CA6E] pt-0.5 flex items-center gap-1">
                            <GameIcon name="resonance" className="w-3 h-3 shrink-0" />
                            <span>{synergyHint}</span>
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-1 flex justify-center">
                <button
                  type="button"
                  disabled={hud.rerollsLeft <= 0}
                  onClick={() => sceneRef.current?.rerollUpgradeChoices()}
                  className={`cut-btn-dark min-h-[42px] px-4 py-2 font-tactical font-bold uppercase tracking-[0.14em] text-xs flex items-center gap-2 ${
                    hud.rerollsLeft > 0
                      ? 'border-sky-400/45 text-sky-200 cursor-pointer'
                      : 'opacity-45 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <GameIcon name="reroll" className="w-3.5 h-3.5" />
                  <span>
                    Reroll · <span className="font-mono tabular-nums">{hud.rerollsLeft}</span> Left
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Pause Modal */}
        {paused && !upgradeChoices && !summary && !dashTutorialPrompt && !assistTutorialPrompt && (
          <div className="absolute inset-0 z-30 bg-black/82 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="cut-panel w-full p-5 space-y-4">
              <div className="text-center space-y-1">
                <h3 className="text-xl font-bold text-[#F7F3EA] font-display tracking-wide">
                  Rift Paused
                </h3>
                <p className="text-xs font-tactical font-semibold uppercase tracking-[0.14em] text-[#A8A298]">
                  Stage {stage.code} · {stage.name} · {hud.riftClosurePct}% Closure
                </p>
              </div>

              <div className="cut-panel-subtle p-3.5 space-y-2">
                <div className="text-xs font-tactical font-bold uppercase tracking-[0.16em] text-[#D9A441]">
                  Active Loadout
                </div>
                <div className="space-y-1.5">
                  {hud.fusedSkills.map((fusionId) => {
                    const recipe = ELEMENTAL_FUSION_RECIPES.find((r) => r.id === fusionId);
                    if (!recipe) return null;
                    return (
                      <div key={fusionId} className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <SkillIcon skillId={fusionId} size="sm" isFusion />
                          <span className="truncate text-[#F3CA6E] font-bold">
                            {recipe.name} ({recipe.elements.join(' + ')})
                          </span>
                        </div>
                        <span className="font-tactical font-extrabold uppercase tracking-wider text-[#F3CA6E] shrink-0">
                          FUSED
                        </span>
                      </div>
                    );
                  })}
                  {Object.entries(hud.activeSkills).map(([id, lvl]) => {
                    const isEvolved = hud.evolvedSkills.includes(id);
                    const skillDef = getSkillById(id);
                    return (
                      <div key={id} className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <SkillIcon
                            skillId={id}
                            element={skillDef?.element}
                            size="sm"
                            isEvolved={isEvolved}
                          />
                          <span
                            className={`truncate ${
                              isEvolved ? 'text-[#F3CA6E] font-semibold' : 'text-[#EFECE6]'
                            }`}
                          >
                            {getDisplaySkillName(id)}
                          </span>
                        </div>
                        <span className="font-mono text-[#D9A441] tabular-nums font-semibold shrink-0">
                          {isEvolved ? 'EVO' : `Lv.${lvl}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="cut-panel-subtle p-3.5 space-y-2.5 text-left">
                <div className="text-xs font-tactical font-bold uppercase tracking-[0.16em] text-[#D9A441]">
                  Audio &amp; Performance
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5 text-[#D4CFC5]">
                      <GameIcon name="music" className="w-3.5 h-3.5 text-sky-400" />
                      <span>Music</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[#A8A298] tabular-nums">
                        {musicMuted ? 'MUTE' : `${Math.round(musicVolume * 100)}%`}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateSettings?.({ musicMuted: !musicMuted, soundEnabled: true })}
                        className={`px-2 py-0.5 text-[10px] font-tactical font-bold uppercase tracking-wider border cursor-pointer ${
                          musicMuted
                            ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                            : 'bg-white/5 border-white/15 text-[#EFECE6]'
                        }`}
                      >
                        {musicMuted ? 'Muted' : 'Mute'}
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(musicVolume * 100)}
                    onChange={(e) => {
                      const val = Number(e.target.value) / 100;
                      onUpdateSettings?.({ musicVolume: val, musicMuted: val === 0, soundEnabled: true });
                    }}
                    className="w-full accent-[#D9A441] cursor-pointer h-1.5"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5 text-[#D4CFC5]">
                      <GameIcon name="sound_on" className="w-3.5 h-3.5 text-[#D9A441]" />
                      <span>SFX &amp; Voices</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[#A8A298] tabular-nums">
                        {sfxMuted ? 'MUTE' : `${Math.round(sfxVolume * 100)}%`}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !sfxMuted;
                          onUpdateSettings?.({ sfxMuted: next, soundEnabled: true });
                          if (!next) audioFx.uiClick();
                        }}
                        className={`px-2 py-0.5 text-[10px] font-tactical font-bold uppercase tracking-wider border cursor-pointer ${
                          sfxMuted
                            ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                            : 'bg-white/5 border-white/15 text-[#EFECE6]'
                        }`}
                      >
                        {sfxMuted ? 'Muted' : 'Mute'}
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(sfxVolume * 100)}
                    onChange={(e) => {
                      const val = Number(e.target.value) / 100;
                      onUpdateSettings?.({ sfxVolume: val, sfxMuted: val === 0, soundEnabled: true });
                    }}
                    onPointerUp={() => audioFx.critHit()}
                    className="w-full accent-sky-400 cursor-pointer h-1.5"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    audioFx.uiClick();
                    toggleDamageNumbers();
                  }}
                  aria-pressed={damageNumbers}
                  className="w-full pt-1 flex items-center justify-between text-[11px] text-[#EFECE6] cursor-pointer"
                >
                  <span>Damage Numbers</span>
                  <span
                    className={`px-2 py-0.5 font-tactical text-[10px] font-extrabold uppercase tracking-wider ${
                      damageNumbers ? 'bg-emerald-400 text-slate-950' : 'bg-white/10 text-slate-400'
                    }`}
                  >
                    {damageNumbers ? 'On' : 'Off'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioFx.uiClick();
                    onUpdateSettings?.({ batterySaver: !batterySaver });
                  }}
                  className="w-full pt-1 flex items-center justify-between text-[11px] text-[#EFECE6] cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <GameIcon
                      name="battery"
                      className={`w-3.5 h-3.5 ${batterySaver ? 'text-emerald-400' : 'text-[#A8A298]'}`}
                    />
                    <span>Battery Saver (30 FPS / Low VFX)</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 font-tactical text-[10px] font-extrabold uppercase tracking-wider ${
                      batterySaver ? 'bg-emerald-400 text-slate-950' : 'bg-white/10 text-slate-400'
                    }`}
                  >
                    {batterySaver ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="cut-btn-gold w-full min-h-[46px] px-4 py-2.5 font-tactical font-extrabold uppercase tracking-[0.18em] text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <GameIcon name="play" className="w-4 h-4" />
                  <span>Resume</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioFx.uiClick();
                    onExitToHub();
                  }}
                  className="cut-btn-dark w-full min-h-[46px] px-4 py-2.5 font-tactical font-bold uppercase tracking-[0.14em] text-sm text-[#EFECE6] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <GameIcon name="arrow_left" className="w-4 h-4 text-[#D9A441]" />
                  <span>Return to Sector Zero</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Victory / Defeat Summary Modal */}
        {summary && (
          <div className="absolute inset-0 z-30 bg-black/86 backdrop-blur-md flex items-center justify-center p-4">
            <div className="cut-panel w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="text-center space-y-2">
                <div
                  className={`text-xs font-tactical font-bold uppercase tracking-[0.18em] ${
                    summary.victory ? 'text-[#D9A441]' : 'text-rose-400'
                  }`}
                >
                  Stage {summary.stageCode} · {summary.stageName}
                </div>
                <h3 className="text-2xl font-bold text-[#F7F3EA] font-display tracking-wide">
                  {summary.victory ? 'Rift Closed' : 'Vessel Fallen'}
                </h3>

                {/* Stars Row */}
                <div className="flex items-center justify-center gap-2.5 pt-1">
                  {[1, 2, 3].map((idx) => (
                    <GameIcon
                      key={idx}
                      name={summary.earnedStars >= idx ? 'star' : 'star_outline'}
                      className={`w-7 h-7 ${
                        summary.earnedStars >= idx ? 'text-[#F3CA6E]' : 'text-slate-700'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Objective breakdown */}
              <div className="space-y-1.5 pt-2">
                <div className="sanctum-divider mb-2" />
                {stage.starObjectives.map((obj) => {
                  const earned = summary.earnedObjectiveIds.includes(obj.id);
                  return (
                    <div
                      key={obj.id}
                      className="cut-panel-subtle flex items-center justify-between text-xs px-3 py-2"
                    >
                      <span className={earned ? 'text-[#F4EDE2]' : 'text-[#6E6A63]'}>
                        {obj.label}
                      </span>
                      <GameIcon
                        name="check"
                        className={`w-4 h-4 ${earned ? 'text-[#F3CA6E]' : 'text-slate-700'}`}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Run Telemetry & Rewards */}
              <div className="grid grid-cols-4 gap-2 text-center py-2.5 border-y border-[#D9A441]/18">
                <div>
                  <div className="text-[10px] font-tactical font-bold uppercase tracking-[0.14em] text-[#A8A298]">
                    Time
                  </div>
                  <div className="text-sm font-mono font-bold tabular-nums text-[#F4EDE2]">
                    {formatClock(summary.elapsedSec)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-tactical font-bold uppercase tracking-[0.14em] text-[#A8A298]">
                    Slain
                  </div>
                  <div className="text-sm font-mono font-bold tabular-nums text-[#F4EDE2]">
                    {summary.kills}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-tactical font-bold uppercase tracking-[0.14em] text-[#A8A298]">
                    {summary.victory ? 'Core XP' : 'Rank XP'}
                  </div>
                  <div className="text-sm font-mono font-bold tabular-nums text-sky-300">
                    +{summary.rankXpGained}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-tactical font-bold uppercase tracking-[0.14em] text-[#A8A298]">
                    Credits
                  </div>
                  <div className="text-sm font-mono font-bold tabular-nums text-[#F3CA6E]">
                    +{summary.creditsAwarded}
                  </div>
                </div>
              </div>

              {summary.damageBreakdown && summary.damageBreakdown.length > 0 && (
                <div className="space-y-2 py-2 border-b border-white/10">
                  <div className="flex items-center justify-between text-[11px] font-tactical font-bold uppercase tracking-[0.14em] text-[#A8A298]">
                    <span className="text-[#D9A441]">Damage Breakdown</span>
                    <span>Top Sources</span>
                  </div>
                  <div className="space-y-1.5">
                    {summary.damageBreakdown.map((entry, idx) => (
                      <div key={entry.id} className="space-y-0.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#EFECE6] font-medium truncate pr-2">
                            {entry.label}
                          </span>
                          <span className="font-mono tabular-nums text-[#C7C2B8] shrink-0">
                            {entry.pct}% · {entry.damage.toLocaleString()}
                          </span>
                        </div>
                        <div className="gauge-track h-1.5 overflow-hidden border-0">
                          <div
                            className={`h-full ${
                              idx === 0
                                ? 'bg-[#F3CA6E]'
                                : idx === 1
                                ? 'bg-sky-400'
                                : idx === 2
                                ? 'bg-emerald-400'
                                : 'bg-slate-400'
                            }`}
                            style={{ width: `${Math.max(4, entry.pct)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {summary.victory && (
                <div className="text-[11px] text-center text-sky-300/90 font-medium">
                  Rift Core Absorbed · +{summary.rankXpGained} Rank XP channeled into AURA
                  {summary.bonusCrateCredits && summary.bonusCrateCredits > 0
                    ? ` · +${summary.bonusCrateCredits} CR from Supply Crates`
                    : ''}
                </div>
              )}

              {summary.promotedToRank && (
                <div className="cut-panel-subtle p-3 border-[#F3CA6E]/60 text-center space-y-0.5">
                  <div className="text-xs font-display font-bold text-[#F3CA6E]">
                    HELION Clearance Promoted · Rank {summary.promotedToRank}
                  </div>
                  {(summary.autoAttackGained > 0 || summary.autoHpGained > 0) && (
                    <div className="text-[11px] text-[#EFECE6] font-mono tabular-nums">
                      Permanent Gain: +{summary.autoAttackGained} ATK · +{summary.autoHpGained} Max HP
                    </div>
                  )}
                </div>
              )}

              {summary.victory && summary.bondPointsGained && (
                <div className="cut-panel-subtle px-3 py-2 border-rose-400/35 flex items-center justify-between text-xs">
                  <span className="text-[#F4EDE2] flex items-center gap-1.5">
                    <GameIcon name="heart" className="w-3.5 h-3.5 text-rose-400" />
                    <span>
                      {summary.bondPartnerId === 'elena_voss' ? 'Elena Voss' : 'Isabella Brooks'} Bond
                    </span>
                  </span>
                  <span className="font-mono font-bold text-[#F3CA6E]">
                    +{summary.bondPointsGained} Bond XP{summary.bondLeveledUp ? ' · LEVEL UP!' : ''}
                  </span>
                </div>
              )}

              {summary.victory && (
                <div className="space-y-2">
                  {!summary.promotedToRank &&
                    (summary.autoAttackGained > 0 || summary.autoHpGained > 0) && (
                      <div className="text-xs text-emerald-300 font-medium text-center">
                        Milestone Growth: +{summary.autoAttackGained} ATK · +{summary.autoHpGained} Max HP
                      </div>
                    )}

                  {summary.droppedItem ? (
                    <div className="cut-panel-subtle p-3 border-[#D9A441]/45 space-y-0.5">
                      <div className="text-[11px] font-tactical font-bold uppercase tracking-[0.12em] text-[#F3CA6E]">
                        {summary.droppedDuplicate
                          ? `Duplicate Copy Stacked (+1 Copy · +${summary.bonusSalvageCredits ?? 15} CR)`
                          : `New Gear Drop · ${summary.droppedItem.rarity}`}
                      </div>
                      <div className="text-sm font-display font-bold text-[#F7F3EA]">
                        {summary.droppedItem.name}
                      </div>
                      <div className="text-xs text-[#C7C2B8] font-mono tabular-nums">
                        +{summary.droppedItem.attackBonus} ATK · +{summary.droppedItem.hpBonus} HP
                        {summary.droppedItem.speedBonusPct > 0
                          ? ` · +${summary.droppedItem.speedBonusPct}% SPD`
                          : ''}
                      </div>
                    </div>
                  ) : (
                    <div className="text-[11px] text-[#9E9990] text-center">
                      No gear dropped on this sweep · Retry or push deeper for set pieces &amp; merge copies
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleReplay}
                  className="cut-btn-dark min-h-[46px] px-3 py-2.5 font-tactical font-bold uppercase tracking-[0.14em] text-xs text-[#EFECE6] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <GameIcon name="replay" className="w-4 h-4 text-[#D9A441]" />
                  <span>Play Again</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioFx.uiClick();
                    onExitToHub(summary.postVictoryStoryId);
                  }}
                  className="cut-btn-gold min-h-[46px] px-3 py-2.5 font-tactical font-extrabold uppercase tracking-[0.16em] text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {summary.postVictoryStoryId ? (
                    <>
                      <GameIcon name="resonance" className="w-4 h-4" />
                      <span>AWAKE Scene</span>
                    </>
                  ) : (
                    <span>Sector Zero</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
