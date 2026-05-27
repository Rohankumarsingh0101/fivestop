/**
 * @file src/hooks/useAuth.ts
 * @description Convenience hook wrapping the Zustand auth store.
 *
 * Provides a single import point for all auth-related state and actions.
 * Components import this instead of calling useAuthStore directly, which:
 *  1. Reduces import surface area per component.
 *  2. Makes it easy to add derived state or side-effect logic later.
 *  3. Abstracts the Zustand API so components don't need to know the store's internals.
 *
 * Usage:
 *   const { user, isAuthenticated, logout } = useAuth();
 */

'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';
import { logout as logoutService } from '@/services/auth.service';
import type { User } from '@/types/auth.types';

// ─── Hook ──────────────────────────────────────────────────────────────────────

export function useAuth() {
  const router = useRouter();

  const {
    user,
    accessToken,
    isAuthenticated,
    isLoading,
    isInitialized,
    setAuth,
    setAccessToken,
    clearAuth,
    setLoading,
  } = useAuthStore();

  /**
   * Logs the user out:
   * 1. Calls the backend to clear the HTTP-only refresh cookie.
   * 2. Clears Zustand state.
   * 3. Redirects to /login.
   *
   * Errors from the API call are silently ignored — we clear local state
   * regardless, so the user is always logged out from the frontend's perspective.
   */
  const logout = useCallback(async () => {
    setLoading(true);
    try {
      await logoutService();
    } catch {
      // Safe to ignore — we still clear local state below.
    } finally {
      clearAuth();
      router.push('/login');
    }
  }, [clearAuth, setLoading, router]);

  return {
    // ── State ──────────────────────────────────────────────────────────────
    user,
    accessToken,
    isAuthenticated,
    isLoading,
    isInitialized,

    // ── Actions ────────────────────────────────────────────────────────────
    setAuth,
    setAccessToken,
    clearAuth,
    setLoading,
    logout,
  };
}

export type UseAuthReturn = ReturnType<typeof useAuth>;
