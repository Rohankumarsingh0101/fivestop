/**
 * @file src/app/page.tsx
 * @description Landing page — redirects to login in Module 5.
 * Will become the marketing landing page in a later module.
 */

import { redirect } from 'next/navigation';

export default function HomePage() {
  redirect('/login');
}
