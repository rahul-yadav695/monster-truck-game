import * as THREE from 'three';
import type { LevelConfig, Vec3 } from '@/types';

/**
 * High-frequency, non-reactive game state.
 *
 * Anything that changes every frame lives here rather than in a React store,
 * so driving never triggers a re-render. The HUD samples this object from a
 * single rAF loop and writes straight to the DOM.
 */
export interface GameRuntime {
  /* timing */
  elapsedMs: number;
  timerRunning: boolean;

  /* telemetry */
  speedKph: number;
  rpm: number;
  nitro: number;
  grounded: boolean;
  airtimeMs: number;
  wheelsOnGround: number;

  /* progress */
  coins: number;
  coinsTotal: number;
  checkpointIndex: number;
  checkpointTotal: number;
  progress: number;
  distanceTravelled: number;
  crashes: number;

  /* respawn */
  respawnPosition: THREE.Vector3;
  respawnYaw: number;

  /* level */
  levelId: number;
  deathY: number;

  /* internal */
  truckPosition: THREE.Vector3;
  truckQuaternion: THREE.Quaternion;
  truckVelocity: THREE.Vector3;
  startPosition: THREE.Vector3;
  finishPosition: THREE.Vector3;
  totalDistance: number;
  collectedCoinIds: Set<string>;
  passedCheckpointIds: Set<string>;
  bestAirtimeMs: number;
}

export const runtime: GameRuntime = {
  elapsedMs: 0,
  timerRunning: false,
  speedKph: 0,
  rpm: 0,
  nitro: 1,
  grounded: true,
  airtimeMs: 0,
  wheelsOnGround: 4,
  coins: 0,
  coinsTotal: 0,
  checkpointIndex: -1,
  checkpointTotal: 0,
  progress: 0,
  distanceTravelled: 0,
  crashes: 0,
  respawnPosition: new THREE.Vector3(),
  respawnYaw: 0,
  levelId: 1,
  deathY: -22,
  truckPosition: new THREE.Vector3(),
  truckQuaternion: new THREE.Quaternion(),
  truckVelocity: new THREE.Vector3(),
  startPosition: new THREE.Vector3(),
  finishPosition: new THREE.Vector3(),
  totalDistance: 1,
  collectedCoinIds: new Set<string>(),
  passedCheckpointIds: new Set<string>(),
  bestAirtimeMs: 0,
};

export function resetRuntime(level: LevelConfig): void {
  const finish = level.track.find((p) => p.type === 'finish');
  const finishPos: Vec3 = finish && 'position' in finish ? finish.position : [0, 0, 0];

  runtime.elapsedMs = 0;
  runtime.timerRunning = false;
  runtime.speedKph = 0;
  runtime.rpm = 0;
  runtime.nitro = 1;
  runtime.grounded = true;
  runtime.airtimeMs = 0;
  runtime.wheelsOnGround = 4;
  runtime.coins = 0;
  runtime.coinsTotal = level.coinCount;
  runtime.checkpointIndex = -1;
  runtime.checkpointTotal = level.checkpointCount;
  runtime.progress = 0;
  runtime.distanceTravelled = 0;
  runtime.crashes = 0;
  runtime.levelId = level.id;
  runtime.deathY = level.deathY;
  runtime.respawnPosition.set(...level.spawn.position);
  runtime.respawnYaw = level.spawn.yaw;
  runtime.truckPosition.set(...level.spawn.position);
  runtime.truckQuaternion.setFromEuler(new THREE.Euler(0, level.spawn.yaw, 0));
  runtime.truckVelocity.set(0, 0, 0);
  runtime.startPosition.set(...level.spawn.position);
  runtime.finishPosition.set(...finishPos);
  runtime.totalDistance = Math.max(1, runtime.startPosition.distanceTo(runtime.finishPosition));
  runtime.collectedCoinIds.clear();
  runtime.passedCheckpointIds.clear();
  runtime.bestAirtimeMs = 0;
}

/* ------------------------------------------------------------------ *
 * Tiny typed event bus for one-shot gameplay events (sounds, toasts).
 * ------------------------------------------------------------------ */

export interface GameEvents {
  coin: { total: number };
  checkpoint: { index: number; total: number };
  finish: undefined;
  crash: { reason: 'fall' | 'flip' };
  respawn: undefined;
  land: { impact: number };
  jump: undefined;
  boost: undefined;
  hit: { impact: number };
}

type Handler<K extends keyof GameEvents> = (payload: GameEvents[K]) => void;

const listeners = new Map<keyof GameEvents, Set<Handler<never>>>();

export function onGameEvent<K extends keyof GameEvents>(type: K, handler: Handler<K>): () => void {
  let set = listeners.get(type);
  if (!set) {
    set = new Set();
    listeners.set(type, set);
  }
  set.add(handler as Handler<never>);
  return () => {
    set?.delete(handler as Handler<never>);
  };
}

export function emitGameEvent<K extends keyof GameEvents>(type: K, payload: GameEvents[K]): void {
  const set = listeners.get(type);
  if (!set) return;
  for (const handler of set) {
    try {
      (handler as Handler<K>)(payload);
    } catch (err) {
      // A misbehaving listener must never take the game loop down.
      console.warn('[game event]', type, err);
    }
  }
}

export function clearGameEvents(): void {
  listeners.clear();
}
