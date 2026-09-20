'use client';

/**
 * MEDIMESH INDIA 2.0 — New Bulk Import Ingestion Wizard
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Multi-step wizard:
 * 1. Define dataset metadata (name, target entity, mode, statutory citation).
 * 2. Upload CSV or XLSX with real-time SHA-256 calculation & sheet selection.
 * 3. Inspect and adjust deterministic column mappings.
 * 4. Submit to controlled staging pipeline.
 */

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useOpsRole } from '../../ops-context.tsx';
import { OpsHeader } from '@/features/admin-research/components/ops-header.tsx';
import { OpsNav } from '@/features/admin-research/components/ops-nav.tsx';
import { ImportDropzone } from '@/features/bulk-import/components/import-dropzone.tsx';
import { ColumnMappingCard } from '@/features/bulk-import/components/column-mapping-card.tsx';
import { ImportSchemaRegistry } from '@/features/bulk-import/domain/schemas.ts';
import { CsvParser } from '@/features/bulk-import/parsers/csv-parser.ts';
import { XlsxParser } from '@/features/bulk-import/parsers/xlsx-parser.ts';
import { ColumnMapper } from '@/features/bulk-import/parsers/column-mapper.ts';
import { bulkImportService } from '@/features/bulk-import/services/bulk-import-service.ts';
import type { ImportFileFormat, ImportMode } from '@/features/bulk-import/domain/enums.ts';
import type { ImportFileMetadata, ColumnMapping } from '@/features/bulk-import/domain/types.ts';
import type { OperationalTargetEntityType } from '@/features/admin-research/domain/enums.ts';

