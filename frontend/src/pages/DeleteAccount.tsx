import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AtSign, Check, Eye, EyeOff, Loader2, Lock, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import {
  Bullets,
  EmailButton,
  LegalPage,
  Section,
  WhatsAppButton,
} from '@/components/ui/LegalPage';
import { audioService } from '@/services/audioService';
import { validateEmail } from '@/services/authService';
import { SITE } from '@/data/siteConfig';

/**
 * Account deletion request.
 *
 * ⚠️  THIS FORM IS A DUMMY. It validates the input and shows a confirmation,
 * but it does NOT call the server and NOTHING is deleted. That is deliberate:
 * deletion is irreversible, and wiring a real one up behind a page nobody has
 * tested is how you lose a player's save by accident.
 *
 * The backend already has the pieces (`DELETE /api/profile` removes the save
 * slot, the account and its sessions). To make this real, replace the body of
 * `submitRequest` below with that call — the form states around it are done.
 */

type Stage = 'form' | 'sent';

export function DeleteAccount() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [reason, setReason] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [stage, setStage] = useState<Stage>('form');

  // A submit that resolves after the page has gone must not set state on it.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  /** The seam. Swap this for the real `DELETE /api/profile` call when ready. */
  const submitRequest = async (): Promise<void> => {
    await new Promise<void>((resolve) => window.setTimeout(resolve, 700));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const nextEmailError = validateEmail(email);
    const nextPasswordError = password ? null : 'Enter your password to confirm it is you.';
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    setFormError(null);

    if (nextEmailError || nextPasswordError) {
      audioService.playSfx('denied');
      return;
    }
    if (!understood) {
      audioService.playSfx('denied');
      setFormError('Tick the box to confirm you understand this cannot be undone.');
      return;
    }

    setSubmitting(true);
    await submitRequest();
    if (!alive.current) return;
    setSubmitting(false);
    audioService.playSfx('click');
    setStage('sent');
  };

  /* ----------------------------- confirmation ---------------------------- */

  if (stage === 'sent') {
    return (
      <LegalPage title="Delete Account" subtitle="Request received">
        <div className="flex flex-col items-center py-2 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-toxic-500/20 text-toxic-400 ring-2 ring-toxic-400/40">
            <Check size={28} strokeWidth={3} />
          </span>
          <h2 className="mt-4 font-display text-lg uppercase tracking-wide text-white">
            We have your request
          </h2>
          <p className="mt-2 max-w-md text-[13px] leading-relaxed text-white/55">
            We will email <span className="text-white/85">{email}</span> to confirm before anything
            is removed. If you did not make this request, ignore that email and nothing will happen.
          </p>
        </div>

        <div className="mt-5 rounded-2xl border border-amber-300/35 bg-amber-400/10 p-4">
          <p className="flex items-start gap-2 text-[12px] leading-relaxed text-amber-100/90">
            <TriangleAlert size={14} className="mt-0.5 shrink-0 text-amber-300" />
            <span>
              <strong>Demo build:</strong> this form is not connected to the server yet, so no
              request was actually sent and nothing has been deleted. To delete an account for real
              right now, message us on WhatsApp or email {SITE.supportEmail}.
            </span>
          </p>
          <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
            <WhatsAppButton
              message={`I want to delete my ${SITE.appName} account: ${email}`}
              label="Ask on WhatsApp"
            />
            <EmailButton subject={`Delete my ${SITE.appName} account`} />
          </div>
        </div>

        <div className="mt-5 text-center">
          <Link
            to="/menu"
            className="font-display text-xs uppercase tracking-wider text-white/45 underline-offset-4 hover:text-white/80 hover:underline"
          >
            Back to the game
          </Link>
        </div>
      </LegalPage>
    );
  }

  /* -------------------------------- form -------------------------------- */

  return (
    <LegalPage title="Delete Account" subtitle="Permanently remove your account and progress">
      <Section title="What gets deleted">
        <p>
          Deleting your account is permanent. Once it is done we cannot bring any of it back, and
          starting again means starting from zero.
        </p>
        <Bullets
          items={[
            'Your account: email address, password and driver name.',
            'All progress: coins, trucks, upgrades, stars, best times and level records.',
            'Every leaderboard entry under your name.',
            'Your saved settings.',
          ]}
        />
        <p>
          We complete deletion within {SITE.deletionWindowDays} days of confirming your request.
          Anonymous, aggregated statistics that cannot identify you may be kept.
        </p>
      </Section>

      <Section title="Confirm it is you">
        <p>
          Enter the email and password for the account you want removed. We will send a confirmation
          email before deleting anything.
        </p>
      </Section>

      <form onSubmit={handleSubmit} noValidate className="mt-4 flex flex-col gap-3.5">
        {/* email */}
        <div>
          <label
            htmlFor="delete-email"
            className="mb-1.5 block font-display text-[0.6rem] uppercase tracking-wider text-white/60"
          >
            Account email
          </label>
          <div
            className={`flex items-center gap-2.5 rounded-2xl border bg-black/35 px-3.5 transition-colors focus-within:bg-black/50 ${
              emailError
                ? 'border-rose-400/60 focus-within:border-rose-300'
                : 'border-white/12 focus-within:border-amber-300/60'
            }`}
          >
            <span className={`shrink-0 ${emailError ? 'text-rose-300' : 'text-white/35'}`}>
              <AtSign size={16} />
            </span>
            <input
              id="delete-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              aria-invalid={emailError ? true : undefined}
              aria-describedby={emailError ? 'delete-email-error' : undefined}
              className="w-full bg-transparent py-3 text-sm text-white placeholder:text-white/25 focus:outline-none"
            />
          </div>
          {emailError ? (
            <p
              id="delete-email-error"
              className="mt-1.5 flex items-center gap-1 text-[11px] text-rose-300"
            >
              <TriangleAlert size={11} className="shrink-0" />
              {emailError}
            </p>
          ) : null}
        </div>

        {/* password */}
        <div>
          <label
            htmlFor="delete-password"
            className="mb-1.5 block font-display text-[0.6rem] uppercase tracking-wider text-white/60"
          >
            Password
          </label>
          <div
            className={`flex items-center gap-2.5 rounded-2xl border bg-black/35 px-3.5 transition-colors focus-within:bg-black/50 ${
              passwordError
                ? 'border-rose-400/60 focus-within:border-rose-300'
                : 'border-white/12 focus-within:border-amber-300/60'
            }`}
          >
            <span className={`shrink-0 ${passwordError ? 'text-rose-300' : 'text-white/35'}`}>
              <Lock size={16} />
            </span>
            <input
              id="delete-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              aria-invalid={passwordError ? true : undefined}
              aria-describedby={passwordError ? 'delete-password-error' : undefined}
              className="w-full bg-transparent py-3 text-sm text-white placeholder:text-white/25 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="shrink-0 rounded-lg p-1 text-white/40 transition-colors hover:text-white/80"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {passwordError ? (
            <p
              id="delete-password-error"
              className="mt-1.5 flex items-center gap-1 text-[11px] text-rose-300"
            >
              <TriangleAlert size={11} className="shrink-0" />
              {passwordError}
            </p>
          ) : null}
        </div>

        {/* reason */}
        <div>
          <label
            htmlFor="delete-reason"
            className="mb-1.5 block font-display text-[0.6rem] uppercase tracking-wider text-white/60"
          >
            Why are you leaving? <span className="text-white/30">(optional)</span>
          </label>
          <textarea
            id="delete-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder="Anything we could have done better?"
            className="w-full resize-none rounded-2xl border border-white/12 bg-black/35 px-3.5 py-3 text-sm text-white placeholder:text-white/25 transition-colors focus:border-amber-300/60 focus:bg-black/50 focus:outline-none"
          />
        </div>

        {/* confirmation */}
        <button
          type="button"
          onClick={() => {
            setUnderstood((v) => !v);
            setFormError(null);
          }}
          aria-pressed={understood}
          className="flex items-start gap-3 rounded-2xl border border-white/12 bg-black/25 p-3.5 text-left transition-colors hover:border-white/25"
        >
          <span
            className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-colors ${
              understood
                ? 'border-rose-400 bg-rose-500 text-white'
                : 'border-white/25 bg-transparent text-transparent'
            }`}
          >
            <Check size={13} strokeWidth={3.5} />
          </span>
          <span className="text-[12px] leading-relaxed text-white/65">
            I understand this permanently deletes my account, my progress and my leaderboard entries,
            and that it cannot be undone.
          </span>
        </button>

        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-rose-400/40 bg-rose-500/10 px-3 py-2.5 text-[11px] leading-relaxed text-rose-100"
          >
            <TriangleAlert size={13} className="mt-0.5 shrink-0 text-rose-300" />
            <span>{formError}</span>
          </div>
        ) : null}

        <Button
          type="submit"
          variant="danger"
          size="lg"
          fullWidth
          silent
          disabled={submitting}
          icon={submitting ? <Loader2 size={17} className="animate-spin" /> : undefined}
        >
          {submitting ? 'Sending…' : 'Request deletion'}
        </Button>
      </form>

      {/* The dummy warning is deliberately loud: nobody should believe their
          account is gone when it is not. */}
      <div className="mt-5 rounded-2xl border border-amber-300/35 bg-amber-400/10 p-4">
        <p className="flex items-start gap-2 text-[12px] leading-relaxed text-amber-100/90">
          <TriangleAlert size={14} className="mt-0.5 shrink-0 text-amber-300" />
          <span>
            <strong>Demo build:</strong> this form is not wired to the server. Submitting it deletes
            nothing. For a real deletion, message us directly:
          </span>
        </p>
        <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
          <WhatsAppButton
            message={`I want to delete my ${SITE.appName} account.`}
            label="Ask on WhatsApp"
          />
          <EmailButton subject={`Delete my ${SITE.appName} account`} />
        </div>
      </div>

      <p className="mt-5 text-center text-[11px] leading-relaxed text-white/35">
        Just want a fresh start? Profile → Reset wipes your progress but keeps your account. See our{' '}
        <Link to="/privacy" className="text-amber-200/80 underline underline-offset-2">
          Privacy Policy
        </Link>{' '}
        for what we hold and why.
      </p>
    </LegalPage>
  );
}
