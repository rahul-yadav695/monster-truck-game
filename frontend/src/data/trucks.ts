import type { TruckConfig, TruckRarity } from '@/types';

/**
 * Truck catalogue.
 *
 * `modelUrl` is intentionally absent: the renderer falls back to a stylised
 * primitive build. Dropping a `.glb` into /public/models and setting
 * `modelUrl` is enough to swap in a real asset later — see TruckModel.tsx.
 */
export const TRUCKS: TruckConfig[] = [
  {
    id: 'classic-monster',
    name: 'Classic Monster',
    tagline: 'The all-rounder. Big wheels, bigger attitude.',
    price: 0,
    rarity: 'starter',
    stats: { speed: 5, acceleration: 5, handling: 5, braking: 5, suspension: 5 },
    // Colour-matched to the truck render used as the menu hero, so the truck
    // you see on the front screen is the one you drive.
    paint: {
      body: '#f2701a',
      accent: '#2c2f36',
      roof: '#17181d',
      rim: '#ff8a1e',
      glass: '#1f2a38',
    },
    shape: {
      bodyLength: 3.5,
      bodyWidth: 2.0,
      bodyHeight: 0.95,
      cabinScale: 1,
      wheelRadius: 0.78,
      wheelWidth: 0.55,
      trackWidth: 2.25,
      wheelBase: 2.5,
      rideHeight: 0.62,
    },
  },
  {
    id: 'desert-beast',
    name: 'Desert Beast',
    tagline: 'Long travel suspension. Eats dunes for breakfast.',
    price: 1500,
    rarity: 'rare',
    stats: { speed: 6, acceleration: 4, handling: 4, braking: 5, suspension: 8 },
    paint: {
      body: '#e2b04a',
      accent: '#8b3d1f',
      roof: '#4a3520',
      rim: '#3a3630',
      glass: '#b9f0ff',
    },
    shape: {
      bodyLength: 3.9,
      bodyWidth: 2.1,
      bodyHeight: 0.9,
      cabinScale: 0.92,
      wheelRadius: 0.86,
      wheelWidth: 0.62,
      trackWidth: 2.45,
      wheelBase: 2.75,
      rideHeight: 0.72,
    },
  },
  {
    id: 'thunder-truck',
    name: 'Thunder Truck',
    tagline: 'Stupidly fast. Brakes are optional.',
    price: 4000,
    rarity: 'epic',
    stats: { speed: 9, acceleration: 8, handling: 6, braking: 4, suspension: 3 },
    paint: {
      body: '#7d33e6',
      accent: '#8dff5a',
      roof: '#140f2b',
      rim: '#8dff5a',
      glass: '#d6b3ff',
    },
    shape: {
      bodyLength: 3.6,
      bodyWidth: 1.95,
      bodyHeight: 0.82,
      cabinScale: 0.85,
      wheelRadius: 0.74,
      wheelWidth: 0.5,
      trackWidth: 2.2,
      wheelBase: 2.6,
      rideHeight: 0.52,
    },
  },
  {
    id: 'frost-hauler',
    name: 'Frost Hauler',
    tagline: 'Heavy, planted, and impossible to flip.',
    price: 7500,
    rarity: 'legendary',
    stats: { speed: 6, acceleration: 5, handling: 9, braking: 8, suspension: 6 },
    paint: {
      body: '#22b8ff',
      accent: '#e8fbff',
      roof: '#0b3a55',
      rim: '#c9e9ff',
      glass: '#ffffff',
    },
    shape: {
      bodyLength: 3.7,
      bodyWidth: 2.15,
      bodyHeight: 1.0,
      cabinScale: 1.05,
      wheelRadius: 0.8,
      wheelWidth: 0.6,
      trackWidth: 2.35,
      wheelBase: 2.55,
      rideHeight: 0.58,
    },
  },
];

export const DEFAULT_TRUCK_ID = TRUCKS[0].id;

export const TRUCK_BY_ID: Record<string, TruckConfig> = Object.fromEntries(
  TRUCKS.map((t) => [t.id, t]),
);

export function getTruck(id: string): TruckConfig {
  return TRUCK_BY_ID[id] ?? TRUCKS[0];
}

/**
 * Showroom tiers. Purely presentational — rarity never touches physics, it
 * only tells the shop card what colour to wear.
 */
export const RARITY_META: Record<TruckRarity, { label: string; color: string }> = {
  starter: { label: 'Starter', color: '#9fb4ff' },
  rare: { label: 'Rare', color: '#59d2ff' },
  epic: { label: 'Epic', color: '#a25cff' },
  legendary: { label: 'Legendary', color: '#ffb03a' },
};
