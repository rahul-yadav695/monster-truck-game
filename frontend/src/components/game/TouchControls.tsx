import { useCallback, useEffect, useRef } from 'react';
import { Zap } from 'lucide-react';
import {
  PEDAL_BRAKE_ASPECT,
  PEDAL_BRAKE_IMAGE,
  PEDAL_GAS_ASPECT,
  PEDAL_GAS_IMAGE,
} from '@/assets/images';
import { releaseTouchInput, touchInput } from '@/game/controls/input';
import { haptic } from '@/hooks/useDevice';
import { readSettings } from '@/stores/settingsStore';
import { runtime } from '@/game/runtime';

/* ------------------------------------------------------------------ *
 * Sizing
 *
 * Every control is capped against viewport WIDTH, viewport HEIGHT and a pixel
 * maximum at once. Width matters because the whole row — wheel, utilities and
 * both pedals — has to fit across a phone held upright; height matters because
 * landscape is the orientation the game actually asks for, and there the
 * screen is short. Dropping either cap breaks one of the two.
 *
 * Widths add up to ~81vw plus gaps and padding, so the row still fits a 320px
 * screen with room to spare.
 * ------------------------------------------------------------------ */

const WHEEL_SIZE = 'min(30vw, 38vh, 160px)';
const UTILITY_SIZE = 'min(14vw, 17vh, 62px)';
/** Wide red plate: short, so it never crowds the throttle. */
const BRAKE_HEIGHT = 'min(20vw, 19vh, 108px)';
/** Tall green plate: the pedal the thumb rests on, so it gets the height. */
const GAS_HEIGHT = 'min(33vw, 33vh, 185px)';

/* ------------------------------------------------------------------ *
 * Virtual steering wheel (bottom-left)
 * ------------------------------------------------------------------ */

const WHEEL_MAX_ANGLE = 135; // degrees of rotation at full lock

