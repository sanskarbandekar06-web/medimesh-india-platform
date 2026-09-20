'use client';

/**
 * MEDIMESH INDIA 2.0 — Import File Dropzone Component
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Provides:
 * - Drag-and-drop & file picker for CSV and XLSX files.
 * - Client-side cryptographic SHA-256 hash and file size calculation.
 * - Format validation & warning feedback.
 * - Built-in synthetic sample files loader for instant testing.
 */

import React, { useState, useRef } from 'react';
import { cn } from '@/lib/utils';
import type { ImportFileFormat } from '../domain/enums.ts';
import type { ImportFileMetadata } from '../domain/types.ts';

export interface ImportDropzoneProps {
  onFileSelected: (params: {
    file: File;
    metadata: ImportFileMetadata;
    format: ImportFileFormat;
    content: Uint8Array;
  }) => void;
  isLoading?: boolean;
  className?: string;
}

export function ImportDropzone({
  onFileSelected,
  className,
}: ImportDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [computedMetadata, setComputedMetadata] = useState<ImportFileMetadata | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = async (file: File) => {
    setError(null);
    const filename = file.name;
    const lower = filename.toLowerCase();

    if (!lower.endsWith('.csv') && !lower.endsWith('.xlsx')) {
      setError(`Unsupported file type '${filename}'. Please upload a valid .csv or .xlsx file.`);
      return;
    }

    if (file.size === 0) {
      setError('Selected file is empty (0 bytes).');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('Selected file exceeds maximum limit of 10 MB.');
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const content = new Uint8Array(buffer);

      // Compute SHA-256 checksum in browser
      const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const checksumSha256 = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');

      const format: ImportFileFormat = lower.endsWith('.xlsx') ? 'XLSX' : 'CSV';
      const metadata: ImportFileMetadata = {
        originalFilename: filename,
        sanitizedFilename: filename.replace(/[^a-zA-Z0-9._-]/g, '_'),
        mimeType: file.type || (format === 'CSV' ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
        sizeBytes: file.size,
        checksumSha256,
        uploadedAt: new Date().toISOString(),
      };

      setSelectedFile(file);
      setComputedMetadata(metadata);
      onFileSelected({ file, metadata, format, content });
    } catch (err) {
      setError(`Error reading file: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const loadSampleFile = async (type: 'FACILITY_CSV' | 'TARIFF_CSV') => {
    let sampleContent = '';
    let sampleName = '';

    if (type === 'FACILITY_CSV') {
      sampleName = 'karnataka_clinics_sample.csv';
      sampleContent = `facility_name,type,city,state,phone,pincode\nTumakuru Primary Health Unit,CLINIC,Tumakuru,Karnataka,08162278000,572101\nUdupi District Ayurvedic Annex,CLINIC,Udupi,Karnataka,08202521000,576101\nBelagavi Cantonment Dispensary,CLINIC,Belagavi,Karnataka,08312405000,590001\n`;
    } else {
      sampleName = 'delhi_statutory_tariffs_sample.csv';
      sampleContent = `facility_id,service_id,rate,remarks\nfacility-aiims-delhi,srv-consultation-opd,50,Statutory Central OPD consultation rate\nfacility-aiims-delhi,srv-cardiac-ecg,150,Standard 12-lead diagnostic ECG schedule\nfacility-safdarjung-delhi,srv-ultrasound-abdomen,450,Routine abdominal ultrasound tariff\n`;
    }

    const blob = new Blob([sampleContent], { type: 'text/csv' });
    const file = new File([blob], sampleName, { type: 'text/csv' });
    await processFile(file);
  };

  return (
    <div className={cn('space-y-4', className)}>
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => fileInputRef.current?.click()}
        className={cn(
          'border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors',
          isDragging
            ? 'border-primary bg-primary/5'
            : 'border-[var(--color-border-default)] hover:border-primary/50 bg-[var(--color-surface-elevated)]'
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              processFile(e.target.files[0]);
            }
          }}
        />

        <div className="flex flex-col items-center justify-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
              ></path>
            </svg>
          </div>

          <div className="text-sm">
            <span className="font-semibold text-primary hover:underline">Click to upload</span> or drag and drop
          </div>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Supported formats: CSV, XLSX (maximum file size: 10 MB)
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {selectedFile && computedMetadata && (
        <div className="p-4 bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[var(--color-text-primary)]">
              {selectedFile.name}
            </span>
            <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono">
              {(selectedFile.size / 1024).toFixed(1)} KB
            </span>
          </div>
          <div className="text-xs font-mono text-[var(--color-text-secondary)] truncate">
            SHA-256: {computedMetadata.checksumSha256}
          </div>
        </div>
      )}

      {/* Synthetic sample file shortcuts */}
      <div className="flex items-center gap-2 pt-2 text-xs text-[var(--color-text-secondary)]">
        <span>Load demo sample:</span>
        <button
          type="button"
          onClick={() => loadSampleFile('FACILITY_CSV')}
          className="px-2 py-1 rounded bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] hover:border-primary text-[var(--color-text-primary)] transition-colors"
        >
          Facility CSV
        </button>
        <button
          type="button"
          onClick={() => loadSampleFile('TARIFF_CSV')}
          className="px-2 py-1 rounded bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] hover:border-primary text-[var(--color-text-primary)] transition-colors"
        >
          Tariff CSV
        </button>
      </div>
    </div>
  );
}
