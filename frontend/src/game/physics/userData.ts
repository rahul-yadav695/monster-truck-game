/**
 * Stable `userData` objects for rigid bodies.
 *
 * These MUST be module-level constants, never inline object literals.
 * `@react-three/rapier` treats `userData` as a mutable rigid-body option and
 * re-applies the whole option set whenever its identity changes — and that
 * re-application resyncs the body's transform *from the mesh*, which silently
 * undoes anything that moved the body imperatively (respawns, teleports).
 * A fresh `{}` on every render therefore breaks respawning.
 */

export interface BodyUserData {
  type: 'truck' | 'track' | 'hazard' | 'coin' | 'checkpoint' | 'finish' | 'booster';
}

export const TRUCK_USER_DATA: BodyUserData = Object.freeze({ type: 'truck' });
export const TRACK_USER_DATA: BodyUserData = Object.freeze({ type: 'track' });
export const HAZARD_USER_DATA: BodyUserData = Object.freeze({ type: 'hazard' });
export const COIN_USER_DATA: BodyUserData = Object.freeze({ type: 'coin' });

/** True when the other body in a collision/intersection event is the player. */
export function isTruck(other: { rigidBody?: { userData?: unknown } | null }): boolean {
  return (other.rigidBody?.userData as BodyUserData | undefined)?.type === 'truck';
}
