import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { CameraMode } from '@/types';
import { runtime } from '@/game/runtime';

interface Props {
  mode: CameraMode;
  /** Freeze the camera rig (pause / results screens). */
  frozen?: boolean;
}

interface RigProfile {
  distance: number;
  height: number;
  lookHeight: number;
  fov: number;
  positionLerp: number;
  targetLerp: number;
  /** How much the camera swings behind the direction of travel. */
  velocityInfluence: number;
}

const PROFILES: Record<CameraMode, RigProfile> = {
  chase: {
    distance: 11,
    height: 4.6,
    lookHeight: 1.9,
    fov: 62,
    positionLerp: 5.5,
    targetLerp: 9,
    velocityInfluence: 0.32,
  },
  far: {
    distance: 17,
    height: 7.4,
    lookHeight: 2.2,
    fov: 58,
    positionLerp: 4,
    targetLerp: 7,
    velocityInfluence: 0.22,
  },
  hood: {
    distance: 1.1,
    height: 2.5,
    lookHeight: 2.2,
    fov: 74,
    positionLerp: 16,
    targetLerp: 18,
    velocityInfluence: 0,
  },
  cinematic: {
    distance: 14,
    height: 3.2,
    lookHeight: 1.6,
    fov: 46,
    positionLerp: 2.4,
    targetLerp: 4.5,
    velocityInfluence: 0.5,
  },
};

/**
 * Smooth third-person follow camera.
 *
 * The rig sits behind the truck's heading, blended towards its velocity
 * direction so that drifts and jumps read well, and pulls back a little at
 * speed. Everything is done with refs — no React state per frame.
 */
export function ChaseCamera({ mode, frozen = false }: Props) {
  const { camera } = useThree();

  const state = useMemo(
    () => ({
      position: new THREE.Vector3(),
      target: new THREE.Vector3(),
      desired: new THREE.Vector3(),
      desiredTarget: new THREE.Vector3(),
      forward: new THREE.Vector3(),
      velDir: new THREE.Vector3(),
      up: new THREE.Vector3(0, 1, 0),
      initialised: false,
      shake: 0,
    }),
    [],
  );

  const modeRef = useRef(mode);
  modeRef.current = mode;

  useEffect(() => {
    state.initialised = false;
  }, [mode, state]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.06);
    const profile = PROFILES[modeRef.current];
    const truckPos = runtime.truckPosition;
    const truckQuat = runtime.truckQuaternion;

    state.forward.set(0, 0, 1).applyQuaternion(truckQuat);
    state.forward.y *= 0.35; // keep the camera level-ish on steep ramps
    state.forward.normalize();

    // Blend the truck's facing with its direction of travel.
    state.velDir.copy(runtime.truckVelocity);
    state.velDir.y = 0;
    const speed = state.velDir.length();
    if (speed > 1.5 && profile.velocityInfluence > 0) {
      state.velDir.divideScalar(speed);
      state.forward.lerp(state.velDir, profile.velocityInfluence).normalize();
    }

    const speedPull = Math.min(1, runtime.speedKph / 110);
    const distance = profile.distance * (1 + speedPull * 0.16);
    const height = profile.height * (1 + speedPull * 0.06);

    if (modeRef.current === 'hood') {
      state.desired
        .copy(truckPos)
        .addScaledVector(state.forward, profile.distance)
        .addScaledVector(state.up, profile.height);
      state.desiredTarget
        .copy(truckPos)
        .addScaledVector(state.forward, profile.distance + 10)
        .addScaledVector(state.up, profile.lookHeight);
    } else {
      state.desired
        .copy(truckPos)
        .addScaledVector(state.forward, -distance)
        .addScaledVector(state.up, height);
      state.desiredTarget
        .copy(truckPos)
        .addScaledVector(state.forward, 4)
        .addScaledVector(state.up, profile.lookHeight);
    }

    if (!state.initialised) {
      state.position.copy(state.desired);
      state.target.copy(state.desiredTarget);
      state.initialised = true;
    } else if (!frozen) {
      const posBlend = 1 - Math.exp(-profile.positionLerp * dt);
      const tgtBlend = 1 - Math.exp(-profile.targetLerp * dt);
      state.position.lerp(state.desired, posBlend);
      state.target.lerp(state.desiredTarget, tgtBlend);
    }

    // A short shake on hard landings sells the impact.
    if (!frozen) {
      state.shake = Math.max(0, state.shake - dt * 3.2);
    }

    camera.position.copy(state.position);
    if (state.shake > 0.001) {
      const s = state.shake * 0.5;
      camera.position.x += (Math.random() - 0.5) * s;
      camera.position.y += (Math.random() - 0.5) * s;
    }
    camera.lookAt(state.target);

    const perspective = camera as THREE.PerspectiveCamera;
    if (perspective.isPerspectiveCamera) {
      const targetFov = profile.fov + speedPull * 7;
      if (Math.abs(perspective.fov - targetFov) > 0.05) {
        perspective.fov += (targetFov - perspective.fov) * Math.min(1, dt * 5);
        perspective.updateProjectionMatrix();
      }
    }
  });

  // Expose a shake hook for the landing event.
  useEffect(() => {
    const handler = (impact: number) => {
      state.shake = Math.min(1.2, state.shake + impact * 0.9);
    };
    cameraShakeHandlers.add(handler);
    return () => {
      cameraShakeHandlers.delete(handler);
    };
  }, [state]);

  return null;
}

const cameraShakeHandlers = new Set<(impact: number) => void>();

/** Called by gameplay events (landings, crashes) to kick the camera. */
export function shakeCamera(impact: number): void {
  for (const handler of cameraShakeHandlers) handler(impact);
}
