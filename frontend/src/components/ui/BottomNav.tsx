import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Grid3x3, Home, Play, User, Wrench } from 'lucide-react';
import { playClick } from '@/services/audioService';
import { haptic } from '@/hooks/useDevice';
import { readSettings } from '@/stores/settingsStore';
import { usePlayerStore } from '@/stores/playerStore';

export type NavKey = 'menu' | 'levels' | 'garage' | 'profile';

interface NavEntry {
  key: NavKey;
  label: string;
  path: string;
  icon: ReactNode;
}

/**
 * The four destinations. The raised Start button in the middle is deliberately
 * NOT one of them: it is an action, not a place, so it never takes the active
 * state and never appears in the route-to-tab lookup.
 */
const ENTRIES: NavEntry[] = [
  { key: 'menu', label: 'Home', path: '/menu', icon: <Home size={20} strokeWidth={2.3} /> },
  { key: 'levels', label: 'Tracks', path: '/levels', icon: <Grid3x3 size={20} strokeWidth={2.3} /> },
  { key: 'garage', label: 'Garage', path: '/garage', icon: <Wrench size={20} strokeWidth={2.3} /> },
  { key: 'profile', label: 'Profile', path: '/profile', icon: <User size={20} strokeWidth={2.3} /> },
];

/**
 * The app-wide bottom navigation bar.
 *
 * Rendered as the last child of each page's flex column (never `position:
 * fixed`) so it cannot overlap a scrolling list on a short phone screen.
 */
export function BottomNav({ active }: { active?: NavKey }) {
  const navigate = useNavigate();
  const location = useLocation();
  const getNextLevelId = usePlayerStore((s) => s.getNextLevelId);

  // `active` is an override for pages that live under a different path than
  // the tab they belong to; otherwise the current route decides.
  const currentKey =
    active ?? ENTRIES.find((e) => location.pathname.startsWith(e.path))?.key ?? 'menu';

  const renderTab = (entry: NavEntry) => {
    const isActive = entry.key === currentKey;

    const go = () => {
      playClick();
      if (readSettings().hapticFeedback) haptic(10);
      if (location.pathname !== entry.path) navigate(entry.path);
    };

    return (
      <li key={entry.key} className="flex-1">
        <button
          type="button"
          aria-label={entry.label}
          aria-current={isActive ? 'page' : undefined}
          onClick={go}
          className={`flex w-full flex-col items-center gap-1 rounded-2xl px-1 py-1.5 transition-colors duration-150 active:translate-y-[2px] ${
            isActive ? 'bg-white/10 text-amber-300' : 'text-white/55 hover:text-white/85'
          }`}
        >
          {entry.icon}
          <span
            className={`font-display text-[0.56rem] uppercase tracking-wider sm:text-[0.62rem] ${
              isActive ? 'text-amber-200' : 'text-white/60'
            }`}
          >
            {entry.label}
          </span>
        </button>
      </li>
    );
  };

  /** Straight into the next unfinished track, from wherever the player is. */
  const startRace = () => {
    playClick();
    if (readSettings().hapticFeedback) haptic(16);
    navigate(`/play/${getNextLevelId()}`);
  };

  return (
    <nav
      aria-label="Main navigation"
      // The raised Start button needs headroom inside the bar itself; a
      // negative margin alone would let it overlap the page content above.
      // The short-screen variants are for a phone held in landscape, where a
      // 78px bar would eat a fifth of the viewport.
      className="relative z-20 shrink-0 border-t border-white/10 bg-night-900/85 px-2 pb-1.5 pt-7 backdrop-blur-xl sm:px-4 [@media(max-height:430px)]:pt-5"
      style={{ boxShadow: '0 -14px 34px -18px rgba(0,0,0,0.95)' }}
    >
      <ul className="mx-auto flex max-w-2xl items-end justify-between gap-1">
        {ENTRIES.slice(0, 2).map(renderTab)}

        <li className="flex-1">
          <button
            type="button"
            aria-label="Start race"
            onClick={startRace}
            className="group flex w-full flex-col items-center gap-1 active:translate-y-[2px]"
          >
            <span
              className="-mt-10 grid h-16 w-16 place-items-center rounded-full bg-gradient-to-b from-amber-200 to-amber-500 text-night-900 ring-2 ring-amber-100/60 transition-transform duration-200 group-hover:scale-105 [@media(max-height:430px)]:-mt-8 [@media(max-height:430px)]:h-14 [@media(max-height:430px)]:w-14"
              style={{
                boxShadow:
                  '0 7px 0 0 rgba(120,64,4,0.65), 0 0 34px rgba(255,180,60,0.55), 0 14px 26px -8px rgba(0,0,0,0.8)',
              }}
            >
              <Play size={26} strokeWidth={2.6} fill="currentColor" className="translate-x-[2px]" />
            </span>
            <span className="font-display text-[0.6rem] uppercase tracking-wider text-amber-200 sm:text-[0.68rem]">
              Start
            </span>
          </button>
        </li>

        {ENTRIES.slice(2).map(renderTab)}
      </ul>
    </nav>
  );
}
