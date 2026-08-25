import { memo, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, CylinderCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import type { Quat, Vec3 } from '@/types';
import {
  getSolidMaterial,
  UNIT_BOX,
  UNIT_CONE,
  UNIT_CYLINDER,
  UNIT_TORUS,
} from '@/game/materials/shared';
import { useGameStore } from '@/stores/gameStore';
import { HAZARD_USER_DATA } from '@/game/physics/userData';

/* ------------------------------------------------------------------ *
 * Static / knock-over obstacles
 * ------------------------------------------------------------------ */

interface ObstacleProps {
  kind: 'crate' | 'barrel' | 'cone' | 'tire';
  position: Vec3;
  quaternion: Quat;
  scale: number;
  dynamic?: boolean;
  shadows: boolean;
}

export const Obstacle = memo(function Obstacle({
  kind,
  position,
  quaternion,
  scale,
  dynamic,
  shadows,
}: ObstacleProps) {
  const crate = getSolidMaterial('#c98a45', { roughness: 0.85 });
  const crateTrim = getSolidMaterial('#8a5a28', { roughness: 0.9 });
  const barrel = getSolidMaterial('#e04b3a', { roughness: 0.5, metalness: 0.35 });
  const barrelBand = getSolidMaterial('#f2f2f2', { roughness: 0.5, metalness: 0.2 });
  const cone = getSolidMaterial('#ff7a1a', { roughness: 0.6 });
  const coneStripe = getSolidMaterial('#ffffff', { roughness: 0.6 });
  const rubber = getSolidMaterial('#2a2a2e', { roughness: 0.95 });

  const bodyType = dynamic ? 'dynamic' : 'fixed';

  if (kind === 'crate') {
    const s = 1.5 * scale;
    return (
      <RigidBody
        type={bodyType}
        colliders={false}
        position={position}
        quaternion={quaternion}
        mass={dynamic ? 40 : undefined}
      >
        <CuboidCollider args={[s / 2, s / 2, s / 2]} position={[0, s / 2, 0]} friction={0.6} />
        <group position={[0, s / 2, 0]}>
          <mesh geometry={UNIT_BOX} material={crate} scale={s} castShadow={shadows} receiveShadow />
          {[
            [0, 0, s / 2 + 0.01],
            [0, 0, -s / 2 - 0.01],
          ].map((p, i) => (
            <mesh
              key={i}
              geometry={UNIT_BOX}
              material={crateTrim}
              position={p as Vec3}
              rotation={[0, 0, Math.PI / 4]}
              scale={[s * 1.1, 0.12, 0.04]}
            />
          ))}
        </group>
      </RigidBody>
    );
  }

  if (kind === 'barrel') {
    const r = 0.55 * scale;
    const h = 1.5 * scale;
    return (
      <RigidBody
        type={bodyType}
        colliders={false}
        position={position}
        quaternion={quaternion}
        mass={dynamic ? 30 : undefined}
      >
        <CylinderCollider args={[h / 2, r]} position={[0, h / 2, 0]} friction={0.5} />
        <group position={[0, h / 2, 0]}>
          <mesh
            geometry={UNIT_CYLINDER}
            material={barrel}
            scale={[r, h, r]}
            castShadow={shadows}
            receiveShadow
          />
          {[-0.28, 0.28].map((y) => (
            <mesh
              key={y}
              geometry={UNIT_CYLINDER}
              material={barrelBand}
              position={[0, y * h, 0]}
              scale={[r * 1.04, h * 0.12, r * 1.04]}
            />
          ))}
        </group>
      </RigidBody>
    );
  }

  if (kind === 'cone') {
    const r = 0.45 * scale;
    const h = 1.1 * scale;
    return (
      <RigidBody
        type={bodyType}
        colliders={false}
        position={position}
        quaternion={quaternion}
        mass={dynamic ? 6 : undefined}
      >
        <CylinderCollider args={[h / 2, r * 0.8]} position={[0, h / 2, 0]} friction={0.5} />
        <group position={[0, h / 2, 0]}>
          <mesh geometry={UNIT_CONE} material={cone} scale={[r, h, r]} castShadow={shadows} />
          <mesh
            geometry={UNIT_CONE}
            material={coneStripe}
            position={[0, -h * 0.06, 0]}
            scale={[r * 0.72, h * 0.22, r * 0.72]}
          />
          <mesh
            geometry={UNIT_BOX}
            material={cone}
            position={[0, -h / 2 + 0.05, 0]}
            scale={[r * 2.1, 0.12, r * 2.1]}
          />
        </group>
      </RigidBody>
    );
  }

  // tire stack
  const r = 0.75 * scale;
  return (
    <RigidBody type={bodyType} colliders={false} position={position} quaternion={quaternion}>
      <CylinderCollider args={[0.6 * scale, r]} position={[0, 0.6 * scale, 0]} friction={0.8} />
      {[0.25, 0.65, 1.05].map((y, i) => (
        <mesh
          key={y}
          geometry={UNIT_TORUS}
          material={rubber}
          position={[0, y * scale, 0]}
          rotation={[Math.PI / 2, 0, i * 0.4]}
          scale={r * 0.7}
          castShadow={shadows}
        />
      ))}
    </RigidBody>
  );
});

/* ------------------------------------------------------------------ *
 * Kinematic hazards
 * ------------------------------------------------------------------ */

interface MovingProps {
  position: Vec3;
  quaternion: Quat;
  size: Vec3;
  axis: 'x' | 'y' | 'z';
  distance: number;
  speed: number;
  phase: number;
  shadows: boolean;
}

/**
 * A block sliding along one local axis.
 *
 * Kinematic bodies are driven by `setNextKinematicTranslation`, which keeps
 * them solid to the truck without needing a full dynamic simulation.
 */
export const MovingObstacle = memo(function MovingObstacle({
  position,
  quaternion,
  size,
  axis,
  distance,
  speed,
  phase,
  shadows,
}: MovingProps) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const base = useMemo(() => new THREE.Vector3(...position), [position]);
  const dir = useMemo(() => {
    const local = new THREE.Vector3(
      axis === 'x' ? 1 : 0,
      axis === 'y' ? 1 : 0,
      axis === 'z' ? 1 : 0,
    );
    return local.applyQuaternion(new THREE.Quaternion(...quaternion));
  }, [axis, quaternion]);
  const target = useRef(new THREE.Vector3());

  const material = getSolidMaterial('#e0483c', { roughness: 0.45, metalness: 0.3 });
  const trim = getSolidMaterial('#ffd23f', { roughness: 0.5, metalness: 0.2 });

  useFrame((state) => {
    const body = bodyRef.current;
    if (!body) return;
    if (useGameStore.getState().status !== 'playing') return;
    const offset = Math.sin(state.clock.elapsedTime * speed + phase) * distance;
    target.current.copy(base).addScaledVector(dir, offset);
    body.setNextKinematicTranslation(target.current);
  });

  return (
    <RigidBody
      ref={bodyRef}
      type="kinematicPosition"
      colliders={false}
      position={position}
      quaternion={quaternion}
      userData={HAZARD_USER_DATA}
    >
      <CuboidCollider args={[size[0] / 2, size[1] / 2, size[2] / 2]} friction={0.4} restitution={0.2} />
      <mesh geometry={UNIT_BOX} material={material} scale={size} castShadow={shadows} receiveShadow />
      <mesh
        geometry={UNIT_BOX}
        material={trim}
        position={[0, size[1] / 2 + 0.02, 0]}
        scale={[size[0] * 1.02, 0.1, size[2] * 1.02]}
      />
    </RigidBody>
  );
});

