import { STORAGE_KEYS, storageDriver } from './storageService';

/**
 * authService
 * -----------
 * Accounts, backed by the Node API in ../backend.
 *
 * The rules this file exists to enforce:
 *   - the first visit has to create an account; there is no guest path
 *   - every visit after that signs in from the stored session, with no form
 *   - a session that the server has revoked (or that expired) drops the player
 *     back to the form instead of leaving them in a half-signed-in state
 *   - the server being unreachable is NOT the same as being signed out: a
 *     player who already has a session keeps playing offline
 *
 * The password never touches storage — only the opaque session token does.
 */

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
}

export interface AuthSession {
  /** Server-issued account id; doubles as the save-slot id. */
  playerId: string;
  email: string;
  displayName: string;
  /** Bearer token for the API. */
  token: string;
  /** ISO timestamp; the server slides this forward on every startup. */
  expiresAt: string;
}

export type AuthResult =
  | { ok: true; session: AuthSession }
  | { ok: false; error: string; offline?: boolean };

export interface SignInInput {
  email: string;
  password: string;
}

export interface SignUpInput extends SignInInput {
  displayName: string;
}

/**
 * Same origin by default: Vite proxies /api to the backend in dev, and in
 * production the backend serves the built client itself. VITE_API_URL is the
 * escape hatch for hosting the two separately.
 */
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '/api';

const OFFLINE_ERROR = 'Cannot reach the game server. Check your connection and try again.';

/* ------------------------------------------------------------------ *
 * Validation — the server repeats every one of these checks.
 * ------------------------------------------------------------------ */

/** Deliberately loose: the only real check an email can pass is delivery. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 72; // scrypt/bcrypt territory; keep it sane

export function validateEmail(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return 'Enter your email address.';
  if (!EMAIL_RE.test(trimmed)) return 'That does not look like an email address.';
  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) return 'Enter a password.';
  if (value.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (value.length > MAX_PASSWORD_LENGTH) {
    return `Keep it under ${MAX_PASSWORD_LENGTH} characters.`;
  }
  return null;
}

export function validateDisplayName(value: string, maxLength: number): string | null {
  const trimmed = value.trim();
  if (!trimmed) return 'Pick a driver name.';
  if (trimmed.length < 2) return 'Use at least 2 characters.';
  if (trimmed.length > maxLength) return `Keep it under ${maxLength} characters.`;
  return null;
}

/**
 * Rough strength read-out for the signup meter. Not a security control — it
 * only tells the player whether their password is worth typing twice.
 */
export function passwordStrength(value: string): { score: 0 | 1 | 2 | 3; label: string } {
  if (value.length < MIN_PASSWORD_LENGTH) return { score: 0, label: 'Too short' };
  let points = 0;
  if (value.length >= 12) points += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) points += 1;
  if (/\d/.test(value)) points += 1;
  if (/[^A-Za-z0-9]/.test(value)) points += 1;
  if (points <= 1) return { score: 1, label: 'Weak' };
  if (points <= 2) return { score: 2, label: 'Good' };
  return { score: 3, label: 'Strong' };
}

/* ------------------------------------------------------------------ *
 * Transport
 * ------------------------------------------------------------------ */

class OfflineError extends Error {}

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PUT';
  body?: unknown;
  token?: string;
}

/** Throws OfflineError when the request never reached the server. */
async function api<T>(path: string, options: ApiOptions = {}): Promise<{ status: number; body: T }> {
  const { method = 'GET', body, token } = options;
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    // fetch only rejects for network-level failures; every HTTP status,
    // including 500, resolves.
    throw new OfflineError(OFFLINE_ERROR);
  }

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }
  return { status: response.status, body: parsed as T };
}

function errorFrom(status: number, body: unknown): string {
  const message = (body as { error?: unknown } | null)?.error;
  if (typeof message === 'string' && message.trim()) return message;
  if (status >= 500) return 'The game server had a problem. Try again in a moment.';
  return 'That did not work. Check the details and try again.';
}

/* ------------------------------------------------------------------ *
 * Session storage
 * ------------------------------------------------------------------ */

interface SessionReply {
  token: string;
  expiresAt: string;
  user: AuthUser;
}

let cached: AuthSession | null = null;

