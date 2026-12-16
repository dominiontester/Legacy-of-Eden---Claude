import { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  Coins,
  FastForward,
  Heart,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Unlock,
  Wrench,
  X,
} from 'lucide-react';
import { allChapters, itemsCatalog, storiesCatalog, worldLore } from '../systems/contentLoader';
import { deriveRankAndEvolution, persistSaveData } from '../systems/saveSystem';
import type { PlayerSaveData } from '../types/game';

interface DevCheatPanelProps {
  save: PlayerSaveData;
  onSaveChange: (next: PlayerSaveData) => void;
  onPlayStory: (storyId: string) => void;
  onTestStage1Tutorial: () => void;
  onTestAwakeFinisher: () => void;
  onResetSave: () => void;
  devGodMode: boolean;
  onToggleGodMode: () => void;
}

export function DevCheatPanel({
  save,
  onSaveChange,
  onPlayStory,
  onTestStage1Tutorial,
  onTestAwakeFinisher,
  onResetSave,
  devGodMode,
  onToggleGodMode,
}: DevCheatPanelProps) {
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  };

  const commit = (next: PlayerSaveData, msg: string) => {
    persistSaveData(next);
    onSaveChange(next);
    flash(msg);
  };

  const handleUnlockAllContent = () => {
    const ch1 = allChapters[0];
    const nextStages: PlayerSaveData['stages'] = { ...save.stages };
    for (const st of ch1.stages) {
      nextStages[st.id] = {
        cleared: true,
        stars: 3,
        earnedObjectiveIds: st.starObjectives.map((o) => o.id),
        bestTimeSec: nextStages[st.id]?.bestTimeSec ?? Math.max(45, st.durationSec - 15),
        clearsCount: Math.max(1, nextStages[st.id]?.clearsCount ?? 0),
      };
    }

    const allStoryIds = storiesCatalog.map((s) => s.id);
    const nextRankXp = Math.max(save.rankXp, 900);
    const derived = deriveRankAndEvolution(nextRankXp);

    const next: PlayerSaveData = {
      ...save,
      playerName: save.playerName || 'Kael',
      prologueCompleted: true,
      seenStoryIds: Array.from(new Set([...save.seenStoryIds, ...allStoryIds])),
      stages: nextStages,
      squadAwakened: true,
      squadBonds: {
        isabella_brooks: {
          ...(save.squadBonds.isabella_brooks ?? { bondLevel: 1, bondPoints: 0 }),
          unlocked: true,
        },
        elena_voss: {
          ...(save.squadBonds.elena_voss ?? { bondLevel: 1, bondPoints: 0 }),
          unlocked: true,
        },
      },
      rankXp: nextRankXp,
      rank: derived.rank,
      evolution: derived.evolution,
      seenCharacterIds: worldLore.characters.map((c) => c.id),
      seenCodexIds: worldLore.codexEntries
        .filter((e) => e.unlockedByDefault)
        .map((e) => e.id),
      enemyKills: {
        crawler: Math.max(18, save.enemyKills?.crawler ?? 0),
        stalker: Math.max(12, save.enemyKills?.stalker ?? 0),
        void_wisp: Math.max(9, save.enemyKills?.void_wisp ?? 0),
        brute: Math.max(5, save.enemyKills?.brute ?? 0),
        elena_boss: Math.max(1, save.enemyKills?.elena_boss ?? 0),
      },
    };
    commit(next, 'All Ch 1 Stages, Squad, Bestiary & Codex unlocked');
  };

  const handleAddCredits = () => {
    commit({ ...save, credits: save.credits + 1000 }, '+1,000 CR added');
  };

  const handleAddRankXp = () => {
    const nextXp = save.rankXp + 250;
    const derived = deriveRankAndEvolution(nextXp);
    const prevOrder = worldLore.ranks.map((r) => r.rank);
    const prevIdx = prevOrder.indexOf(save.rank);
    const nextIdx = prevOrder.indexOf(derived.rank);
    let bonusAtk = 0;
    let bonusHp = 0;
    for (let i = prevIdx + 1; i <= nextIdx; i++) {
      bonusAtk += worldLore.ranks[i].promotionBonusAtk;
      bonusHp += worldLore.ranks[i].promotionBonusHp;
    }

    commit(
      {
        ...save,
        rankXp: nextXp,
        rank: derived.rank,
        evolution: derived.evolution,
        autoStats: {
          ...save.autoStats,
          attack: save.autoStats.attack + bonusAtk,
          maxHp: save.autoStats.maxHp + bonusHp,
        },
      },
      `+250 Rank XP (Rank ${derived.rank})`
    );
  };

  const handleGrantRareGear = () => {
    const allIds = itemsCatalog.map((i) => i.id);
    const nextProgress = { ...save.gearProgress };
    for (const item of itemsCatalog) {
      nextProgress[item.id] = {
        rarity: 'Rare',
        copies: Math.max(4, nextProgress[item.id]?.copies ?? 4),
      };
    }
    commit(
      {
        ...save,
        inventoryItemIds: Array.from(new Set([...save.inventoryItemIds, ...allIds])),
        gearProgress: nextProgress,
        seenGearIds: Array.from(new Set([...save.seenGearIds, ...allIds])),
      },
      'All Gear granted at Rare tier (x4 copies)'
    );
  };

  const handleBoostPower = () => {
    commit(
      {
        ...save,
        autoStats: {
          attack: save.autoStats.attack + 25,
          maxHp: save.autoStats.maxHp + 120,
          speedPct: Math.min(35, save.autoStats.speedPct + 10),
        },
      },
      '+25 ATK / +120 HP / +10% SPD added'
    );
  };

  const handleBoostBonds = () => {
    commit(
      {
        ...save,
        squadBonds: {
          isabella_brooks: {
            ...(save.squadBonds.isabella_brooks ?? { bondLevel: 1, bondPoints: 0 }),
            unlocked: true,
            bondLevel: Math.min(100, (save.squadBonds.isabella_brooks?.bondLevel ?? 1) + 10),
          },
          elena_voss: {
            ...(save.squadBonds.elena_voss ?? { bondLevel: 1, bondPoints: 0 }),
            unlocked: true,
            bondLevel: Math.min(100, (save.squadBonds.elena_voss?.bondLevel ?? 1) + 10),
          },
        },
      },
      '+10 Bond Level for Isabella & Elena'
    );
  };

  return (
    <div className="fixed bottom-16 left-3 lg:bottom-4 lg:left-4 z-[70]">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          title="Open Dev / QA Panel (removable before store release)"
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl font-mono text-xs font-bold shadow-lg border cursor-pointer transition-transform active:scale-95 ${
            devGodMode
              ? 'bg-emerald-500/95 hover:bg-emerald-400 text-slate-950 border-emerald-200/80'
              : 'bg-amber-500/90 hover:bg-amber-400 text-slate-950 border-amber-300/60'
          }`}
        >
          <Wrench className="w-3.5 h-3.5" />
          <span>{devGodMode ? 'DEV · GOD' : 'DEV'}</span>
        </button>
      ) : (
        <div className="w-[300px] sm:w-[320px] max-h-[78dvh] overflow-y-auto rounded-2xl bg-[#0D1018]/96 backdrop-blur-xl border border-amber-500/45 shadow-2xl p-3.5 text-slate-100 space-y-3">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
            <div className="flex items-center gap-1.5">
              <Wrench className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-mono font-bold tracking-wide text-amber-300">
                DEV QA PANEL (DELETE /src/dev)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close dev panel"
              className="p-1 rounded-lg bg-white/8 hover:bg-white/15 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {toast && (
            <div className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-medium text-emerald-200">
              {toast}
            </div>
          )}

          {/* Direct Comic / Story Viewer */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-300 uppercase tracking-wider">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Watch Any Story Instantly</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {storiesCatalog.map((story) => (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onPlayStory(story.id);
                  }}
                  className="w-full px-2.5 py-2 rounded-lg bg-white/6 hover:bg-sky-500/20 border border-white/10 hover:border-sky-400/40 text-left text-xs font-medium text-slate-100 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                >
                  <span className="truncate">{story.title}</span>
                  <ChevronDown className="w-3.5 h-3.5 -rotate-90 text-sky-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>

          {/* 1-Click Unlocks & Boosts */}
          <div className="space-y-1.5 pt-1 border-t border-white/10">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300 uppercase tracking-wider">
              <FastForward className="w-3.5 h-3.5" />
              <span>Progression & Testing</span>
            </div>

            <button
              type="button"
              onClick={() => {
                onToggleGodMode();
                flash(devGodMode ? 'God Mode OFF (Normal Damage)' : 'God Mode ON (Invincible — 0 HP Damage)');
              }}
              className={`w-full px-3 py-2 rounded-lg border text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                devGodMode
                  ? 'bg-emerald-500/25 hover:bg-emerald-500/35 border-emerald-400/70 text-emerald-200'
                  : 'bg-white/6 hover:bg-white/12 border-white/15 text-slate-200'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <ShieldCheck className={`w-3.5 h-3.5 ${devGodMode ? 'text-emerald-300' : 'text-slate-400'}`} />
                <span>God Mode (Ölümsüzlük)</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded font-mono text-[10px] ${
                  devGodMode ? 'bg-emerald-400 text-slate-950' : 'bg-white/10 text-slate-400'
                }`}
              >
                {devGodMode ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleUnlockAllContent}
              className="w-full px-3 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/45 text-xs font-semibold text-amber-200 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Unlock All Ch 1 Stages, Squad &amp; Codex</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onTestStage1Tutorial();
              }}
              className="w-full px-3 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-xs font-semibold text-rose-200 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5 text-amber-300" />
              <span>Test 1-1 Tutorial (Dash + Isabella Assist)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onTestAwakeFinisher();
              }}
              className="w-full px-3 py-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-xs font-semibold text-sky-200 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Test 1-10 Interactive AWAKE Finisher</span>
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handleAddCredits}
                className="px-2.5 py-2 rounded-lg bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-medium text-amber-300 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Coins className="w-3.5 h-3.5" />
                <span>+1,000 CR</span>
              </button>

              <button
                type="button"
                onClick={handleAddRankXp}
                className="px-2.5 py-2 rounded-lg bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-medium text-sky-300 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>+250 Rank XP</span>
              </button>

              <button
                type="button"
                onClick={handleGrantRareGear}
                className="px-2.5 py-2 rounded-lg bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-medium text-emerald-300 flex items-center justify-center gap-1 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>All Rare Gear</span>
              </button>

              <button
                type="button"
                onClick={handleBoostPower}
                className="px-2.5 py-2 rounded-lg bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-medium text-rose-300 flex items-center justify-center gap-1 cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>+25 ATK / +120 HP</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handleBoostBonds}
                className="px-2.5 py-2 rounded-lg bg-white/6 hover:bg-white/12 border border-white/10 text-xs font-medium text-pink-300 flex items-center justify-center gap-1 cursor-pointer"
              >
                <Heart className="w-3.5 h-3.5" />
                <span>+10 Bond Lv</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onResetSave();
                }}
                className="px-2.5 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-xs font-medium text-rose-200 flex items-center justify-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Save</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
