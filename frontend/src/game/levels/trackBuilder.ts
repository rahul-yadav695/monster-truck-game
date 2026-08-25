import * as THREE from 'three';
import type { Quat, SurfaceKind, TrackPiece, Vec3 } from '@/types';

export const TRACK_THICKNESS = 0.5;
export const DEFAULT_TRACK_WIDTH = 10;

const X_AXIS = new THREE.Vector3(1, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);

const _q = new THREE.Quaternion();
const _qPitch = new THREE.Quaternion();
const _e = new THREE.Euler();

interface SurfaceOptions {
  width?: number;
  surface?: SurfaceKind;
  rails?: boolean;
  pillars?: boolean;
}

interface CoinArcOptions {
  count?: number;
  span?: number;
  peak?: number;
  startAhead?: number;
  lateral?: number;
}

/**
 * A cursor-based builder that lays out track pieces along a path.
 *
 * The cursor always sits on the *top surface* at the *end* of the last piece,
 * so pieces chain together without manual coordinate maths. Levels are written
 * as short readable scripts (see `src/data/levels.ts`).
 */
export class TrackBuilder {
  readonly pieces: TrackPiece[] = [];
  readonly spawn: { position: Vec3; yaw: number };

  private pos = new THREE.Vector3();
  private yaw = 0;
  private idCounter = 0;
  private checkpointCounter = 0;
  private coins = 0;
  private spawnSet = false;

  constructor(start: Vec3 = [0, 0, 0], yawDeg = 0) {
    this.pos.set(start[0], start[1], start[2]);
    this.yaw = THREE.MathUtils.degToRad(yawDeg);
    // Provisional; overwritten by the first real piece of track laid down.
    this.spawn = { position: [start[0], start[1] + 1.6, start[2]], yaw: this.yaw };
  }

  /* ----------------------------- helpers ---------------------------- */

  private nextId(prefix: string): string {
    this.idCounter += 1;
    return prefix + '-' + this.idCounter;
  }

  private forward(target = new THREE.Vector3()): THREE.Vector3 {
    return target.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
  }

  private right(target = new THREE.Vector3()): THREE.Vector3 {
    return target.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
  }

  private orientation(pitch = 0): Quat {
    _e.set(0, this.yaw, 0);
    _q.setFromEuler(_e);
    if (pitch !== 0) {
      _qPitch.setFromAxisAngle(X_AXIS, pitch);
      _q.multiply(_qPitch);
    }
    return [_q.x, _q.y, _q.z, _q.w];
  }

  /** World position offset from the cursor: ahead / to the right / up. */
  private offset(ahead: number, lateral: number, up: number): Vec3 {
    const f = this.forward(new THREE.Vector3()).multiplyScalar(ahead);
    const r = this.right(new THREE.Vector3()).multiplyScalar(lateral);
    return [this.pos.x + f.x + r.x, this.pos.y + up, this.pos.z + f.z + r.z];
  }

  get cursor(): Vec3 {
    return [this.pos.x, this.pos.y, this.pos.z];
  }

  get heading(): number {
    return this.yaw;
  }

  get checkpointCount(): number {
    return this.checkpointCounter;
  }

  get coinCount(): number {
    return this.coins;
  }

  /* --------------------------- track pieces -------------------------- */

  /** Internal: lays a (possibly inclined) slab and advances the cursor. */
  private slab(type: 'platform' | 'ramp', run: number, rise: number, opts: SurfaceOptions): this {
    const width = opts.width ?? DEFAULT_TRACK_WIDTH;
    const length = Math.hypot(run, rise);
    const pitch = -Math.atan2(rise, run);
    const quaternion = this.orientation(pitch);

    const fwd = this.forward(new THREE.Vector3());
    const start = this.pos.clone();
    const end = start.clone().addScaledVector(fwd, run);
    end.y += rise;

    // The truck starts a little way onto the first piece of track that exists,
    // so a level may reposition its cursor freely before laying anything down.
    if (!this.spawnSet) {
      const spawnPoint = start.clone().addScaledVector(fwd, Math.min(3, run * 0.25));
      this.spawn.position = [spawnPoint.x, spawnPoint.y + 1.7, spawnPoint.z];
      this.spawn.yaw = this.yaw;
      this.spawnSet = true;
    }

    const mid = start.clone().add(end).multiplyScalar(0.5);
    const localUp = UP.clone().applyQuaternion(
      new THREE.Quaternion(quaternion[0], quaternion[1], quaternion[2], quaternion[3]),
    );
    mid.addScaledVector(localUp, -TRACK_THICKNESS / 2);

    this.pieces.push({
      id: this.nextId(type),
      type,
      position: [mid.x, mid.y, mid.z],
      quaternion,
      size: [width, TRACK_THICKNESS, length],
      surface: opts.surface ?? 'wood',
      rails: opts.rails,
      pillars: opts.pillars,
    });

    this.pos.copy(end);
    return this;
  }

