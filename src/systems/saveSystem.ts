import { allChapters, getItemById, worldLore } from './contentLoader';
import type {
  AssistSquadId,
  BaseUpgradesSave,
  CharacterProfile,
  CodexEntry,
  CodexUpdate,
  ComputedHeroStats,
  DailyOpsSave,
  DamageBreakdownEntry,
  ElementalFusionRecipe,
  EvolutionStage,
  GearItem,
  GearOwnedState,
  GearSlot,
  GiftItemDefinition,
  ItemRarity,
  PlayerSaveData,
  RankTier,
  RunSummary,
  SquadBondState,
  StageDefinition,
  WeaponEvolutionRecipe,
} from '../types/game';

const STORAGE_KEY = 'subject_zero_eden_save_v1';
const CURRENT_SAVE_VERSION = 6;
const BASE_RECON_CR_PER_MIN = 1;
export const MAX_BOND_LEVEL = 100;

export const RARITY_ORDER: ItemRarity[] = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];

export const RARITY_MULTIPLIER: Record<ItemRarity, number> = {
  Common: 1.0,
  Uncommon: 1.35,
  Rare: 1.75,
  Epic: 2.3,
  Legendary: 3.1,
};

export const MERGE_COPIES_REQUIRED: Record<ItemRarity, number> = {
  Common: 2,
  Uncommon: 3,
  Rare: 4,
  Epic: 5,
  Legendary: 0,
};

export const WEAPON_EVOLUTION_RECIPES: WeaponEvolutionRecipe[] = [
  {
    id: 'crimson_halo',
    name: 'Crimson Severance',
    baseSkillId: 'orbiting_blades',
    baseMaxLevel: 4,
    pairedPassiveId: 'lethal_edge',
    bonusSummary: 'Expands to 5 astral blades that continuously shred surrounding swarms.',
  },
  {
    id: 'cataclysm_pulse',
    name: 'Cataclysmic Resonance',
    baseSkillId: 'rift_nova',
    baseMaxLevel: 4,
    pairedPassiveId: 'vital_core',
    bonusSummary: 'Massive dual-ring shockwave that blasts swarms back and restores +3 HP per detonation.',
  },
  {
    id: 'overload_storm',
    name: 'Aether Tempest',
    baseSkillId: 'neural_arc',
    baseMaxLevel: 4,
    pairedPassiveId: 'kinetic_haste',
    bonusSummary: 'Devastating lightning arcs across 7 hostiles with extended paralysis.',
  },
  {
    id: 'tempest_volley',
    name: 'Eclipse Barrage',
    baseSkillId: 'blade_fan',
    baseMaxLevel: 4,
    pairedPassiveId: 'lethal_edge',
    bonusSummary: 'Launches an 8-blade piercing energy barrage that tears through enemy lines.',
  },
];

export const ELEMENTAL_FUSION_RECIPES: ElementalFusionRecipe[] = [
  {
    id: 'magma_field',
    name: 'Magma Eruption',
    skillAId: 'ember_zone',
    skillBId: 'seismic_slam',
    elements: ['Fire', 'Earth'],
    bonusSummary: 'The ground splits into rock spikes and leaves a lava pool that keeps burning.',
  },
  {
    id: 'inferno_cyclone',
    name: 'Fire Tornado',
    skillAId: 'ember_zone',
    skillBId: 'gale_blades',
    elements: ['Fire', 'Wind'],
    bonusSummary: 'A roaming column of fire that drags foes in and sets them alight.',
  },
  {
    id: 'frost_tempest',
    name: 'Blizzard',
    skillAId: 'tidal_wave',
    skillBId: 'gale_blades',
    elements: ['Water', 'Wind'],
    bonusSummary: 'An icy whirlwind that pulls foes in and freezes them in short bursts.',
  },
  {
    id: 'quake_tsunami',
    name: 'Mudslide',
    skillAId: 'tidal_wave',
    skillBId: 'seismic_slam',
    elements: ['Water', 'Earth'],
    bonusSummary: 'A huge mud surge around you that buries, stuns and slows the whole pack.',
  },
  {
    id: 'steam_burst',
    name: 'Steam Burst',
    skillAId: 'ember_zone',
    skillBId: 'tidal_wave',
    elements: ['Fire', 'Water'],
    bonusSummary: 'A scalding cloud around you that blinds foes and shoves them back.',
  },
  {
    id: 'thunderstorm',
    name: 'Thunderstorm',
    skillAId: 'tidal_wave',
    skillBId: 'neural_arc',
    elements: ['Water', 'Wind'],
    bonusSummary: 'Lightning rains on up to six drenched foes at once and stuns them.',
  },
  {
    id: 'sandstorm',
    name: 'Sandstorm',
    skillAId: 'seismic_slam',
    skillBId: 'gale_blades',
    elements: ['Earth', 'Wind'],
    bonusSummary: 'A wide ring of grit that travels with you, grinding and slowing everything inside.',
  },
];

export const GIFT_SHOP_CATALOG: GiftItemDefinition[] = [
  {
    id: 'coffee_thermos',
    name: 'Thermal Espresso Flask',
    costCr: 35,
    baseBondPoints: 4,
    favoriteFor: 'isabella_brooks',
    favoriteBonusPoints: 3,
    description: 'Keeps patrol coffee hot through long perimeter shifts.',
  },
  {
    id: 'precision_whetstone',
    name: 'Diamond Edge Whetstone',
    costCr: 55,
    baseBondPoints: 6,
    favoriteFor: 'elena_voss',
    favoriteBonusPoints: 4,
    description: 'Fine honing stone balanced for high-grade steel katanas.',
  },
  {
    id: 'crimson_ribbon',
    name: 'Crimson Silk Hair Ribbon',
    costCr: 85,
    baseBondPoints: 10,
    favoriteFor: 'isabella_brooks',
    favoriteBonusPoints: 5,
    description: 'Woven silk ribbon built to keep long hair clear during fierce swordplay.',
  },
  {
    id: 'twin_scabbard_oil',
    name: 'Refined Blade Oil Kit',
    costCr: 85,
    baseBondPoints: 10,
    favoriteFor: 'elena_voss',
    favoriteBonusPoints: 5,
    description: 'Fine protective oil formulated for matched twin-blade scabbards.',
  },
  {
    id: 'helion_watch',
    name: 'Engraved Chrono Watch',
    costCr: 150,
    baseBondPoints: 18,
    favoriteFor: 'all',
    favoriteBonusPoints: 6,
    description: 'Precision field timepiece prized by senior Strike Unit operatives.',
  },
];

export const BOND_MILESTONES = [
  { level: 10, title: 'Trusted Flank', perk: '-6% Assist Cooldown · Companion Story Ready' },
  { level: 25, title: 'Close Confidant', perk: '-12% Assist Cooldown · Off-Duty Date Ready' },
  { level: 50, title: 'Devoted Ally', perk: '-18% Assist Cooldown · Deep Bond Ready' },
  { level: 75, title: 'Oathbound', perk: '-24% Assist Cooldown · Partner Oath Ready' },
  { level: 100, title: 'Eternal Bond', perk: '-30% Assist Cooldown · Max Bond Rank' },
];

export interface DailyOpDefinition {
  id: string;
  label: string;
  target: number;
  metric: 'clears' | 'kills' | 'actions';
  creditReward: number;
  xpReward: number;
}

