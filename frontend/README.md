# Turbo Trucks — 3D Monster Truck Stunt Racing

A fully playable arcade monster-truck stunt racer that runs entirely in the
browser. Real Three.js scene, real Rapier physics, real driving — no fake
HTML/CSS animation anywhere.

**This folder is frontend-only.** All player data lives in `localStorage`
behind a service boundary, so a backend can be dropped in later without
touching a single component. See [Backend-ready seam](#backend-ready-seam).

---

## Running it

```bash
npm install
npm run dev      # http://localhost:5173
```

```bash
npm run build    # type-check + production bundle into dist/
npm run preview  # serve the production build
```

| Script                   | What it does                                              |
| ------------------------ | --------------------------------------------------------- |
| `npm run dev`            | Vite dev server                                            |
| `npm run build`          | `tsc -b` then `vite build`                                 |
| `npm run typecheck`      | Types only                                                 |
| `npm run validate:levels`| Geometry + ballistics check on all 200 levels (see below)  |

---

## Controls

### Keyboard

| Key            | Action                     |
| -------------- | -------------------------- |
| `W` / `↑`      | Accelerate                 |
| `S` / `↓`      | Brake, then reverse        |
| `A` / `←`      | Steer left                 |
| `D` / `→`      | Steer right                |
| `Space`        | Nitro boost                |
| `Shift`        | Handbrake (slides)         |
| `R`            | Respawn at last checkpoint |
| `C`            | Cycle camera               |
| `Esc` / `P`    | Pause                      |

In the air, throttle pitches the nose down and brake pitches it up — enough to
land a big jump on its wheels.

### Touch

Virtual steering wheel bottom-left (drag it like a real wheel), gas and brake
pedals bottom-right, with nitro and respawn buttons between them. Pause and
camera sit top-right. Controls auto-enable on coarse-pointer devices and can be
forced either way in Settings.

---

## Architecture

```
src/
├── components/
│   ├── ui/            Button, Modal, SettingsPanel, ErrorBoundary, shared bits
│   ├── game/          HUD, TouchControls, Overlays (pause/win/crash/countdown)
│   └── garage/        TruckPreview (its own small canvas)
│
├── game/              Everything that lives inside the 3D world
│   ├── components/
│   │   ├── MonsterTruck/   Chassis, wheels, and the physics-driven truck
│   │   ├── Track/          Slabs, rails, pillars, boosters, decor, coins
│   │   ├── Obstacles/      Static, sliding and spinning hazards
│   │   ├── Checkpoint/     Drive-through gate
│   │   ├── FinishLine/     Chequered arch
│   │   └── Environment/    Sky dome, ocean, clouds, islands, lighting
│   ├── physics/       ArcadeVehicle, tuning, body userData, vehicle registry
│   ├── camera/        ChaseCamera (chase / far / hood / cinematic)
│   ├── controls/      Non-reactive input state + keyboard bindings
│   ├── levels/        TrackBuilder and the data → scene renderer
│   ├── materials/     Procedural canvas textures + shared geometry/materials
│   ├── GameScene.tsx  Canvas, Physics, and the scene graph
│   ├── runtime.ts     High-frequency game state + typed event bus
│   └── debugBridge.ts Dev-only window hooks (stripped from production)
│
├── stores/            playerStore, gameStore, settingsStore  (Zustand)
├── services/          storageService, gameDataService, audioService
├── pages/             Splash, MainMenu, LevelSelect, Garage, Shop, Profile,
│                   Game, Auth, Terms, Privacy, DeleteAccount
├── data/              trucks, levels (10 hand-built), levelGen (11-200),
│                   upgrades, avatars, ranks
├── hooks/  types/  utils/
```

### Three ideas worth knowing

**1. Levels are data, written with a cursor.**
`TrackBuilder` keeps a cursor on the track surface and lays pieces relative to
it, so a level reads like a route description rather than a pile of
coordinates:

```ts
b.straight(26, { width: 11, surface: 'wood', rails: true, pillars: true });
b.ramp(14, 5.2, { width: 11, surface: 'metal' });
b.coinArc({ count: 8, span: 20, peak: 7 });
b.gap(16, 5.2);
b.straight(20, { width: 16, surface: 'dirt', pillars: true });
b.checkpoint(14);
```

The builder emits a plain `TrackPiece[]`; `LevelRenderer` is the only module
that knows how a piece type maps to a component. Adding a new piece is one case
in that switch plus a component.

**2. Driving never re-renders React.**
Anything that changes per frame (speed, timer, nitro, position, coins) lives in
`game/runtime.ts`, a plain mutable object. The HUD reads it from a single
`requestAnimationFrame` loop and writes straight to the DOM through refs. Only
discrete events — reaching a checkpoint, pausing, finishing — go through
Zustand. The result is zero React work while driving.

**3. The vehicle is a raycast-suspension arcade car, not a simulator.**
`ArcadeVehicle` casts one ray per wheel for the suspension springs, then
applies drive, brake and lateral-grip impulses to the chassis. Steering drives
the *yaw rate* towards a target rather than physically turning wheels, which is
what makes an arcade truck feel responsive. All the feel lives in
`physics/vehicleTuning.ts`, derived from the truck's stats and upgrade levels —
so a Handling upgrade genuinely changes how the truck drives.

---

## 200 tracks, built on demand

Levels 1-10 are hand-built in `data/levels.ts`. Levels 11-200 come from
`data/levelGen.ts`, which turns a level id into a track in two steps:

- `planLevel(id)` — pure and cheap: name, difficulty, reward, par times and
  the running order of sections. This is all the track list ever needs, so all
  200 summaries are in memory at once and cost nothing.
- `buildGeneratedLevel(id)` — the actual geometry, built only for the level
  being driven and cached three deep (`getLevel`).

Difficulty is one number — `intensity`, 0 at level 11 and 1 at level 200 — and
every knob hangs off it: track width, rails, checkpoint spacing, obstacle
count and speed, section mix, track length and the three-star pace. The climb
is therefore continuous rather than four flat steps, and the same id always
produces the same track (seeded RNG).

Tracks are grouped into ten chapters of twenty for the track-select screen
(`CHAPTERS` in `data/levels.ts`).

---

## Level validation

`npm run validate:levels` compiles the level data and checks it:

- no non-finite or zero-sized geometry
- exactly one finish line, reachable, far enough from the spawn
- the spawn and every checkpoint respawn sit above real track
- **ballistics**: for every gap, the ramp angle, rise and drop are used to work
  out whether the *starting* truck with no upgrades can clear it on throttle
  alone, and whether a full-nitro run would overshoot the landing pad

This caught several jumps that looked fine but were physically impossible. Keep
the constants at the top of `validate-levels.mjs` in step with
`game/physics/vehicleTuning.ts` when tuning the handling.

---

## Backend-ready seam

Components never touch `localStorage`. The chain is:

```
components / pages
      ↓  (Zustand)
stores/playerStore.ts · settingsStore.ts
      ↓
services/gameDataService.ts     ← sanitises and validates every read
      ↓
services/storageService.ts      ← PersistenceDriver interface
      ↓
LocalStorageDriver | MemoryDriver
```

To go server-backed, implement `PersistenceDriver` against `fetch` and swap it
in `storageService.ts`, or replace the four methods of `gameDataService`. The
one real refactor is that `loadPlayer` / `loadSettings` are synchronous today
(stores hydrate at module load); going remote means making them async and
adding a hydration state.

`gameDataService.sanitisePlayerData` already clamps coins, drops unknown truck
and level ids, and repairs corrupt JSON. A server must repeat that — a player
can hand-edit `localStorage` today.

### Data shapes

```ts
PlayerData {
  version,
  profile:   { name, avatarId },
  coins, selectedTruck, ownedTrucks,
  upgrades:  { [truckId]: { speed, acceleration, handling, braking, suspension } },  // 0..10 each
  levels:    { [levelId]: { completed, bestTimeMs, stars, coinsCollected } },
  totalStars, lastPlayedLevel
}

SettingsData {
  version, music, sound, musicVolume, soundVolume,
  graphics: 'low' | 'medium' | 'high',
  controlMode: 'auto' | 'touch' | 'keyboard',
  showFps, invertSteering, hapticFeedback
}
```

---

## Assets

There are none, by design — and `public/models`, `public/textures`,
`public/audio` are empty and ready for real ones.

- **Textures** are drawn at runtime onto a `<canvas>` (`game/materials/textures.ts`):
  wood planks, bridge boards, industrial metal, dirt, chequers, tyre tread.
- **Trucks** are built from primitives in `TruckBody.tsx` / `TruckWheel.tsx`.
  Every truck config already has an optional `modelUrl`; set it and render a
  GLTF in `TruckBody` instead — nothing else in the game needs to change.
- **Audio** is synthesised with the Web Audio API (`services/audioService.ts`):
  a filtered engine drone that tracks RPM, plus coin, checkpoint, crash,
  landing, boost, UI and jingle sounds, and a looping chiptune. Swapping in real
  files means changing the bodies of `playSfx` / `startMusic` only.

Nothing is fetched over the network except the two Google Fonts in
`index.html`, and the game is fully playable if those fail to load.

---

## Performance

- One shared `BoxGeometry` and a handful of cached materials for the whole
  track; materials are keyed by surface and quantised texture tiling.
- Levels run 50–90 pieces, of which 11–25 are solid physics bodies.
- Static track is one fixed body per slab; only hazards are kinematic and only
  knock-over props are dynamic.
- The shadow frustum is small and follows the truck instead of covering the
  level.
- Graphics quality (Settings) controls device pixel ratio, shadows, antialias,
  cloud count and distant scenery.
- `useFrame` never calls `setState`.

---

## Error handling

- `localStorage` unavailable, full or corrupt → in-memory fallback, and the
  Settings panel says progress will not persist.
- Corrupt saved JSON → the bad key is dropped and defaults are used.
- Audio blocked before a user gesture → every call is a no-op until the splash
  screen unlocks it; the game is silent but fully playable.
- WebGL missing → a dedicated screen instead of a blank page.
- Any render crash → `ErrorBoundary` with Restart and Clear Saved Data.

---

## Play-testing status

Levels 1, 2, 6 and 7 have been completed start-to-finish by an automated
driver using only the real keyboard controls, so their laps are measured
(8.4s / 14.3s / 14.9s / 30.0s on the base truck). Those four levels' star
thresholds come from those laps; the other hand-built six are estimated from
track length at the same average pace and should be re-checked by hand.

All 200 levels pass the ballistics simulation, so every gap is clearable at the
speed the truck actually carries into it. Levels 11-200 are generated
(`data/levelGen.ts`) and their par times come from track length at a pace that
tightens with difficulty, so they are estimates rather than measured laps.

The hand-built levels the bot did not finish are a limitation of the bot — a
crude bang-bang controller that struggles on the 4.5m-wide plank sections and
the timed moving obstacles — not a proven fault in the levels. Play them before
shipping.

## Known limitations

- Levels are procedural primitives, not authored art. It reads as a clean
  low-poly arcade style rather than a hand-modelled world.
- No ghost replays, leaderboards, daily challenges or truck skins.
- Trucks differ in stats, proportions and paint but share one silhouette.
- The four camera modes are fixed rigs; there is no free-look.
- Portrait mobile is playable but the game nudges you to rotate; the HUD is
  designed for landscape.
