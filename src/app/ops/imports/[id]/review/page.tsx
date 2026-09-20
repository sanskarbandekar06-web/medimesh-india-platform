'use client';

/**
 * MEDIMESH INDIA 2.0 — Bulk Import Review & Controlled Publication
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Operational Reviewer & Admin Workspace:
 * - Enforces strict self-review prevention (uploader cannot review/publish).
 * - Records reviewer decision (APPROVE or REJECT) with required rationale.
 * - Collects statutory provenance and corroborating evidence options.
 * - Directly triggers ControlledPublicationService for publication.
 */

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useOpsRole } from '../../../ops-context.tsx';
import { OpsHeader } from '@/features/admin-research/components/ops-header.tsx';
import { OpsNav } from '@/features/admin-research/components/ops-nav.tsx';
import { syntheticBulkImportRepository } from '@/features/bulk-import/repositories/synthetic-import-repository.ts';
import { bulkImportService } from '@/features/bulk-import/services/bulk-import-service.ts';
import type { BulkImportBatch } from '@/features/bulk-import/domain/types.ts';
import type { VerificationState } from '@/features/data-architecture/domain/index.ts';

export default function BulkImportReviewPage() {
  const params = useParams();
  const router = useRouter();
  const { activeRole, activeUserId } = useOpsRole();

  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const [batch, setBatch] = useState<BulkImportBatch | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Decision State
  const [decision, setDecision] = useState<'APPROVE' | 'REJECT'>('APPROVE');
  const [notes, setNotes] = useState('');

  // Publication Verification Options
  const [verificationState, setVerificationState] = useState<VerificationState>('FACILITY_REPORTED');
  const [sourceOrg, setSourceOrg] = useState('');
  const [sourceTitle, setSourceTitle] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [corroboratingEvidenceId, setCorroboratingEvidenceId] = useState('');

  const [isProcessing, setIsProcessing] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [publicationSuccess, setPublicationSuccess] = useState<{
    publishedCount: number;
    message: string;
  } | null>(null);

  useEffect(() => {
    async function loadData() {
      if (!id) return;
      setIsLoading(true);
      const b = await syntheticBulkImportRepository.getBatchById(id);
      if (b) {
        setBatch(b);
        setSourceOrg(b.sourceType === 'GOVERNMENT_PUBLICATION' ? 'Statutory Health Authority' : 'Facility Operations Desk');
        setSourceTitle(b.sourceCitation);
        setVerificationState(b.verificationState);
      }
      setIsLoading(false);
    }
    loadData();
  }, [id]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--color-surface)] flex flex-col">
        <OpsHeader activeRole={activeRole} activeUserId={activeUserId} />
        <OpsNav activeRole={activeRole} />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-16 text-center text-xs text-[var(--color-text-secondary)]">
          Loading import review workspace...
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
            Return to Bulk Imports
          </Link>
        </main>
      </div>
    );
  }

  const isUploader = batch.uploaderId === activeUserId;
  const isAuthorizedRole = activeRole === 'REVIEWER' || activeRole === 'ADMIN';

  // Handle Review Decision (APPROVE or REJECT)
  const handleReviewDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackError(null);

    if (isUploader) {
      setFeedbackError('Self-Review Violation: You uploaded this import. A different reviewer must approve or publish it.');
      return;
    }

    if (notes.trim().length < 5) {
      setFeedbackError('Please enter at least 5 characters of review notes.');
      return;
    }

    setIsProcessing(true);

    try {
      const updated = await bulkImportService.reviewBatch({
        batchId: batch.id,
        decision,
        reviewerId: activeUserId,
        notes,
        verificationState,
      });

      setBatch(updated);

      if (decision === 'REJECT') {
        router.push(`/ops/imports/${batch.id}`);
      } else {
        setIsProcessing(false);
      }
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : String(err));
      setIsProcessing(false);
    }
  };

  // Handle Controlled Publication
  const handleExecutePublication = async () => {
    setFeedbackError(null);

    if (isUploader) {
      setFeedbackError('Self-Publication Violation: You uploaded this import. A different reviewer must publish it.');
      return;
    }

    if (!sourceOrg.trim() || !sourceTitle.trim()) {
      setFeedbackError('Source Organization and Source Title are mandatory for provenance.');
      return;
    }

    if (verificationState === 'MEDIMESH_VERIFIED' && !corroboratingEvidenceId.trim() && !sourceUrl.trim()) {
      setFeedbackError('MEDIMESH_VERIFIED status requires documented independent corroborating evidence or source URL.');
      return;
    }

    setIsProcessing(true);

    try {
      const res = await bulkImportService.publishApprovedBatch({
        batchId: batch.id,
        reviewerId: activeUserId,
        verificationOptions: {
          verificationState,
          sourceType: batch.sourceType,
          sourceOrganization: sourceOrg.trim(),
          sourceTitle: sourceTitle.trim(),
          sourceUrl: sourceUrl.trim() || undefined,
          independentCorroboratingEvidenceId: corroboratingEvidenceId.trim() || undefined,
          verificationNotes: notes || 'Published through controlled bulk import pipeline.',
        },
      });

      setBatch(res.batch);
      const isPartial = res.batch.status === 'PARTIALLY_PUBLISHED';
      setPublicationSuccess({
        publishedCount: res.publishedRows,
        message: isPartial
          ? `Partially published ${res.publishedRows} records. ${res.batch.publicationErrors?.length || 0} row(s) failed publication checks and remain unpublished.`
          : `Successfully published ${res.publishedRows} records via ControlledPublicationService.`,
      });
      setIsProcessing(false);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : String(err));
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-surface)] flex flex-col">
      <OpsHeader activeRole={activeRole} activeUserId={activeUserId} />
      <OpsNav activeRole={activeRole} />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex items-center gap-2 text-xs text-[var(--color-text-secondary)]">
          <Link href={`/ops/imports/${batch.id}`} className="hover:text-primary transition-colors">
            ← Back to Batch Details
          </Link>
          <span>/</span>
          <span className="text-[var(--color-text-primary)] font-medium">Review & Publish</span>
        </div>

        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
            Operational Review & Controlled Publication
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)] mt-1">
            Review staged records, verify provenance evidence, and execute publication through the canonical pipeline.
          </p>
        </div>

        {/* Self-Review Block Warning */}
        {isUploader && (
          <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-700 dark:text-rose-400 space-y-1">
            <div className="font-bold flex items-center gap-2">
              <span>⛔</span>
              <span>Self-Review & Self-Publication Forbidden</span>
            </div>
            <p>
              You created/uploaded this import batch (<code>{batch.uploaderId}</code>). The MEDIMESH operational protocol enforces strict separation of duties: reviewers cannot review or publish their own submissions.
            </p>
          </div>
        )}

        {!isAuthorizedRole && (
          <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-700 dark:text-amber-400">
            ⚠️ You currently hold the <strong>{activeRole || 'GUEST'}</strong> role. Only <strong>REVIEWER</strong> or <strong>ADMIN</strong> can approve and publish imports.
          </div>
        )}

        {feedbackError && (
          <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-700 dark:text-rose-400 font-medium">
            ⚠️ {feedbackError}
          </div>
        )}

        {publicationSuccess && (
          <div className="p-5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs text-emerald-800 dark:text-emerald-300 space-y-3">
            <div className="font-bold text-sm flex items-center gap-2">
              <span>✓</span>
              <span>Controlled Publication Successful</span>
            </div>
            <p>{publicationSuccess.message}</p>
            <div className="pt-2">
              <Link
                href={`/ops/imports/${batch.id}`}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors"
              >
                View Published Batch Details →
              </Link>
            </div>
          </div>
        )}

        {/* Batch Overview Summary */}
        <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-6 space-y-3">
          <h2 className="text-sm font-bold text-[var(--color-text-primary)] border-b border-[var(--color-border-default)] pb-2">
            Batch Overview
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-[var(--color-text-secondary)] block">Target Entity:</span>
              <strong className="text-primary">{batch.targetEntityType}</strong>
            </div>
            <div>
              <span className="text-[var(--color-text-secondary)] block">Publishable Rows:</span>
              <strong className="text-emerald-600 dark:text-emerald-400">{batch.counts.validRows + batch.counts.warningRows}</strong> / {batch.counts.totalRows}
            </div>
            <div>
              <span className="text-[var(--color-text-secondary)] block">Current Status:</span>
              <strong className="text-[var(--color-text-primary)]">{batch.status}</strong>
            </div>
            <div>
              <span className="text-[var(--color-text-secondary)] block">Uploader:</span>
              <strong className="font-mono">{batch.uploaderId}</strong>
            </div>
          </div>
        </div>

        {/* Step 1: Decision Form */}
        {batch.status !== 'PUBLISHED' && batch.status !== 'APPROVED' && (
          <form onSubmit={handleReviewDecision} className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-bold text-[var(--color-text-primary)] border-b border-[var(--color-border-default)] pb-2">
              1. Reviewer Decision
            </h2>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-[var(--color-text-primary)] block mb-1">
                  Decision Outcome *
                </label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 cursor-pointer">
                    <input
                      type="radio"
                      name="decision"
                      value="APPROVE"
                      checked={decision === 'APPROVE'}
                      onChange={() => setDecision('APPROVE')}
                    />
                    Approve for Controlled Publication
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400 cursor-pointer">
                    <input
                      type="radio"
                      name="decision"
                      value="REJECT"
                      checked={decision === 'REJECT'}
                      onChange={() => setDecision('REJECT')}
                    />
                    Reject Entire Batch
                  </label>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--color-text-primary)] block mb-1">
                  Reviewer Notes & Rationale *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Document statutory verification review notes or rejection reason..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-[var(--color-surface)] border border-[var(--color-border-default)] rounded-lg p-2.5 text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-primary"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={isProcessing || isUploader || !isAuthorizedRole}
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow transition-colors disabled:opacity-50"
                >
                  {isProcessing ? 'Recording Decision...' : 'Record Review Decision →'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Step 2: Controlled Publication Form (when APPROVED) */}
        {batch.status === 'APPROVED' && !publicationSuccess && (
          <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-bold text-[var(--color-text-primary)] border-b border-[var(--color-border-default)] pb-2">
              2. Controlled Publication Execution
            </h2>

            <div className="p-3 bg-teal-500/10 border border-teal-500/30 rounded-lg text-xs text-teal-800 dark:text-teal-300">
              This batch is <strong>APPROVED</strong>. Publishing will create canonical <code>SourceProvenance</code>, sequential <code>RecordRevision (N+1)</code> records, write universal <code>AuditLogs</code>, and dispatch notifications via <code>ControlledPublicationService</code>.
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-[var(--color-text-primary)] block mb-1">
                  Verification State *
                </label>
                <select
                  value={verificationState}
                  onChange={(e) => setVerificationState(e.target.value as VerificationState)}
                  className="w-full bg-[var(--color-surface)] border border-[var(--color-border-default)] rounded-lg p-2 text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-primary"
                >
                  <option value="FACILITY_REPORTED">FACILITY_REPORTED (Reported by institution)</option>
                  <option value="MEDIMESH_VERIFIED">MEDIMESH_VERIFIED (Statutory or independent corroboration)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--color-text-primary)] block mb-1">
                  Source Organization *
                </label>
                <input
                  type="text"
                  required
                  value={sourceOrg}
                  onChange={(e) => setSourceOrg(e.target.value)}
                  className="w-full bg-[var(--color-surface)] border border-[var(--color-border-default)] rounded-lg p-2 text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-primary"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-[var(--color-text-primary)] block mb-1">
                  Source Title / Citation *
                </label>
                <input
                  type="text"
                  required
                  value={sourceTitle}
                  onChange={(e) => setSourceTitle(e.target.value)}
                  className="w-full bg-[var(--color-surface)] border border-[var(--color-border-default)] rounded-lg p-2 text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--color-text-primary)] block mb-1">
                  Source URL (Optional)
                </label>
                <input
                  type="url"
                  placeholder="https://health.karnataka.gov.in/gazette/..."
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  className="w-full bg-[var(--color-surface)] border border-[var(--color-border-default)] rounded-lg p-2 text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--color-text-primary)] block mb-1">
                  Corroborating Evidence ID (Required for MEDIMESH_VERIFIED)
                </label>
                <input
                  type="text"
                  placeholder="e.g. nabh-cert-2026-0881"
                  value={corroboratingEvidenceId}
                  onChange={(e) => setCorroboratingEvidenceId(e.target.value)}
                  className="w-full bg-[var(--color-surface)] border border-[var(--color-border-default)] rounded-lg p-2 text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-[var(--color-border-default)]">
              <button
                type="button"
                disabled={isProcessing || isUploader || !isAuthorizedRole}
                onClick={handleExecutePublication}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-lg transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {isProcessing ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Executing Controlled Publication...</span>
                  </>
                ) : (
                  <span>Publish {batch.counts.validRows + batch.counts.warningRows} Staged Records Now →</span>
                )}
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
