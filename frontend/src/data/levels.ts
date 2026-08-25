import type { Difficulty, LevelConfig, LevelSummary } from '@/types';
import { TrackBuilder } from '@/game/levels/trackBuilder';
import type { LevelPlan } from '@/data/levelGen';
import {
  buildGeneratedLevel,
  FIRST_GENERATED_ID,
  LAST_LEVEL_ID,
  planLevel,
} from '@/data/levelGen';

interface LevelMeta {
  id: number;
  name: string;
  difficulty: Difficulty;
  reward: number;
  starTimes: [number, number, number];
  description: string;
  deathY?: number;
}

type BuildFn = (b: TrackBuilder) => void;

function makeLevel(meta: LevelMeta, build: BuildFn): LevelConfig {
  const b = new TrackBuilder([0, 0, 0], 0);
  build(b);
  return {
    id: meta.id,
    name: meta.name,
    difficulty: meta.difficulty,
    reward: meta.reward,
    starTimes: meta.starTimes,
    description: meta.description,
    deathY: meta.deathY ?? -22,
    spawn: b.spawn,
    track: b.pieces,
    checkpointCount: b.checkpointCount,
    coinCount: b.coinCount,
  };
}

/* ------------------------------------------------------------------ *
 * Level 1 — Training
 * The showcase level: straight → small ramp → jump → wide bridge →
 * checkpoint → big ramp → gap → landing → final straight → finish.
 * ------------------------------------------------------------------ */
const level1 = makeLevel(
  {
    id: 1,
    name: 'Training',
    difficulty: 'easy',
    reward: 100,
    starTimes: [11, 16, 26],
    description: 'Learn the controls. Straight track, one ramp, one gap.',
  },
  (b) => {
    // Start pad
    b.straight(14, { width: 14, surface: 'dirt', pillars: true });
    b.coinLine(3, 4, { startAhead: 6 });

    // Long wooden run-up
    b.straight(26, { width: 11, surface: 'wood', rails: true, pillars: true });
    b.coinLine(4, 5, { startAhead: 4 });

    // Small kicker + short jump
    b.ramp(9, 2.4, { width: 11, surface: 'metal' });
    b.coinArc({ count: 5, span: 12, peak: 3.4, startAhead: 1 });
    b.gap(11, 2.4);

    // Wide bridge with rails
    b.straight(6, { width: 12, surface: 'wood', pillars: true });
    b.bridge(30, 9);
    b.coinLine(5, 5, { startAhead: 3 });

    // Checkpoint 1
    b.checkpoint(11);
    b.straight(12, { width: 11, surface: 'wood', rails: true, pillars: true });

    // Big ramp → large gap → landing platform
    b.ramp(14, 5.2, { width: 11, surface: 'metal' });
    b.coinArc({ count: 8, span: 20, peak: 7, startAhead: 2 });
    b.gap(16, 5.2);
    b.straight(20, { width: 16, surface: 'dirt', pillars: true });

    // Checkpoint 2 + final straight
    b.checkpoint(14);
    b.straight(24, { width: 12, surface: 'wood', rails: true, pillars: true });
    b.coinLine(4, 5, { startAhead: 4 });
    b.straight(10, { width: 14, surface: 'dirt', pillars: true });
    b.finish(13);
    b.straight(16, { width: 14, surface: 'dirt', pillars: true });

    b.decor('palm', { ahead: -6, lateral: 9, scale: 1.2 });
    b.decor('rock', { ahead: -14, lateral: -10, scale: 1.4 });
    b.scatterIslands(9, 110);
  },
);