export const DAILY_OPS_CATALOG: DailyOpDefinition[] = [
  {
    id: 'daily_sweep_1',
    label: 'Close 1 Rift Sector',
    target: 1,
    metric: 'clears',
    creditReward: 80,
    xpReward: 25,
  },
  {
    id: 'daily_kills_60',
    label: 'Eliminate 60 Rift Hostiles',
    target: 60,
    metric: 'kills',
    creditReward: 100,
    xpReward: 30,
  },
  {
    id: 'daily_action_1',
    label: 'Upgrade Base, Gift, or Merge Gear',
    target: 1,
    metric: 'actions',
    creditReward: 70,
    xpReward: 20,
  },
];

export function getTodayDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function createFreshDailyOps(): DailyOpsSave {
  return {
    dateKey: getTodayDateKey(),
    kills: 0,
    clears: 0,
    actions: 0,
    claimedIds: [],
  };
}

export function getBondPointsForNextLevel(level: number): number {
  if (level >= MAX_BOND_LEVEL) return 0;
  return 10 + Math.floor((Math.max(1, level) - 1) / 5) * 2;
}

export function getBondRankInfo(level: number): { title: string; cooldownReductionPct: number } {
  if (level >= 100) return { title: 'Eternal Bond', cooldownReductionPct: 30 };
  if (level >= 75) return { title: 'Oathbound', cooldownReductionPct: 24 };
  if (level >= 50) return { title: 'Devoted Ally', cooldownReductionPct: 18 };
  if (level >= 25) return { title: 'Close Confidant', cooldownReductionPct: 12 };
  if (level >= 10) return { title: 'Trusted Flank', cooldownReductionPct: 6 };
  return { title: 'Squad Partner', cooldownReductionPct: 0 };
}

export function getAssistCooldownMs(bondLevel: number): number {
  const { cooldownReductionPct } = getBondRankInfo(bondLevel);
  return Math.round(36000 * (1 - cooldownReductionPct / 100));
}

export function getAssistActiveDurationMs(bondLevel: number): number {
  // Base 9.5s battlefield Tag-In combat duration + 0.2s per Bond Level above 1 (max 13.5s)
  return Math.min(13500, 9500 + Math.max(0, bondLevel - 1) * 200);
}

/** Records a phone reply once and grants its bond points. */
export function answerPhoneMessage(
  save: PlayerSaveData,
  convId: string,
  charId: string,
  replyIndex: number,
  bond: number
): PlayerSaveData {
  const state = save.squadBonds[charId];
  if (!state || save.phoneReplies?.[convId] !== undefined) return save;
  const next: PlayerSaveData = {
    ...save,
    phoneReplies: { ...save.phoneReplies, [convId]: replyIndex },
    squadBonds: { ...save.squadBonds, [charId]: applyBondPoints(state, bond).next },
  };
  persistSaveData(next);
  return next;
}

function applyBondPoints(
  state: SquadBondState,
  pointsToAdd: number
): { next: SquadBondState; leveledUp: boolean } {
  let level = Math.max(1, Math.min(MAX_BOND_LEVEL, state.bondLevel));
  let points = Math.max(0, state.bondPoints) + Math.max(0, pointsToAdd);
  let leveledUp = false;

  while (level < MAX_BOND_LEVEL) {
    const req = getBondPointsForNextLevel(level);
    if (points < req) break;
    points -= req;
    level += 1;
    leveledUp = true;
  }

  if (level >= MAX_BOND_LEVEL) {
    level = MAX_BOND_LEVEL;
    points = 0;
  }

  return {
    next: {
      ...state,
      bondLevel: level,
      bondPoints: points,
    },
    leveledUp,
  };
}

export function createInitialSave(): PlayerSaveData {
  // Seed Recon timestamp 5 minutes back so a starter slow-drip income sample appears in Base
  const initialReconStart = Date.now() - 5 * 60 * 1000;
  return {
    saveVersion: CURRENT_SAVE_VERSION,
    playerName: '',
    prologueCompleted: false,
    seenStoryIds: [],
    rank: 'F',
    rankXp: 0,
    evolution: 'Subject Zero',
    credits: 80,
    lastReconTimestamp: initialReconStart,
    autoStats: {
      attack: 15,
      maxHp: 105,
      speedPct: 0,
    },
    baseUpgrades: {
      combatTraining: 0,
      vitalityChamber: 0,
      kineticRelay: 0,
    },
    inventoryItemIds: ['porter_daggers'],
    gearProgress: {
      porter_daggers: { rarity: 'Common', copies: 1 },
    },
    equipped: {
      weapon: 'porter_daggers',
      armor: null,
      relic: null,
    },
    squadEquipped: {
      isabella_brooks: { weapon: null, armor: null, relic: null },
      elena_voss: { weapon: null, armor: null, relic: null },
    },
    stages: {},
    claimedMilestones: [],
    squadAwakened: false,
    activeAssistId: 'isabella_brooks',
    squadBonds: {
      isabella_brooks: { unlocked: false, bondLevel: 1, bondPoints: 0 },
      elena_voss: { unlocked: false, bondLevel: 1, bondPoints: 0 },
    },
    giftInventory: {},
    seenGearIds: ['porter_daggers'],
    seenCharacterIds: ['evelyn_walker', 'adam_walker'],
    seenCodexIds: ['helion', 'genesis', 'adams_service_tag', 'aura'],
    seenBestiaryIds: [],
    enemyKills: {},
    dailyOps: createFreshDailyOps(),
    soundEnabled: true,
    musicVolume: 0.44,
    sfxVolume: 0.96,
    musicMuted: false,
    sfxMuted: false,
    batterySaver: false,
  };
}

function migrateGearProgress(
  inventoryIds: string[],
  existingProgress?: Record<string, GearOwnedState>
): Record<string, GearOwnedState> {
  const result: Record<string, GearOwnedState> = { ...(existingProgress ?? {}) };
  for (const id of inventoryIds) {
    if (!result[id]) {
      const item = getItemById(id);
      result[id] = {
        rarity: item?.rarity ?? 'Common',
        copies: 1,
      };
    }
  }
  return result;
}

