/**
 * Level sanity checker.
 *
 * Structural checks (finite geometry, spawn on track, reachable finish) plus a
 * forward simulation of a full-throttle lap that works out, gap by gap,
 * whether the *starting* truck can actually clear every jump.
 *
 * The simulation exists because the obvious shortcut — "assume the truck
 * arrives at each ramp at top speed" — is badly wrong. Run-ups in this game
 * are 15-30m long, the truck needs far more than that to reach its limit, and
 * a tall ramp then eats most of the kinetic energy it did build. Measured
 * against the real game, the shortcut over-predicted ramp-lip speed by ~85%.
 *
 * Run with `npm run validate:levels`.
 */
import { build } from 'esbuild';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';

const root = path.resolve('.');
const outfile = path.join(root, '.levels.bundle.mjs');

await build({
  entryPoints: [path.join(root, 'src/data/levels.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile,
  logLevel: 'error',
  alias: { '@': path.join(root, 'src') },
});

// Every track, hand-built and generated, fully built. The app itself only
// ever builds the one being driven — this is the offline sweep over all 200.
const { buildAllLevels } = await import(pathToFileURL(outfile).href);
const LEVELS = buildAllLevels();

/* ---- kept in step with src/game/physics/vehicleTuning.ts (base truck) ---- */
const GRAVITY = 20;
const ratio = (stat) => (stat - 1) / 18;
const MAX_SPEED = 22 + ratio(5) * 20;
const ENGINE_ACCEL = 24 + ratio(5) * 20;
const BOOST_DV = 5.5; // per unit of pad power
const OVERSPEED_BLEED = 0.8; // per second, above max speed
const SAFETY_MARGIN = 1.15; // want 15% more reach than the gap needs

let failures = 0;
let warnings = 0;
const fail = (m) => {
  failures += 1;
  console.log('  FAIL  ' + m);
};
const warn = (m) => {
  warnings += 1;
  console.log('  WARN  ' + m);
};

/* ------------------------------ maths ------------------------------ */

function rotate(q, v) {
  const [x, y, z, w] = q;
  const [vx, vy, vz] = v;
  const tx = 2 * (y * vz - z * vy);
  const ty = 2 * (z * vx - x * vz);
  const tz = 2 * (x * vy - y * vx);
  return [
    vx + w * tx + (y * tz - z * ty),
    vy + w * ty + (z * tx - x * tz),
    vz + w * tz + (x * ty - y * tx),
  ];
}

/** Horizontal distance covered by a projectile launched at v over a drop. */
function projectileRange(v, angle, drop) {
  const vy = v * Math.sin(angle);
  const disc = vy * vy + 2 * GRAVITY * drop;
  if (disc < 0) return 0;
  return ((v * Math.cos(angle)) / GRAVITY) * (vy + Math.sqrt(disc));
}

/** Integrate speed along one slab under full throttle. */
function driveAlong(v, slabLength, slopeAngle) {
  const stepCount = Math.max(1, Math.ceil(slabLength / 0.5));
  const ds = slabLength / stepCount;
  let speed = v;
  for (let i = 0; i < stepCount; i += 1) {
    const headroom = Math.max(0, 1 - Math.pow(Math.max(0, speed) / MAX_SPEED, 2.5));
    let a = ENGINE_ACCEL * headroom - GRAVITY * Math.sin(slopeAngle);
    // Bleed anything the boost pads pushed above the truck's own limit.
    if (speed > MAX_SPEED) a -= (speed - MAX_SPEED) * OVERSPEED_BLEED;
    const v2 = speed * speed + 2 * a * ds;
    speed = v2 <= 0.01 ? 0.1 : Math.sqrt(v2);
  }
  return speed;
}

/* ------------------------------ checks ----------------------------- */

console.log(
  `Base truck: top speed ${MAX_SPEED.toFixed(1)} m/s (${(MAX_SPEED * 3.6).toFixed(0)} km/h), ` +
    `accel ${ENGINE_ACCEL.toFixed(0)} m/s^2, gravity ${GRAVITY}\n`,
);

for (const level of LEVELS) {
  const counts = {};
  let bad = 0;
  for (const piece of level.track) {
    counts[piece.type] = (counts[piece.type] ?? 0) + 1;
    const nums = [];
    for (const key of ['position', 'quaternion', 'size']) {
      if (Array.isArray(piece[key])) nums.push(...piece[key]);
    }
    if (nums.some((n) => typeof n !== 'number' || !Number.isFinite(n))) bad += 1;
    if (piece.size && piece.size.some((s) => s <= 0)) bad += 1;
  }

  const slabs = level.track.filter((p) => p.type === 'platform' || p.type === 'ramp');
  const solids = slabs.length + (counts.wall ?? 0);

  console.log(
    `L${String(level.id).padStart(2)} ${level.name.padEnd(18)} ` +
      `pieces=${String(level.track.length).padStart(3)} solids=${String(solids).padStart(3)} ` +
      `cps=${level.checkpointCount} coins=${String(level.coinCount).padStart(2)} death=${level.deathY}`,
  );

  if (bad) fail(`${level.name}: ${bad} pieces with non-finite or zero-size values`);
  if (!counts.finish) fail(`${level.name}: no finish line`);
  if (counts.finish > 1) fail(`${level.name}: ${counts.finish} finish lines`);
  if (level.coinCount !== (counts.coin ?? 0)) fail(`${level.name}: coinCount mismatch`);
  if (level.checkpointCount !== (counts.checkpoint ?? 0)) {
    fail(`${level.name}: checkpointCount mismatch`);
  }
  if (solids > 260) fail(`${level.name}: ${solids} solid bodies is over budget`);

  const spawn = level.spawn.position;
  if (spawn.some((n) => !Number.isFinite(n))) fail(`${level.name}: spawn is not finite`);
  if (spawn[1] <= level.deathY + 4) fail(`${level.name}: spawn y=${spawn[1]} too close to deathY`);

  const aboveSlab = (point) =>
    slabs.some((q) => {
      const dx = point[0] - q.position[0];
      const dz = point[2] - q.position[2];
      const dy = point[1] - q.position[1];
      const reach = Math.max(q.size[0], q.size[2]) / 2 + 1;
      return Math.hypot(dx, dz) < reach && dy > 0 && dy < 6;
    });

  if (!aboveSlab(spawn)) {
    fail(`${level.name}: spawn ${spawn.map((n) => n.toFixed(1))} is not above any track slab`);
  }
  for (const p of level.track) {
    if (p.type === 'checkpoint' && !aboveSlab(p.respawn)) {
      fail(`${level.name}: checkpoint ${p.index} respawn is off-track`);
    }
  }

  const finish = level.track.find((p) => p.type === 'finish');
  if (finish) {
    const d = Math.hypot(finish.position[0] - spawn[0], finish.position[2] - spawn[2]);
    if (d < 40) fail(`${level.name}: finish is only ${d.toFixed(0)}m from spawn`);
  }

  /* ---------------------- full-throttle lap sim ---------------------- */
  const boosters = level.track.filter((p) => p.type === 'booster');
  let v = 0.1;

  for (let i = 0; i < slabs.length; i += 1) {
    const a = slabs[i];
    const fwdA = rotate(a.quaternion, [0, 0, 1]);
    const upA = rotate(a.quaternion, [0, 1, 0]);
    const slope = Math.asin(Math.max(-1, Math.min(1, fwdA[1])));

    // A pad sitting on this slab adds its kick as the truck drives over it.
    for (const pad of boosters) {
      const d = Math.hypot(pad.position[0] - a.position[0], pad.position[2] - a.position[2]);
      if (d < a.size[2] / 2 + 1) v += BOOST_DV * pad.power;
    }

    v = driveAlong(v, a.size[2], slope);

    if (i === slabs.length - 1) break;

    const b = slabs[i + 1];
    const fwdB = rotate(b.quaternion, [0, 0, 1]);
    const upB = rotate(b.quaternion, [0, 1, 0]);

    const lip = [0, 1, 2].map(
      (k) => a.position[k] + (fwdA[k] * a.size[2]) / 2 + (upA[k] * a.size[1]) / 2,
    );
    const land = [0, 1, 2].map(
      (k) => b.position[k] - (fwdB[k] * b.size[2]) / 2 + (upB[k] * b.size[1]) / 2,
    );

    const gap = Math.hypot(land[0] - lip[0], land[2] - lip[2]);
    if (gap < 1.5) continue;

    const drop = lip[1] - land[1];
    const reach = projectileRange(v, slope, drop);
    const label =
      `${level.name}: ${gap.toFixed(1)}m gap after a ${(slope * 57.3).toFixed(0)} deg ramp ` +
      `(drop ${drop.toFixed(1)}m) — arrives at ${v.toFixed(1)} m/s, reaches ${reach.toFixed(1)}m`;

    if (reach < gap) fail(label + '  << CANNOT CLEAR');
    else if (reach < gap * SAFETY_MARGIN) warn(label + '  << very tight');
    else console.log(`     ok  ${label}`);

    // Landing keeps roughly the horizontal speed it left with.
    v = Math.max(4, v * 0.94);
  }
}

fs.rmSync(outfile, { force: true });
console.log(
  failures === 0
    ? `\nAll level checks passed (${warnings} warning${warnings === 1 ? '' : 's'}).`
    : `\n${failures} check(s) failed, ${warnings} warning(s).`,
);
process.exit(failures === 0 ? 0 : 1);
