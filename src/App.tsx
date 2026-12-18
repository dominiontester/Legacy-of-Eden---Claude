import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ComicStoryPlayer } from './components/ComicStoryPlayer';
import { HubShell } from './components/HubShell';
import { BattleArena } from './components/BattleArena';
import { chapter1Data, getStoryById, prologueStory } from './systems/contentLoader';
import {
  applyRunOutcome,
  computeHeroStats,
  computeSquadMemberStats,
  getAssistActiveDurationMs,
  getAssistCooldownMs,
  getRunRerollAllowance,
  loadSaveData,
  persistSaveData,
  resetSaveData,
} from './systems/saveSystem';
import { IntroBattle } from './components/IntroBattle';
import { audioFx } from './systems/audioFx';
import { ENABLE_DEV_CHEAT_PANEL } from './dev/devConfig';
import { DevCheatPanel } from './dev/DevCheatPanel';
import type {
  DamageBreakdownEntry,
  PlayerSaveData,
  RunSummary,
  StageDefinition,
  StorySequence,
} from './types/game';

type ScreenMode = 'intro' | 'story' | 'hub' | 'battle';

/** The playable cold open replaces the prologue's first "future vision" panel on a new game. */
const prologueAfterIntro: StorySequence = { ...prologueStory, panels: prologueStory.panels.slice(1) };

