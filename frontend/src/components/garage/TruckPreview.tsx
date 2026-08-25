import { Suspense, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { TruckConfig } from '@/types';
import {
  TruckBody,
  truckBoundingRadius,
  truckPreviewCentreY,
} from '@/game/components/MonsterTruck/TruckBody';
import { TruckWheel } from '@/game/components/MonsterTruck/TruckWheel';
import { getSolidMaterial, UNIT_CYLINDER } from '@/game/materials/shared';

/**
 * Frames the truck so it always fits, whatever shape the container is.
 * Without this the preview is cropped on tall panels and lost on wide ones.
 */
function FitCamera({ radius, centreY }: { radius: number; centreY: number }) {
  const camera = useThree((s) => s.camera);
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (!cam.isPerspectiveCamera || width === 0 || height === 0) return;
    const aspect = width / height;
    const vFov = (cam.fov * Math.PI) / 180;
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    // Distance needed to fit the bounding sphere in both axes, plus margin.
    const distance =
      Math.max(radius / Math.sin(vFov / 2), radius / Math.sin(hFov / 2)) * 1.06;

    const dir = new THREE.Vector3(0.58, 0.36, 0.73).normalize();
    cam.position.copy(dir).multiplyScalar(distance);
    cam.position.y += centreY;
    cam.near = Math.max(0.1, distance - radius * 4);
    cam.far = distance + radius * 12;
    cam.lookAt(0, centreY, 0);
    cam.updateProjectionMatrix();
  }, [camera, width, height, radius, centreY]);

  return null;
}

interface Props {
  truck: TruckConfig;
  /** Slow idle turntable, or a faster showroom spin. */
  spinSpeed?: number;
  /** Interactive drag-to-rotate (garage) vs. passive (menu background). */
  interactive?: boolean;
  className?: string;
  showFloor?: boolean;
}

function Turntable({
  truck,
  spinSpeed,
  dragRef,
}: {
  truck: TruckConfig;
  spinSpeed: number;
  dragRef: React.MutableRefObject<number>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const wheelRefs = [
    useRef<THREE.Group>(null),
    useRef<THREE.Group>(null),
    useRef<THREE.Group>(null),
    useRef<THREE.Group>(null),
  ];
  const s = truck.shape;
  const anchors: Array<[number, number, number]> = [
    [-s.trackWidth / 2, -s.rideHeight, s.wheelBase / 2],
    [s.trackWidth / 2, -s.rideHeight, s.wheelBase / 2],
    [-s.trackWidth / 2, -s.rideHeight, -s.wheelBase / 2],
    [s.trackWidth / 2, -s.rideHeight, -s.wheelBase / 2],
  ];

  useFrame((state, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * spinSpeed + dragRef.current;
      dragRef.current *= 0.86;
      // Gentle hover so the preview never looks static.
      groupRef.current.position.y =
        s.rideHeight + s.wheelRadius + Math.sin(state.clock.elapsedTime * 1.4) * 0.06;
    }
    for (const ref of wheelRefs) {
      if (ref.current) ref.current.rotation.x += delta * 1.6;
    }
  });

  return (
    <group ref={groupRef} position={[0, s.rideHeight + s.wheelRadius, 0]}>
      <TruckBody truck={truck} castShadow />
      {anchors.map((anchor, i) => (
        <group key={i} position={anchor}>
          <TruckWheel ref={wheelRefs[i]} truck={truck} castShadow />
        </group>
      ))}
    </group>
  );
}

function Floor({ visible }: { visible: boolean }) {
  const disc = getSolidMaterial('#1a2444', { roughness: 0.65, metalness: 0.2 });
  const ring = getSolidMaterial('#ff8a1e', {
    roughness: 0.4,
    emissive: '#ff8a1e',
    emissiveIntensity: 0.7,
  });
  if (!visible) return null;
  return (
    <group position={[0, -0.05, 0]}>
      <mesh geometry={UNIT_CYLINDER} material={disc} scale={[4.2, 0.12, 4.2]} receiveShadow />
      <mesh geometry={UNIT_CYLINDER} material={ring} position={[0, 0.07, 0]} scale={[4.32, 0.04, 4.32]} />
      <mesh geometry={UNIT_CYLINDER} material={disc} position={[0, 0.09, 0]} scale={[4.05, 0.04, 4.05]} />
    </group>
  );
}

/**
 * A self-contained 3D truck showroom. Used for the garage and as the main-menu
 * hero. It runs its own tiny canvas, unaffected by the game scene.
 */
export function TruckPreview({
  truck,
  spinSpeed = 0.35,
  interactive = false,
  className = '',
  showFloor = true,
}: Props) {
  const dragRef = useRef(0);
  const lastX = useRef<number | null>(null);

  return (
    <div
      className={`h-full w-full ${className}`}
      onPointerDown={(e) => {
        if (!interactive) return;
        lastX.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!interactive || lastX.current === null) return;
        dragRef.current += (e.clientX - lastX.current) * 0.004;
        lastX.current = e.clientX;
      }}
      onPointerUp={() => {
        lastX.current = null;
      }}
      onPointerLeave={() => {
        lastX.current = null;
      }}
      style={{ touchAction: interactive ? 'none' : 'auto' }}
    >
      <Canvas
        shadows
        dpr={[1, 1.8]}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        camera={{ fov: 34, position: [5.4, 3.1, 7.2], near: 0.1, far: 60 }}
      >
        <Suspense fallback={null}>
          <FitCamera radius={truckBoundingRadius(truck)} centreY={truckPreviewCentreY(truck)} />
          <hemisphereLight args={['#cfe9ff', '#2a2540', 1.1]} />
          <ambientLight intensity={0.4} />
          <directionalLight
            position={[6, 9, 5]}
            intensity={2.4}
            color="#fff3dc"
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
            shadow-camera-near={1}
            shadow-camera-far={30}
            shadow-camera-left={-8}
            shadow-camera-right={8}
            shadow-camera-top={8}
            shadow-camera-bottom={-8}
          />
          <pointLight position={[-7, 4, -5]} intensity={22} color="#7d33e6" distance={20} />
          <pointLight position={[6, 3, -6]} intensity={18} color="#22b8ff" distance={20} />

          <Turntable truck={truck} spinSpeed={spinSpeed} dragRef={dragRef} />
          <Floor visible={showFloor} />
        </Suspense>
      </Canvas>
    </div>
  );
}