/* ------------------------------- Level 2 -------------------------- */
const level2 = makeLevel(
  {
    id: 2,
    name: 'Wooden Bridge',
    difficulty: 'easy',
    reward: 140,
    starTimes: [19, 28, 44],
    description: 'Long plank bridges over the void. Keep it centred.',
  },
  (b) => {
    b.straight(16, { width: 13, surface: 'dirt', pillars: true });
    b.coinLine(3, 4, { startAhead: 6 });

    b.bridge(34, 7.5);
    b.coinLine(6, 5, { startAhead: 4 });
    b.obstacle('cone', { ahead: -20, lateral: 2 });
    b.obstacle('cone', { ahead: -12, lateral: -2 });

    b.straight(12, { width: 12, surface: 'wood', pillars: true });
    b.checkpoint(12);

    b.turn(38, 30, { width: 10, surface: 'wood', rails: true, pillars: true });
    b.coinLine(4, 5, { startAhead: 4 });
    b.bridge(26, 6.5);
    b.turn(-38, 30, { width: 10, surface: 'wood', rails: true, pillars: true });

    b.straight(10, { width: 12, surface: 'wood', pillars: true });
    b.checkpoint(12);

    b.ramp(8, 1.8, { width: 10, surface: 'metal' });
    b.coinArc({ count: 5, span: 12, peak: 3, startAhead: 1 });
    b.gap(12, 1.8);
    b.straight(18, { width: 14, surface: 'dirt', pillars: true });
    b.bridge(22, 8);
    b.coinLine(4, 4, { startAhead: 4 });
    b.straight(12, { width: 14, surface: 'dirt', pillars: true });
    b.finish(13);
    b.straight(14, { width: 14, surface: 'dirt', pillars: true });

    b.scatterIslands(10, 120);
  },
);

/* ------------------------------- Level 3 -------------------------- */
const level3 = makeLevel(
  {
    id: 3,
    name: 'Big Jump',
    difficulty: 'medium',
    reward: 180,
    starTimes: [27, 39, 62],
    description: 'Hit the booster, hit the ramp, fly the canyon.',
  },
  (b) => {
    b.straight(20, { width: 14, surface: 'dirt', pillars: true });
    b.coinLine(4, 4, { startAhead: 6 });

    b.booster(8, { width: 10, power: 1.1 });
    b.straight(24, { width: 12, surface: 'metal', rails: true, pillars: true });

    b.ramp(16, 7, { width: 11, surface: 'metal' });
    b.coinArc({ count: 9, span: 22, peak: 9, startAhead: 3 });
    b.gap(26, 7);
    b.straight(24, { width: 18, surface: 'dirt', pillars: true });
    b.checkpoint(16);

    b.turn(45, 26, { width: 11, surface: 'wood', rails: true, pillars: true });
    b.straight(16, { width: 11, surface: 'wood', rails: true, pillars: true });
    b.coinLine(4, 4, { startAhead: 4 });

    b.booster(7, { width: 9, power: 1.2 });
    b.ramp(13, 5.5, { width: 11, surface: 'metal' });
    b.coinArc({ count: 8, span: 28, peak: 8, startAhead: 2 });
    b.gap(28, 8);
    b.straight(22, { width: 16, surface: 'dirt', pillars: true });
    b.checkpoint(15);

    b.turn(-45, 26, { width: 11, surface: 'wood', rails: true, pillars: true });
    b.straight(22, { width: 12, surface: 'wood', rails: true, pillars: true });
    b.coinLine(4, 4, { startAhead: 4 });
    b.finish(13);
    b.straight(16, { width: 14, surface: 'dirt', pillars: true });

    b.scatterIslands(11, 130);
  },
);

/* ------------------------------- Level 4 -------------------------- */
const level4 = makeLevel(
  {
    id: 4,
    name: 'Narrow Road',
    difficulty: 'medium',
    reward: 220,
    starTimes: [18, 26, 42],
    description: 'No rails, no margin. Precision driving only.',
  },
  (b) => {
    b.straight(14, { width: 12, surface: 'dirt', pillars: true });
    b.coinLine(3, 4, { startAhead: 5 });

    b.straight(30, { width: 5, surface: 'plank', pillars: true });
    b.coinLine(6, 5, { startAhead: 3 });

    b.straight(8, { width: 10, surface: 'wood', pillars: true });
    b.checkpoint(10);

    b.turn(35, 24, { width: 5.5, surface: 'plank', pillars: true });
    b.straight(20, { width: 4.5, surface: 'plank', pillars: true });
    b.obstacle('barrel', { ahead: -14, lateral: 1.1 });
    b.obstacle('barrel', { ahead: -6, lateral: -1.1 });
    b.turn(-35, 24, { width: 5.5, surface: 'plank', pillars: true });

    b.straight(10, { width: 10, surface: 'wood', pillars: true });
    b.checkpoint(10);

    b.ramp(7, 1.6, { width: 8, surface: 'metal' });
    b.coinArc({ count: 5, span: 11, peak: 2.6, startAhead: 1 });
    b.gap(11, 1.6);
    b.straight(10, { width: 10, surface: 'wood', pillars: true });

    b.straight(26, { width: 4.5, surface: 'plank', pillars: true });
    b.coinLine(5, 5, { startAhead: 3 });
    b.straight(14, { width: 13, surface: 'dirt', pillars: true });
    b.finish(12);
    b.straight(14, { width: 13, surface: 'dirt', pillars: true });

    b.scatterIslands(10, 110);
  },
);