export function loadSaveData(): PlayerSaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw) as Partial<PlayerSaveData>;
    const base = createInitialSave();
    const stages = parsed.stages ?? {};
    const clearedFallback = Object.values(stages).filter((r) => r.cleared).length;
    const rankXp = typeof parsed.rankXp === 'number' ? parsed.rankXp : clearedFallback * 120;
    const derived = deriveRankAndEvolution(rankXp);

    const inventoryItemIds = Array.isArray(parsed.inventoryItemIds)
      ? parsed.inventoryItemIds
      : base.inventoryItemIds;

    const gearProgress = migrateGearProgress(inventoryItemIds, parsed.gearProgress);

    const stage1Cleared = Boolean(stages['1-1']?.cleared);
    const stage10Cleared = Boolean(stages['1-10']?.cleared);
    const squadAwakened = Boolean(parsed.squadAwakened || stage10Cleared);
    const seenStoryIds = Array.isArray(parsed.seenStoryIds)
      ? parsed.seenStoryIds
      : parsed.prologueCompleted
      ? ['prologue']
      : [];

    const prevIsa = parsed.squadBonds?.isabella_brooks;
    const prevElena = parsed.squadBonds?.elena_voss;
    const isaUnlocked = Boolean(
      seenStoryIds.includes('briefing_1_1') || stage1Cleared
    );

    const squadBonds: Record<string, SquadBondState> = {
      isabella_brooks: {
        unlocked: isaUnlocked,
        bondLevel: Math.max(1, Math.min(MAX_BOND_LEVEL, prevIsa?.bondLevel ?? 1)),
        bondPoints: Math.max(0, prevIsa?.bondPoints ?? 0),
        lastTalkDateKey: prevIsa?.lastTalkDateKey,
      },
      elena_voss: {
        unlocked: Boolean(prevElena?.unlocked || stage10Cleared),
        bondLevel: Math.max(1, Math.min(MAX_BOND_LEVEL, prevElena?.bondLevel ?? 1)),
        bondPoints: Math.max(0, prevElena?.bondPoints ?? 0),
        lastTalkDateKey: prevElena?.lastTalkDateKey,
      },
    };

    const activeAssistId: AssistSquadId =
      parsed.activeAssistId === 'elena_voss' && squadBonds.elena_voss.unlocked
        ? 'elena_voss'
        : 'isabella_brooks';

    const equipped: Record<GearSlot, string | null> = {
      ...base.equipped,
      ...(parsed.equipped ?? {}),
    };

    const usedIds = new Set<string>(
      Object.values(equipped).filter((id): id is string => Boolean(id))
    );

    const cleanSquadSlots = (
      rawSlots?: Partial<Record<GearSlot, string | null>>
    ): Record<GearSlot, string | null> => {
      const nextSlots: Record<GearSlot, string | null> = {
        weapon: null,
        armor: null,
        relic: null,
      };
      (['weapon', 'armor', 'relic'] as GearSlot[]).forEach((slot) => {
        const candidate = rawSlots?.[slot] ?? null;
        if (candidate && inventoryItemIds.includes(candidate) && !usedIds.has(candidate)) {
          nextSlots[slot] = candidate;
          usedIds.add(candidate);
        }
      });
      return nextSlots;
    };

    const squadEquipped: Record<AssistSquadId, Record<GearSlot, string | null>> = {
      isabella_brooks: cleanSquadSlots(parsed.squadEquipped?.isabella_brooks),
      elena_voss: cleanSquadSlots(parsed.squadEquipped?.elena_voss),
    };

    const todayKey = getTodayDateKey();
    const dailyOps =
      parsed.dailyOps && parsed.dailyOps.dateKey === todayKey
        ? parsed.dailyOps
        : createFreshDailyOps();

    return {
      ...base,
      ...parsed,
      saveVersion: CURRENT_SAVE_VERSION,
      rankXp,
      rank: derived.rank,
      evolution: derived.evolution,
      autoStats: { ...base.autoStats, ...(parsed.autoStats ?? {}) },
      baseUpgrades: { ...base.baseUpgrades, ...(parsed.baseUpgrades ?? {}) },
      equipped,
      squadEquipped,
      stages,
      seenStoryIds,
      lastReconTimestamp:
        typeof parsed.lastReconTimestamp === 'number'
          ? parsed.lastReconTimestamp
          : base.lastReconTimestamp,
      inventoryItemIds,
      gearProgress,
      claimedMilestones: Array.isArray(parsed.claimedMilestones)
        ? parsed.claimedMilestones
        : [],
      squadAwakened,
      activeAssistId,
      squadBonds,
      giftInventory: parsed.giftInventory ?? {},
      seenGearIds: Array.isArray(parsed.seenGearIds) ? parsed.seenGearIds : inventoryItemIds,
      seenCharacterIds: Array.isArray(parsed.seenCharacterIds)
        ? parsed.seenCharacterIds
        : base.seenCharacterIds,
      seenCodexIds: Array.isArray(parsed.seenCodexIds) ? parsed.seenCodexIds : base.seenCodexIds,
      seenBestiaryIds: Array.isArray(parsed.seenBestiaryIds) ? parsed.seenBestiaryIds : [],
      enemyKills: parsed.enemyKills && typeof parsed.enemyKills === 'object' ? parsed.enemyKills : {},
      dailyOps,
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.musicVolume))
          : base.musicVolume,
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.sfxVolume))
          : base.sfxVolume,
      musicMuted: typeof parsed.musicMuted === 'boolean' ? parsed.musicMuted : base.musicMuted,
      sfxMuted: typeof parsed.sfxMuted === 'boolean' ? parsed.sfxMuted : base.sfxMuted,
      batterySaver: typeof parsed.batterySaver === 'boolean' ? parsed.batterySaver : base.batterySaver,
    };
  } catch {
    return createInitialSave();
  }
}

