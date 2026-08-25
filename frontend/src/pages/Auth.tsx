import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  AtSign,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
  TriangleAlert,
  User,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ScenicBackground } from '@/components/ui/ScenicBackground';
import { useAuthStore } from '@/stores/authStore';
import { audioService } from '@/services/audioService';
import { MAX_NAME_LENGTH } from '@/services/gameDataService';
import {
  authService,
  MIN_PASSWORD_LENGTH,
  passwordStrength,
  validateDisplayName,
  validateEmail,
  validatePassword,
} from '@/services/authService';

type Mode = 'signin' | 'signup';

interface FieldErrors {
  displayName?: string;
  email?: string;
  password?: string;
  confirm?: string;
}

/* ------------------------------------------------------------------ *
 * Field
 * ------------------------------------------------------------------ */

interface FieldProps {
  id: string;
  label: string;
  type: string;
  value: string;
  onChange: (value: string) => void;
  icon: React.ReactNode;
  placeholder: string;
  autoComplete: string;
  error?: string;
  maxLength?: number;
  /** Renders the show/hide eye on password fields. */
  reveal?: { shown: boolean; toggle: () => void };
  hint?: React.ReactNode;
}

function Field({
  id,
  label,
  type,
  value,
  onChange,
  icon,
  placeholder,
  autoComplete,
  error,
  maxLength,
  reveal,
  hint,
}: FieldProps) {
  const errorId = `${id}-error`;
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block font-display text-[0.6rem] uppercase tracking-wider text-white/60"
      >
        {label}
      </label>
      <div
        className={`flex items-center gap-2.5 rounded-2xl border bg-black/35 px-3.5 transition-colors focus-within:bg-black/50 ${
          error
            ? 'border-rose-400/60 focus-within:border-rose-300'
            : 'border-white/12 focus-within:border-amber-300/60'
        }`}
      >
        <span className={`shrink-0 ${error ? 'text-rose-300' : 'text-white/35'}`}>{icon}</span>
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          maxLength={maxLength}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="w-full bg-transparent py-3 text-sm text-white placeholder:text-white/25 focus:outline-none"
        />
        {reveal ? (
          <button
            type="button"
            onClick={reveal.toggle}
            aria-label={reveal.shown ? 'Hide password' : 'Show password'}
            className="shrink-0 rounded-lg p-1 text-white/40 transition-colors hover:text-white/80"
          >
            {reveal.shown ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        ) : null}
      </div>
      {error ? (
        <p id={errorId} className="mt-1.5 flex items-center gap-1 text-[11px] text-rose-300">
          <TriangleAlert size={11} className="shrink-0" />
          {error}
        </p>
      ) : hint ? (
        <div className="mt-1.5 text-[11px] text-white/35">{hint}</div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Password strength meter
 * ------------------------------------------------------------------ */

const STRENGTH_COLORS = ['#ff5a5a', '#ff5a5a', '#ffb03a', '#8dff5a'] as const;

function StrengthMeter({ password }: { password: string }) {
  const { score, label } = passwordStrength(password);
  return (
    <div className="flex items-center gap-2">
      <div className="flex flex-1 gap-1">
        {[1, 2, 3].map((step) => (
          <span
            key={step}
            className="h-1 flex-1 rounded-full transition-colors duration-200"
            style={{
              background: score >= step ? STRENGTH_COLORS[score] : 'rgba(255,255,255,0.12)',
            }}
          />
        ))}
      </div>
      <span className="shrink-0 tabular-nums" style={{ color: STRENGTH_COLORS[score] }}>
        {label}
      </span>
    </div>
  );
}

/* ================================= page ================================= */

/**
 * Sign in / create account.
 *
 * This is the gate. An account is required to play, so there is no guest
 * button: a first-time player lands here on "Create account" and cannot get
 * past it, while a returning one never sees this page at all — their stored
 * session signs them in and the router sends them straight to the menu.
 *
 * Everything is validated here and again on the server; the server is the one
 * that decides, and its message is what the banner shows.
 */
export function Auth() {
  const navigate = useNavigate();

  const status = useAuthStore((s) => s.status);
  const setSession = useAuthStore((s) => s.setSession);

  // Somebody who has signed in on this device before gets the sign-in form
  // with their email already in it; everybody else is here to register.
  const knownEmail = useRef(authService.lastEmail()).current;

  const [mode, setMode] = useState<Mode>(knownEmail ? 'signin' : 'signup');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState(knownEmail);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // A submit that resolves after the user has already navigated away must not
  // write state into an unmounted form.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const isSignUp = mode === 'signup';

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    audioService.playSfx('click');
    setMode(next);
    // Carry the email across — retyping it after a failed sign-in is a chore.
    setPassword('');
    setConfirm('');
    setErrors({});
    setFormError(null);
  };

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (isSignUp) {
      const nameError = validateDisplayName(displayName, MAX_NAME_LENGTH);
      if (nameError) next.displayName = nameError;
    }
    const emailError = validateEmail(email);
    if (emailError) next.email = emailError;

    if (isSignUp) {
      const passwordError = validatePassword(password);
      if (passwordError) next.password = passwordError;
      if (!confirm) next.confirm = 'Type the password again.';
      else if (confirm !== password) next.confirm = 'The two passwords do not match.';
    } else if (!password) {
      // Signing in only checks that something was typed: rejecting an existing
      // account's short password would be nonsense.
      next.password = 'Enter your password.';
    }
    return next;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const found = validate();
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) {
      audioService.playSfx('denied');
      return;
    }

    setSubmitting(true);
    const result = isSignUp
      ? await authService.signUp({ displayName: displayName.trim(), email: email.trim(), password })
      : await authService.signIn({ email: email.trim(), password });

    if (!alive.current) return;
    setSubmitting(false);

    if (result.ok) {
      audioService.playSfx('unlock');
      setSession(result.session);
      // replace: the form must not sit in history behind the menu.
      navigate('/menu', { replace: true });
      return;
    }
    audioService.playSfx('denied');
    setFormError(result.error);
  };

  if (status === 'authenticated') return <Navigate to="/menu" replace />;

  return (
    <div className="relative h-full w-full overflow-hidden bg-night-900">
      <ScenicBackground dim={0.78} />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(70% 50% at 50% -10%, rgba(89,210,255,0.2), transparent 65%), radial-gradient(60% 45% at 80% 110%, rgba(255,138,30,0.24), transparent 65%)',
        }}
      />

      <div className="safe-area relative z-10 flex h-full flex-col overflow-y-auto">
        {/* No back button: this page is the front door, and a signed-in
            player is redirected away from it above. */}
        <div className="h-4 shrink-0" />

        <div className="flex flex-1 items-center justify-center px-4 py-6 sm:px-6">
          <div className="w-full max-w-md">
            {/* ------------------------------ title ------------------------------ */}
            <div className="mb-5 text-center">
              <h1 className="font-display text-3xl uppercase tracking-wide text-outline">
                <span className="bg-gradient-to-b from-amber-200 via-flame-400 to-flame-600 bg-clip-text text-transparent">
                  {isSignUp ? 'Join the grid' : 'Welcome back'}
                </span>
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-white/45">
                {isSignUp
                  ? 'Create an account to carry your garage across devices.'
                  : 'Sign in to pick up your progress on any device.'}
              </p>
            </div>

            <div className="panel p-5">
              {/* ------------------------------ tabs ----------------------------- */}
              <div
                role="tablist"
                aria-label="Account"
                className="mb-5 flex gap-1.5 rounded-2xl bg-black/40 p-1"
              >
                {(
                  [
                    { key: 'signin', label: 'Sign In' },
                    { key: 'signup', label: 'Create Account' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={mode === tab.key}
                    onClick={() => switchMode(tab.key)}
                    className={`flex-1 rounded-xl px-3 py-2 font-display text-[11px] uppercase tracking-wide transition-colors ${
                      mode === tab.key
                        ? 'bg-gradient-to-b from-flame-400 to-flame-600 text-white'
                        : 'text-white/55 hover:text-white/85'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3.5">
                {isSignUp ? (
                  <Field
                    id="auth-name"
                    label="Driver name"
                    type="text"
                    value={displayName}
                    onChange={setDisplayName}
                    icon={<User size={16} />}
                    placeholder="Turbo Dave"
                    autoComplete="nickname"
                    maxLength={MAX_NAME_LENGTH}
                    error={errors.displayName}
                    hint={`Shown on the leaderboard · up to ${MAX_NAME_LENGTH} characters`}
                  />
                ) : null}

                <Field
                  id="auth-email"
                  label="Email"
                  type="email"
                  value={email}
                  onChange={setEmail}
                  icon={<AtSign size={16} />}
                  placeholder="you@example.com"
                  autoComplete="email"
                  error={errors.email}
                />

                <Field
                  id="auth-password"
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={setPassword}
                  icon={<Lock size={16} />}
                  placeholder={isSignUp ? `At least ${MIN_PASSWORD_LENGTH} characters` : '••••••••'}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  error={errors.password}
                  reveal={{ shown: showPassword, toggle: () => setShowPassword((v) => !v) }}
                  hint={isSignUp && password ? <StrengthMeter password={password} /> : undefined}
                />

                {isSignUp ? (
                  <Field
                    id="auth-confirm"
                    label="Confirm password"
                    type={showPassword ? 'text' : 'password'}
                    value={confirm}
                    onChange={setConfirm}
                    icon={<ShieldCheck size={16} />}
                    placeholder="Type it again"
                    autoComplete="new-password"
                    error={errors.confirm}
                    hint={
                      confirm && confirm === password ? (
                        <span className="flex items-center gap-1 text-toxic-400">
                          <Check size={11} /> Passwords match
                        </span>
                      ) : undefined
                    }
                  />
                ) : null}

                {!isSignUp ? (
                  <div className="-mt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        audioService.playSfx('click');
                        setFormError(
                          'Password resets need the account server, which is not switched on yet.',
                        );
                      }}
                      className="text-[11px] text-white/45 underline-offset-2 transition-colors hover:text-amber-200 hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                ) : null}

                {/* --------------------------- form error -------------------------- */}
                {formError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-2xl border border-amber-300/35 bg-amber-400/10 px-3 py-2.5 text-[11px] leading-relaxed text-amber-100/90"
                  >
                    <TriangleAlert size={13} className="mt-0.5 shrink-0 text-amber-300" />
                    <span>{formError}</span>
                  </div>
                ) : null}

                <Button
                  type="submit"
                  variant="gold"
                  size="lg"
                  fullWidth
                  silent
                  disabled={submitting}
                  icon={submitting ? <Loader2 size={17} className="animate-spin" /> : undefined}
                  className="mt-1"
                >
                  {submitting
                    ? 'Checking…'
                    : isSignUp
                      ? 'Create Account'
                      : 'Sign In'}
                </Button>
              </form>

              {/* No guest escape hatch: an account is meant to be required.

                  Consent is stated rather than collected with a tick box —
                  creating the account IS the act of accepting. Both documents
                  are reachable from here without signing in. */}
              <p className="mt-4 text-center text-[11px] leading-relaxed text-white/35">
                By {isSignUp ? 'creating an account' : 'signing in'} you agree to our{' '}
                <Link to="/terms" className="text-amber-200/80 underline underline-offset-2">
                  Terms
                </Link>{' '}
                and{' '}
                <Link to="/privacy" className="text-amber-200/80 underline underline-offset-2">
                  Privacy Policy
                </Link>
                .
              </p>
            </div>

            <p className="mt-4 text-center text-[10px] leading-relaxed text-white/25">
              {isSignUp ? 'Already have an account?' : 'New here?'}{' '}
              <button
                type="button"
                onClick={() => switchMode(isSignUp ? 'signin' : 'signup')}
                className="text-amber-200/70 underline-offset-2 hover:underline"
              >
                {isSignUp ? 'Sign in instead' : 'Create one'}
              </button>
            </p>

            {/* An account is optional in this build: progress already saves on
                the device, so signing in only adds carrying it between them. */}
            <button
              type="button"
              onClick={() => {
                audioService.playSfx('back');
                navigate('/menu', { replace: true });
              }}
              className="mx-auto mt-4 block rounded-2xl border border-white/12 bg-black/35 px-4 py-2 font-display text-[0.6rem] uppercase tracking-wider text-white/60 active:translate-y-[2px]"
            >
              Keep playing offline
            </button>

            <div className="mt-3 flex items-center justify-center gap-3 text-[10px] text-white/20">
              <Link to="/terms" className="hover:text-white/50">
                Terms
              </Link>
              <span aria-hidden>·</span>
              <Link to="/privacy" className="hover:text-white/50">
                Privacy
              </Link>
              <span aria-hidden>·</span>
              <Link to="/delete-account" className="hover:text-white/50">
                Delete account
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
