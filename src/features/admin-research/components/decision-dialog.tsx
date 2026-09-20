'use client';

/**
 * MEDIMESH INDIA 2.0 — Review Decision & Publication Control Dialog
 *
 * Phase 09: Admin + Research Operations
 *
 * Enforces the strict APPROVED-Only and Explicit Publication boundaries:
 * 1. Step 1: Decision to APPROVE, REJECT, REQUEST CLARIFICATION, or mark UNABLE TO VERIFY.
 * 2. APPROVED != PUBLISHED: Approval never mutates live data.
 * 3. Step 2: Explicit Publication Dialog (active ONLY for APPROVED items).
 *    - Strict verification state selection (FACILITY_REPORTED vs MEDIMESH_VERIFIED).
 *    - Enforces independent corroborating evidence if MEDIMESH_VERIFIED is chosen.
 *    - Delegates to ControlledPublicationService.
 */

import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import type { ReviewDecision } from '../domain/index.ts';

export interface DecisionDialogProps {
  itemId: string;
  itemType: 'RESEARCH' | 'PROPOSAL' | 'CORRECTION';
  currentStatus: string;
  reviewerId: string;
  onApprove: (notes?: string) => Promise<void>;
  onReject: (notes: string) => Promise<void>;
  onRequestClarification: (notes: string) => Promise<void>;
  onMarkUnableToVerify: (notes: string) => Promise<void>;
  onPublish: (options: {
    verificationState: 'FACILITY_REPORTED' | 'MEDIMESH_VERIFIED';
    sourceType: string;
    sourceOrganization: string;
    sourceTitle: string;
    sourceUrl?: string;
    verificationNotes?: string;
    corroboratingEvidence?: string;
  }) => Promise<void>;
  className?: string;
}

