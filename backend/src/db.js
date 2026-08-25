import { MongoClient } from 'mongodb'
import { config } from './config.js'

/**
 * MongoDB connection and collection handles.
 *
 * One client for the whole process — the driver pools connections internally,
 * so opening a second one is wasted sockets, not extra throughput.
 *
 * `connect()` is called once from server.js before the port is opened, so a bad
 * URI is a startup failure with a clear message rather than a 500 on the first
 * request an actual player makes.
 */

let client = null
let db = null

export const collections = {
  /** One save slot per player id. `_id` is the player id. */
  players: null,
  /** Accounts. `_id` is the user id; `email` is uniquely indexed. */
  users: null,
  /** `_id` is the session token. Expired rows are dropped by a TTL index. */
  sessions: null,
  /** One row per (level, player). `_id` is `${levelId}:${playerId}`. */
  scores: null
}

export function isConnected () {
  return db !== null
}

export async function connect () {
  if (db) return db

  if (!config.mongoUri) {
    throw new Error(
      'MONGO_URI is not set. Copy backend/.env.example to backend/.env and fill in your connection string.'
    )
  }

  client = new MongoClient(config.mongoUri, {
    // Fail fast on a wrong URI or a firewalled cluster instead of hanging for
    // the driver's 30s default while the operator wonders what happened.
    serverSelectionTimeoutMS: 10_000,
    retryWrites: true
  })

  try {
    await client.connect()
    const database = client.db(config.mongoDb)

    collections.players = database.collection('players')
    collections.users = database.collection('users')
    collections.sessions = database.collection('sessions')
    collections.scores = database.collection('scores')

    await ensureIndexes()

    // Only now is the connection actually usable, so only now does
    // `isConnected()` start saying yes. Setting `db` before the indexes were
    // in left a half-open state reporting itself as healthy.
    db = database
    return db
  } catch (err) {
    await close()
    throw err
  }
}

/**
 * Indexes are created on every boot. `createIndex` is idempotent, so this is a
 * no-op once they exist — and it means a fresh database is correct without a
 * separate migration step.
 */
async function ensureIndexes () {
  await Promise.all([
    // A login is one lookup by email, and the unique constraint is what
    // actually stops two accounts sharing an address: the check in the route
    // can lose a race, this cannot.
    collections.users.createIndex({ email: 1 }, { unique: true, name: 'email_unique' }),

    // Mongo deletes expired sessions on its own, which replaces the manual
    // sweep the old file store had to run.
    collections.sessions.createIndex(
      { expiresAt: 1 },
      { expireAfterSeconds: 0, name: 'session_ttl' }
    ),
    collections.sessions.createIndex({ userId: 1 }, { name: 'session_by_user' }),

    // The leaderboard query: filter by level, sort by time.
    collections.scores.createIndex({ levelId: 1, timeMs: 1 }, { name: 'leaderboard' }),
    collections.scores.createIndex({ playerId: 1 }, { name: 'scores_by_player' })
  ])
}

export async function close () {
  if (!client) return
  await client.close()
  client = null
  db = null
  for (const key of Object.keys(collections)) collections[key] = null
}

/** Test helper: wipes every collection in the current database. */
export async function dropDatabase () {
  if (db) await db.dropDatabase()
}
