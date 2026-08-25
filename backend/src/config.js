import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(here, '..')

const int = (value, fallback) => {
  const n = Number.parseInt(value ?? '', 10)
  return Number.isFinite(n) ? n : fallback
}

export const config = {
  port: int(process.env.PORT, 3001),
  host: process.env.HOST || '0.0.0.0',

  /** Where the JSON database lives. */
  dataFile: process.env.DATA_FILE
    ? path.resolve(process.env.DATA_FILE)
    : path.join(ROOT, 'data', 'db.json'),

  /**
   * In dev the client talks to us through the Vite proxy, so requests are
   * same-origin and CORS never fires. These origins are the escape hatch for
   * running the built client from somewhere else.
   */
  allowedOrigins: (process.env.ALLOWED_ORIGINS ||
    'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean),

  bodyLimit: process.env.BODY_LIMIT || '64kb',

  /** Fixed-window rate limit. */
  rateLimit: {
    windowMs: int(process.env.RATE_WINDOW_MS, 60_000),
    max: int(process.env.RATE_MAX, 240)
  },

  /** How many entries to keep per level leaderboard. */
  scoresPerLevel: int(process.env.SCORES_PER_LEVEL, 100),

  /** Profile used when the client does not send an x-player-id header. */
  defaultPlayerId: process.env.DEFAULT_PLAYER_ID || 'local'
}
