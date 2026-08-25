import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { playClick } from '@/services/audioService';
import { haptic } from '@/hooks/useDevice';
import { readSettings } from '@/stores/settingsStore';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'gold';
type Size = 'sm' | 'md' | 'lg' | 'xl';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-gradient-to-b from-flame-400 to-flame-600 text-white',
  secondary: 'bg-gradient-to-b from-night-600 to-night-800 text-white border border-white/10',
  ghost: 'bg-white/5 text-white/90 border border-white/15',
  danger: 'bg-gradient-to-b from-rose-400 to-rose-600 text-white',
  success: 'bg-gradient-to-b from-toxic-400 to-toxic-600 text-night-900',
  gold: 'bg-gradient-to-b from-amber-300 to-amber-500 text-night-900',
};

const SIZES: Record<Size, string> = {
  sm: 'px-3.5 py-2 text-xs rounded-xl',
  md: 'px-5 py-2.5 text-sm rounded-2xl',
  lg: 'px-7 py-3.5 text-base rounded-2xl',
  xl: 'px-9 py-4 text-lg rounded-3xl',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  fullWidth?: boolean;
  /** Skip the click sound (used for rapid-fire controls). */
  silent?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    icon,
    fullWidth,
    silent,
    className = '',
    onClick,
    children,
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      className={`btn-arcade ${VARIANTS[variant]} ${SIZES[size]} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      onClick={(event) => {
        if (!silent) playClick();
        if (readSettings().hapticFeedback) haptic(10);
        onClick?.(event);
      }}
      {...rest}
    >
      {icon}
      <span className="whitespace-nowrap">{children}</span>
    </button>
  );
});
