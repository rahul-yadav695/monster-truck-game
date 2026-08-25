import { useEffect, useRef, useState } from 'react';
import { Camera, Coins, Flag, Gauge, Pause, RotateCcw, Zap } from 'lucide-react';
import type { LevelConfig } from '@/types';
import { runtime, onGameEvent } from '@/game/runtime';
import { useGameStore } from '@/stores/gameStore';
import { formatTime } from '@/utils/format';

interface Props {
  level: LevelConfig;
  onPause: () => void;
  onCamera: () => void;
  /** Back to the last checkpoint. Sits with the camera and pause buttons. */
  onRespawn: () => void;
  showFps: boolean;
}

/**
 * The in-game HUD.
 *
 * Every fast-moving number (timer, speed, coins, nitro) is written straight to
 * the DOM from one rAF loop reading `runtime`. React only re-renders when
 * something discrete changes, like the checkpoint count.
 */
export function HUD({ level, onPause, onCamera, onRespawn, showFps }: Props) {
  const timerRef = useRef<HTMLSpanElement>(null);
  const coinsRef = useRef<HTMLSpanElement>(null);
  const speedRef = useRef<HTMLSpanElement>(null);
  // The phone layout has no room for the arc gauge, so the speed reads out in
  // a chip under the timer instead. Only one of the two is ever mounted.
  const speedChipRef = useRef<HTMLSpanElement>(null);
  const nitroRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const needleRef = useRef<SVGGElement>(null);
  const arcRef = useRef<SVGPathElement>(null);
  const fpsRef = useRef<HTMLSpanElement>(null);

  const checkpointsReached = useGameStore((s) => s.checkpointsReached);
  const checkpointTotal = useGameStore((s) => s.checkpointTotal);
  const toast = useGameStore((s) => s.toast);

  const [coinPop, setCoinPop] = useState(0);

  /* -------------------------- rAF HUD updater ------------------------ */
  useEffect(() => {
    let frame = 0;
    let lastFpsUpdate = performance.now();
    let frames = 0;

    const tick = () => {
      if (timerRef.current) timerRef.current.textContent = formatTime(runtime.elapsedMs);
      if (coinsRef.current) coinsRef.current.textContent = String(runtime.coins);
      const speed = String(Math.round(runtime.speedKph));
      if (speedRef.current) speedRef.current.textContent = speed;
      if (speedChipRef.current) speedChipRef.current.textContent = speed;
      if (nitroRef.current) {
        nitroRef.current.style.width = `${Math.round(runtime.nitro * 100)}%`;
      }
      if (progressRef.current) {
        progressRef.current.style.width = `${Math.round(runtime.progress * 100)}%`;
      }
      const ratio = Math.min(1, runtime.speedKph / 160);
      if (needleRef.current) {
        // The arc spans 180 degrees, so the needle sweeps -90..+90.
        needleRef.current.style.transform = `rotate(${-90 + ratio * 180}deg)`;
      }
      if (arcRef.current) {
        arcRef.current.style.strokeDashoffset = String(148 - ratio * 148);
      }

      frames += 1;
      const now = performance.now();
      if (showFps && now - lastFpsUpdate > 500) {
        if (fpsRef.current) {
          fpsRef.current.textContent = String(Math.round((frames * 1000) / (now - lastFpsUpdate)));
        }
        frames = 0;
        lastFpsUpdate = now;
      }

      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [showFps]);

  /* coin pickup pop */
  useEffect(() => onGameEvent('coin', () => setCoinPop((n) => n + 1)), []);
  useEffect(() => {
    if (coinPop === 0) return undefined;
    const timer = window.setTimeout(() => setCoinPop(0), 650);
    return () => window.clearTimeout(timer);
  }, [coinPop]);

  /* toasts fade themselves out */
  const [visibleToast, setVisibleToast] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => {
    if (!toast) {
      setVisibleToast(null);
      return undefined;
    }
    setVisibleToast(toast);
    const timer = window.setTimeout(() => setVisibleToast(null), 1500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none safe-area">
      {/* ------------------------------ top row ----------------------- *
       * Three columns that must survive a 320px-wide phone: the left one is
       * the only one allowed to shrink (it truncates), the timer and the
       * buttons keep their size. Anything phone-hostile — the track name, the
       * checkpoint pips — is swapped for a compact stand-in below `sm`.
       */}
      <div className="flex items-start justify-between gap-1.5 px-2 pt-2 sm:gap-2 sm:px-5 sm:pt-4">
        {/* left: level + checkpoints */}
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
          <div className="hud-chip hidden sm:flex">
            <Flag size={14} className="text-toxic-400" />
            <span className="max-w-[30vw] truncate text-white/95">{level.name}</span>
          </div>

          {/* phone: one chip with the count instead of a row of pips */}
          <div className="hud-chip !px-2 !py-1 !text-xs sm:hidden">
            <Flag size={12} className="text-toxic-400" />
            <span className="tabular-nums text-white/95">
              {checkpointTotal > 0 ? `${checkpointsReached}/${checkpointTotal}` : '--'}
            </span>
          </div>

          <div className="hidden items-center gap-1.5 rounded-2xl border border-white/15 bg-black/40 px-2.5 py-1.5 backdrop-blur-md sm:flex">
            {checkpointTotal > 0 ? (
              Array.from({ length: checkpointTotal }, (_, i) => (
                <span
                  key={i}
                  className={`h-2 w-5 rounded-full transition-colors duration-300 ${
                    i < checkpointsReached ? 'bg-toxic-400 shadow-[0_0_8px_#8dff5a]' : 'bg-white/20'
                  }`}
                />
              ))
            ) : (
              <span className="text-[10px] uppercase tracking-wider text-white/50">No checkpoints</span>
            )}
          </div>

          {/* progress to finish */}
          <div className="h-1.5 w-16 max-w-full overflow-hidden rounded-full bg-black/45 ring-1 ring-white/10 sm:w-40">
            <div
              ref={progressRef}
              className="h-full rounded-full bg-gradient-to-r from-sky2-400 to-toxic-400"
              style={{ width: '0%' }}
            />
          </div>
        </div>

        {/* centre: timer, and on a phone the speed readout under it */}
        <div className="flex shrink-0 flex-col items-center gap-1">
          <div className="hud-chip !px-2.5 !py-1 sm:!px-4 sm:!py-2">
            <span
              ref={timerRef}
              className="font-display text-[0.82rem] tabular-nums text-white sm:text-xl"
            >
              00:00.00
            </span>
          </div>

          <div className="hud-chip !gap-1 !px-2 !py-0.5 !text-[10px] sm:hidden">
            <span ref={speedChipRef} className="font-display tabular-nums text-white">
              0
            </span>
            <span className="uppercase tracking-wider text-white/60">km/h</span>
          </div>

          {showFps ? (
            <div className="hud-chip !px-2 !py-0.5 text-[10px]">
              <Gauge size={11} />
              <span ref={fpsRef} className="tabular-nums">
                60
              </span>
              <span className="opacity-60">fps</span>
            </div>
          ) : null}
        </div>

        {/* right: coins + buttons */}
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          {/* The counter element is stable so the rAF loop keeps its ref; the
              "+1" flourish is a separate node that remounts on each pickup. */}
          <div className="relative">
            <div className="hud-chip border-amber-300/40 !px-2 !py-1 !text-xs !text-amber-200 sm:!px-3 sm:!py-1.5 sm:!text-sm">
              <Coins size={13} className="text-amber-300" />
              <span ref={coinsRef} className="tabular-nums">
                0
              </span>
              <span className="text-[10px] opacity-60">/{level.coinCount}</span>
            </div>
            {coinPop > 0 ? (
              <span
                key={coinPop}
                className="pointer-events-none absolute -bottom-4 right-2 animate-pop-in font-display text-sm text-amber-300 text-outline"
              >
                +1
              </span>
            ) : null}
          </div>
          {/* Respawn sits with the camera and pause buttons: all three are
              occasional taps, so they belong together and out of the way of
              the thumbs that are steering. */}
          <div className="flex gap-1.5 sm:gap-2">
            <button
              type="button"
              aria-label="Respawn at checkpoint"
              onClick={onRespawn}
              className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-2xl border border-white/15 bg-black/45 text-white/90 backdrop-blur-md active:translate-y-[2px] sm:h-11 sm:w-11"
            >
              <RotateCcw size={17} />
            </button>
            <button
              type="button"
              aria-label="Change camera"
              onClick={onCamera}
              className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-2xl border border-white/15 bg-black/45 text-white/90 backdrop-blur-md active:translate-y-[2px] sm:h-11 sm:w-11"
            >
              <Camera size={17} />
            </button>
            <button
              type="button"
              aria-label="Pause"
              onClick={onPause}
              className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-2xl border border-white/15 bg-black/45 text-white/90 backdrop-blur-md active:translate-y-[2px] sm:h-11 sm:w-11"
            >
              <Pause size={17} />
            </button>
          </div>
        </div>
      </div>

      {/* --------------------------- speedometer ---------------------- *
       * Wide screens only. Below `sm` the wheel and the pedal box meet in the
       * middle of the screen, so the gauge had nowhere to stand and ended up
       * underneath them; the speed reads out next to the timer there instead.
       */}
      <div className="absolute bottom-0 left-1/2 hidden -translate-x-1/2 pb-[calc(env(safe-area-inset-bottom,0px)+10px)] sm:block">
        <div className="flex flex-col items-center gap-1">
          {/* nitro bar */}
          <div className="flex items-center gap-1.5">
            <Zap size={12} className="text-sky2-400" />
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-black/50 ring-1 ring-white/10 sm:w-32">
              <div
                ref={nitroRef}
                className="h-full rounded-full bg-gradient-to-r from-sky2-600 to-sky2-400"
                style={{ width: '100%' }}
              />
            </div>
          </div>

          {/* Arc gauge. SVG so it scales cleanly and never clips at the edge.
              The readout sits inside the arc rather than under it, which keeps
              the whole widget clear of the bottom of the screen. */}
          <div className="relative w-[128px] sm:w-[148px]">
            <svg viewBox="0 0 120 62" className="w-full drop-shadow-[0_4px_10px_rgba(0,0,0,0.55)]">
              <path
                d="M 13 56 A 47 47 0 0 1 107 56"
                fill="none"
                stroke="rgba(0,0,0,0.5)"
                strokeWidth="11"
                strokeLinecap="round"
              />
              <path
                d="M 13 56 A 47 47 0 0 1 107 56"
                fill="none"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <path
                ref={arcRef}
                d="M 13 56 A 47 47 0 0 1 107 56"
                fill="none"
                stroke="url(#speedGradient)"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray="148"
                strokeDashoffset="148"
              />
              <g ref={needleRef} style={{ transformOrigin: '60px 56px' }}>
                <circle cx="60" cy="16" r="3.4" fill="#ffffff" />
              </g>
              <defs>
                <linearGradient id="speedGradient" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#8dff5a" />
                  <stop offset="55%" stopColor="#ffb03a" />
                  <stop offset="100%" stopColor="#ff5a5a" />
                </linearGradient>
              </defs>
            </svg>
            <div className="pointer-events-none absolute inset-x-0 bottom-[6%] flex items-baseline justify-center gap-1">
              <span
                ref={speedRef}
                className="font-display text-xl tabular-nums leading-none text-white text-outline sm:text-2xl"
              >
                0
              </span>
              <span className="text-[9px] uppercase tracking-widest text-white/70">km/h</span>
            </div>
          </div>
        </div>
      </div>

      {/* ---------------------------- toast --------------------------- */}
      {visibleToast ? (
        <div
          key={visibleToast.id}
          className="pointer-events-none absolute left-1/2 top-[22%] -translate-x-1/2 animate-pop-in"
        >
          <div className="rounded-2xl border border-toxic-400/50 bg-black/60 px-6 py-3 font-display text-xl uppercase tracking-widest text-toxic-400 backdrop-blur-md text-outline">
            {visibleToast.text}
          </div>
        </div>
      ) : null}
    </div>
  );
}