/* ------------------------------- Level 5 -------------------------- */
const level5 = makeLevel(
  {
    id: 5,
    name: 'Crazy Ramp',
    difficulty: 'medium',
    reward: 260,
    starTimes: [29, 42, 67],
    description: 'A staircase of kickers. Chain the jumps without stopping.',
  },
  (b) => {
    b.straight(18, { width: 13, surface: 'dirt', pillars: true });
    b.straight(10, { width: 12, surface: 'wood', rails: true, pillars: true });

    for (let i = 0; i < 3; i += 1) {
      b.ramp(10, 3 + i * 0.6, { width: 10, surface: 'metal' });
      b.coinArc({ count: 5, span: 14 + i * 2, peak: 4 + i, startAhead: 1 });
      b.gap(14 + i * 2, 3 + i * 0.6);
      b.straight(14, { width: 13, surface: 'wood', rails: true, pillars: true });
    }

    b.checkpoint(14);
    b.turn(40, 28, { width: 11, surface: 'wood', rails: true, pillars: true });
    b.booster(7, { width: 9, power: 1.25 });
    b.ramp(14, 6.5, { width: 11, surface: 'metal' });
    b.coinArc({ count: 9, span: 30, peak: 9, startAhead: 2 });
    b.gap(30, 6.5);
    b.straight(20, { width: 17, surface: 'dirt', pillars: true });
    b.checkpoint(15);

    b.turn(-40, 28, { width: 11, surface: 'wood', rails: true, pillars: true });
    b.slope(14, -3, { width: 11, surface: 'wood', rails: true, pillars: true });
    b.straight(20, { width: 12, surface: 'wood', rails: true, pillars: true });
    b.coinLine(4, 4, { startAhead: 4 });
    b.finish(13);
    b.straight(16, { width: 14, surface: 'dirt', pillars: true });

    b.scatterIslands(12, 130);
  },
);

/* ------------------------------- Level 6 -------------------------- */
const level6 = makeLevel(
  {
    id: 6,
    name: 'Sky Track',
    difficulty: 'hard',
    reward: 300,
    starTimes: [20, 29, 46],
    description: 'Floating islands high above the ocean. Do not look down.',
    deathY: -30,
  },
  (b) => {
    b.jumpTo([0, 18, 0], 0);
    b.straight(18, { width: 13, surface: 'metal', rails: true, pillars: false });
    b.coinLine(3, 4, { startAhead: 6 });

    // Stepping-stone platforms. Each one is reached off a small kicker —
    // driving flat off a ledge onto a ledge at the same height is not a jump.
    const hops: Array<[number, number, number, number]> = [
      [9, 2.2, 12, 14],
      [9, 2.4, 13, 14],
      [10, 2.6, 13, 14],
      [9, 2.2, 14, 15],
    ];
    for (const [run, rise, gapLen, padLen] of hops) {
      b.ramp(run, rise, { width: 11, surface: 'metal' });
      b.gap(gapLen, rise);
      b.straight(padLen, { width: 12, surface: 'metal', rails: true });
      b.coinLine(2, 4, { startAhead: 3 });
    }

    b.checkpoint(12);
    b.turn(40, 26, { width: 10, surface: 'metal', rails: true });
    b.ramp(10, 3.4, { width: 10, surface: 'metal' });
    b.coinArc({ count: 7, span: 22, peak: 6, startAhead: 2 });
    b.gap(22, 6);
    b.straight(18, { width: 15, surface: 'metal', rails: true });
    b.checkpoint(14);

    b.turn(-40, 26, { width: 10, surface: 'metal', rails: true });
    b.straight(14, { width: 6, surface: 'plank' });
    b.coinLine(3, 4, { startAhead: 3 });
    b.gap(7, 2);
    b.straight(16, { width: 12, surface: 'metal', rails: true });
    b.slope(16, -5, { width: 12, surface: 'metal', rails: true });
    b.straight(18, { width: 14, surface: 'dirt', pillars: true });
    b.finish(13);
    b.straight(14, { width: 14, surface: 'dirt', pillars: true });

    b.scatterIslands(14, 140);
  },
);

