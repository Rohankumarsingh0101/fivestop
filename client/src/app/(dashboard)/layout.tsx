'use client';

/**
 * @file src/app/(dashboard)/layout.tsx
 * @description Protected dashboard layout shell.
 *
 * Wraps all dashboard routes in <AuthGuard> — unauthenticated visitors
 * are bounced to /register before any dashboard content renders.
 *
 * Layout structure:
 *  ┌─────────────────────────────────────────────┐
 *  │  TopNav (fixed, 64px)                        │
 *  │  ┌──────────────────────────────────────┐   │
 *  │  │  Logo   Nav Links   ...   User Menu  │   │
 *  │  └──────────────────────────────────────┘   │
 *  ├─────────────────────────────────────────────┤
 *  │  <main> (pt-16 to clear nav, flex-1)        │
 *  │    {children}                                │
 *  └─────────────────────────────────────────────┘
 *
 * Design: consistent with the auth pages — dark `#07071a` base,
 * indigo-purple gradient accents, glassmorphism surfaces.
 */

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import AuthGuard from '@/components/guards/AuthGuard';
import { useAuth } from '@/hooks/useAuth';

// ─── Avatar Helper ─────────────────────────────────────────────────────────────

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

// ─── Nav Link definition ───────────────────────────────────────────────────────

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    href: '/dashboard',
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" />
      </svg>
    ),
  },
  {
    label: 'Projects',
    href: '/dashboard/projects',
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path d="M7 3a1 1 0 000 2h6a1 1 0 100-2H7zM4 7a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z" />
      </svg>
    ),
  },
  {
    label: 'Analytics',
    href: '/dashboard/analytics',
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
      </svg>
    ),
  },
  {
    label: 'Settings',
    href: '/dashboard/settings',
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" />
      </svg>
    ),
  },
];

// ─── Top Navigation Bar ────────────────────────────────────────────────────────

