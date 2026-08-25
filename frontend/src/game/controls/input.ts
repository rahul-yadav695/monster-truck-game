/**
 * Shared, non-reactive input state.
 *
 * Keyboard and touch write into separate channels so a player can use both at
 * once (desktop with a touchscreen) without the two fighting each other.
 */
export interface InputChannel {
  throttle: number; // 0..1
  brake: number; // 0..1 (brake, then reverse)
  steer: number; // -1 (left) .. 1 (right)
  handbrake: boolean;
  boost: boolean;
}

function emptyChannel(): InputChannel {
  return { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };
}

export const keyboardInput = emptyChannel();
export const touchInput = emptyChannel();

/** One-shot request flags, consumed by the game loop. */
export const inputFlags = {
  respawn: false,
  cameraCycle: false,
};

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** Merged view used by the vehicle controller. Allocation-free. */
export const input: InputChannel = emptyChannel();

export function updateMergedInput(invertSteering: boolean): InputChannel {
  input.throttle = Math.max(keyboardInput.throttle, touchInput.throttle);
  input.brake = Math.max(keyboardInput.brake, touchInput.brake);
  input.steer = clamp(keyboardInput.steer + touchInput.steer, -1, 1);
  if (invertSteering) input.steer = -input.steer;
  input.handbrake = keyboardInput.handbrake || touchInput.handbrake;
  input.boost = keyboardInput.boost || touchInput.boost;
  return input;
}

export function resetInput(): void {
  Object.assign(keyboardInput, emptyChannel());
  Object.assign(touchInput, emptyChannel());
  Object.assign(input, emptyChannel());
  inputFlags.respawn = false;
  inputFlags.cameraCycle = false;
}

export function releaseTouchInput(): void {
  Object.assign(touchInput, emptyChannel());
}
