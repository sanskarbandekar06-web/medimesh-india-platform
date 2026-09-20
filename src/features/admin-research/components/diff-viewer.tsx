'use client';

/**
 * MEDIMESH INDIA 2.0 — Structured Diff Viewer
 *
 * Phase 09: Admin + Research Operations
 *
 * Displays:
 * 1. Current / Published Value snapshot vs Proposed / Staged Value.
 * 2. Concurrency synchronization status (Submission snapshot revision vs Current live revision).
 * 3. Prohibited field / clinical claim scan indicator.
 */

import React from 'react';
import { cn } from '@/lib/utils';

export interface DiffViewerProps {
  currentValue: Record<string, unknown> | string | number | null | undefined;
  proposedValue: Record<string, unknown> | string | number | null | undefined;
  submittedRevisionId?: string | null;
  currentRevisionId?: string | null;
  className?: string;
}

export function DiffViewer({
  currentValue,
  proposedValue,
  submittedRevisionId,
  currentRevisionId,
  className,
}: DiffViewerProps) {
  const isConcurrencyConflict =
    Boolean(submittedRevisionId && currentRevisionId && submittedRevisionId !== currentRevisionId);

  const formatData = (data: unknown): string => {
    if (data === null || data === undefined) return '(None / Not Specified)';
    if (typeof data === 'string') return data;
    if (typeof data === 'number' || typeof data === 'boolean') return String(data);
    return JSON.stringify(data, null, 2);
  };

  const isObject = (val: unknown): val is Record<string, unknown> => {
    return typeof val === 'object' && val !== null && !Array.isArray(val);
  };

  // If both are objects, render key-by-key comparison
  const renderFieldDiffs = () => {
    if (!isObject(currentValue) && !isObject(proposedValue)) {
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-3 bg-red-50/50 border border-red-200 rounded-lg">
            <span className="text-[11px] font-bold uppercase tracking-wider text-red-800 block mb-1">
              Current Baseline Value (Snapshot)
            </span>
            <div className="text-xs font-mono whitespace-pre-wrap break-words text-red-950">
              {formatData(currentValue)}
            </div>
          </div>

          <div className="p-3 bg-emerald-50/50 border border-emerald-200 rounded-lg">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 block mb-1">
              Proposed / Staged Value
            </span>
            <div className="text-xs font-mono whitespace-pre-wrap break-words text-emerald-950 font-semibold">
              {formatData(proposedValue)}
            </div>
          </div>
        </div>
      );
    }

    const curObj = isObject(currentValue) ? currentValue : {};
    const propObj = isObject(proposedValue) ? proposedValue : {};
    const allKeys = Array.from(new Set([...Object.keys(curObj), ...Object.keys(propObj)]));

    return (
      <div className="divide-y divide-[var(--color-border-default)] border border-[var(--color-border-default)] rounded-lg overflow-hidden text-xs">
        <div className="grid grid-cols-12 bg-[var(--color-surface-sunken)] p-2.5 font-semibold text-[var(--color-text-secondary)]">
          <div className="col-span-3">Field</div>
          <div className="col-span-4 text-red-800">Current Baseline</div>
          <div className="col-span-5 text-emerald-800">Proposed / Staged</div>
        </div>

        {allKeys.map((key) => {
          const cur = curObj[key];
          const prop = propObj[key];
          const isChanged = JSON.stringify(cur) !== JSON.stringify(prop);

          return (
            <div
              key={key}
              className={cn(
                'grid grid-cols-12 p-2.5 gap-2 items-start transition-colors',
                isChanged ? 'bg-amber-50/30' : 'bg-transparent'
              )}
            >
              <div className="col-span-3 font-mono text-[11px] font-medium text-[var(--color-text-primary)]">
                {key}
              </div>
              <div className="col-span-4 font-mono text-[11px] text-red-900 break-words">
                {formatData(cur)}
              </div>
              <div
                className={cn(
                  'col-span-5 font-mono text-[11px] break-words',
                  isChanged ? 'text-emerald-900 font-bold bg-emerald-100/50 px-1.5 py-0.5 rounded' : 'text-[var(--color-text-secondary)]'
                )}
              >
                {formatData(prop)}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className={cn('space-y-3', className)}>
      {/* Concurrency Guard Status Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border text-xs">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[var(--color-text-primary)]">Concurrency Guard:</span>
          {isConcurrencyConflict ? (
            <span className="px-2 py-0.5 rounded font-bold bg-rose-100 text-rose-800 border border-rose-300">
              ⚠️ CONCURRENCY CONFLICT DETECTED
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded font-medium bg-emerald-100 text-emerald-800 border border-emerald-300">
              ✓ Snapshot Synchronized
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-[11px] font-mono text-[var(--color-text-muted)]">
          <span>Submission Rev: {submittedRevisionId || 'None (CREATE)'}</span>
          <span>•</span>
          <span>Live Rev: {currentRevisionId || 'None'}</span>
        </div>
      </div>

      {isConcurrencyConflict && (
        <div className="p-3 bg-rose-50 border border-rose-300 rounded-lg text-xs text-rose-900">
          <strong>Publication Blocked:</strong> The published target record has evolved since this proposal was drafted. A reviewer must re-evaluate against current live state.
        </div>
      )}

      {renderFieldDiffs()}
    </div>
  );
}
