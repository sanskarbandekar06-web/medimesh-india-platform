/**
 * MEDIMESH INDIA 2.0 — Synthetic Bulk Import Repository
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * In-memory repository with deterministic synthetic seeding:
 * - Successful CSV import (100% valid, PUBLISHED).
 * - Warning XLSX import (WARNING, STAGED).
 * - Error CSV import (INVALID, FAILED / REJECTED).
 * - Under-review SERVICE import (UNDER_REVIEW).
 * - Rejected import (REJECTED).
 */

import type {
  BulkImportBatch,
  StagedImportRow,
  BulkImportFilter,
} from '../domain/types.ts';
import type { RowValidationStatus } from '../domain/enums.ts';
import type { IBulkImportRepository } from './interfaces.ts';

export class SyntheticImportStore {
  batches: Map<string, BulkImportBatch> = new Map();
  stagedRows: Map<string, StagedImportRow> = new Map();
  private batchIdCounter = 100;
  private rowIdCounter = 1000;

  constructor() {
    this.seed();
  }

  seed(): void {
    const now = '2026-09-20T10:00:00.000Z';

    // 1. Batch 001: Successful Facility CSV (PUBLISHED)
    const batch1: BulkImportBatch = {
      id: 'import-batch-001',
      batchName: 'Karnataka District Hospitals Q3 Ingestion',
      targetEntityType: 'FACILITY',
      format: 'CSV',
      fileMetadata: {
        originalFilename: 'karnataka_district_hospitals_q3.csv',
        sanitizedFilename: 'karnataka_district_hospitals_q3.csv',
        mimeType: 'text/csv',
        sizeBytes: 10480,
        checksumSha256: 'a1b2c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef0',
        uploadedAt: now,
      },
      schemaVersion: '1.0',
      status: 'PUBLISHED',
      mode: 'CREATE',
      columnMappings: [
        { sourceHeader: 'facility_name', targetField: 'name', confidence: 'ALIAS' },
        { sourceHeader: 'type', targetField: 'category', confidence: 'ALIAS' },
        { sourceHeader: 'address', targetField: 'location.address', confidence: 'ALIAS' },
        { sourceHeader: 'city', targetField: 'location.city', confidence: 'EXACT' },
        { sourceHeader: 'state', targetField: 'location.state', confidence: 'EXACT' },
        { sourceHeader: 'phone', targetField: 'contact.primaryPhone', confidence: 'ALIAS' },
      ],
      counts: {
        totalRows: 3,
        validRows: 3,
        warningRows: 0,
        errorRows: 0,
        duplicateRows: 0,
        skippedRows: 0,
      },
      uploaderId: 'user-ops-researcher-001',
      reviewerId: 'user-ops-reviewer-001',
      sourceCitation: 'Government of Karnataka Health & Family Welfare Statutory Gazette Q3 2026',
      sourceType: 'GOVERNMENT_PUBLICATION',
      verificationState: 'MEDIMESH_VERIFIED',
      dataOrigin: 'SYNTHETIC_DEMO',
      createdAt: now,
      updatedAt: now,
      parsingStartedAt: now,
      parsingCompletedAt: now,
      validationStartedAt: now,
      validationCompletedAt: now,
      reviewedAt: now,
      publishedAt: now,
    };

    // Staged rows for Batch 1
    const row1_1: StagedImportRow = {
      id: 'row-1001',
      batchId: 'import-batch-001',
      sourceRowNumber: 2,
      rawData: { facility_name: 'Mandya District General Hospital', type: 'HOSPITAL', city: 'Mandya', state: 'Karnataka', phone: '08232224000' },
      normalizedData: { name: 'Mandya District General Hospital', category: 'HOSPITAL', 'location.city': 'Mandya', 'location.state': 'Karnataka', 'contact.primaryPhone': '08232224000' },
      validationStatus: 'VALID',
      issues: [],
      mode: 'CREATE',
      publishedRevisionId: 'rev-facility-mandya-001',
      publishedAt: now,
    };

    const row1_2: StagedImportRow = {
      id: 'row-1002',
      batchId: 'import-batch-001',
      sourceRowNumber: 3,
      rawData: { facility_name: 'Hassan Taluk Health Center', type: 'CLINIC', city: 'Hassan', state: 'Karnataka', phone: '08172268000' },
      normalizedData: { name: 'Hassan Taluk Health Center', category: 'CLINIC', 'location.city': 'Hassan', 'location.state': 'Karnataka', 'contact.primaryPhone': '08172268000' },
      validationStatus: 'VALID',
      issues: [],
      mode: 'CREATE',
      publishedRevisionId: 'rev-facility-hassan-001',
      publishedAt: now,
    };

    const row1_3: StagedImportRow = {
      id: 'row-1003',
      batchId: 'import-batch-001',
      sourceRowNumber: 4,
      rawData: { facility_name: 'Shimoga Maternal Health Annex', type: 'CLINIC', city: 'Shimoga', state: 'Karnataka', phone: '08182229000' },
      normalizedData: { name: 'Shimoga Maternal Health Annex', category: 'CLINIC', 'location.city': 'Shimoga', 'location.state': 'Karnataka', 'contact.primaryPhone': '08182229000' },
      validationStatus: 'VALID',
      issues: [],
      mode: 'CREATE',
      publishedRevisionId: 'rev-facility-shimoga-001',
      publishedAt: now,
    };

    // 2. Batch 002: XLSX Facility Import with Warnings (STAGED)
    const batch2: BulkImportBatch = {
      id: 'import-batch-002',
      batchName: 'Maharashtra Community Clinic Expansion.xlsx',
      targetEntityType: 'FACILITY',
      format: 'XLSX',
      fileMetadata: {
        originalFilename: 'Maharashtra Community Clinic Expansion.xlsx',
        sanitizedFilename: 'Maharashtra_Community_Clinic_Expansion.xlsx',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        sizeBytes: 24500,
        checksumSha256: 'b2c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef01',
        sheetNames: ['Clinics_West', 'Clinics_East', 'Metadata'],
        selectedSheet: 'Clinics_West',
        uploadedAt: now,
      },
      schemaVersion: '1.0',
      status: 'STAGED',
      mode: 'CREATE',
      columnMappings: [
        { sourceHeader: 'Facility Name', targetField: 'name', confidence: 'ALIAS' },
        { sourceHeader: 'Type', targetField: 'category', confidence: 'ALIAS' },
        { sourceHeader: 'City', targetField: 'location.city', confidence: 'EXACT' },
        { sourceHeader: 'State', targetField: 'location.state', confidence: 'EXACT' },
        { sourceHeader: 'PIN Code', targetField: 'location.postalCode', confidence: 'ALIAS' },
      ],
      counts: {
        totalRows: 2,
        validRows: 1,
        warningRows: 1,
        errorRows: 0,
        duplicateRows: 0,
        skippedRows: 0,
      },
      uploaderId: 'user-ops-researcher-001',
      sourceCitation: 'Public Health Department Maharashtra Notification MH-2026-08',
      sourceType: 'GOVERNMENT_PUBLICATION',
      verificationState: 'FACILITY_REPORTED',
      dataOrigin: 'SYNTHETIC_DEMO',
      createdAt: now,
      updatedAt: now,
    };

    const row2_1: StagedImportRow = {
      id: 'row-2001',
      batchId: 'import-batch-002',
      sourceRowNumber: 2,
      rawData: { 'Facility Name': 'Pune Cantonment Primary Clinic', Type: 'CLINIC', City: 'Pune', State: 'Maharashtra', 'PIN Code': '411001' },
      normalizedData: { name: 'Pune Cantonment Primary Clinic', category: 'CLINIC', 'location.city': 'Pune', 'location.state': 'Maharashtra', 'location.postalCode': '411001' },
      validationStatus: 'VALID',
      issues: [],
      mode: 'CREATE',
    };

    const row2_2: StagedImportRow = {
      id: 'row-2002',
      batchId: 'import-batch-002',
      sourceRowNumber: 3,
      rawData: { 'Facility Name': 'Nashik Sub-District Wellness Unit', Type: 'CLINIC', City: 'Nashik', State: 'Maharashtra', 'PIN Code': '42200' }, // Invalid 5-digit PIN
      normalizedData: { name: 'Nashik Sub-District Wellness Unit', category: 'CLINIC', 'location.city': 'Nashik', 'location.state': 'Maharashtra', 'location.postalCode': '42200' },
      validationStatus: 'WARNING',
      issues: [
        {
          rowNumber: 3,
          field: 'location.postalCode',
          severity: 'WARNING',
          ruleId: 'INVALID_PINCODE_FORMAT',
          message: "PIN code '42200' does not match standard 6-digit Indian PIN format.",
          originalValue: '42200',
          normalizedValue: '42200',
        },
      ],
      mode: 'CREATE',
    };

    // 3. Batch 003: TARIFF CSV Import with Errors (FAILED)
    const batch3: BulkImportBatch = {
      id: 'import-batch-003',
      batchName: 'Metro Cardiac Tariff Update Q3.csv',
      targetEntityType: 'TARIFF',
      format: 'CSV',
      fileMetadata: {
        originalFilename: 'Metro Cardiac Tariff Update Q3.csv',
        sanitizedFilename: 'Metro_Cardiac_Tariff_Update_Q3.csv',
        mimeType: 'text/csv',
        sizeBytes: 8120,
        checksumSha256: 'c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef012',
        uploadedAt: now,
      },
      schemaVersion: '1.0',
      status: 'FAILED',
      mode: 'CREATE',
      columnMappings: [
        { sourceHeader: 'facility_id', targetField: 'facilityId', confidence: 'ALIAS' },
        { sourceHeader: 'service_id', targetField: 'serviceId', confidence: 'ALIAS' },
        { sourceHeader: 'rate', targetField: 'amount', confidence: 'ALIAS' },
        { sourceHeader: 'clinical_notes', targetField: 'notes', confidence: 'ALIAS' },
      ],
      counts: {
        totalRows: 2,
        validRows: 0,
        warningRows: 0,
        errorRows: 2,
        duplicateRows: 0,
        skippedRows: 0,
      },
      uploaderId: 'user-ops-researcher-001',
      sourceCitation: 'Hospital Internal Bulletin',
      sourceType: 'FACILITY_REPORTED',
      verificationState: 'PENDING_VERIFICATION',
      dataOrigin: 'SYNTHETIC_DEMO',
      createdAt: now,
      updatedAt: now,
      errorDetails: 'Import contains critical safety and clinical policy violations.',
    };

    const row3_1: StagedImportRow = {
      id: 'row-3001',
      batchId: 'import-batch-003',
      sourceRowNumber: 2,
      rawData: { facility_id: 'facility-aiims-delhi', service_id: 'srv-angioplasty', rate: '-5000', clinical_notes: 'Includes patient prescription fee' },
      normalizedData: { facilityId: 'facility-aiims-delhi', serviceId: 'srv-angioplasty', amount: -5000, notes: 'Includes patient prescription fee' },
      validationStatus: 'INVALID',
      issues: [
        {
          rowNumber: 2,
          field: 'amount',
          severity: 'ERROR',
          ruleId: 'NEGATIVE_VALUE_PROHIBITED',
          message: "Field 'Standard Rate (INR)' cannot be negative (-5000).",
          originalValue: '-5000',
          normalizedValue: -5000,
        },
        {
          rowNumber: 2,
          field: 'notes',
          severity: 'ERROR',
          ruleId: 'CONTENT_SAFETY_VIOLATION',
          message: "Field 'notes' contains prohibited clinical or promotional superlative terminology ('prescription').",
          originalValue: 'Includes patient prescription fee',
          normalizedValue: 'Includes patient prescription fee',
        },
      ],
      mode: 'CREATE',
    };

    const row3_2: StagedImportRow = {
      id: 'row-3002',
      batchId: 'import-batch-003',
      sourceRowNumber: 3,
      rawData: { facility_id: 'facility-aiims-delhi', service_id: '', rate: 'Free', clinical_notes: 'Rated best hospital in cardiology' },
      normalizedData: { facilityId: 'facility-aiims-delhi', amount: 'Free', notes: 'Rated best hospital in cardiology' },
      validationStatus: 'INVALID',
      issues: [
        {
          rowNumber: 3,
          field: 'serviceId',
          severity: 'ERROR',
          ruleId: 'REQUIRED_FIELD_MISSING',
          message: "Required column 'Service ID / Code' (serviceId) is missing or empty.",
        },
        {
          rowNumber: 3,
          field: 'amount',
          severity: 'ERROR',
          ruleId: 'INVALID_NUMERIC_VALUE',
          message: "Field 'Standard Rate (INR)' requires a valid numeric value, but received 'Free'.",
          originalValue: 'Free',
        },
        {
          rowNumber: 3,
          field: 'notes',
          severity: 'ERROR',
          ruleId: 'CONTENT_SAFETY_VIOLATION',
          message: "Field 'notes' contains prohibited clinical or promotional superlative terminology ('best hospital').",
          originalValue: 'Rated best hospital in cardiology',
        },
      ],
      mode: 'CREATE',
    };

    // 4. Batch 004: SERVICE import (UNDER_REVIEW)
    const batch4: BulkImportBatch = {
      id: 'import-batch-004',
      batchName: 'Ayush Clinical Service Capabilities 2026',
      targetEntityType: 'SERVICE',
      format: 'CSV',
      fileMetadata: {
        originalFilename: 'ayush_services_2026.csv',
        sanitizedFilename: 'ayush_services_2026.csv',
        mimeType: 'text/csv',
        sizeBytes: 4200,
        checksumSha256: 'd4e5f67890123456789abcdef0123456789abcdef0123456789abcdef0123',
        uploadedAt: now,
      },
      schemaVersion: '1.0',
      status: 'UNDER_REVIEW',
      mode: 'CREATE',
      columnMappings: [
        { sourceHeader: 'name', targetField: 'name', confidence: 'EXACT' },
        { sourceHeader: 'slug', targetField: 'slug', confidence: 'EXACT' },
        { sourceHeader: 'category', targetField: 'category', confidence: 'EXACT' },
        { sourceHeader: 'description', targetField: 'description', confidence: 'EXACT' },
      ],
      counts: {
        totalRows: 2,
        validRows: 2,
        warningRows: 0,
        errorRows: 0,
        duplicateRows: 0,
        skippedRows: 0,
      },
      uploaderId: 'user-ops-researcher-001',
      sourceCitation: 'Ministry of Ayush Standard Service Nomenclature Bulletin 2026',
      sourceType: 'GOVERNMENT_PUBLICATION',
      verificationState: 'PENDING_VERIFICATION',
      dataOrigin: 'SYNTHETIC_DEMO',
      createdAt: now,
      updatedAt: now,
    };

    const row4_1: StagedImportRow = {
      id: 'row-4001',
      batchId: 'import-batch-004',
      sourceRowNumber: 2,
      rawData: { name: 'Ayurvedic Panchakarma Therapy', slug: 'ayurvedic-panchakarma', category: 'AYUSH', description: 'Traditional classical detoxification procedure regimen' },
      normalizedData: { name: 'Ayurvedic Panchakarma Therapy', slug: 'ayurvedic-panchakarma', category: 'AYUSH', description: 'Traditional classical detoxification procedure regimen' },
      validationStatus: 'VALID',
      issues: [],
      mode: 'CREATE',
    };

    const row4_2: StagedImportRow = {
      id: 'row-4002',
      batchId: 'import-batch-004',
      sourceRowNumber: 3,
      rawData: { name: 'Homeopathic Consultation', slug: 'homeopathic-consultation', category: 'AYUSH', description: 'Classical constitutional evaluation' },
      normalizedData: { name: 'Homeopathic Consultation', slug: 'homeopathic-consultation', category: 'AYUSH', description: 'Classical constitutional evaluation' },
      validationStatus: 'VALID',
      issues: [],
      mode: 'CREATE',
    };

    // Store batches
    this.batches.set(batch1.id, batch1);
    this.batches.set(batch2.id, batch2);
    this.batches.set(batch3.id, batch3);
    this.batches.set(batch4.id, batch4);

    // Store rows
    this.stagedRows.set(row1_1.id, row1_1);
    this.stagedRows.set(row1_2.id, row1_2);
    this.stagedRows.set(row1_3.id, row1_3);
    this.stagedRows.set(row2_1.id, row2_1);
    this.stagedRows.set(row2_2.id, row2_2);
    this.stagedRows.set(row3_1.id, row3_1);
    this.stagedRows.set(row3_2.id, row3_2);
    this.stagedRows.set(row4_1.id, row4_1);
    this.stagedRows.set(row4_2.id, row4_2);
  }

