'use client';

/**
 * @file src/app/(dashboard)/dashboard/page.tsx
 * @description Main dashboard page — rendered inside the protected DashboardLayout.
 *
 * Displays:
 *  - Personalized welcome header with user name + role badge
 *  - Quick-stats row (all zero / coming soon — ready for Module 8 data)
 *  - Activity feed placeholder card
 *  - Quick-action cards
 *
 * All data comes from the Zustand auth store (user object).
 * Real metric data will be wired in later feature modules.
 */

import { useAuthStore } from '@/store/auth.store';

// ─── Stat Card ─────────────────────────────────────────────────────────────────

interface StatCardProps {
  label: string;
  value: string;
  change?: string;
  positive?: boolean;
  icon: React.ReactNode;
  accent: string; // gradient CSS string
}

function StatCard({ label, value, change, positive, icon, accent }: StatCardProps) {
  return (
    <div
      className="group relative overflow-hidden rounded-2xl p-5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg"
      style={{
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.07)',
      }}
    >
      {/* Glow on hover */}
      <div
        className="absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 rounded-2xl"
        style={{ background: `radial-gradient(circle at 50% 0%, ${accent}15 0%, transparent 70%)` }}
        aria-hidden="true"
      />

      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-white/30 uppercase tracking-wider">{label}</p>
          <p className="mt-2 text-2xl font-bold text-white">{value}</p>
          {change && (
            <p className={`mt-1 flex items-center gap-1 text-xs font-medium ${positive ? 'text-emerald-400' : 'text-red-400'}`}>
              <svg className="h-3 w-3" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
                {positive
                  ? <path d="M6 2l4 5H2l4-5z" />
                  : <path d="M6 10L2 5h8l-4 5z" />}
              </svg>
              {change}
            </p>
          )}
        </div>
        <div
          className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl"
          style={{ background: `${accent}20`, color: accent }}
          aria-hidden="true"
        >
          {icon}
        </div>
      </div>
    </div>
  );
}

// ─── Quick Action Card ─────────────────────────────────────────────────────────

interface ActionCardProps {
  title: string;
  description: string;
  cta: string;
  accent: string;
  icon: React.ReactNode;
}

function ActionCard({ title, description, cta, accent, icon }: ActionCardProps) {
  return (
    <div
      className="group relative flex flex-col overflow-hidden rounded-2xl p-5 transition-all duration-300 hover:-translate-y-0.5"
      style={{
        background: 'rgba(255,255,255,0.025)',
        border: '1px solid rgba(255,255,255,0.07)',
      }}
    >
      <div
        className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl"
        style={{ background: `${accent}15`, color: accent }}
        aria-hidden="true"
      >
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-white/80">{title}</h3>
      <p className="mt-1 flex-1 text-xs leading-relaxed text-white/35">{description}</p>
      <button
        type="button"
        disabled
        className="mt-4 flex items-center gap-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed"
        style={{ color: accent }}
      >
        {cta}
        <svg className="h-3 w-3" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M1.5 6a.5.5 0 01.5-.5h6.293L6.146 3.354a.5.5 0 11.708-.708l3 3a.5.5 0 010 .708l-3 3a.5.5 0 01-.708-.708L8.293 6.5H2a.5.5 0 01-.5-.5z" />
        </svg>
        <span className="ml-1 rounded-md border border-white/10 px-1.5 py-0.5 text-[10px] text-white/20">Coming soon</span>
      </button>
    </div>
  );
}

// ─── Activity Row ──────────────────────────────────────────────────────────────

