/**
 * MEDIMESH INDIA 2.0 — Bulk Import Service
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Master coordinator for the bulk-import lifecycle:
 * - File ingestion & checksum calculation.
 * - Format parsing (CSV & XLSX with worksheet selection).
 * - Deterministic column mapping.
 * - Row normalization & validation (extending Phase 09 StagingPayloadValidator).
 * - Duplicate detection (intra-batch).
 * - Controlled staging and submission for review.
 * - Controlled publication integration (delegates to ControlledPublicationService).
 * - Full universal audit logging and provenance retention.
 */

import type {
  ISourceRepository,
  IAuditLogRepository,
} from '../../data-architecture/repositories/interfaces.ts';
import { getDefaultRepository } from '../../data-architecture/index.ts';
import type {
  PublicationVerificationOptions,
  PublicationResult,
} from '../../admin-research/domain/index.ts';
import { OperationalAuthService, operationalAuthService } from '../../admin-research/services/operational-auth-service.ts';
import { ControlledPublicationService, controlledPublicationService } from '../../admin-research/services/controlled-publication-service.ts';
import type {
  BulkImportBatch,
  CreateBulkImportDTO,
  ReviewBulkImportDTO,
  StagedImportRow,
} from '../domain/types.ts';
import type { BulkImportStatus } from '../domain/enums.ts';
import { ImportSchemaRegistry } from '../domain/schemas.ts';
import { FileSafetyValidator } from '../parsers/file-safety-validator.ts';
import { CsvParser } from '../parsers/csv-parser.ts';
import { XlsxParser } from '../parsers/xlsx-parser.ts';
import { ColumnMapper } from '../parsers/column-mapper.ts';
import { RowNormalizationService } from './row-normalization-service.ts';
import { BulkImportValidator } from './bulk-import-validator.ts';
import { DuplicateDetectionService } from './duplicate-detection-service.ts';
import type { IBulkImportRepository } from '../repositories/interfaces.ts';
import { syntheticBulkImportRepository } from '../repositories/synthetic-import-repository.ts';
import type { IImportProcessor } from '../queue/queue-interfaces.ts';

export class BulkImportService implements IImportProcessor {
  private importRepo: IBulkImportRepository;
  private authService: OperationalAuthService;
  private controlledPubService: ControlledPublicationService;
  private auditRepo: IAuditLogRepository;
  private sourceRepo: ISourceRepository;

  constructor(dependencies?: {
    importRepo?: IBulkImportRepository;
    authService?: OperationalAuthService;
    controlledPubService?: ControlledPublicationService;
    auditRepo?: IAuditLogRepository;
    sourceRepo?: ISourceRepository;
  }) {
    const dataRepo = getDefaultRepository();
    this.importRepo = dependencies?.importRepo ?? syntheticBulkImportRepository;
    this.authService = dependencies?.authService ?? operationalAuthService;
    this.controlledPubService = dependencies?.controlledPubService ?? controlledPublicationService;
    this.auditRepo = dependencies?.auditRepo ?? dataRepo;
    this.sourceRepo = dependencies?.sourceRepo ?? dataRepo;
  }

