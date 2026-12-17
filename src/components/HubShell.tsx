import { useEffect, useState } from 'react';
import {
  Compass,
  Shield,
  Sword,
  Cpu,
  Star,
  Lock,
  Play,
  ArrowUpRight,
  RotateCcw,
  Volume2,
  VolumeX,
  BookOpen,
  X,
  ChevronRight,
  ChevronLeft,
  Clock,
  Eye,
  EyeOff,
  Layers,
  MapPin,
  Users,
  Target,
  Gift,
  MessageSquare,
  Sparkles,
  Check,
  ShoppingBag,
  FileText,
  Award,
  Crosshair,
  Package,
  Settings,
  Music,
  BatteryCharging,
  RankCrest,
} from './GameIcons';
import {
  allChapters,
  getImageAsset,
  getItemById,
  getSkillById,
  storiesCatalog,
  worldLore,
} from '../systems/contentLoader';
import {
  applyBaseUpgrade,
  BOND_MILESTONES,
  buyGiftItem,
  canMergeGear,
  claimDailyOperation,
  collectReconCache,
  computeHeroStats,
  computeSquadMemberStats,
  DAILY_OPS_CATALOG,
  ELEMENTAL_FUSION_RECIPES,
  equipItemForTarget,
  getAssistActiveDurationMs,
  getAssistCooldownMs,
  getBondPointsForNextLevel,
  getBondRankInfo,
  getEffectiveItemStats,
  getHighestUnlockedStage,
  getHubNotificationCounts,
  getItemHolder,
  getPendingReconCredits,
  getRankProgress,
  getTodayDateKey,
  getTotalChapterStars,
  getUnlockedCodexUpdates,
  getUnlockedMapMergeCap,
  getUpgradeCost,
  GIFT_SHOP_CATALOG,
  giveSquadGift,
  hasUnreadCodexEntry,
  isBestiaryEntryUnlocked,
  isCharacterProfileUnlocked,
  isStageUnlocked,
  markBestiarySeen,
  markCharactersSeen,
  markCodexEntrySeen,
  markGearSeen,
  MAX_BOND_LEVEL,
  mergeGearItem,
  persistSaveData,
  setActiveAssist,
  talkToSquadMember,
  unequipItemForTarget,
  WEAPON_EVOLUTION_RECIPES,
  type GearHolder,
} from '../systems/saveSystem';
import { audioFx } from '../systems/audioFx';
import { ResilientImage } from './ResilientImage';
import { PhoneScreen } from './PhoneScreen';
import { SkillIcon } from './SkillIcon';
import type {
  AssistSquadId,
  BaseUpgradesSave,
  CodexEntry,
  CodexUpdate,
  GearItem,
  GearSlot,
  ItemRarity,
  PlayerSaveData,
  StageDefinition,
} from '../types/game';

type HubTab = 'rifts' | 'loadout' | 'base' | 'aura';
type RiftsView = 'home' | 'stages' | 'maps' | 'quests';
type LoadoutUnitTab = 'hero' | 'squad';
type LoadoutSlotView = null | GearSlot | 'all';
type BaseView = 'menu' | 'train' | 'squad' | 'marketplace';
type AuraSubTab = 'clearance' | 'evolutions' | 'characters' | 'hostiles' | 'files' | 'stories';
type AuraView = 'menu' | AuraSubTab;

interface HubShellProps {
  save: PlayerSaveData;
  initialTab?: HubTab;
  initialAuraSubTab?: AuraSubTab;
  onSaveChange: (next: PlayerSaveData) => void;
  onStartStage: (stage: StageDefinition) => void;
  onPlayStory: (storyId: string) => void;
  onResetProgress: () => void;
}

const RARITY_TEXT_COLOR: Record<ItemRarity, string> = {
  Common: 'text-slate-300',
  Uncommon: 'text-emerald-400',
  Rare: 'text-sky-400',
  Epic: 'text-amber-400',
  Legendary: 'text-rose-400',
};

const RARITY_BORDER_ACCENT: Record<ItemRarity, string> = {
  Common: 'border-white/12',
  Uncommon: 'border-emerald-500/35',
  Rare: 'border-sky-400/40',
  Epic: 'border-amber-400/45',
  Legendary: 'border-rose-400/50',
};

const SLOT_META: Record<GearSlot, { label: string; plural: string; emptyHint: string }> = {
  weapon: { label: 'Weapon', plural: 'Weapons', emptyHint: 'Tap to equip a blade' },
  armor: { label: 'Armor', plural: 'Armor', emptyHint: 'Tap to equip combat rig' },
  relic: { label: 'Relic', plural: 'Relics', emptyHint: 'Tap to equip AURA relic' },
};

const SQUAD_QUOTES: Record<AssistSquadId, string[]> = {
  isabella_brooks: [
    'Good timing. Keep moving—I have your back.',
    'You handle that blade well. Want to spar between runs?',
    'You stayed calm when that swarm hit. Not many fighters do.',
    'Coffee is on me after this sector. Stay sharp.',
  ],
  elena_voss: [
    'Keep that Service Tag hidden. Do not let HELION learn what you really hold.',
    'Twin blades are all about speed and timing. I can train you anytime.',
    'In Eden, you only survive with people you trust. You earned mine.',
    'Stay close on the big fights. Nothing gets past me.',
  ],
};

function DossierArtwork({
  imageId,
  alt,
  className = '',
  objectTop = true,
}: {
  imageId: string;
  alt: string;
  className?: string;
  objectTop?: boolean;
}) {
  if (imageId === 'svg_aura_core') {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative flex flex-col items-center justify-center bg-gradient-to-br from-[#16130D] via-[#0B0D14] to-[#08090D] overflow-hidden ${className}`}
      >
        <svg viewBox="0 0 120 120" className="w-16 h-16 sm:w-20 sm:h-20">
          <polygon
            points="60,10 104,35 104,85 60,110 16,85 16,35"
            fill="none"
            stroke="#D9A441"
            strokeWidth="1.8"
            opacity="0.88"
          />
          <polygon
            points="60,26 88,43 88,77 60,94 32,77 32,43"
            fill="#141824"
            stroke="#67E8F9"
            strokeWidth="1.5"
          />
          <polygon points="60,44 72,60 60,76 48,60" fill="#F3CA6E" />
        </svg>
        <span className="mt-1.5 text-[11px] font-tactical font-bold uppercase tracking-[0.2em] text-[#F3CA6E]">
          AURA CORE
        </span>
      </div>
    );
  }

  if (imageId === 'svg_eden_classified') {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative flex flex-col items-center justify-center bg-gradient-to-b from-[#1D0A10] via-[#0C0A10] to-[#08090D] overflow-hidden ${className}`}
      >
        <svg viewBox="0 0 120 120" className="w-16 h-16 sm:w-20 sm:h-20">
          <polygon
            points="60,12 98,34 98,86 60,108 22,86 22,34"
            fill="none"
            stroke="#E11D48"
            strokeWidth="1.5"
            strokeDasharray="6 4"
            opacity="0.7"
          />
          <path
            d="M60 18 C72 38, 72 82, 60 102 C48 82, 48 38, 60 18 Z"
            fill="#2B0A14"
            stroke="#FB7185"
            strokeWidth="2"
          />
          <line x1="60" y1="28" x2="60" y2="92" stroke="#F3CA6E" strokeWidth="1.6" opacity="0.92" />
        </svg>
        <span className="mt-2 text-[11px] font-tactical font-bold tracking-[0.2em] text-rose-300 uppercase">
          EDEN · UNCHARTED
        </span>
        <span className="mt-0.5 text-[10px] text-[#A8A298]">
          Cross the Rift to reveal visual
        </span>
      </div>
    );
  }

  return (
    <ResilientImage
      src={getImageAsset(imageId)}
      alt={alt}
      className={`${className} ${objectTop ? 'object-cover object-top' : 'object-cover'}`}
      fallbackLabel={alt}
    />
  );
}

function NotifBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      className="min-w-[18px] h-[18px] px-1 bg-rose-600 border border-rose-300/60 text-white text-[10px] font-bold font-mono inline-flex items-center justify-center leading-none shadow"
      style={{
        clipPath: 'polygon(3px 0, 100% 0, calc(100% - 3px) 100%, 0 100%)',
      }}
    >
      {count > 9 ? '9+' : count}
    </span>
  );
}

