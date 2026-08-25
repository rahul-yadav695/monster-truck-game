import type { ReactNode } from 'react';
import { Coins, Star } from 'lucide-react';
import { formatCoins } from '@/utils/format';

/* ----------------------------- coin pill --------------------------- */

export function CoinBadge({
  amount,
  size = 'md',
  className = '',
}: {
  amount: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizes = {
    sm: 'px-2.5 py-1 text-xs gap-1.5',
    md: 'px-3.5 py-1.5 text-sm gap-2',
    lg: 'px-5 py-2.5 text-lg gap-2.5',
  } as const;
  const icon = { sm: 13, md: 16, lg: 22 } as const;

  return (
    <div
      className={`inline-flex items-center rounded-full border border-amber-300/40 bg-gradient-to-b from-amber-400/25 to-amber-600/15 font-display text-amber-200 backdrop-blur-md ${sizes[size]} ${className}`}
    >
      <Coins size={icon[size]} className="text-amber-300" aria-hidden />
      <span className="tabular-nums">{formatCoins(amount)}</span>
    </div>
  );
}

/* ------------------------------- stars ----------------------------- */

export function StarRow({
  count,
  total = 3,
  size = 22,
  className = '',
  animate = false,
}: {
  count: number;
  total?: number;
  size?: number;
  className?: string;
  animate?: boolean;
}) {
  return (
    <div className={`flex items-center justify-center gap-1.5 ${className}`}>
      {Array.from({ length: total }, (_, i) => {
        const filled = i < count;
        return (
          <Star
            key={i}
            size={size}
            strokeWidth={2.2}
            className={
              filled
                ? `fill-amber-300 text-amber-300 drop-shadow-[0_0_10px_rgba(255,200,60,0.75)] ${
                    animate ? 'animate-pop-in' : ''
                  }`
                : 'fill-white/5 text-white/25'
            }
            style={animate && filled ? { animationDelay: `${i * 160}ms` } : undefined}
          />
        );
      })}
    </div>
  );
}

/* ------------------------------ stat bar --------------------------- */

export function StatBar({
  label,
  value,
  max = 20,
  color = '#ff8a1e',
  right,
}: {
  label: string;
  value: number;
  max?: number;
  color?: string;
  right?: ReactNode;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="w-full">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-white/65">{label}</span>
        {right ?? (
          <span className="font-display text-xs tabular-nums text-white/85">{value.toFixed(1)}</span>
        )}
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/45 ring-1 ring-inset ring-white/10">
        <div
          className="h-full rounded-full transition-[width] duration-500 ease-out"
          style={{
            width: `${pct}%`,
            background: `linear-gradient(90deg, ${color}bb, ${color})`,
            boxShadow: `0 0 12px ${color}88`,
          }}
        />
      </div>
    </div>
  );
}

/* ---------------------------- page header -------------------------- */

export function PageHeader({
  title,
  subtitle,
  left,
  right,
}: {
  title: string;
  subtitle?: string;
  left?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <header className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-6">
      <div className="flex min-w-0 items-center gap-3">
        {left}
        <div className="min-w-0">
          <h1 className="truncate font-display text-xl uppercase tracking-wider text-outline sm:text-2xl">
            {title}
          </h1>
          {subtitle ? (
            <p className="truncate text-xs text-white/55 sm:text-sm">{subtitle}</p>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">{right}</div>
    </header>
  );
}
