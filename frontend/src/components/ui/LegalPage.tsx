import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Mail, MessageCircle } from 'lucide-react';
import { ScenicBackground } from '@/components/ui/ScenicBackground';
import { PageHeader } from '@/components/ui/Bits';
import { audioService } from '@/services/audioService';
import {
  SITE,
  SITE_PLACEHOLDERS_UNCHANGED,
  mailtoLink,
  whatsappLink,
} from '@/data/siteConfig';

/* ------------------------------------------------------------------ *
 * Support buttons
 * ------------------------------------------------------------------ */

/**
 * Opens WhatsApp with the support number and a prefilled message.
 *
 * `wa.me` is a plain link, so this works on a phone (opens the app) and on a
 * desktop (opens WhatsApp Web) without any SDK. `rel="noreferrer"` is not
 * optional here: `target="_blank"` without it hands the opened tab a
 * `window.opener` reference back into the game.
 */
export function WhatsAppButton({
  message,
  label = 'Chat on WhatsApp',
  className = '',
}: {
  message?: string;
  label?: string;
  className?: string;
}) {
  return (
    <a
      href={whatsappLink(message)}
      target="_blank"
      rel="noreferrer noopener"
      onClick={() => audioService.playSfx('click')}
      className={`flex items-center justify-center gap-2 rounded-2xl border border-[#25D366]/45 bg-[#25D366]/15 px-4 py-3 font-display text-sm uppercase tracking-wide text-[#b9f5cd] transition-colors hover:border-[#25D366]/80 hover:bg-[#25D366]/25 active:translate-y-[2px] ${className}`}
    >
      <MessageCircle size={17} strokeWidth={2.4} />
      {label}
    </a>
  );
}

export function EmailButton({
  subject,
  label = 'Email support',
  className = '',
}: {
  subject: string;
  label?: string;
  className?: string;
}) {
  return (
    <a
      href={mailtoLink(subject)}
      onClick={() => audioService.playSfx('click')}
      className={`flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-4 py-3 font-display text-sm uppercase tracking-wide text-white/85 transition-colors hover:border-white/30 hover:bg-white/10 active:translate-y-[2px] ${className}`}
    >
      <Mail size={17} strokeWidth={2.4} />
      {label}
    </a>
  );
}

/* ------------------------------------------------------------------ *
 * Document building blocks
 * ------------------------------------------------------------------ */

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6 first:mt-0">
      <h2 className="mb-2 font-display text-sm uppercase tracking-wider text-amber-200">{title}</h2>
      <div className="flex flex-col gap-2.5 text-[13px] leading-relaxed text-white/65">
        {children}
      </div>
    </section>
  );
}

export function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="flex flex-col gap-1.5 pl-1">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2.5">
          <span aria-hidden className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-amber-300/70" />
          <span className="min-w-0">{item}</span>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ *
 * Page shell
 * ------------------------------------------------------------------ */

/**
 * Shared chrome for Terms, Privacy and Delete Account.
 *
 * These pages are reachable without an account on purpose — an app store will
 * ask for a public privacy-policy and account-deletion URL, and somebody who
 * cannot sign in still has the right to read the terms and ask for their data
 * to be removed.
 */
export function LegalPage({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const navigate = useNavigate();

  return (
    <div className="relative h-full w-full overflow-hidden bg-night-900">
      <ScenicBackground dim={0.86} focus="bottom" />
      <div className="safe-area relative z-10 flex h-full flex-col">
        <PageHeader
          title={title}
          subtitle={subtitle ?? `Last updated ${SITE.effectiveDate}`}
          left={
            <button
              type="button"
              aria-label="Back"
              onClick={() => {
                audioService.playSfx('back');
                navigate(-1);
              }}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-black/35 text-white/85 active:translate-y-[2px]"
            >
              <ArrowLeft size={20} />
            </button>
          }
        />

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4 sm:px-6">
          <div className="mx-auto max-w-2xl">
            <div className="panel p-5 sm:p-6">{children}</div>
            {footer ? <div className="mt-4">{footer}</div> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The "still stuck? talk to a human" block at the bottom of each document. */
export function SupportBlock({ subject }: { subject: string }) {
  return (
    <div className="panel p-5">
      <h3 className="font-display text-sm uppercase tracking-wider text-white/85">
        Questions about this?
      </h3>
      <p className="mt-1.5 text-[13px] leading-relaxed text-white/50">
        Reach us on WhatsApp for a quick reply, or by email if you would rather have it in writing.
      </p>
      <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
        <WhatsAppButton message={`${subject} — ${SITE.appName}`} />
        <EmailButton subject={`${subject} — ${SITE.appName}`} />
      </div>
      <p className="mt-3 text-center text-[11px] text-white/30">{SITE.supportEmail}</p>

      {/* Dev-only nag. `import.meta.env.DEV` is replaced at build time, so this
          whole block disappears from a production bundle. */}
      {import.meta.env.DEV && SITE_PLACEHOLDERS_UNCHANGED ? (
        <p className="mt-3 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-[11px] leading-relaxed text-rose-200/90">
          Dev note: the support email and WhatsApp number in{' '}
          <code className="text-rose-100">src/data/siteConfig.ts</code> are still placeholders. These
          buttons will not reach you until you change them.
        </p>
      ) : null}
    </div>
  );
}
