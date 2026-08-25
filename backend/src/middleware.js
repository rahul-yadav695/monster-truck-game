import { config } from './config.js'
import { isValidPlayerId } from './domain.js'

/**
 * Identifies the save slot. The client may send `x-player-id` (or ?playerId=)
 * to keep several profiles on one machine; without it everyone shares the
 * `local` slot, which is what a single-player dev setup wants.
 */
export function resolvePlayer (req, res, next) {
  const raw = req.get('x-player-id') || req.query.playerId || config.defaultPlayerId
  if (!isValidPlayerId(raw)) {
    return res.status(400).json({ error: 'invalid player id: use 1-64 chars of A-Z a-z 0-9 _ -' })
  }
  req.playerId = raw
  next()
}

/** Fixed-window limiter. Plenty for a game that saves a few times a minute. */
export function rateLimit ({ windowMs, max } = config.rateLimit) {
  const hits = new Map()

  const sweep = setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of hits) if (entry.reset <= now) hits.delete(key)
  }, windowMs)
  if (typeof sweep.unref === 'function') sweep.unref()

  return (req, res, next) => {
    const key = req.ip || req.socket.remoteAddress || 'unknown'
    const now = Date.now()
    let entry = hits.get(key)
    if (!entry || entry.reset <= now) {
      entry = { count: 0, reset: now + windowMs }
      hits.set(key, entry)
    }
    entry.count++
    res.set('X-RateLimit-Limit', String(max))
    res.set('X-RateLimit-Remaining', String(Math.max(0, max - entry.count)))
    if (entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.reset - now) / 1000)))
      return res.status(429).json({ error: 'too many requests' })
    }
    next()
  }
}

export function notFound (req, res) {
  res.status(404).json({ error: `no route for ${req.method} ${req.path}` })
}

export function errorHandler (err, req, res, _next) {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'request body is not valid JSON' })
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: `request body larger than ${config.bodyLimit}` })
  }
  console.error('[api]', err)
  res.status(500).json({ error: 'internal server error' })
}
