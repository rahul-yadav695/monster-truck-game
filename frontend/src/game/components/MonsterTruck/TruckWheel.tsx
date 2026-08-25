import { forwardRef, memo, useMemo } from 'react';
import * as THREE from 'three';
import type { TruckConfig } from '@/types';
import { getSolidMaterial, getTyreMaterial, UNIT_BOX, UNIT_CYLINDER } from '@/game/materials/shared';

interface Props {
  truck: TruckConfig;
  castShadow?: boolean;
}

/**
 * One oversized monster-truck wheel.
 *
 * The forwarded ref points at the *spin* group, so the owner can set
 * `ref.current.rotation.x` every frame without touching React state.
 */
export const TruckWheel = memo(
  forwardRef<THREE.Group, Props>(function TruckWheel({ truck, castShadow = true }, ref) {
    const r = truck.shape.wheelRadius;
    const w = truck.shape.wheelWidth;

    const tyre = getTyreMaterial();
    const rim = useMemo(
      () => getSolidMaterial(truck.paint.rim, { roughness: 0.3, metalness: 0.75 }),
      [truck.paint.rim],
    );
    const hub = useMemo(() => getSolidMaterial('#2b2b31', { roughness: 0.6, metalness: 0.5 }), []);

    const spokes = useMemo(() => [0, 1, 2, 3, 4].map((i) => (i / 5) * Math.PI * 2), []);

    return (
      <group ref={ref}>
        {/* tyre */}
        <mesh
          geometry={UNIT_CYLINDER}
          material={tyre}
          rotation={[0, 0, Math.PI / 2]}
          scale={[r, w, r]}
          castShadow={castShadow}
        />
        {/* sidewall lip so the tyre reads as chunky from the side */}
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            geometry={UNIT_CYLINDER}
            material={tyre}
            rotation={[0, 0, Math.PI / 2]}
            position={[side * w * 0.5, 0, 0]}
            scale={[r * 0.94, w * 0.06, r * 0.94]}
          />
        ))}
        {/* rim */}
        <mesh
          geometry={UNIT_CYLINDER}
          material={rim}
          rotation={[0, 0, Math.PI / 2]}
          scale={[r * 0.58, w * 1.02, r * 0.58]}
        />
        {/* hub */}
        <mesh
          geometry={UNIT_CYLINDER}
          material={hub}
          rotation={[0, 0, Math.PI / 2]}
          scale={[r * 0.2, w * 1.08, r * 0.2]}
        />
        {/* spokes */}
        {spokes.map((angle) => (
          <mesh
            key={angle}
            geometry={UNIT_BOX}
            material={rim}
            rotation={[angle, 0, 0]}
            position={[0, 0, 0]}
            scale={[w * 1.04, r * 0.9, r * 0.12]}
          />
        ))}
      </group>
    );
  }),
);
