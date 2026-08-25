import { create } from 'zustand';
import type { LevelRecord, PlayerData, TruckStatKey } from '@/types';
import { gameDataService, sanitiseName, starsForTime } from '@/services/gameDataService';
import { EMPTY_UPGRADES, MAX_UPGRADE_LEVEL, upgradeCost } from '@/data/upgrades';
import { getLevelSummary, isValidLevelId, TOTAL_LEVELS } from '@/data/levels';
import { getAvatar } from '@/data/avatars';
import { getTruck } from '@/data/trucks';

export interface LevelResultInput {
  levelId: number;
  timeMs: number;
  coinsCollected: number;
}

export interface LevelResultOutcome {
  stars: number;
  isNewBest: boolean;
  coinsEarned: number;
  levelReward: number;
  starBonus: number;
  unlockedLevelId: number | null;
}

interface PlayerState extends PlayerData {
  /* ------- derived helpers ------- */
  isLevelUnlocked: (levelId: number) => boolean;
  getLevelRecord: (levelId: number) => LevelRecord;
  getUpgrades: (truckId?: string) => Record<TruckStatKey, number>;
  canAfford: (amount: number) => boolean;
  /** Furthest unlocked track that is still unfinished — where "Start" goes. */
  getNextLevelId: () => number;
  /** How many tracks have been cleared, for the profile and the menu. */
  getCompletedCount: () => number;

  /* ------------ actions ---------- */
  setPlayerName: (name: string) => void;
  /** Refused (and reported as false) while the badge is still locked. */
  setAvatar: (avatarId: string) => boolean;
  addCoins: (amount: number) => void;
  spendCoins: (amount: number) => boolean;
  selectTruck: (truckId: string) => void;
  buyTruck: (truckId: string) => boolean;
  buyUpgrade: (key: TruckStatKey, truckId?: string) => boolean;
  completeLevel: (input: LevelResultInput) => LevelResultOutcome;
  setLastPlayedLevel: (levelId: number) => void;
  resetProgress: () => void;
}

const initial = gameDataService.loadPlayer();

/** Persist whatever the PlayerData slice of the store currently holds. */
function persist(state: PlayerState) {
  gameDataService.savePlayer({
    version: state.version,
    profile: state.profile,
    coins: state.coins,
    selectedTruck: state.selectedTruck,
    ownedTrucks: state.ownedTrucks,
    upgrades: state.upgrades,
    levels: state.levels,
    totalStars: state.totalStars,
    lastPlayedLevel: state.lastPlayedLevel,
  });
}

