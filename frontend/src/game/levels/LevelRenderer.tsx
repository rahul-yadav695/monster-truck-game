import { memo, useCallback, useMemo } from 'react';
import type { LevelConfig } from '@/types';
import { BoosterPad, Decor, TrackSlab, TrackWall } from '@/game/components/Track/TrackPieces';
import { CoinField, type CoinSpec } from '@/game/components/Track/CoinField';
import { Checkpoint } from '@/game/components/Checkpoint/Checkpoint';
import { FinishLine } from '@/game/components/FinishLine/FinishLine';
import {
  MovingObstacle,
  Obstacle,
  RotatingObstacle,
} from '@/game/components/Obstacles/Obstacles';
import { getActiveVehicle } from '@/game/physics/vehicleRegistry';
import { emitGameEvent, runtime } from '@/game/runtime';
import { useGameStore } from '@/stores/gameStore';

interface Props {
  level: LevelConfig;
  shadows: boolean;
  onFinish: () => void;
}

/**
 * Turns a `LevelConfig` into a scene graph.
 *
 * Levels are data; this component is the only thing that knows how a piece
 * type maps to a component, so adding a new piece is a two-line change here
 * plus a new component.
 */
export const LevelRenderer = memo(function LevelRenderer({ level, shadows, onFinish }: Props) {
  const checkpointsReached = useGameStore((s) => s.checkpointsReached);
  const registerCheckpoint = useGameStore((s) => s.registerCheckpoint);

  const coins: CoinSpec[] = useMemo(
    () =>
      level.track
        .filter((p): p is Extract<typeof p, { type: 'coin' }> => p.type === 'coin')
        .map((p) => ({ id: p.id, position: p.position })),
    [level],
  );

  const handleCoin = useCallback((id: string) => {
    if (runtime.collectedCoinIds.has(id)) return;
    runtime.collectedCoinIds.add(id);
    runtime.coins += 1;
    emitGameEvent('coin', { total: runtime.coins });
  }, []);

  const handleBoost = useCallback((power: number) => {
    const vehicle = getActiveVehicle();
    if (vehicle?.requestBoost(power)) emitGameEvent('boost', undefined);
  }, []);

  const makeCheckpointHandler = useCallback(
    (id: string, index: number, respawn: [number, number, number], yaw: number) => () => {
      // The respawn point always advances, even if the player drives back
      // through an earlier gate.
      if (index > runtime.checkpointIndex) {
        runtime.checkpointIndex = index;
        runtime.respawnPosition.set(respawn[0], respawn[1], respawn[2]);
        runtime.respawnYaw = yaw;
      }
      if (runtime.passedCheckpointIds.has(id)) return;
      runtime.passedCheckpointIds.add(id);
      registerCheckpoint(index);
      emitGameEvent('checkpoint', { index, total: runtime.checkpointTotal });
    },
    [registerCheckpoint],
  );

  return (
    <group>
      {level.track.map((piece) => {
        switch (piece.type) {
          case 'platform':
          case 'ramp':
            return (
              <TrackSlab
                key={piece.id}
                position={piece.position}
                quaternion={piece.quaternion}
                size={piece.size}
                surface={piece.surface}
                rails={piece.rails}
                pillars={piece.pillars}
                shadows={shadows}
              />
            );

          case 'wall':
            return (
              <TrackWall
                key={piece.id}
                position={piece.position}
                quaternion={piece.quaternion}
                size={piece.size}
                color={piece.color}
                shadows={shadows}
              />
            );

          case 'checkpoint':
            return (
              <Checkpoint
                key={piece.id}
                position={piece.position}
                quaternion={piece.quaternion}
                width={piece.width}
                passed={checkpointsReached > piece.index}
                onPass={makeCheckpointHandler(
                  piece.id,
                  piece.index,
                  piece.respawn,
                  piece.respawnYaw,
                )}
                shadows={shadows}
              />
            );

          case 'finish':
            return (
              <FinishLine
                key={piece.id}
                position={piece.position}
                quaternion={piece.quaternion}
                width={piece.width}
                onFinish={onFinish}
                shadows={shadows}
              />
            );

          case 'obstacle':
            return (
              <Obstacle
                key={piece.id}
                kind={piece.kind}
                position={piece.position}
                quaternion={piece.quaternion}
                scale={piece.scale}
                dynamic={piece.dynamic}
                shadows={shadows}
              />
            );

          case 'movingObstacle':
            return (
              <MovingObstacle
                key={piece.id}
                position={piece.position}
                quaternion={piece.quaternion}
                size={piece.size}
                axis={piece.axis}
                distance={piece.distance}
                speed={piece.speed}
                phase={piece.phase}
                shadows={shadows}
              />
            );

          case 'rotatingObstacle':
            return (
              <RotatingObstacle
                key={piece.id}
                position={piece.position}
                quaternion={piece.quaternion}
                armLength={piece.armLength}
                thickness={piece.thickness}
                speed={piece.speed}
                phase={piece.phase}
                shadows={shadows}
              />
            );

          case 'booster':
            return (
              <BoosterPad
                key={piece.id}
                position={piece.position}
                quaternion={piece.quaternion}
                size={piece.size}
                onTrigger={() => handleBoost(piece.power)}
              />
            );

          case 'decor':
            return (
              <Decor key={piece.id} kind={piece.kind} position={piece.position} scale={piece.scale} />
            );

          default:
            return null;
        }
      })}

      <CoinField coins={coins} onCollect={handleCoin} />
    </group>
  );
});

/** Lowest point of the level geometry — used to place the ocean plane. */
export function levelFloorY(level: LevelConfig): number {
  let min = Infinity;
  for (const piece of level.track) {
    if ('position' in piece) min = Math.min(min, piece.position[1]);
  }
  if (!Number.isFinite(min)) min = 0;
  return min;
}
