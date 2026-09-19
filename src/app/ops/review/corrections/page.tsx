'use client';

/**
 * MEDIMESH INDIA 2.0 — Public Corrections Review Queue
 *
 * Phase 09: Admin + Research Operations
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useOpsRole } from '../../ops-context';
import { getDefaultRepository } from '@/features/data-architecture/index.ts';
import type { CorrectionSubmission } from '@/features/data-architecture/domain/index.ts';
import { QueueCard } from '@/features/admin-research/components';

export default function CorrectionsQueuePage() {
  const { activeRole } = useOpsRole();
  const [corrections, setCorrections] = useState<CorrectionSubmission[]>([]);
  const [filter, setFilter] = useState<string>('ALL');

  useEffect(() => {
    let active = true;
    async function fetchCorrections() {
      const pending = await getDefaultRepository().listPendingCorrections();
      const repo = getDefaultRepository() as unknown as { corrections?: Map<string, CorrectionSubmission> };
      if (active) {
        if (repo.corrections) {
          setCorrections(Array.from(repo.corrections.values()));
        } else {
          setCorrections(pending);
        }
      }
    }
    void fetchCorrections();
    return () => {
      active = false;
    };
  }, []);

  if (activeRole !== 'REVIEWER' && activeRole !== 'ADMIN') {
    return (
      <div className="p-8 text-center bg-rose-50 border border-rose-200 rounded-xl space-y-3">
        <h2 className="text-base font-bold text-rose-900">Access Restricted</h2>
        <p className="text-xs text-rose-800">
          Correction reviews require the <code>REVIEWER</code> or <code>ADMIN</code> role.
        </p>
      </div>
    );
  }

  const filtered = filter === 'ALL'
    ? corrections
    : corrections.filter((c) => c.status === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[var(--color-border-default)] pb-4">
        <div>
          <Link href="/ops/review" className="text-xs text-teal-700 hover:underline font-medium inline-block mb-1">
            ← Back to Review Hub
          </Link>
          <h1 className="text-xl font-bold text-[var(--color-text-primary)]">
            Public Information Corrections Queue
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
            Review community-submitted information reports against documented citations.
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <span className="text-[var(--color-text-muted)] font-medium">Status Filter:</span>
        {(['ALL', 'UNDER_REVIEW', 'NEEDS_INFORMATION', 'APPROVED', 'ACCEPTED', 'REJECTED'] as const).map((st) => (
          <button
            key={st}
            onClick={() => setFilter(st)}
            className={`px-3 py-1 rounded-md font-medium transition-colors ${
              filter === st
                ? 'bg-orange-700 text-white shadow-xs'
                : 'bg-[var(--color-surface-sunken)] text-[var(--color-text-secondary)] hover:bg-[var(--color-border-default)]'
            }`}
          >
            {st} ({st === 'ALL' ? corrections.length : corrections.filter((c) => c.status === st).length})
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center border border-dashed border-[var(--color-border-default)] rounded-xl bg-[var(--color-surface-elevated)]">
          <p className="text-xs text-[var(--color-text-muted)]">
            No corrections found in status {filter}.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((corr) => (
            <QueueCard
              key={corr.id}
              id={corr.id}
              queueType="CORRECTION"
              title={`Correct ${corr.targetField}`}
              subtitle={`Target: ${corr.targetEntityType} (${corr.targetEntityId}) • Proposed: ${corr.proposedValue}`}
              targetEntityType={corr.targetEntityType}
              targetEntityId={corr.targetEntityId}
              status={corr.status}
              submitterId={corr.userId}
              timestamp={corr.submittedAt}
              href={`/ops/review/corrections/${corr.id}`}
              changeSummary={corr.justification}
            />
          ))}
        </div>
      )}
    </div>
  );
}
