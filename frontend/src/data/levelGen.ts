import type { Difficulty, LevelConfig, SurfaceKind } from '@/types';
import { TrackBuilder } from '@/game/levels/trackBuilder';

/**
 * Procedural tracks.
 *
 * The first ten levels are hand-built (see levels.ts). Everything after them
 * is generated from the level id, in two steps:
 *
 *   plan(id)   cheap, pure — name, difficulty, par times and the running order
 *              of sections. The track select screen only ever needs this.
 *   build(id)  turns that plan into real geometry. Only the level being played
 *              is ever built, and the result is cached.
 *
 * Splitting it that way is what keeps 200 tracks from costing anything until
 * one is actually driven.
 *
 * Difficulty is a single number — `intensity`, 0 at the first generated track
 * and 1 at the last — and EVERY knob is driven off it, so the climb from level
 * 11 to level 200 is continuous rather than four flat steps. What it moves:
 *
 *   - the track gets narrower, and the rails come off entirely past the middle
 *   - checkpoints get further apart, so a mistake costs more
 *   - the section pool shifts from kickers and bridges to boosted big air,
 *     sky-hop chains and spinners
 *   - obstacles multiply and the moving ones speed up
 *   - tracks get longer, and the three-star par time gets tighter
 *
 * What it never touches is whether a jump is physically clearable: every
 * ramp/gap pair below is one the validator (`npm run validate:levels`) has
 * confirmed the *starting* truck can make, and every ramp is guaranteed its
 * run-up. Later levels are harder to drive, never impossible to finish.
 */

/* ------------------------------------------------------------------ *
 * Deterministic RNG — same id, same track, forever.
 * ------------------------------------------------------------------ */

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* ------------------------------------------------------------------ *
 * Difficulty knobs
 * ------------------------------------------------------------------ */

export interface Tuning {
  /** Width of ordinary track. Narrow track is the cheapest difficulty there is. */
  width: number;
  /** Landing pads stay wider than the run — a blind landing on 9m is unfair. */
  landingWidth: number;
  /** Rails come off for good once the player is past the middle of the game. */
  rails: boolean;
  bridgeWidth: number;
  spinnerSpeed: number;
  spinnerArm: number;
  moverSpeed: number;
  moverDistance: number;
  obstacleCount: number;
  /** A checkpoint after every N sections. Thins out, so a mistake costs more. */
  checkpointEvery: number;
  hopCount: number;
  /** Metres per second assumed for the three-star time. Higher = tighter. */
  goldPace: number;
}

function tuningFor(intensity: number): Tuning {
  return {
    width: Math.round(lerp(13, 9, intensity)),
    landingWidth: Math.round(lerp(16, 12, intensity)),
    rails: intensity < 0.45,
    bridgeWidth: Math.round(lerp(8, 5, intensity)),
    spinnerSpeed: lerp(1.1, 2.1, intensity),
    spinnerArm: lerp(6.2, 7.6, intensity),
    moverSpeed: lerp(1.2, 2.4, intensity),
    moverDistance: lerp(4.2, 5.8, intensity),
    obstacleCount: Math.round(lerp(4, 9, intensity)),
    checkpointEvery: intensity < 0.5 ? 2 : 3,
    hopCount: Math.round(lerp(3, 5, intensity)),
    goldPace: lerp(12.5, 14.5, intensity),
  };
}

/* ------------------------------------------------------------------ *
 * Sections
 * ------------------------------------------------------------------ */

export type SectionKind =
  | 'jumpSmall'
  | 'jumpMedium'
  | 'jumpBig'
  | 'bridge'
  | 'spinner'
  | 'obstacles'
  | 'moving'
  | 'climb'
  | 'skyHops';

