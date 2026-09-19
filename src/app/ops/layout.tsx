'use client';

/**
 * MEDIMESH INDIA 2.0 — Operations Workspace Layout
 *
 * Phase 09: Admin + Research Operations
 */

import React from 'react';
import { ToastProvider } from '@/design-system/primitives/toast';
import { AuthProvider } from '@/features/user/auth';
import { Header } from '@/components/global/navigation';
import { Footer } from '@/components/global/footer';
import { OpsRoleProvider, useOpsRole } from './ops-context';
import { OpsHeader, OpsNav } from '@/features/admin-research/components';

function OpsShell({ children }: { children: React.ReactNode }) {
  const { activeRole, activeUserId, setRole } = useOpsRole();

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-surface,#faf8ff)] text-[var(--color-on-surface,#131b2e)]">
      <Header />
      <OpsHeader
        activeRole={activeRole}
        activeUserId={activeUserId}
        onRoleChange={setRole}
      />
      <OpsNav activeRole={activeRole} />
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {children}
      </main>
      <Footer />
    </div>
  );
}

export default function OpsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ToastProvider>
      <AuthProvider>
        <OpsRoleProvider>
          <OpsShell>{children}</OpsShell>
        </OpsRoleProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
