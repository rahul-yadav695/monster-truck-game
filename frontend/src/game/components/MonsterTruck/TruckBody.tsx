import { memo, useMemo } from 'react';
import * as THREE from 'three';
import type { TruckConfig } from '@/types';
import { getSolidMaterial, UNIT_BOX, UNIT_CYLINDER, UNIT_SPHERE } from '@/game/materials/shared';

interface Props {
  truck: TruckConfig;
  castShadow?: boolean;
}

/**
 * The chassis of the monster truck, built from primitives.
 *
 * Swapping in a real asset later is a drop-in: give the truck config a
 * `modelUrl` and render `<TruckGltf/>` here instead — nothing else in the game
 * touches the visual tree.
 */
function TruckBodyImpl({ truck, castShadow = true }: Props) {
  const s = truck.shape;
  const p = truck.paint;

  const materials = useMemo(
    () => ({
      body: getSolidMaterial(p.body, { roughness: 0.42, metalness: 0.28 }),
      accent: getSolidMaterial(p.accent, { roughness: 0.35, metalness: 0.4 }),
      roof: getSolidMaterial(p.roof, { roughness: 0.5, metalness: 0.2 }),
      glass: getSolidMaterial(p.glass, { roughness: 0.08, metalness: 0.1 }),
      dark: getSolidMaterial('#1c1c22', { roughness: 0.7, metalness: 0.3 }),
      chrome: getSolidMaterial('#d8dee9', { roughness: 0.2, metalness: 0.9 }),
      light: getSolidMaterial('#fff6c9', {
        roughness: 0.3,
        emissive: '#ffe37a',
        emissiveIntensity: 1.6,
      }),
      brake: getSolidMaterial('#ff4d4d', {
        roughness: 0.3,
        emissive: '#ff2020',
        emissiveIntensity: 1.2,
      }),
    }),
    [p.body, p.accent, p.roof, p.glass],
  );

  const L = s.bodyLength;
  const W = s.bodyWidth;
  const H = s.bodyHeight;
  const cab = s.cabinScale;

  const rollBars = useMemo(() => {
    const bars: Array<{ pos: [number, number, number]; scale: [number, number, number] }> = [];
    // two hoops behind the cabin
    for (const z of [-L * 0.06, -L * 0.24]) {
      bars.push({ pos: [-W * 0.42, H * 0.62, z], scale: [0.1, H * 0.85, 0.1] });
      bars.push({ pos: [W * 0.42, H * 0.62, z], scale: [0.1, H * 0.85, 0.1] });
      bars.push({ pos: [0, H * 1.03, z], scale: [W * 0.88, 0.1, 0.1] });
    }
    return bars;
  }, [L, W, H]);

  return (
    <group>
      {/* main chassis */}
      <mesh
        geometry={UNIT_BOX}
        material={materials.body}
        scale={[W, H, L]}
        castShadow={castShadow}
        receiveShadow
      />

      {/* lower frame rail */}
      <mesh
        geometry={UNIT_BOX}
        material={materials.dark}
        position={[0, -H * 0.55, 0]}
        scale={[W * 0.78, H * 0.3, L * 0.96]}
        castShadow={castShadow}
      />

      {/* cabin */}
      <mesh
        geometry={UNIT_BOX}
        material={materials.roof}
        position={[0, H * 0.72, L * 0.1]}
        scale={[W * 0.86 * cab, H * 0.78, L * 0.42 * cab]}
        castShadow={castShadow}
      />
      {/* windscreen */}
      <mesh
        geometry={UNIT_BOX}
        material={materials.glass}
        position={[0, H * 0.74, L * 0.1 + L * 0.21 * cab]}
        scale={[W * 0.78 * cab, H * 0.5, 0.08]}
      />
      {/* side glass */}
      <mesh
        geometry={UNIT_BOX}
        material={materials.glass}
        position={[W * 0.44 * cab, H * 0.74, L * 0.1]}
        scale={[0.06, H * 0.42, L * 0.3 * cab]}
      />
      <mesh
        geometry={UNIT_BOX}
        material={materials.glass}
        position={[-W * 0.44 * cab, H * 0.74, L * 0.1]}
        scale={[0.06, H * 0.42, L * 0.3 * cab]}
      />

      {/* roof light bar */}
      <mesh
        geometry={UNIT_BOX}
        material={materials.dark}
        position={[0, H * 1.14, L * 0.14]}
        scale={[W * 0.72, 0.13, 0.22]}
        castShadow={castShadow}
      />
      {[-0.26, -0.09, 0.09, 0.26].map((x) => (
        <mesh
          key={x}
          geometry={UNIT_SPHERE}
          material={materials.light}
          position={[x * W, H * 1.14, L * 0.14 + 0.12]}
          scale={0.09}
        />
      ))}

      {/* roll cage */}
      {rollBars.map((bar, i) => (
        <mesh
          key={i}
          geometry={UNIT_BOX}
          material={materials.chrome}
          position={bar.pos}
          scale={bar.scale}
          castShadow={castShadow}
        />
      ))}

      {/* bonnet stripe */}
      <mesh
        geometry={UNIT_BOX}
        material={materials.accent}
        position={[0, H * 0.51, L * 0.3]}
        scale={[W * 0.3, 0.04, L * 0.36]}
      />

      {/* front bumper + grille */}
      <mesh
        geometry={UNIT_BOX}
        material={materials.accent}
        position={[0, -H * 0.18, L * 0.52]}
        scale={[W * 1.06, H * 0.36, 0.3]}
        castShadow={castShadow}
      />
      <mesh
        geometry={UNIT_BOX}
        material={materials.dark}
        position={[0, H * 0.14, L * 0.5]}
        scale={[W * 0.62, H * 0.3, 0.12]}
      />
      {/* headlights */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          geometry={UNIT_SPHERE}
          material={materials.light}
          position={[side * W * 0.34, H * 0.16, L * 0.51]}
          scale={[0.14, 0.12, 0.1]}
        />
      ))}

      {/* rear bumper + tail lights */}
      <mesh
        geometry={UNIT_BOX}
        material={materials.accent}
        position={[0, -H * 0.16, -L * 0.52]}
        scale={[W * 1.04, H * 0.34, 0.28]}
        castShadow={castShadow}
      />
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          geometry={UNIT_BOX}
          material={materials.brake}
          position={[side * W * 0.34, H * 0.12, -L * 0.52]}
          scale={[0.24, 0.12, 0.1]}
        />
      ))}

      {/* exhaust stacks */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          geometry={UNIT_CYLINDER}
          material={materials.chrome}
          position={[side * W * 0.4, H * 0.85, -L * 0.14]}
          scale={[0.07, H * 1.1, 0.07]}
          castShadow={castShadow}
        />
      ))}

      {/* axles */}
      {[s.wheelBase / 2, -s.wheelBase / 2].map((z) => (
        <mesh
          key={z}
          geometry={UNIT_CYLINDER}
          material={materials.dark}
          position={[0, -H * 0.45, z]}
          rotation={[0, 0, Math.PI / 2]}
          scale={[0.09, s.trackWidth * 0.96, 0.09]}
        />
      ))}
    </group>
  );
}

export const TruckBody = memo(TruckBodyImpl);

/** Bounding sphere of body + wheels, used to frame the camera in previews. */
export function truckBoundingRadius(truck: TruckConfig): number {
  const s = truck.shape;
  const halfW = Math.max(s.trackWidth / 2 + s.wheelWidth / 2, s.bodyWidth / 2);
  const halfL = Math.max(s.bodyLength / 2, s.wheelBase / 2 + s.wheelRadius);
  const halfH = (s.wheelRadius * 2 + s.bodyHeight * 2.2) / 2;
  return new THREE.Vector3(halfW, halfH, halfL).length();
}

/** Height of the truck's visual centre above the ground in a preview. */
export function truckPreviewCentreY(truck: TruckConfig): number {
  return truck.shape.rideHeight + truck.shape.wheelRadius;
}
