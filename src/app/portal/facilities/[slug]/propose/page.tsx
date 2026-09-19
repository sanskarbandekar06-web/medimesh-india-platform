'use client';

/**
 * MEDIMESH INDIA 2.0 — Propose Change Page
 *
 * Phase 08: Hospital Portal
 *
 * Route: /portal/facilities/[slug]/propose
 * Interface for authorized representatives to propose factual changes.
 */

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useAuth } from '@/features/user/auth';
import { hospitalPortalService } from '@/features/portal/services';
import type { ProposeChangeInput, FacilityDashboardView } from '@/features/portal/domain';
import { ProposalForm } from '@/features/portal/components/proposal-form.tsx';
import { ArrowLeftIcon } from '@/components/global/icons';

export default function ProposeChangePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const resolvedParams = use(params);
  const slug = resolvedParams.slug;

  const { user } = useAuth();
  const [data, setData] = useState<FacilityDashboardView | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      if (!user) return;
      try {
        setIsLoading(true);
        const dash = await hospitalPortalService.getFacilityDashboard(user.id, slug);
        setData(dash);
      } catch (err) {
        console.error('Failed to load propose change context:', err);
      } finally {
        setIsLoading(false);
      }
    }

    loadData();
  }, [user, slug]);

  if (isLoading || !data) {
    return (
      <div className="py-16 text-center">
        <div className="animate-spin w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full mx-auto mb-4" />
        <p className="text-xs text-[var(--color-text-secondary)]">Loading proposal editor...</p>
      </div>
    );
  }

  const { facility, hospitalProfile } = data;

  const handleProposalSubmit = async (input: ProposeChangeInput) => {
    if (!user) return;
    await hospitalPortalService.proposeFieldChange(user.id, input);
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6">
        <Link
          href={`/portal/facilities/${slug}`}
          className="inline-flex items-center gap-1 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] mb-3"
        >
          <ArrowLeftIcon className="w-3.5 h-3.5" />
          Back to Overview
        </Link>
      </div>

      <ProposalForm
        facilityId={facility.id}
        facilitySlug={slug}
        currentPublishedFacility={{
          operatingHours: facility.operatingHours,
          primaryPhone: facility.primaryPhone,
          emergencyPhone: facility.emergencyPhone,
          email: facility.email,
          websiteUrl: facility.websiteUrl,
          address: facility.address,
        }}
        currentPublishedProfile={hospitalProfile}
        onSubmit={handleProposalSubmit}
      />
    </div>
  );
}
