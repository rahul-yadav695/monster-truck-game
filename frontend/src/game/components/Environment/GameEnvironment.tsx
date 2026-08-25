import { memo, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { GraphicsQuality } from '@/types';
import { PALETTE, UNIT_SPHERE } from '@/game/materials/shared';
import { runtime } from '@/game/runtime';
import { PhotoHorizon } from './PhotoHorizon';

interface Props {
  quality: GraphicsQuality;
  shadows: boolean;
  /** Vertical position of the ocean surface. */
  oceanY: number;
}

/* ---------------------------- sky dome ----------------------------- */

const SKY_VERT = /* glsl */ `
varying vec3 vWorldPosition;
void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorldPosition = worldPosition.xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SKY_FRAG = /* glsl */ `
uniform vec3 topColor;
uniform vec3 bottomColor;
uniform float offset;
uniform float exponent;
varying vec3 vWorldPosition;
void main() {
  float h = normalize(vWorldPosition + offset).y;
  gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
}
`;

const SkyDome = memo(function SkyDome() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          topColor: { value: new THREE.Color(PALETTE.skyTop) },
          bottomColor: { value: new THREE.Color(PALETTE.skyBottom) },
          offset: { value: 60 },
          exponent: { value: 0.65 },
        },
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [],
  );
  const geometry = useMemo(() => new THREE.SphereGeometry(900, 24, 16), []);
  return <mesh geometry={geometry} material={material} renderOrder={-1} frustumCulled={false} />;
});

/* ----------------------------- clouds ------------------------------ */

const Clouds = memo(function Clouds({ count }: { count: number }) {
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 1,
        metalness: 0,
        transparent: true,
        opacity: 0.92,
        fog: false,
      }),
    [],
  );

  const clouds = useMemo(() => {
    const out: Array<{ p: [number, number, number]; s: [number, number, number]; puffs: number }> =
      [];
    // Deterministic pseudo-random so clouds do not jump between reloads.
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < count; i += 1) {
      const angle = rand() * Math.PI * 2;
      const dist = 180 + rand() * 380;
      out.push({
        p: [Math.cos(angle) * dist, 55 + rand() * 70, Math.sin(angle) * dist],
        s: [18 + rand() * 22, 8 + rand() * 7, 14 + rand() * 16],
        puffs: 3 + Math.floor(rand() * 3),
      });
    }
    return out;
  }, [count]);

  const groupRef = useRef<THREE.Group>(null);

  // Keep the cloud field centred on the truck so it never runs out.
  useFrame(() => {
    if (groupRef.current) {
      groupRef.current.position.x = runtime.truckPosition.x;
      groupRef.current.position.z = runtime.truckPosition.z;
    }
  });

  return (
    <group ref={groupRef}>
      {clouds.map((cloud, i) => (
        <group key={i} position={cloud.p}>
          {Array.from({ length: cloud.puffs }, (_, j) => (
            <mesh
              key={j}
              geometry={UNIT_SPHERE}
              material={material}
              position={[(j - cloud.puffs / 2) * cloud.s[0] * 0.5, (j % 2) * 2.5, 0]}
              scale={[cloud.s[0] * 0.5, cloud.s[1] * 0.6, cloud.s[2] * 0.5]}
            />
          ))}
        </group>
      ))}
    </group>
  );
});

/* ------------------------------ ocean ------------------------------ */

const Ocean = memo(function Ocean({ y }: { y: number }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: PALETTE.ocean,
        roughness: 0.28,
        metalness: 0.35,
        transparent: true,
        opacity: 0.94,
      }),
    [],
  );
  const geometry = useMemo(() => new THREE.PlaneGeometry(1600, 1600, 1, 1), []);

  useFrame(() => {
    if (meshRef.current) {
      meshRef.current.position.x = runtime.truckPosition.x;
      meshRef.current.position.z = runtime.truckPosition.z;
    }
  });

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      material={material}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, y, 0]}
      receiveShadow={false}
    />
  );
});

/* The distant procedural island ring was removed: the horizon photograph
 * now supplies the far scenery, and the two together read as clutter. */

/* ----------------------------- lighting ---------------------------- */

const Lighting = memo(function Lighting({ shadows, quality }: { shadows: boolean; quality: GraphicsQuality }) {
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const targetRef = useRef<THREE.Object3D>(null);
  const mapSize = quality === 'high' ? 2048 : 1024;
  const extent = quality === 'high' ? 44 : 34;

  // The shadow frustum is small and follows the truck, which keeps shadows
  // sharp without paying for a huge shadow map.
  useFrame(() => {
    const light = lightRef.current;
    const target = targetRef.current;
    if (!light || !target) return;
    const p = runtime.truckPosition;
    light.position.set(p.x + 32, p.y + 48, p.z + 22);
    target.position.set(p.x, p.y, p.z);
    target.updateMatrixWorld();
  });

  return (
    <>
      <hemisphereLight args={['#bfe6ff', '#6a8a5a', 1.05]} />
      <ambientLight intensity={0.28} color="#ffffff" />
      <object3D ref={targetRef} />
      <directionalLight
        ref={lightRef}
        color="#fff4dd"
        intensity={2.1}
        position={[32, 48, 22]}
        castShadow={shadows}
        shadow-mapSize-width={mapSize}
        shadow-mapSize-height={mapSize}
        shadow-camera-near={1}
        shadow-camera-far={140}
        shadow-camera-left={-extent}
        shadow-camera-right={extent}
        shadow-camera-top={extent}
        shadow-camera-bottom={-extent}
        shadow-bias={-0.0012}
        shadow-normalBias={0.03}
        target={targetRef.current ?? undefined}
      />
    </>
  );
});

/* ------------------------------ export ----------------------------- */

export const GameEnvironment = memo(function GameEnvironment({ quality, shadows, oceanY }: Props) {
  const { scene } = useThree();

  useMemo(() => {
    scene.background = new THREE.Color(PALETTE.skyBottom);
    scene.fog = new THREE.Fog(PALETTE.fog, 130, 620);
    return null;
  }, [scene]);

  const cloudCount = quality === 'low' ? 8 : quality === 'medium' ? 16 : 26;

  return (
    <>
      <SkyDome />
      <PhotoHorizon />
      <Lighting shadows={shadows} quality={quality} />
      <Ocean y={oceanY} />

      <Clouds count={cloudCount} />
    </>
  );
});