/* ------------------------------- Level 7 -------------------------- */
const level7 = makeLevel(
  {
    id: 7,
    name: 'Moving Obstacles',
    difficulty: 'hard',
    reward: 340,
    starTimes: [41, 59, 93],
    description: 'Sliding blocks and spinning arms. Time your run.',
  },
  (b) => {
    b.straight(18, { width: 13, surface: 'dirt', pillars: true });
    b.coinLine(3, 4, { startAhead: 6 });

    b.straight(34, { width: 12, surface: 'metal', rails: true, pillars: true });
    b.movingObstacle({ ahead: -28, size: [3, 3, 3], axis: 'x', distance: 4.2, speed: 1.3 });
    b.movingObstacle({ ahead: -20, size: [3, 3, 3], axis: 'x', distance: 4.2, speed: 1.5, phase: Math.PI });
    b.movingObstacle({ ahead: -12, size: [3, 3, 3], axis: 'x', distance: 4.2, speed: 1.1, phase: 1.2 });
    b.coinLine(5, 5, { startAhead: -30, up: 2 });

    b.checkpoint(13);
    b.turn(35, 28, { width: 11, surface: 'wood', rails: true, pillars: true });

    b.straight(30, { width: 12, surface: 'wood', rails: true, pillars: true });
    b.rotatingObstacle({ ahead: -24, armLength: 10, speed: 1.0 });
    b.rotatingObstacle({ ahead: -10, armLength: 10, speed: -1.3, phase: 1.5 });
    b.coinLine(4, 5, { startAhead: -26, up: 2 });

    b.checkpoint(13);
    b.turn(-35, 28, { width: 11, surface: 'wood', rails: true, pillars: true });

    b.ramp(11, 4, { width: 11, surface: 'metal' });
    b.coinArc({ count: 7, span: 16, peak: 6, startAhead: 2 });
    b.gap(17, 4);
    b.straight(20, { width: 16, surface: 'dirt', pillars: true });
    b.movingObstacle({ ahead: -12, size: [4, 3, 2], axis: 'x', distance: 5, speed: 1.6 });
    b.straight(18, { width: 12, surface: 'wood', rails: true, pillars: true });
    b.finish(13);
    b.straight(14, { width: 14, surface: 'dirt', pillars: true });

    b.scatterIslands(11, 125);
  },
);

