'use client';

/**
 * MEDIMESH INDIA 2.0 — Proposal Status Badge
 *
 * Phase 08: Hospital Portal
 *
 * Visual indicator communicating the lifecycle status of an institutional proposal:
 * SUBMITTED, UNDER_REVIEW, NEEDS_INFORMATION, ACCEPTED, REJECTED, UNABLE_TO_VERIFY.
 */

import React from 'react';
import { cn } from '@/lib/utils';
import type { ProposedChangeStatus } from '../domain/index.ts';

export interface ProposalStatusBadgeProps {
  status: ProposedChangeStatus;
  className?: string;
  size?: 'sm' | 'md';
}

const STATUS_CONFIG: Record<
  ProposedChangeStatus,
  { label: string; dotClass: string; containerClass: string }
> = {
  SUBMITTED: {
    label: 'Submitted for Review',
    dotClass: 'bg-slate-500',
    containerClass: 'bg-slate-100 text-slate-800 border-slate-200',
  },
  UNDER_REVIEW: {
    label: 'Under Review',
    dotClass: 'bg-blue-600',
    containerClass: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  NEEDS_INFORMATION: {
    label: 'Clarification Requested',
    dotClass: 'bg-amber-600 animate-pulse',
    containerClass: 'bg-amber-50 text-amber-900 border-amber-300',
  },
  ACCEPTED: {
    label: 'Accepted (Published)',
    dotClass: 'bg-teal-600',
    containerClass: 'bg-teal-50 text-teal-900 border-teal-200',
  },
  REJECTED: {
    label: 'Not Accepted',
    dotClass: 'bg-slate-400',
    containerClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  UNABLE_TO_VERIFY: {
    label: 'Unable to Verify',
    dotClass: 'bg-amber-500',
    containerClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
};

export function ProposalStatusBadge({
  status,
  className,
  size = 'md',
}: ProposalStatusBadgeProps) {
  const config = STATUS_CONFIG[status] ?? {
    label: status,
    dotClass: 'bg-slate-400',
    containerClass: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 font-medium border rounded-full',
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs',
        config.containerClass,
        className
      )}
    >
      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', config.dotClass)} />
      {config.label}
    </span>
  );
}
