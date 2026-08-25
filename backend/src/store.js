import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { config } from './config.js'

const DB_VERSION = 1

const emptyDb = () => ({ version: DB_VERSION, players: {}, scores: {} })

/**
 * A JSON file pretending to be a database.
 *
 * Small enough to hold in memory, so reads are synchronous and writes are
 * coalesced: a burst of saves during a run turns into one rename on disk.
 * Writes go to a temp file first so a crash mid-write cannot leave a
 * truncated db.json behind.
 */
export class Store {
  constructor (file = config.dataFile) {
    this.file = file
    this.tmp = `${file}.tmp`
    this.db = emptyDb()
    this.dirty = false
    this.flushTimer = null
    this.writing = null
  }

  load () {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true })
      const raw = fs.readFileSync(this.file, 'utf8')
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') {
        this.db = {
          version: DB_VERSION,
          players: parsed.players && typeof parsed.players === 'object' ? parsed.players : {},
          scores: parsed.scores && typeof parsed.scores === 'object' ? parsed.scores : {}
        }
      }
    } catch (err) {
      if (err.code !== 'ENOENT') {
        // Corrupt file: keep a copy for forensics rather than silently losing it.
        try {
          fs.renameSync(this.file, `${this.file}.corrupt-${Date.now()}`)
          console.warn(`[store] ${this.file} was unreadable (${err.message}); moved aside and started fresh`)
        } catch {
          console.warn(`[store] ${this.file} was unreadable and could not be moved aside: ${err.message}`)
        }
      }
      this.db = emptyDb()
    }
    return this
  }

  touch () {
    this.dirty = true
    if (this.flushTimer) return
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null
      void this.flush()
    }, 150)
    if (typeof this.flushTimer.unref === 'function') this.flushTimer.unref()
  }

  async flush () {
    if (!this.dirty) return
    if (this.writing) return this.writing
    this.dirty = false
    const payload = JSON.stringify(this.db, null, 2)
    this.writing = (async () => {
      try {
        await fsp.mkdir(path.dirname(this.file), { recursive: true })
        await fsp.writeFile(this.tmp, payload, 'utf8')
        await fsp.rename(this.tmp, this.file)
      } catch (err) {
        this.dirty = true
        console.error('[store] failed to persist:', err.message)
      } finally {
        this.writing = null
      }
    })()
    return this.writing
  }

  flushSync () {
    if (!this.dirty) return
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true })
      fs.writeFileSync(this.tmp, JSON.stringify(this.db, null, 2), 'utf8')
      fs.renameSync(this.tmp, this.file)
      this.dirty = false
    } catch (err) {
      console.error('[store] failed to persist on shutdown:', err.message)
    }
  }

  // ------------------------------------------------------------- players
  getProfile (playerId) {
    return this.db.players[playerId] || null
  }

  upsertProfile (playerId, patch) {
    const now = new Date().toISOString()
    const existing = this.db.players[playerId]
    const profile = existing || { name: null, createdAt: now, player: null, settings: null }
    Object.assign(profile, patch, { updatedAt: now })
    this.db.players[playerId] = profile
    this.touch()
    return profile
  }

  deleteProfile (playerId) {
    if (!this.db.players[playerId]) return false
    delete this.db.players[playerId]
    for (const levelId of Object.keys(this.db.scores)) {
      this.db.scores[levelId] = this.db.scores[levelId].filter(s => s.playerId !== playerId)
    }
    this.touch()
    return true
  }

  listProfiles () {
    return Object.entries(this.db.players).map(([id, p]) => ({ id, ...p }))
  }

  // -------------------------------------------------------------- scores
  getScores (levelId) {
    return this.db.scores[levelId] || []
  }

  /**
   * One row per player per level: a slower run never replaces a faster one.
   * Returns { entry, improved }.
   */
  addScore (levelId, entry) {
    const key = String(levelId)
    const list = this.db.scores[key] || (this.db.scores[key] = [])
    const previous = list.find(s => s.playerId === entry.playerId)

    if (previous && previous.timeMs <= entry.timeMs) {
      // keep the better run, but let a fresher name/star count through
      previous.name = entry.name
      previous.stars = Math.max(previous.stars, entry.stars)
      previous.coinsCollected = Math.max(previous.coinsCollected, entry.coinsCollected)
      this.touch()
      return { entry: previous, improved: false }
    }

    if (previous) list.splice(list.indexOf(previous), 1)
    list.push(entry)
    list.sort((a, b) => a.timeMs - b.timeMs)
    if (list.length > config.scoresPerLevel) list.length = config.scoresPerLevel
    this.touch()
    return { entry, improved: true }
  }
}

export const store = new Store().load()

let closing = false
const shutdown = signal => {
  if (closing) return
  closing = true
  store.flushSync()
  process.exit(signal === 'SIGINT' ? 130 : 0)
}
process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('exit', () => store.flushSync())
