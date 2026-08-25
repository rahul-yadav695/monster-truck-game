import { useEffect } from 'react';
import { inputFlags, keyboardInput } from './input';

interface Options {
  enabled: boolean;
  onPause: () => void;
  onRespawn: () => void;
  onCameraCycle: () => void;
}

const HELD = new Set<string>();

function apply() {
  const up = HELD.has('KeyW') || HELD.has('ArrowUp');
  const down = HELD.has('KeyS') || HELD.has('ArrowDown');
  const left = HELD.has('KeyA') || HELD.has('ArrowLeft');
  const right = HELD.has('KeyD') || HELD.has('ArrowRight');

  keyboardInput.throttle = up ? 1 : 0;
  keyboardInput.brake = down ? 1 : 0;
  keyboardInput.steer = (left ? -1 : 0) + (right ? 1 : 0);
  keyboardInput.handbrake = HELD.has('ShiftLeft') || HELD.has('ShiftRight');
  keyboardInput.boost = HELD.has('Space');
}

/**
 * Desktop keyboard bindings.
 *   W / Up      accelerate        S / Down   brake + reverse
 *   A / Left    steer left        D / Right  steer right
 *   Space       nitro boost       Shift      handbrake
 *   R           respawn           C          camera        Esc / P  pause
 */
export function useKeyboardControls({ enabled, onPause, onRespawn, onCameraCycle }: Options) {
  useEffect(() => {
    if (!enabled) {
      HELD.clear();
      apply();
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) {
        if (e.code === 'Space') e.preventDefault();
        return;
      }
      switch (e.code) {
        case 'Escape':
        case 'KeyP':
          onPause();
          return;
        case 'KeyR':
          inputFlags.respawn = true;
          onRespawn();
          return;
        case 'KeyC':
          onCameraCycle();
          return;
        default:
          break;
      }
      if (
        e.code === 'Space' ||
        e.code.startsWith('Arrow') ||
        ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)
      ) {
        e.preventDefault();
      }
      HELD.add(e.code);
      apply();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      HELD.delete(e.code);
      apply();
    };

    const onBlur = () => {
      HELD.clear();
      apply();
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      HELD.clear();
      apply();
    };
  }, [enabled, onPause, onRespawn, onCameraCycle]);
}
