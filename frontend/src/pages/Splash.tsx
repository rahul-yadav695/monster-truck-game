import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { audioService } from '@/services/audioService';
import { useSettingsStore } from '@/stores/settingsStore';
import { ScenicBackground } from '@/components/ui/ScenicBackground';
import { LOGO_IMAGE } from '@/assets/images';

const STEPS = [
  'Warming up the engines',
  'Bolting on the big tyres',
  'Building the stunt track',
  'Filling the ocean',
  'Ready to roll',
];

/**
 * Loading screen. Doubles as the "tap to start" gate that unlocks Web Audio —
 * browsers refuse to play sound before a user gesture.
 */
export function Splash() {
  const navigate = useNavigate();
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const settings = useSettingsStore();
  const startedRef = useRef(false);

  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const duration = 1600;
    const tick = () => {
      const t = Math.min(1, (performance.now() - start) / duration);
      // Ease out so the bar feels like it is loading something real.
      setProgress(1 - Math.pow(1 - t, 2.2));
      if (t < 1) frame = requestAnimationFrame(tick);
      else setReady(true);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const enter = () => {
    if (startedRef.current) return;
    startedRef.current = true;
    audioService.unlock();
    audioService.applySettings({
      sound: settings.sound,
      music: settings.music,
      soundVolume: settings.soundVolume,
      musicVolume: settings.musicVolume,
    });
    if (settings.music) audioService.startMusic();
    audioService.playSfx('click');
    navigate('/menu', { replace: true });
  };

  const step = STEPS[Math.min(STEPS.length - 1, Math.floor(progress * STEPS.length))];

  return (
    <button
      type="button"
      onClick={ready ? enter : undefined}
      className="relative flex h-full w-full cursor-pointer flex-col items-center justify-center overflow-hidden px-6 text-center"
    >
      <ScenicBackground dim={0.62} />
      <div className="bg-stripes pointer-events-none absolute inset-0 opacity-20" />

      {/* logo */}
      <div className="relative z-10 flex flex-col items-center">
        <img
          src={LOGO_IMAGE}
          alt=""
          decoding="async"
          draggable={false}
          className="animate-float-y mb-3 w-[clamp(11rem,46vw,20rem)] select-none object-contain"
        />

        <h1
          className="font-display uppercase leading-none text-outline"
          style={{ fontSize: 'clamp(1.8rem, 7.5vw, 3.6rem)' }}
        >
          <span className="bg-gradient-to-b from-amber-200 via-flame-400 to-flame-600 bg-clip-text text-transparent">
            Turbo Trucks
          </span>
        </h1>
        <p className="mt-1 font-display text-[10px] uppercase tracking-[0.55em] text-sky2-400 sm:text-xs">
          Monster Stunt Racing
        </p>
      </div>

      {/* progress */}
      <div className="relative z-10 mt-10 w-full max-w-xs">
        <div className="h-3 w-full overflow-hidden rounded-full bg-black/50 ring-1 ring-white/15">
          <div
            className="h-full rounded-full bg-gradient-to-r from-flame-400 to-amber-300 transition-[width] duration-100"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
        <div className="mt-2.5 flex items-center justify-between text-[11px] uppercase tracking-widest text-white/50">
          <span>{ready ? 'Ready' : step}</span>
          <span className="tabular-nums">{Math.round(progress * 100)}%</span>
        </div>
      </div>

      {ready ? (
        <div className="relative z-10 mt-8 animate-pop-in">
          <span className="font-display text-sm uppercase tracking-[0.35em] text-white/85">
            Tap to start
          </span>
          <div className="mx-auto mt-2 h-0.5 w-24 animate-pulse rounded-full bg-flame-400" />
        </div>
      ) : null}

      <p className="absolute bottom-4 z-10 text-[10px] uppercase tracking-widest text-white/25">
        Best played in landscape
      </p>
    </button>
  );
}
