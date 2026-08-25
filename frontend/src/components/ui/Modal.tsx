import type { ReactNode } from 'react';

interface Props {
  open: boolean;
  title?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  /** Extra classes for the panel. */
  className?: string;
  /** Dim the backdrop more heavily (results screens). */
  heavy?: boolean;
}

export function Modal({ open, title, subtitle, children, className = '', heavy }: Props) {
  if (!open) return null;
  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${
        heavy ? 'bg-black/75' : 'bg-black/60'
      } backdrop-blur-sm`}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`panel w-full max-w-md animate-pop-in overflow-hidden ${className}`}
      >
        {title ? (
          <div className="border-b border-white/10 bg-white/5 px-6 py-4 text-center">
            <h2 className="font-display text-2xl uppercase tracking-wider text-outline">{title}</h2>
            {subtitle ? <p className="mt-1 text-sm text-white/60">{subtitle}</p> : null}
          </div>
        ) : null}
        <div className="max-h-[70vh] overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
