import { SCENERY_IMAGE } from '@/assets/images';

interface Props {
  /**
   * How strongly to darken the photo so foreground text stays readable.
   * 0 = untouched photo, 1 = almost black.
   */
  dim?: number;
  /** Push the scrim harder on one side, where a text column sits. */
  focus?: 'none' | 'left' | 'bottom';
  className?: string;
}

/**
 * Full-bleed photographic page background.
 *
 * The image is `object-cover`, so it fills the screen at its own aspect ratio
 * and crops the overflow — it is never stretched, at any window size or
 * orientation. A solid colour sits underneath so there is no white flash
 * before the (fairly large) photo decodes.
 */
export function ScenicBackground({ dim = 0.55, focus = 'none', className = '' }: Props) {
  const scrim =
    focus === 'left'
      ? `linear-gradient(90deg, rgba(10,15,31,${Math.min(0.96, dim + 0.35)}) 0%, rgba(10,15,31,${dim}) 45%, rgba(10,15,31,${Math.max(0, dim - 0.3)}) 100%)`
      : focus === 'bottom'
        ? `linear-gradient(180deg, rgba(10,15,31,${Math.max(0, dim - 0.2)}) 0%, rgba(10,15,31,${dim}) 55%, rgba(10,15,31,${Math.min(0.96, dim + 0.3)}) 100%)`
        : `rgba(10,15,31,${dim})`;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden bg-night-900 ${className}`}
    >
      <img
        src={SCENERY_IMAGE}
        alt=""
        decoding="async"
        className="h-full w-full select-none object-cover object-center"
        draggable={false}
      />
      <div className="absolute inset-0" style={{ background: scrim }} />
    </div>
  );
}
