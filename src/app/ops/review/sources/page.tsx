'use client';

/**
 * MEDIMESH INDIA 2.0 — Source Provenance Registry
 *
 * Phase 09: Admin + Research Operations
 */

import React, { useState } from 'react';
import Link from 'next/link';
import { useOpsRole } from '../../ops-context';
import { getDefaultRepository } from '@/features/data-architecture/index.ts';
import type { SourceProvenance } from '@/features/data-architecture/domain/index.ts';

export default function SourcesReviewPage() {
  const { activeRole } = useOpsRole();
  const [sources] = useState<SourceProvenance[]>(() => {
    const repo = getDefaultRepository() as unknown as { sources?: Map<string, SourceProvenance> };
    if (repo.sources) {
      return Array.from(repo.sources.values());
    }
    return [];
  });
  const [filter, setFilter] = useState<string>('ALL');

  if (activeRole !== 'REVIEWER' && activeRole !== 'ADMIN') {
    return (
      <div className="p-8 text-center bg-rose-50 border border-rose-200 rounded-xl space-y-3">
        <h2 className="text-base font-bold text-rose-900">Access Restricted</h2>
        <p className="text-xs text-rose-800">
          Source provenance review is restricted to operational reviewers and admins.
        </p>
      </div>
    );
  }

  const filtered = filter === 'ALL'
    ? sources
    : sources.filter((s) => s.verificationState === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[var(--color-border-default)] pb-4">
        <div>
          <Link href="/ops/review" className="text-xs text-teal-700 hover:underline font-medium inline-block mb-1">
            ← Back to Review Hub
          </Link>
          <h1 className="text-xl font-bold text-[var(--color-text-primary)]">
            Canonical Source Provenance Registry
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
            Audit canonical SourceProvenance records, source organizations, and verification state integrity.
          </p>
        </div>
      </div>

      {/* Disclaimers */}
      <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl text-xs text-blue-950 space-y-1">
        <strong>Strict Architectural Invariant:</strong>
        <p className="leading-relaxed">
          VerificationState reflects documented source traceability and provenance review only.
          It does NOT mean medical quality certification, government endorsement, accreditation, or clinical triage suitability.
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <span className="text-[var(--color-text-muted)] font-medium">Verification State:</span>
        {(['ALL', 'MEDIMESH_VERIFIED', 'FACILITY_REPORTED', 'PUBLIC_SOURCE', 'NOT_CONFIRMED'] as const).map((st) => (
          <button
            key={st}
            onClick={() => setFilter(st)}
            className={`px-3 py-1 rounded-md font-medium transition-colors ${
              filter === st
                ? 'bg-teal-700 text-white shadow-xs'
                : 'bg-[var(--color-surface-sunken)] text-[var(--color-text-secondary)] hover:bg-[var(--color-border-default)]'
            }`}
          >
            {st.replace(/_/g, ' ')} ({st === 'ALL' ? sources.length : sources.filter((s) => s.verificationState === st).length})
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.map((s) => (
          <div
            key={s.id}
            className="p-4 bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl space-y-3 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border-default)] pb-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-teal-800">{s.id}</span>
                <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-blue-50 text-blue-800 border border-blue-200">
                  {s.sourceType}
                </span>
                <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider border ${
                  s.verificationState === 'MEDIMESH_VERIFIED'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-amber-50 text-amber-800 border-amber-300'
                }`}>
                  {s.verificationState.replace(/_/g, ' ')}
                </span>
              </div>

              <div className="text-[11px] text-[var(--color-text-muted)] font-mono">
                Origin: <strong>{s.dataOrigin}</strong>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-[var(--color-text-primary)]">
                {s.sourceTitle}
              </h3>
              <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
                Organization: <strong>{s.sourceOrganization}</strong>
              </p>
            </div>

            {s.sourceUrl && (
              <div className="text-[11px] font-mono text-teal-900 bg-[var(--color-surface-sunken)] p-2 rounded border border-[var(--color-border-default)] break-all">
                Ref: {s.sourceUrl}
              </div>
            )}

            {s.notes && (
              <div className="p-2.5 rounded bg-gray-50 border border-gray-200 text-gray-700 text-[11px]">
                <strong className="text-gray-900">Verification Notes: </strong>
                {s.notes}
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] text-[var(--color-text-muted)] pt-1">
              <span>Reviewed By: <strong className="font-mono">{s.reviewedBy || 'System/Unassigned'}</strong></span>
              <span>Last Reviewed: {s.lastReviewedAt ? new Date(s.lastReviewedAt).toLocaleDateString('en-IN') : 'N/A'}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
