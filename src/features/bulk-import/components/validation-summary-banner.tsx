'use client';

/**
 * MEDIMESH INDIA 2.0 — Validation Summary Banner Component
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Displays:
 * - Current lifecycle status badge.
 * - Summary metric chips (Total, Valid, Warnings, Errors, Duplicates).
 * - File provenance and cryptographic verification status.
 */

import React from 'react';
import { cn } from '@/lib/utils';
import type { BulkImportStatus } from '../domain/enums.ts';
import type { ImportValidationSummary, ImportFileMetadata } from '../domain/types.ts';

export interface ValidationSummaryBannerProps {
  status: BulkImportStatus;
  counts: ImportValidationSummary;
  fileMetadata?: ImportFileMetadata;
  className?: string;
}

export function ValidationSummaryBanner({
  status,
  counts,
  fileMetadata,
  className,
}: ValidationSummaryBannerProps) {
  const getStatusColor = (st: BulkImportStatus) => {
    switch (st) {
      case 'PUBLISHED':
        return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30';
      case 'APPROVED':
        return 'bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30';
      case 'STAGED':
      case 'UNDER_REVIEW':
        return 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30';
      case 'VALIDATING':
      case 'PARSING':
      case 'VALIDATED':
        return 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30';
      case 'FAILED':
      case 'REJECTED':
        return 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30';
      default:
        return 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/30';
    }
  };

  return (
    <div className={cn('bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-6 space-y-4', className)}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-border-default)] pb-4">
        <div>
          <span className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary)] uppercase">
            Import Ingestion Status
          </span>
          <div className="flex items-center gap-3 mt-1">
            <span className={cn('px-3 py-1 rounded-full text-xs font-bold border', getStatusColor(status))}>
              {status.replace('_', ' ')}
            </span>
            {fileMetadata && (
              <span className="text-xs text-[var(--color-text-secondary)]">
                {fileMetadata.sanitizedFilename} ({(fileMetadata.sizeBytes / 1024).toFixed(1)} KB)
              </span>
            )}
          </div>
        </div>

        {fileMetadata?.checksumSha256 && (
          <div className="text-right">
            <span className="text-[11px] font-mono text-[var(--color-text-secondary)] block">
              SHA-256 Checksum:
            </span>
            <span className="text-xs font-mono text-primary font-medium">
              {fileMetadata.checksumSha256.slice(0, 16)}...{fileMetadata.checksumSha256.slice(-8)}
            </span>
          </div>
        )}
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="p-3 bg-[var(--color-surface)] border border-[var(--color-border-default)] rounded-lg text-center">
          <div className="text-xs text-[var(--color-text-secondary)] font-medium">Total Rows</div>
          <div className="text-lg font-bold text-[var(--color-text-primary)] mt-0.5">
            {counts.totalRows}
          </div>
        </div>

        <div className="p-3 bg-emerald-500/5 border border-emerald-500/20 rounded-lg text-center">
          <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Valid Rows</div>
          <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
            {counts.validRows}
          </div>
        </div>

        <div className="p-3 bg-amber-500/5 border border-amber-500/20 rounded-lg text-center">
          <div className="text-xs text-amber-600 dark:text-amber-400 font-medium">Warnings</div>
          <div className="text-lg font-bold text-amber-600 dark:text-amber-400 mt-0.5">
            {counts.warningRows}
          </div>
        </div>

        <div className="p-3 bg-rose-500/5 border border-rose-500/20 rounded-lg text-center">
          <div className="text-xs text-rose-600 dark:text-rose-400 font-medium">Errors</div>
          <div className="text-lg font-bold text-rose-600 dark:text-rose-400 mt-0.5">
            {counts.errorRows}
          </div>
        </div>

        <div className="p-3 bg-indigo-500/5 border border-indigo-500/20 rounded-lg text-center col-span-2 sm:col-span-1">
          <div className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">Duplicates</div>
          <div className="text-lg font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
            {counts.duplicateRows}
          </div>
        </div>
      </div>
    </div>
  );
}
