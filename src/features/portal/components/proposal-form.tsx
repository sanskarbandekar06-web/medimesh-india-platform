'use client';

/**
 * MEDIMESH INDIA 2.0 — Proposal Form
 *
 * Phase 08: Hospital Portal
 *
 * Controlled factual change proposal form.
 * Strictly writes proposals ONLY. Never modifies published records directly.
 */

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import type {
  ProposalTargetEntityType,
  ProposeChangeInput,
} from '../domain/index.ts';
import {
  getAllowedFieldsForTarget,
  type WhitelistFieldDefinition,
} from '../domain/index.ts';
import { InfoIcon, ShieldIcon } from '@/components/global/icons';

export interface ProposalFormProps {
  facilityId: string;
  facilitySlug: string;
  currentPublishedFacility: {
    operatingHours?: string;
    primaryPhone?: string;
    emergencyPhone?: string;
    email?: string;
    websiteUrl?: string;
    address?: string;
    locality?: string;
  };
  currentPublishedProfile?: {
    id: string;
    bedCapacityTotal?: number;
    icuBedCapacity?: number;
    traumaCapability?: boolean;
    emergencyIntakeOperational?: boolean;
    isMedicalCollege?: boolean;
    accreditationSummary?: string;
  } | null;
  onSubmit: (input: ProposeChangeInput) => Promise<void>;
  className?: string;
}