  reset(): void {
    this.batches.clear();
    this.stagedRows.clear();
    this.batchIdCounter = 100;
    this.rowIdCounter = 1000;
    this.seed();
  }

  nextBatchId(): string {
    return `import-batch-${++this.batchIdCounter}`;
  }

  nextRowId(): string {
    return `row-${++this.rowIdCounter}`;
  }
}

export const defaultSyntheticImportStore = new SyntheticImportStore();

export class SyntheticBulkImportRepository implements IBulkImportRepository {
  private store: SyntheticImportStore;

  constructor(store: SyntheticImportStore = defaultSyntheticImportStore) {
    this.store = store;
  }

  async createBatch(batch: BulkImportBatch): Promise<BulkImportBatch> {
    const copy = { ...batch };
    this.store.batches.set(copy.id, copy);
    return { ...copy };
  }

  async getBatchById(id: string): Promise<BulkImportBatch | null> {
    const batch = this.store.batches.get(id);
    return batch ? { ...batch } : null;
  }

  async updateBatch(id: string, updates: Partial<BulkImportBatch>): Promise<BulkImportBatch> {
    const batch = this.store.batches.get(id);
    if (!batch) {
      throw new Error(`Bulk import batch '${id}' not found.`);
    }
    const updated = {
      ...batch,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.store.batches.set(id, updated);
    return { ...updated };
  }

  async listBatches(filter?: BulkImportFilter): Promise<BulkImportBatch[]> {
    let result = Array.from(this.store.batches.values());

    if (filter?.status) {
      result = result.filter((b) => b.status === filter.status);
    }
    if (filter?.targetEntityType) {
      result = result.filter((b) => b.targetEntityType === filter.targetEntityType);
    }
    if (filter?.uploaderId) {
      result = result.filter((b) => b.uploaderId === filter.uploaderId);
    }

    return result
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((b) => ({ ...b }));
  }

  async saveStagedRows(rows: StagedImportRow[]): Promise<void> {
    for (const r of rows) {
      this.store.stagedRows.set(r.id, { ...r });
    }
  }

  async getStagedRows(batchId: string, filter?: { status?: RowValidationStatus }): Promise<StagedImportRow[]> {
    let rows = Array.from(this.store.stagedRows.values()).filter((r) => r.batchId === batchId);

    if (filter?.status) {
      rows = rows.filter((r) => r.validationStatus === filter.status);
    }

    return rows
      .sort((a, b) => a.sourceRowNumber - b.sourceRowNumber)
      .map((r) => ({ ...r }));
  }

  async getStagedRowById(rowId: string): Promise<StagedImportRow | null> {
    const row = this.store.stagedRows.get(rowId);
    return row ? { ...row } : null;
  }

  async updateStagedRow(rowId: string, updates: Partial<StagedImportRow>): Promise<StagedImportRow> {
    const row = this.store.stagedRows.get(rowId);
    if (!row) {
      throw new Error(`Staged import row '${rowId}' not found.`);
    }
    const updated = { ...row, ...updates };
    this.store.stagedRows.set(rowId, updated);
    return { ...updated };
  }

  async deleteBatch(id: string): Promise<void> {
    this.store.batches.delete(id);
    for (const [key, row] of this.store.stagedRows.entries()) {
      if (row.batchId === id) {
        this.store.stagedRows.delete(key);
      }
    }
  }
}

export const syntheticBulkImportRepository = new SyntheticBulkImportRepository();
