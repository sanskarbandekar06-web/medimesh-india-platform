'use client';

/**
 * MEDIMESH INDIA 2.0 — Universal Operations Audit Log
 *
 * Phase 09: Admin + Research Operations
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useOpsRole } from '../ops-context';
import { getDefaultRepository } from '@/features/data-architecture/index.ts';
import type { AuditLogEntry } from '@/features/data-architecture/domain/index.ts';

export default function OpsAuditPage() {
  const { activeRole } = useOpsRole();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [filter, setFilter] = useState<string>('ALL');

  useEffect(() => {
    let active = true;
    async function fetchLogs() {
      const repo = getDefaultRepository();
      const entries = await repo.getAuditTrail();
      if (active) {
        setLogs(entries.slice().reverse());
      }
    }
    void fetchLogs();
    return () => {
      active = false;
    };
  }, []);

  if (activeRole !== 'REVIEWER' && activeRole !== 'ADMIN') {
    return (
      <div className="p-8 text-center bg-rose-50 border border-rose-200 rounded-xl space-y-3">
        <h2 className="text-base font-bold text-rose-900">Access Restricted</h2>
        <p className="text-xs text-rose-800">
          Viewing the operational audit trail requires the <code>REVIEWER</code> or <code>ADMIN</code> role.
        </p>
      </div>
    );
  }

  const actions = Array.from(new Set(logs.map((l) => l.action)));
  const filtered = filter === 'ALL' ? logs : logs.filter((l) => l.action === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[var(--color-border-default)] pb-4">
        <div>
          <Link href="/ops" className="text-xs text-teal-700 hover:underline font-medium inline-block mb-1">
            ← Back to Operations Gateway
          </Link>
          <h1 className="text-xl font-bold text-[var(--color-text-primary)]">
            Universal Operations Audit Log
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
            Immutable, append-only record of all research, review, concurrency, and role lifecycle events.
          </p>
        </div>

        <div className="text-xs text-[var(--color-text-muted)] font-mono">
          Total Recorded Events: <strong>{logs.length}</strong>
        </div>
      </div>

      {/* Action Filter */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <span className="text-[var(--color-text-muted)] font-medium">Filter Action:</span>
        <button
          onClick={() => setFilter('ALL')}
          className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
            filter === 'ALL'
              ? 'bg-purple-700 text-white shadow-xs'
              : 'bg-[var(--color-surface-sunken)] text-[var(--color-text-secondary)] hover:bg-[var(--color-border-default)]'
          }`}
        >
          ALL ({logs.length})
        </button>
        {actions.map((act) => (
          <button
            key={act}
            onClick={() => setFilter(act)}
            className={`px-2.5 py-1 rounded-md font-medium font-mono text-[11px] transition-colors whitespace-nowrap ${
              filter === act
                ? 'bg-purple-700 text-white shadow-xs'
                : 'bg-[var(--color-surface-sunken)] text-[var(--color-text-secondary)] hover:bg-[var(--color-border-default)]'
            }`}
          >
            {act}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center border border-dashed rounded-xl bg-[var(--color-surface-elevated)]">
          <p className="text-xs text-[var(--color-text-muted)]">No audit entries matching filter.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((entry) => {
            const isConflict = entry.action.includes('CONFLICT');
            const isPublish = entry.action.includes('PUBLISHED');
            const isApprove = entry.action.includes('APPROVED');

            return (
              <div
                key={entry.id}
                className={`p-3.5 rounded-xl border text-xs bg-[var(--color-surface-elevated)] space-y-2 ${
                  isConflict ? 'border-rose-300 bg-rose-50/30' :
                  isPublish ? 'border-teal-300 bg-teal-50/20' :
                  isApprove ? 'border-emerald-300 bg-emerald-50/20' :
                  'border-[var(--color-border-default)]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border-default)] pb-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`px-2 py-0.5 rounded font-mono font-bold text-[10px] uppercase tracking-wider ${
                      isConflict ? 'bg-rose-100 text-rose-800 border border-rose-300' :
                      isPublish ? 'bg-teal-100 text-teal-800 border border-teal-300' :
                      isApprove ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' :
                      'bg-purple-100 text-purple-800 border border-purple-300'
                    }`}>
                      {entry.action}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--color-text-secondary)]">
                      {entry.entityType}:{entry.entityId}
                    </span>
                  </div>

                  <span className="text-[11px] text-[var(--color-text-muted)]">
                    {new Date(entry.timestamp).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'medium',
                    })}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--color-text-secondary)]">
                  <span>
                    Actor: <strong className="font-mono text-teal-900">{entry.actorId}</strong> ({entry.actorRole})
                  </span>
                  {entry.newStateRef && (
                    <span className="font-mono text-[10px] text-teal-800">
                      Revision: {entry.newStateRef}
                    </span>
                  )}
                </div>

                {entry.metadata && Object.keys(entry.metadata).length > 0 && (
                  <pre className="p-2 bg-[var(--color-surface-sunken)] rounded-md font-mono text-[10px] text-[var(--color-text-secondary)] overflow-x-auto border border-[var(--color-border-default)]">
                    {JSON.stringify(entry.metadata, null, 2)}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
