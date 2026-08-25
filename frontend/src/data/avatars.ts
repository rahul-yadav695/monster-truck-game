/**
 * Driver avatars.
 *
 * Deliberately icon-based rather than image-based: no extra assets to ship,
 * and the gradients reuse the palette the rest of the UI already speaks.
 */
export type AvatarIcon =
  | 'truck'
  | 'flame'
  | 'skull'
  | 'bolt'
  | 'crown'
  | 'ghost'
  | 'rocket'
  | 'shield';

export interface AvatarConfig {
  id: string;
  label: string;
  icon: AvatarIcon;
  /** Tailwind-free raw colours so the badge can be styled inline anywhere. */
  from: string;
  to: string;
  /** Stars needed before this avatar can be equipped. */
  requiredStars: number;
}

export const AVATARS: AvatarConfig[] = [
  { id: 'rookie', label: 'Rookie', icon: 'truck', from: '#ffb03a', to: '#f26a0a', requiredStars: 0 },
  { id: 'blaze', label: 'Blaze', icon: 'flame', from: '#ff8a1e', to: '#ff2d55', requiredStars: 0 },
  { id: 'volt', label: 'Volt', icon: 'bolt', from: '#59d2ff', to: '#0b93e0', requiredStars: 6 },
  { id: 'toxic', label: 'Toxic', icon: 'ghost', from: '#8dff5a', to: '#3bc016', requiredStars: 20 },
  { id: 'bandit', label: 'Bandit', icon: 'skull', from: '#a25cff', to: '#7d33e6', requiredStars: 45 },
  { id: 'warden', label: 'Warden', icon: 'shield', from: '#9fb4ff', to: '#3b4bb8', requiredStars: 90 },
  { id: 'comet', label: 'Comet', icon: 'rocket', from: '#ff5a7a', to: '#a2135a', requiredStars: 180 },
  { id: 'legend', label: 'Legend', icon: 'crown', from: '#ffeeb0', to: '#c96b06', requiredStars: 360 },
];

export const DEFAULT_AVATAR_ID = AVATARS[0].id;

export const AVATAR_BY_ID: Record<string, AvatarConfig> = Object.fromEntries(
  AVATARS.map((a) => [a.id, a]),
);

export function getAvatar(id: string): AvatarConfig {
  return AVATAR_BY_ID[id] ?? AVATARS[0];
}
