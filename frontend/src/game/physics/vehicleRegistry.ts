import type { ArcadeVehicle } from './ArcadeVehicle';

/**
 * A tiny registry so scene props (booster pads, obstacles) can talk to the
 * player's vehicle without prop-drilling a ref through the whole tree.
 * Exactly one vehicle exists at a time.
 */
let current: ArcadeVehicle | null = null;

export function setActiveVehicle(vehicle: ArcadeVehicle | null): void {
  current = vehicle;
}

export function getActiveVehicle(): ArcadeVehicle | null {
  return current;
}
