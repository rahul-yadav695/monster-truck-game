import { create } from 'zustand';
import type { AuthSession } from '@/services/authService';
import { authService } from '@/services/authService';
import { usePlayerStore } from '@/stores/playerStore';

/**
 * The account owns the driver name, so signing in adopts it locally. Without
 * this the profile screen kept showing whatever name the device had last,
 * which is not the name on the leaderboard.
 */
function adoptAccountName(session: AuthSession | null) {
  if (!session) return;
  const player = usePlayerStore.getState();
  if (player.profile.name !== session.displayName) player.setPlayerName(session.displayName);
}

/**
 * Who is signed in.
 *
 * `status` starts at 'restoring' so the router can hold the gate shut for the
 * one frame it takes to check the stored token — without it, a returning
 * player sees the sign-in form flash before being let straight through.
 */
export type AuthStatus = 'restoring' | 'authenticated' | 'anonymous';

interface AuthState {
  status: AuthStatus;
  session: AuthSession | null;
  restore: () => Promise<void>;
  setSession: (session: AuthSession) => void;
  /** Local echo of a rename that already reached the server. */
  renameSession: (displayName: string) => void;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()((set) => ({
  // Seeded synchronously from storage: a stored session means we are almost
  // certainly signed in, and `restore()` only has to confirm it.
  status: 'restoring',
  session: authService.currentSession(),

  restore: async () => {
    const session = await authService.restore();
    adoptAccountName(session);
    set({ session, status: session ? 'authenticated' : 'anonymous' });
  },

  setSession: (session) => {
    adoptAccountName(session);
    set({ session, status: 'authenticated' });
  },

  renameSession: (displayName) =>
    set((state) => ({ session: state.session ? { ...state.session, displayName } : null })),

  signOut: async () => {
    await authService.signOut();
    set({ session: null, status: 'anonymous' });
  },
}));

/** Non-reactive read, for code outside React. */
export const readAuth = () => useAuthStore.getState();
