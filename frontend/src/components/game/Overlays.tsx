import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Coins,
  Home,
  ListOrdered,
  Play,
  RotateCcw,
  Settings as SettingsIcon,
  Timer,
  Wrench,
} from 'lucide-react';
import type { LevelConfig } from '@/types';
import type { RunResult } from '@/stores/gameStore';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { StarRow } from '@/components/ui/Bits';
import { formatTime, formatTimeShort } from '@/utils/format';

/* ------------------------------------------------------------------ *
 * Countdown
 * ------------------------------------------------------------------ */

export function Countdown({ onDone }: { onDone: () => void }) {
  const [value, setValue] = useState(3);

  useEffect(() => {
    if (value <= 0) {
      const timer = window.setTimeout(onDone, 380);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => setValue((v) => v - 1), 750);
    return () => window.clearTimeout(timer);
  }, [value, onDone]);

  return (
    <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center">
      <div
        key={value}
        className="animate-pop-in font-display uppercase text-outline"
        style={{
          fontSize: value > 0 ? 'clamp(4rem, 22vw, 11rem)' : 'clamp(3rem, 16vw, 8rem)',
          color: value > 0 ? '#ffd23f' : '#8dff5a',
        }}
      >
        {value > 0 ? value : 'GO!'}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Pause
 * ------------------------------------------------------------------ */

interface PauseProps {
  open: boolean;
  level: LevelConfig;
  onResume: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onMenu: () => void;
}

export function PauseMenu({ open, level, onResume, onRestart, onSettings, onMenu }: PauseProps) {
  return (
    <Modal open={open} title="Paused" subtitle={level.name}>
      <div className="flex flex-col gap-3">
        <Button variant="success" size="lg" fullWidth icon={<Play size={18} />} onClick={onResume}>
          Resume
        </Button>
        <Button
          variant="secondary"
          size="lg"
          fullWidth
          icon={<RotateCcw size={18} />}
          onClick={onRestart}
        >
          Restart
        </Button>
        <Button
          variant="secondary"
          size="lg"
          fullWidth
          icon={<SettingsIcon size={18} />}
          onClick={onSettings}
        >
          Settings
        </Button>
        <Button variant="ghost" size="lg" fullWidth icon={<Home size={18} />} onClick={onMenu}>
          Main Menu
        </Button>
      </div>
      <p className="mt-4 text-center text-[11px] leading-relaxed text-white/40">
        W/↑ gas · S/↓ brake &amp; reverse · A/D steer · Space nitro · Shift handbrake · R respawn ·
        C camera · Esc pause
      </p>
    </Modal>
  );
}

/* ------------------------------------------------------------------ *
 * Level complete
 * ------------------------------------------------------------------ */

interface WinProps {
  open: boolean;
  level: LevelConfig;
  result: RunResult | null;
  hasNextLevel: boolean;
  onRetry: () => void;
  onNext: () => void;
  onGarage: () => void;
  onMenu: () => void;
  onLevels: () => void;
}

export function WinScreen({
  open,
  level,
  result,
  hasNextLevel,
  onRetry,
  onNext,
  onGarage,
  onMenu,
  onLevels,
}: WinProps) {
  if (!open || !result) return null;

  return (
    <Modal open heavy title="Level Complete!" subtitle={level.name} className="max-w-lg">
      <StarRow count={result.stars} size={44} animate className="mb-5 mt-1" />

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-white/10 bg-black/30 p-3 text-center">
          <div className="mb-1 flex items-center justify-center gap-1.5 text-[11px] uppercase tracking-widest text-white/50">
            <Timer size={12} /> Time
          </div>
          <div className="font-display text-2xl tabular-nums text-white">
            {formatTimeShort(result.timeMs)}
          </div>
          <div className="text-[11px] tabular-nums text-white/45">{formatTime(result.timeMs)}</div>
        </div>
        <div className="rounded-2xl border border-amber-300/25 bg-amber-400/10 p-3 text-center">
          <div className="mb-1 flex items-center justify-center gap-1.5 text-[11px] uppercase tracking-widest text-amber-200/70">
            <Coins size={12} /> Coins Earned
          </div>
          <div className="font-display text-2xl tabular-nums text-amber-200">
            +{result.coinsEarned}
          </div>
          <div className="text-[11px] text-amber-200/50">
            {result.coinsCollected} picked up on track
          </div>
        </div>
      </div>

      {result.isNewBest ? (
        <div className="mt-3 rounded-2xl border border-toxic-400/40 bg-toxic-500/15 px-3 py-2 text-center font-display text-sm uppercase tracking-wider text-toxic-400">
          New Best Time!
        </div>
      ) : null}

      {result.unlockedLevelId ? (
        <div className="mt-3 rounded-2xl border border-sky2-400/40 bg-sky2-500/15 px-3 py-2 text-center font-display text-sm uppercase tracking-wider text-sky2-400">
          Level {result.unlockedLevelId} Unlocked!
        </div>
      ) : null}

      <div className="mt-5 flex flex-col gap-2.5">
        {hasNextLevel ? (
          <Button
            variant="success"
            size="lg"
            fullWidth
            icon={<ArrowRight size={18} />}
            onClick={onNext}
          >
            Next Level
          </Button>
        ) : (
          <Button
            variant="gold"
            size="lg"
            fullWidth
            icon={<ListOrdered size={18} />}
            onClick={onLevels}
          >
            All Levels Cleared
          </Button>
        )}
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="secondary" icon={<RotateCcw size={16} />} onClick={onRetry}>
            Retry
          </Button>
          <Button variant="secondary" icon={<Wrench size={16} />} onClick={onGarage}>
            Garage
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="ghost" size="sm" icon={<ListOrdered size={14} />} onClick={onLevels}>
            Levels
          </Button>
          <Button variant="ghost" size="sm" icon={<Home size={14} />} onClick={onMenu}>
            Main Menu
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ *
 * Crash
 * ------------------------------------------------------------------ */

interface CrashProps {
  open: boolean;
  reason: 'fall' | 'flip' | null;
  hasCheckpoint: boolean;
  autoRespawnMs: number;
  onRespawn: () => void;
  onRetry: () => void;
  onMenu: () => void;
}

export function CrashScreen({
  open,
  reason,
  hasCheckpoint,
  autoRespawnMs,
  onRespawn,
  onRetry,
  onMenu,
}: CrashProps) {
  const [remaining, setRemaining] = useState(autoRespawnMs);

  useEffect(() => {
    if (!open) {
      setRemaining(autoRespawnMs);
      return undefined;
    }
    setRemaining(autoRespawnMs);
    const start = performance.now();
    let frame = 0;
    const tick = () => {
      const left = autoRespawnMs - (performance.now() - start);
      if (left <= 0) {
        onRespawn();
        return;
      }
      setRemaining(left);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [open, autoRespawnMs, onRespawn]);

  if (!open) return null;

  const pct = Math.max(0, Math.min(100, (remaining / autoRespawnMs) * 100));

  return (
    <Modal open heavy title="You Crashed!">
      <p className="mb-4 text-center text-sm text-white/65">
        {reason === 'flip'
          ? 'The truck ended up on its roof.'
          : 'You went over the edge and into the drink.'}
      </p>

      <div className="mb-5">
        <div className="mb-1.5 flex items-center justify-between text-[11px] uppercase tracking-widest text-white/45">
          <span>
            Auto-respawn {hasCheckpoint ? 'at last checkpoint' : 'at the start'}
          </span>
          <span className="tabular-nums">{(remaining / 1000).toFixed(1)}s</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-black/45 ring-1 ring-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-flame-400 to-flame-600"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <Button variant="primary" size="lg" fullWidth icon={<Play size={18} />} onClick={onRespawn}>
          Respawn Now
        </Button>
        <Button
          variant="secondary"
          size="lg"
          fullWidth
          icon={<RotateCcw size={18} />}
          onClick={onRetry}
        >
          Restart Level
        </Button>
        <Button variant="ghost" size="lg" fullWidth icon={<Home size={18} />} onClick={onMenu}>
          Main Menu
        </Button>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ *
 * Loading veil shown while the scene warms up
 * ------------------------------------------------------------------ */

export function SceneLoading({ open, levelName }: { open: boolean; levelName: string }) {
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-arcade-radial">
      <div className="relative mb-6 h-16 w-16">
        <div className="absolute inset-0 animate-spin-slow rounded-full border-4 border-white/10 border-t-flame-400" />
      </div>
      <div className="font-display text-lg uppercase tracking-[0.3em] text-white/85">Loading</div>
      <div className="mt-1 text-sm text-white/45">{levelName}</div>
    </div>
  );
}