interface SectionSpec {
  /** Metres of track the section lays down, used for the par times. */
  length: (t: Tuning) => number;
  /** Straight needed in front of it before the first ramp is safe. */
  runUp: number;
  /** Lowest intensity at which this section may appear at all. */
  from: number;
  /**
   * How likely the section is at a given intensity. Early sections fade out as
   * the late ones take over, which is what makes the back half feel different
   * rather than just longer.
   */
  weight: (i: number) => number;
  blurb: string;
}

const SECTIONS: Record<SectionKind, SectionSpec> = {
  jumpSmall: {
    length: () => 52,
    runUp: 18,
    from: 0,
    weight: (i) => Math.max(0.4, 6 - 6 * i),
    blurb: 'a quick kicker',
  },
  jumpMedium: {
    length: () => 68,
    runUp: 24,
    from: 0.12,
    weight: () => 3.5,
    blurb: 'a proper jump',
  },
  jumpBig: {
    length: () => 94,
    runUp: 26,
    from: 0.34,
    weight: (i) => 1 + 6 * i,
    blurb: 'a boosted launch over a wide gap',
  },
  bridge: {
    length: () => 96,
    runUp: 0,
    from: 0,
    weight: (i) => Math.max(0.6, 4 - 3 * i),
    blurb: 'a narrow bridge',
  },
  spinner: {
    length: () => 74,
    runUp: 0,
    from: 0.22,
    weight: (i) => 1 + 5 * i,
    blurb: 'spinning arms',
  },
  obstacles: {
    length: () => 56,
    runUp: 0,
    from: 0,
    weight: (i) => Math.max(0.8, 4 - 2 * i),
    blurb: 'a field of junk to weave through',
  },
  moving: {
    length: () => 60,
    runUp: 0,
    from: 0.18,
    weight: (i) => 1 + 4 * i,
    blurb: 'sliding blockers',
  },
  climb: {
    length: () => 72,
    runUp: 0,
    from: 0.08,
    weight: () => 2.5,
    blurb: 'a climb and a drop',
  },
  skyHops: {
    length: (t) => 36 * t.hopCount,
    runUp: 22,
    from: 0.28,
    weight: (i) => 1 + 5 * i,
    blurb: 'a chain of sky hops',
  },
};

const ORDER: SectionKind[] = [
  'jumpSmall',
  'jumpMedium',
  'jumpBig',
  'bridge',
  'spinner',
  'obstacles',
  'moving',
  'climb',
  'skyHops',
];

interface PlannedSection {
  kind: SectionKind;
  /** Degrees of the matched turn pair wrapped around this section (0 = none). */
  bend: number;
  checkpoint: boolean;
}

/* ------------------------------------------------------------------ *
 * Naming
 * ------------------------------------------------------------------ */

const ADJECTIVES = [
  'Coral', 'Iron', 'Sunset', 'Storm', 'Neon', 'Cobalt', 'Amber', 'Jungle', 'Crimson', 'Frozen',
  'Turbo', 'Cactus', 'Sky', 'Lava', 'Ocean', 'Rusty', 'Silver', 'Thunder', 'Emerald', 'Midnight',
  'Wild', 'Boulder', 'Cyclone', 'Dune', 'Falcon', 'Granite', 'Harbour', 'Jagged', 'Lagoon',
  'Mirage', 'Nitro', 'Palm', 'Quartz', 'Reef', 'Summit', 'Tidal', 'Vulture', 'Wrecked', 'Zenith',
  'Blazing',
];

const NOUNS = [
  'Run', 'Drop', 'Ridge', 'Bridge', 'Leap', 'Canyon', 'Circuit', 'Crossing', 'Dash', 'Gauntlet',
  'Highway', 'Jump', 'Ledge', 'Mile', 'Pass', 'Plunge', 'Rally', 'Rise', 'Scramble', 'Sprint',
  'Stretch', 'Trail', 'Vault', 'Climb', 'Chase', 'Dive', 'Flight', 'Gap', 'Line', 'Way',
];

/**
 * 37 is coprime with 40*30, so stepping through the name grid by 37 visits a
 * different cell for every level id — no two generated tracks share a name.
 */
