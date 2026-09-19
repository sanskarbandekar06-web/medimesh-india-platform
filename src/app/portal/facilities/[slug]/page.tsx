'use client';

/**
 * MEDIMESH INDIA 2.0 — Facility Workspace Overview
 *
 * Phase 08: Hospital Portal
 *
 * Route: /portal/facilities/[slug]
 * Shows current published facility profile, proposal metrics, and recent proposals.
 */

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useAuth } from '@/features/user/auth';
import { hospitalPortalService } from '@/features/portal/services';
import type { FacilityDashboardView, FacilityProposedChange } from '@/features/portal/domain';
import { ProposalCard } from '@/features/portal/components/proposal-card.tsx';
import { ShieldIcon, PlusIcon, ArrowRightIcon } from '@/components/global/icons';

export default function FacilityWorkspaceOverviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const resolvedParams = use(params);
  const slug = resolvedParams.slug;

  const { user } = useAuth();
  const [data, setData] = useState<FacilityDashboardView | null>(null);
  const [proposals, setProposals] = useState<FacilityProposedChange[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      if (!user) return;
      try {
        setIsLoading(true);
        const dash = await hospitalPortalService.getFacilityDashboard(user.id, slug);
        setData(dash);

        const list = await hospitalPortalService.listFacilityProposals(user.id, slug);
        setProposals(list);
      } catch (err) {
        console.error('Failed to load facility workspace data:', err);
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
        <p className="text-xs text-[var(--color-text-secondary)]">Loading workspace overview...</p>
      </div>
    );
  }

  const { facility, hospitalProfile, activeProposalsCount, needsInformationCount } = data;

  return (
    <div className="space-y-8">
      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl shadow-sm">
          <span className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
            Active Proposals
          </span>
          <p className="text-3xl font-extrabold text-[var(--color-text-primary)] mt-1">
            {activeProposalsCount}
          </p>
          <span className="text-[11px] text-[var(--color-text-secondary)] mt-1 block">
            Submitted or under documentation review
          </span>
        </div>

        <div className="p-5 bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl shadow-sm">
          <span className="text-xs font-semibold text-amber-800 uppercase tracking-wider">
            Clarification Requested
          </span>
          <p className="text-3xl font-extrabold text-amber-700 mt-1">
            {needsInformationCount}
          </p>
          <span className="text-[11px] text-[var(--color-text-secondary)] mt-1 block">
            Action required: more evidence requested
          </span>
        </div>

        <div className="p-5 bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl shadow-sm">
          <span className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
            Total Proposals
          </span>
          <p className="text-3xl font-extrabold text-[var(--color-text-primary)] mt-1">
            {proposals.length}
          </p>
          <span className="text-[11px] text-[var(--color-text-secondary)] mt-1 block">
            All-time proposals for this facility
          </span>
        </div>
      </div>

      {/* Current Published Information Snapshot */}
      <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--color-border-default)] mb-4">
          <div>
            <h2 className="text-lg font-bold text-[var(--color-text-primary)]">
              Current Published Healthcare Record
            </h2>
            <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
              Factual information currently visible to the public on MEDIMESH India.
            </p>
          </div>
          <Link
            href={`/portal/facilities/${slug}/propose`}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors self-start sm:self-auto"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            Propose Factual Change
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="space-y-3">
            <div>
              <span className="text-[var(--color-text-muted)] block font-medium">Operating Hours:</span>
              <span className="text-[var(--color-text-primary)] font-medium">
                {facility.operatingHours || 'Not published'}
              </span>
            </div>
            <div>
              <span className="text-[var(--color-text-muted)] block font-medium">Primary Phone:</span>
              <span className="text-[var(--color-text-primary)] font-medium">
                {facility.primaryPhone || 'Not published'}
              </span>
            </div>
            <div>
              <span className="text-[var(--color-text-muted)] block font-medium">Emergency Casualty Hotline:</span>
              <span className="text-[var(--color-text-primary)] font-medium">
                {facility.emergencyPhone || 'Not published'}
              </span>
            </div>
            <div>
              <span className="text-[var(--color-text-muted)] block font-medium">Official Website:</span>
              <span className="text-[var(--color-text-primary)] font-medium">
                {facility.websiteUrl || 'Not published'}
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <span className="text-[var(--color-text-muted)] block font-medium">Physical Address:</span>
              <span className="text-[var(--color-text-primary)] font-medium">
                {facility.address}, {facility.city}, {facility.state}
              </span>
            </div>
            {hospitalProfile && (
              <>
                <div>
                  <span className="text-[var(--color-text-muted)] block font-medium">Total Bed Capacity:</span>
                  <span className="text-[var(--color-text-primary)] font-medium">
                    {hospitalProfile.bedCapacityTotal} operational beds
                  </span>
                </div>
                <div>
                  <span className="text-[var(--color-text-muted)] block font-medium">ICU / Critical Care Capacity:</span>
                  <span className="text-[var(--color-text-primary)] font-medium">
                    {hospitalProfile.icuBedCapacity} critical care beds
                  </span>
                </div>
                <div>
                  <span className="text-[var(--color-text-muted)] block font-medium">Medical College Affiliation:</span>
                  <span className="text-[var(--color-text-primary)] font-medium">
                    {hospitalProfile.isMedicalCollege ? 'Yes' : 'No'}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Recent Proposals */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-[var(--color-text-primary)]">
            Change Proposals for this Facility
          </h2>
          {proposals.length > 3 && (
            <Link
              href={`/portal/facilities/${slug}/changes`}
              className="text-xs font-semibold text-teal-700 hover:underline flex items-center gap-1"
            >
              View all ({proposals.length})
              <ArrowRightIcon className="w-3 h-3" />
            </Link>
          )}
        </div>

        {proposals.length === 0 ? (
          <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-8 text-center">
            <ShieldIcon className="w-10 h-10 text-teal-700/50 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-[var(--color-text-primary)]">
              No Proposals Submitted Yet
            </h3>
            <p className="text-xs text-[var(--color-text-secondary)] mt-1 mb-4">
              You can submit factual updates regarding operational hours, emergency numbers, and bed capacities.
            </p>
            <Link
              href={`/portal/facilities/${slug}/propose`}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              Submit First Proposal
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {proposals.slice(0, 5).map((prop) => (
              <ProposalCard
                key={prop.id}
                proposal={prop}
                facilitySlug={slug}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
