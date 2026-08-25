import { TOTAL_LEVELS } from '@/data/levels';

/** Every level is worth three stars, so this is the perfect-save total. */
export const MAX_STARS = TOTAL_LEVELS * 3;

/**
 * Driver ranks. Cosmetic only — derived from the stars already in the player
 * save, so there is no second progression system to keep in sync.
 */
export const RANKS = [
  { title: 'Rookie', at: 0 },
  { title: 'Rider', at: 20 },
  { title: 'Stunt Driver', at: 60 },
  { title: 'Daredevil', at: 140 },
  { title: 'Ace', at: 250 },
  { title: 'Champion', at: 400 },
  { title: 'Legend', at: MAX_STARS },
] as const;

export interface RankInfo {
  tier: number;
  title: string;
  nextTitle: string | null;
  nextAt: number;
  isMax: boolean;
  /** Progress towards the next rank, 0..100. */
  percent: number;
}

export function rankFor(stars: number): RankInfo {
  let index = 0;
  for (let i = 0; i < RANKS.length; i += 1) if (stars >= RANKS[i].at) index = i;
  const current = RANKS[index];
  const next = RANKS[index + 1];
  const span = next ? next.at - current.at : 1;
  return {
    tier: index + 1,
    title: current.title,
    nextTitle: next?.title ?? null,
    nextAt: next?.at ?? MAX_STARS,
    isMax: !next,
    percent: next ? Math.min(100, ((stars - current.at) / span) * 100) : 100,
  };
}
