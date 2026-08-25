import { memo, useMemo } from 'react';
import * as THREE from 'three';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import type { Quat, SurfaceKind, Vec3 } from '@/types';
import {
  getSolidMaterial,
  getSurfaceMaterial,
  PALETTE,
  UNIT_BOX,
  UNIT_CYLINDER,
} from '@/game/materials/shared';
import { TRACK_USER_DATA, isTruck } from '@/game/physics/userData';

/* ------------------------------------------------------------------ *
 * Rails, pillars and the slab itself are pure meshes; only the slab has
 * a collider. Rails get their own thin colliders so the truck bounces off
 * them instead of driving through.
 * ------------------------------------------------------------------ */

interface SlabProps {
  position: Vec3;
  quaternion: Quat;
  size: Vec3;
  surface: SurfaceKind;
  rails?: boolean;
  pillars?: boolean;
  shadows: boolean;
}

const RAIL_HEIGHT = 0.85;
const RAIL_THICKNESS = 0.22;

/** Decorative support pillars dropping into the void below the track. */
const Pillars = memo(function Pillars({ size }: { size: Vec3 }) {
  const material = getSolidMaterial(PALETTE.pillar, { roughness: 0.9 });
  const cross = getSolidMaterial('#5d3f26', { roughness: 0.9 });
  const positions = useMemo(() => {
    const [w, , l] = size;
    const count = Math.max(1, Math.round(l / 14));
    const out: Array<[number, number]> = [];
    for (let i = 0; i < count; i += 1) {
      const z = (i + 0.5) * (l / count) - l / 2;
      out.push([-w * 0.36, z], [w * 0.36, z]);
    }
    return out;
  }, [size]);

  const height = 9;

  return (
    <group>
      {positions.map(([x, z], i) => (
        <mesh
          key={i}
          geometry={UNIT_CYLINDER}
          material={material}
          position={[x, -height / 2 - 0.2, z]}
          scale={[0.3, height, 0.3]}
        />
      ))}
      {positions
        .filter((_, i) => i % 2 === 0)
        .map(([, z], i) => (
          <mesh
            key={`x-${i}`}
            geometry={UNIT_BOX}
            material={cross}
            position={[0, -2.6, z]}
            scale={[size[0] * 0.76, 0.18, 0.18]}
          />
        ))}
    </group>
  );
});

/** Orange safety rails along both edges. */
const Rails = memo(function Rails({ size, shadows }: { size: Vec3; shadows: boolean }) {
  const rail = getSolidMaterial(PALETTE.rail, { roughness: 0.45, metalness: 0.35 });
  const post = getSolidMaterial(PALETTE.railPost, { roughness: 0.9 });
  const [w, , l] = size;
  const postCount = Math.max(2, Math.round(l / 5));

  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh
            geometry={UNIT_BOX}
            material={rail}
            position={[side * (w / 2 - RAIL_THICKNESS / 2), RAIL_HEIGHT, 0]}
            scale={[RAIL_THICKNESS, 0.18, l]}
            castShadow={shadows}
          />
          <mesh
            geometry={UNIT_BOX}
            material={rail}
            position={[side * (w / 2 - RAIL_THICKNESS / 2), RAIL_HEIGHT * 0.55, 0]}
            scale={[RAIL_THICKNESS * 0.7, 0.14, l]}
          />
          {Array.from({ length: postCount }, (_, i) => {
            const z = (i + 0.5) * (l / postCount) - l / 2;
            return (
              <mesh
                key={i}
                geometry={UNIT_BOX}
                material={post}
                position={[side * (w / 2 - RAIL_THICKNESS / 2), RAIL_HEIGHT / 2, z]}
                scale={[RAIL_THICKNESS * 0.9, RAIL_HEIGHT, 0.2]}
                castShadow={shadows}
              />
            );
          })}
        </group>
      ))}
    </group>
  );
});

/**
 * A track slab: one fixed rigid body, one shared box geometry, one cached
 * material, plus optional rails and support pillars.
 */
export const TrackSlab = memo(function TrackSlab({
  position,
  quaternion,
  size,
  surface,
  rails,
  pillars,
  shadows,
}: SlabProps) {
  const material = getSurfaceMaterial(surface, size[0], size[2]);
  const edge = getSolidMaterial('#7a4f2a', { roughness: 0.9 });

  return (
    <RigidBody
      type="fixed"
      colliders={false}
      position={position}
      quaternion={quaternion}
      userData={TRACK_USER_DATA}
    >
      <TrackColliders size={size} rails={rails} />
      <mesh geometry={UNIT_BOX} material={material} scale={size} receiveShadow castShadow={false} />
      {/* darker side skirts so the slab does not look like a floating plane */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          geometry={UNIT_BOX}
          material={edge}
          position={[side * (size[0] / 2 + 0.03), -0.12, 0]}
          scale={[0.08, size[1] + 0.3, size[2]]}
        />
      ))}
      {rails ? <Rails size={size} shadows={shadows} /> : null}
      {pillars ? <Pillars size={size} /> : null}
    </RigidBody>
  );
});

/** Colliders are separated so React can memo the (much larger) visual tree. */
function TrackColliders({ size, rails }: { size: Vec3; rails?: boolean }) {
  const [w, h, l] = size;
  return (
    <>
      <CuboidCollider args={[w / 2, h / 2, l / 2]} friction={1.1} restitution={0.02} />
      {rails ? (
        <>
          <CuboidCollider
            args={[RAIL_THICKNESS / 2, RAIL_HEIGHT / 2, l / 2]}
            position={[-(w / 2 - RAIL_THICKNESS / 2), h / 2 + RAIL_HEIGHT / 2, 0]}
            friction={0.15}
            restitution={0.15}
          />
          <CuboidCollider
            args={[RAIL_THICKNESS / 2, RAIL_HEIGHT / 2, l / 2]}
            position={[w / 2 - RAIL_THICKNESS / 2, h / 2 + RAIL_HEIGHT / 2, 0]}
            friction={0.15}
            restitution={0.15}
          />
        </>
      ) : null}
    </>
  );
}