function SteeringWheel() {
  const wheelRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number | null>(null);
  const centre = useRef({ x: 0, y: 0 });
  const startAngle = useRef(0);
  const startSteer = useRef(0);
  const currentSteer = useRef(0);
  const raf = useRef(0);

  const render = useCallback(() => {
    if (wheelRef.current) {
      wheelRef.current.style.transform = `rotate(${currentSteer.current * WHEEL_MAX_ANGLE}deg)`;
    }
  }, []);

  const setSteer = useCallback(
    (value: number) => {
      currentSteer.current = Math.max(-1, Math.min(1, value));
      touchInput.steer = currentSteer.current;
      render();
    },
    [render],
  );

  const angleFor = (x: number, y: number) =>
    Math.atan2(y - centre.current.y, x - centre.current.x);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== null) return;
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    centre.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    pointerId.current = event.pointerId;
    el.setPointerCapture(event.pointerId);
    startAngle.current = angleFor(event.clientX, event.clientY);
    startSteer.current = currentSteer.current;
    if (readSettings().hapticFeedback) haptic(8);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== event.pointerId) return;
    let delta = angleFor(event.clientX, event.clientY) - startAngle.current;
    // Keep the delta in (-pi, pi] so crossing the top of the wheel is smooth.
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    const degrees = (delta * 180) / Math.PI;
    setSteer(startSteer.current + degrees / WHEEL_MAX_ANGLE);
  };

  const release = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== event.pointerId) return;
    pointerId.current = null;
    try {
      containerRef.current?.releasePointerCapture(event.pointerId);
    } catch {
      /* already released */
    }
    // Spring back to centre.
    const animate = () => {
      const next = currentSteer.current * 0.8;
      setSteer(Math.abs(next) < 0.02 ? 0 : next);
      if (currentSteer.current !== 0) raf.current = requestAnimationFrame(animate);
    };
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(animate);
  };

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return (
    <div
      ref={containerRef}
      className="pointer-events-auto relative touch-none select-none"
      style={{ width: WHEEL_SIZE, height: WHEEL_SIZE }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={() => {
        pointerId.current = null;
      }}
    >
      {/* halo */}
      <div className="absolute inset-0 rounded-full bg-black/35 backdrop-blur-md ring-1 ring-white/15" />
      <div
        ref={wheelRef}
        className="absolute inset-[6%] will-change-transform"
        style={{ transition: 'none' }}
      >
        {/* rim */}
        <div className="absolute inset-0 rounded-full border-[10px] border-white/85 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.8)]" />
        <div className="absolute inset-[8%] rounded-full border-2 border-white/25" />
        {/* spokes */}
        <div className="absolute left-1/2 top-1/2 h-[14%] w-[74%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/85" />
        <div className="absolute left-1/2 top-1/2 h-[42%] w-[13%] -translate-x-1/2 translate-y-[6%] rounded-full bg-white/85" />
        {/* hub */}
        <div className="absolute left-1/2 top-1/2 h-[26%] w-[26%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-b from-flame-400 to-flame-600 ring-2 ring-white/70" />
        {/* top marker */}
        <div className="absolute left-1/2 top-[3%] h-[12%] w-[8%] -translate-x-1/2 rounded-full bg-flame-400" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Pedals (bottom-right)
 *
 * Real artwork rather than coloured rectangles: the red plate is the brake,
 * the tall green one is the throttle, exactly as they sit in a cab. Sizes come
 * from the table at the top of this file.
 * ------------------------------------------------------------------ */

interface PedalProps {
  label: string;
  /** Screen-reader / long-press description. */
  hint: string;
  image: string;
  /** width / height of the trimmed artwork. */
  aspect: number;
  /** CSS length for the pedal's height. */
  height: string;
  /** Colour of the press glow, matched to the pedal's own lights. */
  glow: string;
  onChange: (pressed: boolean) => void;
}

function Pedal({ label, hint, image, aspect, height, glow, onChange }: PedalProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const active = useRef(false);

  const set = (pressed: boolean) => {
    if (active.current === pressed) return;
    active.current = pressed;
    onChange(pressed);
    if (ref.current) {
      // Pressed = pushed down and lit, the way the real thing behaves.
      ref.current.style.transform = pressed ? 'translateY(5px) scale(0.96)' : '';
      ref.current.style.filter = pressed
        ? `brightness(1.3) drop-shadow(0 0 16px ${glow})`
        : `drop-shadow(0 10px 14px rgba(0,0,0,0.65))`;
    }
    if (pressed && readSettings().hapticFeedback) haptic(10);
  };

  return (
    <button
      ref={ref}
      type="button"
      aria-label={`${label} — ${hint}`}
      className="pointer-events-auto relative touch-none select-none transition-[filter,transform] duration-75"
      style={{
        height,
        width: `calc(${height} * ${aspect})`,
        filter: 'drop-shadow(0 10px 14px rgba(0,0,0,0.65))',
      }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        set(true);
      }}
      onPointerUp={() => set(false)}
      onPointerCancel={() => set(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <img
        src={image}
        alt=""
        aria-hidden
        draggable={false}
        decoding="async"
        className="pointer-events-none h-full w-full select-none object-contain"
      />
      <span className="pointer-events-none absolute inset-x-0 -bottom-4 text-center font-display text-[0.55rem] uppercase tracking-wider text-white/70 drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)]">
        {label}
      </span>
    </button>
  );
}

/* --------------------------- nitro button -------------------------- */

function NitroButton() {
  const fillRef = useRef<HTMLDivElement>(null);
  const raf = useRef(0);

  useEffect(() => {
    const tick = () => {
      if (fillRef.current) {
        fillRef.current.style.height = `${Math.round(runtime.nitro * 100)}%`;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, []);

  return (
    <button
      type="button"
      aria-label="Nitro"
      className="pointer-events-auto relative flex touch-none select-none items-center justify-center overflow-hidden rounded-full bg-night-800/80 font-display text-white shadow-arcade-sm ring-1 ring-sky2-400/50"
      style={{ width: UTILITY_SIZE, height: UTILITY_SIZE }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        touchInput.boost = true;
        if (readSettings().hapticFeedback) haptic(14);
      }}
      onPointerUp={() => {
        touchInput.boost = false;
      }}
      onPointerCancel={() => {
        touchInput.boost = false;
      }}
    >
      <div
        ref={fillRef}
        className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-sky2-600 to-sky2-400 opacity-70 transition-none"
        style={{ height: '100%' }}
      />
      <Zap size={24} className="relative z-10 drop-shadow" />
    </button>
  );
}

/* ------------------------------------------------------------------ */

interface Props {
  /** Hide the controls while a modal is up. */
  visible: boolean;
}

export function TouchControls({ visible }: Props) {
  useEffect(() => {
    if (!visible) releaseTouchInput();
  }, [visible]);

  useEffect(() => () => releaseTouchInput(), []);

  if (!visible) return null;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 select-none safe-area">
      <div className="flex items-end justify-between gap-2 px-3 pb-4 sm:gap-3 sm:px-7 sm:pb-6">
        {/* left: steering */}
        <SteeringWheel />

        {/* right: pedals. Respawn used to live here; it moved up beside the
            camera button, which left the nitro on its own. */}
        <div className="flex items-end gap-2 sm:gap-3.5">
          <NitroButton />

          {/* The pedal box: brake on the left, throttle on the right, both
              standing on the same floor line. */}
          {/* pb leaves room for the labels that hang below each pedal */}
          <div className="flex items-end gap-2 pb-3 sm:gap-3">
            <Pedal
              label="Brake"
              hint="brake and reverse"
              image={PEDAL_BRAKE_IMAGE}
              aspect={PEDAL_BRAKE_ASPECT}
              height={BRAKE_HEIGHT}
              glow="rgba(255,60,60,0.85)"
              onChange={(p) => {
                touchInput.brake = p ? 1 : 0;
              }}
            />
            <Pedal
              label="Gas"
              hint="throttle"
              image={PEDAL_GAS_IMAGE}
              aspect={PEDAL_GAS_ASPECT}
              height={GAS_HEIGHT}
              glow="rgba(80,255,90,0.85)"
              onChange={(p) => {
                touchInput.throttle = p ? 1 : 0;
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
