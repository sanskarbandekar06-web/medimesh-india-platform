'use client';

/**
 * MEDIMESH INDIA 2.0 — Research Submission Details
 *
 * Phase 09: Admin + Research Operations
 */

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useOpsRole } from '../../ops-context';
import { researchOperationsService } from '@/features/admin-research/services/research-operations-service.ts';
import { syntheticResearchRepository } from '@/features/admin-research/repositories/synthetic-admin-repository.ts';
import type {
  ResearchSubmission,
  ResearchEvidenceItem,
} from '@/features/admin-research/domain/index.ts';
import { DiffViewer, EvidenceInspector } from '@/features/admin-research/components';

export default function ResearchDetailPage() {
  const params = useParams<{ id: string }>();
  const { activeUserId } = useOpsRole();

  const [submission, setSubmission] = useState<ResearchSubmission | null>(null);
  const [evidenceItems, setEvidenceItems] = useState<ResearchEvidenceItem[]>([]);
  const [newEvidence, setNewEvidence] = useState('');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const submissionId = params?.id;

  const loadData = async () => {
    if (!submissionId) return;
    try {
      const sub = await syntheticResearchRepository.getById(submissionId);
      if (sub) {
        setSubmission(sub);
        const evList = await syntheticResearchRepository.listEvidence(sub.id);
        setEvidenceItems(evList);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    async function fetchData() {
      if (!submissionId) return;
      try {
        const sub = await syntheticResearchRepository.getById(submissionId);
        if (sub && active) {
          setSubmission(sub);
          const evList = await syntheticResearchRepository.listEvidence(sub.id);
          if (active) setEvidenceItems(evList);
        }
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
  }, [submissionId]);

  const handleSubmitDraft = async () => {
    if (!submission) return;
    setActionLoading(true);
    setError(null);
    try {
      await researchOperationsService.submitDraft(submission.id, activeUserId);
      setSuccess('Draft successfully submitted to Reviewer Operations Queue!');
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleAppendEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submission || !newEvidence.trim()) return;
    setActionLoading(true);
    setError(null);
    try {
      await researchOperationsService.appendEvidence({
        submissionId: submission.id,
        evidenceText: newEvidence.trim(),
        sourceUrl: newSourceUrl.trim() || undefined,
        submittedBy: activeUserId,
      });
      setNewEvidence('');
      setNewSourceUrl('');
      setSuccess('Evidence item appended successfully!');
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-xs text-[var(--color-text-muted)]">Loading research submission...</div>;
  }

  if (!submission) {
    return (
      <div className="p-8 text-center border border-dashed rounded-xl space-y-3">
        <h2 className="text-base font-bold">Submission Not Found</h2>
        <p className="text-xs text-[var(--color-text-secondary)]">ID: {submissionId}</p>
        <Link href="/ops/research" className="text-xs text-teal-700 underline font-semibold">
          ← Back to Research Staging
        </Link>
      </div>
    );
  }

  const isOwner = submission.researcherId === activeUserId;
  const isCreate = !submission.targetEntityId;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="border-b border-[var(--color-border-default)] pb-4">
        <Link
          href="/ops/research"
          className="text-xs text-teal-700 hover:underline font-medium inline-block mb-1"
        >
          ← Back to Research Staging
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 uppercase tracking-wider">
                {submission.targetEntityType}
              </span>
              <span className="text-xs font-mono text-[var(--color-text-secondary)]">
                {submission.id}
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full border bg-blue-50 text-blue-800 border-blue-200">
                {submission.status}
              </span>
            </div>
            <h1 className="text-xl font-bold text-[var(--color-text-primary)] mt-1">
              {isCreate ? 'New Record Staging' : `Update to ${submission.targetEntityId}`}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {submission.status === 'DRAFT' && isOwner && (
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleSubmitDraft}
                className="px-4 py-2 rounded-lg text-xs font-bold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors shadow-xs"
              >
                {actionLoading ? 'Submitting...' : 'Submit for Review →'}
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-900 font-medium">
          {error}
        </div>
      )}

      {success && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-900 font-medium">
          {success}
        </div>
      )}

      {/* Metadata Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl text-xs">
        <div>
          <span className="text-[var(--color-text-muted)] block text-[11px]">Researcher:</span>
          <strong className="font-mono">{submission.researcherId}</strong>
        </div>
        <div>
          <span className="text-[var(--color-text-muted)] block text-[11px]">Mode:</span>
          <strong>{isCreate ? 'CREATE' : 'UPDATE'}</strong>
        </div>
        <div>
          <span className="text-[var(--color-text-muted)] block text-[11px]">Schema Version:</span>
          <strong className="font-mono">{submission.schemaVersion}</strong>
        </div>
        <div>
          <span className="text-[var(--color-text-muted)] block text-[11px]">Target Revision:</span>
          <strong className="font-mono">{submission.targetRevisionIdAtSubmission || 'None (New)'}</strong>
        </div>
      </div>

      {/* Structured Diff Viewer */}
      <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-5 space-y-3">
        <h3 className="font-bold text-sm text-[var(--color-text-primary)]">
          Staged vs Baseline Data Diff
        </h3>
        <DiffViewer
          currentValue={submission.currentValueAtSubmission}
          proposedValue={submission.stagedData}
          submittedRevisionId={submission.targetRevisionIdAtSubmission}
          currentRevisionId={submission.targetRevisionIdAtSubmission}
        />
      </div>

      {/* Evidence Inspector */}
      <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-5 space-y-3">
        <h3 className="font-bold text-sm text-[var(--color-text-primary)]">
          Ingestion Provenance & Evidence
        </h3>
        <EvidenceInspector
          sourceCitation={submission.sourceCitation}
          sourceType={submission.sourceType}
          sourceUrl={submission.sourceUrl}
          evidenceItems={evidenceItems}
        />

        {/* Append Evidence Form */}
        {(submission.status === 'DRAFT' || submission.status === 'NEEDS_INFORMATION') && (
          <form onSubmit={handleAppendEvidence} className="pt-4 border-t border-[var(--color-border-default)] space-y-3">
            <h4 className="font-semibold text-xs text-[var(--color-text-primary)]">
              Append Supporting Clarification Evidence
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <textarea
                rows={2}
                value={newEvidence}
                onChange={(e) => setNewEvidence(e.target.value)}
                placeholder="Enter additional evidence citation or registry link..."
                required
                className="w-full p-2 border border-[var(--color-border-default)] rounded-md text-xs sm:col-span-2"
              />
              <input
                type="text"
                value={newSourceUrl}
                onChange={(e) => setNewSourceUrl(e.target.value)}
                placeholder="Optional Source Document URL"
                className="w-full p-2 border border-[var(--color-border-default)] rounded-md text-xs font-mono"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-gray-800 text-white hover:bg-black transition-colors"
                >
                  {actionLoading ? 'Saving...' : '+ Append Evidence'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
