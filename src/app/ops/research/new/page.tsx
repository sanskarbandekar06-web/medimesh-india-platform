'use client';

/**
 * MEDIMESH INDIA 2.0 — New Research Staging Form
 *
 * Phase 09: Admin + Research Operations
 */

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useOpsRole } from '../../ops-context';
import { researchOperationsService } from '@/features/admin-research/services/research-operations-service.ts';
import { stagingPayloadValidator } from '@/features/admin-research/services/staging-payload-validator.ts';
import type { OperationalTargetEntityType } from '@/features/admin-research/domain/index.ts';
import type { SourceType } from '@/features/data-architecture/domain/enums.ts';

export default function NewResearchPage() {
  const router = useRouter();
  const { activeRole, activeUserId } = useOpsRole();

  const [mode, setMode] = useState<'CREATE' | 'UPDATE'>('UPDATE');
  const [targetEntityType, setTargetEntityType] = useState<OperationalTargetEntityType>('SERVICE');
  const [targetEntityId, setTargetEntityId] = useState('svc-004');

  // Staged data fields
  const [name, setName] = useState('128-Slice Multi-Detector CT Scan');
  const [category, setCategory] = useState('Diagnostic Imaging');
  const [description, setDescription] = useState('Advanced diagnostic imaging with multi-slice cardiac scanning protocols.');
  const [rateInr, setRateInr] = useState('6500');

  // Source & Evidence fields
  const [sourceCitation, setSourceCitation] = useState('National Technical Health Circular 2026');
  const [sourceType, setSourceType] = useState('PUBLIC_REGISTRY');
  const [sourceUrl, setSourceUrl] = useState('synthetic://registry/circular-2026.pdf');
  const [initialEvidence, setInitialEvidence] = useState('Verified technical specifications published in official circular.');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (activeRole !== 'RESEARCHER' && activeRole !== 'ADMIN') {
    return (
      <div className="p-8 text-center bg-rose-50 border border-rose-200 rounded-xl space-y-3">
        <h2 className="text-base font-bold text-rose-900">Access Restricted</h2>
        <p className="text-xs text-rose-800">
          Only researchers and admins can stage new research records.
        </p>
      </div>
    );
  }

  const buildStagedPayload = (): Record<string, unknown> => {
    if (targetEntityType === 'SERVICE') {
      return { name, category, description };
    } else if (targetEntityType === 'TARIFF') {
      return { serviceName: name, category, standardRateInr: Number(rateInr) };
    } else if (targetEntityType === 'FACILITY') {
      return { name, category, description, 'contact.emergencyPhone': '+91-20-66455100' };
    } else {
      return { bedCapacityTotal: 120, icuBedCapacity: 24, traumaCapability: true };
    }
  };

  const handlePreflight = () => {
    const payload = buildStagedPayload();
    const res = stagingPayloadValidator.validatePayload({
      targetEntityType,
      mode,
      stagedData: payload,
    });
    if (!res.isValid) {
      setError(`Pre-flight Validation Issues: ${res.issues.map((i) => i.message).join('; ')}`);
    } else {
      setError(null);
      alert('✓ Pre-flight validation passed! Zero prohibited fields, ratings, or clinical diagnostic text found.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const stagedData = buildStagedPayload();
      const draft = await researchOperationsService.createDraft({
        researcherId: activeUserId,
        targetEntityType,
        targetEntityId: mode === 'UPDATE' ? targetEntityId.trim() : null,
        schemaVersion: '1.0',
        stagedData,
        sourceCitation: sourceCitation.trim(),
        sourceType: sourceType as SourceType,
        sourceUrl: sourceUrl.trim() || undefined,
      });

      if (initialEvidence.trim()) {
        await researchOperationsService.appendEvidence({
          submissionId: draft.id,
          evidenceText: initialEvidence.trim(),
          submittedBy: activeUserId,
        });
      }

      router.push(`/ops/research/${draft.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="border-b border-[var(--color-border-default)] pb-4">
        <Link
          href="/ops/research"
          className="text-xs text-teal-700 hover:underline font-medium inline-block mb-1"
        >
          ← Back to Research Staging
        </Link>
        <h1 className="text-xl font-bold text-[var(--color-text-primary)] tracking-tight">
          Stage New Research Record
        </h1>
        <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
          Capture verifiable healthcare directory data with immutable baseline snapshots.
        </p>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-900 font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5 bg-[var(--color-surface-elevated)] p-6 rounded-xl border border-[var(--color-border-default)] shadow-xs">
        {/* Mode Selector */}
        <div>
          <label className="block text-xs font-bold text-[var(--color-text-primary)] mb-2">
            Staging Mode: CREATE vs UPDATE *
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode('CREATE')}
              className={`p-3 rounded-lg border text-xs font-semibold text-left transition-all ${
                mode === 'CREATE'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-600/20'
                  : 'border-[var(--color-border-default)] hover:bg-[var(--color-surface-sunken)]'
              }`}
            >
              <span className="block font-bold">CREATE Mode</span>
              <span className="text-[11px] font-normal text-[var(--color-text-muted)] block mt-0.5">
                New healthcare entity without preexisting baseline
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMode('UPDATE')}
              className={`p-3 rounded-lg border text-xs font-semibold text-left transition-all ${
                mode === 'UPDATE'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-600/20'
                  : 'border-[var(--color-border-default)] hover:bg-[var(--color-surface-sunken)]'
              }`}
            >
              <span className="block font-bold">UPDATE Mode</span>
              <span className="text-[11px] font-normal text-[var(--color-text-muted)] block mt-0.5">
                Modifies existing published record (captures snapshot)
              </span>
            </button>
          </div>
        </div>

        {/* Target Entity Type & ID */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[var(--color-text-secondary)] mb-1">
              Target Entity Type *
            </label>
            <select
              value={targetEntityType}
              onChange={(e) => setTargetEntityType(e.target.value as OperationalTargetEntityType)}
              className="w-full p-2.5 border border-[var(--color-border-default)] rounded-lg bg-white text-xs font-semibold"
            >
              <option value="SERVICE">SERVICE (Clinical / Diagnostic Service)</option>
              <option value="TARIFF">TARIFF (Standardized Procedure Tariff)</option>
              <option value="FACILITY">FACILITY (Hospital / Clinic Core Info)</option>
              <option value="HOSPITAL_PROFILE">HOSPITAL_PROFILE (Beds & Capacity)</option>
            </select>
          </div>

          {mode === 'UPDATE' && (
            <div>
              <label className="block text-xs font-bold text-[var(--color-text-secondary)] mb-1">
                Target Entity ID to Update *
              </label>
              <input
                type="text"
                value={targetEntityId}
                onChange={(e) => setTargetEntityId(e.target.value)}
                placeholder="e.g., svc-004, hosp-001"
                required
                className="w-full p-2.5 border border-[var(--color-border-default)] rounded-lg bg-white text-xs font-mono"
              />
            </div>
          )}
        </div>

        {/* Staged Data Fields */}
        <div className="space-y-3 pt-2 border-t border-[var(--color-border-default)]">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
            Whitelisted Staging Fields
          </h3>

          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
              Entity Name / Title *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full p-2.5 border border-[var(--color-border-default)] rounded-lg bg-white text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
              Category
            </label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full p-2.5 border border-[var(--color-border-default)] rounded-lg bg-white text-xs"
            />
          </div>

          {targetEntityType === 'TARIFF' && (
            <div>
              <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
                Standard Rate (INR)
              </label>
              <input
                type="number"
                value={rateInr}
                onChange={(e) => setRateInr(e.target.value)}
                className="w-full p-2.5 border border-[var(--color-border-default)] rounded-lg bg-white text-xs font-mono"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
              Description / Specifications
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-2.5 border border-[var(--color-border-default)] rounded-lg bg-white text-xs"
            />
          </div>
        </div>

        {/* Source & Evidence */}
        <div className="space-y-3 pt-2 border-t border-[var(--color-border-default)]">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
            Provenance & Verification Evidence
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
                Source Type *
              </label>
              <select
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value)}
                className="w-full p-2.5 border border-[var(--color-border-default)] rounded-lg bg-white text-xs"
              >
                <option value="PUBLIC_REGISTRY">PUBLIC_REGISTRY</option>
                <option value="OFFICIAL_GAZETTE">OFFICIAL_GAZETTE</option>
                <option value="FACILITY_REPORTED">FACILITY_REPORTED</option>
                <option value="ACADEMIC_CITATION">ACADEMIC_CITATION</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
                Source Document URL
              </label>
              <input
                type="text"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="synthetic://demo-docs/... or https://..."
                className="w-full p-2.5 border border-[var(--color-border-default)] rounded-lg bg-white text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
              Official Source Citation *
            </label>
            <input
              type="text"
              value={sourceCitation}
              onChange={(e) => setSourceCitation(e.target.value)}
              required
              placeholder="e.g., National Health Technical Diagnostic Registry 2026"
              className="w-full p-2.5 border border-[var(--color-border-default)] rounded-lg bg-white text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1">
              Initial Supporting Evidence Text
            </label>
            <textarea
              rows={2}
              value={initialEvidence}
              onChange={(e) => setInitialEvidence(e.target.value)}
              placeholder="Documented corroborating citation, circular section, or verification excerpt..."
              className="w-full p-2.5 border border-[var(--color-border-default)] rounded-lg bg-white text-xs"
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--color-border-default)]">
          <button
            type="button"
            onClick={handlePreflight}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[var(--color-surface-sunken)] border border-[var(--color-border-default)] hover:bg-gray-100 transition-colors"
          >
            Run Pre-Flight Validation 🔍
          </button>

          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-lg text-xs font-bold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors shadow-xs"
          >
            {loading ? 'Staging Record...' : 'Save Research Draft →'}
          </button>
        </div>
      </form>
    </div>
  );
}
