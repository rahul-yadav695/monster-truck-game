import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// Point the store at a throwaway file before anything imports the config.
const dataFile = path.join(os.tmpdir(), `turbotrucks-test-${process.pid}.json`)
process.env.DATA_FILE = dataFile
process.env.RATE_MAX = '100000'

const { createApp } = await import('../src/app.js')

const app = createApp({ serveClient: false })
const server = app.listen(0, '127.0.0.1')
await new Promise(resolve => server.once('listening', resolve))
const base = `http://127.0.0.1:${server.address().port}/api`

test.after(() => {
  server.close()
  for (const f of [dataFile, `${dataFile}.tmp`]) {
    try { fs.unlinkSync(f) } catch { /* never existed */ }
  }
})

const call = async (method, url, body, playerId = 'test-player') => {
  const res = await fetch(base + url, {
    method,
    headers: {
      'content-type': 'application/json',
      'x-player-id': playerId
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null }
}

test('health reports ok', async () => {
  const { status, body } = await call('GET', '/health')
  assert.equal(status, 200)
  assert.equal(body.ok, true)
})

test('a new profile gets clean default data', async () => {
  const { status, body } = await call('GET', '/player', undefined, 'fresh-player')
  assert.equal(status, 200)
  assert.equal(body.coins, 0)
  assert.equal(body.selectedTruck, 'classic-monster')
  assert.deepEqual(body.ownedTrucks, ['classic-monster'])
  assert.equal(body.totalStars, 0)
  assert.ok(body.levels['1'])
})

test('a saved player round-trips', async () => {
  const saved = await call('PUT', '/player', {
    version: 1,
    coins: 1200,
    selectedTruck: 'desert-beast',
    ownedTrucks: ['classic-monster', 'desert-beast'],
    upgrades: {
      'classic-monster': { speed: 2, acceleration: 1, handling: 0, braking: 0, suspension: 3 },
      'desert-beast': { speed: 4, acceleration: 4, handling: 2, braking: 1, suspension: 1 }
    },
    levels: {
      1: { completed: true, bestTimeMs: 41_300, stars: 3, coinsCollected: 12 },
      2: { completed: true, bestTimeMs: 58_900, stars: 2, coinsCollected: 9 }
    },
    totalStars: 5,
    lastPlayedLevel: 3
  })
  assert.equal(saved.status, 200)
  assert.equal(saved.body.coins, 1200)
  assert.equal(saved.body.selectedTruck, 'desert-beast')
  assert.equal(saved.body.totalStars, 5)

  const loaded = await call('GET', '/player')
  assert.deepEqual(loaded.body, saved.body)
})

test('hostile payloads are clamped, not stored', async () => {
  const { body } = await call('PUT', '/player', {
    coins: 999_999_999_999,
    selectedTruck: 'not-a-truck',
    ownedTrucks: ['desert-beast', 'hacked-truck', 42],
    upgrades: { 'desert-beast': { speed: 9999, acceleration: -5, handling: 'lots' } },
    levels: {
      1: { completed: true, bestTimeMs: -20, stars: 99, coinsCollected: 10 ** 9 },
      99: { completed: true, stars: 3 }
    },
    totalStars: 30,
    lastPlayedLevel: 500
  }, 'cheater')

  assert.equal(body.coins, 99_999_999, 'coins clamped to the ceiling')
  assert.equal(body.selectedTruck, 'classic-monster', 'unknown truck falls back to the default')
  assert.deepEqual(body.ownedTrucks, ['classic-monster', 'desert-beast'], 'unknown ids dropped')
  assert.equal(body.upgrades['desert-beast'].speed, 10, 'upgrade level capped')
  assert.equal(body.upgrades['desert-beast'].acceleration, 0, 'negative upgrade floored')
  assert.equal(body.upgrades['desert-beast'].handling, 0, 'non-numeric upgrade reset')
  assert.equal(body.levels['1'].stars, 3, 'stars capped at three')
  assert.equal(body.levels['1'].bestTimeMs, null, 'a negative time is no time at all')
  assert.equal(body.levels['1'].coinsCollected, 9999, 'per-run coins capped')
  assert.equal(body.levels['99'], undefined, 'unknown level dropped')
  assert.equal(body.totalStars, 3, 'totalStars recomputed from the levels')
  assert.equal(body.lastPlayedLevel, 10, 'last played level clamped to the last real level')
})

test('settings round-trip and reject junk values', async () => {
  const { body } = await call('PUT', '/settings', {
    music: false,
    sound: true,
    musicVolume: 5,
    soundVolume: -3,
    graphics: 'ultra',
    controlMode: 'mind-control',
    showFps: 'yes'
  })
  assert.equal(body.music, false)
  assert.equal(body.musicVolume, 1)
  assert.equal(body.soundVolume, 0)
  assert.equal(body.graphics, 'medium')
  assert.equal(body.controlMode, 'auto')
  assert.equal(body.showFps, false)

  const loaded = await call('GET', '/settings')
  assert.deepEqual(loaded.body, body)
})

test('reset restores the defaults', async () => {
  await call('PUT', '/player', { coins: 5000 }, 'resettable')
  const { body } = await call('POST', '/player/reset', undefined, 'resettable')
  assert.equal(body.coins, 0)
  const after = await call('GET', '/player', undefined, 'resettable')
  assert.equal(after.body.coins, 0)
})

test('leaderboard keeps the fastest run per player, ranked by time', async () => {
  await call('POST', '/scores', { levelId: 3, timeMs: 60_000, stars: 1, coinsCollected: 4, name: 'Slowpoke' }, 'p-slow')
  await call('POST', '/scores', { levelId: 3, timeMs: 30_000, stars: 3, coinsCollected: 8, name: 'Speedy' }, 'p-fast')

  const worse = await call('POST', '/scores', { levelId: 3, timeMs: 45_000, stars: 2, coinsCollected: 1, name: 'Speedy' }, 'p-fast')
  assert.equal(worse.body.improved, false, 'a slower run does not replace the record')

  const better = await call('POST', '/scores', { levelId: 3, timeMs: 25_000, stars: 3, coinsCollected: 9, name: 'Speedy' }, 'p-fast')
  assert.equal(better.body.improved, true)
  assert.equal(better.body.rank, 1)

  const { body: board } = await call('GET', '/scores/3')
  assert.equal(board.length, 2, 'one row per player')
  assert.equal(board[0].name, 'Speedy')
  assert.equal(board[0].timeMs, 25_000)
  assert.equal(board[0].rank, 1)
  assert.equal(board[1].name, 'Slowpoke')
})

test('bad score submissions are refused', async () => {
  const badLevel = await call('POST', '/scores', { levelId: 99, timeMs: 1000 })
  assert.equal(badLevel.status, 400)

  const badTime = await call('POST', '/scores', { levelId: 1, timeMs: -5 })
  assert.equal(badTime.status, 400)

  const badRoute = await call('GET', '/scores/42')
  assert.equal(badRoute.status, 400)
})

test('an invalid player id is rejected', async () => {
  const res = await fetch(`${base}/player`, { headers: { 'x-player-id': 'no spaces allowed!' } })
  assert.equal(res.status, 400)
})

test('unknown routes answer with JSON, not HTML', async () => {
  const { status, body } = await call('GET', '/nope')
  assert.equal(status, 404)
  assert.match(body.error, /no route/)
})