export function ProposalForm({
  facilityId,
  facilitySlug,
  currentPublishedFacility,
  currentPublishedProfile,
  onSubmit,
  className,
}: ProposalFormProps) {
  const router = useRouter();

  const [targetEntityType, setTargetEntityType] =
    useState<ProposalTargetEntityType>('FACILITY');
  const initialFields = getAllowedFieldsForTarget('FACILITY');
  const [targetField, setTargetField] = useState<string>(
    initialFields[0]?.field ?? 'operatingHours'
  );
  const [proposedValue, setProposedValue] = useState('');
  const [changeReason, setChangeReason] = useState('');
  const [officialSourceCitation, setOfficialSourceCitation] = useState('');
  const [initialEvidenceText, setInitialEvidenceText] = useState('');
  const [initialSourceUrl, setInitialSourceUrl] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Derive allowed fields for current entity type
  const availableFields = getAllowedFieldsForTarget(targetEntityType);

  // Determine target entity ID
  const targetEntityId =
    targetEntityType === 'FACILITY'
      ? facilityId
      : currentPublishedProfile?.id || `prof-${facilityId}`;

  // Helper to get published value for current field
  const getCurrentValue = (entityType: ProposalTargetEntityType, field: string): string => {
    if (entityType === 'FACILITY') {
      switch (field) {
        case 'operatingHours':
          return currentPublishedFacility.operatingHours || '(Not set)';
        case 'contact.primaryPhone':
          return currentPublishedFacility.primaryPhone || '(Not set)';
        case 'contact.emergencyPhone':
          return currentPublishedFacility.emergencyPhone || '(Not set)';
        case 'contact.email':
          return currentPublishedFacility.email || '(Not set)';
        case 'contact.websiteUrl':
          return currentPublishedFacility.websiteUrl || '(Not set)';
        case 'location.address':
          return currentPublishedFacility.address || '(Not set)';
        case 'location.locality':
          return currentPublishedFacility.locality || '(Not set)';
        default:
          return '(Not set)';
      }
    } else {
      if (!currentPublishedProfile) return '(No hospital profile published)';
      switch (field) {
        case 'bedCapacityTotal':
          return String(currentPublishedProfile.bedCapacityTotal ?? '(Not set)');
        case 'icuBedCapacity':
          return String(currentPublishedProfile.icuBedCapacity ?? '(Not set)');
        case 'traumaCapability':
          return currentPublishedProfile.traumaCapability ? 'true' : 'false';
        case 'emergencyIntakeOperational':
          return currentPublishedProfile.emergencyIntakeOperational ? 'true' : 'false';
        case 'isMedicalCollege':
          return currentPublishedProfile.isMedicalCollege ? 'true' : 'false';
        case 'accreditationSummary':
          return currentPublishedProfile.accreditationSummary || '(Not set)';
        default:
          return '(Not set)';
      }
    }
  };

  const handleEntityTypeChange = (type: ProposalTargetEntityType) => {
    setTargetEntityType(type);
    const newFields = getAllowedFieldsForTarget(type);
    setTargetField(newFields[0]?.field ?? '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!proposedValue.trim()) {
      setErrorMessage('Proposed value cannot be empty.');
      return;
    }
    if (changeReason.trim().length < 10) {
      setErrorMessage('Reason for change must contain at least 10 characters.');
      return;
    }
    if (officialSourceCitation.trim().length < 5) {
      setErrorMessage('Official source citation must contain at least 5 characters.');
      return;
    }

    try {
      setIsSubmitting(true);
      await onSubmit({
        facilityId,
        targetEntityType,
        targetEntityId,
        targetField,
        proposedValue: proposedValue.trim(),
        changeReason: changeReason.trim(),
        officialSourceCitation: officialSourceCitation.trim(),
        initialEvidenceText: initialEvidenceText.trim() || undefined,
        initialSourceUrl: initialSourceUrl.trim() || undefined,
      });

      router.push(`/portal/facilities/${facilitySlug}/changes`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An error occurred while submitting proposal.';
      setErrorMessage(msg);
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        'bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-6 shadow-sm',
        className
      )}
    >
      <div className="mb-6">
        <h2 className="text-xl font-bold text-[var(--color-text-primary)]">
          Submit Factual Change Proposal
        </h2>
        <p className="text-xs text-[var(--color-text-secondary)] mt-1">
          Propose an update to public descriptive information for this facility. All submissions require MEDIMESH documentation review.
        </p>
      </div>

      {errorMessage && (
        <div className="mb-6 p-3.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 flex items-start gap-2">
          <span className="font-semibold shrink-0">Error:</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Target Module Selection */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
        <div>
          <label className="block text-xs font-semibold text-[var(--color-text-primary)] mb-1">
            Target Category
          </label>
          <select
            value={targetEntityType}
            onChange={(e) => handleEntityTypeChange(e.target.value as ProposalTargetEntityType)}
            className="w-full text-xs p-2.5 bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-md text-[var(--color-text-primary)]"
          >
            <option value="FACILITY">Facility Contact & Operational Hours</option>
            <option value="HOSPITAL_PROFILE">Hospital Profile & Bed Capacity</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--color-text-primary)] mb-1">
            Field to Update
          </label>
          <select
            value={targetField}
            onChange={(e) => setTargetField(e.target.value)}
            className="w-full text-xs p-2.5 bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-md text-[var(--color-text-primary)]"
          >
            {availableFields.map((f: WhitelistFieldDefinition) => (
              <option key={f.field} value={f.field}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Published Snapshot Display */}
      <div className="mb-4 p-3 bg-[var(--color-surface-container)] rounded-md border border-[var(--color-border-default)] text-xs">
        <span className="font-semibold text-[var(--color-text-secondary)] block mb-1">
          Current Published Information (Snapshot):
        </span>
        <p className="text-[var(--color-text-primary)] font-mono break-words">
          {getCurrentValue(targetEntityType, targetField)}
        </p>
      </div>

      {/* Proposed Value */}
      <div className="mb-4">
        <label className="block text-xs font-semibold text-[var(--color-text-primary)] mb-1">
          Proposed Value <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          value={proposedValue}
          onChange={(e) => setProposedValue(e.target.value)}
          placeholder="Enter the proposed factual value"
          required
          className="w-full text-xs p-2.5 bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-md text-[var(--color-text-primary)] focus:outline-none focus:ring-1 focus:ring-teal-500"
        />
      </div>

      {/* Reason for Change */}
      <div className="mb-4">
        <label className="block text-xs font-semibold text-[var(--color-text-primary)] mb-1">
          Reason for Proposal / Context <span className="text-red-500">*</span>
        </label>
        <textarea
          rows={3}
          value={changeReason}
          onChange={(e) => setChangeReason(e.target.value)}
          placeholder="Explain why this change is necessary (minimum 10 characters)"
          required
          className="w-full text-xs p-2.5 bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-md text-[var(--color-text-primary)] focus:outline-none focus:ring-1 focus:ring-teal-500"
        />
      </div>

      {/* Official Source Citation */}
      <div className="mb-4">
        <label className="block text-xs font-semibold text-[var(--color-text-primary)] mb-1">
          Supporting Institutional / Public Documentation Citation <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          value={officialSourceCitation}
          onChange={(e) => setOfficialSourceCitation(e.target.value)}
          placeholder="e.g. Hospital Administration Notice No. 12/2026, Ground Floor Noticeboard"
          required
          className="w-full text-xs p-2.5 bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-md text-[var(--color-text-primary)] focus:outline-none focus:ring-1 focus:ring-teal-500"
        />
      </div>

      {/* Optional Initial Evidence Reference */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <div>
          <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
            Documentation Reference URL (Optional)
          </label>
          <input
            type="text"
            value={initialSourceUrl}
            onChange={(e) => setInitialSourceUrl(e.target.value)}
            placeholder="e.g. https://... or internal reference"
            className="w-full text-xs p-2.5 bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-md text-[var(--color-text-primary)] focus:outline-none focus:ring-1 focus:ring-teal-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
            Supporting Evidence Note (Optional)
          </label>
          <input
            type="text"
            value={initialEvidenceText}
            onChange={(e) => setInitialEvidenceText(e.target.value)}
            placeholder="e.g. Attached administrative circular copy"
            className="w-full text-xs p-2.5 bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-md text-[var(--color-text-primary)] focus:outline-none focus:ring-1 focus:ring-teal-500"
          />
        </div>
      </div>

      {/* Non-CMS Mandatory Disclaimer */}
      <div className="mb-6 p-4 bg-amber-50/70 border border-amber-200/80 rounded-md text-xs text-amber-900 flex items-start gap-2.5">
        <InfoIcon className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <strong>Review Notice:</strong> Submitting this information does not immediately update the public MEDIMESH profile. It will be reviewed before any published change is made.
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-4 border-t border-[var(--color-border-default)]">
        <button
          type="button"
          onClick={() => router.back()}
          className="px-4 py-2 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] border border-[var(--color-border-default)] rounded-md hover:bg-[var(--color-surface-container)] transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md transition-colors"
        >
          <ShieldIcon className="w-3.5 h-3.5" />
          {isSubmitting ? 'Submitting...' : 'Submit Change Proposal'}
        </button>
      </div>
    </form>
  );
}
