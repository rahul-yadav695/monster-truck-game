import { Suspense, useCallback, useEffect, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import * as THREE from 'three';
import type { GraphicsQuality, LevelConfig, TruckConfig, UpgradeMap } from '@/types';
import { GameEnvironment } from '@/game/components/Environment/GameEnvironment';
import { MonsterTruck } from '@/game/components/MonsterTruck/MonsterTruck';
import { LevelRenderer, levelFloorY } from '@/game/levels/LevelRenderer';
import { ChaseCamera, shakeCamera } from '@/game/camera/ChaseCamera';
import { onGameEvent, runtime } from '@/game/runtime';
import { useGameStore } from '@/stores/gameStore';
import { audioService } from '@/services/audioService';
import { GRAVITY } from '@/game/physics/vehicleTuning';

interface Props {
  level: LevelConfig;
  truck: TruckConfig;
  upgrades: UpgradeMap;
  quality: GraphicsQuality;
  /** Bumped on restart — recreates the physics world without a new WebGL context. */
  runId: number;
  onFinish: () => void;
  onReady: () => void;
}

const QUALITY_SETTINGS: Record<
  GraphicsQuality,
  { dpr: [number, number]; shadows: boolean; antialias: boolean }
> = {
  low: { dpr: [0.6, 1], shadows: false, antialias: false },
  medium: { dpr: [0.8, 1.5], shadows: true, antialias: true },
  high: { dpr: [1, 2], shadows: true, antialias: true },
};

/** Bridges gameplay events to sound + camera shake. Renders nothing. */
function EffectsBridge() {
  useEffect(() => {
    const offs = [
      onGameEvent('coin', () => audioService.playSfx('coin')),
      onGameEvent('checkpoint', () => audioService.playSfx('checkpoint')),
      onGameEvent('boost', () => audioService.playSfx('boost')),
      onGameEvent('jump', () => audioService.playSfx('jump')),
      onGameEvent('land', ({ impact }) => {
        if (impact > 0.3) audioService.playSfx('land');
        shakeCamera(impact);
      }),
      onGameEvent('crash', () => {
        audioService.playSfx('crash');
        shakeCamera(1);
      }),
      onGameEvent('respawn', () => audioService.playSfx('checkpoint')),
    ];
    return () => offs.forEach((off) => off());
  }, []);
  return null;
}

/**
 * The 3D game. Everything below this component runs inside the R3F canvas.
 */
export function GameScene({ level, truck, upgrades, quality, runId, onFinish, onReady }: Props) {
  const status = useGameStore((s) => s.status);
  const cameraMode = useGameStore((s) => s.cameraMode);

  const settings = QUALITY_SETTINGS[quality];
  const physicsPaused =
    status === 'paused' || status === 'crashed' || status === 'finished' || status === 'idle';

  const oceanY = useMemo(() => Math.min(level.deathY + 4, levelFloorY(level) - 12), [level]);

  const handleCreated = useCallback(
    (state: { gl: THREE.WebGLRenderer }) => {
      try {
        state.gl.toneMapping = THREE.ACESFilmicToneMapping;
        state.gl.toneMappingExposure = 1.05;
        state.gl.outputColorSpace = THREE.SRGBColorSpace;
        if (settings.shadows) {
          state.gl.shadowMap.enabled = true;
          state.gl.shadowMap.type = THREE.PCFSoftShadowMap;
        }
      } catch {
        /* limited WebGL implementation — defaults are fine */
      }
      onReady();
    },
    [onReady, settings.shadows],
  );

  return (
    <Canvas
      shadows={settings.shadows}
      dpr={settings.dpr}
      gl={{
        antialias: settings.antialias,
        powerPreference: 'high-performance',
        alpha: false,
        stencil: false,
        depth: true,
        failIfMajorPerformanceCaveat: false,
      }}
      camera={{ fov: 62, near: 0.4, far: 1400, position: [0, 8, -16] }}
      onCreated={handleCreated}
      className="touch-none"
    >
      <Suspense fallback={null}>
        <GameEnvironment quality={quality} shadows={settings.shadows} oceanY={oceanY} />
        <ChaseCamera mode={cameraMode} frozen={status === 'paused'} />
        <EffectsBridge />

        <Physics
          key={`${level.id}-${runId}`}
          gravity={[0, -GRAVITY, 0]}
          timeStep={1 / 60}
          paused={physicsPaused}
          numSolverIterations={4}
          interpolate
        >
          <LevelRenderer level={level} shadows={settings.shadows} onFinish={onFinish} />
          <MonsterTruck
            truck={truck}
            upgrades={upgrades}
            spawn={{ position: level.spawn.position, yaw: level.spawn.yaw }}
            shadows={settings.shadows}
          />
        </Physics>
      </Suspense>
    </Canvas>
  );
}

/** Exposed for the HUD so it can show the same numbers the scene uses. */
export function currentRuntime() {
  return runtime;
}
