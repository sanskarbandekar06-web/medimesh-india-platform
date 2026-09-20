'use client';

/**
 * MEDIMESH INDIA 2.0 — Evidence Inspector Component
 *
 * Phase 09: Admin + Research Operations
 *
 * Displays:
 * 1. Primary Source Citation & Source Type.
 * 2. Source URL with synthetic demo disclosure.
 * 3. Append-only list of submitted evidence records.
 * 4. Verification requirement warning: MEDIMESH_VERIFIED demands independent corroboration.
 */

import React from 'react';
import { cn } from '@/lib/utils';

export interface EvidenceItemDTO {
  id: string;
  evidenceText: string;
  sourceUrl?: string | null;
  submittedBy: string;
  submittedAt: string;
}

export interface EvidenceInspectorProps {
  sourceCitation: string;
  sourceType: string;
  sourceUrl?: string | null;
  evidenceItems?: EvidenceItemDTO[];
  verificationState?: string;
  className?: string;
}

export function EvidenceInspector({
  sourceCitation,
  sourceType,
  sourceUrl,
  evidenceItems = [],
  verificationState,
  className,
}: EvidenceInspectorProps) {
  const isSyntheticUrl = Boolean(
    sourceUrl && (sourceUrl.startsWith('synthetic://') || sourceUrl.includes('example.org'))
  );

  return (
    <div className={cn('space-y-4 text-xs', className)}>
      {/* Primary Source Card */}
      <div className="bg-[var(--color-surface-sunken)] p-3.5 rounded-lg border border-[var(--color-border-default)] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-[var(--color-text-primary)]">
            Primary Ingestion Source
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {verificationState && (
              <span className="font-mono text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                {verificationState}
              </span>
            )}
            <span className="font-mono text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
              {sourceType}
            </span>
          </div>
        </div>

        <div>
          <span className="text-[var(--color-text-muted)] block text-[11px]">Citation:</span>
          <p className="font-medium text-[var(--color-text-primary)] text-xs mt-0.5">
            {sourceCitation}
          </p>
        </div>

        {sourceUrl && (
          <div className="pt-1">
            <span className="text-[var(--color-text-muted)] block text-[11px]">Source Reference / Link:</span>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="font-mono text-[11px] text-teal-800 break-all bg-white px-2 py-0.5 rounded border border-[var(--color-border-default)]">
                {sourceUrl}
              </span>
              {isSyntheticUrl && (
                <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-300">
                  Synthetic Model Reference
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Verification State Corroboration Notice */}
      <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-lg text-blue-950">
        <strong className="block mb-1 text-[11px] font-bold uppercase tracking-wider text-blue-900">
          Verification Governance Rule
        </strong>
        <p className="text-xs">
          <strong>FACILITY_REPORTED</strong> reflects information declared by an authorized hospital representative.
          Promoting to <strong>MEDIMESH_VERIFIED</strong> requires documented independent corroborating evidence.
          Rejection as <strong>UNABLE_TO_VERIFY</strong> is permanent and non-publishable.
        </p>
      </div>

      {/* Evidence Timeline */}
      <div>
        <h4 className="font-semibold text-[var(--color-text-primary)] mb-2">
          Evidence Items ({evidenceItems.length})
        </h4>

        {evidenceItems.length === 0 ? (
          <div className="p-3 rounded-lg border border-dashed border-[var(--color-border-default)] text-center text-[var(--color-text-muted)]">
            No additional evidence items appended.
          </div>
        ) : (
          <div className="space-y-2.5">
            {evidenceItems.map((item, idx) => (
              <div
                key={item.id || idx}
                className="p-3 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-surface-elevated)] space-y-1.5"
              >
                <div className="flex items-center justify-between text-[11px] text-[var(--color-text-muted)]">
                  <span>
                    Item #{idx + 1} by <strong className="font-mono text-[var(--color-text-secondary)]">{item.submittedBy}</strong>
                  </span>
                  <span>
                    {(() => {
                      try {
                        return new Date(item.submittedAt).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        });
                      } catch {
                        return item.submittedAt;
                      }
                    })()}
                  </span>
                </div>

                <p className="text-[var(--color-text-primary)] font-normal text-xs leading-relaxed">
                  {item.evidenceText}
                </p>

                {item.sourceUrl && (
                  <div className="text-[11px] font-mono text-teal-800 break-all bg-[var(--color-surface-sunken)] p-1.5 rounded border border-[var(--color-border-default)]">
                    Ref: {item.sourceUrl}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
