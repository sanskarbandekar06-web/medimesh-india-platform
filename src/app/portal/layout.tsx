'use client';

/**
 * MEDIMESH INDIA 2.0 — Hospital Portal Layout
 *
 * Phase 08: Hospital Portal
 *
 * Wraps all portal pages with ToastProvider, AuthProvider, Header, and Footer.
 */

import React from 'react';
import { ToastProvider } from '@/design-system/primitives/toast';
import { AuthProvider } from '@/features/user/auth';
import { Header } from '@/components/global/navigation';
import { Footer } from '@/components/global/footer';

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ToastProvider>
      <AuthProvider>
        <div className="min-h-screen flex flex-col bg-[var(--color-surface,#faf8ff)] text-[var(--color-on-surface,#131b2e)]">
          <Header />
          <main className="flex-1 w-full">
            {children}
          </main>
          <Footer />
        </div>
      </AuthProvider>
    </ToastProvider>
  );
}
