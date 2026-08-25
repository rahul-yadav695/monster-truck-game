/**
 * Image assets, imported through Vite so they get hashed and cache-busted.
 *
 * Heads up: the two source files are named the opposite way round from what
 * they actually contain. Rather than rename the artist's files, they are
 * re-exported here under names that match their contents, and every consumer
 * imports from this module.
 *
 *   background.png  ->  a cut-out render of an orange monster truck (has alpha)
 *   car.png         ->  a tropical island / ocean scene (opaque, no alpha)
 */
import truckHero from './background.png';
import scenery from './car.png';

/** Cut-out monster truck render. Transparent background, safe to overlay. */
export const TRUCK_HERO_IMAGE = truckHero;

/** Tropical island backdrop. Fully opaque — always cover-fit it, never stretch. */
export const SCENERY_IMAGE = scenery;

/** Natural aspect ratios, handy for reserving layout space before load. */
export const TRUCK_HERO_ASPECT = 1536 / 1024;
export const SCENERY_ASPECT = 1821 / 864;

/* ------------------------------ pedals ------------------------------ *
 * Cut out of the artist's `rase.png` sheet (both pedals on one canvas) so
 * each one can be sized and pressed on its own. Alpha-trimmed, so the
 * aspect ratios below are the real artwork bounds.
 */
import pedalBrake from './pedal-brake.png';
import pedalGas from './pedal-gas.png';

/** Wide red pedal — brake / reverse. */
export const PEDAL_BRAKE_IMAGE = pedalBrake;
/** Tall green pedal — throttle. */
export const PEDAL_GAS_IMAGE = pedalGas;

export const PEDAL_BRAKE_ASPECT = 282 / 260;
export const PEDAL_GAS_ASPECT = 194 / 420;

/* ------------------------------- brand ------------------------------- *
 * The game's emblem, cut out of the supplied artwork.
 *
 * The original (kept beside it as `logo-source.png`) is the badge painted on
 * a flat orange field, and its alpha channel was a soft haze over the whole
 * rectangle — dropped on a page it read as a pale glowing box rather than a
 * logo. The shipped file is the badge alone: the field and its white bloom
 * are gone and the silhouette is a hard edge with a one-pixel feather, so it
 * sits on any background, light or dark.
 */
import logo from './logo.png';

/** Turbo Trucks badge, cut out and alpha-trimmed. */
export const LOGO_IMAGE = logo;

export const LOGO_ASPECT = 579 / 413;