function nameFor(id: number): string {
  const index = (id * 37) % (ADJECTIVES.length * NOUNS.length);
  return `${ADJECTIVES[index % ADJECTIVES.length]} ${
    NOUNS[Math.floor(index / ADJECTIVES.length) % NOUNS.length]
  }`;
}

/* ------------------------------------------------------------------ *
 * Plan
 * ------------------------------------------------------------------ */

export interface LevelPlan {
  id: number;
  name: string;
  difficulty: Difficulty;
  reward: number;
  starTimes: [number, number, number];
  description: string;
  intensity: number;
  tuning: Tuning;
  sections: PlannedSection[];
}

/** First generated id; everything below this is hand-built. */
export const FIRST_GENERATED_ID = 11;
export const LAST_LEVEL_ID = 200;

/**
 * Intensity the generated run starts at, rather than 0.
 *
 * A player reaching level 11 has already cleared ten hand-built tracks ending
 * in a boosted big-air run, so starting the curve at nothing would read as the
 * game getting *easier* at the handover. This picks it up around where the
 * hand-built arc left off and still leaves 11-30 the gentlest of the 190.
 */
const START_INTENSITY = 0.12;

/** Labels follow the same curve every other knob does. */
function difficultyFor(intensity: number): Difficulty {
  if (intensity < 0.22) return 'easy';
  if (intensity < 0.5) return 'medium';
  if (intensity < 0.78) return 'hard';
  return 'extreme';
}

const INTRO_LENGTH = 40; // start pad + the run-up that feeds the first ramp
const OUTRO_LENGTH = 56;

/** Weighted pick over the sections unlocked at this intensity. */
function pickKind(rng: () => number, intensity: number, exclude: SectionKind | null): SectionKind {
  const pool = ORDER.filter((k) => intensity >= SECTIONS[k].from && k !== exclude);
  const list = pool.length > 0 ? pool : ORDER.filter((k) => intensity >= SECTIONS[k].from);
  const weights = list.map((k) => SECTIONS[k].weight(intensity));
  const total = weights.reduce((a, b) => a + b, 0);

  let roll = rng() * total;
  for (let i = 0; i < list.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return list[i];
  }
  return list[list.length - 1];
}

export function planLevel(id: number): LevelPlan {
  const rng = mulberry32(id * 2654435761);
  const progress = Math.min(
    1,
    Math.max(0, (id - FIRST_GENERATED_ID) / (LAST_LEVEL_ID - FIRST_GENERATED_ID)),
  );
  const intensity = START_INTENSITY + (1 - START_INTENSITY) * progress;
  const tuning = tuningFor(intensity);

  // 3 sections at the start, 9 by the end — later tracks are longer runs as
  // well as harder ones.
  const count = 3 + Math.round(intensity * 6);

  // Checkpoints: one per `checkpointEvery` sections, spread evenly and never
  // on the last one (the finish is right behind it). Spacing them explicitly
  // rather than with a modulo keeps a long track from ending up with a single
  // save point just because its section count divided badly.
  const checkpointTarget = Math.max(1, Math.floor(count / tuning.checkpointEvery));
  const checkpointAt = new Set<number>();
  for (let k = 1; k <= checkpointTarget; k += 1) {
    const at = Math.round((k * (count + 1)) / (checkpointTarget + 1)) - 1;
    checkpointAt.add(Math.min(count - 2, Math.max(0, at)));
  }

  const sections: PlannedSection[] = [];
  let previous: SectionKind | null = null;
  for (let i = 0; i < count; i += 1) {
    const kind = pickKind(rng, intensity, previous);
    previous = kind;

    sections.push({
      kind,
      // Alternating sign keeps the net heading near zero, so the track never
      // spirals back into itself.
      bend: rng() < 0.45 ? (i % 2 === 0 ? 1 : -1) * (24 + Math.round(rng() * 14)) : 0,
      checkpoint: checkpointAt.has(i),
    });
  }

  const distance =
    INTRO_LENGTH +
    OUTRO_LENGTH +
    sections.reduce(
      (sum, s) => sum + SECTIONS[s.kind].length(tuning) + (s.bend ? 34 : 0) + (s.checkpoint ? 14 : 0),
      0,
    );

  const gold = Math.round(distance / tuning.goldPace + 3);
  const starTimes: [number, number, number] = [gold, Math.round(gold * 1.5), Math.round(gold * 2.6)];

  const kinds = [...new Set(sections.map((s) => s.kind))];
  const blurbs = kinds.slice(0, 2).map((k) => SECTIONS[k].blurb);
  const head = `${blurbs[0][0].toUpperCase()}${blurbs[0].slice(1)}`;
  const description =
    (blurbs.length > 1 ? `${head}, then ${blurbs[1]}.` : `${head} all the way.`) +
    (tuning.rails ? '' : ' No rails.');

  return {
    id,
    name: nameFor(id),
    difficulty: difficultyFor(intensity),
    reward: Math.round((120 + id * 5) / 10) * 10,
    starTimes,
    description,
    intensity,
    tuning,
    sections,
  };
}

