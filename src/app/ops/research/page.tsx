'use client';

/**
 * MEDIMESH INDIA 2.0 — Research Staging Queue
 *
 * Phase 09: Admin + Research Operations
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useOpsRole } from '../ops-context';
import { syntheticResearchRepository } from '@/features/admin-research/repositories/synthetic-admin-repository.ts';
import type { ResearchSubmission } from '@/features/admin-research/domain/index.ts';
import { QueueCard } from '@/features/admin-research/components';

export default function ResearchQueuePage() {
  const { activeRole } = useOpsRole();
  const [submissions, setSubmissions] = useState<ResearchSubmission[]>([]);
  const [selectedType, setSelectedType] = useState<string>('ALL');

  useEffect(() => {
    let active = true;
    async function fetchQueue() {
      const items = await syntheticResearchRepository.listQueue();
      if (active) setSubmissions(items);
    }
    void fetchQueue();
    return () => {
      active = false;
    };
  }, []);

  const filtered = selectedType === 'ALL'
    ? submissions
    : submissions.filter((s) => s.targetEntityType === selectedType);

  if (activeRole !== 'RESEARCHER' && activeRole !== 'ADMIN') {
    return (
      <div className="p-8 text-center bg-rose-50 border border-rose-200 rounded-xl space-y-3">
        <h2 className="text-base font-bold text-rose-900">Access Restricted</h2>
        <p className="text-xs text-rose-800">
          Research staging and drafting is restricted to the <code>RESEARCHER</code> or <code>ADMIN</code> role.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[var(--color-border-default)] pb-4">
        <div>
          <h1 className="text-xl font-bold text-[var(--color-text-primary)]">
            Research Staging Desk
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
            Stage and validate healthcare records with rigorous CREATE vs UPDATE snapshot semantics.
          </p>
        </div>

        <Link
          href="/ops/research/new"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors shadow-xs"
        >
          + Stage New Record
        </Link>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <span className="text-[var(--color-text-muted)] font-medium">Entity Type:</span>
        {['ALL', 'FACILITY', 'HOSPITAL_PROFILE', 'SERVICE', 'TARIFF'].map((t) => (
          <button
            key={t}
            onClick={() => setSelectedType(t)}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
              selectedType === t
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-[var(--color-surface-sunken)] text-[var(--color-text-secondary)] hover:bg-[var(--color-border-default)]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center border border-dashed border-[var(--color-border-default)] rounded-xl bg-[var(--color-surface-elevated)] space-y-3">
          <p className="text-xs text-[var(--color-text-muted)]">
            No research submissions found in this category.
          </p>
          <Link
            href="/ops/research/new"
            className="inline-block px-3 py-1.5 rounded-md text-xs font-semibold bg-emerald-700 text-white"
          >
            Create First Draft
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((sub) => {
            const isCreate = !sub.targetEntityId;
            return (
              <QueueCard
                key={sub.id}
                id={sub.id}
                queueType="RESEARCH"
                title={`${sub.targetEntityType}: ${isCreate ? 'New Record Staging' : sub.targetEntityId}`}
                subtitle={`Mode: ${isCreate ? 'CREATE (New Entity)' : 'UPDATE (Revision Target)'}`}
                targetEntityType={sub.targetEntityType}
                targetEntityId={sub.targetEntityId}
                status={sub.status}
                submitterId={sub.researcherId}
                timestamp={sub.createdAt}
                href={`/ops/research/${sub.id}`}
                changeSummary={`Citation: ${sub.sourceCitation}`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