/* ---------------------------- static wall -------------------------- */

export const TrackWall = memo(function TrackWall({
  position,
  quaternion,
  size,
  color,
  shadows,
}: {
  position: Vec3;
  quaternion: Quat;
  size: Vec3;
  color?: string;
  shadows: boolean;
}) {
  const material = getSolidMaterial(color ?? '#8d6748', { roughness: 0.85 });
  return (
    <RigidBody type="fixed" colliders={false} position={position} quaternion={quaternion}>
      <CuboidCollider args={[size[0] / 2, size[1] / 2, size[2] / 2]} friction={0.2} />
      <mesh geometry={UNIT_BOX} material={material} scale={size} castShadow={shadows} receiveShadow />
    </RigidBody>
  );
});

/* ---------------------------- booster pad -------------------------- */

export const BoosterPad = memo(function BoosterPad({
  position,
  quaternion,
  size,
  onTrigger,
}: {
  position: Vec3;
  quaternion: Quat;
  size: Vec3;
  onTrigger: () => void;
}) {
  const material = useMemo(() => {
    const m = getSolidMaterial('#ffd23f', {
      roughness: 0.4,
      emissive: '#ff8a1e',
      emissiveIntensity: 0.8,
    });
    return m;
  }, []);
  const arrow = getSolidMaterial('#241a05', { roughness: 0.6 });
  const arrows = useMemo(() => {
    const count = Math.max(2, Math.round(size[2] / 2));
    return Array.from({ length: count }, (_, i) => (i + 0.5) * (size[2] / count) - size[2] / 2);
  }, [size]);

  return (
    <RigidBody type="fixed" colliders={false} position={position} quaternion={quaternion}>
      <CuboidCollider
        args={[size[0] / 2, 1.2, size[2] / 2]}
        sensor
        onIntersectionEnter={({ other }) => {
          if (isTruck(other)) {
            onTrigger();
          }
        }}
      />
      <mesh geometry={UNIT_BOX} material={material} scale={size} />
      {arrows.map((z) => (
        <group key={z} position={[0, size[1] / 2 + 0.01, z]}>
          <mesh
            geometry={UNIT_BOX}
            material={arrow}
            rotation={[0, Math.PI / 4, 0]}
            scale={[size[0] * 0.28, 0.04, size[0] * 0.28]}
            position={[0, 0, 0]}
          />
        </group>
      ))}
    </RigidBody>
  );
});

/* ------------------------------- decor ----------------------------- */

const _islandColor = new THREE.Color();

export const Decor = memo(function Decor({
  kind,
  position,
  scale,
}: {
  kind: 'island' | 'palm' | 'rock' | 'arch';
  position: Vec3;
  scale: number;
}) {
  const grass = getSolidMaterial(PALETTE.island, { roughness: 1 });
  const rock = getSolidMaterial(PALETTE.islandRock, { roughness: 1 });
  const trunk = getSolidMaterial('#8b5a2b', { roughness: 1 });
  const leaf = getSolidMaterial('#3fbf52', { roughness: 1 });

  if (kind === 'island') {
    return (
      <group position={position} scale={scale}>
        <mesh geometry={UNIT_CYLINDER} material={grass} scale={[6, 1.4, 6]} />
        <mesh
          geometry={UNIT_CYLINDER}
          material={rock}
          position={[0, -3.2, 0]}
          scale={[5.2, 5, 5.2]}
        />
        <mesh geometry={UNIT_CYLINDER} material={rock} position={[0, -7, 0]} scale={[2.4, 4, 2.4]} />
        <mesh geometry={UNIT_CYLINDER} material={trunk} position={[1.6, 2.4, 0.8]} scale={[0.24, 3.4, 0.24]} />
        <mesh geometry={UNIT_CYLINDER} material={leaf} position={[1.6, 4.3, 0.8]} scale={[1.9, 0.5, 1.9]} />
      </group>
    );
  }

  if (kind === 'palm') {
    return (
      <group position={position} scale={scale}>
        <mesh geometry={UNIT_CYLINDER} material={trunk} position={[0, 2.2, 0]} scale={[0.22, 4.4, 0.22]} />
        <mesh geometry={UNIT_CYLINDER} material={leaf} position={[0, 4.5, 0]} scale={[1.8, 0.45, 1.8]} />
        <mesh geometry={UNIT_CYLINDER} material={leaf} position={[0, 5, 0]} scale={[1.1, 0.4, 1.1]} />
      </group>
    );
  }

  if (kind === 'rock') {
    _islandColor.set(PALETTE.islandRock);
    return (
      <group position={position} scale={scale}>
        <mesh geometry={UNIT_BOX} material={rock} rotation={[0.3, 0.6, 0.2]} scale={[2, 1.6, 2.2]} />
        <mesh
          geometry={UNIT_BOX}
          material={rock}
          position={[1.2, 0.3, 0.5]}
          rotation={[0.1, 1.1, 0.4]}
          scale={[1.2, 1, 1.3]}
        />
      </group>
    );
  }

  // arch
  return (
    <group position={position} scale={scale}>
      <mesh geometry={UNIT_BOX} material={rock} position={[-4, 3, 0]} scale={[1, 6, 1]} />
      <mesh geometry={UNIT_BOX} material={rock} position={[4, 3, 0]} scale={[1, 6, 1]} />
      <mesh geometry={UNIT_BOX} material={rock} position={[0, 6.2, 0]} scale={[9, 1, 1]} />
    </group>
  );
});