function ActivityRow({ time, label, sub }: { time: string; label: string; sub: string }) {
  return (
    <div className="flex items-center gap-4 py-3">
      <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-white/[0.04]" aria-hidden="true">
        <div className="h-2 w-2 rounded-full bg-indigo-500" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white/70">{label}</p>
        <p className="text-xs text-white/30">{sub}</p>
      </div>
      <time className="flex-shrink-0 text-xs text-white/25">{time}</time>
    </div>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);

  // Greeting based on time of day
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const stats: StatCardProps[] = [
    {
      label: 'Total Projects',
      value: '0',
      change: 'No data yet',
      positive: true,
      accent: '#6366f1',
      icon: (
        <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
          <path d="M7 3a1 1 0 000 2h6a1 1 0 100-2H7zM4 7a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z" />
        </svg>
      ),
    },
    {
      label: 'API Requests',
      value: '0',
      change: 'No data yet',
      positive: true,
      accent: '#a855f7',
      icon: (
        <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M12.316 3.051a1 1 0 01.633 1.265l-4 12a1 1 0 11-1.898-.632l4-12a1 1 0 011.265-.633zM5.707 6.293a1 1 0 010 1.414L3.414 10l2.293 2.293a1 1 0 11-1.414 1.414l-3-3a1 1 0 010-1.414l3-3a1 1 0 011.414 0zm8.586 0a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 11-1.414-1.414L16.586 10l-2.293-2.293a1 1 0 010-1.414z" />
        </svg>
      ),
    },
    {
      label: 'Storage Used',
      value: '0 MB',
      change: '0% of quota',
      positive: true,
      accent: '#ec4899',
      icon: (
        <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
          <path d="M5.5 16a3.5 3.5 0 01-.369-6.98 4 4 0 117.753-1.977A4.5 4.5 0 1113.5 16h-8z" />
        </svg>
      ),
    },
    {
      label: 'Team Members',
      value: '1',
      accent: '#10b981',
      icon: (
        <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
          <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3zM6 8a2 2 0 11-4 0 2 2 0 014 0zM16 18v-3a5.972 5.972 0 00-.75-2.906A3.005 3.005 0 0119 15v3h-3zM4.75 12.094A5.973 5.973 0 004 15v3H1v-3a3 3 0 013.75-2.906z" />
        </svg>
      ),
    },
  ];

  const actions: ActionCardProps[] = [
    {
      title: 'Create a Project',
      description: 'Set up your first Anti-Gravity project with full API access and dashboard metrics.',
      cta: 'New project',
      accent: '#6366f1',
      icon: (
        <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" />
        </svg>
      ),
    },
    {
      title: 'Invite Team',
      description: 'Collaborate by inviting teammates. Manage roles and permissions per project.',
      cta: 'Send invites',
      accent: '#a855f7',
      icon: (
        <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
          <path d="M8 9a3 3 0 100-6 3 3 0 000 6zM8 11a6 6 0 016 6H2a6 6 0 016-6zM16 7a1 1 0 10-2 0v1h-1a1 1 0 100 2h1v1a1 1 0 102 0v-1h1a1 1 0 100-2h-1V7z" />
        </svg>
      ),
    },
    {
      title: 'Connect API',
      description: 'Generate API keys and integrate Anti-Gravity into your existing workflow.',
      cta: 'View API docs',
      accent: '#10b981',
      icon: (
        <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M12.316 3.051a1 1 0 01.633 1.265l-4 12a1 1 0 11-1.898-.632l4-12a1 1 0 011.265-.633zM5.707 6.293a1 1 0 010 1.414L3.414 10l2.293 2.293a1 1 0 11-1.414 1.414l-3-3a1 1 0 010-1.414l3-3a1 1 0 011.414 0zm8.586 0a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 11-1.414-1.414L16.586 10l-2.293-2.293a1 1 0 010-1.414z" />
        </svg>
      ),
    },
  ];

  const recentActivity = [
    { time: 'just now', label: 'Account created', sub: `Welcome, ${user?.name ?? 'there'}! Your workspace is ready.` },
    { time: '—', label: 'No other activity', sub: 'Actions you take will appear here.' },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">

      {/* ── Welcome header ────────────────────────────────────────────────── */}
      <header className="mb-8">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">
              {greeting},{' '}
              <span
                className="bg-clip-text text-transparent"
                style={{ backgroundImage: 'linear-gradient(90deg, #818cf8, #c084fc)' }}
              >
                {user?.name?.split(' ')[0] ?? 'there'}
              </span>{' '}
              👋
            </h1>
            <p className="mt-1 text-sm text-white/35">
              Here&apos;s what&apos;s happening in your workspace today.
            </p>
          </div>

          {/* Account status badge */}
          <div
            className="mt-3 flex items-center gap-2 self-start rounded-full px-3 py-1.5 sm:mt-0"
            style={{ background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.2)' }}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-pulse" aria-hidden="true" />
            <span className="text-xs font-medium text-indigo-400">
              {user?.role === 'admin' ? 'Administrator' : 'Free plan'}
            </span>
          </div>
        </div>
      </header>

      {/* ── Stats grid ───────────────────────────────────────────────────── */}
      <section aria-label="Overview statistics">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {stats.map((stat) => (
            <StatCard key={stat.label} {...stat} />
          ))}
        </div>
      </section>

      {/* ── Main content grid ─────────────────────────────────────────────── */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">

        {/* Activity feed — takes 1 col on lg */}
        <section
          aria-label="Recent activity"
          className="rounded-2xl p-5 lg:col-span-1"
          style={{
            background: 'rgba(255,255,255,0.025)',
            border: '1px solid rgba(255,255,255,0.07)',
          }}
        >
          <h2 className="mb-1 text-sm font-semibold text-white/70">Recent Activity</h2>
          <p className="mb-4 text-xs text-white/25">Your latest workspace events</p>
          <div className="divide-y divide-white/[0.05]">
            {recentActivity.map((item) => (
              <ActivityRow key={item.label} {...item} />
            ))}
          </div>
        </section>

        {/* Quick-start guide — takes 2 cols on lg */}
        <section aria-label="Quick start actions" className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white/70">Quick Start</h2>
              <p className="text-xs text-white/25">Get the most out of Anti-Gravity</p>
            </div>
            {/* Progress indicator */}
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full"
                  style={{ width: '33%', background: 'linear-gradient(90deg, #6366f1, #a855f7)' }}
                  role="progressbar"
                  aria-valuenow={33}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Setup progress 33%"
                />
              </div>
              <span className="text-xs text-white/25">1 / 3</span>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {actions.map((action) => (
              <ActionCard key={action.title} {...action} />
            ))}
          </div>
        </section>
      </div>

      {/* ── Account info card ─────────────────────────────────────────────── */}
      <section
        aria-label="Account information"
        className="mt-6 rounded-2xl p-5"
        style={{
          background: 'rgba(255,255,255,0.02)',
          border: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <h2 className="mb-4 text-sm font-semibold text-white/50">Account Details</h2>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-3">
          {[
            { label: 'Full name', value: user?.name ?? '—' },
            { label: 'Email address', value: user?.email ?? '—' },
            { label: 'Account role', value: user?.role ?? '—' },
            { label: 'Email verified', value: user?.isEmailVerified ? 'Yes' : 'Pending verification' },
            { label: 'Member since', value: user?.createdAt ? new Date(user.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '—' },
            { label: 'User ID', value: user?.id ? `${user.id.slice(0, 8)}…` : '—' },
          ].map(({ label, value }) => (
            <div key={label}>
              <dt className="text-[11px] font-medium uppercase tracking-wider text-white/25">{label}</dt>
              <dd className="mt-0.5 text-sm font-medium text-white/60 truncate">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
