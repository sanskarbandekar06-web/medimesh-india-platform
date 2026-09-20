'use client';

/**
 * MEDIMESH INDIA 2.0 — Bulk Import Batch Detail & Row Inspection
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Operational inspection view:
 * - Dataset metadata, cryptographic SHA-256 hash, and provenance citation.
 * - Summary metric counters (Valid, Warning, Error, Duplicates).
 * - Full filterable row inspection table with raw vs normalized drilldown.
 * - Submission and operational workflow action bar.
 */

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useOpsRole } from '../../ops-context.tsx';
import { OpsHeader } from '@/features/admin-research/components/ops-header.tsx';
import { OpsNav } from '@/features/admin-research/components/ops-nav.tsx';
import { ValidationSummaryBanner } from '@/features/bulk-import/components/validation-summary-banner.tsx';
import { RowInspectionTable } from '@/features/bulk-import/components/row-inspection-table.tsx';
import { ImportActionBar } from '@/features/bulk-import/components/import-action-bar.tsx';
import { syntheticBulkImportRepository } from '@/features/bulk-import/repositories/synthetic-import-repository.ts';
import { bulkImportService } from '@/features/bulk-import/services/bulk-import-service.ts';
import type { BulkImportBatch, StagedImportRow } from '@/features/bulk-import/domain/types.ts';

export default function BulkImportDetailPage() {
  const params = useParams();
  const { activeRole, activeUserId } = useOpsRole();

  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const [batch, setBatch] = useState<BulkImportBatch | null>(null);
  const [rows, setRows] = useState<StagedImportRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  useEffect(() => {
    async function loadBatchData() {
      if (!id) return;
      setIsLoading(true);
      const b = await syntheticBulkImportRepository.getBatchById(id);
      if (b) {
        setBatch(b);
        const r = await syntheticBulkImportRepository.getStagedRows(id);
        setRows(r);
      }
      setIsLoading(false);
    }
    loadBatchData();
  }, [id]);

  const handleSubmitForReview = async () => {
    if (!batch) return;
    setActionError(null);
    setActionSuccess(null);

    try {
      const updated = await bulkImportService.submitBatchForReview(batch.id, activeUserId);
      setBatch(updated);
      setActionSuccess('Batch submitted for operational review.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCancelBatch = async () => {
    if (!batch) return;
    setActionError(null);
    setActionSuccess(null);

    try {
      const updated = await bulkImportService.cancelBatch(batch.id, activeUserId);
      setBatch(updated);
      setActionSuccess('Batch has been cancelled.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--color-surface)] flex flex-col">
        <OpsHeader activeRole={activeRole} activeUserId={activeUserId} />
        <OpsNav activeRole={activeRole} />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-16 text-center text-xs text-[var(--color-text-secondary)]">
          Loading bulk import details...
        </main>
      </div>
    );
  }

  if (!batch) {
    return (
      <div className="min-h-screen bg-[var(--color-surface)] flex flex-col">
        <OpsHeader activeRole={activeRole} activeUserId={activeUserId} />
        <OpsNav activeRole={activeRole} />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-16 text-center space-y-4">
          <p className="text-sm font-semibold text-[var(--color-text-primary)]">
            Bulk import batch not found with ID &apos;{id}&apos;.
          </p>
          <Link href="/ops/imports" className="text-xs text-primary underline">
            Return to Bulk Imports Dashboard
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-surface)] flex flex-col">
      <OpsHeader activeRole={activeRole} activeUserId={activeUserId} />
      <OpsNav activeRole={activeRole} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Breadcrumb Navigation */}
        <div className="flex items-center gap-2 text-xs text-[var(--color-text-secondary)]">
          <Link href="/ops/imports" className="hover:text-primary transition-colors">
            ← Bulk Imports
          </Link>
          <span>/</span>
          <span className="text-[var(--color-text-primary)] font-medium font-mono">{batch.id}</span>
        </div>

        {/* Title Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
                {batch.batchName}
              </h1>
              <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-primary/10 text-primary">
                {batch.targetEntityType}
              </span>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)] mt-1">
              Source Citation: <em className="text-[var(--color-text-primary)]">{batch.sourceCitation}</em>
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-[var(--color-text-secondary)]">
            <span>Uploaded by:</span>
            <span className="font-mono font-semibold text-[var(--color-text-primary)]">
              {batch.uploaderId}
            </span>
          </div>
        </div>

        {/* Action Feedback Alerts */}
        {actionError && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-700 dark:text-rose-400 font-medium">
            ⚠️ {actionError}
          </div>
        )}
        {actionSuccess && (
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs text-emerald-700 dark:text-emerald-400 font-medium">
            ✓ {actionSuccess}
          </div>
        )}

        {/* Validation Summary Banner */}
        <ValidationSummaryBanner
          status={batch.status}
          counts={batch.counts}
          fileMetadata={batch.fileMetadata}
        />

        {/* Action Bar */}
        <ImportActionBar
          batch={batch}
          activeRole={activeRole}
          activeUserId={activeUserId}
          onSubmitForReview={handleSubmitForReview}
          onCancelBatch={handleCancelBatch}
        />

        {/* Row Inspection Table */}
        <RowInspectionTable rows={rows} />
      </main>
    </div>
  );
}