/* ------------------------------- Level 8 -------------------------- */
const level8 = makeLevel(
  {
    id: 8,
    name: 'Monster Bridge',
    difficulty: 'hard',
    reward: 380,
    starTimes: [24, 35, 55],
    description: 'The longest bridge in the game, and it is not empty.',
  },
  (b) => {
    b.straight(16, { width: 13, surface: 'dirt', pillars: true });
    b.booster(7, { width: 10, power: 1.1 });

    b.bridge(44, 8);
    b.coinLine(8, 5, { startAhead: 4 });
    b.movingObstacle({ ahead: -34, size: [2.6, 2.6, 2.6], axis: 'x', distance: 2.6, speed: 1.4 });
    b.movingObstacle({ ahead: -18, size: [2.6, 2.6, 2.6], axis: 'x', distance: 2.6, speed: 1.7, phase: 2 });

    b.straight(10, { width: 12, surface: 'wood', pillars: true });
    b.checkpoint(12);

    b.ramp(10, 3.2, { width: 10, surface: 'metal' });
    b.coinArc({ count: 6, span: 18, peak: 5, startAhead: 2 });
    b.gap(18, 3.2);
    b.straight(14, { width: 13, surface: 'wood', pillars: true });

    b.turn(30, 30, { width: 10, surface: 'wood', rails: true, pillars: true });
    b.bridge(38, 6.5);
    b.coinLine(7, 5, { startAhead: 4 });
    b.rotatingObstacle({ ahead: -26, armLength: 6.2, speed: 1.2 });
    b.turn(-30, 30, { width: 10, surface: 'wood', rails: true, pillars: true });

    b.straight(12, { width: 13, surface: 'wood', pillars: true });
    b.checkpoint(13);

    b.slope(14, -3.5, { width: 12, surface: 'metal', rails: true, pillars: true });
    b.straight(24, { width: 12, surface: 'wood', rails: true, pillars: true });
    b.coinLine(4, 5, { startAhead: 4 });
    b.finish(13);
    b.straight(16, { width: 14, surface: 'dirt', pillars: true });

    b.scatterIslands(13, 135);
  },
);

/* ------------------------------- Level 9 -------------------------- */
const level9 = makeLevel(
  {
    id: 9,
    name: 'Extreme Jump',
    difficulty: 'extreme',
    reward: 450,
    starTimes: [40, 57, 91],
    description: 'Four monster gaps. Full throttle or fall.',
    deathY: -28,
  },
  (b) => {
    b.straight(22, { width: 14, surface: 'dirt', pillars: true });
    b.booster(10, { width: 11, power: 1.3 });
    b.coinLine(4, 4, { startAhead: 4 });

    const jumps: Array<[number, number, number, number]> = [
      [16, 7.5, 30, 24],
      [15, 7, 28, 24],
      [17, 8.5, 32, 26],
      [16, 8, 30, 26],
    ];
    jumps.forEach(([run, rise, gapLen, padLen], i) => {
      b.booster(7, { width: 10, power: 1.25 });
      b.ramp(run, rise, { width: 11, surface: 'metal' });
      b.coinArc({ count: 10, span: gapLen - 4, peak: 10, startAhead: 3 });
      b.gap(gapLen, rise);
      b.straight(padLen, { width: 18, surface: 'dirt', pillars: true });
      if (i === 1) b.checkpoint(16);
      if (i === 2) {
        b.turn(30, 30, { width: 12, surface: 'wood', rails: true, pillars: true });
        b.checkpoint(14);
      }
    });

    b.turn(-30, 30, { width: 12, surface: 'wood', rails: true, pillars: true });
    b.straight(24, { width: 12, surface: 'wood', rails: true, pillars: true });
    b.coinLine(5, 4, { startAhead: 4 });
    b.finish(13);
    b.straight(18, { width: 14, surface: 'dirt', pillars: true });

    b.scatterIslands(14, 150);
  },
);

