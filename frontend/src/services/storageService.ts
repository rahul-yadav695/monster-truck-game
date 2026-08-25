/**
 * storageService
 * --------------
 * The ONLY module in the app that knows persistence exists.
 *
 * Everything is behind an async-capable interface so that swapping the
 * `LocalStorageDriver` for an `ApiDriver` (fetching from the future backend)
 * requires zero changes in stores, pages or components.
 */

export interface PersistenceDriver {
  read<T>(key: string): Promise<T | null>;
  write<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
  /** Synchronous best-effort read, used for first paint hydration. */
  readSync<T>(key: string): T | null;
}

const NAMESPACE = 'turbotrucks:';

function storageAvailable(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const probe = `${NAMESPACE}__probe__`;
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

/** In-memory fallback: private mode / disabled storage / SSR. */
class MemoryDriver implements PersistenceDriver {
  private map = new Map<string, string>();

  readSync<T>(key: string): T | null {
    const raw = this.map.get(NAMESPACE + key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
  async read<T>(key: string) {
    return this.readSync<T>(key);
  }
  async write<T>(key: string, value: T) {
    try {
      this.map.set(NAMESPACE + key, JSON.stringify(value));
    } catch {
      /* value not serialisable — ignore */
    }
  }
  async remove(key: string) {
    this.map.delete(NAMESPACE + key);
  }
}

class LocalStorageDriver implements PersistenceDriver {
  private mirror = new MemoryDriver();

  readSync<T>(key: string): T | null {
    try {
      const raw = window.localStorage.getItem(NAMESPACE + key);
      if (raw === null) return null;
      return JSON.parse(raw) as T;
    } catch {
      // Corrupted JSON or blocked access — drop the bad entry and continue.
      try {
        window.localStorage.removeItem(NAMESPACE + key);
      } catch {
        /* noop */
      }
      return this.mirror.readSync<T>(key);
    }
  }
  async read<T>(key: string) {
    return this.readSync<T>(key);
  }
  async write<T>(key: string, value: T) {
    void this.mirror.write(key, value);
    try {
      window.localStorage.setItem(NAMESPACE + key, JSON.stringify(value));
    } catch {
      /* quota exceeded / private mode — memory mirror keeps the session alive */
    }
  }
  async remove(key: string) {
    void this.mirror.remove(key);
    try {
      window.localStorage.removeItem(NAMESPACE + key);
    } catch {
      /* noop */
    }
  }
}

export const storageDriver: PersistenceDriver = storageAvailable()
  ? new LocalStorageDriver()
  : new MemoryDriver();

export const isPersistent = storageAvailable();

export const STORAGE_KEYS = {
  player: 'player',
  settings: 'settings',
  /** Opaque account session, written by authService. Never holds a password. */
  session: 'session',
  /** Last email signed in with on this device, so the form can prefill it. */
  lastEmail: 'lastEmail',
} as const;
