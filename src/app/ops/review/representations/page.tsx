'use client';

/**
 * MEDIMESH INDIA 2.0 — Facility Representations Review Queue
 *
 * Phase 09: Admin + Research Operations
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useOpsRole } from '../../ops-context';
import { reviewerOperationsService } from '@/features/admin-research/services/reviewer-operations-service.ts';
import { syntheticFacilityRepresentativeRepository } from '@/features/portal/repositories/synthetic-portal-repository.ts';
import type { FacilityRepresentative } from '@/features/portal/domain/index.ts';
import { QueueCard } from '@/features/admin-research/components';

export default function RepresentationsQueuePage() {
  const { activeRole, activeUserId } = useOpsRole();
  const [representations, setRepresentations] = useState<FacilityRepresentative[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'REQUESTED' | 'APPROVED' | 'REJECTED'>('REQUESTED');

  useEffect(() => {
    reviewerOperationsService.listRepresentationQueue(activeUserId).then((pending: FacilityRepresentative[]) => {
      // Also grab historical ones for demonstration
      syntheticFacilityRepresentativeRepository.listByFacility('hosp-001').then((h1: FacilityRepresentative[]) => {
        syntheticFacilityRepresentativeRepository.listByFacility('hosp-002').then((h2: FacilityRepresentative[]) => {
          const map = new Map<string, FacilityRepresentative>();
          [...pending, ...h1, ...h2].forEach((r) => map.set(r.id, r));
          setRepresentations(Array.from(map.values()));
        });
      });
    }).catch(() => {
      // ignore error
    });
  }, [activeUserId]);

  if (activeRole !== 'REVIEWER' && activeRole !== 'ADMIN') {
    return (
      <div className="p-8 text-center bg-rose-50 border border-rose-200 rounded-xl space-y-3">
        <h2 className="text-base font-bold text-rose-900">Access Restricted</h2>
        <p className="text-xs text-rose-800">
          Facility representation reviews require the <code>REVIEWER</code> or <code>ADMIN</code> role.
        </p>
      </div>
    );
  }

  const filtered = filter === 'ALL'
    ? representations
    : representations.filter((r) => r.status === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[var(--color-border-default)] pb-4">
        <div>
          <Link href="/ops/review" className="text-xs text-teal-700 hover:underline font-medium inline-block mb-1">
            ← Back to Review Hub
          </Link>
          <h1 className="text-xl font-bold text-[var(--color-text-primary)]">
            Facility Representation Queue
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
            Examine institutional credentials. Invariant: Approval grants hospital portal access only, and does NOT certify healthcare data.
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <span className="text-[var(--color-text-muted)] font-medium">Status Filter:</span>
        {(['REQUESTED', 'APPROVED', 'REJECTED', 'ALL'] as const).map((st) => (
          <button
            key={st}
            onClick={() => setFilter(st)}
            className={`px-3 py-1 rounded-md font-medium transition-colors ${
              filter === st
                ? 'bg-indigo-700 text-white shadow-xs'
                : 'bg-[var(--color-surface-sunken)] text-[var(--color-text-secondary)] hover:bg-[var(--color-border-default)]'
            }`}
          >
            {st} ({st === 'ALL' ? representations.length : representations.filter((r) => r.status === st).length})
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center border border-dashed border-[var(--color-border-default)] rounded-xl bg-[var(--color-surface-elevated)]">
          <p className="text-xs text-[var(--color-text-muted)]">
            No facility representation requests in status {filter}.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((rep) => (
            <QueueCard
              key={rep.id}
              id={rep.id}
              queueType="REPRESENTATION"
              title={`${rep.officialDesignation} (${rep.department})`}
              subtitle={`Facility: ${rep.facilityId} • Work: ${rep.workPhone}`}
              targetEntityType="FACILITY"
              targetEntityId={rep.facilityId}
              status={rep.status}
              submitterId={rep.userId}
              timestamp={rep.requestedAt}
              href={`/ops/review/representations/${rep.id}`}
              changeSummary={`Official Email: ${rep.officialEmail}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
