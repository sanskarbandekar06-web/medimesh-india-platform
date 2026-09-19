'use client';

/**
 * MEDIMESH INDIA 2.0 — Operational Queue Card
 *
 * Phase 09: Admin + Research Operations
 *
 * Displays a single operational queue item across:
 * - Facility Representations
 * - Hospital Proposals
 * - Public Corrections
 * - Research Submissions
 */

import React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export interface QueueCardProps {
  id: string;
  queueType: 'REPRESENTATION' | 'PROPOSAL' | 'CORRECTION' | 'RESEARCH';
  title: string;
  subtitle?: string;
  targetEntityType?: string;
  targetEntityId?: string | null;
  status: string;
  submitterId: string;
  timestamp: string;
  href: string;
  changeSummary?: string;
  className?: string;
}

export function QueueCard({
  id,
  queueType,
  title,
  subtitle,
  targetEntityType,
  targetEntityId,
  status,
  submitterId,
  timestamp,
  href,
  changeSummary,
  className,
}: QueueCardProps) {
  const getStatusBadge = (st: string) => {
    switch (st) {
      case 'APPROVED':
        return 'bg-emerald-50 text-emerald-800 border-emerald-300 font-bold';
      case 'PUBLISHED':
      case 'ACCEPTED':
        return 'bg-teal-100 text-teal-800 border-teal-300 font-bold';
      case 'UNDER_REVIEW':
        return 'bg-blue-50 text-blue-800 border-blue-300';
      case 'SUBMITTED':
      case 'REQUESTED':
        return 'bg-amber-50 text-amber-800 border-amber-300';
      case 'NEEDS_INFORMATION':
        return 'bg-purple-50 text-purple-800 border-purple-300';
      case 'REJECTED':
        return 'bg-rose-50 text-rose-800 border-rose-300';
      case 'UNABLE_TO_VERIFY':
        return 'bg-gray-100 text-gray-700 border-gray-300';
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200';
    }
  };

  const getQueueTypeBadge = (qt: string) => {
    switch (qt) {
      case 'REPRESENTATION':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'PROPOSAL':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'CORRECTION':
        return 'bg-orange-50 text-orange-700 border-orange-200';
      case 'RESEARCH':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200';
    }
  };

  const formattedDate = (() => {
    try {
      return new Date(timestamp).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return timestamp;
    }
  })();

  return (
    <div
      className={cn(
        'bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-4 sm:p-5 transition-shadow hover:shadow-md flex flex-col justify-between gap-4',
        className
      )}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={cn(
                'text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded border',
                getQueueTypeBadge(queueType)
              )}
            >
              {queueType}
            </span>
            <span className="font-mono text-[10px] text-[var(--color-text-muted)]">#{id}</span>
            {targetEntityType && (
              <span className="text-[10px] uppercase font-mono tracking-wide text-[var(--color-text-secondary)] bg-[var(--color-surface-sunken)] px-1.5 py-0.5 rounded border border-[var(--color-border-default)]">
                {targetEntityType}
                {targetEntityId ? ` • ${targetEntityId}` : ' (NEW)'}
              </span>
            )}
          </div>
          <span
            className={cn(
              'text-xs px-2.5 py-0.5 rounded-full border',
              getStatusBadge(status)
            )}
          >
            {status.replace(/_/g, ' ')}
          </span>
        </div>

        <h3 className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)]">
          {title}
        </h3>
        {subtitle && (
          <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
            {subtitle}
          </p>
        )}

        {changeSummary && (
          <div className="mt-2.5 p-2.5 rounded-md bg-[var(--color-surface-sunken)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-secondary)]">
            <span className="font-semibold text-[var(--color-text-primary)]">Summary: </span>
            {changeSummary}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--color-border-default)] text-xs text-[var(--color-text-muted)]">
        <div className="flex items-center gap-3">
          <span>By: <strong className="font-mono text-[var(--color-text-secondary)]">{submitterId}</strong></span>
          <span>•</span>
          <span>{formattedDate}</span>
        </div>

        <Link
          href={href}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-700 text-white hover:bg-teal-800 transition-colors shadow-xs"
        >
          Inspect & Review →
        </Link>
      </div>
    </div>
  );
}
