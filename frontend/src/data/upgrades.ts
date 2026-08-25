import type { TruckStatKey, TruckStats, UpgradeMap } from '@/types';

export const MAX_UPGRADE_LEVEL = 10;

export interface UpgradeDefinition {
  key: TruckStatKey;
  label: string;
  description: string;
  /** Base price of the first upgrade level. */
  baseCost: number;
  /** Multiplicative growth of the cost per level. */
  growth: number;
  /** Stat points gained per upgrade level. */
  perLevel: number;
  color: string;
}

export const UPGRADES: UpgradeDefinition[] = [
  {
    key: 'speed',
    label: 'Top Speed',
    description: 'Raises the maximum velocity of the truck.',
    baseCost: 150,
    growth: 1.45,
    perLevel: 0.9,
    color: '#ff8a1e',
  },
  {
    key: 'acceleration',
    label: 'Acceleration',
    description: 'More engine torque means quicker launches.',
    baseCost: 140,
    growth: 1.42,
    perLevel: 0.9,
    color: '#8dff5a',
  },
  {
    key: 'handling',
    label: 'Handling',
    description: 'Sharper steering and more tyre grip.',
    baseCost: 160,
    growth: 1.44,
    perLevel: 0.9,
    color: '#59d2ff',
  },
  {
    key: 'braking',
    label: 'Brakes',
    description: 'Shorter stopping distance, stronger reverse.',
    baseCost: 130,
    growth: 1.4,
    perLevel: 0.9,
    color: '#ff5a7a',
  },
  {
    key: 'suspension',
    label: 'Suspension',
    description: 'Softer landings and better stability in the air.',
    baseCost: 170,
    growth: 1.47,
    perLevel: 0.9,
    color: '#a25cff',
  },
];

export const UPGRADE_BY_KEY: Record<TruckStatKey, UpgradeDefinition> = Object.fromEntries(
  UPGRADES.map((u) => [u.key, u]),
) as Record<TruckStatKey, UpgradeDefinition>;

export const EMPTY_UPGRADES: UpgradeMap = {
  speed: 0,
  acceleration: 0,
  handling: 0,
  braking: 0,
  suspension: 0,
};

export function upgradeCost(key: TruckStatKey, currentLevel: number): number {
  const def = UPGRADE_BY_KEY[key];
  return Math.round((def.baseCost * Math.pow(def.growth, currentLevel)) / 10) * 10;
}

/** Base stats + upgrade bonuses, clamped to a 1..20 display range. */
export function effectiveStats(base: TruckStats, upgrades: UpgradeMap): TruckStats {
  const out = {} as TruckStats;
  for (const def of UPGRADES) {
    const lvl = upgrades[def.key] ?? 0;
    out[def.key] = Math.min(20, base[def.key] + lvl * def.perLevel);
  }
  return out;
}

/** 0..1 normalised value used for both the HUD bars and the physics tuning. */
export function statRatio(value: number): number {
  return Math.max(0, Math.min(1, (value - 1) / 18));
}
