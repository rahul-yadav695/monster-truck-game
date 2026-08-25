/**
 * Server-side mirror of the client's sanitisers
 * (frontend/src/services/gameDataService.ts).
 *
 * The client already repairs whatever it reads, but localStorage is player
 * editable, so anything arriving here is treated as hostile: unknown ids are
 * dropped, numbers are clamped, and derived fields are recomputed rather than
 * trusted. If the shared types in frontend/src/types/index.ts change, this
 * file has to change with them.
 */

export const PLAYER_SCHEMA_VERSION = 1
export const SETTINGS_SCHEMA_VERSION = 1

export const TRUCK_IDS = ['classic-monster', 'desert-beast', 'thunder-truck', 'frost-hauler']
export const DEFAULT_TRUCK_ID = 'classic-monster'

export const LEVEL_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
export const MAX_LEVEL_ID = LEVEL_IDS[LEVEL_IDS.length - 1]

export const UPGRADE_KEYS = ['speed', 'acceleration', 'handling', 'braking', 'suspension']
export const MAX_UPGRADE_LEVEL = 10

export const MAX_COINS = 99_999_999
export const MAX_COINS_PER_RUN = 9999
/** Sanity ceiling for a single run: 2 hours. */
export const MAX_RUN_MS = 2 * 60 * 60 * 1000

const TRUCK_SET = new Set(TRUCK_IDS)
const LEVEL_SET = new Set(LEVEL_IDS)
const GRAPHICS = new Set(['low', 'medium', 'high'])
const CONTROL_MODES = new Set(['auto', 'touch', 'keyboard'])

const num = (value, fallback, min = -Infinity, max = Infinity) => {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback
  return Math.min(max, Math.max(min, n))
}

const bool = (value, fallback) => (typeof value === 'boolean' ? value : fallback)

export const emptyUpgrades = () =>
  Object.fromEntries(UPGRADE_KEYS.map(k => [k, 0]))

export const emptyLevelRecord = () => ({
  completed: false,
  bestTimeMs: null,
  stars: 0,
  coinsCollected: 0
})

export function defaultPlayerData () {
  return {
    version: PLAYER_SCHEMA_VERSION,
    coins: 0,
    selectedTruck: DEFAULT_TRUCK_ID,
    ownedTrucks: [DEFAULT_TRUCK_ID],
    upgrades: { [DEFAULT_TRUCK_ID]: emptyUpgrades() },
    levels: { 1: emptyLevelRecord() },
    totalStars: 0,
    lastPlayedLevel: 1
  }
}

export function defaultSettings () {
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
    hapticFeedback: true
  }
}

export function sanitisePlayerData (raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return defaultPlayerData()

  const ownedTrucks = Array.isArray(raw.ownedTrucks)
    ? [...new Set(raw.ownedTrucks.filter(id => typeof id === 'string' && TRUCK_SET.has(id)))]
    : []
  if (!ownedTrucks.includes(DEFAULT_TRUCK_ID)) ownedTrucks.unshift(DEFAULT_TRUCK_ID)

  const selectedTruck =
    typeof raw.selectedTruck === 'string' && ownedTrucks.includes(raw.selectedTruck)
      ? raw.selectedTruck
      : DEFAULT_TRUCK_ID

  const upgrades = {}
  const rawUpgrades = raw.upgrades && typeof raw.upgrades === 'object' ? raw.upgrades : {}
  for (const truckId of ownedTrucks) {
    const src = rawUpgrades[truckId]
    const map = emptyUpgrades()
    if (src && typeof src === 'object') {
      for (const key of UPGRADE_KEYS) {
        map[key] = Math.round(num(src[key], 0, 0, MAX_UPGRADE_LEVEL))
      }
    }
    upgrades[truckId] = map
  }

  const levels = {}
  let totalStars = 0
  if (raw.levels && typeof raw.levels === 'object') {
    for (const [key, value] of Object.entries(raw.levels)) {
      const id = Number(key)
      if (!LEVEL_SET.has(id) || !value || typeof value !== 'object') continue
      const stars = Math.round(num(value.stars, 0, 0, 3))
      const best = value.bestTimeMs
      levels[id] = {
        completed: bool(value.completed, false),
        bestTimeMs:
          typeof best === 'number' && Number.isFinite(best) && best > 0
            ? Math.round(Math.min(best, MAX_RUN_MS))
            : null,
        stars,
        coinsCollected: Math.round(num(value.coinsCollected, 0, 0, MAX_COINS_PER_RUN))
      }
      totalStars += stars
    }
  }
  if (!levels[1]) levels[1] = emptyLevelRecord()

  return {
    version: PLAYER_SCHEMA_VERSION,
    coins: Math.round(num(raw.coins, 0, 0, MAX_COINS)),
    selectedTruck,
    ownedTrucks,
    upgrades,
    levels,
    // derived, never trusted from the payload
    totalStars,
    lastPlayedLevel: Math.round(num(raw.lastPlayedLevel, 1, 1, MAX_LEVEL_ID))
  }
}

export function sanitiseSettings (raw) {
  const base = defaultSettings()
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base
  return {
    version: SETTINGS_SCHEMA_VERSION,
    music: bool(raw.music, base.music),
    sound: bool(raw.sound, base.sound),
    musicVolume: num(raw.musicVolume, base.musicVolume, 0, 1),
    soundVolume: num(raw.soundVolume, base.soundVolume, 0, 1),
    graphics: GRAPHICS.has(raw.graphics) ? raw.graphics : base.graphics,
    controlMode: CONTROL_MODES.has(raw.controlMode) ? raw.controlMode : base.controlMode,
    showFps: bool(raw.showFps, base.showFps),
    invertSteering: bool(raw.invertSteering, base.invertSteering),
    hapticFeedback: bool(raw.hapticFeedback, base.hapticFeedback)
  }
}

/** Same rule the client uses: finishing at all is worth one star. */
export function starsForTime (timeMs, starTimes) {
  const seconds = timeMs / 1000
  if (seconds <= starTimes[0]) return 3
  if (seconds <= starTimes[1]) return 2
  return 1
}

/** Validates a run submission; returns { ok, value } or { ok:false, error }. */
export function sanitiseRun (raw) {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'body must be an object' }

  const levelId = Number(raw.levelId)
  if (!LEVEL_SET.has(levelId)) return { ok: false, error: `levelId must be one of 1..${MAX_LEVEL_ID}` }

  const timeMs = Number(raw.timeMs)
  if (!Number.isFinite(timeMs) || timeMs <= 0 || timeMs > MAX_RUN_MS) {
    return { ok: false, error: 'timeMs must be a positive number of milliseconds' }
  }

  const truckId = typeof raw.truckId === 'string' && TRUCK_SET.has(raw.truckId) ? raw.truckId : DEFAULT_TRUCK_ID

  return {
    ok: true,
    value: {
      levelId,
      timeMs: Math.round(timeMs),
      stars: Math.round(num(raw.stars, 1, 0, 3)),
      coinsCollected: Math.round(num(raw.coinsCollected, 0, 0, MAX_COINS_PER_RUN)),
      truckId
    }
  }
}

/** Display names are shown to other players, so keep them boring. */
export function sanitiseName (raw, fallback = 'Player') {
  if (typeof raw !== 'string') return fallback
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16)
  return cleaned || fallback
}

/** Profile ids come from a client header, so restrict them hard. */
export function isValidPlayerId (id) {
  return typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id)
}
