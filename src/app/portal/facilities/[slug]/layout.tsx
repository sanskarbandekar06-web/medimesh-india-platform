'use client';

/**
 * MEDIMESH INDIA 2.0 — Facility Workspace Layout
 *
 * Phase 08: Hospital Portal
 *
 * Enforces institutional authorization for all /portal/facilities/[slug]/* routes.
 * Resolves authenticated user -> representation -> facility.
 */

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useAuth } from '@/features/user/auth';
import { hospitalPortalService } from '@/features/portal/services';
import type { FacilityDashboardView } from '@/features/portal/domain';
import { PortalHeader } from '@/features/portal/components/portal-header.tsx';
import { PortalNav } from '@/features/portal/components/portal-nav.tsx';
import { ShieldIcon, ArrowLeftIcon } from '@/components/global/icons';

export default function FacilityWorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const resolvedParams = use(params);
  const slug = resolvedParams.slug;

  const { user, isAuthenticated, isLoading } = useAuth();

  const [dashboardData, setDashboardData] = useState<FacilityDashboardView | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(true);

  useEffect(() => {
    async function verifyAccessAndLoad() {
      if (!isAuthenticated || !user) {
        setIsVerifying(false);
        setAuthError('Authentication required: Please sign in with an authorized representative account.');
        return;
      }

      try {
        setIsVerifying(true);
        setAuthError(null);

        // Hospital portal service asserts access internally and resolves dashboard view
        const data = await hospitalPortalService.getFacilityDashboard(user.id, slug);
        setDashboardData(data);
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Access Denied: You do not have approved institutional representation for this facility.';
        setAuthError(msg);
      } finally {
        setIsVerifying(false);
      }
    }

    if (!isLoading) {
      verifyAccessAndLoad();
    }
  }, [isLoading, isAuthenticated, user, slug]);

  if (isLoading || isVerifying) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <div className="animate-spin w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full mx-auto mb-4" />
        <p className="text-xs text-[var(--color-text-secondary)]">Verifying institutional workspace credentials...</p>
      </div>
    );
  }

  if (authError || !dashboardData) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <div className="bg-[var(--color-surface-elevated)] border border-red-200 rounded-xl p-8 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-red-50 text-red-700 flex items-center justify-center mx-auto mb-4 border border-red-200">
            <ShieldIcon className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-[var(--color-text-primary)]">
            Institutional Access Denied
          </h2>
          <p className="text-xs text-[var(--color-text-secondary)] mt-2 mb-6">
            {authError || 'You do not hold an approved representation credential for this facility workspace.'}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/portal"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors"
            >
              <ArrowLeftIcon className="w-3.5 h-3.5" />
              Return to Portal Gateway
            </Link>
            <Link
              href="/portal/access"
              className="px-4 py-2 text-xs font-medium text-[var(--color-text-primary)] border border-[var(--color-border-default)] rounded-md hover:bg-[var(--color-surface-container)] transition-colors"
            >
              Apply for Representation
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { facility, representative } = dashboardData;

  return (
    <div className="min-h-screen flex flex-col">
      <PortalHeader
        facilityName={facility.name}
        facilityCategory={facility.category}
        city={facility.city}
        state={facility.state}
        verificationState={facility.verificationState}
        representativeDesignation={representative.officialDesignation}
        department={representative.department}
      />
      <PortalNav slug={facility.slug} />
      <div className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </div>
    </div>
  );
}
