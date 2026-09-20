/**
 * MEDIMESH INDIA 2.0 — Bulk Import Repository Interfaces
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Strongly typed repository contract for storing and querying:
 * - BulkImportBatch records and lifecycle status.
 * - StagedImportRow collections with row-level validation issues.
 */

import type {
  BulkImportBatch,
  StagedImportRow,
  BulkImportFilter,
} from '../domain/types.ts';
import type { RowValidationStatus } from '../domain/enums.ts';

export interface IBulkImportRepository {
  createBatch(batch: BulkImportBatch): Promise<BulkImportBatch>;
  getBatchById(id: string): Promise<BulkImportBatch | null>;
  updateBatch(id: string, updates: Partial<BulkImportBatch>): Promise<BulkImportBatch>;
  listBatches(filter?: BulkImportFilter): Promise<BulkImportBatch[]>;
  saveStagedRows(rows: StagedImportRow[]): Promise<void>;
  getStagedRows(batchId: string, filter?: { status?: RowValidationStatus }): Promise<StagedImportRow[]>;
  getStagedRowById(rowId: string): Promise<StagedImportRow | null>;
  updateStagedRow(rowId: string, updates: Partial<StagedImportRow>): Promise<StagedImportRow>;
  deleteBatch(id: string): Promise<void>;
}