export function DecisionDialog({
  itemId,
  itemType,
  currentStatus,
  reviewerId,
  onApprove,
  onReject,
  onRequestClarification,
  onMarkUnableToVerify,
  onPublish,
  className,
}: DecisionDialogProps) {
  const [selectedAction, setSelectedAction] = useState<ReviewDecision | 'PUBLISH'>('APPROVE');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Publication state controls
  const [verificationState, setVerificationState] = useState<'FACILITY_REPORTED' | 'MEDIMESH_VERIFIED'>('FACILITY_REPORTED');
  const [sourceType, setSourceType] = useState('OFFICIAL_FACILITY_PORTAL');
  const [sourceOrg, setSourceOrg] = useState('Hospital Administration Office');
  const [sourceTitle, setSourceTitle] = useState('Verified Operational Documentation Review');
  const [sourceUrl, setSourceUrl] = useState('synthetic://ops/verified-docket.pdf');
  const [corroboratingEvidence, setCorroboratingEvidence] = useState('');

  const isApproved = currentStatus === 'APPROVED';
  const isTerminal =
    currentStatus === 'PUBLISHED' ||
    currentStatus === 'ACCEPTED' ||
    currentStatus === 'REJECTED' ||
    currentStatus === 'UNABLE_TO_VERIFY' ||
    currentStatus === 'ARCHIVED';

  const handleSubmit = async () => {
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      if (selectedAction === 'APPROVE') {
        await onApprove(notes || undefined);
        setSuccess('Item successfully marked as APPROVED. Ready for controlled publication.');
      } else if (selectedAction === 'REJECT') {
        if (!notes || notes.trim().length < 10) {
          throw new Error('Rejection requires detailed notes (minimum 10 characters).');
        }
        await onReject(notes);
        setSuccess('Item successfully marked as REJECTED.');
      } else if (selectedAction === 'NEEDS_INFORMATION') {
        if (!notes || notes.trim().length < 10) {
          throw new Error('Clarification requests require detailed notes (minimum 10 characters).');
        }
        await onRequestClarification(notes);
        setSuccess('Clarification request issued to submitter.');
      } else if (selectedAction === 'UNABLE_TO_VERIFY') {
        if (!notes || notes.trim().length < 10) {
          throw new Error('Unable-to-verify outcomes require explanation (minimum 10 characters).');
        }
        await onMarkUnableToVerify(notes);
        setSuccess('Item marked as UNABLE_TO_VERIFY.');
      } else if (selectedAction === 'PUBLISH') {
        if (!isApproved) {
          throw new Error('Publication Error: Only items in APPROVED status may be published.');
        }
        if (verificationState === 'MEDIMESH_VERIFIED' && (!corroboratingEvidence || corroboratingEvidence.trim().length < 10)) {
          throw new Error('Verification State Error: MEDIMESH_VERIFIED requires documented independent corroborating evidence (min 10 characters).');
        }

        await onPublish({
          verificationState,
          sourceType,
          sourceOrganization: sourceOrg,
          sourceTitle,
          sourceUrl: sourceUrl.trim() || undefined,
          verificationNotes: notes.trim() || undefined,
          corroboratingEvidence: corroboratingEvidence.trim() || undefined,
        });

        setSuccess('Explicit publication transaction committed successfully.');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={cn(
        'bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-5 shadow-xs space-y-4 text-xs',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border-default)] pb-3">
        <div>
          <h3 className="font-bold text-sm text-[var(--color-text-primary)]">
            Reviewer Decision Desk
          </h3>
          <p className="text-[var(--color-text-secondary)] text-xs mt-0.5">
            {itemType && itemId && (
              <>Target: <strong className="font-mono">{itemType} #{itemId}</strong> • </>
            )}
            Reviewer ID: <strong className="font-mono text-teal-800">{reviewerId}</strong> • Current Status: <strong className="font-mono">{currentStatus}</strong>
          </p>
        </div>

        {isApproved && (
          <span className="px-2.5 py-1 rounded bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold uppercase tracking-wider text-[11px]">
            Ready For Publication
          </span>
        )}
      </div>

      {/* Critical Architecture Banner */}
      <div className="p-2.5 bg-blue-50/60 border border-blue-200 rounded-lg text-blue-900">
        <strong>Architectural Invariant:</strong> APPROVED != PUBLISHED. Approving an item marks it as certified by review, but does NOT modify public data. Publication requires an explicit publication transaction.
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-300 rounded-lg text-rose-900 font-medium">
          {error}
        </div>
      )}

      {success && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-lg text-emerald-900 font-medium">
          {success}
        </div>
      )}

      {!isTerminal ? (
        <div className="space-y-4">
          {/* Action Tabs */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isApproved}
              onClick={() => setSelectedAction('APPROVE')}
              className={cn(
                'px-3 py-1.5 rounded-md font-semibold border transition-all',
                selectedAction === 'APPROVE'
                  ? 'bg-emerald-700 text-white border-emerald-800'
                  : 'bg-white text-emerald-900 border-emerald-300 hover:bg-emerald-50',
                isApproved && 'opacity-40 cursor-not-allowed'
              )}
            >
              1. Approve Item
            </button>

            <button
              type="button"
              disabled={!isApproved}
              onClick={() => setSelectedAction('PUBLISH')}
              className={cn(
                'px-3 py-1.5 rounded-md font-semibold border transition-all',
                selectedAction === 'PUBLISH'
                  ? 'bg-teal-700 text-white border-teal-800 shadow-xs'
                  : 'bg-white text-teal-900 border-teal-300 hover:bg-teal-50',
                !isApproved && 'opacity-40 cursor-not-allowed'
              )}
            >
              2. Publish Approved Record →
            </button>

            <button
              type="button"
              onClick={() => setSelectedAction('NEEDS_INFORMATION')}
              className={cn(
                'px-3 py-1.5 rounded-md font-medium border transition-all',
                selectedAction === 'NEEDS_INFORMATION'
                  ? 'bg-purple-700 text-white border-purple-800'
                  : 'bg-white text-purple-900 border-purple-300 hover:bg-purple-50'
              )}
            >
              Request Clarification
            </button>

            <button
              type="button"
              onClick={() => setSelectedAction('REJECT')}
              className={cn(
                'px-3 py-1.5 rounded-md font-medium border transition-all',
                selectedAction === 'REJECT'
                  ? 'bg-rose-700 text-white border-rose-800'
                  : 'bg-white text-rose-900 border-rose-300 hover:bg-rose-50'
              )}
            >
              Reject
            </button>

            <button
              type="button"
              onClick={() => setSelectedAction('UNABLE_TO_VERIFY')}
              className={cn(
                'px-3 py-1.5 rounded-md font-medium border transition-all',
                selectedAction === 'UNABLE_TO_VERIFY'
                  ? 'bg-gray-700 text-white border-gray-800'
                  : 'bg-white text-gray-800 border-gray-300 hover:bg-gray-50'
              )}
            >
              Unable to Verify
            </button>
          </div>

          {/* Action-Specific Inputs */}
          {selectedAction === 'PUBLISH' ? (
            <div className="space-y-3 p-4 bg-teal-50/50 border border-teal-200 rounded-lg">
              <h4 className="font-bold text-teal-950 text-xs">
                Controlled Publication Engine Configuration
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[11px] text-[var(--color-text-secondary)] mb-1">
                    Target Verification State *
                  </label>
                  <select
                    value={verificationState}
                    onChange={(e) => setVerificationState(e.target.value as 'FACILITY_REPORTED' | 'MEDIMESH_VERIFIED')}
                    className="w-full p-2 border border-[var(--color-border-default)] rounded-md bg-white text-xs font-semibold text-[var(--color-text-primary)]"
                  >
                    <option value="FACILITY_REPORTED">FACILITY_REPORTED (Institutional Declaration)</option>
                    <option value="MEDIMESH_VERIFIED">MEDIMESH_VERIFIED (Independently Corroborated)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[11px] text-[var(--color-text-secondary)] mb-1">
                    Source Type
                  </label>
                  <input
                    type="text"
                    value={sourceType}
                    onChange={(e) => setSourceType(e.target.value)}
                    className="w-full p-2 border border-[var(--color-border-default)] rounded-md bg-white text-xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[11px] text-[var(--color-text-secondary)] mb-1">
                    Source Organization *
                  </label>
                  <input
                    type="text"
                    value={sourceOrg}
                    onChange={(e) => setSourceOrg(e.target.value)}
                    className="w-full p-2 border border-[var(--color-border-default)] rounded-md bg-white text-xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[11px] text-[var(--color-text-secondary)] mb-1">
                    Source Title *
                  </label>
                  <input
                    type="text"
                    value={sourceTitle}
                    onChange={(e) => setSourceTitle(e.target.value)}
                    className="w-full p-2 border border-[var(--color-border-default)] rounded-md bg-white text-xs"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-[11px] text-[var(--color-text-secondary)] mb-1">
                    Source URL
                  </label>
                  <input
                    type="text"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    className="w-full p-2 border border-[var(--color-border-default)] rounded-md bg-white text-xs"
                  />
                </div>
              </div>

              {verificationState === 'MEDIMESH_VERIFIED' && (
                <div className="p-3 bg-amber-50 border border-amber-300 rounded-md space-y-1.5">
                  <label className="block font-bold text-amber-950 text-[11px]">
                    Documented Independent Corroborating Evidence (Required for MEDIMESH_VERIFIED) *
                  </label>
                  <textarea
                    rows={2}
                    value={corroboratingEvidence}
                    onChange={(e) => setCorroboratingEvidence(e.target.value)}
                    placeholder="Reference independent public registry, official gazette, or external verifiable documentation..."
                    className="w-full p-2 border border-amber-300 rounded bg-white text-xs"
                  />
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="block font-semibold text-[11px] text-[var(--color-text-secondary)] mb-1">
                Review Notes & Reasoning {selectedAction !== 'APPROVE' && '(Required, min 10 chars)'}
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Enter auditable verification justification or clarification request..."
                className="w-full p-2 border border-[var(--color-border-default)] rounded-md bg-white text-xs"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={loading}
              onClick={handleSubmit}
              className={cn(
                'px-4 py-2 rounded-lg font-bold text-white shadow-xs transition-all',
                selectedAction === 'PUBLISH'
                  ? 'bg-teal-700 hover:bg-teal-800'
                  : selectedAction === 'APPROVE'
                  ? 'bg-emerald-700 hover:bg-emerald-800'
                  : 'bg-gray-800 hover:bg-black',
                loading && 'opacity-50 cursor-wait'
              )}
            >
              {loading ? 'Processing...' : `Confirm: ${selectedAction.replace(/_/g, ' ')}`}
            </button>
          </div>
        </div>
      ) : (
        <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg text-center text-gray-600">
          This record has reached its terminal lifecycle status (<strong>{currentStatus}</strong>). No further reviews permitted.
        </div>
      )}
    </div>
  );
}