export default function NewBulkImportPage() {
  const router = useRouter();
  const { activeRole, activeUserId } = useOpsRole();

  const [batchName, setBatchName] = useState('');
  const [targetEntity, setTargetEntity] = useState<OperationalTargetEntityType>('FACILITY');
  const [mode, setMode] = useState<ImportMode>('CREATE');
  const [sourceCitation, setSourceCitation] = useState('');

  const [format, setFormat] = useState<ImportFileFormat>('CSV');
  const [fileMetadata, setFileMetadata] = useState<ImportFileMetadata | null>(null);
  const [fileContent, setFileContent] = useState<Uint8Array | null>(null);

  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');

  const [headers, setHeaders] = useState<string[]>([]);
  const [mappings, setMappings] = useState<ColumnMapping[]>([]);
  const [customOverrides, setCustomOverrides] = useState<Record<string, string>>({});

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [processingStep, setProcessingStep] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const currentSchema = ImportSchemaRegistry.getSchema(targetEntity);

  const handleFileSelected = (params: {
    file: File;
    metadata: ImportFileMetadata;
    format: ImportFileFormat;
    content: Uint8Array;
  }) => {
    setFormat(params.format);
    setFileMetadata(params.metadata);
    setFileContent(params.content);
    setSubmitError(null);

    if (!batchName) {
      setBatchName(params.metadata.sanitizedFilename.replace(/\.[^/.]+$/, ''));
    }

    if (params.format === 'XLSX') {
      try {
        const sheets = XlsxParser.getWorksheetNames(params.content);
        setSheetNames(sheets);
        const defaultSheet = sheets[0] || '';
        setSelectedSheet(defaultSheet);

        const parsed = XlsxParser.parse(params.content, defaultSheet);
        setHeaders(parsed.headers);
        const res = ColumnMapper.resolve(parsed.headers, currentSchema);
        setMappings(res.mappings);
      } catch (err) {
        setSubmitError(`XLSX Inspection Error: ${err instanceof Error ? err.message : String(err)}`);
      }
    } else {
      try {
        const parsed = CsvParser.parse(params.content);
        setHeaders(parsed.headers);
        const res = ColumnMapper.resolve(parsed.headers, currentSchema);
        setMappings(res.mappings);
      } catch (err) {
        setSubmitError(`CSV Inspection Error: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  };

  const handleSheetChange = (sheet: string) => {
    setSelectedSheet(sheet);
    if (!fileContent) return;

    try {
      const parsed = XlsxParser.parse(fileContent, sheet);
      setHeaders(parsed.headers);
      const res = ColumnMapper.resolve(parsed.headers, currentSchema, customOverrides);
      setMappings(res.mappings);
    } catch (err) {
      setSubmitError(`Failed to parse worksheet '${sheet}': ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleEntityChange = (newEntity: OperationalTargetEntityType) => {
    setTargetEntity(newEntity);
    const newSchema = ImportSchemaRegistry.getSchema(newEntity);
    setMode(newSchema.defaultMode);

    if (headers.length > 0) {
      const res = ColumnMapper.resolve(headers, newSchema, customOverrides);
      setMappings(res.mappings);
    }
  };

  const handleMappingChange = (sourceHeader: string, newTargetField: string | null) => {
    const updatedOverrides = { ...customOverrides };
    if (newTargetField) {
      updatedOverrides[sourceHeader] = newTargetField;
    } else {
      delete updatedOverrides[sourceHeader];
    }
    setCustomOverrides(updatedOverrides);

    if (headers.length > 0) {
      const res = ColumnMapper.resolve(headers, currentSchema, updatedOverrides);
      setMappings(res.mappings);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!batchName.trim()) {
      setSubmitError('Please enter a descriptive batch name.');
      return;
    }
    if (!sourceCitation.trim()) {
      setSubmitError('Statutory or institutional source citation is required for audit and provenance.');
      return;
    }
    if (!fileMetadata || !fileContent) {
      setSubmitError('Please upload a valid CSV or XLSX file.');
      return;
    }

    setIsSubmitting(true);
    setProcessingStep('Registering batch & calculating checksum...');

    try {
      // 1. Create batch
      const batch = await bulkImportService.createBatch({
        batchName,
        targetEntityType: targetEntity,
        format,
        fileMetadata: {
          ...fileMetadata,
          selectedSheet: format === 'XLSX' ? selectedSheet : undefined,
        },
        fileContent,
        selectedSheet: format === 'XLSX' ? selectedSheet : undefined,
        uploaderId: activeUserId,
        sourceCitation,
        mode,
        customColumnMappings: customOverrides,
      });

      setProcessingStep('Parsing spreadsheet & executing non-blocking validation...');
      await new Promise((r) => setTimeout(r, 10));

      // 2. Execute parsing, mapping, normalization & validation
      await bulkImportService.processBatch(batch.id, fileContent, selectedSheet);

      setProcessingStep('Finalizing staged records...');
      // Redirect to batch details
      router.push(`/ops/imports/${batch.id}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : String(err));
      setIsSubmitting(false);
      setProcessingStep(null);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-surface)] flex flex-col">
      <OpsHeader activeRole={activeRole} activeUserId={activeUserId} />
      <OpsNav activeRole={activeRole} />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex items-center gap-2 text-xs text-[var(--color-text-secondary)]">
          <Link href="/ops/imports" className="hover:text-primary transition-colors">
            ← Back to Bulk Imports
          </Link>
          <span>/</span>
          <span className="text-[var(--color-text-primary)] font-medium">New Ingestion</span>
        </div>

        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
            New Controlled Bulk Import
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)] mt-1">
            Stage and validate healthcare datasets under strict schema boundaries.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {submitError && (
            <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-700 dark:text-rose-400 font-medium">
              ⚠️ {submitError}
            </div>
          )}

          {/* Step 1: Batch Configuration */}
          <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-bold text-[var(--color-text-primary)] border-b border-[var(--color-border-default)] pb-3">
              1. Ingestion Target & Provenance Metadata
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-[var(--color-text-primary)] block mb-1">
                  Batch Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Karnataka Taluk Clinics Q3"
                  value={batchName}
                  onChange={(e) => setBatchName(e.target.value)}
                  className="w-full bg-[var(--color-surface)] border border-[var(--color-border-default)] rounded-lg px-3 py-2 text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--color-text-primary)] block mb-1">
                  Target Entity Type *
                </label>
                <select
                  value={targetEntity}
                  onChange={(e) => handleEntityChange(e.target.value as OperationalTargetEntityType)}
                  className="w-full bg-[var(--color-surface)] border border-[var(--color-border-default)] rounded-lg px-3 py-2 text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-primary"
                >
                  <option value="FACILITY">FACILITY (Hospitals, Clinics, Centers)</option>
                  <option value="HOSPITAL_PROFILE">HOSPITAL_PROFILE (Beds, Trauma, College)</option>
                  <option value="SERVICE">SERVICE (Clinical Capabilities)</option>
                  <option value="TARIFF">TARIFF (Statutory Fee Schedules)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--color-text-primary)] block mb-1">
                  Ingestion Mode
                </label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as ImportMode)}
                  className="w-full bg-[var(--color-surface)] border border-[var(--color-border-default)] rounded-lg px-3 py-2 text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-primary"
                >
                  <option value="CREATE">CREATE (New entity records)</option>
                  <option value="UPDATE">UPDATE (Target existing entities)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-[var(--color-text-primary)] block mb-1">
                  Statutory / Official Source Citation *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. National Health Mission Notification Q3 2026"
                  value={sourceCitation}
                  onChange={(e) => setSourceCitation(e.target.value)}
                  className="w-full bg-[var(--color-surface)] border border-[var(--color-border-default)] rounded-lg px-3 py-2 text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-primary"
                />
              </div>
            </div>
          </div>

          {/* Step 2: File Upload */}
          <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-bold text-[var(--color-text-primary)] border-b border-[var(--color-border-default)] pb-3">
              2. Upload File (.csv or .xlsx)
            </h2>

            <ImportDropzone onFileSelected={handleFileSelected} />

            {/* XLSX Worksheet Selector */}
            {format === 'XLSX' && sheetNames.length > 1 && (
              <div className="p-4 bg-[var(--color-surface)] border border-[var(--color-border-default)] rounded-lg space-y-2">
                <label className="text-xs font-semibold text-[var(--color-text-primary)] block">
                  Select Worksheet to Ingest:
                </label>
                <select
                  value={selectedSheet}
                  onChange={(e) => handleSheetChange(e.target.value)}
                  className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded px-3 py-1.5 text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-primary"
                >
                  {sheetNames.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Step 3: Column Mapping Review */}
          {headers.length > 0 && (
            <ColumnMappingCard
              schema={currentSchema}
              mappings={mappings}
              onMappingChange={handleMappingChange}
            />
          )}

          {/* Step 4: Submit Button */}
          <div className="flex items-center justify-between pt-4 border-t border-[var(--color-border-default)]">
            <Link
              href="/ops/imports"
              className="px-4 py-2 rounded-lg bg-slate-500/10 hover:bg-slate-500/20 text-xs font-semibold text-[var(--color-text-primary)] transition-colors"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={isSubmitting || !fileContent}
              className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold shadow-lg transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{processingStep || 'Parsing & Staging Dataset...'}</span>
                </>
              ) : (
                <span>Stage Import for Review →</span>
              )}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
