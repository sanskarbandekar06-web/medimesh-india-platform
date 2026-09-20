'use client';

/**
 * MEDIMESH INDIA 2.0 — Import Action Bar Component
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Provides role-governed actions with strict self-review prevention:
 * - Researcher: "Submit for Review" (enabled when STAGED or VALIDATED).
 * - Reviewer / Admin: "Review Decisions" & "Publish Staged Records".
 * - Enforces submitter !== reviewer UI barrier with clear alerts.
 */

import React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import type { BulkImportBatch } from '../domain/types.ts';
import type { OperationalRole } from '../../admin-research/domain/enums.ts';

export interface ImportActionBarProps {
  batch: BulkImportBatch;
  activeRole: OperationalRole | null;
  activeUserId: string;
  onSubmitForReview?: () => void;
  onCancelBatch?: () => void;
  isLoading?: boolean;
  className?: string;
}

export function ImportActionBar({
  batch,
  activeRole,
  activeUserId,
  onSubmitForReview,
  onCancelBatch,
  isLoading = false,
  className,
}: ImportActionBarProps) {
  const isUploader = batch.uploaderId === activeUserId;
  const isReviewerOrAdmin = activeRole === 'REVIEWER' || activeRole === 'ADMIN';
  const isResearcherOrAdmin = activeRole === 'RESEARCHER' || activeRole === 'ADMIN';

  const canSubmit =
    isResearcherOrAdmin &&
    (batch.status === 'STAGED' || batch.status === 'VALIDATED') &&
    batch.counts.validRows + batch.counts.warningRows > 0;

  const canReview = isReviewerOrAdmin && (batch.status === 'UNDER_REVIEW' || batch.status === 'STAGED');
  const canPublish = isReviewerOrAdmin && batch.status === 'APPROVED';

  return (
    <div className={cn('bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3', className)}>
      <div className="text-xs text-[var(--color-text-secondary)]">
        {isUploader && isReviewerOrAdmin && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-500/10 text-amber-700 dark:text-amber-400 font-medium">
            ⚠️ Strict Separation of Duties: You uploaded this import. Self-review and self-publication are forbidden.
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 self-end sm:self-center">
        {/* Submit for Review */}
        {canSubmit && onSubmitForReview && (
          <button
            type="button"
            disabled={isLoading}
            onClick={onSubmitForReview}
            className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow transition-colors disabled:opacity-50"
          >
            Submit for Operational Review
          </button>
        )}

        {/* Review Action */}
        {canReview && (
          <Link
            href={`/ops/imports/${batch.id}/review`}
            className={cn(
              'px-4 py-2 rounded-lg text-xs font-semibold transition-colors',
              isUploader
                ? 'bg-slate-500/10 text-slate-400 cursor-not-allowed pointer-events-none'
                : 'bg-teal-600 hover:bg-teal-700 text-white shadow'
            )}
          >
            Review Decisions & Verification
          </Link>
        )}

        {/* Publish Action */}
        {canPublish && (
          <Link
            href={`/ops/imports/${batch.id}/review`}
            className={cn(
              'px-4 py-2 rounded-lg text-xs font-semibold transition-colors',
              isUploader
                ? 'bg-slate-500/10 text-slate-400 cursor-not-allowed pointer-events-none'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow'
            )}
          >
            Execute Controlled Publication
          </Link>
        )}

        {/* Cancel Batch */}
        {batch.status !== 'PUBLISHED' && batch.status !== 'CANCELLED' && onCancelBatch && (
          <button
            type="button"
            disabled={isLoading}
            onClick={onCancelBatch}
            className="px-3 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-medium transition-colors"
          >
            Cancel Batch
          </button>
        )}
      </div>
    </div>
  );
}
