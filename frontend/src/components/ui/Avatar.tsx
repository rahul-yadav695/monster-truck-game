import { Crown, Flame, Ghost, Rocket, Shield, Skull, Truck, Zap } from 'lucide-react';
import type { AvatarConfig, AvatarIcon } from '@/data/avatars';
import { getAvatar } from '@/data/avatars';

const ICONS: Record<AvatarIcon, typeof Truck> = {
  truck: Truck,
  flame: Flame,
  skull: Skull,
  bolt: Zap,
  crown: Crown,
  ghost: Ghost,
  rocket: Rocket,
  shield: Shield,
};

const SIZES = {
  sm: { box: 'h-10 w-10 rounded-xl', icon: 18 },
  md: { box: 'h-14 w-14 rounded-2xl', icon: 26 },
  lg: { box: 'h-20 w-20 rounded-3xl', icon: 38 },
  xl: { box: 'h-24 w-24 rounded-[1.75rem]', icon: 46 },
} as const;

/**
 * The driver badge. Takes either a resolved avatar or an id, so callers can
 * pass whatever they already have without a lookup.
 */
export function Avatar({
  avatar,
  avatarId,
  size = 'md',
  className = '',
  dimmed = false,
}: {
  avatar?: AvatarConfig;
  avatarId?: string;
  size?: keyof typeof SIZES;
  className?: string;
  dimmed?: boolean;
}) {
  const resolved = avatar ?? getAvatar(avatarId ?? '');
  const Icon = ICONS[resolved.icon];
  const s = SIZES[size];

  return (
    <span
      className={`grid shrink-0 place-items-center ring-2 ring-white/25 ${s.box} ${className}`}
      style={{
        background: `linear-gradient(160deg, ${resolved.from}, ${resolved.to})`,
        boxShadow: dimmed ? 'none' : `0 6px 18px -6px ${resolved.to}`,
        filter: dimmed ? 'grayscale(1) brightness(0.55)' : undefined,
      }}
    >
      <Icon size={s.icon} strokeWidth={2.4} className="text-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.5)]" />
    </span>
  );
}