/* ------------------------------ Level 10 -------------------------- */
const level10 = makeLevel(
  {
    id: 10,
    name: 'Final Challenge',
    difficulty: 'extreme',
    reward: 600,
    starTimes: [42, 60, 96],
    description: 'Everything the game has, one run, no mercy.',
    deathY: -32,
  },
  (b) => {
    b.straight(16, { width: 14, surface: 'dirt', pillars: true });
    b.booster(8, { width: 11, power: 1.2 });
    b.coinLine(3, 4, { startAhead: 4 });

    // Section 1 — narrow plank run
    b.straight(26, { width: 5, surface: 'plank', pillars: true });
    b.coinLine(5, 5, { startAhead: 3 });
    b.straight(10, { width: 12, surface: 'wood', pillars: true });
    b.checkpoint(12);

    // Section 2 — moving blocks
    b.straight(30, { width: 12, surface: 'metal', rails: true, pillars: true });
    b.movingObstacle({ ahead: -24, size: [3, 3, 3], axis: 'x', distance: 4, speed: 1.5 });
    b.movingObstacle({ ahead: -14, size: [3, 3, 3], axis: 'x', distance: 4, speed: 1.8, phase: Math.PI });
    b.coinLine(4, 5, { startAhead: -26, up: 2 });

    // Section 3 — big jump
    b.booster(7, { width: 10, power: 1.3 });
    b.ramp(15, 7, { width: 11, surface: 'metal' });
    b.coinArc({ count: 10, span: 24, peak: 10, startAhead: 3 });
    b.gap(30, 7);
    b.straight(22, { width: 18, surface: 'dirt', pillars: true });
    b.checkpoint(16);

    // Section 4 — spinning arms on a bridge
    b.turn(38, 30, { width: 11, surface: 'wood', rails: true, pillars: true });
    b.bridge(34, 7);
    b.rotatingObstacle({ ahead: -28, armLength: 6.6, speed: 1.3 });
    b.rotatingObstacle({ ahead: -14, armLength: 6.6, speed: -1.5, phase: 1.1 });
    b.coinLine(6, 5, { startAhead: -30, up: 2 });
    b.turn(-38, 30, { width: 11, surface: 'wood', rails: true, pillars: true });
    b.straight(12, { width: 13, surface: 'wood', pillars: true });
    b.checkpoint(13);

    // Section 5 — sky hops, every one launched off its own kicker
    b.ramp(12, 5, { width: 11, surface: 'metal' });
    b.gap(18, 5);
    b.straight(14, { width: 12, surface: 'metal', rails: true });
    b.coinLine(2, 4, { startAhead: 3 });
    b.ramp(9, 2.4, { width: 11, surface: 'metal' });
    b.gap(13, 2.4);
    b.straight(14, { width: 12, surface: 'metal', rails: true });
    b.coinLine(2, 4, { startAhead: 3 });
    b.ramp(9, 2.6, { width: 11, surface: 'metal' });
    b.gap(13, 2.6);
    b.straight(18, { width: 14, surface: 'metal', rails: true });
    b.checkpoint(14);

    // Run home
    b.slope(18, -6, { width: 12, surface: 'metal', rails: true, pillars: true });
    b.booster(8, { width: 10, power: 1.2 });
    b.straight(28, { width: 12, surface: 'wood', rails: true, pillars: true });
    b.coinLine(6, 4, { startAhead: 4 });
    b.finish(13);
    b.straight(18, { width: 14, surface: 'dirt', pillars: true });

    b.scatterIslands(16, 160);
  },
);

/* ------------------------------------------------------------------ *
 * The catalogue
 *
 * Levels 1-10 are the hand-built tracks above. 11-200 are generated from
 * their id by levelGen.ts, on a difficulty curve that runs continuously from
 * the first to the last.
 *
 * Only two things are ever eager: the ten hand-built tracks, and the cheap
 * *plan* of every generated one (name, difficulty, par times) that the track
 * list needs. Geometry for a generated track is built the moment it is
 * driven and not before — which is the only reason 200 tracks cost nothing.
 * ------------------------------------------------------------------ */

const HAND_BUILT: LevelConfig[] = [
  level1,
  level2,
  level3,
  level4,
  level5,
  level6,
  level7,
  level8,
  level9,
  level10,
];

/** Total tracks in the game. */
export const TOTAL_LEVELS = LAST_LEVEL_ID;

export const FIRST_LEVEL_ID = 1;

function summarise(level: LevelConfig | LevelPlan): LevelSummary {
  return {
    id: level.id,
    name: level.name,
    difficulty: level.difficulty,
    reward: level.reward,
    starTimes: level.starTimes,
    description: level.description,
  };
}

/** Every track in id order, cheap enough to hold all 200 in memory. */
export const LEVEL_SUMMARIES: LevelSummary[] = [
  ...HAND_BUILT.map(summarise),
  ...Array.from({ length: LAST_LEVEL_ID - FIRST_GENERATED_ID + 1 }, (_, i) =>
    summarise(planLevel(FIRST_GENERATED_ID + i)),
  ),
];

