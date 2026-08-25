import { memo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import type { Quat, Vec3 } from '@/types';
import { getSolidMaterial, PALETTE, UNIT_BOX, UNIT_CYLINDER } from '@/game/materials/shared';
import { isTruck } from '@/game/physics/userData';

interface Props {
  position: Vec3;
  quaternion: Quat;
  width: number;
  passed: boolean;
  onPass: () => void;
  shadows: boolean;
}

const GATE_HEIGHT = 5.2;

/**
 * A gate the truck drives through. The banner flips from green to gold and
 * pops once on activation.
 */
export const Checkpoint = memo(function Checkpoint({
  position,
  quaternion,
  width,
  passed,
  onPass,
  shadows,
}: Props) {
  const bannerRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  const [popTime, setPopTime] = useState(0);

  const post = getSolidMaterial('#3b2b1b', { roughness: 0.85 });
  const activeMat = getSolidMaterial(PALETTE.checkpointPassed, {
    emissive: '#ffb03a',
    emissiveIntensity: 1.4,
    roughness: 0.4,
  });
  const idleMat = getSolidMaterial(PALETTE.checkpoint, {
    emissive: '#0fbf80',
    emissiveIntensity: 1.1,
    roughness: 0.4,
  });

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (glowRef.current) {
      const pulse = passed ? 1 : 0.75 + Math.sin(t * 4) * 0.25;
      const mat = glowRef.current.material as THREE.MeshStandardMaterial;
      mat.opacity = pulse * (passed ? 0.18 : 0.3);
    }
    if (bannerRef.current) {
      const since = t - popTime;
      const pop = popTime > 0 && since < 0.5 ? 1 + Math.sin(since * Math.PI * 2) * 0.16 : 1;
      bannerRef.current.scale.set(width * 0.96 * pop, 1.1 * pop, 0.18);
    }
  });

  const halfW = width / 2;

  return (
    <RigidBody type="fixed" colliders={false} position={position} quaternion={quaternion}>
      <CuboidCollider
        args={[halfW, GATE_HEIGHT / 2, 0.9]}
        sensor
        onIntersectionEnter={({ other }) => {
          if (!isTruck(other)) return;
          if (!passed) setPopTime(performance.now() / 1000);
          onPass();
        }}
      />

      {/* posts */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          geometry={UNIT_CYLINDER}
          material={post}
          position={[side * (halfW - 0.3), -0.6, 0]}
          scale={[0.28, GATE_HEIGHT, 0.28]}
          castShadow={shadows}
        />
      ))}

      {/* banner */}
      <mesh
        ref={bannerRef}
        geometry={UNIT_BOX}
        material={passed ? activeMat : idleMat}
        position={[0, GATE_HEIGHT / 2 - 0.6, 0]}
        scale={[width * 0.96, 1.1, 0.18]}
        castShadow={shadows}
      />

      {/* flags */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          geometry={UNIT_BOX}
          material={passed ? activeMat : idleMat}
          position={[side * (halfW - 0.3), GATE_HEIGHT / 2 - 1.9, 0]}
          scale={[0.7, 0.5, 0.1]}
        />
      ))}

      {/* soft light column so it reads from a distance */}
      <mesh ref={glowRef} position={[0, 0.6, 0]}>
        <boxGeometry args={[width * 0.9, GATE_HEIGHT * 0.8, 0.6]} />
        <meshBasicMaterial
          color={passed ? PALETTE.checkpointPassed : PALETTE.checkpoint}
          transparent
          opacity={0.25}
          depthWrite={false}
        />
      </mesh>
    </RigidBody>
  );
});
