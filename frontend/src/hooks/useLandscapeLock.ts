import { useEffect } from 'react';

/**
 * Turns the phone sideways for the duration of a screen.
 *
 * Two browser rules shape all of this:
 *
 *  1. Android only honours an orientation lock while the page is fullscreen,
 *     so entering fullscreen is part of the job, not a bonus.
 *  2. `requestFullscreen()` needs live user activation. The tap that opened
 *     the page usually still counts, but if the route took too long to mount
 *     the activation is gone — hence the "try again on the next tap" retry.
 *
 * iOS Safari has no `screen.orientation.lock` at all. There it does nothing
 * and, importantly, wires up no listeners rather than retrying forever.
 */

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape' | 'portrait' | 'natural' | 'any') => Promise<void>;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

function getOrientation(): LockableOrientation | null {
  if (typeof window === 'undefined') return null;
  return (window.screen?.orientation as LockableOrientation | undefined) ?? null;
}

/** Can this browser lock orientation at all? */
export function canLockOrientation(): boolean {
  return typeof getOrientation()?.lock === 'function';
}

async function lockLandscape(): Promise<boolean> {
  const orientation = getOrientation();
  if (!orientation?.lock) return false;
  try {
    await orientation.lock('landscape');
    return true;
  } catch {
    // Not fullscreen yet, or the platform said no.
    return false;
  }
}

/** @returns true only if *we* were the ones who went fullscreen. */
async function enterFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined' || document.fullscreenElement) return false;
  const el = document.documentElement as FullscreenElement;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    else return false;
    return true;
  } catch {
    // No user activation left, or the user has fullscreen blocked.
    return false;
  }
}

export function useLandscapeLock(enabled: boolean): void {
  useEffect(() => {
    if (!enabled || !canLockOrientation()) return;

    let cancelled = false;
    let ownsFullscreen = false;

    const attempt = async (): Promise<boolean> => {
      if (cancelled) return true;
      if (await lockLandscape()) return true;
      if (await enterFullscreen()) {
        ownsFullscreen = true;
        if (cancelled) return true;
        return lockLandscape();
      }
      return false;
    };

    const onGesture = () => {
      void attempt().then((locked) => {
        if (locked) stopListening();
      });
    };

    const listen = (fn: 'addEventListener' | 'removeEventListener') => {
      window[fn]('pointerdown', onGesture);
      window[fn]('keydown', onGesture);
    };
    const stopListening = () => listen('removeEventListener');

    listen('addEventListener');
    void attempt().then((locked) => {
      if (locked) stopListening();
    });

    return () => {
      cancelled = true;
      stopListening();
      try {
        getOrientation()?.unlock?.();
      } catch {
        /* already unlocked, or never locked */
      }
      // Only undo the fullscreen we asked for — if the player put the page
      // fullscreen themselves, leave it alone.
      if (ownsFullscreen && document.fullscreenElement) {
        void document.exitFullscreen?.().catch(() => {});
      }
    };
  }, [enabled]);
}
