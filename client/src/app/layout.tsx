/**
 * @file src/app/layout.tsx
 * @description Root layout — wraps every page. Sets up metadata, fonts, and global providers.
 *
 * AuthInitializer is a Client Component that runs a silent token refresh on
 * page reload, restoring the authenticated session from the HTTP-only cookie.
 * It must wrap all children so any page can access the restored auth state.
 */

import type { Metadata } from 'next';
import AuthInitializer from '@/components/auth/AuthInitializer';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Anti-Gravity',
    template: '%s | Anti-Gravity',
  },
  description: 'The next-generation platform for breaking limits.',
  keywords: ['anti-gravity', 'platform', 'dashboard'],
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName: 'Anti-Gravity',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head />
      <body className="antialiased">
        <AuthInitializer>{children}</AuthInitializer>
      </body>
    </html>
  );
}
