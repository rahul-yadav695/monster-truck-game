import { memo, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { BallCollider, RigidBody } from '@react-three/rapier';
import type { Vec3 } from '@/types';
import { COIN_GEOMETRY, COIN_RIM_GEOMETRY, getSolidMaterial } from '@/game/materials/shared';
import { COIN_USER_DATA, isTruck } from '@/game/physics/userData';

export interface CoinSpec {
  id: string;
  position: Vec3;
}

interface Props {
  coins: CoinSpec[];
  onCollect: (id: string) => void;
}

/**
 * Collectible coins.
 *
 * Every coin shares one geometry and one material, and they are all spun by a
 * single `useFrame` on the parent — no per-coin React state and no per-coin
 * render loop. Collection hides the mesh through a ref, never through state.
 */
export const CoinField = memo(function CoinField({ coins, onCollect }: Props) {
  const groupRefs = useRef<Array<THREE.Group | null>>([]);
  const collected = useRef<Set<string>>(new Set());

  const face = useMemo(
    () =>
      getSolidMaterial('#ffd23f', {
        roughness: 0.22,
        metalness: 0.9,
        emissive: '#ffae00',
        emissiveIntensity: 0.5,
      }),
    [],
  );
  const rim = useMemo(
    () =>
      getSolidMaterial('#e08c12', {
        roughness: 0.3,
        metalness: 0.85,
        emissive: '#c96f00',
        emissiveIntensity: 0.35,
      }),
    [],
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const refs = groupRefs.current;
    for (let i = 0; i < refs.length; i += 1) {
      const g = refs[i];
      if (!g || !g.visible) continue;
      // Local offsets — the rigid body already supplies the world position.
      g.rotation.y = t * 2.4 + i * 0.5;
      g.position.y = Math.sin(t * 2 + i) * 0.18;
    }
  });

  return (
    <group>
      {coins.map((coin, i) => (
        <RigidBody
          key={coin.id}
          type="fixed"
          colliders={false}
          position={coin.position}
          userData={COIN_USER_DATA}
        >
          <BallCollider
            args={[1.05]}
            sensor
            onIntersectionEnter={({ other }) => {
              if (!isTruck(other)) {
                return;
              }
              if (collected.current.has(coin.id)) return;
              collected.current.add(coin.id);
              const g = groupRefs.current[i];
              if (g) g.visible = false;
              onCollect(coin.id);
            }}
          />
          <group
            ref={(el) => {
              groupRefs.current[i] = el;
            }}
          >
            {/* Tip the disc on edge so spinning the parent reads as a coin. */}
            <mesh geometry={COIN_RIM_GEOMETRY} material={rim} rotation={[Math.PI / 2, 0, 0]} />
            <mesh geometry={COIN_GEOMETRY} material={face} rotation={[Math.PI / 2, 0, 0]} />
          </group>
        </RigidBody>
      ))}
    </group>
  );
});
