import crypto from 'node:crypto'
import { promisify } from 'node:util'

/**
 * Accounts: password hashing, session tokens and the shape of a user record.
 *
 * No dependencies — scrypt ships with Node and is a memory-hard KDF, which is
 * what a password needs. Parameters are stored inside the hash string so a
 * future increase in cost does not invalidate existing passwords: verify reads
 * whatever the row was written with.
 */

const scrypt = promisify(crypto.scrypt)

/* ------------------------------------------------------------------ *
 * Passwords
 * ------------------------------------------------------------------ */

const SCRYPT = { N: 16384, r: 8, p: 1, keyLength: 64, saltBytes: 16 }

/** bcrypt-style single string: algorithm, parameters, salt, hash. */
export async function hashPassword (password) {
  const salt = crypto.randomBytes(SCRYPT.saltBytes)
  const key = await scrypt(password, salt, SCRYPT.keyLength, {
    N: SCRYPT.N,
    r: SCRYPT.r,
    p: SCRYPT.p,
    // scrypt needs its memory budget raised to match N; the default 32MB cap
    // rejects anything above N=16384 on some Node builds.
    maxmem: 256 * SCRYPT.N * SCRYPT.r
  })
  return [
    'scrypt',
    SCRYPT.N,
    SCRYPT.r,
    SCRYPT.p,
    salt.toString('base64'),
    key.toString('base64')
  ].join('$')
}

export async function verifyPassword (password, stored) {
  if (typeof stored !== 'string') return false
  const parts = stored.split('$')
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false

  const [, nRaw, rRaw, pRaw, saltB64, hashB64] = parts
  const N = Number(nRaw)
  const r = Number(rRaw)
  const p = Number(pRaw)
  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) return false

  let expected
  let actual
  try {
    expected = Buffer.from(hashB64, 'base64')
    actual = await scrypt(password, Buffer.from(saltB64, 'base64'), expected.length, {
      N,
      r,
      p,
      maxmem: 256 * N * r
    })
  } catch {
    return false
  }

  // Lengths must match before timingSafeEqual, which throws otherwise.
  if (expected.length !== actual.length) return false
  return crypto.timingSafeEqual(expected, actual)
}

/* ------------------------------------------------------------------ *
 * Identifiers
 * ------------------------------------------------------------------ */

/**
 * base64url only ever produces [A-Za-z0-9_-], so a user id doubles as a valid
 * player id and every save route keeps working unchanged.
 */
export function newUserId () {
  return `u${crypto.randomBytes(12).toString('base64url')}`
}

export function newToken () {
  return crypto.randomBytes(32).toString('base64url')
}

/** Sessions last a month; the client refreshes one every time it starts up. */
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000

/* ------------------------------------------------------------------ *
 * Validation — mirrors frontend/src/services/authService.ts
 * ------------------------------------------------------------------ */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const MAX_EMAIL_LENGTH = 254
export const MIN_PASSWORD_LENGTH = 8
export const MAX_PASSWORD_LENGTH = 72

/** Lower-cased and trimmed, or null when it is not an email at all. */
export function normaliseEmail (raw) {
  if (typeof raw !== 'string') return null
  const value = raw.trim().toLowerCase()
  if (value.length === 0 || value.length > MAX_EMAIL_LENGTH) return null
  if (!EMAIL_RE.test(value)) return null
  return value
}

export function checkPassword (raw) {
  if (typeof raw !== 'string' || raw.length === 0) return 'password is required'
  if (raw.length < MIN_PASSWORD_LENGTH) {
    return `password must be at least ${MIN_PASSWORD_LENGTH} characters`
  }
  if (raw.length > MAX_PASSWORD_LENGTH) {
    return `password must be at most ${MAX_PASSWORD_LENGTH} characters`
  }
  return null
}

/** What the client is allowed to see about an account. */
export function publicUser (user) {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    createdAt: user.createdAt
  }
}

/** Reads a bearer token out of the Authorization header. */
export function bearerToken (req) {
  const header = req.get('authorization')
  if (!header) return null
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim())
  return match ? match[1] : null
}
