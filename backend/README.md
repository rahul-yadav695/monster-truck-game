# Turbo Trucks — backend

Cloud save, progression and leaderboards for the monster truck game in `../frontend`.

Express + a JSON file. No database to install, no build step. The frontend works
fine without this server (it falls back to `localStorage`); this is the thing you
run when you want progress to survive a cleared browser, or a leaderboard shared
between players.

## Run it

```bash
npm install
npm start          # http://localhost:3001
npm run dev        # same, restarts on file changes
npm test           # node:test suite, no server needed
```

Data lives in `data/db.json` (created on first write, git-ignored). Writes are
coalesced and go through a temp file + rename, so an unlucky Ctrl-C cannot leave
a half-written save behind.

## Wiring it to the client

The client only ever needs relative `/api/...` paths. Add the proxy to
`frontend/vite.config.ts`:

```ts
server: {
  host: true,
  port: 5173,
  proxy: { '/api': { target: 'http://localhost:3001', changeOrigin: true } },
},
```

Then swap the driver behind `frontend/src/services/storageService.ts` — the
`PersistenceDriver` interface is already the right shape:

```ts
class ApiDriver implements PersistenceDriver {
  private cache = new Map<string, unknown>();

  readSync<T>(key: string): T | null {
    return (this.cache.get(key) as T) ?? null;   // hydrated by read()
  }
  async read<T>(key: string): Promise<T | null> {
    const res = await fetch(`/api/${key}`);       // key is 'player' | 'settings'
    if (!res.ok) return null;
    const data = (await res.json()) as T;
    this.cache.set(key, data);
    return data;
  }
  async write<T>(key: string, value: T): Promise<void> {
    this.cache.set(key, value);
    await fetch(`/api/${key}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(value),
    });
  }
  async remove(key: string): Promise<void> {
    this.cache.delete(key);
    if (key === 'player') await fetch('/api/player/reset', { method: 'POST' });
  }
}
```

`STORAGE_KEYS.player` / `.settings` already match the route names, so no mapping
table is needed. Keeping `LocalStorageDriver` as a write-through cache in front
of `ApiDriver` gives offline play for free.

## Endpoints

Everything is under `/api`. Bodies and responses are JSON.

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| `GET` | `/health` | — | `{ ok, uptimeSeconds, players }` |
| `GET` | `/schema` | — | schema versions + valid truck/level/upgrade ids |
| `GET` | `/player` | — | `PlayerData` |
| `PUT` | `/player` | `PlayerData` | sanitised `PlayerData` |
| `POST` | `/player/reset` | — | fresh default `PlayerData` |
| `GET` | `/settings` | — | `SettingsData` |
| `PUT` | `/settings` | `SettingsData` | sanitised `SettingsData` |
| `GET` | `/profile` | — | `{ playerId, name, createdAt, updatedAt }` |
| `PUT` | `/profile` | `{ name }` | `{ playerId, name }` |
| `DELETE` | `/profile` | — | `{ deleted }` — wipes the save and its scores |
| `POST` | `/scores` | `{ levelId, timeMs, stars, coinsCollected, truckId, name? }` | `{ improved, rank, total, entry }` |
| `GET` | `/scores/:levelId` | — | `[{ rank, name, timeMs, stars, ... }]` |
| `GET` | `/scores` | — | global standings by stars, then levels, then time |

`PlayerData` and `SettingsData` are exactly the shapes in
`frontend/src/types/index.ts`.

### Save slots

Send `X-Player-Id: <1-64 chars of A-Za-z0-9_->` (or `?playerId=`) to pick a
profile. Without the header everything shares the `local` slot, which is what a
single-player dev setup wants. There is no authentication — anyone who knows a
player id can read and overwrite that save, so treat ids as private and don't
expose this server to the internet as-is.

### Validation

`src/domain.js` mirrors the client's `sanitisePlayerData` / `sanitiseSettings`:
unknown truck and level ids are dropped, coins are capped at 99,999,999, upgrade
levels at 10, stars at 3, and `totalStars` is recomputed from the level records
rather than trusted. A hand-edited `localStorage` cannot mint currency here.

**If `frontend/src/types/index.ts` changes, `src/domain.js` must change with
it** — otherwise a new field is silently dropped on every save.

## Configuration

Environment variables, all optional:

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3001` | listen port |
| `HOST` | `0.0.0.0` | listen address |
| `DATA_FILE` | `data/db.json` | where the JSON store lives |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173` | CORS allow-list (unused when the Vite proxy is doing the talking) |
| `RATE_WINDOW_MS` / `RATE_MAX` | `60000` / `240` | fixed-window rate limit per IP |
| `SCORES_PER_LEVEL` | `100` | leaderboard rows kept per level |
| `DEFAULT_PLAYER_ID` | `local` | slot used when no `X-Player-Id` is sent |

## Serving the built game

If `../frontend/dist/index.html` exists, the server also serves the client with
an SPA fallback — so `npm run build` in `frontend/` followed by `npm start` here
gives you the whole game on one port.
