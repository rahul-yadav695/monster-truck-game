import { useEffect, useState } from 'react';

function detectTouch(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
    window.matchMedia?.('(pointer: coarse)').matches === true
  );
}

/** True on phones/tablets (or any coarse-pointer device). */
export function useIsTouchDevice(): boolean {
  const [isTouch, setIsTouch] = useState(detectTouch);
  useEffect(() => {
    const update = () => setIsTouch(detectTouch());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return isTouch;
}

export interface Viewport {
  width: number;
  height: number;
  isPortrait: boolean;
  isSmall: boolean;
}

export function useViewport(): Viewport {
  const [viewport, setViewport] = useState<Viewport>(() => ({
    width: typeof window === 'undefined' ? 1280 : window.innerWidth,
    height: typeof window === 'undefined' ? 720 : window.innerHeight,
    isPortrait: typeof window === 'undefined' ? false : window.innerHeight > window.innerWidth,
    isSmall: typeof window === 'undefined' ? false : window.innerWidth < 768,
  }));

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setViewport({
          width: window.innerWidth,
          height: window.innerHeight,
          isPortrait: window.innerHeight > window.innerWidth,
          isSmall: window.innerWidth < 768,
        });
      });
    };
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return viewport;
}

/** Short vibration for touch feedback. Silently ignored where unsupported. */
export function haptic(pattern: number | number[] = 12): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* not supported */
  }
}