/* ------------------------------------------------------------------ *
 * Build
 * ------------------------------------------------------------------ */

/** Ordinary driving surface at this level's width and rail setting. */
function road(t: Tuning, surface: SurfaceKind = 'wood', widen = 0) {
  return { width: t.width + widen, surface, rails: t.rails, pillars: true };
}

/** Lays plain track until the ramp ahead has the run-up it needs. */
function runUp(b: TrackBuilder, t: Tuning, have: number, need: number): number {
  const missing = need - have;
  if (missing > 4) b.straight(missing, road(t));
  return 0;
}

function buildSection(b: TrackBuilder, t: Tuning, section: PlannedSection, since: number): number {
  let carried = since;

  if (section.bend) b.turn(section.bend, 30, road(t));

  switch (section.kind) {
    case 'jumpSmall': {
      carried = runUp(b, t, carried, SECTIONS.jumpSmall.runUp);
      b.ramp(9, 2.4, { width: t.width, surface: 'metal' });
      b.coinArc({ count: 5, span: 12, peak: 3.4, startAhead: 1 });
      b.gap(11, 2.4);
      b.straight(18, { width: t.landingWidth, surface: 'dirt', pillars: true });
      break;
    }
    case 'jumpMedium': {
      carried = runUp(b, t, carried, SECTIONS.jumpMedium.runUp);
      b.ramp(12, 5, { width: t.width, surface: 'metal' });
      b.coinArc({ count: 7, span: 18, peak: 6, startAhead: 2 });
      b.gap(17, 5);
      b.straight(20, { width: t.landingWidth, surface: 'dirt', pillars: true });
      break;
    }
    case 'jumpBig': {
      carried = runUp(b, t, carried, SECTIONS.jumpBig.runUp);
      b.booster(7, { width: t.width, power: 1.3 });
      b.ramp(15, 7, { width: t.width, surface: 'metal' });
      b.coinArc({ count: 9, span: 24, peak: 9, startAhead: 3 });
      b.gap(28, 7);
      b.straight(24, { width: t.landingWidth + 2, surface: 'dirt', pillars: true });
      break;
    }
    case 'bridge': {
      b.straight(14, road(t));
      b.bridge(34, t.bridgeWidth);
      b.coinLine(6, 5, { startAhead: -30, up: 2 });
      b.straight(16, road(t));
      carried += 64;
      break;
    }
    case 'spinner': {
      b.bridge(34, t.bridgeWidth + 2);
      b.rotatingObstacle({ ahead: -26, armLength: t.spinnerArm, speed: t.spinnerSpeed });
      b.rotatingObstacle({
        ahead: -12,
        armLength: t.spinnerArm,
        speed: -t.spinnerSpeed * 1.15,
        phase: 1.1,
      });
      b.straight(16, road(t));
      carried += 50;
      break;
    }
    case 'obstacles': {
      const kinds = ['cone', 'barrel', 'crate', 'tire'] as const;
      b.straight(30, { width: t.width, surface: 'dirt', rails: t.rails, pillars: true });
      for (let i = 0; i < t.obstacleCount; i += 1) {
        b.obstacle(kinds[i % kinds.length], {
          // Spread down the straight, alternating sides.
          ahead: -27 + (i * 24) / t.obstacleCount,
          lateral: (i % 2 === 0 ? -1 : 1) * (1.6 + (i % 3)),
          dynamic: i % 3 === 1,
        });
      }
      b.coinLine(5, 5, { startAhead: -26 });
      carried += 30;
      break;
    }
    case 'moving': {
      b.straight(28, { width: t.width, surface: 'metal', rails: t.rails, pillars: true });
      b.movingObstacle({
        ahead: -20,
        axis: 'x',
        distance: t.moverDistance,
        speed: t.moverSpeed,
        size: [2.4, 2.4, 2.4],
      });
      b.movingObstacle({
        ahead: -9,
        axis: 'x',
        distance: t.moverDistance,
        speed: -t.moverSpeed * 0.85,
        size: [2.4, 2.4, 2.4],
      });
      b.coinLine(4, 5, { startAhead: -24 });
      carried += 28;
      break;
    }
    case 'climb': {
      b.slope(20, 5, road(t));
      b.straight(12, road(t));
      b.coinLine(3, 4, { startAhead: -10 });
      b.slope(20, -5, road(t));
      carried += 52;
      break;
    }
    case 'skyHops': {
      carried = runUp(b, t, carried, SECTIONS.skyHops.runUp);
      for (let i = 0; i < t.hopCount; i += 1) {
        b.ramp(9, 2.4 + i * 0.1, { width: t.width, surface: 'metal' });
        b.gap(12, 2.4 + i * 0.1);
        b.straight(15, { width: t.width + 1, surface: 'metal', rails: t.rails });
        b.coinLine(2, 4, { startAhead: 3 });
      }
      break;
    }
  }

  if (section.bend) {
    b.turn(-section.bend, 30, road(t));
    carried += 34;
  }

  if (section.checkpoint) {
    // A flat pad under the gate: a checkpoint dropped straight onto the end of
    // a downhill slope had its respawn point hanging in the air.
    b.straight(14, { width: t.width + 1, surface: 'wood', rails: true, pillars: true });
    b.checkpoint(13, -7);
    carried += 14;
  }

  return carried;
}

