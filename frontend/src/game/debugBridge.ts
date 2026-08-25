import * as THREE from 'three';
import { runtime } from '@/game/runtime';
import { useGameStore } from '@/stores/gameStore';
import { getActiveVehicle } from '@/game/physics/vehicleRegistry';
import { getLevel } from '@/data/levels';

/**
 * Development-only introspection hooks.
 *
 * These let the automated smoke test (and a human poking at the console) read
 * live game state and shove the truck around without waiting for a full lap.
 * `import.meta.env.DEV` is statically replaced at build time, so this whole
 * module is dead-code-eliminated from production bundles.
 */

interface DebugSnapshot {
  status: string;
  levelId: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Y component of the chassis' up vector: 1 upright, -1 on its roof. */
  upY: number;
  pitch: number;
  speedKph: number;
  elapsedMs: number;
  coins: number;
  checkpointIndex: number;
  progress: number;
  grounded: boolean;
  nitro: number;
}

declare global {
  interface Window {
    __TT__?: () => DebugSnapshot;
    __TT_TELEPORT_TO_FINISH__?: () => boolean;
    __TT_RESPAWN_START__?: () => boolean;
    __TT_DROP__?: () => boolean;
    __TT_TELEPORT__?: (x: number, y: number, z: number) => boolean;
    __TT_WAYPOINTS__?: () => Array<{ p: [number, number, number]; w: number }>;
  }
}

const _euler = new THREE.Euler();
const _up = new THREE.Vector3();

export function installDebugBridge(): void {
  if (!import.meta.env.DEV || typeof window === 'undefined') return;

  window.__TT__ = () => {
    const game = useGameStore.getState();
    _euler.setFromQuaternion(runtime.truckQuaternion, 'YXZ');
    return {
      status: game.status,
      levelId: game.levelId,
      x: runtime.truckPosition.x,
      y: runtime.truckPosition.y,
      z: runtime.truckPosition.z,
      yaw: _euler.y,
      upY: _up.set(0, 1, 0).applyQuaternion(runtime.truckQuaternion).y,
      pitch: _euler.x,
      speedKph: runtime.speedKph,
      elapsedMs: runtime.elapsedMs,
      coins: runtime.coins,
      checkpointIndex: runtime.checkpointIndex,
      progress: runtime.progress,
      grounded: runtime.grounded,
      nitro: runtime.nitro,
    };
  };

  window.__TT_TELEPORT__ = (x, y, z) => {
    const vehicle = getActiveVehicle();
    if (!vehicle) return false;
    _euler.setFromQuaternion(runtime.truckQuaternion, 'YXZ');
    vehicle.respawnAt(new THREE.Vector3(x, y, z), _euler.y);
    return true;
  };

  /**
   * The centre line of the track, in build order: one point per slab, on its
   * driving surface. Used by the automated play-through to steer.
   */
  window.__TT_WAYPOINTS__ = () => {
    const level = getLevel(useGameStore.getState().levelId);
    if (!level) return [];
    const up = new THREE.Vector3();
    const out: Array<{ p: [number, number, number]; w: number }> = [];
    for (const piece of level.track) {
      if (piece.type !== 'platform' && piece.type !== 'ramp') continue;
      const q = new THREE.Quaternion(...piece.quaternion);
      up.set(0, 1, 0).applyQuaternion(q).multiplyScalar(piece.size[1] / 2);
      out.push({
        p: [piece.position[0] + up.x, piece.position[1] + up.y, piece.position[2] + up.z],
        w: piece.size[0],
      });
    }
    return out;
  };

  /** Put the truck back on the start line, pointing down the track. */
  window.__TT_RESPAWN_START__ = () => {
    const vehicle = getActiveVehicle();
    const level = getLevel(useGameStore.getState().levelId);
    if (!vehicle || !level) return false;
    vehicle.respawnAt(new THREE.Vector3(...level.spawn.position), level.spawn.yaw);
    return true;
  };

  /** Drop the truck just short of the finish gate, facing through it. */
  window.__TT_TELEPORT_TO_FINISH__ = () => {
    const vehicle = getActiveVehicle();
    const level = getLevel(useGameStore.getState().levelId);
    if (!vehicle || !level) return false;
    const finish = level.track.find((p) => p.type === 'finish');
    if (!finish || !('quaternion' in finish)) return false;

    const quat = new THREE.Quaternion(...finish.quaternion);
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(quat);
    const target = new THREE.Vector3(...finish.position).addScaledVector(forward, -16);
    // The finish body sits 2.8m above the deck; drop back onto the surface.
    target.y -= 1.1;
    _euler.setFromQuaternion(quat, 'YXZ');
    vehicle.respawnAt(target, _euler.y);
    return true;
  };

  /** Shove the truck off the side of the track to test the crash flow. */
  window.__TT_DROP__ = () => {
    const vehicle = getActiveVehicle();
    if (!vehicle) return false;
    const target = runtime.truckPosition.clone();
    target.y = runtime.deathY - 1;
    _euler.setFromQuaternion(runtime.truckQuaternion, 'YXZ');
    vehicle.respawnAt(target, _euler.y);
    return true;
  };
}
