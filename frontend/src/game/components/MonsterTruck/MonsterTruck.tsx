import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type RAPIER from '@dimforge/rapier3d-compat';
import {
  CuboidCollider,
  RigidBody,
  useBeforePhysicsStep,
  useRapier,
  type RapierRigidBody,
} from '@react-three/rapier';
import type { TruckConfig, UpgradeMap } from '@/types';
import { ArcadeVehicle } from '@/game/physics/ArcadeVehicle';
import { buildTuning } from '@/game/physics/vehicleTuning';
import { setActiveVehicle } from '@/game/physics/vehicleRegistry';
import { input, inputFlags, updateMergedInput } from '@/game/controls/input';
import { emitGameEvent, onGameEvent, runtime } from '@/game/runtime';
import { useGameStore } from '@/stores/gameStore';
import { readSettings } from '@/stores/settingsStore';
import { audioService } from '@/services/audioService';
import { getSolidMaterial, UNIT_CONE } from '@/game/materials/shared';
import { TRUCK_USER_DATA } from '@/game/physics/userData';
import { TruckBody } from './TruckBody';
import { TruckWheel } from './TruckWheel';

interface Props {
  truck: TruckConfig;
  upgrades: UpgradeMap;
  spawn: { position: [number, number, number]; yaw: number };
  shadows: boolean;
}

const PHYSICS_STEP = 1 / 60;
const FLIP_TIMEOUT = 2.5;