export function persistSaveData(save: PlayerSaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetSaveData(): PlayerSaveData {
  const fresh = createInitialSave();
  persistSaveData(fresh);
  return fresh;
}

export function getUnlockedMapMergeCap(save: PlayerSaveData): ItemRarity {
  const highestChapterCleared = Object.entries(save.stages)
    .filter(([, rec]) => rec.cleared)
    .reduce((maxCh, [id]) => {
      const chNum = Number(id.split('-')[0]) || 1;
      return Math.max(maxCh, chNum);
    }, 1);

  if (highestChapterCleared >= 8) return 'Legendary';
  if (highestChapterCleared >= 4) return 'Epic';
  return 'Rare';
}

export function getNextRarity(current: ItemRarity): ItemRarity | null {
  const idx = RARITY_ORDER.indexOf(current);
  if (idx < 0 || idx >= RARITY_ORDER.length - 1) return null;
  return RARITY_ORDER[idx + 1];
}

export function getEffectiveItemStats(
  item: GearItem,
  save: PlayerSaveData
): {
  rarity: ItemRarity;
  copies: number;
  attackBonus: number;
  hpBonus: number;
  speedBonusPct: number;
  critBonusPct: number;
} {
  const state = save.gearProgress[item.id];
  const rarity = state?.rarity ?? item.rarity;
  const copies = state?.copies ?? 1;
  const baseMult = RARITY_MULTIPLIER[item.rarity] ?? 1;
  const currentMult = RARITY_MULTIPLIER[rarity] ?? 1;
  const scale = currentMult / baseMult;

  return {
    rarity,
    copies,
    attackBonus: Math.round(item.attackBonus * scale),
    hpBonus: Math.round(item.hpBonus * scale),
    speedBonusPct: Math.round(item.speedBonusPct * scale),
    critBonusPct: Math.round(item.critBonusPct * scale),
  };
}

export function canMergeGear(save: PlayerSaveData, itemId: string): {
  canMerge: boolean;
  reason?: string;
  nextRarity: ItemRarity | null;
  requiredCopies: number;
  creditCost: number;
  cappedByWorldMap: boolean;
} {
  const item = getItemById(itemId);
  const owned = save.gearProgress[itemId];
  if (!item || !owned) {
    return {
      canMerge: false,
      reason: 'Not owned',
      nextRarity: null,
      requiredCopies: 0,
      creditCost: 0,
      cappedByWorldMap: false,
    };
  }
  const nextRarity = getNextRarity(owned.rarity);
  if (!nextRarity) {
    return {
      canMerge: false,
      reason: 'Max Legendary Tier',
      nextRarity: null,
      requiredCopies: 0,
      creditCost: 0,
      cappedByWorldMap: false,
    };
  }

  const worldCap = getUnlockedMapMergeCap(save);
  const nextIdx = RARITY_ORDER.indexOf(nextRarity);
  const capIdx = RARITY_ORDER.indexOf(worldCap);
  const cappedByWorldMap = nextIdx > capIdx;

  const requiredCopies = MERGE_COPIES_REQUIRED[owned.rarity];
  const creditCost =
    nextRarity === 'Uncommon'
      ? 60
      : nextRarity === 'Rare'
      ? 140
      : nextRarity === 'Epic'
      ? 320
      : 700;

  if (cappedByWorldMap) {
    return {
      canMerge: false,
      reason: nextRarity === 'Epic' ? 'Unlocks in Map 4' : 'Unlocks in Map 8',
      nextRarity,
      requiredCopies,
      creditCost,
      cappedByWorldMap: true,
    };
  }

  if (owned.copies < requiredCopies) {
    return {
      canMerge: false,
      reason: `Need ${requiredCopies - owned.copies} more copies`,
      nextRarity,
      requiredCopies,
      creditCost,
      cappedByWorldMap: false,
    };
  }

  if (save.credits < creditCost) {
    return {
      canMerge: false,
      reason: `Need ${creditCost} CR`,
      nextRarity,
      requiredCopies,
      creditCost,
      cappedByWorldMap: false,
    };
  }

  return {
    canMerge: true,
    nextRarity,
    requiredCopies,
    creditCost,
    cappedByWorldMap: false,
  };
}

export function mergeGearItem(save: PlayerSaveData, itemId: string): PlayerSaveData {
  const check = canMergeGear(save, itemId);
  if (!check.canMerge || !check.nextRarity) return save;
  const owned = save.gearProgress[itemId];
  if (!owned) return save;

  const today = getTodayDateKey();
  const baseDaily = save.dailyOps.dateKey === today ? save.dailyOps : createFreshDailyOps();

  const next: PlayerSaveData = {
    ...save,
    credits: save.credits - check.creditCost,
    gearProgress: {
      ...save.gearProgress,
      [itemId]: {
        rarity: check.nextRarity,
        copies: Math.max(1, owned.copies - (check.requiredCopies - 1)),
      },
    },
    dailyOps: {
      ...baseDaily,
      actions: baseDaily.actions + 1,
    },
  };
  persistSaveData(next);
  return next;
}

export function getPassiveCreditsPerMinute(save: PlayerSaveData): number {
  if (!save.squadAwakened) return BASE_RECON_CR_PER_MIN;
  let bonus = 0;
  for (const state of Object.values(save.squadBonds)) {
    if (state.unlocked) {
      bonus += state.bondLevel * 0.25;
    }
  }
  return Number((BASE_RECON_CR_PER_MIN + bonus).toFixed(1));
}

export function getPendingReconCredits(save: PlayerSaveData, nowMs = Date.now()): number {
  const elapsedMin = Math.max(0, (nowMs - save.lastReconTimestamp) / 60000);
  const rate = getPassiveCreditsPerMinute(save);
  return Math.floor(elapsedMin * rate);
}

export function collectReconCache(save: PlayerSaveData, nowMs = Date.now()): PlayerSaveData {
  const pending = getPendingReconCredits(save, nowMs);
  if (pending <= 0) return save;
  const next: PlayerSaveData = {
    ...save,
    credits: save.credits + pending,
    lastReconTimestamp: nowMs,
  };
  persistSaveData(next);
  return next;
}

export function setActiveAssist(save: PlayerSaveData, charId: AssistSquadId): PlayerSaveData {
  if (!save.squadBonds[charId]?.unlocked) return save;
  const next: PlayerSaveData = {
    ...save,
    activeAssistId: charId,
  };
  persistSaveData(next);
  return next;
}

export function buyGiftItem(save: PlayerSaveData, giftId: string): PlayerSaveData {
  const gift = GIFT_SHOP_CATALOG.find((g) => g.id === giftId);
  if (!gift || save.credits < gift.costCr) return save;
  const today = getTodayDateKey();
  const baseDaily = save.dailyOps.dateKey === today ? save.dailyOps : createFreshDailyOps();

  const next: PlayerSaveData = {
    ...save,
    credits: save.credits - gift.costCr,
    giftInventory: {
      ...save.giftInventory,
      [giftId]: (save.giftInventory[giftId] ?? 0) + 1,
    },
    dailyOps: {
      ...baseDaily,
      actions: baseDaily.actions + 1,
    },
  };
  persistSaveData(next);
  return next;
}

export function giveSquadGift(
  save: PlayerSaveData,
  charId: AssistSquadId,
  giftId: string
): { updatedSave: PlayerSaveData; pointsGained: number; isFavorite: boolean; leveledUp: boolean } {
  const bondState = save.squadBonds[charId];
  const gift = GIFT_SHOP_CATALOG.find((g) => g.id === giftId);
  const qty = save.giftInventory[giftId] ?? 0;

  if (!bondState?.unlocked || !gift || qty <= 0 || bondState.bondLevel >= MAX_BOND_LEVEL) {
    return { updatedSave: save, pointsGained: 0, isFavorite: false, leveledUp: false };
  }

  const isFavorite = gift.favoriteFor === 'all' || gift.favoriteFor === charId;
  const pointsGained = gift.baseBondPoints + (isFavorite ? gift.favoriteBonusPoints : 0);
  const { next: nextBond, leveledUp } = applyBondPoints(bondState, pointsGained);

  const today = getTodayDateKey();
  const baseDaily = save.dailyOps.dateKey === today ? save.dailyOps : createFreshDailyOps();

  const nextSave: PlayerSaveData = {
    ...save,
    giftInventory: {
      ...save.giftInventory,
      [giftId]: Math.max(0, qty - 1),
    },
    squadBonds: {
      ...save.squadBonds,
      [charId]: nextBond,
    },
    dailyOps: {
      ...baseDaily,
      actions: baseDaily.actions + 1,
    },
  };
  persistSaveData(nextSave);
  return { updatedSave: nextSave, pointsGained, isFavorite, leveledUp };
}

export function talkToSquadMember(
  save: PlayerSaveData,
  charId: AssistSquadId
): { updatedSave: PlayerSaveData; gainedPoints: number; leveledUp: boolean } {
  const bondState = save.squadBonds[charId];
  const today = getTodayDateKey();
  if (!bondState?.unlocked || bondState.lastTalkDateKey === today) {
    return { updatedSave: save, gainedPoints: 0, leveledUp: false };
  }

  const gainedPoints = 3;
  const { next: nextBond, leveledUp } = applyBondPoints(
    { ...bondState, lastTalkDateKey: today },
    gainedPoints
  );

  const nextSave: PlayerSaveData = {
    ...save,
    squadBonds: {
      ...save.squadBonds,
      [charId]: nextBond,
    },
  };
  persistSaveData(nextSave);
  return { updatedSave: nextSave, gainedPoints, leveledUp };
}

export function isCharacterProfileUnlocked(
  save: PlayerSaveData,
  char: CharacterProfile
): boolean {
  if (char.unlockedByDefault) return true;
  if (char.id === 'isabella_brooks') {
    return Boolean(
      save.squadBonds.isabella_brooks?.unlocked ||
        save.seenStoryIds.includes('briefing_1_1') ||
        save.stages['1-1']?.cleared
    );
  }
  if (char.id === 'elena_voss') {
    return Boolean(save.squadBonds.elena_voss?.unlocked || save.stages['1-10']?.cleared);
  }
  if (char.unlockStoryId && save.seenStoryIds.includes(char.unlockStoryId)) return true;
  return false;
}

export function markGearSeen(save: PlayerSaveData): PlayerSaveData {
  const nextSeen = Array.from(new Set([...save.seenGearIds, ...save.inventoryItemIds]));
  if (nextSeen.length === save.seenGearIds.length) return save;
  const next = { ...save, seenGearIds: nextSeen };
  persistSaveData(next);
  return next;
}

export function markCharactersSeen(save: PlayerSaveData): PlayerSaveData {
  const unlockedIds = worldLore.characters
    .filter((c) => isCharacterProfileUnlocked(save, c))
    .map((c) => c.id);

  const nextSeen = Array.from(new Set([...save.seenCharacterIds, ...unlockedIds]));
  if (nextSeen.length === save.seenCharacterIds.length) return save;
  const next = { ...save, seenCharacterIds: nextSeen };
  persistSaveData(next);
  return next;
}

export function isCodexEntryUnlocked(save: PlayerSaveData, entry: CodexEntry): boolean {
  return Boolean(
    entry.unlockedByDefault || (entry.unlockStageId && save.stages[entry.unlockStageId]?.cleared)
  );
}

export function getUnlockedCodexUpdates(save: PlayerSaveData, entry: CodexEntry): CodexUpdate[] {
  if (!entry.updates || !isCodexEntryUnlocked(save, entry)) return [];
  return entry.updates.filter(
    (upd) =>
      (upd.unlockStageId && save.stages[upd.unlockStageId]?.cleared) ||
      (upd.unlockStoryId && save.seenStoryIds.includes(upd.unlockStoryId))
  );
}

export function hasUnreadCodexEntry(save: PlayerSaveData, entry: CodexEntry): boolean {
  if (!isCodexEntryUnlocked(save, entry)) return false;
  if (!save.seenCodexIds.includes(entry.id)) return true;
  const unlockedUpdates = getUnlockedCodexUpdates(save, entry);
  return unlockedUpdates.some((upd) => !save.seenCodexIds.includes(upd.id));
}

export function markCodexEntrySeen(save: PlayerSaveData, entry: CodexEntry): PlayerSaveData {
  if (!isCodexEntryUnlocked(save, entry)) return save;
  const unlockedUpdateIds = getUnlockedCodexUpdates(save, entry).map((u) => u.id);
  const nextSeen = Array.from(new Set([...save.seenCodexIds, entry.id, ...unlockedUpdateIds]));
  if (nextSeen.length === save.seenCodexIds.length) return save;
  const next = { ...save, seenCodexIds: nextSeen };
  persistSaveData(next);
  return next;
}

export function isBestiaryEntryUnlocked(save: PlayerSaveData, hostileId: string): boolean {
  if ((save.enemyKills?.[hostileId] ?? 0) > 0) return true;
  if (hostileId === 'elena_boss' && save.stages['1-10']?.cleared) return true;
  return false;
}

export function markBestiarySeen(save: PlayerSaveData): PlayerSaveData {
  const unlockedIds = (worldLore.hostiles ?? [])
    .filter((h) => isBestiaryEntryUnlocked(save, h.id))
    .map((h) => h.id);
  const nextSeen = Array.from(new Set([...(save.seenBestiaryIds ?? []), ...unlockedIds]));
  if (nextSeen.length === (save.seenBestiaryIds ?? []).length) return save;
  const next = { ...save, seenBestiaryIds: nextSeen };
  persistSaveData(next);
  return next;
}

export function getHubNotificationCounts(save: PlayerSaveData): {
  rifts: number;
  loadout: number;
  base: number;
  aura: number;
  auraCharacters: number;
  auraFiles: number;
  auraHostiles: number;
} {
  const today = getTodayDateKey();
  const daily = save.dailyOps.dateKey === today ? save.dailyOps : createFreshDailyOps();

  const claimableOps = DAILY_OPS_CATALOG.filter(
    (op) => daily[op.metric] >= op.target && !daily.claimedIds.includes(op.id)
  ).length;

  const ch1Stars = getTotalChapterStars(save, 1);
  const claimableMilestones = (allChapters[0]?.starMilestones ?? []).filter(
    (ms) => ch1Stars >= ms.starsRequired && !save.claimedMilestones.includes(`ch1_${ms.starsRequired}`)
  ).length;

  const unseenGear = save.inventoryItemIds.filter((id) => !save.seenGearIds.includes(id)).length;
  const mergeReady = save.inventoryItemIds.filter((id) => canMergeGear(save, id).canMerge).length;

  const talkableSquad = (['isabella_brooks', 'elena_voss'] as AssistSquadId[]).filter((id) => {
    const st = save.squadBonds[id];
    return Boolean(st?.unlocked && st.lastTalkDateKey !== today);
  }).length;

  const auraCharacters = worldLore.characters.filter((c) => {
    const unlocked = isCharacterProfileUnlocked(save, c);
    return unlocked && !save.seenCharacterIds.includes(c.id);
  }).length;

  const auraFiles = worldLore.codexEntries.filter((e) => hasUnreadCodexEntry(save, e)).length;
  const auraHostiles = (worldLore.hostiles ?? []).filter(
    (h) => isBestiaryEntryUnlocked(save, h.id) && !(save.seenBestiaryIds ?? []).includes(h.id)
  ).length;

  return {
    rifts: claimableOps + claimableMilestones,
    loadout: unseenGear + mergeReady,
    base: talkableSquad,
    aura: auraCharacters + auraFiles + auraHostiles,
    auraCharacters,
    auraFiles,
    auraHostiles,
  };
}

export function getTotalChapterStars(save: PlayerSaveData, chapterNumber: number): number {
  const chapter = allChapters.find((c) => c.number === chapterNumber);
  if (!chapter) return 0;
  return chapter.stages.reduce((sum, stage) => sum + (save.stages[stage.id]?.stars ?? 0), 0);
}

export function isStageUnlocked(save: PlayerSaveData, stage: StageDefinition): boolean {
  if (!stage.playable) return false;
  if (stage.stageNumber <= 1) return true;
  const prevId = `${stage.chapter}-${stage.stageNumber - 1}`;
  return Boolean(save.stages[prevId]?.cleared);
}

export function getHighestUnlockedStage(save: PlayerSaveData): StageDefinition {
  const ch1 = allChapters[0];
  let latest = ch1.stages[0];
  for (const st of ch1.stages) {
    if (isStageUnlocked(save, st)) {
      latest = st;
    }
  }
  return latest;
}

export function deriveRankAndEvolution(rankXp: number): {
  rank: RankTier;
  evolution: EvolutionStage;
} {
  let resolvedRank: RankTier = 'F';
  for (const entry of worldLore.ranks) {
    if (rankXp >= entry.xpRequired) {
      resolvedRank = entry.rank;
    }
  }

  const rankOrder = worldLore.ranks.map((r) => r.rank);
  const currentRankIndex = rankOrder.indexOf(resolvedRank);
  let resolvedEvolution: EvolutionStage = 'Subject Zero';

  for (const evo of worldLore.evolutions) {
    const evoIndex = rankOrder.indexOf(evo.minRank);
    if (currentRankIndex >= evoIndex) {
      resolvedEvolution = evo.stage;
    }
  }

  return { rank: resolvedRank, evolution: resolvedEvolution };
}

export function getRankProgress(rankXp: number, currentRank: RankTier): {
  currentMinXp: number;
  nextRank: (typeof worldLore.ranks)[number] | null;
  progressPct: number;
} {
  const idx = worldLore.ranks.findIndex((r) => r.rank === currentRank);
  const currentEntry = worldLore.ranks[idx] ?? worldLore.ranks[0];
  const nextEntry = idx >= 0 && idx < worldLore.ranks.length - 1 ? worldLore.ranks[idx + 1] : null;
  if (!nextEntry) {
    return {
      currentMinXp: currentEntry.xpRequired,
      nextRank: null,
      progressPct: 100,
    };
  }
  const span = Math.max(1, nextEntry.xpRequired - currentEntry.xpRequired);
  const gained = Math.max(0, rankXp - currentEntry.xpRequired);
  return {
    currentMinXp: currentEntry.xpRequired,
    nextRank: nextEntry,
    progressPct: Math.min(100, Math.round((gained / span) * 100)),
  };
}

export type GearHolder = 'hero' | AssistSquadId;

export function getItemHolder(save: PlayerSaveData, itemId: string): GearHolder | null {
  if (Object.values(save.equipped).includes(itemId)) return 'hero';
  if (Object.values(save.squadEquipped?.isabella_brooks ?? {}).includes(itemId)) {
    return 'isabella_brooks';
  }
  if (Object.values(save.squadEquipped?.elena_voss ?? {}).includes(itemId)) {
    return 'elena_voss';
  }
  return null;
}

export function computeSquadMemberStats(
  save: PlayerSaveData,
  charId: AssistSquadId
): {
  attack: number;
  maxHp: number;
  critBonusPct: number;
  speedBonusPct: number;
  powerRating: number;
  assistDamageMult: number;
} {
  const bondState = save.squadBonds[charId];
  if (!bondState?.unlocked) {
    return {
      attack: 0,
      maxHp: 0,
      critBonusPct: 0,
      speedBonusPct: 0,
      powerRating: 0,
      assistDamageMult: 1,
    };
  }

  let attack = charId === 'elena_voss' ? 14 : 10;
  let maxHp = charId === 'elena_voss' ? 70 : 55;
  let critBonusPct = 0;
  let speedBonusPct = 0;
  const setCounts: Record<string, number> = {};

  const slots = save.squadEquipped?.[charId];
  if (slots) {
    (['weapon', 'armor', 'relic'] as GearSlot[]).forEach((slot) => {
      const itemId = slots[slot];
      if (!itemId) return;
      const item = getItemById(itemId);
      if (!item) return;
      const eff = getEffectiveItemStats(item, save);
      attack += eff.attackBonus;
      maxHp += eff.hpBonus;
      critBonusPct += eff.critBonusPct;
      speedBonusPct += eff.speedBonusPct;
      if (item.setId) {
        setCounts[item.setId] = (setCounts[item.setId] ?? 0) + 1;
      }
    });
  }

  if ((setCounts.vanguard_strike ?? 0) >= 2) attack = Math.round(attack * 1.1);
  if ((setCounts.kinetic_strider ?? 0) >= 2) speedBonusPct += 10;
  if ((setCounts.iron_bastion ?? 0) >= 2) maxHp += 35;
  if ((setCounts.helion_commander ?? 0) >= 2) {
    attack = Math.round(attack * 1.12);
    maxHp += 20;
  }

  const bondBonus = Math.max(0, bondState.bondLevel - 1);
  const gearContribution = Math.round(
    attack * 2.4 + maxHp * 0.28 + critBonusPct * 1.2 + speedBonusPct * 1.5
  );
  const powerRating = gearContribution + bondBonus * 4;
  const assistDamageMult = Number((1 + attack * 0.015 + bondBonus * 0.015).toFixed(2));

  return {
    attack,
    maxHp,
    critBonusPct,
    speedBonusPct,
    powerRating,
    assistDamageMult,
  };
}

export function computeHeroStats(save: PlayerSaveData): ComputedHeroStats {
  let attack = save.autoStats.attack + save.baseUpgrades.combatTraining * 2;
  let maxHp = save.autoStats.maxHp + save.baseUpgrades.vitalityChamber * 12;
  let speedPct = save.autoStats.speedPct + save.baseUpgrades.kineticRelay * 3;
  let critChance = 6;

  const setCounts: Record<string, number> = {};

  (['weapon', 'armor', 'relic'] as GearSlot[]).forEach((slot) => {
    const itemId = save.equipped[slot];
    if (!itemId) return;
    const item = getItemById(itemId);
    if (!item) return;
    const eff = getEffectiveItemStats(item, save);
    attack += eff.attackBonus;
    maxHp += eff.hpBonus;
    speedPct += eff.speedBonusPct;
    critChance += eff.critBonusPct;
    if (item.setId) {
      setCounts[item.setId] = (setCounts[item.setId] ?? 0) + 1;
    }
  });

  if ((setCounts.vanguard_strike ?? 0) >= 2) {
    attack = Math.round(attack * 1.1);
  }
  if ((setCounts.kinetic_strider ?? 0) >= 2) {
    speedPct += 10;
  }
  if ((setCounts.iron_bastion ?? 0) >= 2) {
    maxHp += 35;
  }
  if ((setCounts.helion_commander ?? 0) >= 2) {
    attack = Math.round(attack * 1.12);
    maxHp += 20;
  }

  const moveSpeed = Math.round(185 * (1 + speedPct / 100));
  const powerRating = Math.round(attack * 2.4 + maxHp * 0.28 + critChance * 1.2 + speedPct * 1.5);
  const squadPowerRating =
    computeSquadMemberStats(save, 'isabella_brooks').powerRating +
    computeSquadMemberStats(save, 'elena_voss').powerRating;
  const totalPowerRating = powerRating + squadPowerRating;
  const passiveCrPerMin = getPassiveCreditsPerMinute(save);

  return {
    maxHp,
    attack,
    moveSpeed,
    critChance,
    powerRating,
    squadPowerRating,
    totalPowerRating,
    passiveCrPerMin,
  };
}

export function getUpgradeCost(key: keyof BaseUpgradesSave, currentLevel: number): number {
  const baseCost = key === 'combatTraining' ? 65 : key === 'vitalityChamber' ? 55 : 60;
  return Math.round(baseCost * Math.pow(1.48, currentLevel));
}

export function applyBaseUpgrade(
  save: PlayerSaveData,
  key: keyof BaseUpgradesSave
): PlayerSaveData {
  const currentLevel = save.baseUpgrades[key];
  const cost = getUpgradeCost(key, currentLevel);
  if (save.credits < cost) return save;

  const today = getTodayDateKey();
  const baseDaily = save.dailyOps.dateKey === today ? save.dailyOps : createFreshDailyOps();

  const next: PlayerSaveData = {
    ...save,
    credits: save.credits - cost,
    baseUpgrades: {
      ...save.baseUpgrades,
      [key]: currentLevel + 1,
    },
    dailyOps: {
      ...baseDaily,
      actions: baseDaily.actions + 1,
    },
  };
  persistSaveData(next);
  return next;
}

export function claimDailyOperation(save: PlayerSaveData, opId: string): PlayerSaveData {
  const def = DAILY_OPS_CATALOG.find((o) => o.id === opId);
  if (!def) return save;
  const today = getTodayDateKey();
  const daily = save.dailyOps.dateKey === today ? save.dailyOps : createFreshDailyOps();
  if (daily.claimedIds.includes(opId)) return save;
  if (daily[def.metric] < def.target) return save;

  const nextRankXp = save.rankXp + def.xpReward;
  const derived = deriveRankAndEvolution(nextRankXp);
  const promo = calculatePromotionBonuses(save.rank, derived.rank);

  const next: PlayerSaveData = {
    ...save,
    credits: save.credits + def.creditReward,
    rankXp: nextRankXp,
    rank: derived.rank,
    evolution: derived.evolution,
    autoStats: {
      ...save.autoStats,
      attack: save.autoStats.attack + promo.atkBonus,
      maxHp: save.autoStats.maxHp + promo.hpBonus,
    },
    dailyOps: {
      ...daily,
      claimedIds: [...daily.claimedIds, opId],
    },
  };
  persistSaveData(next);
  return next;
}

export function equipItemForTarget(
  save: PlayerSaveData,
  target: GearHolder,
  item: GearItem
): PlayerSaveData {
  if (!save.inventoryItemIds.includes(item.id)) return save;
  if (target !== 'hero' && !save.squadBonds[target]?.unlocked) return save;

  const nextEquipped: Record<GearSlot, string | null> = { ...save.equipped };
  const nextSquadEquipped: Record<AssistSquadId, Record<GearSlot, string | null>> = {
    isabella_brooks: { ...(save.squadEquipped?.isabella_brooks ?? { weapon: null, armor: null, relic: null }) },
    elena_voss: { ...(save.squadEquipped?.elena_voss ?? { weapon: null, armor: null, relic: null }) },
  };

  // Enforce strict singular item ownership: strip item.id from whoever holds it right now
  if (nextEquipped[item.slot] === item.id) {
    nextEquipped[item.slot] = null;
  }
  if (nextSquadEquipped.isabella_brooks[item.slot] === item.id) {
    nextSquadEquipped.isabella_brooks[item.slot] = null;
  }
  if (nextSquadEquipped.elena_voss[item.slot] === item.id) {
    nextSquadEquipped.elena_voss[item.slot] = null;
  }

  if (target === 'hero') {
    nextEquipped[item.slot] = item.id;
  } else {
    nextSquadEquipped[target][item.slot] = item.id;
  }

  const next: PlayerSaveData = {
    ...save,
    equipped: nextEquipped,
    squadEquipped: nextSquadEquipped,
  };
  persistSaveData(next);
  return next;
}

export function unequipItemForTarget(
  save: PlayerSaveData,
  target: GearHolder,
  slot: GearSlot
): PlayerSaveData {
  if (target === 'hero') {
    if (!save.equipped[slot]) return save;
    const next: PlayerSaveData = {
      ...save,
      equipped: { ...save.equipped, [slot]: null },
    };
    persistSaveData(next);
    return next;
  }

  if (!save.squadEquipped?.[target]?.[slot]) return save;
  const next: PlayerSaveData = {
    ...save,
    squadEquipped: {
      ...save.squadEquipped,
      [target]: { ...save.squadEquipped[target], [slot]: null },
    },
  };
  persistSaveData(next);
  return next;
}

function calculatePromotionBonuses(prevRank: RankTier, nextRank: RankTier): {
  atkBonus: number;
  hpBonus: number;
  promoted: RankTier | null;
} {
  const order = worldLore.ranks.map((r) => r.rank);
  const prevIdx = order.indexOf(prevRank);
  const nextIdx = order.indexOf(nextRank);
  if (nextIdx <= prevIdx) {
    return { atkBonus: 0, hpBonus: 0, promoted: null };
  }
  let atkBonus = 0;
  let hpBonus = 0;
  for (let i = prevIdx + 1; i <= nextIdx; i++) {
    atkBonus += worldLore.ranks[i].promotionBonusAtk;
    hpBonus += worldLore.ranks[i].promotionBonusHp;
  }
  return { atkBonus, hpBonus, promoted: nextRank };
}

export function getRunRerollAllowance(rank: RankTier): number {
  if (rank === 'A' || rank === 'S' || rank === 'SS' || rank === 'SSS') return 4;
  if (rank === 'C' || rank === 'B') return 3;
  return 2;
}

export function applyRunOutcome(
  save: PlayerSaveData,
  stage: StageDefinition,
  outcome: {
    victory: boolean;
    elapsedSec: number;
    kills: number;
    levelReached: number;
    riftClosurePct: number;
    killsByType?: Record<string, number>;
    bonusCredits?: number;
    damageBreakdown?: DamageBreakdownEntry[];
  }
): { updatedSave: PlayerSaveData; summary: RunSummary } {
  const prevRecord = save.stages[stage.id] ?? {
    cleared: false,
    stars: 0,
    earnedObjectiveIds: [],
    bestTimeSec: null,
    clearsCount: 0,
  };

  const mergedEnemyKills: Record<string, number> = { ...(save.enemyKills ?? {}) };
  if (outcome.killsByType) {
    for (const [k, count] of Object.entries(outcome.killsByType)) {
      if (count > 0) {
        mergedEnemyKills[k] = (mergedEnemyKills[k] ?? 0) + count;
      }
    }
  }
  const bonusCrateCredits = Math.max(0, Math.round(outcome.bonusCredits ?? 0));

  const today = getTodayDateKey();
  const baseDaily = save.dailyOps.dateKey === today ? save.dailyOps : createFreshDailyOps();

  if (!outcome.victory) {
    const consolationCredits = Math.max(10, Math.round(outcome.kills * 0.8)) + bonusCrateCredits;
    const partialRankXp = Math.max(10, Math.round(outcome.riftClosurePct * 0.25));
    const nextRankXp = save.rankXp + partialRankXp;
    const derived = deriveRankAndEvolution(nextRankXp);
    const promo = calculatePromotionBonuses(save.rank, derived.rank);

    const nextSave: PlayerSaveData = {
      ...save,
      credits: save.credits + consolationCredits,
      rankXp: nextRankXp,
      rank: derived.rank,
      evolution: derived.evolution,
      autoStats: {
        ...save.autoStats,
        attack: save.autoStats.attack + promo.atkBonus,
        maxHp: save.autoStats.maxHp + promo.hpBonus,
      },
      enemyKills: mergedEnemyKills,
      dailyOps: {
        ...baseDaily,
        kills: baseDaily.kills + outcome.kills,
      },
    };
    persistSaveData(nextSave);
    return {
      updatedSave: nextSave,
      summary: {
        stageId: stage.id,
        stageCode: stage.code,
        stageName: stage.name,
        victory: false,
        elapsedSec: outcome.elapsedSec,
        kills: outcome.kills,
        levelReached: outcome.levelReached,
        riftClosurePct: outcome.riftClosurePct,
        earnedStars: 0,
        earnedObjectiveIds: [],
        newlyEarnedStars: 0,
        creditsAwarded: consolationCredits,
        rankXpGained: partialRankXp,
        promotedToRank: promo.promoted,
        autoAttackGained: promo.atkBonus,
        autoHpGained: promo.hpBonus,
        droppedItem: null,
        bonusCrateCredits,
        damageBreakdown: outcome.damageBreakdown,
      },
    };
  }

  const earnedObjectiveIds: string[] = [];
  for (const obj of stage.starObjectives) {
    if (obj.type === 'clear') {
      earnedObjectiveIds.push(obj.id);
    } else if (obj.type === 'no_death') {
      earnedObjectiveIds.push(obj.id);
    } else if (obj.type === 'reach_level' && outcome.levelReached >= (obj.targetValue ?? 4)) {
      earnedObjectiveIds.push(obj.id);
    }
  }

  const mergedObjectives = Array.from(
    new Set([...prevRecord.earnedObjectiveIds, ...earnedObjectiveIds])
  );
  const runStars = earnedObjectiveIds.length;
  const bestStars = Math.max(prevRecord.stars, mergedObjectives.length);
  const newlyEarnedStars = Math.max(0, bestStars - prevRecord.stars);

  const isFirstClear = !prevRecord.cleared;
  const starBonusCredits = newlyEarnedStars * 30;
  const rankXpGained = stage.rewards.rankXp + (isFirstClear ? stage.rewards.firstClearBonusXp : 0);
  const nextRankXp = save.rankXp + rankXpGained;
  const derived = deriveRankAndEvolution(nextRankXp);
  const promo = calculatePromotionBonuses(save.rank, derived.rank);

  const stageAtk = isFirstClear ? stage.rewards.autoAttackBonus : 0;
  const stageHp = isFirstClear ? stage.rewards.autoHpBonus : 0;
  const autoAttackGained = stageAtk + promo.atkBonus;
  const autoHpGained = stageHp + promo.hpBonus;

  let droppedItem: GearItem | null = null;
  if (isFirstClear && stage.rewards.firstClearItemId) {
    droppedItem = getItemById(stage.rewards.firstClearItemId) ?? null;
  } else if (
    stage.rewards.dropPoolItemIds.length > 0 &&
    Math.random() <= stage.rewards.dropChancePct
  ) {
    const chosenId =
      stage.rewards.dropPoolItemIds[
        Math.floor(Math.random() * stage.rewards.dropPoolItemIds.length)
      ];
    droppedItem = getItemById(chosenId) ?? null;
  }

  let nextInventory = save.inventoryItemIds;
  const nextGearProgress: Record<string, GearOwnedState> = { ...save.gearProgress };
  let droppedDuplicate = false;
  let bonusSalvageCredits = 0;

  if (droppedItem) {
    if (!nextInventory.includes(droppedItem.id)) {
      nextInventory = [...nextInventory, droppedItem.id];
      nextGearProgress[droppedItem.id] = {
        rarity: droppedItem.rarity,
        copies: 1,
      };
    } else {
      droppedDuplicate = true;
      bonusSalvageCredits = 15;
      const prevGear = nextGearProgress[droppedItem.id] ?? {
        rarity: droppedItem.rarity,
        copies: 1,
      };
      nextGearProgress[droppedItem.id] = {
        ...prevGear,
        copies: prevGear.copies + 1,
      };
    }
  }

  const creditsAwarded =
    stage.rewards.credits + starBonusCredits + bonusSalvageCredits + bonusCrateCredits;

  const updatedStages = {
    ...save.stages,
    [stage.id]: {
      cleared: true,
      stars: bestStars,
      earnedObjectiveIds: mergedObjectives,
      bestTimeSec:
        prevRecord.bestTimeSec === null
          ? outcome.elapsedSec
          : Math.min(prevRecord.bestTimeSec, outcome.elapsedSec),
      clearsCount: prevRecord.clearsCount + 1,
    },
  };

  const triggerAwakeStory =
    stage.id === '1-10' &&
    Boolean(stage.postVictoryStoryId) &&
    !save.seenStoryIds.includes(stage.postVictoryStoryId!);

  const squadAwakened = save.squadAwakened || stage.id === '1-10';
  const partnerId: AssistSquadId = save.activeAssistId ?? 'isabella_brooks';
  const bondPointsGained = 2;

  const nextSquadBonds: Record<string, SquadBondState> = {
    isabella_brooks: {
      unlocked: Boolean(
        save.squadBonds.isabella_brooks?.unlocked ||
          save.seenStoryIds.includes('briefing_1_1') ||
          stage.id === '1-1'
      ),
      bondLevel: save.squadBonds.isabella_brooks?.bondLevel ?? 1,
      bondPoints: save.squadBonds.isabella_brooks?.bondPoints ?? 0,
      lastTalkDateKey: save.squadBonds.isabella_brooks?.lastTalkDateKey,
    },
    elena_voss: {
      unlocked: Boolean(save.squadBonds.elena_voss?.unlocked || stage.id === '1-10'),
      bondLevel: save.squadBonds.elena_voss?.bondLevel ?? 1,
      bondPoints: save.squadBonds.elena_voss?.bondPoints ?? 0,
      lastTalkDateKey: save.squadBonds.elena_voss?.lastTalkDateKey,
    },
  };

  let bondLeveledUp = false;
  if (nextSquadBonds[partnerId]?.unlocked) {
    const res = applyBondPoints(nextSquadBonds[partnerId], bondPointsGained);
    nextSquadBonds[partnerId] = res.next;
    bondLeveledUp = res.leveledUp;
  }

  const finalSave: PlayerSaveData = {
    ...save,
    credits: save.credits + creditsAwarded,
    rankXp: nextRankXp,
    rank: derived.rank,
    evolution: derived.evolution,
    autoStats: {
      attack: save.autoStats.attack + autoAttackGained,
      maxHp: save.autoStats.maxHp + autoHpGained,
      speedPct: save.autoStats.speedPct + (isFirstClear && stage.rewards.autoAttackBonus > 0 ? 2 : 0),
    },
    inventoryItemIds: nextInventory,
    gearProgress: nextGearProgress,
    stages: updatedStages,
    squadAwakened,
    squadBonds: nextSquadBonds,
    enemyKills: mergedEnemyKills,
    dailyOps: {
      ...baseDaily,
      kills: baseDaily.kills + outcome.kills,
      clears: baseDaily.clears + 1,
    },
  };

  persistSaveData(finalSave);

  return {
    updatedSave: finalSave,
    summary: {
      stageId: stage.id,
      stageCode: stage.code,
      stageName: stage.name,
      victory: true,
      elapsedSec: outcome.elapsedSec,
      kills: outcome.kills,
      levelReached: outcome.levelReached,
      riftClosurePct: 100,
      earnedStars: runStars,
      earnedObjectiveIds,
      newlyEarnedStars,
      creditsAwarded,
      rankXpGained,
      promotedToRank: promo.promoted,
      autoAttackGained,
      autoHpGained,
      droppedItem,
      droppedDuplicate,
      bonusSalvageCredits,
      bonusCrateCredits,
      postVictoryStoryId: triggerAwakeStory ? stage.postVictoryStoryId : undefined,
      bondPartnerId: partnerId,
      bondPointsGained,
      bondLeveledUp,
      damageBreakdown: outcome.damageBreakdown,
    },
  };
}