export function buildGeneratedLevel(id: number): LevelConfig {
  const plan = planLevel(id);
  const t = plan.tuning;
  const b = new TrackBuilder([0, 0, 0], 0);

  // Start pad, then the long run-up that feeds whatever comes first. The pad
  // always keeps its rails — nobody should fall off before they have moved.
  b.straight(16, { width: t.width + 3, surface: 'dirt', pillars: true });
  b.coinLine(3, 4, { startAhead: 6 });
  b.straight(24, { width: t.width + 1, surface: 'wood', rails: true, pillars: true });
  b.coinLine(4, 5, { startAhead: 4 });

  let since = 24;
  for (const section of plan.sections) {
    since = buildSection(b, t, section, since);
  }

  b.straight(20, road(t, 'wood', 1));
  b.coinLine(5, 4, { startAhead: 4 });
  b.finish(13);
  b.straight(18, { width: t.width + 3, surface: 'dirt', pillars: true });
  b.scatterIslands(14, 150);

  return {
    id: plan.id,
    name: plan.name,
    difficulty: plan.difficulty,
    reward: plan.reward,
    starTimes: plan.starTimes,
    description: plan.description,
    deathY: -22,
    spawn: b.spawn,
    track: b.pieces,
    checkpointCount: b.checkpointCount,
    coinCount: b.coinCount,
  };
}
