'use client';

/**
 * MEDIMESH INDIA 2.0 — Hospital Portal Header
 *
 * Phase 08: Hospital Portal
 *
 * Institutional Facility Workspace Header:
 * - Displays facility name, category, and location.
 * - Displays provenance context and verification state.
 * - Displays authenticated representative role & designation.
 * - Displays prominent synthetic demo disclosure banner.
 * - Emphasizes that this is a proposal workspace, NOT a CMS.
 */

import React from 'react';
import { cn } from '@/lib/utils';
import { ShieldIcon, InfoIcon, BuildingIcon } from '@/components/global/icons';

export interface PortalHeaderProps {
  facilityName: string;
  facilityCategory: string;
  city: string;
  state: string;
  verificationState: string;
  representativeDesignation: string;
  department?: string;
  className?: string;
}

export function PortalHeader({
  facilityName,
  facilityCategory,
  city,
  state,
  verificationState,
  representativeDesignation,
  department,
  className,
}: PortalHeaderProps) {
  return (
    <header className={cn('bg-[var(--color-surface-elevated)] border-b border-[var(--color-border-default)]', className)}>
      {/* Synthetic Demo Banner */}
      <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex items-center justify-between">
        <div className="flex items-center gap-2 max-w-5xl mx-auto w-full">
          <InfoIcon className="w-4 h-4 shrink-0 text-amber-600" />
          <span>
            <strong>Synthetic Demonstration Environment:</strong> This hospital record and portal workspace are illustrative models for testing. Zero live healthcare records are mutated.
          </span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-teal-700 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                <BuildingIcon className="w-3.5 h-3.5" />
                Institutional Workspace
              </span>
              <span className="text-xs text-[var(--color-text-muted)]">
                {facilityCategory} · {city}, {state}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[var(--color-text-primary)] tracking-tight">
              {facilityName}
            </h1>
            <p className="mt-1 text-xs text-[var(--color-text-secondary)] flex items-center gap-2">
              <span>Source Provenance: Facility-Reported</span>
              <span>·</span>
              <span>Verification State: {verificationState}</span>
            </p>
          </div>

          <div className="bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-lg p-3 text-xs flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-bold">
              <ShieldIcon className="w-4 h-4" />
            </div>
            <div>
              <p className="font-semibold text-[var(--color-text-primary)]">
                {representativeDesignation}
              </p>
              <p className="text-[var(--color-text-muted)]">
                {department ? `${department} · ` : ''}Authorized Representative
              </p>
            </div>
          </div>
        </div>

        {/* Non-CMS Submissions Banner */}
        <div className="mt-4 p-3 bg-blue-50/70 border border-blue-200/80 rounded-md text-xs text-blue-900 flex items-start gap-2">
          <InfoIcon className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <strong>Institutional Change Proposal System:</strong> Facility representatives propose factual updates with supporting evidence citations. Submitted proposals are reviewed by MEDIMESH before any published directory change is made. Zero direct edit access to live published profiles.
          </div>
        </div>
      </div>
    </header>
  );
}
