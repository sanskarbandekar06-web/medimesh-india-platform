'use client';

/**
 * MEDIMESH INDIA 2.0 — Operations Workspace Overview
 *
 * Phase 09: Admin + Research Operations
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useOpsRole } from './ops-context';
import { syntheticOperationalQueueRepository } from '@/features/admin-research/repositories/synthetic-admin-repository.ts';
import type { QueueCounts } from '@/features/admin-research/domain/index.ts';

export default function OpsOverviewPage() {
  const { activeRole, activeUserId, setRole } = useOpsRole();
  const [counts, setCounts] = useState<QueueCounts | null>(null);

  useEffect(() => {
    syntheticOperationalQueueRepository.getQueueCounts().then(setCounts);
  }, []);

  if (!activeRole) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-800 flex items-center justify-center mx-auto text-xl font-bold">
          🔒
        </div>
        <h1 className="text-xl font-bold text-[var(--color-text-primary)]">
          Operational Access Authorization Required
        </h1>
        <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
          The MEDIMESH Operations Gateway is restricted to authenticated internal personnel holding
          the <code>ADMIN</code>, <code>REVIEWER</code>, or <code>RESEARCHER</code> operational role.
        </p>
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 text-left space-y-2">
          <strong>Select a Synthetic Demo Role to test this environment:</strong>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={() => setRole('ADMIN')}
              className="px-3 py-1.5 rounded font-semibold bg-purple-700 text-white hover:bg-purple-800 text-xs"
            >
              Sign In as Ops Admin
            </button>
            <button
              onClick={() => setRole('REVIEWER')}
              className="px-3 py-1.5 rounded font-semibold bg-blue-700 text-white hover:bg-blue-800 text-xs"
            >
              Sign In as Reviewer
            </button>
            <button
              onClick={() => setRole('RESEARCHER')}
              className="px-3 py-1.5 rounded font-semibold bg-emerald-700 text-white hover:bg-emerald-800 text-xs"
            >
              Sign In as Researcher
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[var(--color-border-default)] pb-4">
        <div>
          <h1 className="text-xl font-bold text-[var(--color-text-primary)] tracking-tight">
            Operational Overview & Metrics
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
            Active Identity: <strong className="font-mono text-teal-800">{activeUserId}</strong> • Role:{' '}
            <strong className="font-mono text-purple-800">{activeRole}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeRole === 'RESEARCHER' || activeRole === 'ADMIN' ? (
            <Link
              href="/ops/research/new"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors shadow-xs"
            >
              + New Research Submission
            </Link>
          ) : null}
          {activeRole === 'REVIEWER' || activeRole === 'ADMIN' ? (
            <Link
              href="/ops/review"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-700 text-white hover:bg-teal-800 transition-colors shadow-xs"
            >
              Open Review Queues →
            </Link>
          ) : null}
        </div>
      </div>

      {/* Queue Counts Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <Link
          href="/ops/review/representations"
          className="p-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-elevated)] hover:border-indigo-400 hover:shadow-xs transition-all block"
        >
          <span className="text-[11px] font-semibold text-[var(--color-text-secondary)] block">
            Representations
          </span>
          <div className="text-2xl font-bold text-indigo-700 mt-1">
            {counts ? counts.representations : '—'}
          </div>
          <span className="text-[10px] text-[var(--color-text-muted)] block mt-0.5">Pending Review</span>
        </Link>

        <Link
          href="/ops/review/proposals"
          className="p-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-elevated)] hover:border-sky-400 hover:shadow-xs transition-all block"
        >
          <span className="text-[11px] font-semibold text-[var(--color-text-secondary)] block">
            Hospital Proposals
          </span>
          <div className="text-2xl font-bold text-sky-700 mt-1">
            {counts ? counts.proposals : '—'}
          </div>
          <span className="text-[10px] text-[var(--color-text-muted)] block mt-0.5">Under Review</span>
        </Link>

        <Link
          href="/ops/review/corrections"
          className="p-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-elevated)] hover:border-orange-400 hover:shadow-xs transition-all block"
        >
          <span className="text-[11px] font-semibold text-[var(--color-text-secondary)] block">
            Public Corrections
          </span>
          <div className="text-2xl font-bold text-orange-700 mt-1">
            {counts ? counts.corrections : '—'}
          </div>
          <span className="text-[10px] text-[var(--color-text-muted)] block mt-0.5">Submitted Reports</span>
        </Link>

        <Link
          href="/ops/research"
          className="p-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-elevated)] hover:border-emerald-400 hover:shadow-xs transition-all block"
        >
          <span className="text-[11px] font-semibold text-[var(--color-text-secondary)] block">
            Research Submissions
          </span>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            {counts ? counts.research : '—'}
          </div>
          <span className="text-[10px] text-[var(--color-text-muted)] block mt-0.5">Staged Records</span>
        </Link>

        <Link
          href="/ops/review/sources"
          className="p-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-elevated)] hover:border-teal-400 hover:shadow-xs transition-all block"
        >
          <span className="text-[11px] font-semibold text-[var(--color-text-secondary)] block">
            Provenance Sources
          </span>
          <div className="text-2xl font-bold text-teal-700 mt-1">
            {counts ? counts.sources : '—'}
          </div>
          <span className="text-[10px] text-[var(--color-text-muted)] block mt-0.5">Canonical Records</span>
        </Link>
      </div>

      {/* Operational Workspaces Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Research Staging Workspace */}
        <div className="p-5 bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm text-[var(--color-text-primary)]">
              Research Operations & Staging
            </h2>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
              Researcher
            </span>
          </div>
          <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
            Create and edit research submissions with explicit <strong>CREATE vs UPDATE</strong> semantics.
            Captures immutable pre-submission baseline snapshots and requires valid source citations.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link
              href="/ops/research"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--color-surface-sunken)] border border-[var(--color-border-default)] hover:bg-emerald-50 hover:text-emerald-800 transition-colors"
            >
              View Staged Submissions →
            </Link>
            <Link
              href="/ops/research/new"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors"
            >
              Stage New Record
            </Link>
          </div>
        </div>

        {/* Reviewer Desk Workspace */}
        <div className="p-5 bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm text-[var(--color-text-primary)]">
              Reviewer Decision Queues
            </h2>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-100 text-blue-800">
              Reviewer
            </span>
          </div>
          <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
            Examine representations, facility proposals, public corrections, and research.
            Enforces <strong>APPROVED != PUBLISHED</strong>: approval certifies readiness, but publication requires an explicit, audited transaction.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link
              href="/ops/review"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-700 text-white hover:bg-teal-800 transition-colors"
            >
              Triage Operational Queues →
            </Link>
            <Link
              href="/ops/audit"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--color-surface-sunken)] border border-[var(--color-border-default)] hover:bg-teal-50 transition-colors"
            >
              Inspect Audit Log
            </Link>
          </div>
        </div>
      </div>

      {/* Strict Architecture Invariants Notice */}
      <div className="p-4 bg-[var(--color-surface-sunken)] border border-[var(--color-border-default)] rounded-xl space-y-2 text-xs text-[var(--color-text-secondary)]">
        <h3 className="font-bold text-[var(--color-text-primary)]">
          Phase 09 Master Architecture & Verification Rules
        </h3>
        <ul className="list-disc list-inside space-y-1 pl-1">
          <li><strong>Single Centralized Publication Engine:</strong> All publications route exclusively through <code>ControlledPublicationService</code> with typed adapters.</li>
          <li><strong>Strict Separation of Duties:</strong> Researchers cannot review or publish their own submissions. Reviewers cannot self-approve.</li>
          <li><strong>Verification State Hard Constraints:</strong> <code>FACILITY_REPORTED</code> is never silently upgraded to <code>MEDIMESH_VERIFIED</code>. <code>MEDIMESH_VERIFIED</code> demands independent corroboration. <code>UNABLE_TO_VERIFY</code> is non-publishable.</li>
          <li><strong>Concurrency Protection:</strong> Update submissions must match the live published revision at publication time; stale submissions abort with <code>CONCURRENCY_CONFLICT</code>.</li>
        </ul>
      </div>
    </div>
  );
}
