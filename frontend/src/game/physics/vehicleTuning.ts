import type { TruckConfig, TruckStats, UpgradeMap } from '@/types';
import { effectiveStats, statRatio } from '@/data/upgrades';

export interface VehicleTuning {
  /** Chassis mass in kg. */
  mass: number;
  /** Metres/second the truck tops out at. */
  maxSpeed: number;
  maxReverseSpeed: number;
  /** Acceleration in m/s^2 (converted to impulses at runtime). */
  engineAccel: number;
  brakeDecel: number;
  reverseAccel: number;
  /** Peak yaw rate in rad/s. */
  steerRate: number;
  /** Visual steering angle of the front wheels, radians. */
  maxSteerAngle: number;
  /** Lateral grip, expressed as a velocity-cancelling rate per second. */
  gripRate: number;
  handbrakeGripRate: number;
  /** Suspension. */
  suspensionRest: number;
  suspensionStiffness: number;
  suspensionDamping: number;
  wheelRadius: number;
  wheelBase: number;
  trackWidth: number;
  /** How hard the truck levels itself out in mid-air, rad/s per unit tilt. */
  airLevelRate: number;
  /** Player pitch authority in the air, rad/s. */
  airPitchRate: number;
  /** Player yaw authority in the air, rad/s. */
  airYawRate: number;
  /** Nitro. */
  boostAccel: number;
  boostDrainPerSecond: number;
  boostRefillPerSecond: number;
  /** How strongly the truck is pushed onto the track at speed. */
  downforce: number;
  /** Self-levelling torque that keeps the truck from tipping over. */
  antiRoll: number;
  bodyHalfExtents: [number, number, number];
}

export const GRAVITY = 20;

/**
 * Turns "Speed 12 / Handling 7" into physics numbers.
 * All of the arcade feel is tuned here and nowhere else.
 */
export function buildTuning(truck: TruckConfig, upgrades: UpgradeMap): VehicleTuning {
  const stats: TruckStats = effectiveStats(truck.stats, upgrades);
  const s = truck.shape;

  const speed = statRatio(stats.speed);
  const accel = statRatio(stats.acceleration);
  const handling = statRatio(stats.handling);
  const braking = statRatio(stats.braking);
  const suspension = statRatio(stats.suspension);

  const mass = 950 + s.bodyLength * 40;
  const suspensionRest = s.rideHeight * (0.85 + suspension * 0.5);

  // Spring stiff enough to hold the truck at ~40% compression, damped just
  // under critical so landings settle in one bounce.
  const restCompression = suspensionRest * 0.42;
  const stiffness = (mass * GRAVITY) / (4 * restCompression);
  const damping = 2 * Math.sqrt((stiffness * mass) / 4) * (0.42 - suspension * 0.12);

  return {
    mass,
    maxSpeed: 22 + speed * 20,
    maxReverseSpeed: 8 + braking * 4,
    engineAccel: 24 + accel * 20,
    brakeDecel: 20 + braking * 26,
    reverseAccel: 9 + accel * 7,
    steerRate: 1.35 + handling * 1.15,
    maxSteerAngle: 0.48 + handling * 0.16,
    gripRate: 9 + handling * 13,
    handbrakeGripRate: 2.2,
    suspensionRest,
    suspensionStiffness: stiffness,
    suspensionDamping: damping,
    wheelRadius: s.wheelRadius,
    wheelBase: s.wheelBase,
    trackWidth: s.trackWidth,
    airLevelRate: 3.0 + suspension * 1.4,
    airPitchRate: 0.55 + handling * 0.35,
    airYawRate: 1.3 + handling * 0.9,
    boostAccel: 26 + speed * 12,
    boostDrainPerSecond: 0.42,
    boostRefillPerSecond: 0.14,
    downforce: 0.55 + handling * 0.5,
    antiRoll: 2.6 + suspension * 2.2,
    bodyHalfExtents: [s.bodyWidth / 2, s.bodyHeight / 2, s.bodyLength / 2],
  };
}

/** Display-friendly numbers for the garage screen. */
export function tuningSummary(tuning: VehicleTuning) {
  return {
    topSpeedKph: Math.round(tuning.maxSpeed * 3.6),
    zeroToTopSeconds: Math.round((tuning.maxSpeed / tuning.engineAccel) * 10) / 10,
  };
}