export const usePlayerStore = create<PlayerState>()((set, get) => ({
  ...initial,

  isLevelUnlocked: (levelId) => {
    if (levelId <= 1) return true;
    return get().levels[levelId - 1]?.completed === true;
  },

  getLevelRecord: (levelId) =>
    get().levels[levelId] ?? { completed: false, bestTimeMs: null, stars: 0, coinsCollected: 0 },

  getUpgrades: (truckId) => {
    const id = truckId ?? get().selectedTruck;
    return get().upgrades[id] ?? { ...EMPTY_UPGRADES };
  },

  canAfford: (amount) => get().coins >= amount,

  getNextLevelId: () => {
    const state = get();
    for (let id = 1; id <= TOTAL_LEVELS; id += 1) {
      if (!state.levels[id]?.completed) return state.isLevelUnlocked(id) ? id : 1;
    }
    // Every track cleared — replay the last one.
    return TOTAL_LEVELS;
  },

  getCompletedCount: () => Object.values(get().levels).filter((r) => r.completed).length,

  setPlayerName: (name) => {
    const clean = sanitiseName(name);
    if (clean === get().profile.name) return;
    set((s) => ({ profile: { ...s.profile, name: clean } }));
    persist(get());
  },

  setAvatar: (avatarId) => {
    const avatar = getAvatar(avatarId);
    if (get().totalStars < avatar.requiredStars) return false;
    set((s) => ({ profile: { ...s.profile, avatarId: avatar.id } }));
    persist(get());
    return true;
  },

  addCoins: (amount) => {
    if (amount === 0) return;
    set((s) => ({ coins: Math.max(0, Math.min(99_999_999, s.coins + amount)) }));
    persist(get());
  },

  spendCoins: (amount) => {
    if (get().coins < amount) return false;
    set((s) => ({ coins: s.coins - amount }));
    persist(get());
    return true;
  },

  selectTruck: (truckId) => {
    if (!get().ownedTrucks.includes(truckId)) return;
    set({ selectedTruck: truckId });
    persist(get());
  },

  buyTruck: (truckId) => {
    const state = get();
    if (state.ownedTrucks.includes(truckId)) return false;
    const truck = getTruck(truckId);
    if (state.coins < truck.price) return false;
    set((s) => ({
      coins: s.coins - truck.price,
      ownedTrucks: [...s.ownedTrucks, truckId],
      upgrades: { ...s.upgrades, [truckId]: { ...EMPTY_UPGRADES } },
      selectedTruck: truckId,
    }));
    persist(get());
    return true;
  },

  buyUpgrade: (key, truckId) => {
    const state = get();
    const id = truckId ?? state.selectedTruck;
    const current = state.upgrades[id] ?? { ...EMPTY_UPGRADES };
    const level = current[key] ?? 0;
    if (level >= MAX_UPGRADE_LEVEL) return false;
    const cost = upgradeCost(key, level);
    if (state.coins < cost) return false;
    set((s) => ({
      coins: s.coins - cost,
      upgrades: { ...s.upgrades, [id]: { ...current, [key]: level + 1 } },
    }));
    persist(get());
    return true;
  },

  completeLevel: ({ levelId, timeMs, coinsCollected }) => {
    const level = getLevelSummary(levelId);
    const state = get();
    const previous = state.levels[levelId] ?? {
      completed: false,
      bestTimeMs: null,
      stars: 0,
      coinsCollected: 0,
    };

    const stars = level ? starsForTime(timeMs, level.starTimes) : 1;
    const bestStars = Math.max(previous.stars, stars);
    const isNewBest = previous.bestTimeMs === null || timeMs < previous.bestTimeMs;

    // First clear pays the full reward; replays pay a reduced amount so
    // grinding is possible but not the fastest route.
    const levelReward = previous.completed
      ? Math.round((level?.reward ?? 100) * 0.35)
      : (level?.reward ?? 100);
    const starBonus = previous.completed ? 0 : stars * 25;
    const coinsEarned = levelReward + starBonus + coinsCollected;

    const nextId = levelId + 1;
    const nextExists = isValidLevelId(nextId);
    // Only report an unlock the first time this level is cleared.
    const unlockedLevelId = nextExists && !previous.completed ? nextId : null;

    const nextLevels: PlayerData['levels'] = {
      ...state.levels,
      [levelId]: {
        completed: true,
        bestTimeMs: isNewBest ? timeMs : previous.bestTimeMs,
        stars: bestStars,
        coinsCollected: Math.max(previous.coinsCollected, coinsCollected),
      },
    };
    if (nextExists && !nextLevels[nextId]) {
      nextLevels[nextId] = { completed: false, bestTimeMs: null, stars: 0, coinsCollected: 0 };
    }

    const totalStars = Object.values(nextLevels).reduce((sum, r) => sum + r.stars, 0);

    set((s) => ({
      levels: nextLevels,
      totalStars,
      coins: Math.min(99_999_999, s.coins + coinsEarned),
      lastPlayedLevel: levelId,
    }));
    persist(get());

    return { stars, isNewBest, coinsEarned, levelReward, starBonus, unlockedLevelId };
  },

  setLastPlayedLevel: (levelId) => {
    set({ lastPlayedLevel: levelId });
    persist(get());
  },

  resetProgress: () => {
    // The driver's name is identity, not progress, so it survives the wipe.
    // The badge cannot: most of them are locked again at zero stars.
    const name = get().profile.name;
    void gameDataService.resetPlayer();
    const fresh = gameDataService.loadPlayer();
    set({ ...fresh, profile: { ...fresh.profile, name } });
    persist(get());
  },
}));

/** Non-reactive read for use inside the render loop. */
export const readPlayer = () => usePlayerStore.getState();
