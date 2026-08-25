import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronsRight, Grid3x3, Settings as SettingsIcon, Star, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { CoinBadge } from '@/components/ui/Bits';
import { BottomNav } from '@/components/ui/BottomNav';
import { SettingsPanel } from '@/components/ui/SettingsPanel';
import { ScenicBackground } from '@/components/ui/ScenicBackground';
import { Avatar } from '@/components/ui/Avatar';
import { LOGO_IMAGE, TRUCK_HERO_IMAGE } from '@/assets/images';
import { usePlayerStore } from '@/stores/playerStore';
import { playClick } from '@/services/audioService';
import { getTruck } from '@/data/trucks';
import { getLevelSummary, TOTAL_LEVELS } from '@/data/levels';
import { MAX_STARS, rankFor } from '@/data/ranks';

/**
 * Home screen.
 *
 * Deliberately plain: badge and title, the truck, then the buttons. On a phone
 * that is one centred column; from `sm` up the column moves left and the truck
 * takes the space beside it instead of being stretched across the whole page.
 */
export function MainMenu() {
  const navigate = useNavigate();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const profile = usePlayerStore((s) => s.profile);
  const coins = usePlayerStore((s) => s.coins);
  const selectedTruckId = usePlayerStore((s) => s.selectedTruck);
  const totalStars = usePlayerStore((s) => s.totalStars);
  const levels = usePlayerStore((s) => s.levels);
  const getNextLevelId = usePlayerStore((s) => s.getNextLevelId);

  const truck = getTruck(selectedTruckId);
  const completedCount = Object.values(levels).filter((r) => r.completed).length;
  const rank = rankFor(totalStars);

  // "Start" continues from the furthest unlocked track that is still open.
  const nextLevelId = getNextLevelId();
  const nextLevel = getLevelSummary(nextLevelId);

  return (
    <div className="relative h-full w-full overflow-hidden bg-night-900">
      {/* Photographic backdrop, cover-fit so it never stretches. Dimmed a good
          deal harder than a gameplay screen — this page is mostly UI. */}
      <ScenicBackground dim={0.72} focus="bottom" />

      {/* One soft warm pool behind the middle of the page, nothing more. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(75% 60% at 50% 42%, rgba(255,150,40,0.16), transparent 70%)',
        }}
      />

      <div className="safe-area relative z-10 flex h-full w-full flex-col">
        {/* ------------------------------ top bar ---------------------------- */}
        <header className="flex shrink-0 items-start justify-between gap-2 px-3 pt-3 sm:px-5 sm:pt-4">
          {/* On a phone the bar carries the badge and nothing else — the driver
              chip, coins and stars all live on the profile screen, which is one
              tap away in the bottom bar. From `sm` up there is room, so the chip
              and the counters come back and the badge steps aside for the
              wordmark in the body. */}
          <div className="flex min-w-0 items-center gap-2">
            <img
              src={LOGO_IMAGE}
              alt="Turbo Trucks"
              decoding="async"
              draggable={false}
              className="h-[clamp(3rem,15vw,4.25rem)] w-auto shrink-0 select-none object-contain sm:hidden [@media(max-height:430px)]:h-11"
              // The file is a clean cut-out now, so the badge needs nothing but
              // a shadow to lift it off the backdrop.
              style={{ filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.55))' }}
            />

            <button
              type="button"
              onClick={() => {
                playClick();
                navigate('/profile');
              }}
              className="hidden min-w-0 items-center gap-2.5 rounded-2xl border border-white/12 bg-black/45 p-1.5 pr-3 text-left backdrop-blur-md active:translate-y-[2px] sm:flex"
            >
              <Avatar avatarId={profile.avatarId} size="sm" className="sm:h-12 sm:w-12" />
              <div className="min-w-0">
                <p className="truncate font-display text-[0.7rem] uppercase leading-tight tracking-wider text-white sm:text-[0.85rem]">
                  {profile.name}
                </p>
                <p className="truncate text-[0.6rem] leading-tight text-white/45">
                  {rank.title} · {completedCount}/{TOTAL_LEVELS} tracks
                </p>
                <div className="mt-1 flex items-center gap-1.5">
                  <div className="h-1.5 w-20 overflow-hidden rounded-full bg-black/60 ring-1 ring-inset ring-white/10 sm:w-32">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-300 to-flame-500 transition-[width] duration-500"
                      style={{ width: `${rank.percent}%` }}
                    />
                  </div>
                  <span className="text-[0.55rem] tabular-nums text-white/45">
                    {rank.isMax ? 'MAX' : `${totalStars}/${rank.nextAt}`}
                  </span>
                </div>
              </div>
            </button>
          </div>

          {/* Counters are wide-screen only; on a phone they would crowd the
              badge, and the profile screen shows both of them properly. */}
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            <CoinBadge
              amount={coins}
              size="sm"
              className="hidden sm:inline-flex sm:px-3.5 sm:py-1.5 sm:text-sm"
            />
            <div className="hidden items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-2.5 py-1 font-display text-xs text-white/85 backdrop-blur-md sm:inline-flex sm:px-3.5 sm:py-1.5 sm:text-sm">
              <Star size={13} className="fill-amber-300 text-amber-300" />
              <span className="tabular-nums">
                {totalStars}
                <span className="text-white/40">/{MAX_STARS}</span>
              </span>
            </div>
            <button
              type="button"
              aria-label="Settings"
              onClick={() => {
                playClick();
                setSettingsOpen(true);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-black/45 text-white/80 backdrop-blur-md active:translate-y-[2px] sm:h-10 sm:w-10"
            >
              <SettingsIcon size={17} />
            </button>
          </div>
        </header>

        {/* -------------------------------- body ----------------------------- *
         * Three blocks — brand, truck, buttons. On a phone they stack in that
         * order; from `sm` the brand and buttons share the left column and the
         * truck sits beside them, spanning both rows.
         */}
        <main
          className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] content-center items-center gap-2 overflow-hidden px-4 py-2 text-center sm:grid-cols-[minmax(0,21rem)_minmax(0,1fr)] sm:grid-rows-[auto_auto] sm:gap-x-8 sm:px-10 sm:text-left"
        >
          {/* ------------------------------ brand ---------------------------- *
           * Wordmark only. The badge lives in the header on a phone and is not
           * shown at all from `sm` up, so it never appears twice.
           */}
          {/* mt on a phone only: the badge now sits in the bar right above,
              and the wordmark needs air between the two. */}
          <div className="order-1 mt-5 flex flex-col items-center justify-self-center sm:col-start-1 sm:row-start-1 sm:mt-0 sm:items-start sm:justify-self-start">
            <h1 className="text-outline font-display text-[clamp(1.35rem,6.5vw,2.1rem)] uppercase leading-none sm:text-[clamp(1.3rem,3.2vw,2.3rem)]">
              <span className="bg-gradient-to-b from-amber-100 via-amber-300 to-flame-500 bg-clip-text text-transparent">
                Turbo Trucks
              </span>
            </h1>
            <p className="mt-1.5 font-display text-[0.55rem] uppercase tracking-[0.32em] text-sky2-400/90 sm:text-[0.65rem]">
              Monster Stunt Racing
            </p>
          </div>

          {/* ------------------------------ truck ---------------------------- *
           * Same render as before, untouched — just given its own space so it
           * is never hidden behind the buttons.
           */}
          <div className="order-2 flex min-h-0 items-center justify-center sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:h-full">
            <img
              src={TRUCK_HERO_IMAGE}
              alt=""
              decoding="async"
              draggable={false}
              className="animate-float-y pointer-events-none max-h-full w-full max-w-[26rem] select-none object-contain drop-shadow-[0_22px_34px_rgba(0,0,0,0.6)] sm:max-w-[34rem]"
            />
          </div>

          {/* ----------------------------- buttons --------------------------- */}
          <div className="order-3 flex w-full max-w-[20rem] flex-col gap-2.5 justify-self-center sm:col-start-1 sm:row-start-2 sm:max-w-[21rem] sm:justify-self-start">
            <Button
              variant="gold"
              size="lg"
              fullWidth
              onClick={() => navigate(`/play/${nextLevelId}`)}
              className="text-[clamp(1.05rem,4.6vw,1.35rem)]"
            >
              <span className="inline-flex items-center gap-2">
                Start
                <ChevronsRight size={22} strokeWidth={3} className="text-night-900/70" />
              </span>
            </Button>

            <div className="grid grid-cols-2 gap-2.5">
              <Button
                variant="ghost"
                size="md"
                fullWidth
                icon={<Grid3x3 size={16} />}
                onClick={() => navigate('/levels')}
                className="!bg-black/40 backdrop-blur-md"
              >
                Tracks
              </Button>
              <Button
                variant="ghost"
                size="md"
                fullWidth
                icon={<Wrench size={16} />}
                onClick={() => navigate('/garage')}
                className="!bg-black/40 backdrop-blur-md"
              >
                Garage
              </Button>
            </div>

            <p className="text-[0.68rem] leading-snug text-white/45 [@media(max-height:430px)]:hidden">
              {nextLevel ? (
                <>
                  Up next: <span className="text-white/75">#{nextLevel.id} {nextLevel.name}</span> ·
                  driving the <span className="text-white/75">{truck.name}</span>
                </>
              ) : (
                <>
                  Every track cleared. Driving the{' '}
                  <span className="text-white/75">{truck.name}</span>.
                </>
              )}
            </p>
          </div>
        </main>

        <BottomNav active="menu" />
      </div>

      <SettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
