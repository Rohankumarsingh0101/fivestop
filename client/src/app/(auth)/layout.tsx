/**
 * @file src/app/(auth)/layout.tsx
 * @description Shared layout for all authentication pages (login, register).
 *
 * Visual design:
 *  - Deep dark background (#07071a) with two animated gradient orbs.
 *  - Centred glass card with frosted blur effect.
 *  - Animated logo mark at the top of the card.
 *  - Orbs are purely decorative — hidden from screen readers (aria-hidden).
 *
 * This is a Server Component (no 'use client') — it wraps client form pages.
 */

import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: {
    default: 'Authentication',
    template: '%s | Anti-Gravity',
  },
  description: 'Sign in or create your Anti-Gravity account.',
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#07071a] flex items-center justify-center p-4">

      {/* ── Decorative Background Orbs ─────────────────────────────────────── */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Violet orb — top-left */}
        <div
          className="orb-1 absolute -top-40 -left-40 h-[600px] w-[600px] rounded-full opacity-20"
          style={{
            background: 'radial-gradient(circle, #6366f1 0%, #4f46e5 40%, transparent 70%)',
            filter: 'blur(60px)',
          }}
        />
        {/* Purple orb — bottom-right */}
        <div
          className="orb-2 absolute -bottom-40 -right-40 h-[500px] w-[500px] rounded-full opacity-15"
          style={{
            background: 'radial-gradient(circle, #a855f7 0%, #7c3aed 40%, transparent 70%)',
            filter: 'blur(80px)',
          }}
        />
        {/* Subtle cyan accent — center */}
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[300px] w-[300px] rounded-full opacity-5"
          style={{
            background: 'radial-gradient(circle, #38bdf8 0%, transparent 70%)',
            filter: 'blur(40px)',
          }}
        />
      </div>

      {/* ── Subtle grid overlay ────────────────────────────────────────────── */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.02]"
        style={{
          backgroundImage: `
            linear-gradient(rgba(99,102,241,0.5) 1px, transparent 1px),
            linear-gradient(90deg, rgba(99,102,241,0.5) 1px, transparent 1px)
          `,
          backgroundSize: '60px 60px',
        }}
      />

      {/* ── Auth Card ──────────────────────────────────────────────────────── */}
      <div className="animate-fade-up relative z-10 w-full max-w-md">

        {/* Logo / Brand mark */}
        <div className="mb-8 flex flex-col items-center gap-3">
          <Link href="/" className="group flex items-center gap-3" aria-label="Back to home">
            {/* Hexagonal logo mark */}
            <div className="relative flex h-12 w-12 items-center justify-center">
              {/* Spinning outer ring */}
              <div
                className="absolute inset-0 rounded-xl opacity-60 group-hover:opacity-100 transition-opacity duration-300"
                style={{
                  background: 'linear-gradient(135deg, #6366f1, #a855f7)',
                  padding: '1.5px',
                  borderRadius: '14px',
                }}
              >
                <div className="h-full w-full rounded-[13px] bg-[#07071a]" />
              </div>
              {/* Inner icon */}
              <svg
                className="relative z-10 h-6 w-6"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M12 2L3 7v10l9 5 9-5V7L12 2z"
                  stroke="url(#logo-grad)"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                  fill="none"
                />
                <path
                  d="M12 2v20M3 7l9 5 9-5"
                  stroke="url(#logo-grad)"
                  strokeWidth="1.5"
                  opacity="0.5"
                />
                <defs>
                  <linearGradient id="logo-grad" x1="3" y1="2" x2="21" y2="22" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#6366f1" />
                    <stop offset="1" stopColor="#a855f7" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <span
              className="text-xl font-semibold tracking-tight"
              style={{
                background: 'linear-gradient(135deg, #e2e8f0 0%, #94a3b8 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              Anti-Gravity
            </span>
          </Link>
        </div>

        {/* Glass card */}
        <div
          className="relative rounded-2xl p-8 shadow-2xl"
          style={{
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.06)',
          }}
        >
          {/* Top highlight line */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px rounded-t-2xl"
            style={{
              background: 'linear-gradient(90deg, transparent 0%, rgba(99,102,241,0.6) 40%, rgba(168,85,247,0.6) 60%, transparent 100%)',
            }}
          />

          {children}
        </div>

        {/* Footer note */}
        <p className="mt-6 text-center text-xs text-white/30">
          Protected by industry-standard JWT authentication
        </p>
      </div>
    </div>
  );
}