function TopNav() {
  const { user, logout, isLoading } = useAuth();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Close menu on route change
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  return (
    <header
      className="fixed top-0 left-0 right-0 z-50 flex h-16 items-center px-4 sm:px-6"
      style={{
        background: 'rgba(7, 7, 26, 0.8)',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
      }}
    >
      {/* ── Logo ───────────────────────────────────────────────────────────── */}
      <Link
        href="/dashboard"
        className="mr-8 flex items-center gap-2.5 transition-opacity hover:opacity-80"
        aria-label="Anti-Gravity — home"
      >
        <div
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ background: 'linear-gradient(135deg, #6366f1, #a855f7)' }}
          aria-hidden="true"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="white"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
          </svg>
        </div>
        <span className="hidden text-sm font-semibold tracking-tight text-white sm:block">
          Anti-Gravity
        </span>
      </Link>

      {/* ── Nav Links ──────────────────────────────────────────────────────── */}
      <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
        {NAV_ITEMS.map(({ label, href, icon }) => {
          const isActive = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={isActive ? 'page' : undefined}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-indigo-500/10 text-indigo-400'
                  : 'text-white/40 hover:bg-white/[0.04] hover:text-white/70'
              }`}
            >
              {icon}
              {label}
            </Link>
          );
        })}
      </nav>

      {/* ── Right side spacer + user menu ─────────────────────────────────── */}
      <div className="ml-auto flex items-center gap-3">

        {/* Notification bell (visual only) */}
        <button
          type="button"
          aria-label="Notifications"
          className="relative hidden h-9 w-9 items-center justify-center rounded-lg text-white/30 transition-all hover:bg-white/[0.06] hover:text-white/60 sm:flex"
        >
          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zM10 18a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
          </svg>
          {/* Unread dot */}
          <span
            className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-indigo-500"
            aria-hidden="true"
          />
        </button>

        {/* ── User Menu ────────────────────────────────────────────────────── */}
        <div className="relative" ref={menuRef}>
          <button
            id="user-menu-btn"
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Open user menu"
            className="flex items-center gap-2.5 rounded-xl p-1 pr-3 transition-all duration-200 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            {/* Avatar */}
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold text-white"
              style={{ background: 'linear-gradient(135deg, #6366f1, #a855f7)' }}
              aria-hidden="true"
            >
              {user?.name ? getInitials(user.name) : '?'}
            </div>
            {/* Name (hidden on mobile) */}
            <div className="hidden flex-col items-start text-left sm:flex">
              <span className="text-xs font-semibold leading-tight text-white/80">
                {user?.name ?? '—'}
              </span>
              <span className="text-[10px] leading-tight text-white/30">
                {user?.role ?? 'user'}
              </span>
            </div>
            {/* Chevron */}
            <svg
              className={`hidden h-3 w-3 text-white/30 transition-transform duration-200 sm:block ${menuOpen ? 'rotate-180' : ''}`}
              viewBox="0 0 12 12"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          {/* Dropdown */}
          {menuOpen && (
            <div
              role="menu"
              aria-labelledby="user-menu-btn"
              className="absolute right-0 top-full mt-2 w-56 overflow-hidden rounded-2xl py-1"
              style={{
                background: 'rgba(15,15,35,0.95)',
                border: '1px solid rgba(255,255,255,0.08)',
                backdropFilter: 'blur(20px)',
                boxShadow: '0 20px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.04) inset',
              }}
            >
              {/* User info header */}
              <div className="border-b border-white/[0.06] px-4 py-3">
                <p className="text-xs font-semibold text-white/80 truncate">{user?.name}</p>
                <p className="mt-0.5 text-[11px] text-white/30 truncate">{user?.email}</p>
              </div>

              {/* Menu items */}
              <div className="py-1">
                {[
                  { label: 'Profile', icon: <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" /></svg> },
                  { label: 'Settings', icon: <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" /></svg> },
                ].map(({ label, icon }) => (
                  <button
                    key={label}
                    type="button"
                    role="menuitem"
                    disabled
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-white/40 transition-colors hover:bg-white/[0.04] hover:text-white/60 disabled:cursor-not-allowed"
                  >
                    <span className="text-white/20">{icon}</span>
                    {label}
                    <span className="ml-auto rounded-md border border-white/[0.08] px-1.5 py-0.5 text-[10px] text-white/20">Soon</span>
                  </button>
                ))}
              </div>

              {/* Divider + Logout */}
              <div className="border-t border-white/[0.06] py-1">
                <button
                  type="button"
                  role="menuitem"
                  id="logout-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    logout();
                  }}
                  disabled={isLoading}
                  aria-busy={isLoading}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-red-400/80 transition-colors hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  ) : (
                    <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path fillRule="evenodd" d="M3 3a1 1 0 00-1 1v12a1 1 0 102 0V4a1 1 0 00-1-1zm10.293 9.293a1 1 0 001.414 1.414l3-3a1 1 0 000-1.414l-3-3a1 1 0 10-1.414 1.414L14.586 9H7a1 1 0 100 2h7.586l-1.293 1.293z" />
                    </svg>
                  )}
                  {isLoading ? 'Signing out…' : 'Sign out'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

// ─── Layout ────────────────────────────────────────────────────────────────────

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard>
      <div
        className="min-h-screen"
        style={{ background: '#07071a' }}
      >
        {/* Subtle ambient glow — doesn't interfere with content */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
          <div
            className="absolute -top-80 -left-80 h-[600px] w-[600px] rounded-full opacity-[0.07]"
            style={{
              background: 'radial-gradient(circle, #6366f1 0%, transparent 65%)',
              filter: 'blur(80px)',
            }}
          />
          <div
            className="absolute -bottom-80 -right-80 h-[500px] w-[500px] rounded-full opacity-[0.05]"
            style={{
              background: 'radial-gradient(circle, #a855f7 0%, transparent 65%)',
              filter: 'blur(100px)',
            }}
          />
        </div>

        {/* Top navigation */}
        <TopNav />

        {/* Main content — offset by nav height */}
        <main className="relative pt-16" id="main-content">
          {children}
        </main>
      </div>
    </AuthGuard>
  );
}
