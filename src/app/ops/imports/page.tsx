'use client';

/**
 * MEDIMESH INDIA 2.0 — Bulk Import Dashboard
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Operational dashboard for tracking bulk-imported healthcare datasets:
 * - Summary metrics (Total, Staged, Under Review, Published).
 * - Target entity and lifecycle status filters.
 * - Batch management table with deep links to row inspection & reviewer actions.
 */

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useOpsRole } from '../ops-context.tsx';
import { OpsHeader } from '@/features/admin-research/components/ops-header.tsx';
import { OpsNav } from '@/features/admin-research/components/ops-nav.tsx';
import { syntheticBulkImportRepository } from '@/features/bulk-import/repositories/synthetic-import-repository.ts';
import type { BulkImportBatch } from '@/features/bulk-import/domain/types.ts';
import type { BulkImportStatus } from '@/features/bulk-import/domain/enums.ts';

export default function BulkImportsDashboardPage() {
  const { activeRole, activeUserId } = useOpsRole();
  const [batches, setBatches] = useState<BulkImportBatch[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [entityFilter, setEntityFilter] = useState<string>('ALL');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      const data = await syntheticBulkImportRepository.listBatches();
      setBatches(data);
      setIsLoading(false);
    }
    loadData();
  }, []);

  const filteredBatches = batches.filter((b) => {
    if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
    if (entityFilter !== 'ALL' && b.targetEntityType !== entityFilter) return false;
    return true;
  });

  const totalBatches = batches.length;
  const stagedBatches = batches.filter((b) => b.status === 'STAGED' || b.status === 'VALIDATED').length;
  const reviewBatches = batches.filter((b) => b.status === 'UNDER_REVIEW' || b.status === 'APPROVED').length;
  const publishedBatches = batches.filter((b) => b.status === 'PUBLISHED' || b.status === 'PARTIALLY_PUBLISHED').length;

  const getStatusBadge = (status: BulkImportStatus) => {
    switch (status) {
      case 'PUBLISHED':
        return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30';
      case 'PARTIALLY_PUBLISHED':
        return 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30';
      case 'APPROVED':
        return 'bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/30';
      case 'UNDER_REVIEW':
      case 'STAGED':
        return 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30';
      case 'VALIDATED':
      case 'PARSING':
      case 'VALIDATING':
        return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30';
      case 'FAILED':
      case 'REJECTED':
        return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30';
      default:
        return 'bg-slate-500/10 text-slate-500 border-slate-500/30';
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-surface)] flex flex-col">
      <OpsHeader activeRole={activeRole} activeUserId={activeUserId} />
      <OpsNav activeRole={activeRole} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Synthetic Disclaimer */}
        <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span>🛡️</span>
            <span>
              <strong>Controlled Ingestion Environment:</strong> Bulk import datasets are strictly staged and validated before entering the controlled publication pipeline. Published healthcare data is never mutated directly.
            </span>
          </div>
          <span className="font-mono text-[10px] uppercase font-bold tracking-wider opacity-75">
            Synthetic Demo
          </span>
        </div>

        {/* Header & New Import CTA */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
              Controlled Bulk Import Management
            </h1>
            <p className="text-xs text-[var(--color-text-secondary)] mt-1">
              Deterministic CSV and XLSX ingestion, schema validation, row-level safety, and review queues.
            </p>
          </div>

          {(activeRole === 'ADMIN' || activeRole === 'RESEARCHER') && (
            <Link
              href="/ops/imports/new"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow transition-colors self-start sm:self-center"
            >
              <span>+</span> New Bulk Import
            </Link>
          )}
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-4 bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl">
            <div className="text-xs text-[var(--color-text-secondary)] font-medium">Total Import Batches</div>
            <div className="text-2xl font-bold text-[var(--color-text-primary)] mt-1">{totalBatches}</div>
          </div>
          <div className="p-4 bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl">
            <div className="text-xs text-amber-600 dark:text-amber-400 font-medium">Pending Staging</div>
            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">{stagedBatches}</div>
          </div>
          <div className="p-4 bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl">
            <div className="text-xs text-blue-600 dark:text-blue-400 font-medium">In Review / Approved</div>
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">{reviewBatches}</div>
          </div>
          <div className="p-4 bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl">
            <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Published Batches</div>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{publishedBatches}</div>
          </div>
        </div>

        {/* Filters & Table Card */}
        <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-6 space-y-4">
          {/* Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-border-default)] pb-4">
            <div className="flex items-center gap-3">
              <div>
                <label className="text-[11px] font-semibold text-[var(--color-text-secondary)] block mb-1">
                  Status Filter
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="bg-[var(--color-surface)] border border-[var(--color-border-default)] rounded px-2 py-1 text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-primary"
                >
                  <option value="ALL">All Lifecycle States</option>
                  <option value="UPLOADED">Uploaded</option>
                  <option value="STAGED">Staged</option>
                  <option value="VALIDATED">Validated (Has Warnings/Errors)</option>
                  <option value="UNDER_REVIEW">Under Review</option>
                  <option value="APPROVED">Approved</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="FAILED">Failed</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[var(--color-text-secondary)] block mb-1">
                  Target Entity
                </label>
                <select
                  value={entityFilter}
                  onChange={(e) => setEntityFilter(e.target.value)}
                  className="bg-[var(--color-surface)] border border-[var(--color-border-default)] rounded px-2 py-1 text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-primary"
                >
                  <option value="ALL">All Supported Entities</option>
                  <option value="FACILITY">Facility</option>
                  <option value="HOSPITAL_PROFILE">Hospital Profile</option>
                  <option value="SERVICE">Service</option>
                  <option value="TARIFF">Tariff</option>
                </select>
              </div>
            </div>

            <span className="text-xs text-[var(--color-text-secondary)] self-end sm:self-center">
              Showing {filteredBatches.length} of {batches.length} imports
            </span>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--color-border-default)] text-[var(--color-text-secondary)] font-medium">
                  <th className="pb-3">Batch Name / File</th>
                  <th className="pb-3">Target</th>
                  <th className="pb-3">Format</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Valid / Total</th>
                  <th className="pb-3">Uploader</th>
                  <th className="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border-default)]/40">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[var(--color-text-secondary)]">
                      Loading bulk import records...
                    </td>
                  </tr>
                ) : filteredBatches.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[var(--color-text-secondary)]">
                      No bulk import batches match the selected criteria.
                    </td>
                  </tr>
                ) : (
                  filteredBatches.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-500/5 transition-colors">
                      <td className="py-3 font-medium">
                        <Link href={`/ops/imports/${b.id}`} className="text-[var(--color-text-primary)] hover:text-primary transition-colors block font-semibold">
                          {b.batchName}
                        </Link>
                        <span className="text-[11px] text-[var(--color-text-secondary)] font-mono">
                          {b.fileMetadata.sanitizedFilename}
                        </span>
                      </td>
                      <td className="py-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary">
                          {b.targetEntityType}
                        </span>
                      </td>
                      <td className="py-3 font-mono font-medium">
                        {b.format}
                        {b.fileMetadata.selectedSheet && (
                          <span className="block text-[10px] text-[var(--color-text-secondary)]">
                            [{b.fileMetadata.selectedSheet}]
                          </span>
                        )}
                      </td>
                      <td className="py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getStatusBadge(b.status)}`}>
                          {b.status}
                        </span>
                      </td>
                      <td className="py-3">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {b.counts.validRows}
                        </span>
                        <span className="text-[var(--color-text-secondary)]"> / {b.counts.totalRows}</span>
                        {b.counts.errorRows > 0 && (
                          <span className="ml-1 text-rose-500 font-bold">({b.counts.errorRows} err)</span>
                        )}
                      </td>
                      <td className="py-3 font-mono text-[11px] text-[var(--color-text-secondary)]">
                        {b.uploaderId}
                      </td>
                      <td className="py-3 text-right space-x-2">
                        <Link
                          href={`/ops/imports/${b.id}`}
                          className="px-2.5 py-1 rounded bg-slate-500/10 hover:bg-slate-500/20 text-[var(--color-text-primary)] text-xs font-medium transition-colors"
                        >
                          Inspect
                        </Link>
                        {(activeRole === 'REVIEWER' || activeRole === 'ADMIN') && (b.status === 'UNDER_REVIEW' || b.status === 'APPROVED' || b.status === 'STAGED') && (
                          <Link
                            href={`/ops/imports/${b.id}/review`}
                            className="px-2.5 py-1 rounded bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
                          >
                            Review
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
