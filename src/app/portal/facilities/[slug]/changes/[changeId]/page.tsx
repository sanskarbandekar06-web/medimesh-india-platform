'use client';

/**
 * MEDIMESH INDIA 2.0 — Proposal Detail Page
 *
 * Phase 08: Hospital Portal
 *
 * Route: /portal/facilities/[slug]/changes/[changeId]
 * Detailed view of a change proposal, comparison against published snapshot,
 * reviewer clarification notes, and append-only documentation timeline.
 */

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useAuth } from '@/features/user/auth';
import { hospitalPortalService } from '@/features/portal/services';
import type { FacilityProposedChange, ProvideClarificationInput } from '@/features/portal/domain';
import { getFieldLabel } from '@/features/portal/domain';
import { ProposalStatusBadge } from '@/features/portal/components/proposal-status-badge.tsx';
import { EvidenceTimeline } from '@/features/portal/components/evidence-timeline.tsx';
import { ArrowLeftIcon } from '@/components/global/icons';

export default function ProposalDetailPage({
  params,
}: {
  params: Promise<{ slug: string; changeId: string }>;
}) {
  const resolvedParams = use(params);
  const slug = resolvedParams.slug;
  const changeId = resolvedParams.changeId;

  const { user } = useAuth();
  const [proposal, setProposal] = useState<FacilityProposedChange | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function fetchProposal() {
      if (!user) return;
      try {
        const data = await hospitalPortalService.getProposalDetails(user.id, changeId);
        if (isMounted) {
          setProposal(data);
          setIsLoading(false);
        }
      } catch (err: unknown) {
        if (isMounted) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Failed to load change proposal details.'
          );
          setIsLoading(false);
        }
      }
    }

    fetchProposal();
    return () => {
      isMounted = false;
    };
  }, [user, changeId]);

  const handleProvideClarification = async (input: ProvideClarificationInput) => {
    if (!user) return;
    const updated = await hospitalPortalService.provideClarification(user.id, input);
    setProposal(updated);
  };

  if (isLoading) {
    return (
      <div className="py-16 text-center">
        <div className="animate-spin w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full mx-auto mb-4" />
        <p className="text-xs text-[var(--color-text-secondary)]">Loading proposal details...</p>
      </div>
    );
  }

  if (errorMessage || !proposal) {
    return (
      <div className="max-w-2xl mx-auto py-12 text-center">
        <div className="bg-[var(--color-surface-elevated)] border border-red-200 rounded-xl p-8 shadow-sm">
          <h2 className="text-lg font-bold text-red-800">Proposal Not Found</h2>
          <p className="text-xs text-[var(--color-text-secondary)] mt-2 mb-6">
            {errorMessage || 'The requested change proposal record could not be found or you are not authorized to view it.'}
          </p>
          <Link
            href={`/portal/facilities/${slug}/changes`}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md"
          >
            <ArrowLeftIcon className="w-3.5 h-3.5" />
            Back to Proposals List
          </Link>
        </div>
      </div>
    );
  }

  const fieldLabel = getFieldLabel(proposal.targetEntityType, proposal.targetField);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <Link
          href={`/portal/facilities/${slug}/changes`}
          className="inline-flex items-center gap-1 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] mb-3"
        >
          <ArrowLeftIcon className="w-3.5 h-3.5" />
          Back to Change Proposals
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
              {proposal.targetEntityType} · Proposal #{proposal.id}
            </span>
            <h1 className="text-2xl font-bold text-[var(--color-text-primary)]">
              {fieldLabel}
            </h1>
          </div>
          <ProposalStatusBadge status={proposal.status} size="md" />
        </div>
      </div>

      {/* Side-by-Side Comparison: Published Snapshot vs Proposed Value */}
      <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-6 shadow-sm">
        <h2 className="text-sm font-bold text-[var(--color-text-primary)] mb-4">
          Information Comparison
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 bg-[var(--color-surface-container)] rounded-lg border border-[var(--color-border-default)]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-muted)] block mb-1">
              Current Published Information (Snapshot)
            </span>
            <p className="text-sm font-mono text-[var(--color-text-primary)] font-semibold break-words mt-2">
              {proposal.currentValueAtSubmission || '(Not set / Not published)'}
            </p>
            <p className="text-[11px] text-[var(--color-text-muted)] mt-2">
              Baseline recorded at time of proposal submission
            </p>
          </div>

          <div className="p-4 bg-teal-50/60 rounded-lg border border-teal-200">
            <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800 block mb-1">
              Proposed Information (Pending Review)
            </span>
            <p className="text-sm font-mono text-teal-950 font-bold break-words mt-2">
              {proposal.proposedValue}
            </p>
            <p className="text-[11px] text-teal-800/80 mt-2">
              Requires MEDIMESH review before public directory publication
            </p>
          </div>
        </div>

        {/* Change Context & Citation */}
        <div className="mt-6 pt-4 border-t border-[var(--color-border-default)] text-xs space-y-3">
          <div>
            <span className="font-semibold text-[var(--color-text-primary)] block mb-0.5">
              Reason for Proposal:
            </span>
            <p className="text-[var(--color-text-secondary)]">{proposal.changeReason}</p>
          </div>

          <div>
            <span className="font-semibold text-[var(--color-text-primary)] block mb-0.5">
              Official Institutional Citation:
            </span>
            <p className="text-[var(--color-text-secondary)] font-mono">{proposal.officialSourceCitation}</p>
          </div>

          <div className="flex items-center gap-4 text-[11px] text-[var(--color-text-muted)] pt-2">
            <span>Submitted: {new Date(proposal.submittedAt).toLocaleString()}</span>
            {proposal.resolvedAt && (
              <span>Resolved: {new Date(proposal.resolvedAt).toLocaleString()}</span>
            )}
          </div>
        </div>
      </div>

      {/* Evidence & Clarification Timeline */}
      <EvidenceTimeline
        proposal={proposal}
        onProvideClarification={handleProvideClarification}
      />
    </div>
  );
}
