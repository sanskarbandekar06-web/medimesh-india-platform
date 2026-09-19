'use client';

/**
 * MEDIMESH INDIA 2.0 — Facility Representation Review Details
 *
 * Phase 09: Admin + Research Operations
 */

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useOpsRole } from '../../../ops-context';
import { reviewerOperationsService } from '@/features/admin-research/services/reviewer-operations-service.ts';
import { syntheticFacilityRepresentativeRepository } from '@/features/portal/repositories/synthetic-portal-repository.ts';
import type { FacilityRepresentative } from '@/features/portal/domain/index.ts';

export default function RepresentationDetailPage() {
  const params = useParams<{ id: string }>();
  const { activeUserId } = useOpsRole();

  const [rep, setRep] = useState<FacilityRepresentative | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const repId = params?.id;

  const loadData = async () => {
    if (!repId) return;
    try {
      const data = await syntheticFacilityRepresentativeRepository.getById(repId);
      setRep(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    async function fetchData() {
      if (!repId) return;
      try {
        const data = await syntheticFacilityRepresentativeRepository.getById(repId);
        if (active) setRep(data);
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
  }, [repId]);

  const handleDecision = async (decision: 'APPROVE' | 'REJECT') => {
    if (!rep) return;
    setError(null);
    setSuccess(null);
    setActionLoading(true);

    try {
      if (decision === 'REJECT' && (!rejectionReason || rejectionReason.trim().length < 10)) {
        throw new Error('Rejection reason must be at least 10 characters.');
      }

      await reviewerOperationsService.reviewFacilityRepresentative(
        activeUserId,
        rep.id,
        decision,
        decision === 'REJECT' ? rejectionReason.trim() : undefined
      );

      setSuccess(`Representation successfully ${decision === 'APPROVE' ? 'APPROVED' : 'REJECTED'}.`);
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-xs text-[var(--color-text-muted)]">Loading credentials...</div>;
  }

  if (!rep) {
    return (
      <div className="p-8 text-center border border-dashed rounded-xl space-y-3">
        <h2 className="text-base font-bold">Request Not Found</h2>
        <p className="text-xs text-[var(--color-text-secondary)]">ID: {repId}</p>
        <Link href="/ops/review/representations" className="text-xs text-teal-700 underline font-semibold">
          ← Back to Representations
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="border-b border-[var(--color-border-default)] pb-4">
        <Link
          href="/ops/review/representations"
          className="text-xs text-teal-700 hover:underline font-medium inline-block mb-1"
        >
          ← Back to Representations Queue
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 uppercase tracking-wider">
                Representation Request
              </span>
              <span className="text-xs font-mono text-[var(--color-text-secondary)]">
                {rep.id}
              </span>
              <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                rep.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-800 border-emerald-300' :
                rep.status === 'REJECTED' ? 'bg-rose-50 text-rose-800 border-rose-300' :
                'bg-amber-50 text-amber-800 border-amber-300'
              }`}>
                {rep.status}
              </span>
            </div>
            <h1 className="text-xl font-bold text-[var(--color-text-primary)] mt-1">
              {rep.officialDesignation} • Facility {rep.facilityId}
            </h1>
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

      {/* Safety Policy Notice */}
      <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl text-xs text-blue-950 space-y-1">
        <strong>Privacy & Security Boundary:</strong>
        <p className="leading-relaxed">
          Institutional representative contact details and authorization documents are private credentials isolated from public discovery.
          Approval unlocks hospital portal proposal tools only, and never implies certification or clinical endorsement of facility information.
        </p>
      </div>

      {/* Credential Details */}
      <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-5 space-y-4 text-xs">
        <h3 className="font-bold text-sm text-[var(--color-text-primary)] border-b border-[var(--color-border-default)] pb-2">
          Institutional Applicant Credentials
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <span className="text-[var(--color-text-muted)] block text-[11px]">Applicant User ID:</span>
            <strong className="font-mono text-xs text-[var(--color-text-primary)]">{rep.userId}</strong>
          </div>

          <div>
            <span className="text-[var(--color-text-muted)] block text-[11px]">Facility ID:</span>
            <strong className="font-mono text-xs text-teal-800">{rep.facilityId}</strong>
          </div>

          <div>
            <span className="text-[var(--color-text-muted)] block text-[11px]">Official Designation:</span>
            <strong className="text-xs text-[var(--color-text-primary)]">{rep.officialDesignation}</strong>
          </div>

          <div>
            <span className="text-[var(--color-text-muted)] block text-[11px]">Department / Unit:</span>
            <strong className="text-xs text-[var(--color-text-primary)]">{rep.department}</strong>
          </div>

          <div>
            <span className="text-[var(--color-text-muted)] block text-[11px]">Official Email:</span>
            <span className="font-mono text-xs text-indigo-900 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 inline-block">
              {rep.officialEmail}
            </span>
          </div>

          <div>
            <span className="text-[var(--color-text-muted)] block text-[11px]">Work Phone:</span>
            <strong className="font-mono text-xs text-[var(--color-text-primary)]">{rep.workPhone}</strong>
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--color-border-default)]">
          <span className="text-[var(--color-text-muted)] block text-[11px] mb-1">Authorization Document:</span>
          <div className="p-2.5 bg-[var(--color-surface-sunken)] rounded-lg border border-[var(--color-border-default)] flex items-center justify-between gap-2 flex-wrap font-mono text-xs">
            <span className="text-teal-900 break-all">{rep.authorizationDocumentUrl}</span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-200">
              Synthetic Doc
            </span>
          </div>
        </div>
      </div>

      {/* Reviewer Action Box */}
      {rep.status === 'REQUESTED' ? (
        <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-5 space-y-4 text-xs">
          <h3 className="font-bold text-sm text-[var(--color-text-primary)]">
            Reviewer Decision Desk
          </h3>

          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
              Rejection Reason (Required if rejecting, minimum 10 characters):
            </label>
            <textarea
              rows={2}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="State institutional credential deficiency or reason for denying hospital portal access..."
              className="w-full p-2 border border-[var(--color-border-default)] rounded-md bg-white text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={actionLoading}
              onClick={() => handleDecision('REJECT')}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-rose-700 text-white hover:bg-rose-800 transition-colors shadow-xs"
            >
              Reject Request
            </button>
            <button
              type="button"
              disabled={actionLoading}
              onClick={() => handleDecision('APPROVE')}
              className="px-4 py-2 rounded-lg text-xs font-bold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors shadow-xs"
            >
              Approve Representation Access ✓
            </button>
          </div>
        </div>
      ) : (
        <div className="p-4 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-700 text-center">
          Representation request was resolved as <strong>{rep.status}</strong> by{' '}
          <code>{rep.reviewedBy || 'reviewer'}</code> on {rep.reviewedAt || 'N/A'}.
        </div>
      )}
    </div>
  );
}
