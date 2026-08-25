import type { PlayerData, PlayerProfile, SettingsData, LevelRecord } from '@/types';
import { STORAGE_KEYS, storageDriver } from './storageService';
import { DEFAULT_TRUCK_ID, TRUCKS } from '@/data/trucks';
import { EMPTY_UPGRADES, MAX_UPGRADE_LEVEL } from '@/data/upgrades';
import { AVATAR_BY_ID, DEFAULT_AVATAR_ID } from '@/data/avatars';
import { isValidLevelId, TOTAL_LEVELS } from '@/data/levels';

/** Bumped to 2 when the driver profile (name + badge) joined the save. */
export const PLAYER_SCHEMA_VERSION = 2;
export const SETTINGS_SCHEMA_VERSION = 1;

/** Long enough for a real name, short enough to fit every card in the UI. */
export const MAX_NAME_LENGTH = 16;
export const DEFAULT_PLAYER_NAME = 'Driver';

/** Trim, collapse runs of spaces, cap the length. Never returns empty. */
export function sanitiseName(raw: unknown): string {
  const text = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : '';
  const cut = text.slice(0, MAX_NAME_LENGTH).trim();
  return cut.length > 0 ? cut : DEFAULT_PLAYER_NAME;
}

/* ------------------------------------------------------------------ *
 * Defaults
 * ------------------------------------------------------------------ */

export function defaultProfile(): PlayerProfile {
  return { name: DEFAULT_PLAYER_NAME, avatarId: DEFAULT_AVATAR_ID };
}

export function defaultPlayerData(): PlayerData {
  return {
    version: PLAYER_SCHEMA_VERSION,
    profile: defaultProfile(),
    coins: 0,
    selectedTruck: DEFAULT_TRUCK_ID,
    ownedTrucks: [DEFAULT_TRUCK_ID],
    upgrades: { [DEFAULT_TRUCK_ID]: { ...EMPTY_UPGRADES } },
    levels: { 1: emptyRecord() },
    totalStars: 0,
    lastPlayedLevel: 1,
  };
}

export function defaultSettings(): SettingsData {
  return {
    version: SETTINGS_SCHEMA_VERSION,
    music: true,
    sound: true,
    musicVolume: 0.45,
    soundVolume: 0.75,
    graphics: 'medium',
    controlMode: 'auto',
    showFps: false,
    invertSteering: false,
    hapticFeedback: true,
  };
}

function emptyRecord(): LevelRecord {
  return { completed: false, bestTimeMs: null, stars: 0, coinsCollected: 0 };
}

/* ------------------------------------------------------------------ *
 * Validation / migration — never trust what came out of storage.
 * ------------------------------------------------------------------ */

const VALID_TRUCK_IDS = new Set(TRUCKS.map((t) => t.id));

