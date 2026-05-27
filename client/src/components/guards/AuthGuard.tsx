'use client';

/**
 * @file src/components/guards/AuthGuard.tsx
 * @description Client-side route protection guard.
 *
 * Three-state machine based on Zustand auth store:
 *
 *  State 1 — isInitialized: false
 *    The app-boot silent refresh (AuthInitializer) hasn't completed yet.
 *    Show a full-screen spinner. This prevents any redirect flicker for
 *    returning authenticated users whose accessToken needs to be restored.
 *
 *  State 2 — isInitialized: true, isAuthenticated: false
 *    The auth check is done and the user is not logged in.
 *    Redirect immediately to /register. We don't use a /login page per spec.
 *
 *  State 3 — isInitialized: true, isAuthenticated: true
 *    User is verified — render {children}.
 *
 * Why not middleware.ts?
 *   Next.js Edge middleware can't read Zustand (client-side only) and
 *   HTTP-only cookies aren't inspectable client-side. The AuthGuard pattern
 *   gives us full Zustand integration and avoids SSR hydration mismatches.
 *   Module 7 Note: For stronger security, pair this with a backend token
 *   validation in a Server Component layout in a later module.
 */

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth.store';

interface AuthGuardProps {
  children: React.ReactNode;
}

// ─── Loading Spinner ───────────────────────────────────────────────────────────

function LoadingScreen() {
  return (
    <div
      className="fixed inset-0 flex flex-col items-center justify-center gap-4"
      style={{ background: '#07071a' }}
      role="status"
      aria-label="Checking authentication…"
    >
      {/* Ambient glow orbs (match auth layout aesthetic) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute -top-40 -left-40 h-80 w-80 rounded-full opacity-20"
          style={{
            background: 'radial-gradient(circle, #7c3aed 0%, transparent 70%)',
            filter: 'blur(60px)',
          }}
        />
        <div
          className="absolute -bottom-40 -right-40 h-80 w-80 rounded-full opacity-15"
          style={{
            background: 'radial-gradient(circle, #a855f7 0%, transparent 70%)',
            filter: 'blur(80px)',
          }}
        />
      </div>

      {/* Logo mark */}
      <div
        className="relative mb-2 flex h-12 w-12 items-center justify-center rounded-2xl"
        style={{
          background: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
          boxShadow: '0 0 32px rgba(99,102,241,0.4)',
        }}
        aria-hidden="true"
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="white"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
        </svg>
      </div>

      {/* Spinner ring */}
      <div className="relative h-10 w-10" aria-hidden="true">
        {/* Track */}
        <div className="absolute inset-0 rounded-full border-2 border-white/[0.06]" />
        {/* Spinning arc */}
        <div
          className="absolute inset-0 animate-spin rounded-full border-2 border-transparent"
          style={{
            borderTopColor: '#6366f1',
            borderRightColor: 'rgba(99,102,241,0.3)',
            animationDuration: '700ms',
          }}
        />
      </div>

      {/* Label */}
      <p className="text-xs font-medium tracking-widest text-white/25 uppercase">
        Authenticating
      </p>
    </div>
  );
}

// ─── Guard Component ───────────────────────────────────────────────────────────

export default function AuthGuard({ children }: AuthGuardProps) {
  const router = useRouter();
  const isInitialized = useAuthStore((s) => s.isInitialized);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  useEffect(() => {
    // Only redirect after the boot check is done (avoids false redirects
    // for authenticated users whose token is being silently restored).
    if (isInitialized && !isAuthenticated) {
      router.replace('/register');
    }
  }, [isInitialized, isAuthenticated, router]);

  // State 1: still initialising — show loader, never render children
  if (!isInitialized) {
    return <LoadingScreen />;
  }

  // State 2: initialised but not authenticated — show loader while
  // the useEffect redirect is in-flight (prevents content flash)
  if (!isAuthenticated) {
    return <LoadingScreen />;
  }

  // State 3: authenticated — render protected content
  return <>{children}</>;
}