function toSession(reply: SessionReply): AuthSession {
  return {
    playerId: reply.user.id,
    email: reply.user.email,
    displayName: reply.user.displayName,
    token: reply.token,
    expiresAt: reply.expiresAt,
  };
}

function isSession(value: unknown): value is AuthSession {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<AuthSession>;
  return (
    typeof s.token === 'string' &&
    s.token.length > 0 &&
    typeof s.playerId === 'string' &&
    typeof s.email === 'string' &&
    typeof s.displayName === 'string'
  );
}

function persist(session: AuthSession | null): void {
  cached = session;
  if (session) {
    void storageDriver.write(STORAGE_KEYS.session, session);
    void storageDriver.write(STORAGE_KEYS.lastEmail, session.email);
  } else {
    void storageDriver.remove(STORAGE_KEYS.session);
  }
}

/* ------------------------------------------------------------------ *
 * Calls
 * ------------------------------------------------------------------ */

export const authService = {
  /** Synchronous read for first paint; does not check with the server. */
  currentSession(): AuthSession | null {
    if (cached) return cached;
    const stored = storageDriver.readSync<AuthSession>(STORAGE_KEYS.session);
    if (isSession(stored)) {
      cached = stored;
      return cached;
    }
    return null;
  },

  /** Email of the last account used here, to prefill the sign-in form. */
  lastEmail(): string {
    const stored = storageDriver.readSync<string>(STORAGE_KEYS.lastEmail);
    return typeof stored === 'string' ? stored : '';
  },

  async signUp(input: SignUpInput): Promise<AuthResult> {
    try {
      const { status, body } = await api<SessionReply>('/auth/register', {
        method: 'POST',
        body: {
          email: input.email.trim(),
          password: input.password,
          displayName: input.displayName.trim(),
        },
      });
      if (status !== 201 || !body?.token) {
        return { ok: false, error: errorFrom(status, body) };
      }
      const session = toSession(body);
      persist(session);
      return { ok: true, session };
    } catch (err) {
      return { ok: false, error: (err as Error).message, offline: err instanceof OfflineError };
    }
  },

  async signIn(input: SignInInput): Promise<AuthResult> {
    try {
      const { status, body } = await api<SessionReply>('/auth/login', {
        method: 'POST',
        body: { email: input.email.trim(), password: input.password },
      });
      if (status !== 200 || !body?.token) {
        return { ok: false, error: errorFrom(status, body) };
      }
      const session = toSession(body);
      persist(session);
      return { ok: true, session };
    } catch (err) {
      return { ok: false, error: (err as Error).message, offline: err instanceof OfflineError };
    }
  },

  /**
   * Startup path: turns a stored token into a live session.
   *
   * `null` means "show the form". An unreachable server is deliberately NOT
   * null — the stored session is handed back so a returning player can keep
   * playing on a train.
   */
  async restore(): Promise<AuthSession | null> {
    const stored = this.currentSession();
    if (!stored) return null;
    try {
      const { status, body } = await api<{ user: AuthUser; expiresAt: string }>('/auth/me', {
        token: stored.token,
      });
      if (status === 401 || status === 403) {
        persist(null);
        return null;
      }
      if (status === 200 && body?.user) {
        const refreshed: AuthSession = {
          ...stored,
          playerId: body.user.id,
          email: body.user.email,
          displayName: body.user.displayName,
          expiresAt: body.expiresAt ?? stored.expiresAt,
        };
        persist(refreshed);
        return refreshed;
      }
      // 5xx: the account is probably fine, the server is not. Keep playing.
      return stored;
    } catch {
      return stored;
    }
  },

  /**
   * Renames the account. The save slot and the account share one name, so the
   * profile screen's rename has to reach the server as well as localStorage.
   */
  async updateDisplayName(name: string): Promise<boolean> {
    const session = this.currentSession();
    if (!session) return false;
    try {
      const { status, body } = await api<{ name?: string }>('/profile', {
        method: 'PUT',
        body: { name },
        token: session.token,
      });
      if (status !== 200) return false;
      persist({ ...session, displayName: body?.name ?? name });
      return true;
    } catch {
      return false;
    }
  },

  /** Best effort: the local session is dropped even if the call fails. */
  async signOut(): Promise<void> {
    const session = this.currentSession();
    persist(null);
    if (!session) return;
    try {
      await api('/auth/logout', { method: 'POST', token: session.token });
    } catch {
      /* the token still ages out server-side */
    }
  },
};