  /**
   * Creates an initial bulk import batch record and validates the file metadata.
   */
  async createBatch(dto: CreateBulkImportDTO): Promise<BulkImportBatch> {
    const {
      batchName,
      targetEntityType,
      format,
      fileMetadata,
      fileContent,
      selectedSheet,
      uploaderId,
      sourceCitation,
      sourceType = 'GOVERNMENT_PUBLICATION',
      mode = 'CREATE',
      customColumnMappings,
    } = dto;

    // 1. Authorize researcher/admin
    await this.authService.assertAnyOperationalRole(uploaderId, ['RESEARCHER', 'ADMIN']);

    // 2. Validate file metadata
    const fileBytes = typeof fileContent === 'string' ? new TextEncoder().encode(fileContent) : fileContent;
    const safety = FileSafetyValidator.validate({
      filename: fileMetadata.originalFilename,
      mimeType: fileMetadata.mimeType,
      content: fileBytes,
    });
    if (!safety.isValid) {
      throw new Error(safety.error || 'File validation failed.');
    }

    // 3. Check schema
    const schema = ImportSchemaRegistry.getSchema(targetEntityType);

    const now = new Date().toISOString();
    const batchId = `import-batch-${Date.now()}`;

    // Inspect sheets for XLSX
    let sheetNames: string[] | undefined;
    let chosenSheet = selectedSheet;
    if (format === 'XLSX') {
      try {
        sheetNames = XlsxParser.getWorksheetNames(fileBytes);
        if (!chosenSheet && sheetNames.length > 0) {
          chosenSheet = sheetNames[0];
        }
      } catch (err) {
        throw new Error(`XLSX Inspection Error: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    const batch: BulkImportBatch = {
      id: batchId,
      batchName: batchName.trim(),
      targetEntityType,
      format,
      fileMetadata: {
        ...fileMetadata,
        sizeBytes: fileBytes.byteLength,
        checksumSha256: safety.metadata?.checksumSha256 || fileMetadata.checksumSha256,
        sheetNames,
        selectedSheet: chosenSheet,
        uploadedAt: now,
      },
      schemaVersion: schema.version,
      status: 'UPLOADED',
      mode,
      columnMappings: customColumnMappings
        ? Object.entries(customColumnMappings).map(([sourceHeader, targetField]) => ({
            sourceHeader,
            targetField,
            confidence: 'CUSTOM' as const,
          }))
        : [],
      counts: {
        totalRows: 0,
        validRows: 0,
        warningRows: 0,
        errorRows: 0,
        duplicateRows: 0,
        skippedRows: 0,
      },
      uploaderId,
      sourceCitation: sourceCitation.trim(),
      sourceType,
      verificationState: 'PENDING_VERIFICATION',
      dataOrigin: 'SYNTHETIC_DEMO',
      createdAt: now,
      updatedAt: now,
    };

    const created = await this.importRepo.createBatch(batch);

    // Record audit log
    await this.auditRepo.recordEntry({
      actorId: uploaderId,
      actorRole: 'RESEARCHER',
      action: 'IMPORT_CREATED',
      entityType: targetEntityType,
      entityId: batchId,
      metadata: {
        batchName,
        format,
        checksum: batch.fileMetadata.checksumSha256,
        sizeBytes: batch.fileMetadata.sizeBytes,
      },
    });

    return created;
  }

  /**
   * Processes a batch: Parse -> Column Map -> Normalize -> Validate -> Stage.
   */
  async processBatch(
    batchId: string,
    fileContent: Uint8Array | string,
    selectedSheet?: string
  ): Promise<void> {
    const batch = await this.importRepo.getBatchById(batchId);
    if (!batch) {
      throw new Error(`Bulk import batch '${batchId}' not found.`);
    }

    const schema = ImportSchemaRegistry.getSchema(batch.targetEntityType);
    const fileBytes = typeof fileContent === 'string' ? new TextEncoder().encode(fileContent) : fileContent;

    // Transition state: PARSING
    await this.importRepo.updateBatch(batchId, {
      status: 'PARSING',
      parsingStartedAt: new Date().toISOString(),
    });

    await this.auditRepo.recordEntry({
      actorId: batch.uploaderId,
      actorRole: 'RESEARCHER',
      action: 'IMPORT_PARSE_STARTED',
      entityType: batch.targetEntityType,
      entityId: batchId,
    });

    // 1. Parse File
    let headers: string[] = [];
    let rawRows: Array<{ rowNumber: number; data: Record<string, string>; rawValues?: string[] }> = [];

    try {
      if (batch.format === 'CSV') {
        const parsed = CsvParser.parse(fileBytes);
        headers = parsed.headers;
        rawRows = parsed.rows;
      } else {
        const parsed = XlsxParser.parse(fileBytes, selectedSheet || batch.fileMetadata.selectedSheet);
        headers = parsed.headers;
        rawRows = parsed.rows;
      }
    } catch (parseErr) {
      const errorDetails = parseErr instanceof Error ? parseErr.message : String(parseErr);
      await this.importRepo.updateBatch(batchId, {
        status: 'FAILED',
        errorDetails,
      });

      await this.auditRepo.recordEntry({
        actorId: batch.uploaderId,
        actorRole: 'RESEARCHER',
        action: 'IMPORT_PARSE_FAILED',
        entityType: batch.targetEntityType,
        entityId: batchId,
        metadata: { error: errorDetails },
      });
      throw parseErr;
    }

    await this.importRepo.updateBatch(batchId, {
      status: 'PARSED',
      parsingCompletedAt: new Date().toISOString(),
    });

    await this.auditRepo.recordEntry({
      actorId: batch.uploaderId,
      actorRole: 'RESEARCHER',
      action: 'IMPORT_PARSE_COMPLETED',
      entityType: batch.targetEntityType,
      entityId: batchId,
      metadata: { rowCount: rawRows.length, headers },
    });

    // 2. Column Mapping Resolution
    const customOverrides = batch.columnMappings
      .filter((m) => m.confidence === 'CUSTOM' && m.targetField)
      .reduce<Record<string, string>>((acc, m) => {
        if (m.targetField) acc[m.sourceHeader] = m.targetField;
        return acc;
      }, {});
    const mappingRes = ColumnMapper.resolve(headers, schema, customOverrides);

    // Finding 5: Abort if there are ambiguous column collisions without explicit override
    if (mappingRes.ambiguousMappings.length > 0) {
      const errorDetails = `Column Mapping Collision: Multiple source headers resolve to the same canonical target field (${mappingRes.ambiguousMappings.join('; ')}). Please provide custom column mappings to resolve the collision.`;
      await this.importRepo.updateBatch(batchId, {
        status: 'FAILED',
        errorDetails,
        columnMappings: mappingRes.mappings,
      });
      await this.auditRepo.recordEntry({
        actorId: batch.uploaderId,
        actorRole: 'RESEARCHER',
        action: 'IMPORT_VALIDATION_FAILED',
        entityType: batch.targetEntityType,
        entityId: batchId,
        metadata: { error: errorDetails, ambiguousMappings: mappingRes.ambiguousMappings },
      });
      throw new Error(errorDetails);
    }

    // Transition state: VALIDATING
    await this.importRepo.updateBatch(batchId, {
      status: 'VALIDATING',
      columnMappings: mappingRes.mappings,
      validationStartedAt: new Date().toISOString(),
    });

    await this.auditRepo.recordEntry({
      actorId: batch.uploaderId,
      actorRole: 'RESEARCHER',
      action: 'IMPORT_VALIDATION_STARTED',
      entityType: batch.targetEntityType,
      entityId: batchId,
    });

    // 3. Normalization & Row-Level Validation (with event-loop yielding)
    const stagedRows: StagedImportRow[] = [];
    let validCount = 0;
    let warningCount = 0;
    let errorCount = 0;

    for (let i = 0; i < rawRows.length; i++) {
      if (i > 0 && i % 50 === 0) {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      const raw = rawRows[i];
      const rowId = `row-${batchId}-${raw.rowNumber}`;
      const mapped = ColumnMapper.applyMapping(raw.data, mappingRes.mappings);
      const normalized = RowNormalizationService.normalizeRow(mapped, schema);

      const stagedRow = BulkImportValidator.validateRow({
        rowNumber: raw.rowNumber,
        normalizedData: normalized,
        rawValues: raw.data,
        schema,
        mode: batch.mode,
        batchId,
        rowId,
      });

      stagedRows.push(stagedRow);
    }

    // 4. Duplicate Detection (Intra-batch)
    const rowsWithDuplicates = DuplicateDetectionService.detectDuplicates(stagedRows, batch.targetEntityType);

    // Recount after duplicate checks
    let duplicateCount = 0;
    for (const r of rowsWithDuplicates) {
      if (r.isDuplicate) duplicateCount++;
      if (r.validationStatus === 'VALID') validCount++;
      else if (r.validationStatus === 'WARNING') warningCount++;
      else errorCount++;
    }

    // Save staged rows
    await this.importRepo.saveStagedRows(rowsWithDuplicates);

    // Determine final status
    const allInvalid = errorCount > 0 && validCount === 0 && warningCount === 0;
    const finalStatus = allInvalid ? 'FAILED' : (errorCount === 0 ? 'STAGED' : 'VALIDATED');

    const counts = {
      totalRows: rawRows.length,
      validRows: validCount,
      warningRows: warningCount,
      errorRows: errorCount,
      duplicateRows: duplicateCount,
      skippedRows: 0,
    };

    await this.importRepo.updateBatch(batchId, {
      status: finalStatus,
      counts,
      validationCompletedAt: new Date().toISOString(),
    });

    await this.auditRepo.recordEntry({
      actorId: batch.uploaderId,
      actorRole: 'RESEARCHER',
      action: errorCount > 0 ? 'IMPORT_VALIDATION_FAILED' : 'IMPORT_VALIDATION_COMPLETED',
      entityType: batch.targetEntityType,
      entityId: batchId,
      metadata: { counts },
    });
  }

  /**
   * Submits a staged or validated import batch for operational review.
   */
  async submitBatchForReview(batchId: string, researcherId: string): Promise<BulkImportBatch> {
    const batch = await this.importRepo.getBatchById(batchId);
    if (!batch) {
      throw new Error(`Bulk import batch '${batchId}' not found.`);
    }

    if (batch.status !== 'STAGED' && batch.status !== 'VALIDATED') {
      throw new Error(
        `Invalid State: Batch '${batchId}' is in status '${batch.status}'. Only batches in 'STAGED' or 'VALIDATED' can be submitted for review.`
      );
    }

    if (batch.counts.validRows + batch.counts.warningRows === 0) {
      throw new Error(`Validation Error: Batch '${batchId}' contains zero publishable rows.`);
    }

    const updated = await this.importRepo.updateBatch(batchId, {
      status: 'UNDER_REVIEW',
    });

    await this.auditRepo.recordEntry({
      actorId: researcherId,
      actorRole: 'RESEARCHER',
      action: 'IMPORT_SUBMITTED',
      entityType: batch.targetEntityType,
      entityId: batchId,
      metadata: { counts: batch.counts },
    });

    return updated;
  }

  /**
   * Reviewer decision flow (APPROVE or REJECT).
   */
  async reviewBatch(dto: ReviewBulkImportDTO): Promise<BulkImportBatch> {
    const { batchId, decision, reviewerId, notes, verificationState } = dto;

    const batch = await this.importRepo.getBatchById(batchId);
    if (!batch) {
      throw new Error(`Bulk import batch '${batchId}' not found.`);
    }

    // 1. Authorize Reviewer
    await this.authService.assertOperationalRole(reviewerId, 'REVIEWER');

    // 2. Strict Self-Review Prevention
    this.authService.assertSelfReviewPrevention(batch.uploaderId, reviewerId);

    // 3. State Check
    if (batch.status !== 'UNDER_REVIEW' && batch.status !== 'STAGED') {
      throw new Error(`Review Error: Batch '${batchId}' is in status '${batch.status}'. Expected 'UNDER_REVIEW'.`);
    }

    if (notes.trim().length < 5) {
      throw new Error('Review Error: Review notes must be at least 5 characters.');
    }

    const newStatus = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';

    const updated = await this.importRepo.updateBatch(batchId, {
      status: newStatus,
      reviewerId,
      reviewedAt: new Date().toISOString(),
      rejectionReason: decision === 'REJECT' ? notes : undefined,
      verificationState: verificationState ?? batch.verificationState,
    });

    await this.auditRepo.recordEntry({
      actorId: reviewerId,
      actorRole: 'REVIEWER',
      action: decision === 'APPROVE' ? 'IMPORT_APPROVED' : 'IMPORT_REJECTED',
      entityType: batch.targetEntityType,
      entityId: batchId,
      metadata: { notes, decision },
    });

    return updated;
  }

  /**
   * Master publication: Publishes approved staged rows through ControlledPublicationService.
   */
  async publishApprovedBatch(params: {
    batchId: string;
    reviewerId: string;
    verificationOptions: PublicationVerificationOptions;
  }): Promise<{ batch: BulkImportBatch; publishedRows: number; failedRows?: number; results: PublicationResult[] }> {
    const { batchId, reviewerId, verificationOptions } = params;

    const batch = await this.importRepo.getBatchById(batchId);
    if (!batch) {
      throw new Error(`Bulk import batch '${batchId}' not found.`);
    }

    // 1. Authorize Reviewer
    await this.authService.assertOperationalRole(reviewerId, 'REVIEWER');

    // 2. Self-Review Prevention
    this.authService.assertSelfReviewPrevention(batch.uploaderId, reviewerId);

    // 3. APPROVED-only check
    if (batch.status !== 'APPROVED') {
      throw new Error(
        `Publication Authorization Error: Batch '${batchId}' is in status '${batch.status}'. Only 'APPROVED' batches can be published.`
      );
    }

    // 4. Fetch publishable rows (status === 'VALID' or 'WARNING', not 'INVALID')
    const allRows = await this.importRepo.getStagedRows(batchId);
    const publishableRows = allRows.filter((r) => r.validationStatus !== 'INVALID' && !r.publishedRevisionId);

    if (publishableRows.length === 0) {
      throw new Error(`Publication Error: Batch '${batchId}' has no publishable rows.`);
    }

    const results: PublicationResult[] = [];
    const publicationErrors: Array<{ rowId: string; rowNumber: number; error: string }> = [];

    // Publish each row via ControlledPublicationService with independent failure isolation
    for (const row of publishableRows) {
      try {
        const pubResult = await this.controlledPubService.executePublication({
          ingestionType: 'IMPORT',
          ingestionItemId: row.id,
          reviewerId,
          verificationOptions,
        });
        results.push(pubResult);
      } catch (rowErr) {
        const errorMsg = rowErr instanceof Error ? rowErr.message : String(rowErr);
        publicationErrors.push({
          rowId: row.id,
          rowNumber: row.sourceRowNumber,
          error: errorMsg,
        });

        await this.auditRepo.recordEntry({
          actorId: reviewerId,
          actorRole: 'REVIEWER',
          action: 'IMPORT_ROW_REJECTED',
          entityType: batch.targetEntityType,
          entityId: row.id,
          metadata: {
            batchId,
            rowNumber: row.sourceRowNumber,
            reason: errorMsg,
          },
        });
      }
    }

    // If all rows failed to publish
    if (results.length === 0 && publicationErrors.length > 0) {
      const errorSummary = publicationErrors.map((e) => `Row #${e.rowNumber}: ${e.error}`).join('; ');
      await this.importRepo.updateBatch(batchId, {
        publicationErrors,
        errorDetails: `Publication failed for all rows: ${errorSummary}`,
      });
      throw new Error(`Publication Error: All rows failed to publish. ${errorSummary}`);
    }

    // Determine final batch status: PUBLISHED if 0 failures, PARTIALLY_PUBLISHED if some succeeded and some failed
    const hasFailures = publicationErrors.length > 0;
    const finalStatus: BulkImportStatus = hasFailures ? 'PARTIALLY_PUBLISHED' : 'PUBLISHED';

    const updatedBatch = await this.importRepo.updateBatch(batchId, {
      status: finalStatus,
      publishedAt: new Date().toISOString(),
      verificationState: verificationOptions.verificationState,
      publicationErrors: hasFailures ? publicationErrors : undefined,
    });

    await this.auditRepo.recordEntry({
      actorId: reviewerId,
      actorRole: 'REVIEWER',
      action: hasFailures ? 'IMPORT_ROW_REJECTED' : 'IMPORT_PUBLISHED',
      entityType: batch.targetEntityType,
      entityId: batchId,
      metadata: {
        publishedCount: results.length,
        failedCount: publicationErrors.length,
        verificationState: verificationOptions.verificationState,
        publicationErrors: hasFailures ? publicationErrors : undefined,
      },
    });

    return {
      batch: updatedBatch,
      publishedRows: results.length,
      failedRows: publicationErrors.length,
      results,
    };
  }

  /**
   * IImportProcessor publishBatch interface method.
   */
  async publishBatch(batchId: string, reviewerId: string): Promise<void> {
    const batch = await this.importRepo.getBatchById(batchId);
    if (!batch) throw new Error(`Batch '${batchId}' not found.`);

    await this.publishApprovedBatch({
      batchId,
      reviewerId,
      verificationOptions: {
        verificationState: batch.verificationState,
        sourceType: batch.sourceType,
        sourceOrganization: 'Official Registry Desk',
        sourceTitle: batch.sourceCitation,
      },
    });
  }

  /**
   * Cancels an import batch.
   */
  async cancelBatch(batchId: string, userId: string, reason?: string): Promise<BulkImportBatch> {
    const batch = await this.importRepo.getBatchById(batchId);
    if (!batch) throw new Error(`Batch '${batchId}' not found.`);

    if (batch.status === 'PUBLISHED') {
      throw new Error('Invalid State: Published batches cannot be cancelled.');
    }

    const updated = await this.importRepo.updateBatch(batchId, {
      status: 'CANCELLED',
      rejectionReason: reason || 'Cancelled by user',
    });

    await this.auditRepo.recordEntry({
      actorId: userId,
      actorRole: 'RESEARCHER',
      action: 'IMPORT_CANCELLED',
      entityType: batch.targetEntityType,
      entityId: batchId,
      metadata: { reason },
    });

    return updated;
  }
}

export const bulkImportService = new BulkImportService();
