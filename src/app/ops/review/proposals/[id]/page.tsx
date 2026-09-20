'use client';

/**
 * MEDIMESH INDIA 2.0 — Proposal Review & Publication Details
 *
 * Phase 09: Admin + Research Operations
 */

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useOpsRole } from '../../../ops-context';
import { reviewerOperationsService } from '@/features/admin-research/services/reviewer-operations-service.ts';
import { syntheticFacilityProposalRepository } from '@/features/portal/repositories/synthetic-portal-repository.ts';
import type { FacilityProposedChange } from '@/features/portal/domain/index.ts';
import type { SourceType } from '@/features/data-architecture/domain/index.ts';
import { DiffViewer, EvidenceInspector, DecisionDialog } from '@/features/admin-research/components';

export default function ProposalReviewDetailPage() {
  const params = useParams<{ id: string }>();
  const { activeUserId } = useOpsRole();

  const [proposal, setProposal] = useState<FacilityProposedChange | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const proposalId = params?.id;

  const loadData = async () => {
    if (!proposalId) return;
    try {
      const data = await syntheticFacilityProposalRepository.getById(proposalId);
      setProposal(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    async function fetchData() {
      if (!proposalId) return;
      try {
        const data = await syntheticFacilityProposalRepository.getById(proposalId);
        if (active) setProposal(data);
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
  }, [proposalId]);

  if (loading) {
    return <div className="p-8 text-center text-xs text-[var(--color-text-muted)]">Loading proposal details...</div>;
  }

  if (!proposal) {
    return (
      <div className="p-8 text-center border border-dashed rounded-xl space-y-3">
        <h2 className="text-base font-bold">Proposal Not Found</h2>
        <p className="text-xs text-[var(--color-text-secondary)]">ID: {proposalId}</p>
        <Link href="/ops/review/proposals" className="text-xs text-teal-700 underline font-semibold">
          ← Back to Proposals Queue
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="border-b border-[var(--color-border-default)] pb-4">
        <Link
          href="/ops/review/proposals"
          className="text-xs text-teal-700 hover:underline font-medium inline-block mb-1"
        >
          ← Back to Proposals Queue
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-100 text-sky-800 uppercase tracking-wider">
                {proposal.targetEntityType}
              </span>
              <span className="text-xs font-mono text-[var(--color-text-secondary)]">
                {proposal.id}
              </span>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full border bg-amber-50 text-amber-800 border-amber-300">
                {proposal.status}
              </span>
            </div>
            <h1 className="text-xl font-bold text-[var(--color-text-primary)] mt-1">
              Field Update: {proposal.targetField}
            </h1>
            <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
              Target ID: <strong className="font-mono text-teal-800">{proposal.targetEntityId}</strong> • Facility: <strong className="font-mono">{proposal.facilityId}</strong>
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
          Proposed Value vs Baseline Snapshot
        </h3>
        <DiffViewer
          currentValue={proposal.currentValueAtSubmission}
          proposedValue={proposal.proposedValue}
          submittedRevisionId={proposal.targetRevisionIdAtSubmission}
          currentRevisionId={proposal.targetRevisionIdAtSubmission}
        />
      </div>

      {/* Evidence & Justification */}
      <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-5 space-y-3">
        <h3 className="font-bold text-sm text-[var(--color-text-primary)]">
          Institutional Evidence & Citation
        </h3>
        <EvidenceInspector
          sourceCitation={proposal.officialSourceCitation}
          sourceType="FACILITY_REPORTED"
          sourceUrl={proposal.evidenceItems?.[0]?.sourceUrl}
          evidenceItems={proposal.evidenceItems?.map((e) => ({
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
        itemId={proposal.id}
        itemType="PROPOSAL"
        currentStatus={proposal.status}
        reviewerId={activeUserId}
        onApprove={async (notes) => {
          await reviewerOperationsService.approveItem(activeUserId, 'PROPOSAL', proposal.id, notes);
          await loadData();
        }}
        onPublish={async (options) => {
          await reviewerOperationsService.publishApprovedItem(
            activeUserId,
            'PROPOSAL',
            proposal.id,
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
          await reviewerOperationsService.requestClarification(activeUserId, 'PROPOSAL', proposal.id, notes);
          await loadData();
        }}
        onReject={async (notes) => {
          await reviewerOperationsService.rejectItem(activeUserId, 'PROPOSAL', proposal.id, notes);
          await loadData();
        }}
        onMarkUnableToVerify={async (notes) => {
          await reviewerOperationsService.markUnableToVerify(activeUserId, 'PROPOSAL', proposal.id, notes);
          await loadData();
        }}
      />
    </div>
  );
}