export default function App() {
  const [save, setSave] = useState<PlayerSaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<ScreenMode>(() =>
    loadSaveData().prologueCompleted ? 'hub' : 'intro'
  );
  const [activeStory, setActiveStory] = useState<StorySequence>(prologueStory);
  const [storyReplayMode, setStoryReplayMode] = useState(false);
  const [pendingStageAfterStory, setPendingStageAfterStory] = useState<StageDefinition | null>(
    null
  );
  const [activeStage, setActiveStage] = useState<StageDefinition | null>(null);
  const [devQuickAwakeRun, setDevQuickAwakeRun] = useState(false);
  const [devForceStage1Tutorial, setDevForceStage1Tutorial] = useState(false);
  const [devGodMode, setDevGodMode] = useState(false);
  const [hubReturnTab, setHubReturnTab] = useState<'rifts' | 'loadout' | 'base' | 'aura'>('rifts');
  const [hubReturnAuraSubTab, setHubReturnAuraSubTab] = useState<
    'clearance' | 'evolutions' | 'characters' | 'hostiles' | 'files' | 'stories'
  >('characters');

  useEffect(() => {
    audioFx.setEnabled(save.soundEnabled);
    audioFx.setMusicVolume(save.musicVolume);
    audioFx.setSfxVolume(save.sfxVolume);
    audioFx.setMusicMuted(save.musicMuted);
    audioFx.setSfxMuted(save.sfxMuted);
  }, [save.soundEnabled, save.musicVolume, save.sfxVolume, save.musicMuted, save.sfxMuted]);

  useEffect(() => {
    if (screen === 'hub') {
      audioFx.startHubMusic();
      return () => {
        audioFx.stopHubMusic();
      };
    }
    audioFx.stopHubMusic();
    return undefined;
  }, [screen]);

  const handleUpdateSettings = useCallback(
    (
      patch: Partial<
        Pick<
          PlayerSaveData,
          'soundEnabled' | 'musicVolume' | 'sfxVolume' | 'musicMuted' | 'sfxMuted' | 'batterySaver'
        >
      >
    ) => {
      setSave((prev) => {
        const next = { ...prev, ...patch };
        persistSaveData(next);
        return next;
      });
    },
    []
  );

  const heroStats = useMemo(() => computeHeroStats(save), [save]);

  const handleStoryComplete = (playerName: string) => {
    const isInitialPrologue = activeStory.id === 'prologue' && !storyReplayMode;
    const nextSeen = Array.from(new Set([...save.seenStoryIds, activeStory.id]));
    const isaUnlocked =
      Boolean(save.squadBonds.isabella_brooks?.unlocked) ||
      nextSeen.includes('briefing_1_1') ||
      Boolean(save.stages['1-1']?.cleared);

    const next: PlayerSaveData = {
      ...save,
      playerName: isInitialPrologue ? playerName : save.playerName || playerName,
      prologueCompleted: save.prologueCompleted || activeStory.id === 'prologue',
      seenStoryIds: nextSeen,
      squadBonds: {
        ...save.squadBonds,
        isabella_brooks: {
          ...(save.squadBonds.isabella_brooks ?? { bondLevel: 1, bondPoints: 0 }),
          unlocked: isaUnlocked,
        },
      },
    };
    persistSaveData(next);
    setSave(next);

    // High-retention mobile opening hook: flow straight from first enlistment into Stage 1-1 action
    if (isInitialPrologue && !next.stages['1-1']?.cleared) {
      const stage1_1 = chapter1Data.stages[0];
      if (stage1_1?.playable) {
        const briefing = stage1_1.briefingStoryId ? getStoryById(stage1_1.briefingStoryId) : undefined;
        if (briefing && !nextSeen.includes(briefing.id)) {
          setActiveStory(briefing);
          setStoryReplayMode(true);
          setPendingStageAfterStory(stage1_1);
          setScreen('story');
          return;
        }
        setPendingStageAfterStory(null);
        setStoryReplayMode(false);
        setActiveStage(stage1_1);
        setScreen('battle');
        return;
      }
    }

    if (pendingStageAfterStory) {
      const stageToLaunch = pendingStageAfterStory;
      setPendingStageAfterStory(null);
      setStoryReplayMode(false);
      setActiveStage(stageToLaunch);
      setScreen('battle');
    } else {
      setStoryReplayMode(false);
      setScreen('hub');
    }
  };

  /** The following stage of the chapter, if it exists and is playable. */
  const getNextStage = (stage: StageDefinition): StageDefinition | undefined => {
    const next = chapter1Data.stages.find((s) => s.stageNumber === stage.stageNumber + 1);
    return next?.playable ? next : undefined;
  };

  const handleStartStage = (stage: StageDefinition) => {
    if (!stage.playable) return;
    setDevQuickAwakeRun(false);
    setDevForceStage1Tutorial(false);
    if (stage.briefingStoryId && !save.seenStoryIds.includes(stage.briefingStoryId)) {
      const briefing = getStoryById(stage.briefingStoryId);
      if (briefing) {
        setActiveStory(briefing);
        setStoryReplayMode(true);
        setPendingStageAfterStory(stage);
        setScreen('story');
        return;
      }
    }
    setActiveStage(stage);
    setScreen('battle');
  };

  const handleDevTestStage1Tutorial = () => {
    const stage1_1 = chapter1Data.stages.find((s) => s.id === '1-1');
    if (!stage1_1) return;
    setPendingStageAfterStory(null);
    setStoryReplayMode(false);
    setDevQuickAwakeRun(false);
    setDevForceStage1Tutorial(true);
    setActiveStage(stage1_1);
    setScreen('battle');
  };

  const handleDevTestAwakeFinisher = () => {
    const stage1_10 = chapter1Data.stages.find((s) => s.id === '1-10');
    if (!stage1_10) return;
    setPendingStageAfterStory(null);
    setStoryReplayMode(false);
    setDevForceStage1Tutorial(false);
    setDevQuickAwakeRun(true);
    setActiveStage(stage1_10);
    setScreen('battle');
  };

  const handleReplayStoryFromArchive = (
    storyId: string,
    returnToStories = false
  ) => {
    const story = getStoryById(storyId);
    if (!story) return;
    if (returnToStories) {
      setHubReturnTab('aura');
      setHubReturnAuraSubTab('stories');
    }
    setActiveStory(story);
    setStoryReplayMode(true);
    setPendingStageAfterStory(null);
    setScreen('story');
  };

  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const handleCompleteRun = useCallback(
    (outcome: {
      victory: boolean;
      elapsedSec: number;
      kills: number;
      levelReached: number;
      riftClosurePct: number;
      killsByType?: Record<string, number>;
      bonusCredits?: number;
      damageBreakdown?: DamageBreakdownEntry[];
    }): RunSummary => {
      if (!activeStage) {
        throw new Error('No active stage');
      }
      const { updatedSave, summary } = applyRunOutcome(saveRef.current, activeStage, outcome);
      saveRef.current = updatedSave;
      setSave(updatedSave);
      return summary;
    },
    [activeStage]
  );

  const handleExitToHub = (postVictoryStoryId?: string) => {
    setActiveStage(null);
    setDevQuickAwakeRun(false);
    setDevForceStage1Tutorial(false);
    if (postVictoryStoryId) {
      const story = getStoryById(postVictoryStoryId);
      if (story) {
        setActiveStory(story);
        setStoryReplayMode(true);
        setPendingStageAfterStory(null);
        setScreen('story');
        return;
      }
    }
    setScreen('hub');
  };

  const handleResetProgress = () => {
    const fresh = resetSaveData();
    setSave(fresh);
    setActiveStage(null);
    setDevQuickAwakeRun(false);
    setDevForceStage1Tutorial(false);
    setPendingStageAfterStory(null);
    setActiveStory(prologueStory);
    setStoryReplayMode(false);
    setScreen('intro');
  };

  return (
    <div className="min-h-dvh bg-[#0B0D12]">
      {screen === 'intro' && (
        <IntroBattle
          onDone={() => {
            setActiveStory(prologueAfterIntro);
            setStoryReplayMode(false);
            setScreen('story');
          }}
        />
      )}

      {screen === 'story' && (
        <ComicStoryPlayer
          key={`${activeStory.id}_${storyReplayMode ? 'replay' : 'intro'}`}
          story={activeStory}
          initialName={save.playerName}
          replayMode={storyReplayMode}
          onComplete={handleStoryComplete}
        />
      )}

      {screen === 'hub' && (
        <HubShell
          save={save}
          initialTab={hubReturnTab}
          initialAuraSubTab={hubReturnAuraSubTab}
          onSaveChange={setSave}
          onStartStage={(stage) => {
            setHubReturnTab('rifts');
            handleStartStage(stage);
          }}
          onPlayStory={(storyId) => handleReplayStoryFromArchive(storyId, true)}
          onResetProgress={() => {
            setHubReturnTab('rifts');
            setHubReturnAuraSubTab('characters');
            handleResetProgress();
          }}
        />
      )}

      {screen === 'battle' && activeStage && (
        <BattleArena
          key={activeStage.id}
          nextStageCode={getNextStage(activeStage)?.code}
          onNextStage={() => {
            const next = getNextStage(activeStage);
            if (next) handleStartStage(next);
          }}
          stage={activeStage}
          heroStats={heroStats}
          activeAssistId={save.activeAssistId ?? 'isabella_brooks'}
          assistCooldownMs={getAssistCooldownMs(
            save.squadBonds[save.activeAssistId ?? 'isabella_brooks']?.bondLevel ?? 1
          )}
          assistActiveDurationMs={getAssistActiveDurationMs(
            save.squadBonds[save.activeAssistId ?? 'isabella_brooks']?.bondLevel ?? 1
          )}
          assistDamageMult={
            computeSquadMemberStats(save, save.activeAssistId ?? 'isabella_brooks').assistDamageMult
          }
          isFirstStage1Run={
            activeStage.id === '1-1' && (devForceStage1Tutorial || !save.stages['1-1']?.cleared)
          }
          shouldTriggerAwakeFinisher={Boolean(
            activeStage.isChapterBoss && (devQuickAwakeRun || !save.stages[activeStage.id]?.cleared)
          )}
          devQuickAwakeBoss={devQuickAwakeRun}
          devGodMode={devGodMode}
          batterySaver={save.batterySaver}
          musicVolume={save.musicVolume}
          sfxVolume={save.sfxVolume}
          musicMuted={save.musicMuted}
          sfxMuted={save.sfxMuted}
          onUpdateSettings={handleUpdateSettings}
          maxRerolls={getRunRerollAllowance(save.rank)}
          playerName={save.playerName || 'Kael'}
          onCompleteRun={handleCompleteRun}
          onExitToHub={handleExitToHub}
        />
      )}
      {ENABLE_DEV_CHEAT_PANEL && (
        <DevCheatPanel
          save={save}
          onSaveChange={setSave}
          onPlayStory={handleReplayStoryFromArchive}
          onTestStage1Tutorial={handleDevTestStage1Tutorial}
          onTestAwakeFinisher={handleDevTestAwakeFinisher}
          onResetSave={handleResetProgress}
          devGodMode={devGodMode}
          onToggleGodMode={() => setDevGodMode((v) => !v)}
        />
      )}
    </div>
  );
}
