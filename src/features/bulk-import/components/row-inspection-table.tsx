'use client';

/**
 * MEDIMESH INDIA 2.0 — Row Inspection Table Component
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Interactive inspection table:
 * - Filter by status (All, Valid, Warnings, Errors).
 * - Displays source row number and validation badges.
 * - Drill-down modal for side-by-side raw vs normalized comparison
 *   and structured validation issue details.
 */

import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import type { StagedImportRow } from '../domain/types.ts';
import type { RowValidationStatus } from '../domain/enums.ts';

export interface RowInspectionTableProps {
  rows: StagedImportRow[];
  className?: string;
}

export function RowInspectionTable({ rows, className }: RowInspectionTableProps) {
  const [filter, setFilter] = useState<'ALL' | RowValidationStatus>('ALL');
  const [inspectingRow, setInspectingRow] = useState<StagedImportRow | null>(null);

  const filteredRows = rows.filter((r) => {
    if (filter === 'ALL') return true;
    return r.validationStatus === filter;
  });

  return (
    <div className={cn('bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-6 space-y-4', className)}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-border-default)] pb-4">
        <div>
          <h3 className="text-base font-semibold text-[var(--color-text-primary)]">
            Row-Level Inspection & Errors
          </h3>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Inspect individual row validation results, data normalization, and safety rules.
          </p>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-[var(--color-surface)] border border-[var(--color-border-default)] rounded-lg text-xs self-start sm:self-center">
          <button
            type="button"
            onClick={() => setFilter('ALL')}
            className={cn('px-2.5 py-1 rounded font-medium transition-colors', filter === 'ALL' ? 'bg-primary text-white' : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]')}
          >
            All ({rows.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('VALID')}
            className={cn('px-2.5 py-1 rounded font-medium transition-colors', filter === 'VALID' ? 'bg-emerald-600 text-white' : 'text-[var(--color-text-secondary)] hover:text-emerald-500')}
          >
            Valid ({rows.filter((r) => r.validationStatus === 'VALID').length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('WARNING')}
            className={cn('px-2.5 py-1 rounded font-medium transition-colors', filter === 'WARNING' ? 'bg-amber-600 text-white' : 'text-[var(--color-text-secondary)] hover:text-amber-500')}
          >
            Warnings ({rows.filter((r) => r.validationStatus === 'WARNING').length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('INVALID')}
            className={cn('px-2.5 py-1 rounded font-medium transition-colors', filter === 'INVALID' ? 'bg-rose-600 text-white' : 'text-[var(--color-text-secondary)] hover:text-rose-500')}
          >
            Errors ({rows.filter((r) => r.validationStatus === 'INVALID').length})
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--color-border-default)] text-[var(--color-text-secondary)] font-medium">
              <th className="pb-2">Source Row</th>
              <th className="pb-2">Status</th>
              <th className="pb-2">Identified Issues</th>
              <th className="pb-2">Normalized Preview</th>
              <th className="pb-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border-default)]/40">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-[var(--color-text-secondary)]">
                  No records match the current filter.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-500/5 transition-colors">
                  <td className="py-2.5 font-mono font-medium text-[var(--color-text-primary)]">
                    #{row.sourceRowNumber}
                  </td>
                  <td className="py-2.5">
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded text-[11px] font-bold inline-block',
                        row.validationStatus === 'VALID' && 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
                        row.validationStatus === 'WARNING' && 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
                        row.validationStatus === 'INVALID' && 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                      )}
                    >
                      {row.validationStatus}
                    </span>
                    {row.isDuplicate && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] bg-indigo-500/15 text-indigo-500 font-semibold">
                        DUP
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 max-w-xs truncate text-[var(--color-text-secondary)]">
                    {row.issues.length === 0 ? (
                      <span className="text-emerald-600 dark:text-emerald-400">Passed all checks</span>
                    ) : (
                      row.issues.map((i) => i.message).join('; ')
                    )}
                  </td>
                  <td className="py-2.5 font-mono text-[11px] text-[var(--color-text-primary)] max-w-sm truncate">
                    {Object.entries(row.normalizedData)
                      .slice(0, 3)
                      .map(([k, v]) => `${k}: ${String(v)}`)
                      .join(' | ')}
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => setInspectingRow(row)}
                      className="px-2.5 py-1 rounded bg-primary/10 hover:bg-primary/20 text-primary font-medium transition-colors"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Row Detail Drill-Down Modal */}
      {inspectingRow && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--color-border-default)] pb-3">
              <div>
                <h4 className="text-base font-bold text-[var(--color-text-primary)]">
                  Inspect Row #{inspectingRow.sourceRowNumber}
                </h4>
                <span className="text-xs text-[var(--color-text-secondary)]">
                  Staged Record ID: {inspectingRow.id}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setInspectingRow(null)}
                className="w-8 h-8 rounded-full bg-[var(--color-surface)] border border-[var(--color-border-default)] hover:border-primary flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              >
                ✕
              </button>
            </div>

            {/* Issues Section */}
            <div className="space-y-2">
              <h5 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                Validation & Safety Issues ({inspectingRow.issues.length})
              </h5>
              {inspectingRow.issues.length === 0 ? (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-xs text-emerald-600 dark:text-emerald-400">
                  Zero validation or clinical safety violations found.
                </div>
              ) : (
                <div className="space-y-2">
                  {inspectingRow.issues.map((issue, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        'p-3 rounded-lg border text-xs space-y-1',
                        issue.severity === 'ERROR'
                          ? 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-400'
                          : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-400'
                      )}
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span>
                          [{issue.severity}] {issue.field}
                        </span>
                        <span className="font-mono text-[10px] opacity-80">{issue.ruleId}</span>
                      </div>
                      <p>{issue.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Side-by-side data */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3 bg-[var(--color-surface)] border border-[var(--color-border-default)] rounded-xl space-y-2">
                <span className="text-xs font-bold text-[var(--color-text-secondary)] block">
                  Original Source Values
                </span>
                <div className="space-y-1 text-xs font-mono">
                  {Object.entries(inspectingRow.rawData).map(([k, v]) => (
                    <div key={k} className="border-b border-[var(--color-border-default)]/30 pb-1">
                      <span className="text-[var(--color-text-secondary)]">{k}:</span>{' '}
                      <span className="text-[var(--color-text-primary)]">{String(v ?? '')}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-[var(--color-surface)] border border-[var(--color-border-default)] rounded-xl space-y-2">
                <span className="text-xs font-bold text-primary block">
                  Normalized Staged Data
                </span>
                <div className="space-y-1 text-xs font-mono">
                  {Object.entries(inspectingRow.normalizedData).map(([k, v]) => (
                    <div key={k} className="border-b border-[var(--color-border-default)]/30 pb-1">
                      <span className="text-[var(--color-text-secondary)]">{k}:</span>{' '}
                      <span className="text-primary font-semibold">{String(v ?? '')}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-[var(--color-border-default)]">
              <button
                type="button"
                onClick={() => setInspectingRow(null)}
                className="px-4 py-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border-default)] hover:border-primary text-xs font-semibold text-[var(--color-text-primary)]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
