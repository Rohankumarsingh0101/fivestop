/**
 * @file src/components/auth/AuthInitializer.tsx
 * @description Client component that runs a silent token refresh on app boot.
 *
 * Problem it solves:
 *   When a user reloads the page, the in-memory accessToken is lost.
 *   But the HTTP-only refresh token cookie is still in the browser.
 *   This component calls POST /auth/refresh on mount to silently re-issue
 *   a new access token, restoring the authenticated session without a login.
 *
 * Flow:
 *   1. Read `isAuthenticated` from sessionStorage-persisted Zustand state.
 *   2. If true: attempt a silent refresh.
 *      - Success: update Zustand with new accessToken + mark initialized.
 *      - Failure: clear Zustand (stale session) + mark initialized.
 *   3. If false: mark initialized immediately (no refresh needed).
 *
 * Placement: Wraps children in the root layout — must be a Client Component
 * but its children can be Server Components.
 *
 * `isInitialized` prevents route guards from redirecting to /login before
 * this check completes, eliminating the authenticated-user-sees-login-flash.
 */

'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/store/auth.store';
import { refreshToken } from '@/services/auth.service';

interface AuthInitializerProps {
  children: React.ReactNode;
}

export default function AuthInitializer({ children }: AuthInitializerProps) {
  const { isAuthenticated, setAccessToken, setInitialized, clearAuth } =
    useAuthStore();

  useEffect(() => {
    const initialize = async () => {
      if (!isAuthenticated) {
        // Not authenticated — mark done immediately, no refresh needed.
        setInitialized();
        return;
      }

      try {
        // Session exists in sessionStorage — try to restore the access token.
        const newToken = await refreshToken();
        setAccessToken(newToken);
      } catch {
        // Refresh token has expired or been revoked — clear stale session.
        clearAuth();
      } finally {
        setInitialized();
      }
    };

    initialize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only runs once on mount — dependencies intentionally omitted

  // Renders children immediately — auth state updates asynchronously.
  // Route guards check `isInitialized` before deciding to redirect.
  return <>{children}</>;
}