  /** Flat track segment. */
  straight(length: number, opts: SurfaceOptions = {}): this {
    return this.slab('platform', length, 0, opts);
  }

  /** Inclined track segment (positive rise goes up, negative goes down). */
  slope(run: number, rise: number, opts: SurfaceOptions = {}): this {
    return this.slab('ramp', run, rise, opts);
  }

  /** A launch ramp. */
  ramp(run: number, rise: number, opts: SurfaceOptions = {}): this {
    return this.slab('ramp', run, rise, { rails: false, ...opts });
  }

  /** Empty space. The truck has to jump it. */
  gap(length: number, drop = 0): this {
    const fwd = this.forward(new THREE.Vector3());
    this.pos.addScaledVector(fwd, length);
    this.pos.y -= drop;
    return this;
  }

  /** Move the cursor without creating geometry. */
  jumpTo(position: Vec3, yawDeg?: number): this {
    this.pos.set(position[0], position[1], position[2]);
    if (yawDeg !== undefined) this.yaw = THREE.MathUtils.degToRad(yawDeg);
    return this;
  }

  /** Rotate the heading in place (sharp corner). */
  rotate(deg: number): this {
    this.yaw += THREE.MathUtils.degToRad(deg);
    return this;
  }

  /**
   * Smooth arc built from short overlapping segments. Positive = right.
   *
   * The step angle has to stay small: each segment carries its own straight
   * rails, so at every joint the rail of one segment cuts into the next
   * segment's lane by roughly (chord / 2) * sin(step). At 12 degrees that is
   * over half a metre of barrier sticking into the driving line, which throws
   * the truck off the track. At 6 degrees it is under the rail's own
   * thickness, so the barrier reads as continuous.
   */
  turn(deg: number, radius: number, opts: SurfaceOptions = {}): this {
    const width = opts.width ?? DEFAULT_TRACK_WIDTH;
    const steps = Math.max(2, Math.ceil(Math.abs(deg) / 6));
    const stepRad = THREE.MathUtils.degToRad(deg) / steps;
    const chord = 2 * radius * Math.sin(Math.abs(stepRad) / 2);
    // Extend each segment so the inner edges of neighbouring slabs meet.
    const overlap = (width / 2) * Math.tan(Math.abs(stepRad) / 2);
    for (let i = 0; i < steps; i += 1) {
      this.yaw += stepRad / 2;
      this.slab('platform', chord + overlap, 0, opts);
      this.pos.addScaledVector(this.forward(new THREE.Vector3()), -overlap);
      this.yaw += stepRad / 2;
    }
    return this;
  }

  /** A narrow plank bridge with side rails. */
  bridge(length: number, width = 6): this {
    return this.straight(length, { width, surface: 'plank', rails: true, pillars: true });
  }

  /** A vertical wall / barrier. `lateral` is the sideways offset from the cursor. */
  wall(
    lengthAlong: number,
    height: number,
    opts: { ahead?: number; lateral?: number; thickness?: number; color?: string } = {},
  ): this {
    const { ahead = 0, lateral = 0, thickness = 0.6, color } = opts;
    const p = this.offset(ahead, lateral, height / 2);
    this.pieces.push({
      id: this.nextId('wall'),
      type: 'wall',
      position: p,
      quaternion: this.orientation(0),
      size: [thickness, height, lengthAlong],
      color,
    });
    return this;
  }

  /* --------------------------- interactive --------------------------- */

  checkpoint(width = DEFAULT_TRACK_WIDTH, ahead = 0): this {
    const p = this.offset(ahead, 0, 2.6);
    const respawn = this.offset(ahead, 0, 1.8);
    this.pieces.push({
      id: this.nextId('cp'),
      type: 'checkpoint',
      position: p,
      quaternion: this.orientation(0),
      index: this.checkpointCounter,
      width,
      respawn,
      respawnYaw: this.yaw,
    });
    this.checkpointCounter += 1;
    return this;
  }

  finish(width = DEFAULT_TRACK_WIDTH, ahead = 0): this {
    const p = this.offset(ahead, 0, 2.8);
    this.pieces.push({
      id: this.nextId('finish'),
      type: 'finish',
      position: p,
      quaternion: this.orientation(0),
      width,
    });
    return this;
  }

  coin(ahead = 0, lateral = 0, up = 1.6): this {
    this.pieces.push({
      id: this.nextId('coin'),
      type: 'coin',
      position: this.offset(ahead, lateral, up),
    });
    this.coins += 1;
    return this;
  }