function DrillDownHeader({
  backLabel,
  title,
  subtitle,
  onBack,
  rightSlot,
}: {
  backLabel: string;
  title: string;
  subtitle?: string;
  onBack: () => void;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="cut-panel px-3.5 py-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => {
            audioFx.uiClick();
            onBack();
          }}
          className="cut-btn-dark min-h-[42px] px-3 font-tactical font-bold uppercase tracking-[0.12em] text-xs text-[#EFECE6] flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <ChevronLeft className="w-4 h-4 text-[#D9A441]" />
          <span>{backLabel}</span>
        </button>
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-bold text-[#F7F3EA] font-display truncate tracking-wide">
            {title}
          </h2>
          {subtitle && (
            <div className="text-[11px] font-tactical font-semibold uppercase tracking-[0.12em] text-[#A8A298] truncate">
              {subtitle}
            </div>
          )}
        </div>
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
}

function SlotGlyph({ slot, className = 'w-5 h-5' }: { slot: GearSlot; className?: string }) {
  if (slot === 'weapon') return <Sword className={className} />;
  if (slot === 'armor') return <Shield className={className} />;
  return <Sparkles className={className} />;
}

export function HubShell({
  save,
  initialTab = 'rifts',
  initialAuraSubTab,
  onSaveChange,
  onStartStage,
  onPlayStory,
  onResetProgress,
}: HubShellProps) {
  const [activeTab, setActiveTab] = useState<HubTab>(initialTab);
  const [riftsView, setRiftsView] = useState<RiftsView>('home');
  const [loadoutUnit, setLoadoutUnit] = useState<LoadoutUnitTab>('hero');
  const [selectedSquadLoadoutId, setSelectedSquadLoadoutId] =
    useState<AssistSquadId>('isabella_brooks');
  const [loadoutSlotView, setLoadoutSlotView] = useState<LoadoutSlotView>(null);
  const [baseView, setBaseView] = useState<BaseView>('menu');
  const [auraView, setAuraView] = useState<AuraView>(() =>
    initialTab === 'aura' && initialAuraSubTab ? initialAuraSubTab : 'menu'
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [selectedDossier, setSelectedDossier] = useState<{
    name: string;
    role: string;
    imageId: string;
    details: string;
    updates?: CodexUpdate[];
    containArt?: boolean;
  } | null>(null);
  const [dossierUiHidden, setDossierUiHidden] = useState(false);
  const [pendingRecon, setPendingRecon] = useState(() => getPendingReconCredits(save));
  const [squadFeedback, setSquadFeedback] = useState<string | null>(null);
  const [talkCutIn, setTalkCutIn] = useState<{
    charId: AssistSquadId;
    name: string;
    imageId: string;
    quote: string;
    mood: string;
    badgeText: string;
    bondLevel: number;
  } | null>(null);
  const [giftTargetId, setGiftTargetId] = useState<AssistSquadId>(
    save.activeAssistId ?? 'isabella_brooks'
  );

  useEffect(() => {
    setPendingRecon(getPendingReconCredits(save));
    const timer = window.setInterval(() => {
      setPendingRecon(getPendingReconCredits(save));
    }, 15000);
    return () => window.clearInterval(timer);
  }, [save]);

  const chapter = allChapters[0];
  const stats = computeHeroStats(save);
  const totalChapterStars = getTotalChapterStars(save, chapter.number);
  const currentRankInfo =
    worldLore.ranks.find((r) => r.rank === save.rank) ?? worldLore.ranks[0];
  const rankProgress = getRankProgress(save.rankXp, save.rank);
  const activeStage = getHighestUnlockedStage(save);
  const worldMergeCap = getUnlockedMapMergeCap(save);
  const notifs = getHubNotificationCounts(save);

  const unlockedRanks = worldLore.ranks.filter((r) => save.rankXp >= r.xpRequired);
  const nextRank = worldLore.ranks.find((r) => save.rankXp < r.xpRequired);
  const classifiedRankCount = Math.max(
    0,
    worldLore.ranks.length - unlockedRanks.length - (nextRank ? 1 : 0)
  );

  const todayKey = getTodayDateKey();
  const dailyOps =
    save.dailyOps.dateKey === todayKey
      ? save.dailyOps
      : { dateKey: todayKey, kills: 0, clears: 0, actions: 0, claimedIds: [] };

  const claimableDailyIds = DAILY_OPS_CATALOG.filter(
    (op) => dailyOps[op.metric] >= op.target && !dailyOps.claimedIds.includes(op.id)
  ).map((op) => op.id);

  const claimableMilestones = chapter.starMilestones.filter((ms) => {
    const id = `ch1_${ms.starsRequired}`;
    return totalChapterStars >= ms.starsRequired && !save.claimedMilestones.includes(id);
  });

  const totalClaimableRiftsRewards = claimableDailyIds.length + claimableMilestones.length;
  const completedDailyCount = DAILY_OPS_CATALOG.filter(
    (op) => dailyOps[op.metric] >= op.target || dailyOps.claimedIds.includes(op.id)
  ).length;

  const ownedItems = save.inventoryItemIds
    .map((id) => getItemById(id))
    .filter((item): item is GearItem => Boolean(item));

  const mergeableItemCount = ownedItems.filter((item) => canMergeGear(save, item.id).canMerge).length;

  const facilityDefinitions = [
    {
      key: 'combatTraining' as const,
      title: 'Combat Training Rig',
      effect: '+2 Base Attack per level',
      current: `+${save.baseUpgrades.combatTraining * 2} ATK`,
    },
    {
      key: 'vitalityChamber' as const,
      title: 'Field Medbay',
      effect: '+12 Max HP per level',
      current: `+${save.baseUpgrades.vitalityChamber * 12} HP`,
    },
    {
      key: 'kineticRelay' as const,
      title: 'Agility Track',
      effect: '+3% Move Speed per level',
      current: `+${save.baseUpgrades.kineticRelay * 3}% SPD`,
    },
  ];

  const totalFacilityLevels =
    save.baseUpgrades.combatTraining +
    save.baseUpgrades.vitalityChamber +
    save.baseUpgrades.kineticRelay;
  const facilityCosts = facilityDefinitions.map((f) =>
    getUpgradeCost(f.key, save.baseUpgrades[f.key])
  );
  const affordableFacilitiesCount = facilityCosts.filter((cost) => save.credits >= cost).length;
  const cheapestFacilityCost = Math.min(...facilityCosts);

  const isCodexUnlocked = (entry: CodexEntry): boolean => {
    if (entry.unlockedByDefault) return true;
    if (entry.unlockStageId && save.stages[entry.unlockStageId]?.cleared) return true;
    return false;
  };

  const unlockedSquadIds = (['isabella_brooks', 'elena_voss'] as AssistSquadId[]).filter((id) =>
    Boolean(save.squadBonds[id]?.unlocked)
  );
  const effectiveSquadLoadoutId: AssistSquadId = unlockedSquadIds.includes(selectedSquadLoadoutId)
    ? selectedSquadLoadoutId
    : unlockedSquadIds[0] ?? 'isabella_brooks';

  const ownedGiftEntries = GIFT_SHOP_CATALOG.filter((g) => (save.giftInventory[g.id] ?? 0) > 0);
  const totalOwnedGifts = ownedGiftEntries.reduce(
    (sum, g) => sum + (save.giftInventory[g.id] ?? 0),
    0
  );

  const scannedHostilesCount = worldLore.hostiles.filter((h) =>
    isBestiaryEntryUnlocked(save, h.id)
  ).length;
  const unlockedCharactersCount = worldLore.characters.filter((c) =>
    isCharacterProfileUnlocked(save, c)
  ).length;
  const unlockedFilesCount = worldLore.codexEntries.filter((e) => isCodexUnlocked(e)).length;
  const unlockedStoriesCount = storiesCatalog.filter(
    (st) => st.id === 'prologue' || save.seenStoryIds.includes(st.id)
  ).length;

  const fullName = `${save.playerName || 'Kael'} Walker`;
  const heroShortName = save.playerName || 'Hero';

  const getHolderLabel = (holder: GearHolder | null): string => {
    if (holder === 'hero') return heroShortName;
    if (holder === 'isabella_brooks') return 'Isabella';
    if (holder === 'elena_voss') return 'Elena';
    return 'Spare';
  };

  const handleSelectTab = (tab: HubTab) => {
    audioFx.uiClick();
    setConfirmReset(false);

    // Re-tapping an already active tab cleanly returns to its calm overview
    if (activeTab === tab) {
      if (tab === 'rifts') setRiftsView('home');
      if (tab === 'loadout') setLoadoutSlotView(null);
      if (tab === 'base') setBaseView('menu');
      if (tab === 'aura') setAuraView('menu');
      return;
    }

    setActiveTab(tab);
    if (tab === 'rifts') setRiftsView('home');
    if (tab === 'loadout') {
      setLoadoutSlotView(null);
      const marked = markGearSeen(save);
      if (marked !== save) onSaveChange(marked);
    }
    if (tab === 'base') setBaseView('menu');
    if (tab === 'aura') setAuraView('menu');
  };

  const handleOpenAuraSection = (sub: AuraSubTab) => {
    audioFx.uiClick();
    setAuraView(sub);
    if (sub === 'characters') {
      const marked = markCharactersSeen(save);
      if (marked !== save) onSaveChange(marked);
    } else if (sub === 'hostiles') {
      const marked = markBestiarySeen(save);
      if (marked !== save) onSaveChange(marked);
    }
  };

  const handleUpgradeBase = (key: keyof BaseUpgradesSave) => {
    const cost = getUpgradeCost(key, save.baseUpgrades[key]);
    if (save.credits < cost) return;
    audioFx.levelUp();
    onSaveChange(applyBaseUpgrade(save, key));
  };

  const handleCollectRecon = () => {
    if (pendingRecon <= 0) return;
    audioFx.victory();
    const updated = collectReconCache(save);
    onSaveChange(updated);
    setPendingRecon(0);
  };

  const handleEquipForTarget = (target: GearHolder, item: GearItem) => {
    audioFx.uiClick();
    onSaveChange(equipItemForTarget(save, target, item));
  };

  const handleUnequipForTarget = (target: GearHolder, slot: GearSlot) => {
    audioFx.uiClick();
    onSaveChange(unequipItemForTarget(save, target, slot));
  };

  const handleMergeGear = (itemId: string) => {
    const check = canMergeGear(save, itemId);
    if (!check.canMerge) return;
    audioFx.levelUp();
    onSaveChange(mergeGearItem(save, itemId));
  };

  const handleSelectActiveAssist = (charId: AssistSquadId) => {
    if (!save.squadBonds[charId]?.unlocked) return;
    audioFx.uiClick();
    onSaveChange(setActiveAssist(save, charId));
    setGiftTargetId(charId);
    setSquadFeedback(
      `${charId === 'elena_voss' ? 'Elena Voss' : 'Isabella Brooks'} assigned as Active Squad Assist.`
    );
  };

  const handleTalkSquad = (charId: AssistSquadId) => {
    const res = talkToSquadMember(save, charId);
    if (res.gainedPoints <= 0) return;
    audioFx.victory();
    onSaveChange(res.updatedSave);
    const quotes = SQUAD_QUOTES[charId];
    const lvl = res.updatedSave.squadBonds[charId]?.bondLevel ?? 1;
    const line = quotes[(lvl - 1) % quotes.length];
    const profile = worldLore.characters.find((c) => c.id === charId);
    setTalkCutIn({
      charId,
      name: profile?.name ?? (charId === 'elena_voss' ? 'Elena Voss' : 'Isabella Brooks'),
      imageId: profile?.casualImageId ?? profile?.imageId ?? 'char_isabella_casual',
      quote: line,
      mood: charId === 'elena_voss' ? 'Quiet Resolve' : 'Warm Smile',
      badgeText: `+${res.gainedPoints} Bond XP${res.leveledUp ? ` · Bond Lv.${lvl}!` : ''}`,
      bondLevel: lvl,
    });
  };

  const handleBuyGift = (giftId: string) => {
    const gift = GIFT_SHOP_CATALOG.find((g) => g.id === giftId);
    if (!gift || save.credits < gift.costCr) return;
    audioFx.uiClick();
    onSaveChange(buyGiftItem(save, giftId));
    setSquadFeedback(`Purchased ${gift.name}. Gift it below or in Squad Quarters.`);
  };

  const handleGiveGift = (charId: AssistSquadId, giftId: string) => {
    const res = giveSquadGift(save, charId, giftId);
    if (res.pointsGained <= 0) return;
    audioFx.levelUp();
    onSaveChange(res.updatedSave);
    const profile = worldLore.characters.find((c) => c.id === charId);
    const name = profile?.name ?? (charId === 'elena_voss' ? 'Elena Voss' : 'Isabella Brooks');
    const lvl = res.updatedSave.squadBonds[charId]?.bondLevel ?? 1;
    const giftQuote =
      charId === 'elena_voss'
        ? res.isFavorite
          ? 'You noticed what I actually use in the field... Thank you. I will hold onto this.'
          : 'A thoughtful gesture. I will put this to good use.'
        : res.isFavorite
        ? 'No way—you remembered my favorite! That honestly made my whole shift.'
        : 'For me? Thanks, Walker! You really know how to look out for your squad.';
    setTalkCutIn({
      charId,
      name,
      imageId: profile?.casualImageId ?? profile?.imageId ?? 'char_isabella_casual',
      quote: giftQuote,
      mood: res.isFavorite ? 'Favorite Gift ★' : 'Grateful',
      badgeText: `+${res.pointsGained} Bond XP${res.leveledUp ? ` · Bond Lv.${lvl}!` : ''}`,
      bondLevel: lvl,
    });
  };

  const handleClaimDaily = (opId: string) => {
    audioFx.victory();
    onSaveChange(claimDailyOperation(save, opId));
  };

  const handleClaimMilestone = (milestoneId: string, creditReward: number) => {
    if (save.claimedMilestones.includes(milestoneId)) return;
    audioFx.victory();
    const next: PlayerSaveData = {
      ...save,
      credits: save.credits + creditReward,
      claimedMilestones: [...save.claimedMilestones, milestoneId],
    };
    persistSaveData(next);
    onSaveChange(next);
  };

  const handleClaimAllRiftsRewards = () => {
    if (totalClaimableRiftsRewards <= 0) return;
    audioFx.victory();
    let next = save;
    for (const opId of claimableDailyIds) {
      next = claimDailyOperation(next, opId);
    }
    if (claimableMilestones.length > 0) {
      let bonusCr = 0;
      const addedIds: string[] = [];
      for (const ms of claimableMilestones) {
        const id = `ch1_${ms.starsRequired}`;
        if (!next.claimedMilestones.includes(id)) {
          bonusCr += ms.creditReward;
          addedIds.push(id);
        }
      }
      if (addedIds.length > 0) {
        next = {
          ...next,
          credits: next.credits + bonusCr,
          claimedMilestones: [...next.claimedMilestones, ...addedIds],
        };
        persistSaveData(next);
      }
    }
    onSaveChange(next);
  };

  const handleToggleSound = () => {
    const nextEnabled = !save.soundEnabled;
    audioFx.setEnabled(nextEnabled);
    if (nextEnabled) audioFx.uiClick();
    const next: PlayerSaveData = { ...save, soundEnabled: nextEnabled };
    persistSaveData(next);
    onSaveChange(next);
  };

  const handleUpdateSettings = (
    patch: Partial<
      Pick<
        PlayerSaveData,
        'soundEnabled' | 'musicVolume' | 'sfxVolume' | 'musicMuted' | 'sfxMuted' | 'batterySaver'
      >
    >
  ) => {
    const next: PlayerSaveData = { ...save, ...patch };
    persistSaveData(next);
    onSaveChange(next);
  };

  const openDossierModal = (dossier: {
    name: string;
    role: string;
    imageId: string;
    details: string;
    updates?: CodexUpdate[];
    containArt?: boolean;
  }) => {
    audioFx.uiClick();
    setDossierUiHidden(false);
    setSelectedDossier(dossier);
  };

  const renderStageLootLine = (stage: StageDefinition) => {
    const previewIds = Array.from(
      new Set([
        ...(stage.rewards.firstClearItemId ? [stage.rewards.firstClearItemId] : []),
        ...stage.rewards.dropPoolItemIds,
      ])
    ).slice(0, 3);

    const items = previewIds
      .map((id) => getItemById(id))
      .filter((it): it is GearItem => Boolean(it));
    if (items.length === 0) return null;

    return (
      <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
        {items.map((item, index) => {
          const isGuaranteed = stage.rewards.firstClearItemId === item.id;
          return (
            <span key={item.id} className="inline-flex items-center gap-1.5">
              {index > 0 && <span className="text-slate-600">·</span>}
              <span className={RARITY_TEXT_COLOR[item.rarity]}>
                {isGuaranteed ? `★ ${item.name}` : item.name}
              </span>
            </span>
          );
        })}
      </div>
    );
  };

  const activeAssistName =
    save.squadBonds.isabella_brooks?.unlocked
      ? save.activeAssistId === 'elena_voss' && save.squadBonds.elena_voss?.unlocked
        ? 'Elena Voss'
        : 'Isabella Brooks'
      : null;

  const isRecommendedPowerMet = stats.totalPowerRating >= activeStage.recommendedPower;
  const showMobileHeroBanner = activeTab === 'rifts' && riftsView === 'home';

  return (
    <div className="relative min-h-dvh bg-[#08090D] text-[#EFECE6] flex flex-col overflow-x-clip">
      {/* Subtle Atmospheric Sanctum Cathedral Backdrop (Gives AAA RPG Hall Depth) */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <img
          src={getImageAsset('arena_rift_ruins')}
          alt=""
          className="w-full h-full object-cover object-center opacity-[0.13] scale-105"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 0%, rgba(217,164,65,0.09) 0%, rgba(8,9,13,0.88) 55%, rgba(6,7,10,0.98) 100%)',
          }}
        />
      </div>

      {/* Bespoke Obsidian-Gold Top Command Bar */}
      <header className="sticky top-0 z-30 h-14 px-3 sm:px-4 lg:px-8 bg-[#090A0F]/92 backdrop-blur-md border-b border-[#D9A441]/25 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="hidden min-[390px]:block shrink-0">
            <RankCrest rank={save.rank} size="sm" />
          </span>
          <div className="min-w-0">
            <span className="font-display font-bold text-sm sm:text-lg tracking-normal sm:tracking-wider text-[#F7F3EA] truncate block leading-tight">
              Sector Zero
            </span>
            <span className="hidden sm:block text-[11px] font-tactical font-semibold uppercase tracking-[0.14em] text-[#A8A298] truncate mt-0.5">
              {fullName} · {currentRankInfo.title}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-4 shrink-0">
          <div className="cut-panel-subtle px-1.5 sm:px-2.5 py-1 text-xs sm:text-sm font-mono tabular-nums text-[#F3CA6E] font-semibold whitespace-nowrap">
            {save.credits.toLocaleString()} <span className="text-[10px] text-[#D9A441]">CR</span>
          </div>
          <div
            title={
              stats.squadPowerRating > 0
                ? `Hero ${stats.powerRating} + Squad ${stats.squadPowerRating}`
                : `Hero Power ${stats.powerRating}`
            }
            className="cut-panel-subtle px-1.5 sm:px-2.5 py-1 text-xs sm:text-sm font-mono tabular-nums text-sky-300 font-semibold whitespace-nowrap"
          >
            <span className="text-[10px] text-sky-400/80 mr-1">PWR</span>
            {stats.totalPowerRating}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={save.soundEnabled ? 'Mute all audio' : 'Unmute audio'}
              className="cut-btn-dark min-w-[40px] sm:min-w-[42px] min-h-[42px] flex items-center justify-center text-[#EFECE6]/85 hover:text-[#F3CA6E] cursor-pointer"
            >
              {save.soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-rose-400" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                audioFx.uiClick();
                setShowSettings(true);
              }}
              aria-label="Open Settings"
              className="cut-btn-dark min-w-[40px] sm:min-w-[42px] min-h-[42px] flex items-center justify-center text-[#EFECE6]/85 hover:text-[#F3CA6E] cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Workspace */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 lg:px-8 pt-4 pb-24 lg:pb-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar Profile (Always visible on desktop; on mobile shown only on Rifts Home) */}
        <aside
          className={`lg:col-span-4 space-y-4 ${showMobileHeroBanner ? 'block' : 'hidden lg:block'}`}
        >
          <div className="cut-panel overflow-hidden">
            <div className="flex lg:flex-col items-center lg:items-stretch gap-4 p-4 lg:p-0">
              <div className="relative w-16 h-20 lg:w-full lg:h-60 overflow-hidden shrink-0 border border-[#D9A441]/25 lg:border-0 lg:border-b lg:border-[#D9A441]/22">
                <ResilientImage
                  src={getImageAsset('hero_hub_portrait')}
                  alt={fullName}
                  className="w-full h-full object-cover object-top"
                  fallbackLabel={fullName}
                />
                <div className="hidden lg:block absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0D0F16] via-[#0D0F16]/45 to-transparent pointer-events-none" />
                <div className="hidden lg:flex absolute bottom-3 left-4 right-4 items-end justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-tactical font-bold uppercase tracking-[0.18em] text-[#D9A441]">
                      HELION PMC · Operative
                    </div>
                    <h1 className="text-xl font-bold text-[#FAF5EB] font-display truncate tracking-wide drop-shadow">
                      {fullName}
                    </h1>
                  </div>
                  <RankCrest rank={save.rank} size="md" />
                </div>
              </div>

              <div className="flex-1 min-w-0 lg:p-5 space-y-3">
                <div className="lg:hidden flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-tactical font-bold uppercase tracking-[0.16em] text-[#D9A441]">
                      HELION Operative
                    </div>
                    <h1 className="text-lg font-bold text-[#FAF5EB] font-display truncate">
                      {fullName}
                    </h1>
                    <div className="text-xs font-tactical font-bold uppercase tracking-[0.12em] text-[#C7C2B8]">
                      Rank {save.rank} · {currentRankInfo.title}
                    </div>
                  </div>
                  <RankCrest rank={save.rank} size="md" />
                </div>

                <div className="hidden lg:flex items-center justify-between text-xs font-tactical font-bold uppercase tracking-[0.14em]">
                  <span className="text-[#F3CA6E]">{currentRankInfo.title}</span>
                  <span className="text-[#A8A298]">Clearance {save.rank}</span>
                </div>

                {/* Angled Rank XP Gauge */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                    <span className="font-tactical font-bold uppercase tracking-[0.12em] text-[#A8A298]">
                      Rank {save.rank} XP
                    </span>
                    <span className="text-sky-300">
                      {save.rankXp}
                      {rankProgress.nextRank
                        ? ` / ${rankProgress.nextRank.xpRequired}`
                        : ' · MAX'}
                    </span>
                  </div>
                  <div className="gauge-track h-2 overflow-hidden">
                    <div
                      className="gauge-fill h-full bg-gradient-to-r from-[#B5791E] via-[#F3CA6E] to-[#FFF7D6] transition-all duration-300"
                      style={{ width: `${rankProgress.progressPct}%` }}
                    />
                  </div>
                </div>

                <div className="sanctum-divider" />

                <div className="grid grid-cols-3 gap-2 pt-0.5 text-center">
                  <div>
                    <div className="text-[10px] font-tactical font-bold uppercase tracking-[0.14em] text-[#A8A298]">
                      Attack
                    </div>
                    <div className="text-sm font-mono font-bold tabular-nums text-[#F7F3EA]">
                      {stats.attack}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-tactical font-bold uppercase tracking-[0.14em] text-[#A8A298]">
                      Max HP
                    </div>
                    <div className="text-sm font-mono font-bold tabular-nums text-[#F7F3EA]">
                      {stats.maxHp}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-tactical font-bold uppercase tracking-[0.14em] text-[#A8A298]">
                      Team PWR
                    </div>
                    <div className="text-sm font-mono font-bold tabular-nums text-[#F3CA6E]">
                      {stats.totalPowerRating}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Desktop 4-Tab Navigation */}
          <nav className="hidden lg:grid grid-cols-2 gap-2.5">
            {(
              [
                { id: 'rifts', label: 'Rifts', icon: Compass, badge: notifs.rifts },
                { id: 'loadout', label: 'Loadout', icon: Sword, badge: notifs.loadout },
                { id: 'base', label: 'Sector Zero', icon: Shield, badge: notifs.base },
                { id: 'aura', label: 'AURA Codex', icon: Cpu, badge: notifs.aura },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`min-h-[48px] px-3.5 py-2.5 font-tactical font-bold uppercase tracking-[0.14em] text-sm flex items-center justify-between gap-2 transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'cut-panel border-[#F3CA6E]/70 text-[#FAF5EB]'
                      : 'cut-btn-dark text-[#B8B2A6] hover:text-[#FAF5EB]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className={`w-4 h-4 ${active ? 'text-[#F3CA6E]' : 'text-[#8F897E]'}`} />
                    <span>{item.label}</span>
                  </span>
                  <NotifBadge count={item.badge} />
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Right Primary Content Workspace */}
        <section className="lg:col-span-8 space-y-5">
          {/* ============================================================== */}
          {/* TAB 1: RIFTS (Calm Frontline Home + Drill-Down Views)          */}
          {/* ============================================================== */}
          {activeTab === 'rifts' && (
            <div className="space-y-4">
              {/* RIFTS HOME — Single Hero Deploy Focal Card + 2 Clean Action Tiles */}
              {riftsView === 'home' && (
                <>
                  <div className="cut-panel relative overflow-hidden p-5 sm:p-6 space-y-5 border-[#D9A441]/45">
                    {/* Subtle Stage Arena Watermark inside Hero Deploy Card */}
                    <div className="pointer-events-none absolute inset-0 z-0 opacity-20" aria-hidden="true">
                      <img
                        src={getImageAsset(activeStage.arenaImageId)}
                        alt=""
                        className="w-full h-full object-cover object-center"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-[#0D0F16] via-[#0D0F16]/85 to-[#0D0F16]/55" />
                    </div>

                    <div className="relative z-10 flex items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="text-xs font-tactical font-bold uppercase tracking-[0.18em] text-[#D9A441] flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            Chapter {chapter.number} · {chapter.name}
                          </span>
                        </div>
                        <h2 className="text-2xl sm:text-3xl font-bold text-[#FAF5EB] font-display tracking-wide">
                          Stage {activeStage.code} · {activeStage.name}
                        </h2>
                        <p className="text-xs sm:text-sm text-[#C7C2B8] leading-relaxed">
                          {activeStage.subtitle}
                        </p>
                      </div>
                      <div className="cut-panel-subtle px-3 py-1.5 text-right shrink-0">
                        <div className="text-[10px] font-tactical font-bold uppercase tracking-[0.14em] text-[#A8A298]">
                          Rec. PWR
                        </div>
                        <div
                          className={`text-sm font-mono font-bold tabular-nums ${
                            isRecommendedPowerMet ? 'text-emerald-300' : 'text-[#F3CA6E]'
                          }`}
                        >
                          {activeStage.recommendedPower}
                        </div>
                      </div>
                    </div>

                    <div className="relative z-10 space-y-2.5">
                      <div className="sanctum-divider" />
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A8A298] pt-1">
                        <span>
                          {activeAssistName ? (
                            <>
                              Vanguard Assist:{' '}
                              <span className="text-[#F3CA6E] font-semibold">{activeAssistName}</span>
                            </>
                          ) : (
                            'Strike Unit 03 Briefing · Stage 1-1'
                          )}
                        </span>
                        <span className="font-mono tabular-nums text-[#EFECE6]">
                          {activeStage.durationSec}s · +{activeStage.rewards.credits} CR · +
                          {activeStage.rewards.rankXp} XP
                        </span>
                      </div>
                      {renderStageLootLine(activeStage)}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        audioFx.uiClick();
                        onStartStage(activeStage);
                      }}
                      className="cut-btn-gold relative z-10 w-full min-h-[54px] px-6 py-3.5 font-tactical font-extrabold uppercase tracking-[0.2em] text-base flex items-center justify-center gap-2.5 cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      <span>Deploy · Stage {activeStage.code}</span>
                    </button>
                  </div>

                  {/* Clean Drill-Down Directory for Rifts */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        audioFx.uiClick();
                        setRiftsView('stages');
                      }}
                      className="cut-btn-dark min-h-[84px] p-4 text-left flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="cut-panel-subtle w-11 h-11 border-sky-400/35 flex items-center justify-center shrink-0">
                          <Compass className="w-5 h-5 text-sky-300" />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-sm font-display font-bold text-[#F7F3EA] tracking-wide">
                            Stage Select &amp; Maps
                          </div>
                          <div className="text-xs text-[#A8A298] font-mono tabular-nums truncate">
                            Ch. 1 · {totalChapterStars} / 30 ★ · 1-1 to 1-10
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-[#D9A441] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        audioFx.uiClick();
                        setRiftsView('quests');
                      }}
                      className={`min-h-[84px] p-4 text-left flex items-center justify-between gap-3 cursor-pointer ${
                        totalClaimableRiftsRewards > 0
                          ? 'cut-panel border-emerald-400/60'
                          : 'cut-btn-dark'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="cut-panel-subtle w-11 h-11 border-[#D9A441]/40 flex items-center justify-center shrink-0">
                          <Target className="w-5 h-5 text-[#F3CA6E]" />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-display font-bold text-[#F7F3EA] tracking-wide">
                              Operations &amp; Milestones
                            </span>
                            <NotifBadge count={notifs.rifts} />
                          </div>
                          <div className="text-xs text-[#A8A298] truncate">
                            {totalClaimableRiftsRewards > 0
                              ? `${totalClaimableRiftsRewards} reward${
                                  totalClaimableRiftsRewards > 1 ? 's' : ''
                                } ready to claim`
                              : `${completedDailyCount} / ${DAILY_OPS_CATALOG.length} daily ops · ${totalChapterStars} ★`}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-[#D9A441] shrink-0" />
                    </button>
                  </div>
                </>
              )}

              {/* RIFTS DRILL-DOWN 1: Chapter 1 Stages (1-1 to 1-10) */}
              {riftsView === 'stages' && (
                <div className="space-y-4">
                  <DrillDownHeader
                    backLabel="Rifts"
                    title={`Chapter ${chapter.number} · ${chapter.name}`}
                    subtitle={`${chapter.domainLayer} · ${totalChapterStars} / 30 ★`}
                    onBack={() => setRiftsView('home')}
                    rightSlot={
                      <button
                        type="button"
                        onClick={() => {
                          audioFx.uiClick();
                          setRiftsView('maps');
                        }}
                        className="min-h-[40px] px-3 rounded-xl bg-[#0B0D12] hover:bg-white/5 border border-white/10 text-xs font-semibold text-sky-300 whitespace-nowrap cursor-pointer"
                      >
                        World Maps
                      </button>
                    }
                  />

                  <div className="space-y-3">
                    {chapter.stages.map((st) => {
                      const unlocked = isStageUnlocked(save, st);
                      const rec = save.stages[st.id];
                      const isMidBoss = Boolean(st.isMidBoss);
                      const isChapterBoss = Boolean(st.isChapterBoss);

                      const cardStyle = !unlocked
                        ? 'bg-[#131720]/45 border-white/6 opacity-70'
                        : isChapterBoss
                        ? 'bg-[#1D1015] border-rose-500/65'
                        : isMidBoss
                        ? 'bg-[#1B160D] border-amber-500/55'
                        : 'bg-[#131720] border-white/10';

                      const metaColor = isChapterBoss
                        ? 'text-rose-400 font-semibold'
                        : isMidBoss
                        ? 'text-amber-400 font-semibold'
                        : 'text-slate-400 font-medium';

                      const buttonStyle = isChapterBoss
                        ? 'bg-rose-500 hover:bg-rose-400 text-white'
                        : isMidBoss
                        ? 'cut-btn-gold font-tactical uppercase tracking-[0.12em]'
                        : 'bg-sky-500 hover:bg-sky-400 text-slate-950';

                      return (
                        <div key={st.id} className={`rounded-2xl border p-4 space-y-3 ${cardStyle}`}>
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-0.5 min-w-0">
                              <div className={`text-xs ${metaColor}`}>
                                Stage {st.code} · {st.durationSec}s · Rec. PWR {st.recommendedPower}
                                {isChapterBoss
                                  ? ' · Chapter Boss'
                                  : isMidBoss
                                  ? ' · Mid-Boss'
                                  : ''}
                              </div>
                              <h4 className="text-base font-bold text-white font-display truncate">
                                {st.name}
                              </h4>
                              <p className="text-xs text-slate-300">{st.subtitle}</p>
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0 pt-0.5">
                              {[1, 2, 3].map((idx) => (
                                <Star
                                  key={idx}
                                  className={`w-4 h-4 ${
                                    (rec?.stars ?? 0) >= idx
                                      ? 'fill-amber-400 text-amber-400'
                                      : 'text-slate-700'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                              +{st.rewards.credits} CR · +{st.rewards.rankXp} Rank XP
                            </div>
                            {renderStageLootLine(st)}
                          </div>

                          <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/8">
                            <div className="text-[11px] text-slate-400">
                              {rec?.cleared
                                ? `Cleared ${rec.clearsCount}x · Best ${
                                    rec.bestTimeSec ?? st.durationSec
                                  }s`
                                : unlocked
                                ? 'Ready for deployment'
                                : `Clear Stage 1-${st.stageNumber - 1} to unlock`}
                            </div>

                            {unlocked ? (
                              <button
                                type="button"
                                onClick={() => {
                                  audioFx.uiClick();
                                  onStartStage(st);
                                }}
                                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${buttonStyle}`}
                              >
                                <Play className="w-3.5 h-3.5 fill-current" />
                                <span>{rec?.cleared ? `Replay ${st.code}` : `Enter ${st.code}`}</span>
                              </button>
                            ) : (
                              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                                <Lock className="w-3.5 h-3.5" />
                                <span>Locked</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* RIFTS DRILL-DOWN 2: World Sectors (Maps 1–10) */}
              {riftsView === 'maps' && (
                <div className="space-y-4">
                  <DrillDownHeader
                    backLabel="Stages"
                    title="World Rift Sectors"
                    subtitle="Higher sectors unlock Epic (Map 4) and Legendary (Map 8) gear merges"
                    onBack={() => setRiftsView('stages')}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {worldLore.worldMaps.map((region) => {
                      const isMap1 = region.number === 1;
                      const chapter1Cleared = Boolean(save.stages['1-10']?.cleared);
                      const maskSpoiler = region.number >= 5 && !chapter1Cleared;
                      const displayEnv = maskSpoiler ? 'Sealed Perimeter' : region.environment;
                      const displayName = maskSpoiler
                        ? `Map ${region.number} · Classified Frontier`
                        : region.name;
                      const displayNote = maskSpoiler
                        ? 'Clear Stage 1-10 to decrypt sector intel.'
                        : region.threatNote;

                      return (
                        <button
                          key={region.number}
                          type="button"
                          disabled={!region.unlocked}
                          onClick={() => {
                            if (!region.unlocked) return;
                            audioFx.uiClick();
                            setRiftsView('stages');
                          }}
                          className={`p-4 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 ${
                            region.unlocked
                              ? 'bg-[#131720] hover:bg-[#181E2B] border-amber-400/45 cursor-pointer'
                              : 'bg-[#131720]/50 border-white/6 opacity-70 cursor-not-allowed'
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 text-[11px]">
                              <span
                                className={
                                  region.unlocked
                                    ? 'text-amber-400 font-semibold'
                                    : 'text-slate-500 font-medium'
                                }
                              >
                                {displayEnv}
                              </span>
                              <span className="text-slate-600">·</span>
                              <span className={RARITY_TEXT_COLOR[region.mergeCap]}>
                                Up to {region.mergeCap}
                              </span>
                            </div>
                            <div className="text-sm font-bold text-white truncate">
                              {displayName}
                            </div>
                            <div className="text-xs text-slate-400 line-clamp-2">{displayNote}</div>
                            {isMap1 && (
                              <div className="text-[11px] font-mono text-sky-300 pt-0.5">
                                {totalChapterStars} / 30 ★ · Active Chapter
                              </div>
                            )}
                          </div>

                          {region.unlocked ? (
                            <ChevronRight className="w-5 h-5 text-amber-400 shrink-0" />
                          ) : (
                            <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* RIFTS DRILL-DOWN 3: Daily Operations & Chapter Star Milestones */}
              {riftsView === 'quests' && (
                <div className="space-y-4">
                  <DrillDownHeader
                    backLabel="Rifts"
                    title="Operations & Milestones"
                    subtitle="Daily objectives and Chapter 1 star rewards"
                    onBack={() => setRiftsView('home')}
                    rightSlot={
                      totalClaimableRiftsRewards > 0 ? (
                        <button
                          type="button"
                          onClick={handleClaimAllRiftsRewards}
                          className="min-h-[40px] px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold whitespace-nowrap cursor-pointer shadow"
                        >
                          Claim All ({totalClaimableRiftsRewards})
                        </button>
                      ) : undefined
                    }
                  />

                  <div className="cut-panel p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-white">Daily HELION Operations</h3>
                      <span className="text-[11px] text-slate-400">Resets Daily</span>
                    </div>

                    <div className="space-y-2.5">
                      {DAILY_OPS_CATALOG.map((op) => {
                        const currentVal = Math.min(op.target, dailyOps[op.metric]);
                        const completed = currentVal >= op.target;
                        const claimed = dailyOps.claimedIds.includes(op.id);
                        const pct = Math.round((currentVal / Math.max(1, op.target)) * 100);
                        return (
                          <div
                            key={op.id}
                            className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                              completed && !claimed
                                ? 'bg-emerald-950/35 border-emerald-500/45'
                                : 'bg-[#0B0D12]/70 border-white/6'
                            }`}
                          >
                            <div className="flex-1 min-w-0 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`text-xs font-semibold truncate ${
                                    completed && !claimed ? 'text-emerald-200' : 'text-white'
                                  }`}
                                >
                                  {op.label}
                                </span>
                                <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                                  {currentVal} / {op.target}
                                </span>
                              </div>
                              <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className={`h-full transition-all duration-300 ${
                                    completed ? 'bg-emerald-400' : 'bg-sky-400'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                                +{op.creditReward} CR · +{op.xpReward} Rank XP
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={!completed || claimed}
                              onClick={() => handleClaimDaily(op.id)}
                              className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 ${
                                claimed
                                  ? 'bg-white/5 text-slate-500 border border-white/8'
                                  : completed
                                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                                  : 'bg-white/5 text-slate-500 border border-white/8 cursor-not-allowed'
                              }`}
                            >
                              {claimed ? 'Claimed' : completed ? 'Claim' : 'Active'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="cut-panel p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-white">Chapter 1 Star Milestones</h3>
                      <span className="text-xs font-mono font-bold text-amber-400 flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span>{totalChapterStars} / 30</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {chapter.starMilestones.map((ms) => {
                        const milestoneId = `ch1_${ms.starsRequired}`;
                        const unlocked = totalChapterStars >= ms.starsRequired;
                        const claimed = save.claimedMilestones.includes(milestoneId);
                        return (
                          <button
                            key={milestoneId}
                            type="button"
                            disabled={!unlocked || claimed}
                            onClick={() => handleClaimMilestone(milestoneId, ms.creditReward)}
                            className={`min-h-[60px] p-3.5 rounded-xl border text-left transition-colors ${
                              claimed
                                ? 'bg-slate-900/60 border-white/8 text-slate-500'
                                : unlocked
                                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 hover:bg-emerald-500/30 cursor-pointer'
                                : 'bg-[#0B0D12]/60 border-white/8 text-slate-400'
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs font-mono font-bold tabular-nums">
                              <span>{ms.starsRequired} ★</span>
                              <span>
                                {claimed
                                  ? 'Claimed'
                                  : unlocked
                                  ? `Claim +${ms.creditReward}`
                                  : `+${ms.creditReward} CR`}
                              </span>
                            </div>
                            <div className="text-[11px] truncate mt-0.5">{ms.label}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: LOADOUT (Clean 3-Slot Overview + Focused Slot Drill-Down)*/}
          {/* ============================================================== */}
          {activeTab === 'loadout' && (
            <div className="space-y-4">
              {(() => {
                const target: GearHolder =
                  loadoutUnit === 'hero' ? 'hero' : effectiveSquadLoadoutId;
                const activeSlots =
                  target === 'hero'
                    ? save.equipped
                    : save.squadEquipped[target] ?? { weapon: null, armor: null, relic: null };
                const squadMemberStats =
                  target === 'hero' ? null : computeSquadMemberStats(save, target);
                const squadBondLevel =
                  target === 'hero' ? 1 : save.squadBonds[target]?.bondLevel ?? 1;

                // OVERVIEW VIEW: Unit switcher + stat summary + 3 tactile equipment slots
                if (loadoutSlotView === null) {
                  return (
                    <>
                      {/* Hero / Squad Unit Switcher */}
                      <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-[#131720] border border-white/8">
                        {(
                          [
                            { id: 'hero', label: `${heroShortName} · PWR ${stats.powerRating}` },
                            {
                              id: 'squad',
                              label: `Squad (${unlockedSquadIds.length}) · PWR ${stats.squadPowerRating}`,
                            },
                          ] as const
                        ).map((sub) => {
                          const active = loadoutUnit === sub.id;
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => {
                                audioFx.uiClick();
                                setLoadoutUnit(sub.id);
                              }}
                              className={`flex-1 min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer flex items-center justify-center ${
                                active
                                  ? 'bg-amber-500 text-slate-950 font-bold'
                                  : 'text-slate-300 hover:text-white hover:bg-white/5'
                              }`}
                            >
                              {sub.label}
                            </button>
                          );
                        })}
                      </div>

                      {loadoutUnit === 'squad' && unlockedSquadIds.length === 0 ? (
                        <div className="cut-panel p-8 text-center space-y-2">
                          <Users className="w-7 h-7 text-slate-500 mx-auto" />
                          <h3 className="text-base font-bold text-white font-display">
                            No Squad Allies Linked
                          </h3>
                          <p className="text-xs text-slate-400 max-w-sm mx-auto">
                            Deploy into Stage 1-1 to report to Strike Unit 03 and unlock Squad
                            equipment slots.
                          </p>
                        </div>
                      ) : (
                        <>
                          {/* Squad Member Selector (only if > 1 squadmate or in Squad mode) */}
                          {loadoutUnit === 'squad' && unlockedSquadIds.length > 0 && (
                            <div className="flex items-center gap-2 flex-wrap">
                              {unlockedSquadIds.map((sqId) => {
                                const selected = effectiveSquadLoadoutId === sqId;
                                return (
                                  <button
                                    key={sqId}
                                    type="button"
                                    onClick={() => {
                                      audioFx.uiClick();
                                      setSelectedSquadLoadoutId(sqId);
                                    }}
                                    className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                                      selected
                                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                                        : 'bg-[#131720] border-white/10 text-slate-300 hover:text-white'
                                    }`}
                                  >
                                    {sqId === 'elena_voss' ? 'Elena Voss' : 'Isabella Brooks'}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {/* Clean Combat Stat Summary Strip */}
                          <div className="cut-panel p-4">
                            {target === 'hero' ? (
                              <div className="grid grid-cols-4 gap-2 text-center">
                                <div>
                                  <div className="text-[11px] text-slate-400">Attack</div>
                                  <div className="text-sm sm:text-base font-mono font-bold tabular-nums text-white">
                                    {stats.attack}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] text-slate-400">Max HP</div>
                                  <div className="text-sm sm:text-base font-mono font-bold tabular-nums text-white">
                                    {stats.maxHp}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] text-slate-400">Speed</div>
                                  <div className="text-sm sm:text-base font-mono font-bold tabular-nums text-sky-300">
                                    {stats.moveSpeed}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] text-slate-400">Crit</div>
                                  <div className="text-sm sm:text-base font-mono font-bold tabular-nums text-amber-300">
                                    {stats.critChance}%
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="grid grid-cols-3 gap-2 text-center">
                                <div>
                                  <div className="text-[11px] text-slate-400">Assist Burst</div>
                                  <div className="text-sm sm:text-base font-mono font-bold tabular-nums text-amber-300">
                                    x{squadMemberStats?.assistDamageMult ?? 1}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] text-slate-400">Assist CD</div>
                                  <div className="text-sm sm:text-base font-mono font-bold tabular-nums text-sky-300">
                                    {(getAssistCooldownMs(squadBondLevel) / 1000).toFixed(1)}s
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[11px] text-slate-400">Squad PWR</div>
                                  <div className="text-sm sm:text-base font-mono font-bold tabular-nums text-emerald-300">
                                    +{squadMemberStats?.powerRating ?? 0}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* 3 Clean Tactile Equipment Slot Tiles — Tap Any Slot to Open Filtered Armory */}
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between px-1">
                              <h2 className="text-sm font-bold text-white">
                                Equipment Slots · Tap to Equip or Merge
                              </h2>
                              <span className="text-[11px] font-mono text-sky-300">
                                Merge Cap: {worldMergeCap}
                              </span>
                            </div>

                            {(['weapon', 'armor', 'relic'] as GearSlot[]).map((slot) => {
                              const equippedId = activeSlots[slot];
                              const item = equippedId ? getItemById(equippedId) : null;
                              const eff = item ? getEffectiveItemStats(item, save) : null;
                              const slotItems = ownedItems.filter((it) => it.slot === slot);
                              const slotMergeCount = slotItems.filter(
                                (it) => canMergeGear(save, it.id).canMerge
                              ).length;

                              return (
                                <button
                                  key={slot}
                                  type="button"
                                  onClick={() => {
                                    audioFx.uiClick();
                                    setLoadoutSlotView(slot);
                                  }}
                                  className={`w-full min-h-[84px] p-4 rounded-2xl bg-[#131720] hover:bg-[#181E2B] border text-left flex items-center justify-between gap-3.5 transition-colors cursor-pointer ${
                                    eff ? RARITY_BORDER_ACCENT[eff.rarity] : 'border-white/10'
                                  }`}
                                >
                                  <div className="flex items-center gap-3.5 min-w-0">
                                    <div className="w-12 h-12 cut-panel-subtle flex items-center justify-center shrink-0">
                                      <SlotGlyph
                                        slot={slot}
                                        className={`w-5 h-5 ${
                                          eff ? RARITY_TEXT_COLOR[eff.rarity] : 'text-slate-500'
                                        }`}
                                      />
                                    </div>

                                    <div className="min-w-0 space-y-0.5">
                                      <div className="flex items-center gap-2 text-[11px]">
                                        <span className="uppercase tracking-wider text-slate-400 font-semibold">
                                          {SLOT_META[slot].label}
                                        </span>
                                        {eff && (
                                          <>
                                            <span className="text-slate-600">·</span>
                                            <span
                                              className={`font-semibold ${
                                                RARITY_TEXT_COLOR[eff.rarity]
                                              }`}
                                            >
                                              {eff.rarity}
                                            </span>
                                          </>
                                        )}
                                        {slotMergeCount > 0 && (
                                          <>
                                            <span className="text-slate-600">·</span>
                                            <span className="text-emerald-300 font-semibold">
                                              Merge Ready
                                            </span>
                                          </>
                                        )}
                                      </div>

                                      {item && eff ? (
                                        <>
                                          <div className="text-sm sm:text-base font-bold text-white truncate">
                                            {item.name}
                                          </div>
                                          <div className="text-xs text-slate-400 font-mono tabular-nums truncate">
                                            +{eff.attackBonus} ATK · +{eff.hpBonus} HP
                                            {eff.speedBonusPct > 0
                                              ? ` · +${eff.speedBonusPct}% SPD`
                                              : ''}
                                            {eff.critBonusPct > 0
                                              ? ` · +${eff.critBonusPct}% CRIT`
                                              : ''}
                                          </div>
                                        </>
                                      ) : (
                                        <>
                                          <div className="text-sm font-semibold text-slate-400">
                                            Empty {SLOT_META[slot].label} Slot
                                          </div>
                                          <div className="text-xs text-slate-500">
                                            {slotItems.length > 0
                                              ? `${slotItems.length} available in bag`
                                              : SLOT_META[slot].emptyHint}
                                          </div>
                                        </>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-[11px] font-mono text-slate-400 hidden sm:inline">
                                      {slotItems.length} owned
                                    </span>
                                    <ChevronRight className="w-5 h-5 text-slate-400" />
                                  </div>
                                </button>
                              );
                            })}
                          </div>

                          {/* Full Armory Quick Entry */}
                          <button
                            type="button"
                            onClick={() => {
                              audioFx.uiClick();
                              setLoadoutSlotView('all');
                            }}
                            className="w-full min-h-[58px] px-4 py-3 cut-btn-dark flex items-center justify-between gap-3 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <Package className="w-4 h-4 text-sky-300 shrink-0" />
                              <div className="text-left min-w-0">
                                <div className="text-sm font-semibold text-white">
                                  Full Armory &amp; Merge Bench ({ownedItems.length})
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {mergeableItemCount > 0
                                    ? `${mergeableItemCount} item${
                                        mergeableItemCount > 1 ? 's' : ''
                                      } ready to merge`
                                    : 'View all owned weapons, armor, and relics'}
                                </div>
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                          </button>
                        </>
                      )}
                    </>
                  );
                }

                // DRILL-DOWN VIEW: Focused Slot Armory & Merge Bench
                const filteredItems =
                  loadoutSlotView === 'all'
                    ? ownedItems
                    : ownedItems.filter((it) => it.slot === loadoutSlotView);
                const focusedEquippedId =
                  loadoutSlotView === 'all' ? null : activeSlots[loadoutSlotView];

                return (
                  <>
                    <DrillDownHeader
                      backLabel="Loadout"
                      title={
                        loadoutSlotView === 'all'
                          ? `${getHolderLabel(target)} · Full Armory`
                          : `${getHolderLabel(target)} · ${SLOT_META[loadoutSlotView].plural}`
                      }
                      subtitle={`Merge Cap: ${worldMergeCap} · Epic at Map 4 · Legendary at Map 8`}
                      onBack={() => setLoadoutSlotView(null)}
                      rightSlot={
                        focusedEquippedId && loadoutSlotView !== 'all' ? (
                          <button
                            type="button"
                            onClick={() => handleUnequipForTarget(target, loadoutSlotView)}
                            className="min-h-[40px] px-3 rounded-xl bg-rose-500/12 hover:bg-rose-500/22 border border-rose-500/35 text-xs font-semibold text-rose-300 cursor-pointer whitespace-nowrap"
                          >
                            Unequip
                          </button>
                        ) : undefined
                      }
                    />

                    {/* Quick 1-Tap Slot Switcher inside Armory */}
                    <div className="grid grid-cols-4 gap-1.5 p-1.5 rounded-xl bg-[#131720] border border-white/8">
                      {(
                        [
                          { id: 'weapon', label: 'Weapon' },
                          { id: 'armor', label: 'Armor' },
                          { id: 'relic', label: 'Relic' },
                          { id: 'all', label: 'All' },
                        ] as const
                      ).map((opt) => {
                        const active = loadoutSlotView === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              audioFx.uiClick();
                              setLoadoutSlotView(opt.id);
                            }}
                            className={`min-h-[40px] px-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                              active
                                ? 'bg-amber-500 text-slate-950 font-bold'
                                : 'text-slate-300 hover:text-white hover:bg-white/5'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    {filteredItems.length === 0 ? (
                      <div className="cut-panel p-8 text-center space-y-1.5">
                        <div className="text-sm font-semibold text-slate-300">
                          No gear owned for this slot yet
                        </div>
                        <p className="text-xs text-slate-500">
                          Clear Chapter 1 stages to earn guaranteed equipment drops and duplicates
                          for merging.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {filteredItems.map((item) => {
                          const holder = getItemHolder(save, item.id);
                          const isEquippedOnTarget = holder === target;
                          const eff = getEffectiveItemStats(item, save);
                          const mergeInfo = canMergeGear(save, item.id);

                          return (
                            <div
                              key={item.id}
                              className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                mergeInfo.canMerge
                                  ? 'bg-[#131720] border-emerald-500/45'
                                  : isEquippedOnTarget
                                  ? 'bg-[#151B26] border-amber-400/45'
                                  : 'bg-[#131720] border-white/8'
                              }`}
                            >
                              <div className="space-y-1 min-w-0">
                                <div className="flex items-center gap-2 text-xs flex-wrap">
                                  <span
                                    className={`font-semibold ${RARITY_TEXT_COLOR[eff.rarity]}`}
                                  >
                                    {eff.rarity}
                                  </span>
                                  <span className="text-slate-500">·</span>
                                  <span className="text-slate-400 capitalize">{item.slot}</span>
                                  <span className="text-slate-500">·</span>
                                  <span className="text-sky-300 font-mono">
                                    Copies: {eff.copies}
                                    {mergeInfo.nextRarity && !mergeInfo.cappedByWorldMap
                                      ? ` / ${mergeInfo.requiredCopies}`
                                      : ''}
                                  </span>
                                  {holder && (
                                    <>
                                      <span className="text-slate-500">·</span>
                                      <span className="text-emerald-300 font-medium">
                                        On {getHolderLabel(holder)}
                                      </span>
                                    </>
                                  )}
                                  {item.setName && (
                                    <>
                                      <span className="text-slate-500">·</span>
                                      <span className="text-amber-300">{item.setName}</span>
                                    </>
                                  )}
                                </div>
                                <div className="text-sm font-semibold text-white">{item.name}</div>
                                <p className="text-xs text-slate-400">{item.description}</p>
                                <div className="text-xs font-mono tabular-nums text-slate-300 pt-0.5">
                                  +{eff.attackBonus} ATK · +{eff.hpBonus} HP · +{eff.speedBonusPct}%
                                  SPD · +{eff.critBonusPct}% CRIT
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                {mergeInfo.nextRarity && (
                                  <button
                                    type="button"
                                    disabled={!mergeInfo.canMerge}
                                    onClick={() => handleMergeGear(item.id)}
                                    title={mergeInfo.reason}
                                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                                      mergeInfo.canMerge
                                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer'
                                        : 'bg-white/5 text-slate-400 border border-white/10 cursor-not-allowed'
                                    }`}
                                  >
                                    <Layers className="w-3.5 h-3.5" />
                                    <span>
                                      {mergeInfo.canMerge
                                        ? `Merge → ${mergeInfo.nextRarity} (${mergeInfo.creditCost} CR)`
                                        : mergeInfo.reason}
                                    </span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  disabled={isEquippedOnTarget}
                                  onClick={() => handleEquipForTarget(target, item)}
                                  className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                                    isEquippedOnTarget
                                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                      : 'cut-btn-gold font-tactical uppercase tracking-[0.12em] font-bold cursor-pointer'
                                  }`}
                                >
                                  {isEquippedOnTarget
                                    ? 'Equipped'
                                    : holder
                                    ? `Move to ${getHolderLabel(target)}`
                                    : `Equip`}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: BASE / SECTOR ZERO (Calm 3-Tile Hub + Focused Drill-Down)*/}
          {/* ============================================================== */}
          {activeTab === 'base' && (
            <div className="space-y-4">
              {/* BASE MENU — Patrol Cache Strip + 3 Clean Command Tiles */}
              {baseView === 'menu' && (
                <>
                  {/* Compact Patrol Income Bar */}
                  <div
                    className={`rounded-2xl border p-4 sm:p-5 flex items-center justify-between gap-4 ${
                      pendingRecon > 0
                        ? 'bg-[#171C28] border-amber-500/45'
                        : 'bg-[#131720] border-white/8'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-xs font-medium text-amber-400 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          Patrol Income · +{stats.passiveCrPerMin} CR/min · Uncapped
                        </span>
                      </div>
                      <div className="text-lg font-bold text-white font-display tabular-nums">
                        {pendingRecon > 0 ? `${pendingRecon} CR Ready` : 'Patrol Cache Filling'}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {save.squadAwakened
                          ? 'Squad Bond resonance active.'
                          : 'Accumulates offline & in combat.'}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={pendingRecon <= 0}
                      onClick={handleCollectRecon}
                      className={`min-h-[46px] px-4 sm:px-5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                        pendingRecon > 0
                          ? 'cut-btn-gold font-tactical uppercase tracking-[0.12em] cursor-pointer'
                          : 'bg-white/5 text-slate-500 border border-white/8 cursor-not-allowed'
                      }`}
                    >
                      {pendingRecon > 0 ? `Collect +${pendingRecon}` : '0 CR'}
                    </button>
                  </div>

                  {/* 3 Clean Sector Zero Category Tiles */}
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => {
                        audioFx.uiClick();
                        setBaseView('train');
                      }}
                      className="w-full min-h-[84px] p-4 sm:p-5 cut-btn-dark hover:border-amber-400/45 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-12 h-12 rounded-xl bg-amber-500/12 border border-amber-400/30 flex items-center justify-center shrink-0">
                          <ArrowUpRight className="w-5 h-5 text-amber-400" />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-base font-bold text-white font-display">
                            Stat Training
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            Permanent Attack, Max HP &amp; Move Speed facilities
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-sky-300">
                            Total Lv.{totalFacilityLevels} ·{' '}
                            {affordableFacilitiesCount > 0 ? (
                              <span className="text-emerald-300">
                                {affordableFacilitiesCount} Upgrade
                                {affordableFacilitiesCount > 1 ? 's' : ''} Ready
                              </span>
                            ) : (
                              `Next from ${cheapestFacilityCost} CR`
                            )}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        audioFx.uiClick();
                        setBaseView('squad');
                      }}
                      className="w-full min-h-[84px] p-4 sm:p-5 cut-btn-dark hover:border-sky-400/45 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-12 h-12 rounded-xl bg-sky-500/12 border border-sky-400/30 flex items-center justify-center shrink-0">
                          <Users className="w-5 h-5 text-sky-300" />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold text-white font-display">
                              Squad Quarters
                            </span>
                            <NotifBadge count={notifs.base} />
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            Active Assist selection, daily talks &amp; Bond levels
                          </div>
                          <div className="text-[11px] font-mono text-amber-300 truncate">
                            {activeAssistName
                              ? `Active Assist: ${activeAssistName} · ${unlockedSquadIds.length} Linked`
                              : 'Unlocks in Stage 1-1 Briefing'}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        audioFx.uiClick();
                        setBaseView('marketplace');
                      }}
                      className="w-full min-h-[84px] p-4 sm:p-5 cut-btn-dark hover:border-rose-400/45 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-12 h-12 rounded-xl bg-rose-500/12 border border-rose-400/30 flex items-center justify-center shrink-0">
                          <ShoppingBag className="w-5 h-5 text-rose-300" />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-base font-bold text-white font-display">
                            Gift Shop
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            Purchase Squad gifts to deepen Bonds &amp; cut Assist cooldowns
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-300">
                            {totalOwnedGifts} in bag · {save.credits} CR available
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                    </button>
                  </div>
                </>
              )}

              {/* BASE DRILL-DOWN 1: Stat Training Facilities */}
              {baseView === 'train' && (
                <div className="space-y-4">
                  <DrillDownHeader
                    backLabel="Base"
                    title="Stat Training"
                    subtitle="Permanent tactical upgrades for every Rift run"
                    onBack={() => setBaseView('menu')}
                    rightSlot={
                      <span className="text-sm font-mono font-bold tabular-nums text-amber-400">
                        {save.credits} CR
                      </span>
                    }
                  />

                  <div className="space-y-3">
                    {facilityDefinitions.map((facility) => {
                      const level = save.baseUpgrades[facility.key];
                      const cost = getUpgradeCost(facility.key, level);
                      const canAfford = save.credits >= cost;

                      return (
                        <div
                          key={facility.key}
                          className="p-4 sm:p-5 cut-panel flex items-center justify-between gap-4"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="text-xs text-amber-400 font-mono tabular-nums">
                              Level {level} · {facility.current}
                            </div>
                            <div className="text-base font-bold text-white font-display">
                              {facility.title}
                            </div>
                            <div className="text-xs text-slate-400">{facility.effect}</div>
                          </div>

                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => handleUpgradeBase(facility.key)}
                            className={`min-h-[46px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                              canAfford
                                ? 'cut-btn-gold font-tactical uppercase tracking-[0.12em] font-bold cursor-pointer'
                                : 'bg-white/5 text-slate-500 border border-white/8 cursor-not-allowed'
                            }`}
                          >
                            <span>Upgrade · {cost} CR</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* BASE DRILL-DOWN 2: Squad Quarters */}
              {baseView === 'squad' && (
                <div className="space-y-4">
                  <DrillDownHeader
                    backLabel="Base"
                    title="Squad Quarters"
                    subtitle={
                      activeAssistName
                        ? `Active Assist: ${activeAssistName}`
                        : 'Assist & Bond Links (Lv. 1–100)'
                    }
                    onBack={() => setBaseView('menu')}
                  />

                  {squadFeedback && (
                    <div className="p-3 rounded-xl bg-sky-500/15 border border-sky-400/40 text-xs text-sky-100 flex items-center justify-between gap-2">
                      <span>{squadFeedback}</span>
                      <button
                        type="button"
                        onClick={() => setSquadFeedback(null)}
                        className="text-slate-300 hover:text-white cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {unlockedSquadIds.length === 0 ? (
                    <div className="p-8 cut-panel text-center space-y-2">
                      <Lock className="w-6 h-6 text-slate-500 mx-auto" />
                      <div className="text-sm font-bold text-white">
                        Strike Unit 03 Quarters Empty
                      </div>
                      <p className="text-xs text-slate-400 max-w-md mx-auto">
                        Deploy into Stage 1-1 to report to your commanding officer and activate
                        Squad Assist links.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {unlockedSquadIds.map((charId) => {
                        const profile = worldLore.characters.find((c) => c.id === charId);
                        const bondState = save.squadBonds[charId];
                        if (!profile || !bondState?.unlocked) return null;

                        const isSelectedAssist = save.activeAssistId === charId;
                        const rankInfo = getBondRankInfo(bondState.bondLevel);
                        const reqPts = getBondPointsForNextLevel(bondState.bondLevel);
                        const bondPct =
                          bondState.bondLevel >= MAX_BOND_LEVEL
                            ? 100
                            : Math.round((bondState.bondPoints / Math.max(1, reqPts)) * 100);
                        const canTalkToday = bondState.lastTalkDateKey !== todayKey;
                        const nextMilestone = BOND_MILESTONES.find(
                          (m) => m.level > bondState.bondLevel
                        );
                        const assistCdSec = (getAssistCooldownMs(bondState.bondLevel) / 1000).toFixed(
                          1
                        );
                        const assistActiveSec = (
                          getAssistActiveDurationMs(bondState.bondLevel) / 1000
                        ).toFixed(1);
                        const sqStats = computeSquadMemberStats(save, charId);
                        const casualArt = profile.casualImageId ?? profile.imageId;

                        return (
                          <div
                            key={charId}
                            className={`p-4 rounded-2xl border space-y-3 ${
                              isSelectedAssist
                                ? 'bg-[#151A25] border-amber-400/55'
                                : 'bg-[#131720] border-white/10'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                              <div className="flex items-start gap-3 min-w-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    openDossierModal({
                                      name: profile.name,
                                      role: `${profile.role} · Off-Duty`,
                                      imageId: casualArt,
                                      details: profile.details,
                                    })
                                  }
                                  className="w-16 h-20 rounded-xl overflow-hidden shrink-0 border border-white/15 cursor-pointer"
                                >
                                  <DossierArtwork
                                    imageId={casualArt}
                                    alt={profile.name}
                                    className="w-full h-full"
                                    objectTop
                                  />
                                </button>

                                <div className="min-w-0 space-y-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-bold text-white text-sm">
                                      {profile.name}
                                    </span>
                                    <span className="text-[11px] font-mono text-sky-300 font-semibold">
                                      Bond Lv.{bondState.bondLevel}/{MAX_BOND_LEVEL} ·{' '}
                                      {rankInfo.title}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-amber-300 font-medium">
                                    {charId === 'isabella_brooks'
                                      ? `Fire · Crimson Katana Cleave + ${assistActiveSec}s Field · ${assistCdSec}s CD · x${sqStats.assistDamageMult}`
                                      : `Wind · Twin-Longsword Cyclone + ${assistActiveSec}s Field · ${assistCdSec}s CD · x${sqStats.assistDamageMult}`}
                                  </div>
                                  <div className="text-[11px] font-mono text-emerald-300">
                                    Squad PWR +{sqStats.powerRating}
                                    {save.squadAwakened
                                      ? ` · +${(bondState.bondLevel * 0.25).toFixed(2)} CR/min Patrol`
                                      : ''}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleTalkSquad(charId)}
                                  disabled={!canTalkToday}
                                  className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                                    canTalkToday
                                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer'
                                      : 'bg-white/5 text-slate-500 border border-white/8 cursor-not-allowed'
                                  }`}
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                  <span>{canTalkToday ? 'Talk (+3)' : 'Talked'}</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={isSelectedAssist}
                                  onClick={() => handleSelectActiveAssist(charId)}
                                  className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                                    isSelectedAssist
                                      ? 'bg-amber-500/20 text-amber-300 border border-amber-400/50'
                                      : 'cut-btn-gold font-tactical uppercase tracking-[0.12em] font-bold cursor-pointer'
                                  }`}
                                >
                                  {isSelectedAssist && <Check className="w-3.5 h-3.5" />}
                                  <span>{isSelectedAssist ? 'Active' : 'Set Active'}</span>
                                </button>
                              </div>
                            </div>

                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                                <span>
                                  {nextMilestone
                                    ? `Next Milestone Lv.${nextMilestone.level}: ${nextMilestone.title}`
                                    : 'Max Bond Reached'}
                                </span>
                                <span>
                                  {bondState.bondLevel >= MAX_BOND_LEVEL
                                    ? 'MAX'
                                    : `${bondState.bondPoints} / ${reqPts} XP`}
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className="h-full bg-rose-400 transition-all duration-300"
                                  style={{ width: `${bondPct}%` }}
                                />
                              </div>
                            </div>

                            {ownedGiftEntries.length > 0 && (
                              <div className="pt-2 border-t border-white/8 flex items-center gap-2 flex-wrap">
                                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                                  <Gift className="w-3 h-3 text-rose-400" />
                                  <span>Give Gift:</span>
                                </span>
                                {ownedGiftEntries.map((g) => {
                                  const qty = save.giftInventory[g.id] ?? 0;
                                  const isFav = g.favoriteFor === 'all' || g.favoriteFor === charId;
                                  return (
                                    <button
                                      key={g.id}
                                      type="button"
                                      onClick={() => handleGiveGift(charId, g.id)}
                                      className="min-h-[36px] px-3 py-1 rounded-lg bg-[#0B0D12] hover:bg-rose-950/40 border border-white/15 hover:border-rose-400/60 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer"
                                    >
                                      <span>{g.name}</span>
                                      {isFav && <span className="text-amber-400">★</span>}
                                      <span className="font-mono text-sky-300">x{qty}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* BASE DRILL-DOWN 3: Gift Shop */}
              {baseView === 'marketplace' && (
                <div className="space-y-4">
                  <DrillDownHeader
                    backLabel="Base"
                    title="HELION Gift Shop"
                    subtitle="Deepen Squad Bonds (Lv. 1–100) and shorten Assist cooldowns"
                    onBack={() => setBaseView('menu')}
                    rightSlot={
                      <span className="text-sm font-mono font-bold tabular-nums text-amber-400">
                        {save.credits} CR
                      </span>
                    }
                  />

                  {squadFeedback && (
                    <div className="p-3 rounded-xl bg-sky-500/15 border border-sky-400/40 text-xs text-sky-100 flex items-center justify-between gap-2">
                      <span>{squadFeedback}</span>
                      <button
                        type="button"
                        onClick={() => setSquadFeedback(null)}
                        className="text-slate-300 hover:text-white cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {unlockedSquadIds.length > 0 && (
                    <div className="flex items-center gap-2 flex-wrap px-1">
                      <span className="text-xs text-slate-400">Quick-Gift Target:</span>
                      {unlockedSquadIds.map((sqId) => (
                        <button
                          key={sqId}
                          type="button"
                          onClick={() => {
                            audioFx.uiClick();
                            setGiftTargetId(sqId);
                          }}
                          className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                            giftTargetId === sqId
                              ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                              : 'bg-[#131720] border-white/10 text-slate-300'
                          }`}
                        >
                          {sqId === 'elena_voss' ? 'Elena Voss' : 'Isabella Brooks'}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {GIFT_SHOP_CATALOG.map((gift) => {
                      const ownedCount = save.giftInventory[gift.id] ?? 0;
                      const canBuy = save.credits >= gift.costCr;
                      const canGiveDirect =
                        ownedCount > 0 && Boolean(save.squadBonds[giftTargetId]?.unlocked);

                      const favLabel =
                        gift.favoriteFor === 'all'
                          ? ' · Favorite of Senior Operatives'
                          : gift.favoriteFor === 'isabella_brooks' &&
                            save.squadBonds.isabella_brooks?.unlocked
                          ? ' · Favorite of Isabella'
                          : gift.favoriteFor === 'elena_voss' &&
                            save.squadBonds.elena_voss?.unlocked
                          ? ' · Favorite of Elena'
                          : '';

                      return (
                        <div
                          key={gift.id}
                          className="p-4 cut-panel flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-white">{gift.name}</span>
                              {ownedCount > 0 && (
                                <span className="text-[11px] font-mono text-sky-300">
                                  Owned: {ownedCount}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-400">
                              {gift.description}
                              {favLabel && <span className="text-amber-300">{favLabel}</span>}
                            </p>
                            <div className="text-[11px] font-mono text-rose-300">
                              +{gift.baseBondPoints} Bond XP (+{gift.favoriteBonusPoints} if
                              Favorite)
                            </div>
                          </div>

                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              disabled={!canBuy}
                              onClick={() => handleBuyGift(gift.id)}
                              className={`flex-1 min-h-[42px] px-3 rounded-xl text-xs font-bold ${
                                canBuy
                                  ? 'cut-btn-gold font-tactical uppercase tracking-[0.12em] cursor-pointer'
                                  : 'bg-white/5 text-slate-500 border border-white/8 cursor-not-allowed'
                              }`}
                            >
                              Buy · {gift.costCr} CR
                            </button>

                            {canGiveDirect && (
                              <button
                                type="button"
                                onClick={() => handleGiveGift(giftTargetId, gift.id)}
                                className="min-h-[42px] px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-xs font-semibold text-rose-200 cursor-pointer whitespace-nowrap"
                              >
                                Gift {giftTargetId === 'elena_voss' ? 'Elena' : 'Isabella'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 4: AURA CODEX (Clean 6-Tile Archive Directory + Drill-Down)*/}
          {/* ============================================================== */}
          {activeTab === 'aura' && (
            <div className="space-y-4">
              {/* CODEX DIRECTORY MENU */}
              {auraView === 'menu' && (
                <>
                  <div className="px-1">
                    <h2 className="text-lg font-bold text-white font-display">AURA Archive</h2>
                    <p className="text-xs text-slate-400">
                      Select an archive category to inspect intel, bestiary scans, or combat
                      fusions.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(
                      [
                        {
                          id: 'hostiles' as const,
                          title: 'Hostiles',
                          meta: `${scannedHostilesCount} / ${worldLore.hostiles.length} Scanned`,
                          desc: 'Weaknesses, behaviors & full artwork',
                          icon: Crosshair,
                          accent: 'text-rose-400 bg-rose-500/12 border-rose-400/30',
                          badge: notifs.auraHostiles,
                        },
                        {
                          id: 'characters' as const,
                          title: 'Characters',
                          meta: `${unlockedCharactersCount} / ${worldLore.characters.length} Profiles`,
                          desc: 'Operative dossiers & portrait viewer',
                          icon: Users,
                          accent: 'text-sky-300 bg-sky-500/12 border-sky-400/30',
                          badge: notifs.auraCharacters,
                        },
                        {
                          id: 'evolutions' as const,
                          title: 'Evolutions & Fusions',
                          meta: `${ELEMENTAL_FUSION_RECIPES.length} Fusions · ${WEAPON_EVOLUTION_RECIPES.length} Arts`,
                          desc: 'Cross-element recipes & maxed forms',
                          icon: Sparkles,
                          accent: 'text-orange-300 bg-orange-500/12 border-orange-400/30',
                          badge: 0,
                        },
                        {
                          id: 'files' as const,
                          title: 'World Files',
                          meta: `${unlockedFilesCount} / ${worldLore.codexEntries.length} Decrypted`,
                          desc: 'Eden anomalies & living intel logs',
                          icon: FileText,
                          accent: 'text-emerald-300 bg-emerald-500/12 border-emerald-400/30',
                          badge: notifs.auraFiles,
                        },
                        {
                          id: 'clearance' as const,
                          title: 'HELION Clearance',
                          meta: `Rank ${save.rank} · ${rankProgress.progressPct}%`,
                          desc: 'Promotion ladder & permanent stat perks',
                          icon: Award,
                          accent: 'text-amber-300 bg-amber-500/12 border-amber-400/30',
                          badge: 0,
                        },
                        {
                          id: 'stories' as const,
                          title: 'Story Archive',
                          meta: `${unlockedStoriesCount} / ${storiesCatalog.length} Scenes`,
                          desc: 'Replay unlocked comic briefings',
                          icon: BookOpen,
                          accent: 'text-indigo-300 bg-indigo-500/12 border-indigo-400/30',
                          badge: 0,
                        },
                      ] as const
                    ).map((cat) => {
                      const Icon = cat.icon;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => handleOpenAuraSection(cat.id)}
                          className="min-h-[88px] p-4 cut-btn-dark hover:border-sky-400/45 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div
                              className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${cat.accent}`}
                            >
                              <Icon className="w-5 h-5" />
                            </div>
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-white truncate">
                                  {cat.title}
                                </span>
                                <NotifBadge count={cat.badge} />
                              </div>
                              <div className="text-[11px] font-mono tabular-nums text-sky-300">
                                {cat.meta}
                              </div>
                              <div className="text-xs text-slate-400 truncate">{cat.desc}</div>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                        </button>
                      );
                    })}
                  </div>

                  {/* Understated Save Data Controls */}
                  <div className="cut-panel p-4 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-400">Local Save Data</span>
                    {!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-semibold text-red-300 flex items-center gap-2 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Reset Progress</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmReset(false);
                            onResetProgress();
                          }}
                          className="min-h-[42px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white cursor-pointer"
                        >
                          Confirm Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="min-h-[42px] px-3 py-2 rounded-xl bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* CODEX 1: Characters */}
              {auraView === 'characters' && (
                <div className="space-y-4">
                  <DrillDownHeader
                    backLabel="Codex"
                    title="Characters"
                    subtitle="Tap any profile to open full portrait view (Eye icon hides text)"
                    onBack={() => setAuraView('menu')}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {worldLore.characters.map((char) => {
                      const unlocked = isCharacterProfileUnlocked(save, char);
                      if (!unlocked) {
                        return (
                          <div
                            key={char.id}
                            className="p-3.5 rounded-2xl bg-[#131720]/55 border border-white/6 flex items-center gap-3 opacity-80"
                          >
                            <div className="w-12 h-14 cut-panel-subtle flex items-center justify-center shrink-0">
                              <Lock className="w-4 h-4 text-slate-500" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-slate-500">Unmet Contact</div>
                              <div className="text-sm font-semibold text-slate-300">
                                Classified Record
                              </div>
                              <div className="text-xs text-slate-500">
                                Encounter during deployment to unlock
                              </div>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <button
                          key={char.id}
                          type="button"
                          onClick={() =>
                            openDossierModal({
                              name: char.name,
                              role: char.role,
                              imageId: char.imageId,
                              details: char.details,
                            })
                          }
                          className="p-3.5 cut-btn-dark hover:border-sky-400/50 text-left flex items-center gap-3 transition-colors cursor-pointer"
                        >
                          <div className="w-14 h-16 rounded-xl overflow-hidden shrink-0 border border-white/10">
                            <DossierArtwork
                              imageId={char.imageId}
                              alt={char.name}
                              className="w-full h-full"
                              objectTop
                            />
                          </div>
                          <div className="flex-1 min-w-0 space-y-0.5">
                            <div className="text-[11px] text-sky-300 font-medium truncate">
                              {char.role}
                            </div>
                            <div className="text-sm font-bold text-white truncate">{char.name}</div>
                            <p className="text-xs text-slate-400 line-clamp-2">{char.summary}</p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* CODEX 2: Hostiles (Bestiary) */}
              {auraView === 'hostiles' && (
                <div className="space-y-4">
                  <DrillDownHeader
                    backLabel="Codex"
                    title="Hostile Entities"
                    subtitle="Tap any scanned entity for full artwork, weakness & behavior"
                    onBack={() => setAuraView('menu')}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {worldLore.hostiles.map((entry) => {
                      const unlocked = isBestiaryEntryUnlocked(save, entry.id);
                      const defeatCount = save.enemyKills?.[entry.id] ?? 0;

                      if (!unlocked) {
                        return (
                          <div
                            key={entry.id}
                            className="p-4 rounded-2xl bg-[#131720]/55 border border-white/6 flex items-center gap-3.5 opacity-80"
                          >
                            <div className="w-16 h-16 cut-panel-subtle flex items-center justify-center shrink-0">
                              <Lock className="w-4 h-4 text-slate-500" />
                            </div>
                            <div className="min-w-0 space-y-0.5">
                              <div className="text-[11px] font-medium text-slate-500">
                                {entry.threatTier}
                              </div>
                              <div className="text-sm font-semibold text-slate-300">
                                Unscanned Hostile
                              </div>
                              <div className="text-xs text-slate-500">
                                Defeat in Rift combat to log scan
                              </div>
                            </div>
                          </div>
                        );
                      }

                      const tierColor =
                        entry.threatTier === 'Chapter Boss'
                          ? 'text-rose-400'
                          : entry.threatTier === 'Elite Vanguard'
                          ? 'text-amber-400'
                          : 'text-sky-300';

                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() =>
                            openDossierModal({
                              name: entry.name,
                              role: `${entry.threatTier} · Weakness: ${entry.weakness} · Defeated ${defeatCount}x`,
                              imageId: entry.imageId,
                              details: entry.summary,
                              updates: [
                                {
                                  id: `${entry.id}_behavior`,
                                  label: 'Combat Behavior',
                                  text: `Combat Behavior: ${entry.behavior}`,
                                },
                              ],
                              containArt: true,
                            })
                          }
                          className="p-4 cut-btn-dark hover:border-sky-400/55 text-left transition-all cursor-pointer space-y-3"
                        >
                          <div className="flex items-start gap-3.5">
                            <div className="w-20 h-20 rounded-xl bg-gradient-to-b from-[#1A2130] to-[#0E131D] border border-white/10 flex items-center justify-center p-1.5 shrink-0">
                              <ResilientImage
                                src={getImageAsset(entry.imageId)}
                                alt={entry.name}
                                className="w-full h-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
                                fallbackLabel={entry.name}
                              />
                            </div>
                            <div className="flex-1 min-w-0 space-y-1">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className={`font-semibold ${tierColor}`}>
                                  {entry.threatTier}
                                </span>
                                <span className="font-mono tabular-nums text-slate-400">
                                  {defeatCount}x
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-bold text-white truncate">
                                  {entry.name}
                                </span>
                                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                              </div>
                              <div className="text-[11px] text-amber-300/90 font-medium">
                                Weakness · {entry.weakness}
                              </div>
                            </div>
                          </div>

                          <div className="space-y-1 pt-2 border-t border-white/8 text-xs leading-relaxed">
                            <p className="text-slate-300 line-clamp-2">{entry.summary}</p>
                            <p className="text-slate-400 line-clamp-2">
                              <span className="text-sky-300 font-medium">Behavior:</span>{' '}
                              {entry.behavior}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* CODEX 3: Evolutions & Cross-Element Fusions */}
              {auraView === 'evolutions' && (
                <div className="space-y-4">
                  <DrillDownHeader
                    backLabel="Codex"
                    title="Evolutions & Fusions"
                    subtitle="Max paired skills during a Rift run to trigger automatic fusions"
                    onBack={() => setAuraView('menu')}
                  />

                  <div className="cut-panel p-5 space-y-3">
                    <div>
                      <h3 className="text-base font-bold text-white font-display">
                        Cross-Element Fusions
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Max two compatible Elemental Arts (Lv.3 + Lv.3) in the same run.
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      {ELEMENTAL_FUSION_RECIPES.map((fusion) => {
                        const skillA = getSkillById(fusion.skillAId);
                        const skillB = getSkillById(fusion.skillBId);
                        return (
                          <div
                            key={fusion.id}
                            className="p-4 rounded-xl bg-[#0B0D12]/80 border border-orange-500/30 flex items-start gap-3"
                          >
                            <SkillIcon skillId={fusion.id} isFusion />
                            <div className="flex-1 min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="text-sm font-bold text-orange-300">
                                  {fusion.name}{' '}
                                  <span className="text-[11px] font-mono text-amber-300/90 font-normal">
                                    · {fusion.elements.join(' + ')}
                                  </span>
                                </div>
                                <div className="text-xs font-mono text-sky-300">
                                  {skillA?.name ?? fusion.skillAId} +{' '}
                                  {skillB?.name ?? fusion.skillBId}
                                </div>
                              </div>
                              <p className="text-xs text-slate-300">{fusion.bonusSummary}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="cut-panel p-5 space-y-3">
                    <div>
                      <h3 className="text-base font-bold text-white font-display">
                        Art Evolutions
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Max an active Hunter Art (Lv.4) alongside its paired passive.
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      {WEAPON_EVOLUTION_RECIPES.map((recipe) => {
                        const baseSkill = getSkillById(recipe.baseSkillId);
                        const passiveSkill = getSkillById(recipe.pairedPassiveId);
                        return (
                          <div
                            key={recipe.id}
                            className="p-4 rounded-xl bg-[#0B0D12]/80 border border-amber-500/25 flex items-start gap-3"
                          >
                            <SkillIcon
                              skillId={recipe.baseSkillId}
                              element={baseSkill?.element}
                              isEvolved
                            />
                            <div className="flex-1 min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="text-sm font-bold text-amber-300">
                                  {recipe.name}
                                </div>
                                <div className="text-xs font-mono text-sky-300">
                                  {baseSkill?.name ?? recipe.baseSkillId} (Lv.{recipe.baseMaxLevel})
                                  + {passiveSkill?.name ?? recipe.pairedPassiveId}
                                </div>
                              </div>
                              <p className="text-xs text-slate-300">{recipe.bonusSummary}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* CODEX 4: World Files */}
              {auraView === 'files' && (
                <div className="space-y-4">
                  <DrillDownHeader
                    backLabel="Codex"
                    title="World Files"
                    subtitle="Living dossiers update automatically as Chapter 1 progresses"
                    onBack={() => setAuraView('menu')}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {worldLore.codexEntries.map((entry) => {
                      const unlocked = isCodexUnlocked(entry);
                      if (!unlocked) {
                        return (
                          <div
                            key={entry.id}
                            className="p-3.5 rounded-2xl bg-[#131720]/55 border border-white/6 flex items-center gap-3 opacity-80"
                          >
                            <div className="w-12 h-12 cut-panel-subtle flex items-center justify-center shrink-0">
                              <Lock className="w-4 h-4 text-slate-500" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-slate-500">Locked File</div>
                              <div className="text-sm font-semibold text-slate-300 truncate">
                                Classified
                              </div>
                              <div className="text-xs text-slate-500 line-clamp-2">
                                {entry.unlockHint}
                              </div>
                            </div>
                          </div>
                        );
                      }

                      const unlockedUpdates = getUnlockedCodexUpdates(save, entry);
                      const isUnread = hasUnreadCodexEntry(save, entry);
                      const hasUnreadUpdate = unlockedUpdates.some(
                        (u) => !save.seenCodexIds.includes(u.id)
                      );

                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            const marked = markCodexEntrySeen(save, entry);
                            if (marked !== save) onSaveChange(marked);
                            openDossierModal({
                              name: entry.name,
                              role: entry.role,
                              imageId: entry.imageId,
                              details: entry.details,
                              updates: unlockedUpdates,
                            });
                          }}
                          className={`relative p-3.5 rounded-2xl bg-[#131720] hover:bg-[#181E2B] border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                            isUnread
                              ? 'border-rose-500/60 shadow-[0_0_16px_rgba(244,63,94,0.16)]'
                              : 'border-white/10 hover:border-sky-400/50'
                          }`}
                        >
                          <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 border border-white/10">
                            <DossierArtwork
                              imageId={entry.imageId}
                              alt={entry.name}
                              className="w-full h-full"
                              objectTop={false}
                            />
                          </div>
                          <div className="flex-1 min-w-0 space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-[11px] text-sky-300 font-medium truncate">
                                {entry.role}
                              </div>
                              {isUnread && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[9px] font-mono font-bold tracking-wide shrink-0">
                                  {hasUnreadUpdate ? 'UPDATED' : 'NEW'}
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-bold text-white truncate">
                              {entry.name}
                            </div>
                            <p className="text-xs text-slate-400 line-clamp-2">{entry.summary}</p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* CODEX 5: Clearance Ranks */}
              {auraView === 'clearance' && (
                <div className="space-y-4">
                  <DrillDownHeader
                    backLabel="Codex"
                    title="HELION Clearance"
                    subtitle="Earn Rank XP from Rift runs for permanent stat promotions"
                    onBack={() => setAuraView('menu')}
                    rightSlot={
                      <span className="text-xs font-mono tabular-nums text-sky-300 font-semibold">
                        {save.rankXp} XP
                      </span>
                    }
                  />

                  <div className="cut-panel p-5 space-y-4">
                    <div className="p-3.5 rounded-xl bg-[#0B0D12]/70 border border-white/8 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-amber-400 font-semibold">
                          Rank {save.rank} · {currentRankInfo.title}
                        </span>
                        <span className="font-mono tabular-nums text-slate-300">
                          {rankProgress.nextRank
                            ? `${save.rankXp} / ${rankProgress.nextRank.xpRequired} XP`
                            : 'Maximum Clearance'}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-sky-400 transition-all duration-300"
                          style={{ width: `${rankProgress.progressPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {unlockedRanks.map((r) => {
                        const active = r.rank === save.rank;
                        return (
                          <div
                            key={r.rank}
                            className={`p-3.5 rounded-xl border ${
                              active
                                ? 'bg-amber-500/15 border-amber-400/60 text-white'
                                : 'bg-[#0B0D12]/70 border-white/15 text-slate-200'
                            }`}
                          >
                            <div className="text-xs text-amber-400 font-medium">
                              {active ? 'Current Clearance' : 'Unlocked'}
                            </div>
                            <div className="text-base font-display font-bold mt-0.5">
                              Rank {r.rank}
                            </div>
                            <div className="text-xs text-slate-300">{r.title}</div>
                            {r.promotionBonusAtk > 0 && (
                              <div className="text-[11px] font-mono text-emerald-300 mt-1">
                                +{r.promotionBonusAtk} ATK · +{r.promotionBonusHp} HP
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {nextRank && (
                        <div className="p-3.5 rounded-xl border bg-[#0B0D12]/65 border-white/10 text-slate-300">
                          <div className="text-xs text-sky-300 font-medium">Next Promotion</div>
                          <div className="text-base font-display font-bold mt-0.5">
                            Rank {nextRank.rank}
                          </div>
                          <div className="text-xs text-slate-400">
                            Reach {nextRank.xpRequired} Rank XP
                          </div>
                          <div className="text-[11px] font-mono text-amber-300 mt-1">
                            Reward: +{nextRank.promotionBonusAtk} ATK · +{nextRank.promotionBonusHp}{' '}
                            HP
                          </div>
                        </div>
                      )}

                      {classifiedRankCount > 0 && (
                        <div className="p-3.5 rounded-xl border bg-[#0B0D12]/40 border-white/6 text-slate-500 flex flex-col justify-center">
                          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                            <Lock className="w-3.5 h-3.5" />
                            <span>+{classifiedRankCount} Classified Tiers</span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1">
                            Earn promotions to decrypt
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* CODEX 6: Story Archive */}
              {auraView === 'stories' && (
                <div className="space-y-4">
                  <DrillDownHeader
                    backLabel="Codex"
                    title="Story Archive"
                    subtitle="Replay unlocked comic briefings anytime"
                    onBack={() => setAuraView('menu')}
                  />

                  <div className="space-y-2.5">
                    {storiesCatalog.map((story) => {
                      const unlocked =
                        story.id === 'prologue' || save.seenStoryIds.includes(story.id);
                      return (
                        <div
                          key={story.id}
                          className="p-4 cut-panel flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs text-sky-300 font-medium">
                              {story.panels.length} Panels
                            </div>
                            <div className="text-sm font-semibold text-white truncate">
                              {unlocked ? story.title : 'Locked Scene'}
                            </div>
                          </div>

                          {unlocked ? (
                            <button
                              type="button"
                              onClick={() => {
                                audioFx.uiClick();
                                onPlayStory(story.id);
                              }}
                              className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-xs font-bold text-slate-950 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              <span>Replay</span>
                            </button>
                          ) : (
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 shrink-0">
                              <Lock className="w-3.5 h-3.5" />
                              <span>Chapter 1</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      {/* Anime-Style Squad Talk & Gift Visual Cut-In Modal */}
      {activeTab === 'rifts' && <PhoneScreen save={save} onSaveChange={onSaveChange} />}

      {talkCutIn && (
        <div
          onClick={() => setTalkCutIn(null)}
          className="fixed inset-0 z-50 bg-black/82 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[430px] h-[min(78vh,620px)] rounded-2xl bg-[#0B0D12] border-2 border-amber-400/60 overflow-hidden shadow-2xl flex flex-col justify-between"
          >
            <div className="absolute inset-0 bg-[#090B10]">
              <DossierArtwork
                imageId={talkCutIn.imageId}
                alt={talkCutIn.name}
                className="w-full h-full object-cover object-top"
                objectTop
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#090B10] via-[#090B10]/35 to-black/45 pointer-events-none" />
            </div>

            <div className="relative z-20 flex items-center justify-between gap-2 p-3.5">
              <span className="px-2.5 py-1 rounded-lg bg-black/65 border border-amber-400/45 text-[11px] font-mono font-bold text-amber-300">
                {talkCutIn.mood}
              </span>
              <button
                type="button"
                aria-label="Close interaction"
                onClick={() => setTalkCutIn(null)}
                className="min-w-[40px] min-h-[40px] rounded-xl bg-black/65 hover:bg-black/85 border border-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative z-20 p-5 space-y-3 bg-gradient-to-t from-[#090B10] via-[#090B10]/95 to-transparent">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <div className="text-[11px] font-mono text-sky-300">
                    Sector Zero · Bond Lv.{talkCutIn.bondLevel}
                  </div>
                  <h3 className="text-xl font-bold text-white font-display">{talkCutIn.name}</h3>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-[11px] font-mono font-bold text-emerald-300">
                  {talkCutIn.badgeText}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[#131720]/90 border border-amber-400/35 text-sm text-slate-100 leading-relaxed">
                &ldquo;{talkCutIn.quote}&rdquo;
              </div>

              <button
                type="button"
                onClick={() => {
                  audioFx.uiClick();
                  setTalkCutIn(null);
                }}
                className="w-full min-h-[46px] rounded-xl cut-btn-gold font-tactical uppercase tracking-[0.12em] font-bold text-xs cursor-pointer transition-colors"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Artwork Codex Showcase Modal with Comic-Style Eye Toggle */}
      {selectedDossier && (
        <div
          onClick={() => setSelectedDossier(null)}
          className="fixed inset-0 z-50 bg-black/88 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
        >
          <div
            onClick={(e) => {
              e.stopPropagation();
              if (dossierUiHidden) {
                audioFx.uiClick();
                setDossierUiHidden(false);
              }
            }}
            className="relative w-full max-w-[440px] h-[min(86vh,720px)] rounded-2xl bg-[#0B0D12] border border-sky-400/40 overflow-hidden shadow-2xl flex flex-col justify-between"
          >
            <div className="absolute inset-0 bg-[#090B10]">
              {selectedDossier.containArt ? (
                <div
                  className={`w-full h-full flex items-center justify-center bg-gradient-to-b from-[#171E2C] via-[#0E131D] to-[#090B10] transition-all ${
                    dossierUiHidden ? 'p-6' : 'p-8 pb-48'
                  }`}
                >
                  <ResilientImage
                    src={getImageAsset(selectedDossier.imageId)}
                    alt={selectedDossier.name}
                    className="w-full h-full object-contain drop-shadow-[0_14px_30px_rgba(0,0,0,0.85)]"
                    fallbackLabel={selectedDossier.name}
                  />
                </div>
              ) : (
                <DossierArtwork
                  imageId={selectedDossier.imageId}
                  alt={selectedDossier.name}
                  className="w-full h-full object-contain sm:object-cover object-top"
                  objectTop
                />
              )}
              {!dossierUiHidden && (
                <div className="absolute inset-0 bg-gradient-to-t from-[#090B10] via-[#090B10]/30 to-black/45 pointer-events-none" />
              )}
            </div>

            <div className="relative z-20 flex items-center justify-end gap-2 p-3">
              {!dossierUiHidden ? (
                <>
                  <button
                    type="button"
                    aria-label="Hide dossier text"
                    title="Hide text to view full artwork"
                    onClick={(e) => {
                      e.stopPropagation();
                      audioFx.uiClick();
                      setDossierUiHidden(true);
                    }}
                    className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-black/65 hover:bg-black/85 border border-white/20 flex items-center gap-1.5 text-xs font-semibold text-slate-100 cursor-pointer"
                  >
                    <EyeOff className="w-4 h-4 text-sky-300" />
                    <span>Hide Text</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Close dossier"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedDossier(null);
                    }}
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-black/65 hover:bg-black/85 border border-white/20 flex items-center justify-center text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  aria-label="Show dossier text"
                  onClick={(e) => {
                    e.stopPropagation();
                    audioFx.uiClick();
                    setDossierUiHidden(false);
                  }}
                  className="min-h-[44px] px-3 py-1.5 rounded-xl bg-black/65 hover:bg-black/85 border border-white/20 flex items-center gap-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <Eye className="w-4 h-4 text-amber-400" />
                  <span>Show Text</span>
                </button>
              )}
            </div>

            {!dossierUiHidden && (
              <div className="relative z-20 p-5 space-y-2.5 max-h-[60%] overflow-y-auto bg-gradient-to-t from-[#090B10] via-[#090B10]/94 to-transparent">
                <div className="text-xs font-medium text-sky-300">{selectedDossier.role}</div>
                <h3 className="text-xl font-bold text-white font-display">
                  {selectedDossier.name}
                </h3>
                <ul className="space-y-2.5 pt-1 text-sm text-slate-200 leading-relaxed">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-2 w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
                    <span>{selectedDossier.details}</span>
                  </li>
                  {selectedDossier.updates &&
                    selectedDossier.updates.map((upd) => (
                      <li key={upd.id} className="flex items-start gap-2.5">
                        <span className="mt-2 w-1.5 h-1.5 rounded-full bg-sky-300 shrink-0" />
                        <span>{upd.text}</span>
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tactical Settings Modal (Audio Mix + 30 FPS Battery Saver) */}
      {showSettings && (
        <div
          className="fixed inset-0 z-50 bg-black/84 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="cut-panel w-full max-w-md p-5 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="cut-panel-subtle w-9 h-9 border-[#D9A441]/45 flex items-center justify-center">
                  <Settings className="w-4 h-4 text-[#F3CA6E]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#F7F3EA] font-display tracking-wide">
                    System Settings
                  </h3>
                  <p className="text-[11px] font-tactical uppercase tracking-[0.14em] text-[#A8A298]">
                    Audio Balance &amp; Performance
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close settings"
                onClick={() => {
                  audioFx.uiClick();
                  setShowSettings(false);
                }}
                className="cut-btn-dark min-w-[40px] min-h-[40px] flex items-center justify-center text-[#EFECE6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Audio Controls */}
            <div className="cut-panel-subtle p-4 space-y-4">
              <div className="text-xs font-tactical font-bold text-[#D9A441] uppercase tracking-[0.18em]">
                Audio Mix
              </div>

              {/* Music Volume */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 text-[#EFECE6] font-medium">
                    <Music className="w-3.5 h-3.5 text-sky-400" />
                    <span>Music Volume</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono tabular-nums text-[#C7C2B8] w-9 text-right">
                      {save.musicMuted ? 'MUTE' : `${Math.round(save.musicVolume * 100)}%`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        audioFx.uiClick();
                        handleUpdateSettings({ musicMuted: !save.musicMuted, soundEnabled: true });
                      }}
                      className={`px-2.5 py-1 text-[11px] font-tactical font-bold uppercase tracking-wider border cursor-pointer transition-colors ${
                        save.musicMuted
                          ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                          : 'bg-white/5 border-white/15 text-[#EFECE6] hover:bg-white/10'
                      }`}
                    >
                      {save.musicMuted ? 'Muted' : 'Mute'}
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(save.musicVolume * 100)}
                  onChange={(e) => {
                    const val = Number(e.target.value) / 100;
                    handleUpdateSettings({ musicVolume: val, musicMuted: val === 0 ? true : false, soundEnabled: true });
                  }}
                  className="w-full accent-[#D9A441] cursor-pointer"
                />
              </div>

              {/* Combat SFX Volume */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 text-[#EFECE6] font-medium">
                    <Volume2 className="w-3.5 h-3.5 text-[#D9A441]" />
                    <span>Combat SFX &amp; Voices</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono tabular-nums text-[#C7C2B8] w-9 text-right">
                      {save.sfxMuted ? 'MUTE' : `${Math.round(save.sfxVolume * 100)}%`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const nextMuted = !save.sfxMuted;
                        handleUpdateSettings({ sfxMuted: nextMuted, soundEnabled: true });
                        if (!nextMuted) audioFx.uiClick();
                      }}
                      className={`px-2.5 py-1 text-[11px] font-tactical font-bold uppercase tracking-wider border cursor-pointer transition-colors ${
                        save.sfxMuted
                          ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                          : 'bg-white/5 border-white/15 text-[#EFECE6] hover:bg-white/10'
                      }`}
                    >
                      {save.sfxMuted ? 'Muted' : 'Mute'}
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(save.sfxVolume * 100)}
                  onChange={(e) => {
                    const val = Number(e.target.value) / 100;
                    handleUpdateSettings({ sfxVolume: val, sfxMuted: val === 0 ? true : false, soundEnabled: true });
                  }}
                  onPointerUp={() => audioFx.critHit()}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>
            </div>

            {/* Performance & Battery Saver */}
            <div className="cut-panel-subtle p-4 space-y-3">
              <div className="text-xs font-tactical font-bold text-emerald-300 uppercase tracking-[0.18em]">
                Performance
              </div>
              <button
                type="button"
                onClick={() => {
                  audioFx.uiClick();
                  handleUpdateSettings({ batterySaver: !save.batterySaver });
                }}
                className={`w-full p-3 border text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                  save.batterySaver
                    ? 'bg-emerald-500/15 border-emerald-400/55'
                    : 'bg-[#12141C] border-white/10 hover:border-white/20'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <BatteryCharging
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      save.batterySaver ? 'text-emerald-300' : 'text-[#A8A298]'
                    }`}
                  />
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-[#F7F3EA]">Battery Saver (30 FPS)</div>
                    <div className="text-[11px] text-[#A8A298] leading-snug">
                      Caps battle frame rate to 30 FPS &amp; lowers heavy VFX density to save battery.
                    </div>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 text-[11px] font-tactical font-extrabold uppercase tracking-wider shrink-0 ${
                    save.batterySaver
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-white/10 text-[#C7C2B8]'
                  }`}
                >
                  {save.batterySaver ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                audioFx.uiClick();
                setShowSettings(false);
              }}
              className="cut-btn-gold w-full min-h-[46px] font-tactical font-extrabold uppercase tracking-[0.18em] text-sm cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Thumb Navigation with Gold Top Indicator & Forged Icons */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#090A0F]/96 backdrop-blur-md border-t border-[#D9A441]/28 pb-safe">
        <div className="grid grid-cols-4 h-16">
          {(
            [
              { id: 'rifts', label: 'Rifts', icon: Compass, badge: notifs.rifts },
              { id: 'loadout', label: 'Loadout', icon: Sword, badge: notifs.loadout },
              { id: 'base', label: 'Base', icon: Shield, badge: notifs.base },
              { id: 'aura', label: 'Codex', icon: Cpu, badge: notifs.aura },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`relative min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active ? 'text-[#F3CA6E]' : 'text-[#8F897E] hover:text-[#EFECE6]'
                }`}
              >
                {active && (
                  <span className="absolute top-0 inset-x-4 h-[2px] bg-gradient-to-r from-transparent via-[#F3CA6E] to-transparent" />
                )}
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {item.badge > 0 && (
                    <span
                      className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 bg-rose-600 text-white text-[9px] font-bold font-mono flex items-center justify-center leading-none"
                      style={{
                        clipPath: 'polygon(2px 0, 100% 0, calc(100% - 2px) 100%, 0 100%)',
                      }}
                    >
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  )}
                </div>
                <span className="font-tactical font-bold uppercase tracking-[0.12em] text-[11px]">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