interface RotatingProps {
  position: Vec3;
  quaternion: Quat;
  armLength: number;
  thickness: number;
  speed: number;
  phase: number;
  shadows: boolean;
}

/** A spinning arm sweeping across the track. */
export const RotatingObstacle = memo(function RotatingObstacle({
  position,
  quaternion,
  armLength,
  thickness,
  speed,
  phase,
  shadows,
}: RotatingProps) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const baseQuat = useMemo(() => new THREE.Quaternion(...quaternion), [quaternion]);
  const spin = useMemo(() => new THREE.Quaternion(), []);
  const out = useMemo(() => new THREE.Quaternion(), []);
  const axis = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  const material = getSolidMaterial('#b03bd6', { roughness: 0.4, metalness: 0.4 });
  const cap = getSolidMaterial('#ffd23f', { roughness: 0.4, metalness: 0.3 });
  const post = getSolidMaterial('#3a3a44', { roughness: 0.6, metalness: 0.5 });

  useFrame((state) => {
    const body = bodyRef.current;
    if (!body) return;
    if (useGameStore.getState().status !== 'playing') return;
    spin.setFromAxisAngle(axis, state.clock.elapsedTime * speed + phase);
    out.copy(baseQuat).multiply(spin);
    body.setNextKinematicRotation(out);
  });

  return (
    <>
      {/* fixed centre post — purely decorative */}
      <mesh
        geometry={UNIT_CYLINDER}
        material={post}
        position={[position[0], position[1] - 0.9, position[2]]}
        scale={[0.3, 2.2, 0.3]}
        castShadow={shadows}
      />
      <RigidBody
        ref={bodyRef}
        type="kinematicPosition"
        colliders={false}
        position={position}
        quaternion={quaternion}
        userData={HAZARD_USER_DATA}
      >
        <CuboidCollider
          args={[armLength / 2, thickness / 2, thickness / 2]}
          friction={0.3}
          restitution={0.25}
        />
        <mesh
          geometry={UNIT_BOX}
          material={material}
          scale={[armLength, thickness, thickness]}
          castShadow={shadows}
        />
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            geometry={UNIT_BOX}
            material={cap}
            position={[(side * armLength) / 2, 0, 0]}
            scale={[thickness * 0.8, thickness * 1.15, thickness * 1.15]}
            castShadow={shadows}
          />
        ))}
      </RigidBody>
    </>
  );
});
