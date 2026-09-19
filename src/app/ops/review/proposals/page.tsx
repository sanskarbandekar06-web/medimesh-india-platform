'use client';

/**
 * MEDIMESH INDIA 2.0 — Hospital Change Proposals Queue
 *
 * Phase 09: Admin + Research Operations
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useOpsRole } from '../../ops-context';
import { syntheticFacilityProposalRepository } from '@/features/portal/repositories/synthetic-portal-repository.ts';
import type { FacilityProposedChange } from '@/features/portal/domain/index.ts';
import { QueueCard } from '@/features/admin-research/components';

export default function ProposalsQueuePage() {
  const { activeRole } = useOpsRole();
  const [proposals, setProposals] = useState<FacilityProposedChange[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'SUBMITTED' | 'UNDER_REVIEW' | 'NEEDS_INFORMATION' | 'APPROVED' | 'ACCEPTED' | 'REJECTED'>('ALL');

  useEffect(() => {
    syntheticFacilityProposalRepository.listByFacility('hosp-001').then((list1) => {
      syntheticFacilityProposalRepository.listByFacility('hosp-002').then((list2) => {
        const map = new Map<string, FacilityProposedChange>();
        [...list1, ...list2].forEach((p) => map.set(p.id, p));
        setProposals(Array.from(map.values()));
      });
    });
  }, []);

  if (activeRole !== 'REVIEWER' && activeRole !== 'ADMIN') {
    return (
      <div className="p-8 text-center bg-rose-50 border border-rose-200 rounded-xl space-y-3">
        <h2 className="text-base font-bold text-rose-900">Access Restricted</h2>
        <p className="text-xs text-rose-800">
          Proposal review is restricted to the <code>REVIEWER</code> or <code>ADMIN</code> role.
        </p>
      </div>
    );
  }

  const filtered = filter === 'ALL'
    ? proposals
    : proposals.filter((p) => p.status === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[var(--color-border-default)] pb-4">
        <div>
          <Link href="/ops/review" className="text-xs text-teal-700 hover:underline font-medium inline-block mb-1">
            ← Back to Review Hub
          </Link>
          <h1 className="text-xl font-bold text-[var(--color-text-primary)]">
            Hospital Change Proposals Queue
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
            Examine factual profile change proposals submitted by verified hospital representatives.
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <span className="text-[var(--color-text-muted)] font-medium">Status Filter:</span>
        {(['ALL', 'SUBMITTED', 'NEEDS_INFORMATION', 'APPROVED', 'ACCEPTED', 'REJECTED'] as const).map((st) => (
          <button
            key={st}
            onClick={() => setFilter(st)}
            className={`px-3 py-1 rounded-md font-medium transition-colors ${
              filter === st
                ? 'bg-sky-700 text-white shadow-xs'
                : 'bg-[var(--color-surface-sunken)] text-[var(--color-text-secondary)] hover:bg-[var(--color-border-default)]'
            }`}
          >
            {st} ({st === 'ALL' ? proposals.length : proposals.filter((p) => p.status === st).length})
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center border border-dashed border-[var(--color-border-default)] rounded-xl bg-[var(--color-surface-elevated)]">
          <p className="text-xs text-[var(--color-text-muted)]">
            No proposals found matching status {filter}.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((prop) => (
            <QueueCard
              key={prop.id}
              id={prop.id}
              queueType="PROPOSAL"
              title={`Update ${prop.targetField}`}
              subtitle={`Facility: ${prop.facilityId} • Proposed: ${prop.proposedValue}`}
              targetEntityType={prop.targetEntityType}
              targetEntityId={prop.targetEntityId}
              status={prop.status}
              submitterId={prop.userId}
              timestamp={prop.submittedAt}
              href={`/ops/review/proposals/${prop.id}`}
              changeSummary={prop.changeReason}
            />
          ))}
        </div>
      )}
    </div>
  );
}
