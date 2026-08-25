import { memo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import type { Quat, Vec3 } from '@/types';
import { getFinishMaterial, getSolidMaterial, UNIT_BOX, UNIT_CYLINDER } from '@/game/materials/shared';
import { isTruck } from '@/game/physics/userData';

interface Props {
  position: Vec3;
  quaternion: Quat;
  width: number;
  onFinish: () => void;
  shadows: boolean;
}

const HEIGHT = 6.4;

/** Chequered arch. Crossing it ends the run. */
export const FinishLine = memo(function FinishLine({
  position,
  quaternion,
  width,
  onFinish,
  shadows,
}: Props) {
  const bannerRef = useRef<THREE.Mesh>(null);
  const post = getSolidMaterial('#2c2c33', { roughness: 0.6, metalness: 0.4 });
  const accent = getSolidMaterial('#ff8a1e', {
    roughness: 0.4,
    emissive: '#ff6a00',
    emissiveIntensity: 0.8,
  });
  const chequer = getFinishMaterial();
  const halfW = width / 2;

  useFrame((state) => {
    if (bannerRef.current) {
      bannerRef.current.position.y =
        HEIGHT - 1.2 + Math.sin(state.clock.elapsedTime * 1.6) * 0.08;
    }
  });

  return (
    <RigidBody type="fixed" colliders={false} position={position} quaternion={quaternion}>
      <CuboidCollider
        args={[halfW, HEIGHT / 2, 1.1]}
        sensor
        onIntersectionEnter={({ other }) => {
          if (isTruck(other)) {
            onFinish();
          }
        }}
      />

      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh
            geometry={UNIT_CYLINDER}
            material={post}
            position={[side * (halfW - 0.35), -0.4, 0]}
            scale={[0.34, HEIGHT, 0.34]}
            castShadow={shadows}
          />
          <mesh
            geometry={UNIT_BOX}
            material={accent}
            position={[side * (halfW - 0.35), HEIGHT / 2 - 2.4, 0]}
            scale={[0.6, 0.5, 0.6]}
          />
        </group>
      ))}

      {/* top banner */}
      <mesh
        ref={bannerRef}
        geometry={UNIT_BOX}
        material={chequer}
        position={[0, HEIGHT - 1.2, 0]}
        scale={[width * 0.98, 1.5, 0.2]}
        castShadow={shadows}
      />
      <mesh
        geometry={UNIT_BOX}
        material={accent}
        position={[0, HEIGHT - 0.3, 0]}
        scale={[width, 0.28, 0.32]}
      />

      {/* painted line on the deck */}
      <mesh
        geometry={UNIT_BOX}
        material={chequer}
        position={[0, -2.74, 0]}
        scale={[width * 0.98, 0.08, 1.6]}
      />
    </RigidBody>
  );
});
