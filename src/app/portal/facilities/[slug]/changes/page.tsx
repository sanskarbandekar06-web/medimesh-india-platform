'use client';

/**
 * MEDIMESH INDIA 2.0 — Change Proposals List
 *
 * Phase 08: Hospital Portal
 *
 * Route: /portal/facilities/[slug]/changes
 * Lists all historical and active change proposals with lifecycle filtering.
 */

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useAuth } from '@/features/user/auth';
import { hospitalPortalService } from '@/features/portal/services';
import type { FacilityProposedChange } from '@/features/portal/domain';
import { ProposalCard } from '@/features/portal/components/proposal-card.tsx';
import { PlusIcon, ShieldIcon } from '@/components/global/icons';

type FilterTab = 'ALL' | 'ACTIVE' | 'NEEDS_INFORMATION' | 'RESOLVED';

export default function ChangeProposalsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const resolvedParams = use(params);
  const slug = resolvedParams.slug;

  const { user } = useAuth();
  const [proposals, setProposals] = useState<FacilityProposedChange[]>([]);
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadProposals() {
      if (!user) return;
      try {
        setIsLoading(true);
        const list = await hospitalPortalService.listFacilityProposals(user.id, slug);
        setProposals(list);
      } catch (err) {
        console.error('Failed to load proposals:', err);
      } finally {
        setIsLoading(false);
      }
    }

    loadProposals();
  }, [user, slug]);

  if (isLoading) {
    return (
      <div className="py-16 text-center">
        <div className="animate-spin w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full mx-auto mb-4" />
        <p className="text-xs text-[var(--color-text-secondary)]">Loading proposal records...</p>
      </div>
    );
  }

  const filteredProposals = proposals.filter((p) => {
    if (activeTab === 'ACTIVE') {
      return ['SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION'].includes(p.status);
    }
    if (activeTab === 'NEEDS_INFORMATION') {
      return p.status === 'NEEDS_INFORMATION';
    }
    if (activeTab === 'RESOLVED') {
      return ['ACCEPTED', 'REJECTED', 'UNABLE_TO_VERIFY'].includes(p.status);
    }
    return true;
  });

  const needsInfoCount = proposals.filter((p) => p.status === 'NEEDS_INFORMATION').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text-primary)]">
            Change Proposals
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)] mt-1">
            Track submitted, under-review, and resolved factual change proposals.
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

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--color-border-default)] pb-2 overflow-x-auto text-xs">
        <button
          onClick={() => setActiveTab('ALL')}
          className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors ${
            activeTab === 'ALL'
              ? 'bg-teal-50 text-teal-900 border border-teal-200'
              : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
          }`}
        >
          All ({proposals.length})
        </button>
        <button
          onClick={() => setActiveTab('ACTIVE')}
          className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors ${
            activeTab === 'ACTIVE'
              ? 'bg-teal-50 text-teal-900 border border-teal-200'
              : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
          }`}
        >
          Active
        </button>
        <button
          onClick={() => setActiveTab('NEEDS_INFORMATION')}
          className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 ${
            activeTab === 'NEEDS_INFORMATION'
              ? 'bg-amber-100 text-amber-900 border border-amber-300'
              : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
          }`}
        >
          Clarification Requested
          {needsInfoCount > 0 && (
            <span className="w-4 h-4 rounded-full bg-amber-600 text-white text-[10px] flex items-center justify-center font-bold">
              {needsInfoCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('RESOLVED')}
          className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors ${
            activeTab === 'RESOLVED'
              ? 'bg-teal-50 text-teal-900 border border-teal-200'
              : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
          }`}
        >
          Resolved
        </button>
      </div>

      {/* Proposals List */}
      {filteredProposals.length === 0 ? (
        <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-12 text-center">
          <ShieldIcon className="w-10 h-10 text-teal-700/50 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-[var(--color-text-primary)]">
            No Proposals Found
          </h3>
          <p className="text-xs text-[var(--color-text-secondary)] mt-1">
            No proposal records match the selected filter.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredProposals.map((prop) => (
            <ProposalCard
              key={prop.id}
              proposal={prop}
              facilitySlug={slug}
            />
          ))}
        </div>
      )}
    </div>
  );
}
