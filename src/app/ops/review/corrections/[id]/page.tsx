'use client';

/**
 * MEDIMESH INDIA 2.0 — Public Correction Review & Publication Details
 *
 * Phase 09: Admin + Research Operations
 */

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useOpsRole } from '../../../ops-context';
import { reviewerOperationsService } from '@/features/admin-research/services/reviewer-operations-service.ts';
import { getDefaultRepository } from '@/features/data-architecture/index.ts';
import type { CorrectionSubmission, SourceType } from '@/features/data-architecture/domain/index.ts';
import { DiffViewer, EvidenceInspector, DecisionDialog } from '@/features/admin-research/components';

export default function CorrectionReviewDetailPage() {
  const params = useParams<{ id: string }>();
  const { activeUserId } = useOpsRole();

  const [correction, setCorrection] = useState<CorrectionSubmission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const correctionId = params?.id;

  const loadData = async () => {
    if (!correctionId) return;
    try {
      const data = await getDefaultRepository().getById(correctionId);
      setCorrection(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    async function fetchData() {
      if (!correctionId) return;
      try {
        const data = await getDefaultRepository().getById(correctionId);
        if (active) setCorrection(data);
      } catch (err: unknown) {
        if (active) setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    void fetchData();
    return () => {
      active = false;
    };
  }, [correctionId]);

  if (loading) {
    return <div className="p-8 text-center text-xs text-[var(--color-text-muted)]">Loading correction details...</div>;
  }

  if (!correction) {
    return (
      <div className="p-8 text-center border border-dashed rounded-xl space-y-3">
        <h2 className="text-base font-bold">Correction Not Found</h2>
        <p className="text-xs text-[var(--color-text-secondary)]">ID: {correctionId}</p>
        <Link href="/ops/review/corrections" className="text-xs text-teal-700 underline font-semibold">
          ← Back to Corrections Queue
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="border-b border-[var(--color-border-default)] pb-4">
        <Link
          href="/ops/review/corrections"
          className="text-xs text-teal-700 hover:underline font-medium inline-block mb-1"
        >
          ← Back to Corrections Queue
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-orange-100 text-orange-800 uppercase tracking-wider">
                {correction.targetEntityType}
              </span>
              <span className="text-xs font-mono text-[var(--color-text-secondary)]">
                {correction.id}
              </span>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full border bg-amber-50 text-amber-800 border-amber-300">
                {correction.status}
              </span>
            </div>
            <h1 className="text-xl font-bold text-[var(--color-text-primary)] mt-1">
              Field Correction: {correction.targetField}
            </h1>
            <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
              Target ID: <strong className="font-mono text-teal-800">{correction.targetEntityId}</strong> • Submitter: <strong className="font-mono">{correction.userId}</strong>
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-900 font-medium">
          {error}
        </div>
      )}

      {/* Diff Viewer */}
      <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-5 space-y-3">
        <h3 className="font-bold text-sm text-[var(--color-text-primary)]">
          Reported Value vs Baseline Snapshot
        </h3>
        <DiffViewer
          currentValue={correction.currentValueAtSubmission ?? correction.currentValue}
          proposedValue={correction.proposedValue}
          submittedRevisionId={correction.targetRevisionIdAtSubmission}
          currentRevisionId={correction.targetRevisionIdAtSubmission}
        />
      </div>

      {/* Evidence & Citation */}
      <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-5 space-y-3">
        <h3 className="font-bold text-sm text-[var(--color-text-primary)]">
          Public Submitter Justification & Citation
        </h3>
        <EvidenceInspector
          sourceCitation={correction.sourceCitation}
          sourceType="COMMUNITY_REPORTED"
          evidenceItems={correction.evidenceItems?.map((e) => ({
            id: e.id,
            evidenceText: e.evidenceText,
            sourceUrl: e.sourceUrl,
            submittedBy: e.submittedBy,
            submittedAt: e.submittedAt,
          }))}
        />
      </div>

      {/* Reviewer Decision Desk */}
      <DecisionDialog
        itemId={correction.id}
        itemType="CORRECTION"
        currentStatus={correction.status}
        reviewerId={activeUserId}
        onApprove={async (notes) => {
          await reviewerOperationsService.approveItem(activeUserId, 'CORRECTION', correction.id, notes);
          await loadData();
        }}
        onPublish={async (options) => {
          await reviewerOperationsService.publishApprovedItem(
            activeUserId,
            'CORRECTION',
            correction.id,
            {
              verificationState: options.verificationState,
              sourceType: options.sourceType as SourceType,
              sourceOrganization: options.sourceOrganization,
              sourceTitle: options.sourceTitle,
              sourceUrl: options.sourceUrl,
              verificationNotes: options.verificationNotes,
              independentCorroboratingEvidenceId: options.corroboratingEvidence,
            }
          );
          await loadData();
        }}
        onRequestClarification={async (notes) => {
          await reviewerOperationsService.requestClarification(activeUserId, 'CORRECTION', correction.id, notes);
          await loadData();
        }}
        onReject={async (notes) => {
          await reviewerOperationsService.rejectItem(activeUserId, 'CORRECTION', correction.id, notes);
          await loadData();
        }}
        onMarkUnableToVerify={async (notes) => {
          await reviewerOperationsService.markUnableToVerify(activeUserId, 'CORRECTION', correction.id, notes);
          await loadData();
        }}
      />
    </div>
  );
}
