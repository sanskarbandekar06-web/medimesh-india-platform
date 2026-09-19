'use client';

/**
 * MEDIMESH INDIA 2.0 — Representation Request Form
 *
 * Phase 08: Hospital Portal
 *
 * Form for authenticated facility representatives to apply for institutional workspace access.
 * Creates requests strictly in REQUESTED status.
 */

import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import type { RepresentationRequestInput } from '../domain/index.ts';
import { BuildingIcon, InfoIcon, ShieldIcon } from '@/components/global/icons';

export interface FacilityOption {
  id: string;
  name: string;
  city: string;
  state: string;
}

export interface RepresentationRequestFormProps {
  facilities: FacilityOption[];
  onRequestAccess: (input: RepresentationRequestInput) => Promise<void>;
  className?: string;
}

export function RepresentationRequestForm({
  facilities,
  onRequestAccess,
  className,
}: RepresentationRequestFormProps) {
  const [facilityId, setFacilityId] = useState(facilities[0]?.id || '');
  const [officialEmail, setOfficialEmail] = useState('');
  const [officialDesignation, setOfficialDesignation] = useState('');
  const [department, setDepartment] = useState('');
  const [workPhone, setWorkPhone] = useState('');
  const [authorizationDocumentUrl, setAuthorizationDocumentUrl] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!facilityId) {
      setErrorMessage('Please select a healthcare facility.');
      return;
    }
    if (!officialEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(officialEmail.trim())) {
      setErrorMessage('Please enter a valid institutional official email address.');
      return;
    }
    if (officialDesignation.trim().length < 2) {
      setErrorMessage('Official designation must be at least 2 characters.');
      return;
    }
    if (department.trim().length < 2) {
      setErrorMessage('Department must be at least 2 characters.');
      return;
    }
    if (workPhone.trim().length < 8) {
      setErrorMessage('Work telephone number must be at least 8 digits.');
      return;
    }

    try {
      setIsSubmitting(true);
      await onRequestAccess({
        facilityId,
        officialEmail: officialEmail.trim(),
        officialDesignation: officialDesignation.trim(),
        department: department.trim(),
        workPhone: workPhone.trim(),
        authorizationDocumentUrl: authorizationDocumentUrl.trim() || undefined,
      });

      setSuccessMessage(
        'Your representation request has been submitted successfully with status REQUESTED. Platform administrators will review your credentials before workspace access is granted.'
      );
      setOfficialEmail('');
      setOfficialDesignation('');
      setDepartment('');
      setWorkPhone('');
      setAuthorizationDocumentUrl('');
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while submitting your representation request.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={cn(
        'bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-6 shadow-sm',
        className
      )}
    >
      <div className="flex items-center gap-2 mb-2">
        <BuildingIcon className="w-5 h-5 text-teal-700" />
        <h2 className="text-lg font-bold text-[var(--color-text-primary)]">
          Request Institutional Representation
        </h2>
      </div>
      <p className="text-xs text-[var(--color-text-secondary)] mb-6">
        Apply for verified institutional access to propose factual profile updates for an authorized healthcare facility.
      </p>

      {successMessage && (
        <div className="mb-6 p-4 bg-teal-50 border border-teal-200 rounded-md text-xs text-teal-900 flex items-start gap-2">
          <ShieldIcon className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
          <div>{successMessage}</div>
        </div>
      )}

      {errorMessage && (
        <div className="mb-6 p-3.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
          {errorMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-[var(--color-text-primary)] mb-1">
            Healthcare Facility <span className="text-red-500">*</span>
          </label>
          <select
            value={facilityId}
            onChange={(e) => setFacilityId(e.target.value)}
            required
            className="w-full text-xs p-2.5 bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-md text-[var(--color-text-primary)]"
          >
            {facilities.map((fac) => (
              <option key={fac.id} value={fac.id}>
                {fac.name} ({fac.city}, {fac.state})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-primary)] mb-1">
              Official Institutional Email <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              value={officialEmail}
              onChange={(e) => setOfficialEmail(e.target.value)}
              placeholder="e.g. operations@hospital.org"
              required
              className="w-full text-xs p-2.5 bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-md text-[var(--color-text-primary)]"
            />
            <span className="text-[10px] text-[var(--color-text-muted)] block mt-0.5">
              Private institutional credential. Never displayed publicly.
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-primary)] mb-1">
              Official Designation <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={officialDesignation}
              onChange={(e) => setOfficialDesignation(e.target.value)}
              placeholder="e.g. Medical Superintendent, Admin Officer"
              required
              className="w-full text-xs p-2.5 bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-md text-[var(--color-text-primary)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-primary)] mb-1">
              Department / Office <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g. Clinical Operations, Hospital Administration"
              required
              className="w-full text-xs p-2.5 bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-md text-[var(--color-text-primary)]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-primary)] mb-1">
              Work Telephone Number <span className="text-red-500">*</span>
            </label>
            <input
              type="tel"
              value={workPhone}
              onChange={(e) => setWorkPhone(e.target.value)}
              placeholder="e.g. +91-80-00000000"
              required
              className="w-full text-xs p-2.5 bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-md text-[var(--color-text-primary)]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--color-text-primary)] mb-1">
            Supporting Authorization Document Reference / URL (Optional)
          </label>
          <input
            type="text"
            value={authorizationDocumentUrl}
            onChange={(e) => setAuthorizationDocumentUrl(e.target.value)}
            placeholder="e.g. Reference number or secure institutional link"
            className="w-full text-xs p-2.5 bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-md text-[var(--color-text-primary)]"
          />
          <span className="text-[10px] text-[var(--color-text-muted)] block mt-0.5">
            Internal reference for credential review. Never published on public facility profiles.
          </span>
        </div>

        <div className="p-3 bg-blue-50/70 border border-blue-200/80 rounded-md text-xs text-blue-900 flex items-start gap-2">
          <InfoIcon className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <strong>Reviewer Approval Required:</strong> Submitting this request places it in <code>REQUESTED</code> status. Access to the facility workspace is granted only after MEDIMESH administrators verify institutional authorization.
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md transition-colors"
          >
            <ShieldIcon className="w-3.5 h-3.5" />
            {isSubmitting ? 'Submitting Application...' : 'Submit Representation Request'}
          </button>
        </div>
      </form>
    </div>
  );
}
