/**
 * MEDIMESH INDIA 2.0 — Bulk Import Domain Types
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Strongly typed contracts for:
 * - Import file metadata & checksum tracking.
 * - Import schemas & column definitions.
 * - Column mappings (canonical, aliases, unmapped).
 * - Row validation issues & batch summaries.
 * - Staged import rows with raw vs normalized data.
 * - Complete BulkImportBatch lifecycle record.
 */

import type {
  OperationalTargetEntityType,
  ValidationSeverity,
} from '../../admin-research/domain/enums.ts';
import type {
  SourceType,
  VerificationState,
  DataOrigin,
} from '../../data-architecture/domain/index.ts';
import type {
  BulkImportStatus,
  ImportFileFormat,
  RowValidationStatus,
  ImportMode,
  ColumnMappingConfidence,
} from './enums.ts';

export interface ImportFileMetadata {
  originalFilename: string;
  sanitizedFilename: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
  sheetNames?: string[];
  selectedSheet?: string;
  uploadedAt: string;
}

export interface ImportColumnDefinition {
  canonicalName: string;
  label: string;
  description: string;
  type: 'string' | 'number' | 'boolean' | 'date';
  required: boolean;
  aliases: string[];
  prohibited?: boolean;
}

export interface ImportSchema {
  schemaId: string;
  version: string;
  targetEntityType: OperationalTargetEntityType;
  description: string;
  columns: ImportColumnDefinition[];
  defaultMode: ImportMode;
}

export interface ColumnMapping {
  sourceHeader: string;
  targetField: string | null;
  confidence: ColumnMappingConfidence;
}

export interface RowValidationIssue {
  rowNumber: number;
  field: string;
  severity: ValidationSeverity;
  ruleId: string;
  message: string;
  originalValue?: unknown;
  normalizedValue?: unknown;
}

export interface StagedImportRow {
  id: string;
  batchId: string;
  sourceRowNumber: number;
  rawData: Record<string, unknown>;
  normalizedData: Record<string, unknown>;
  validationStatus: RowValidationStatus;
  issues: RowValidationIssue[];
  mode: ImportMode;
  targetEntityId?: string | null;
  targetRevisionIdAtSubmission?: string | null;
  isDuplicate?: boolean;
  duplicateDetails?: string;
  publishedRevisionId?: string;
  publishedAt?: string;
}

export interface ImportValidationSummary {
  totalRows: number;
  validRows: number;
  warningRows: number;
  errorRows: number;
  duplicateRows: number;
  skippedRows: number;
}

export interface BulkImportBatch {
  id: string;
  batchName: string;
  targetEntityType: OperationalTargetEntityType;
  format: ImportFileFormat;
  fileMetadata: ImportFileMetadata;
  schemaVersion: string;
  status: BulkImportStatus;
  mode: ImportMode;
  columnMappings: ColumnMapping[];
  counts: ImportValidationSummary;
  uploaderId: string;
  reviewerId?: string | null;
  sourceCitation: string;
  sourceType: SourceType;
  verificationState: VerificationState;
  dataOrigin: DataOrigin;
  createdAt: string;
  updatedAt: string;
  parsingStartedAt?: string;
  parsingCompletedAt?: string;
  validationStartedAt?: string;
  validationCompletedAt?: string;
  reviewedAt?: string;
  publishedAt?: string;
  rejectionReason?: string;
  errorDetails?: string;
  publicationErrors?: Array<{ rowId: string; rowNumber: number; error: string }>;
}

export interface CreateBulkImportDTO {
  batchName: string;
  targetEntityType: OperationalTargetEntityType;
  format: ImportFileFormat;
  fileMetadata: ImportFileMetadata;
  fileContent: Uint8Array | string;
  selectedSheet?: string;
  uploaderId: string;
  sourceCitation: string;
  sourceType?: SourceType;
  mode?: ImportMode;
  customColumnMappings?: Record<string, string>;
}

export interface ReviewBulkImportDTO {
  batchId: string;
  decision: 'APPROVE' | 'REJECT';
  reviewerId: string;
  notes: string;
  verificationState?: VerificationState;
}

export interface BulkImportFilter {
  status?: BulkImportStatus;
  targetEntityType?: OperationalTargetEntityType;
  uploaderId?: string;
}
