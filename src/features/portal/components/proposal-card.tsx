'use client';

/**
 * MEDIMESH INDIA 2.0 — Proposal Card
 *
 * Phase 08: Hospital Portal
 *
 * Displays a summary card for an institutional factual change proposal.
 */

import React from 'react';
import Link from 'next/link';
import { cn, formatRelativeTime } from '@/lib/utils';
import type { FacilityProposedChange } from '../domain/index.ts';
import { getFieldLabel } from '../domain/index.ts';
import { ProposalStatusBadge } from './proposal-status-badge.tsx';
import { ArrowRightIcon } from '@/components/global/icons';

export interface ProposalCardProps {
  proposal: FacilityProposedChange;
  facilitySlug: string;
  className?: string;
}

export function ProposalCard({ proposal, facilitySlug, className }: ProposalCardProps) {
  const fieldLabel = getFieldLabel(proposal.targetEntityType, proposal.targetField);
  const evidenceCount = proposal.evidenceItems ? proposal.evidenceItems.length : 0;

  return (
    <div
      className={cn(
        'p-5 bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-lg shadow-sm hover:border-[var(--color-border-hover)] transition-all',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--color-border-default)]">
        <div>
          <span className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
            {proposal.targetEntityType} · Proposal #{proposal.id}
          </span>
          <h3 className="text-base font-semibold text-[var(--color-text-primary)]">
            {fieldLabel}
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <ProposalStatusBadge status={proposal.status} />
          <span className="text-xs text-[var(--color-text-muted)] whitespace-nowrap">
            {formatRelativeTime(proposal.submittedAt)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4 text-xs">
        <div className="p-3 bg-[var(--color-surface-container)] rounded border border-[var(--color-border-default)]">
          <span className="font-semibold text-[var(--color-text-secondary)] block mb-1">
            Current Published Snapshot:
          </span>
          <p className="text-[var(--color-text-primary)] font-mono break-words">
            {proposal.currentValueAtSubmission || '(Not set / Not published)'}
          </p>
        </div>

        <div className="p-3 bg-teal-50/50 rounded border border-teal-200">
          <span className="font-semibold text-teal-900 block mb-1">
            Proposed Value:
          </span>
          <p className="text-teal-950 font-mono font-medium break-words">
            {proposal.proposedValue}
          </p>
        </div>
      </div>

      <div className="text-xs text-[var(--color-text-secondary)] mb-4">
        <span className="font-semibold text-[var(--color-text-primary)]">Reason: </span>
        <span>{proposal.changeReason}</span>
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-[var(--color-border-default)] text-xs">
        <span className="text-[var(--color-text-muted)]">
          {evidenceCount} {evidenceCount === 1 ? 'evidence citation' : 'evidence citations'}
        </span>
        <Link
          href={`/portal/facilities/${facilitySlug}/changes/${proposal.id}`}
          className="inline-flex items-center gap-1 font-medium text-teal-700 hover:text-teal-800 hover:underline"
        >
          View Details & Clarification
          <ArrowRightIcon className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