const SUMMARY_BY_ID: Record<number, LevelSummary> = Object.fromEntries(
  LEVEL_SUMMARIES.map((l) => [l.id, l]),
);

export function isValidLevelId(id: number): boolean {
  return Number.isInteger(id) && id >= FIRST_LEVEL_ID && id <= TOTAL_LEVELS;
}

export function getLevelSummary(id: number): LevelSummary | undefined {
  return SUMMARY_BY_ID[id];
}

/**
 * Built geometry, most-recent-first. Three entries is enough to cover
 * retrying the current track and stepping straight into the next one, without
 * holding 200 tracks' worth of pieces alive.
 */
const BUILT_CACHE = new Map<number, LevelConfig>();
const BUILT_CACHE_LIMIT = 3;

export function getLevel(id: number): LevelConfig | undefined {
  if (!isValidLevelId(id)) return undefined;
  if (id < FIRST_GENERATED_ID) return HAND_BUILT[id - 1];

  const cached = BUILT_CACHE.get(id);
  if (cached) return cached;

  const level = buildGeneratedLevel(id);
  if (BUILT_CACHE.size >= BUILT_CACHE_LIMIT) {
    const oldest = BUILT_CACHE.keys().next().value;
    if (oldest !== undefined) BUILT_CACHE.delete(oldest);
  }
  BUILT_CACHE.set(id, level);
  return level;
}

/**
 * Every track, fully built. Only for the offline validator
 * (`npm run validate:levels`) — never call this from the app.
 */
export function buildAllLevels(): LevelConfig[] {
  return Array.from({ length: TOTAL_LEVELS }, (_, i) =>
    i < FIRST_GENERATED_ID - 1 ? HAND_BUILT[i] : buildGeneratedLevel(i + 1),
  );
}

/* ------------------------------- chapters -------------------------- */

export const LEVELS_PER_CHAPTER = 20;

export interface Chapter {
  index: number;
  name: string;
  subtitle: string;
  firstId: number;
  lastId: number;
}

const CHAPTER_NAMES: Array<[string, string]> = [
  ['Sunset Islands', 'Where every driver starts'],
  ['Coral Bay', 'Longer runs, real jumps'],
  ['Iron Docks', 'Narrow steel and sliding blockers'],
  ['Jungle Ridge', 'Climbs, drops and spinning arms'],
  ['Storm Coast', 'The rails start coming off'],
  ['Neon Heights', 'Boosted air over wide gaps'],
  ['Volcano Rim', 'No rails, no second chances'],
  ['Frozen Peaks', 'Long tracks, few checkpoints'],
  ['Sky Circuit', 'Hop chains above the ocean'],
  ["Legends' Run", 'Everything the game has'],
];

export const CHAPTERS: Chapter[] = CHAPTER_NAMES.map(([name, subtitle], i) => ({
  index: i,
  name,
  subtitle,
  firstId: i * LEVELS_PER_CHAPTER + 1,
  lastId: Math.min(TOTAL_LEVELS, (i + 1) * LEVELS_PER_CHAPTER),
}));

/** Which chapter a track belongs to. Clamped, so a bad id never throws. */
export function chapterIndexOf(levelId: number): number {
  return Math.min(CHAPTERS.length - 1, Math.max(0, Math.floor((levelId - 1) / LEVELS_PER_CHAPTER)));
}

export function summariesForChapter(index: number): LevelSummary[] {
  const chapter = CHAPTERS[index] ?? CHAPTERS[0];
  return LEVEL_SUMMARIES.slice(chapter.firstId - 1, chapter.lastId);
}

export const DIFFICULTY_META: Record<Difficulty, { label: string; color: string; ring: string }> = {
  easy: { label: 'Easy', color: '#5fe832', ring: 'ring-toxic-500/60' },
  medium: { label: 'Medium', color: '#ffb03a', ring: 'ring-flame-400/60' },
  hard: { label: 'Hard', color: '#ff6b6b', ring: 'ring-red-400/60' },
  extreme: { label: 'Extreme', color: '#a25cff', ring: 'ring-grape-500/60' },
};
