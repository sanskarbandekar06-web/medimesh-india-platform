'use client';

/**
 * MEDIMESH INDIA 2.0 — Reviewer Operations Hub
 *
 * Phase 09: Admin + Research Operations
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useOpsRole } from '../ops-context';
import { syntheticOperationalQueueRepository } from '@/features/admin-research/repositories/synthetic-admin-repository.ts';
import type { QueueCounts } from '@/features/admin-research/domain/index.ts';

export default function ReviewerHubPage() {
  const { activeRole, activeUserId } = useOpsRole();
  const [counts, setCounts] = useState<QueueCounts | null>(null);

  useEffect(() => {
    syntheticOperationalQueueRepository.getQueueCounts().then(setCounts);
  }, []);

  if (activeRole !== 'REVIEWER' && activeRole !== 'ADMIN') {
    return (
      <div className="p-8 text-center bg-rose-50 border border-rose-200 rounded-xl space-y-3">
        <h2 className="text-base font-bold text-rose-900">Reviewer Authorization Required</h2>
        <p className="text-xs text-rose-800">
          Review queues and publication gates are restricted to the <code>REVIEWER</code> or <code>ADMIN</code> role.
        </p>
      </div>
    );
  }

  const queues = [
    {
      title: 'Facility Representations Queue',
      type: 'REPRESENTATIONS',
      description: 'Review institutional representative credentials (designation, official email, authorization documents) to grant hospital portal access.',
      count: counts?.representations ?? 0,
      badgeColor: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      href: '/ops/review/representations',
      rule: 'Grants portal access only; does NOT verify healthcare data.',
    },
    {
      title: 'Hospital Change Proposals Queue',
      type: 'PROPOSALS',
      description: 'Review factual profile updates submitted by approved facility representatives across FACILITY and HOSPITAL_PROFILE entities.',
      count: counts?.proposals ?? 0,
      badgeColor: 'bg-sky-50 text-sky-800 border-sky-200',
      href: '/ops/review/proposals',
      rule: 'Enforces concurrency snapshot check. Publication delegates to ControlledPublicationService.',
    },
    {
      title: 'Public Information Corrections Queue',
      type: 'CORRECTIONS',
      description: 'Review information reports from authenticated users with citation review, evidence inspection, and clarification requests.',
      count: counts?.corrections ?? 0,
      badgeColor: 'bg-orange-50 text-orange-800 border-orange-200',
      href: '/ops/review/corrections',
      rule: 'Delegates atomic publication mutation, provenance, and revision to ControlledPublicationService.',
    },
    {
      title: 'Research Staging & Ingestion Queue',
      type: 'RESEARCH',
      description: 'Triage staged research records across clinical services, tariffs, and facility capabilities. Prevents researcher self-approval.',
      count: counts?.research ?? 0,
      badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      href: '/ops/research',
      rule: 'APPROVED != PUBLISHED. Approving certifies data; publication requires explicit transaction.',
    },
    {
      title: 'Canonical Source Provenance Registry',
      type: 'SOURCES',
      description: 'Audit canonical SourceProvenance records, inspection logs, and verification state transitions.',
      count: counts?.sources ?? 0,
      badgeColor: 'bg-teal-50 text-teal-800 border-teal-200',
      href: '/ops/review/sources',
      rule: 'Inspection of all source organizations, URLs, and data origin preservation.',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--color-border-default)] pb-4">
        <h1 className="text-xl font-bold text-[var(--color-text-primary)]">
          Unified Operational Review Queues
        </h1>
        <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
          Reviewer: <strong className="font-mono text-teal-800">{activeUserId}</strong> • Rigorous verification and publication triage desk.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {queues.map((q) => (
          <div
            key={q.type}
            className="p-5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-elevated)] flex flex-col justify-between gap-4 hover:shadow-md transition-shadow"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded border ${q.badgeColor}`}>
                  {q.type}
                </span>
                <span className="text-sm font-bold font-mono text-[var(--color-text-primary)]">
                  {q.count} Pending
                </span>
              </div>

              <h2 className="font-bold text-sm text-[var(--color-text-primary)]">
                {q.title}
              </h2>
              <p className="text-xs text-[var(--color-text-secondary)] mt-1 leading-relaxed">
                {q.description}
              </p>
            </div>

            <div className="space-y-2 pt-3 border-t border-[var(--color-border-default)]">
              <div className="text-[10px] text-[var(--color-text-muted)] bg-[var(--color-surface-sunken)] p-2 rounded">
                <strong>Rule:</strong> {q.rule}
              </div>

              <Link
                href={q.href}
                className="w-full py-2 px-3 rounded-lg text-xs font-semibold bg-teal-700 text-white hover:bg-teal-800 transition-colors flex items-center justify-center gap-1 shadow-xs"
              >
                Inspect Queue ({q.count}) →
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
