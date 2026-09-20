'use client';

/**
 * MEDIMESH INDIA 2.0 — Evidence Timeline & Clarification Workflow
 *
 * Phase 08: Hospital Portal
 *
 * Displays proposal audit timeline, reviewer clarification requests,
 * append-only documentation history, and clarification submission when in NEEDS_INFORMATION.
 */

import React, { useState } from 'react';
import { cn, formatRelativeTime } from '@/lib/utils';
import type {
  FacilityProposedChange,
  ProvideClarificationInput,
} from '../domain/index.ts';
import { InfoIcon, ShieldIcon } from '@/components/global/icons';

export interface EvidenceTimelineProps {
  proposal: FacilityProposedChange;
  onProvideClarification: (input: ProvideClarificationInput) => Promise<void>;
  className?: string;
}

export function EvidenceTimeline({
  proposal,
  onProvideClarification,
  className,
}: EvidenceTimelineProps) {
  const [evidenceText, setEvidenceText] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canClarify = proposal.status === 'NEEDS_INFORMATION';

  const handleClarifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (evidenceText.trim().length < 10) {
      setErrorMsg('Clarification text must contain at least 10 characters.');
      return;
    }

    try {
      setIsSubmitting(true);
      await onProvideClarification({
        proposalId: proposal.id,
        evidenceText: evidenceText.trim(),
        sourceUrl: sourceUrl.trim() || undefined,
      });
      setEvidenceText('');
      setSourceUrl('');
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to submit clarification documentation.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={cn('space-y-6', className)}>
      {/* Reviewer Clarification Alert if in NEEDS_INFORMATION */}
      {proposal.status === 'NEEDS_INFORMATION' && (
        <div className="p-4 bg-amber-50 border border-amber-300 rounded-lg text-xs text-amber-900">
          <div className="flex items-start gap-2.5">
            <InfoIcon className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-amber-950">Clarification Requested by Reviewer</p>
              <p className="mt-1 text-amber-900">
                {proposal.reviewerNotes ||
                  'The reviewer has requested additional supporting institutional documentation to substantiate this proposed change.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Historical Review Notes when in terminal or resolved state */}
      {proposal.reviewerNotes && proposal.status !== 'NEEDS_INFORMATION' && (
        <div className="p-4 bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-lg text-xs text-[var(--color-text-secondary)]">
          <span className="font-semibold text-[var(--color-text-primary)] block mb-1">
            Reviewer Notes / Verification Context:
          </span>
          <p>{proposal.reviewerNotes}</p>
        </div>
      )}

      {/* Append-Only Evidence List */}
      <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-lg p-5">
        <h4 className="text-sm font-semibold text-[var(--color-text-primary)] mb-4">
          Supporting Institutional / Public Documentation History
        </h4>

        {(!proposal.evidenceItems || proposal.evidenceItems.length === 0) ? (
          <p className="text-xs text-[var(--color-text-muted)] italic">
            No attached evidence files recorded for this proposal.
          </p>
        ) : (
          <ul className="space-y-3">
            {proposal.evidenceItems.map((item, idx) => (
              <li
                key={item.id || idx}
                className="p-3 bg-[var(--color-surface-container)] rounded border border-[var(--color-border-default)] text-xs"
              >
                <div className="flex items-center justify-between text-[var(--color-text-muted)] mb-1">
                  <span>Evidence #{idx + 1}</span>
                  <span>{formatRelativeTime(item.submittedAt)}</span>
                </div>
                <p className="text-[var(--color-text-primary)] font-medium">
                  {item.evidenceText}
                </p>
                {item.sourceUrl && (
                  <p className="mt-1.5 text-[var(--color-text-secondary)] font-mono truncate">
                    Reference: {item.sourceUrl}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Clarification Submission Form (ONLY visible when in NEEDS_INFORMATION) */}
      {canClarify && (
        <div className="bg-[var(--color-surface-elevated)] border border-amber-200 rounded-lg p-5">
          <div className="flex items-center gap-2 mb-3">
            <ShieldIcon className="w-4 h-4 text-amber-700" />
            <h4 className="text-sm font-semibold text-amber-950">
              Provide Supporting Documentation
            </h4>
          </div>
          <p className="text-xs text-[var(--color-text-secondary)] mb-4">
            Append additional institutional evidence or context to address the reviewer&apos;s request. Submitted evidence is append-only and cannot be altered retrospectively.
          </p>

          {errorMsg && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleClarifySubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--color-text-primary)] mb-1">
                Supporting Explanation / Context <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                value={evidenceText}
                onChange={(e) => setEvidenceText(e.target.value)}
                placeholder="Describe the attached evidence or institutional verification context (minimum 10 characters)"
                required
                className="w-full text-xs p-2.5 bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-md text-[var(--color-text-primary)] focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--color-text-primary)] mb-1">
                Documentation Reference URL or Identifier (Optional)
              </label>
              <input
                type="text"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="e.g. Reference memo URL or internal circular identifier"
                className="w-full text-xs p-2.5 bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-md text-[var(--color-text-primary)] focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 disabled:opacity-50 rounded-md transition-colors"
              >
                {isSubmitting ? 'Submitting...' : 'Submit Clarification & Return to Review'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
