/**
 * @file src/store/auth.store.ts
 * @description Zustand global authentication state store.
 *
 * Architecture decisions:
 *  - `user` and `isAuthenticated` are PERSISTED to sessionStorage.
 *    Reason: Lets the UI show the user's name immediately on page refresh
 *    before the silent token refresh completes — prevents UI flicker.
 *    SessionStorage (not localStorage) so it's cleared when the browser is closed,
 *    aligning with the refresh token's effective lifetime per-session.
 *
 *  - `accessToken` is NOT persisted — intentionally stored in-memory only.
 *    Reason: Storing a JWT in any Web Storage (local or session) is vulnerable
 *    to XSS. In-memory storage means the token dies with the tab.
 *    The HTTP-only refresh token cookie is used to silently re-issue
 *    access tokens on page reload via the AuthInitializer component.
 *
 *  - `isLoading` tracks in-progress auth operations (login, register, logout).
 *    Used by UI components to show spinner states.
 *
 *  - `isInitialized` tracks whether the silent refresh on app boot has completed.
 *    Prevents route guards from redirecting to /login before the check finishes.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { User } from '@/types/auth.types';

// ─── State Shape ───────────────────────────────────────────────────────────────

interface AuthState {
  /** The authenticated user's profile. null when logged out. */
  user: User | null;
  /**
   * Short-lived access token — IN-MEMORY ONLY, never persisted.
   * Populated after login/register/refresh. null when logged out.
   */
  accessToken: string | null;
  /** True when user is authenticated (user + accessToken both non-null). */
  isAuthenticated: boolean;
  /** True during any auth API call (login, register, logout). */
  isLoading: boolean;
  /**
   * True after the app-boot silent refresh attempt has completed (success or fail).
   * Route guards should wait for this before redirecting.
   */
  isInitialized: boolean;
}

// ─── Actions Shape ─────────────────────────────────────────────────────────────

interface AuthActions {
  /**
   * Called after a successful login or register.
   * Sets user, accessToken, and flips isAuthenticated to true.
   */
  setAuth: (user: User, accessToken: string) => void;

  /**
   * Called by the Axios interceptor after a successful silent token refresh.
   * Only updates the in-memory accessToken — user doesn't change.
   */
  setAccessToken: (accessToken: string) => void;

  /**
   * Called on logout or when the refresh token is invalid/expired.
   * Clears all auth state.
   */
  clearAuth: () => void;

  /** Used by auth pages to show/hide loading spinners. */
  setLoading: (loading: boolean) => void;

  /** Marks app-boot initialization as complete. */
  setInitialized: () => void;
}

// ─── Store Definition ──────────────────────────────────────────────────────────

type AuthStore = AuthState & AuthActions;

/** Fields that should NOT be persisted (sensitive or ephemeral). */
const NON_PERSISTED_KEYS: Array<keyof AuthState> = ['accessToken', 'isLoading', 'isInitialized'];

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      // ── Initial State ───────────────────────────────────────────────────────
      user: null,
      accessToken: null,      // never persisted
      isAuthenticated: false,
      isLoading: false,
      isInitialized: false,   // never persisted

      // ── Actions ─────────────────────────────────────────────────────────────
      setAuth: (user, accessToken) =>
        set({
          user,
          accessToken,
          isAuthenticated: true,
          isLoading: false,
        }),

      setAccessToken: (accessToken) =>
        set({ accessToken }),

      clearAuth: () =>
        set({
          user: null,
          accessToken: null,
          isAuthenticated: false,
          isLoading: false,
        }),

      setLoading: (isLoading) => set({ isLoading }),

      setInitialized: () => set({ isInitialized: true }),
    }),
    {
      name: 'anti-gravity-auth',
      storage: createJSONStorage(() => sessionStorage),
      // Only persist safe, non-sensitive fields.
      partialize: (state) =>
        Object.fromEntries(
          Object.entries(state).filter(
            ([key]) => !NON_PERSISTED_KEYS.includes(key as keyof AuthState)
          )
        ) as Partial<AuthStore>,
    }
  )
);

// ─── Selector Hooks (memoised for performance) ─────────────────────────────────

/** Returns the current user — common usage: `const user = useUser();` */
export const useUser = () => useAuthStore((s) => s.user);

/** Returns whether the user is authenticated. */
export const useIsAuthenticated = () => useAuthStore((s) => s.isAuthenticated);

/** Returns whether an auth operation is in progress. */
export const useIsAuthLoading = () => useAuthStore((s) => s.isLoading);

/** Returns whether the app-boot auth check has completed. */
export const useIsInitialized = () => useAuthStore((s) => s.isInitialized);
