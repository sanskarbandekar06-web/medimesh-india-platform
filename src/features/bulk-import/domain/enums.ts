/**
 * MEDIMESH INDIA 2.0 — Bulk Import Domain Enums
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Strongly typed operational bulk import enumerations:
 * - BulkImportStatus: Explicit state machine for bulk import lifecycle.
 * - ImportFileFormat: Supported file formats.
 * - RowValidationStatus: Status per individual row.
 * - ColumnMappingConfidence: Level of certainty for column mapping.
 * - ImportMode: Entity creation vs updating an existing target.
 */

export type BulkImportStatus =
  | 'UPLOADED'
  | 'PARSING'
  | 'PARSED'
  | 'VALIDATING'
  | 'VALIDATED'
  | 'STAGED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'PARTIALLY_PUBLISHED'
  | 'REJECTED'
  | 'FAILED'
  | 'CANCELLED';

export type ImportFileFormat = 'CSV' | 'XLSX';

export type RowValidationStatus = 'VALID' | 'WARNING' | 'INVALID';

export type ImportMode = 'CREATE' | 'UPDATE';

export type ColumnMappingConfidence = 'EXACT' | 'ALIAS' | 'UNMAPPED' | 'CUSTOM';

export type BulkImportAuditEventType =
  | 'IMPORT_CREATED'
  | 'IMPORT_UPLOADED'
  | 'IMPORT_PARSE_STARTED'
  | 'IMPORT_PARSE_COMPLETED'
  | 'IMPORT_PARSE_FAILED'
  | 'IMPORT_VALIDATION_STARTED'
  | 'IMPORT_VALIDATION_COMPLETED'
  | 'IMPORT_VALIDATION_FAILED'
  | 'IMPORT_STAGED'
  | 'IMPORT_SUBMITTED'
  | 'IMPORT_APPROVED'
  | 'IMPORT_REJECTED'
  | 'IMPORT_CANCELLED'
  | 'IMPORT_PUBLISHED'
  | 'IMPORT_ROW_REJECTED'
  | 'IMPORT_CONCURRENCY_CONFLICT';