export function MonsterTruck({ truck, upgrades, spawn, shadows }: Props) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const vehicleRef = useRef<ArcadeVehicle | null>(null);
  const { world, rapier } = useRapier();

  const wheelRefs = [
    useRef<THREE.Group>(null),
    useRef<THREE.Group>(null),
    useRef<THREE.Group>(null),
    useRef<THREE.Group>(null),
  ];
  const spinRefs = [
    useRef<THREE.Group>(null),
    useRef<THREE.Group>(null),
    useRef<THREE.Group>(null),
    useRef<THREE.Group>(null),
  ];
  const flameRef = useRef<THREE.Group>(null);
  const pendingRespawn = useRef(false);
  const landLatch = useRef(false);
  const jumpLatch = useRef(false);

  const tuning = useMemo(() => buildTuning(truck, upgrades), [truck, upgrades]);

  const wheelAnchors = useMemo(() => {
    const anchorY = -tuning.bodyHalfExtents[1] * 0.4;
    const { trackWidth, wheelBase } = tuning;
    return [
      [-trackWidth / 2, anchorY, wheelBase / 2],
      [trackWidth / 2, anchorY, wheelBase / 2],
      [-trackWidth / 2, anchorY, -wheelBase / 2],
      [trackWidth / 2, anchorY, -wheelBase / 2],
    ] as Array<[number, number, number]>;
  }, [tuning]);

  const flameMaterial = useMemo(
    () => getSolidMaterial('#ffb03a', { emissive: '#ff6a00', emissiveIntensity: 3, roughness: 0.4 }),
    [],
  );

  /* ------------------------- vehicle lifecycle ------------------------ */
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return undefined;
    const vehicle = new ArcadeVehicle(
      rapier,
      world,
      body as unknown as RAPIER.RigidBody,
      tuning,
    );
    vehicleRef.current = vehicle;
    setActiveVehicle(vehicle);
    audioService.startEngine();
    return () => {
      setActiveVehicle(null);
      vehicleRef.current = null;
      audioService.stopEngine();
    };
  }, [rapier, world, tuning]);

  /* ---------------------------- respawning ---------------------------- */
  useEffect(
    () =>
      onGameEvent('respawn', () => {
        // Deferred to the next frame so the teleport lands *after* React has
        // committed the status change and any prop re-sync has run.
        pendingRespawn.current = true;
      }),
    [],
  );

  /* -------------------------- physics stepping ------------------------ */
  useBeforePhysicsStep(() => {
    const vehicle = vehicleRef.current;
    if (!vehicle) return;
    const status = useGameStore.getState().status;
    const settings = readSettings();
    const merged = updateMergedInput(settings.invertSteering);
    vehicle.update(PHYSICS_STEP, merged, status === 'playing');
  });

  /* ---------------------------- per frame ----------------------------- */
  useFrame((_, delta) => {
    const vehicle = vehicleRef.current;
    const body = bodyRef.current;
    if (!vehicle || !body) return;

    // Apply a queued respawn before anything reads the truck's position.
    if (pendingRespawn.current) {
      pendingRespawn.current = false;
      vehicle.respawnAt(runtime.respawnPosition, runtime.respawnYaw);
    }

    const dt = Math.min(delta, 0.1);
    const game = useGameStore.getState();
    const status = game.status;
    const tel = vehicle.telemetry;

    /* wheels */
    for (let i = 0; i < 4; i += 1) {
      const outer = wheelRefs[i].current;
      const spin = spinRefs[i].current;
      const state = vehicle.wheels[i];
      if (outer) {
        outer.position.set(
          wheelAnchors[i][0],
          wheelAnchors[i][1] - state.travel,
          wheelAnchors[i][2],
        );
        outer.rotation.y = state.steer;
      }
      if (spin) spin.rotation.x = state.spin;
    }

    /* nitro flame */
    if (flameRef.current) {
      const boosting = status === 'playing' && tel.nitro > 0.02 && input.boost && input.throttle > 0.05;
      flameRef.current.visible = boosting;
      if (boosting) {
        const s = 0.8 + Math.sin(performance.now() * 0.03) * 0.25;
        flameRef.current.scale.setScalar(s);
      }
    }

    /* telemetry -> runtime (read by the HUD and the camera) */
    const t = body.translation();
    const r = body.rotation();
    const v = body.linvel();
    runtime.truckPosition.set(t.x, t.y, t.z);
    runtime.truckQuaternion.set(r.x, r.y, r.z, r.w);
    runtime.truckVelocity.set(v.x, v.y, v.z);
    runtime.speedKph = tel.speedKph;
    runtime.rpm = tel.rpm;
    runtime.nitro = tel.nitro;
    runtime.grounded = tel.grounded;
    runtime.wheelsOnGround = tel.wheelsOnGround;
    runtime.airtimeMs = vehicle.airtime * 1000;
    if (runtime.airtimeMs > runtime.bestAirtimeMs) runtime.bestAirtimeMs = runtime.airtimeMs;

    if (status === 'playing') {
      if (runtime.timerRunning) runtime.elapsedMs += dt * 1000;

      // Monotonic progress towards the finish line.
      const remaining = runtime.truckPosition.distanceTo(runtime.finishPosition);
      const raw = 1 - remaining / runtime.totalDistance;
      runtime.progress = Math.max(runtime.progress, Math.min(0.999, Math.max(0, raw)));
    }

    /* audio */
    audioService.setEngine(tel.rpm, status === 'playing' ? Math.min(1, tel.rpm * 1.2) : 0.1);
    // `landingImpact` / `justLeftGround` are set by a physics step; a render
    // frame can observe the same step twice, so latch them.
    if (tel.landingImpact > 0.18 && !landLatch.current) {
      landLatch.current = true;
      emitGameEvent('land', { impact: tel.landingImpact });
    } else if (tel.landingImpact === 0) {
      landLatch.current = false;
    }
    if (tel.justLeftGround && !jumpLatch.current) {
      jumpLatch.current = true;
      emitGameEvent('jump', undefined);
    } else if (!tel.justLeftGround) {
      jumpLatch.current = false;
    }

    /* ------------------------ fail-state detection ------------------- */
    if (status === 'playing') {
      if (t.y < runtime.deathY) {
        game.crash('fall');
      } else if (vehicle.flippedTime > FLIP_TIMEOUT) {
        game.crash('flip');
      }
    }

    /* manual respawn (R / touch button) */
    if (inputFlags.respawn) {
      inputFlags.respawn = false;
      if (status === 'playing' || status === 'crashed') {
        useGameStore.getState().respawn();
      }
    }
  });

  const half = tuning.bodyHalfExtents;

  return (
    <RigidBody
      ref={bodyRef}
      type="dynamic"
      colliders={false}
      position={spawn.position}
      rotation={[0, spawn.yaw, 0]}
      linearDamping={0.06}
      angularDamping={0.45}
      canSleep={false}
      ccd
      userData={TRUCK_USER_DATA}
    >
      {/* Chassis collider. Deliberately low friction so the truck slides along
          rails and walls instead of catching on them. */}
      <CuboidCollider
        args={[half[0] * 0.92, half[1], half[2] * 0.94]}
        mass={tuning.mass}
        friction={0.22}
        restitution={0.06}
      />

      <TruckBody truck={truck} castShadow={shadows} />

      {/* nitro flame */}
      <group ref={flameRef} position={[0, -0.05, -truck.shape.bodyLength * 0.58]} visible={false}>
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            geometry={UNIT_CONE}
            material={flameMaterial}
            position={[side * truck.shape.bodyWidth * 0.28, 0, -0.35]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[0.22, 0.9, 0.22]}
          />
        ))}
      </group>

      {wheelAnchors.map((anchor, i) => (
        <group key={i} ref={wheelRefs[i]} position={anchor}>
          <TruckWheel ref={spinRefs[i]} truck={truck} castShadow={shadows} />
        </group>
      ))}
    </RigidBody>
  );
}