  /** A straight line of coins hovering above the track ahead of the cursor. */
  coinLine(
    count: number,
    spacing = 4,
    opts: { startAhead?: number; lateral?: number; up?: number } = {},
  ): this {
    const { startAhead = 4, lateral = 0, up = 1.7 } = opts;
    for (let i = 0; i < count; i += 1) {
      this.coin(startAhead + i * spacing, lateral, up);
    }
    return this;
  }

  /** Coins arranged on a jump arc — reward for hitting the ramp properly. */
  coinArc(opts: CoinArcOptions = {}): this {
    const { count = 7, span = 20, peak = 6, startAhead = 2, lateral = 0 } = opts;
    for (let i = 0; i < count; i += 1) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const up = 2 + Math.sin(t * Math.PI) * peak;
      this.coin(startAhead + t * span, lateral, up);
    }
    return this;
  }

  obstacle(
    kind: 'crate' | 'barrel' | 'cone' | 'tire',
    opts: { ahead?: number; lateral?: number; scale?: number; dynamic?: boolean; up?: number } = {},
  ): this {
    const { ahead = 0, lateral = 0, scale = 1, dynamic = false, up = 0 } = opts;
    this.pieces.push({
      id: this.nextId('obs'),
      type: 'obstacle',
      kind,
      position: this.offset(ahead, lateral, up),
      quaternion: this.orientation(0),
      scale,
      dynamic,
    });
    return this;
  }

  /** A block sliding back and forth across the track. */
  movingObstacle(
    opts: {
      ahead?: number;
      lateral?: number;
      up?: number;
      size?: Vec3;
      axis?: 'x' | 'y' | 'z';
      distance?: number;
      speed?: number;
      phase?: number;
    } = {},
  ): this {
    const {
      ahead = 0,
      lateral = 0,
      up = 1.2,
      size = [2.4, 2.4, 2.4] as Vec3,
      axis = 'x',
      distance = 4,
      speed = 1.2,
      phase = 0,
    } = opts;
    this.pieces.push({
      id: this.nextId('mov'),
      type: 'movingObstacle',
      position: this.offset(ahead, lateral, up),
      quaternion: this.orientation(0),
      size,
      axis,
      distance,
      speed,
      phase,
    });
    return this;
  }

  /** A spinning arm sweeping the track. */
  rotatingObstacle(
    opts: {
      ahead?: number;
      lateral?: number;
      up?: number;
      armLength?: number;
      thickness?: number;
      speed?: number;
      phase?: number;
    } = {},
  ): this {
    const {
      ahead = 0,
      lateral = 0,
      up = 1.1,
      armLength = 9,
      thickness = 0.9,
      speed = 1.1,
      phase = 0,
    } = opts;
    this.pieces.push({
      id: this.nextId('rot'),
      type: 'rotatingObstacle',
      position: this.offset(ahead, lateral, up),
      quaternion: this.orientation(0),
      armLength,
      thickness,
      speed,
      phase,
    });
    return this;
  }

  /**
   * Speed pad. Driving over it kicks the truck forward.
   *
   * It lays its own flat run of track and advances the cursor, so the pad
   * always sits on a surface the truck actually drives over. An earlier
   * version only placed the sensor and left the cursor alone — which meant a
   * pad written just before a ramp ended up buried inside the ramp, several
   * metres below the driving surface, and never fired.
   */
  booster(length = 6, opts: { width?: number; power?: number; surface?: SurfaceKind } = {}): this {
    const { width = 10, power = 1, surface = 'metal' } = opts;
    const p = this.offset(length / 2, 0, 0.07);
    this.pieces.push({
      id: this.nextId('boost'),
      type: 'booster',
      position: p,
      quaternion: this.orientation(0),
      size: [width * 0.72, 0.14, length],
      power,
    });
    return this.straight(length, { width, surface, pillars: true });
  }

  decor(
    kind: 'island' | 'palm' | 'rock' | 'arch',
    opts: { ahead?: number; lateral?: number; up?: number; scale?: number } = {},
  ): this {
    const { ahead = 0, lateral = 0, up = 0, scale = 1 } = opts;
    this.pieces.push({
      id: this.nextId('decor'),
      type: 'decor',
      kind,
      position: this.offset(ahead, lateral, up),
      scale,
    });
    return this;
  }

  /** Scatter decorative islands around the current cursor to fill the void. */
  scatterIslands(count: number, spread = 90): this {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + i * 0.7;
      const dist = spread * (0.55 + ((i * 37) % 100) / 220);
      this.pieces.push({
        id: this.nextId('decor'),
        type: 'decor',
        kind: 'island',
        position: [
          this.pos.x + Math.cos(angle) * dist,
          this.pos.y - 14 - ((i * 13) % 9),
          this.pos.z + Math.sin(angle) * dist,
        ],
        scale: 1 + ((i * 17) % 10) / 6,
      });
    }
    return this;
  }
}
