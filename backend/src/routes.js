import { Router } from 'express'
import { store } from './store.js'
import { resolvePlayer } from './middleware.js'
import {
  defaultPlayerData,
  defaultSettings,
  sanitisePlayerData,
  sanitiseSettings,
  sanitiseRun,
  sanitiseName,
  LEVEL_IDS,
  TRUCK_IDS,
  UPGRADE_KEYS,
  MAX_UPGRADE_LEVEL,
  PLAYER_SCHEMA_VERSION,
  SETTINGS_SCHEMA_VERSION
} from './domain.js'

export const api = Router()

const clampLimit = (raw, fallback = 20, max = 100) => {
  const n = Number.parseInt(raw ?? '', 10)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(1, n))
}

/** The stored player record, creating a default one on first contact. */
function readPlayer (playerId) {
  const profile = store.getProfile(playerId)
  if (profile?.player) return sanitisePlayerData(profile.player)
  return defaultPlayerData()
}

function readSettings (playerId) {
  const profile = store.getProfile(playerId)
  if (profile?.settings) return sanitiseSettings(profile.settings)
  return defaultSettings()
}

/* ----------------------------------------------------------- meta ----- */

api.get('/health', (req, res) => {
  res.json({
    ok: true,
    uptimeSeconds: Math.round(process.uptime()),
    players: store.listProfiles().length
  })
})

/** Lets the client check that both sides agree on the shape of the data. */
api.get('/schema', (req, res) => {
  res.json({
    playerSchemaVersion: PLAYER_SCHEMA_VERSION,
    settingsSchemaVersion: SETTINGS_SCHEMA_VERSION,
    truckIds: TRUCK_IDS,
    levelIds: LEVEL_IDS,
    upgradeKeys: UPGRADE_KEYS,
    maxUpgradeLevel: MAX_UPGRADE_LEVEL
  })
})

/* --------------------------------------------------------- player ----- */

api.get('/player', resolvePlayer, (req, res) => {
  res.json(readPlayer(req.playerId))
})

api.put('/player', resolvePlayer, (req, res) => {
  // accept either a bare PlayerData or { player: PlayerData }
  const body = req.body && typeof req.body === 'object' && req.body.player ? req.body.player : req.body
  const player = sanitisePlayerData(body)
  store.upsertProfile(req.playerId, { player })
  res.json(player)
})

api.post('/player/reset', resolvePlayer, (req, res) => {
  const player = defaultPlayerData()
  store.upsertProfile(req.playerId, { player, settings: defaultSettings() })
  res.json(player)
})

/* ------------------------------------------------------- settings ----- */

api.get('/settings', resolvePlayer, (req, res) => {
  res.json(readSettings(req.playerId))
})

api.put('/settings', resolvePlayer, (req, res) => {
  const body = req.body && typeof req.body === 'object' && req.body.settings ? req.body.settings : req.body
  const settings = sanitiseSettings(body)
  store.upsertProfile(req.playerId, { settings })
  res.json(settings)
})

/* -------------------------------------------------------- profile ----- */

api.get('/profile', resolvePlayer, (req, res) => {
  const profile = store.getProfile(req.playerId)
  res.json({
    playerId: req.playerId,
    name: profile?.name ?? null,
    createdAt: profile?.createdAt ?? null,
    updatedAt: profile?.updatedAt ?? null
  })
})

api.put('/profile', resolvePlayer, (req, res) => {
  const name = sanitiseName(req.body?.name, '')
  if (!name) return res.status(400).json({ error: 'name must be 1-16 printable characters' })
  const profile = store.upsertProfile(req.playerId, { name })
  res.json({ playerId: req.playerId, name: profile.name })
})

api.delete('/profile', resolvePlayer, (req, res) => {
  const existed = store.deleteProfile(req.playerId)
  res.json({ deleted: existed })
})

/* --------------------------------------------------------- scores ----- */

api.post('/scores', resolvePlayer, (req, res) => {
  const parsed = sanitiseRun(req.body)
  if (!parsed.ok) return res.status(400).json({ error: parsed.error })

  const run = parsed.value
  const profile = store.getProfile(req.playerId)
  const name = sanitiseName(req.body?.name, profile?.name || 'Player')
  if (name !== profile?.name) store.upsertProfile(req.playerId, { name })

  const { entry, improved } = store.addScore(run.levelId, {
    playerId: req.playerId,
    name,
    levelId: run.levelId,
    timeMs: run.timeMs,
    stars: run.stars,
    coinsCollected: run.coinsCollected,
    truckId: run.truckId,
    createdAt: new Date().toISOString()
  })

  const list = store.getScores(run.levelId)
  const rank = list.findIndex(s => s.playerId === req.playerId) + 1

  res.status(improved ? 201 : 200).json({
    improved,
    rank: rank || null,
    total: list.length,
    entry: { ...entry, rank: rank || null }
  })
})

api.get('/scores', (req, res) => {
  const limit = clampLimit(req.query.limit)
  const rows = store.listProfiles()
    .filter(p => p.player)
    .map(p => {
      const player = sanitisePlayerData(p.player)
      const levels = Object.values(player.levels)
      const completed = levels.filter(l => l.completed)
      const totalTimeMs = completed.reduce((sum, l) => sum + (l.bestTimeMs ?? 0), 0)
      return {
        playerId: p.id,
        name: p.name || 'Player',
        totalStars: player.totalStars,
        levelsCompleted: completed.length,
        coins: player.coins,
        totalTimeMs: completed.length ? totalTimeMs : null
      }
    })
    .sort((a, b) =>
      b.totalStars - a.totalStars ||
      b.levelsCompleted - a.levelsCompleted ||
      (a.totalTimeMs ?? Infinity) - (b.totalTimeMs ?? Infinity)
    )
    .slice(0, limit)
    .map((row, i) => ({ rank: i + 1, ...row }))

  res.json(rows)
})

api.get('/scores/:levelId', (req, res) => {
  const levelId = Number(req.params.levelId)
  if (!LEVEL_IDS.includes(levelId)) {
    return res.status(400).json({ error: `levelId must be one of 1..${LEVEL_IDS.length}` })
  }
  const limit = clampLimit(req.query.limit)
  const rows = store.getScores(levelId)
    .slice(0, limit)
    .map((s, i) => ({
      rank: i + 1,
      playerId: s.playerId,
      name: s.name,
      timeMs: s.timeMs,
      stars: s.stars,
      coinsCollected: s.coinsCollected,
      truckId: s.truckId,
      createdAt: s.createdAt
    }))
  res.json(rows)
})