function num(value: unknown, fallback: number, min = -Infinity, max = Infinity): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.min(max, Math.max(min, n));
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function sanitisePlayerData(raw: unknown): PlayerData {
  const base = defaultPlayerData();
  if (!raw || typeof raw !== 'object') return base;
  const input = raw as Partial<PlayerData>;

  const ownedTrucks = Array.isArray(input.ownedTrucks)
    ? input.ownedTrucks.filter((id): id is string => typeof id === 'string' && VALID_TRUCK_IDS.has(id))
    : [];
  if (!ownedTrucks.includes(DEFAULT_TRUCK_ID)) ownedTrucks.unshift(DEFAULT_TRUCK_ID);

  const selectedTruck =
    typeof input.selectedTruck === 'string' && ownedTrucks.includes(input.selectedTruck)
      ? input.selectedTruck
      : DEFAULT_TRUCK_ID;

  const upgrades: PlayerData['upgrades'] = {};
  for (const truckId of ownedTrucks) {
    const src = (input.upgrades ?? {})[truckId];
    const map = { ...EMPTY_UPGRADES };
    if (src && typeof src === 'object') {
      for (const key of Object.keys(EMPTY_UPGRADES) as Array<keyof typeof EMPTY_UPGRADES>) {
        map[key] = Math.round(num(src[key], 0, 0, MAX_UPGRADE_LEVEL));
      }
    }
    upgrades[truckId] = map;
  }

  const levels: PlayerData['levels'] = {};
  let totalStars = 0;
  if (input.levels && typeof input.levels === 'object') {
    for (const [key, value] of Object.entries(input.levels)) {
      const id = Number(key);
      if (!isValidLevelId(id) || !value || typeof value !== 'object') continue;
      const rec = value as Partial<LevelRecord>;
      const stars = Math.round(num(rec.stars, 0, 0, 3));
      const bestRaw = rec.bestTimeMs;
      levels[id] = {
        completed: bool(rec.completed, false),
        bestTimeMs:
          typeof bestRaw === 'number' && Number.isFinite(bestRaw) && bestRaw > 0 ? bestRaw : null,
        stars,
        coinsCollected: Math.round(num(rec.coinsCollected, 0, 0, 9999)),
      };
      totalStars += stars;
    }
  }
  if (!levels[1]) levels[1] = emptyRecord();

  // A save from before profiles existed simply has no `profile` key; the
  // defaults below stand in for it, which is the whole migration.
  const rawProfile = (input.profile ?? {}) as Partial<PlayerProfile>;
  const profile: PlayerProfile = {
    name: sanitiseName(rawProfile.name),
    avatarId:
      typeof rawProfile.avatarId === 'string' && AVATAR_BY_ID[rawProfile.avatarId]
        ? rawProfile.avatarId
        : DEFAULT_AVATAR_ID,
  };

  return {
    version: PLAYER_SCHEMA_VERSION,
    profile,
    coins: Math.round(num(input.coins, 0, 0, 99_999_999)),
    selectedTruck,
    ownedTrucks,
    upgrades,
    levels,
    totalStars,
    lastPlayedLevel: Math.round(num(input.lastPlayedLevel, 1, 1, TOTAL_LEVELS)),
  };
}

export function sanitiseSettings(raw: unknown): SettingsData {
  const base = defaultSettings();
  if (!raw || typeof raw !== 'object') return base;
  const input = raw as Partial<SettingsData>;
  const graphics =
    input.graphics === 'low' || input.graphics === 'medium' || input.graphics === 'high'
      ? input.graphics
      : base.graphics;
  const controlMode =
    input.controlMode === 'auto' || input.controlMode === 'touch' || input.controlMode === 'keyboard'
      ? input.controlMode
      : base.controlMode;
  return {
    version: SETTINGS_SCHEMA_VERSION,
    music: bool(input.music, base.music),
    sound: bool(input.sound, base.sound),
    musicVolume: num(input.musicVolume, base.musicVolume, 0, 1),
    soundVolume: num(input.soundVolume, base.soundVolume, 0, 1),
    graphics,
    controlMode,
    showFps: bool(input.showFps, base.showFps),
    invertSteering: bool(input.invertSteering, base.invertSteering),
    hapticFeedback: bool(input.hapticFeedback, base.hapticFeedback),
  };
}

/* ------------------------------------------------------------------ *
 * Public data gateway.
 *
 * This is the seam a real backend plugs into: swap the bodies of these
 * four functions for `fetch()` calls and nothing else in the app changes.
 * ------------------------------------------------------------------ */

export const gameDataService = {
  loadPlayer(): PlayerData {
    return sanitisePlayerData(storageDriver.readSync(STORAGE_KEYS.player));
  },
  savePlayer(data: PlayerData): void {
    void storageDriver.write(STORAGE_KEYS.player, data);
  },
  loadSettings(): SettingsData {
    return sanitiseSettings(storageDriver.readSync(STORAGE_KEYS.settings));
  },
  saveSettings(data: SettingsData): void {
    void storageDriver.write(STORAGE_KEYS.settings, data);
  },
  /** Wipes progress only. Settings are the player's setup, not their score. */
  async resetPlayer(): Promise<void> {
    await storageDriver.remove(STORAGE_KEYS.player);
  },
  async resetAll(): Promise<void> {
    await storageDriver.remove(STORAGE_KEYS.player);
    await storageDriver.remove(STORAGE_KEYS.settings);
  },
};

/* ------------------------------ scoring ---------------------------- */

export function starsForTime(timeMs: number, starTimes: [number, number, number]): number {
  const seconds = timeMs / 1000;
  if (seconds <= starTimes[0]) return 3;
  if (seconds <= starTimes[1]) return 2;
  if (seconds <= starTimes[2]) return 1;
  return 1; // finishing at all is always worth one star
}
