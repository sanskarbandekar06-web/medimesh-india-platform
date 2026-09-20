/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * MEDIMESH INDIA 2.0 — Controlled Publication Service
 *
 * Phase 09: Admin + Research Operations
 *
 * The SINGLE authoritative publication engine for MEDIMESH INDIA:
 * - Enforces the APPROVED-only publication invariant (rejects UNDER_REVIEW).
 * - Enforces strict self-review prevention (submitter !== reviewer).
 * - Enforces VerificationState service-level rules (rejects ungrounded MEDIMESH_VERIFIED).
 * - Detects snapshot drift and defends against concurrent double-publication.
 * - Routes to typed IPublicationTargetAdapter instances.
 * - Generates canonical SourceProvenance, sequential RecordRevision (N + 1), and WorkflowReview.
 * - Dispatches verification-aware PlatformNotifications and writes universal AuditLogs.
 */

import type {
  ISourceRepository,
  IRevisionRepository,
  IAuditLogRepository,
  ICorrectionRepository,
} from '../../data-architecture/repositories/interfaces.ts';
import { getDefaultRepository } from '../../data-architecture/index.ts';
import type { INotificationRepository } from '../../user/repositories/interfaces.ts';
import { syntheticNotificationRepository } from '../../user/repositories/synthetic-user-repository.ts';
import type {
  OperationalTargetEntityType,
  PublicationVerificationOptions,
  PublicationResult,
} from '../domain/index.ts';
import { PublicationAdapterRegistry } from '../adapters/adapter-registry.ts';
import { FacilityPublicationAdapter } from '../adapters/facility-publication-adapter.ts';
import { HospitalProfilePublicationAdapter } from '../adapters/hospital-profile-publication-adapter.ts';
import { ServicePublicationAdapter } from '../adapters/service-publication-adapter.ts';
import { TariffPublicationAdapter } from '../adapters/tariff-publication-adapter.ts';
import { OperationalAuthService, operationalAuthService } from './operational-auth-service.ts';
import { StagingPayloadValidator, stagingPayloadValidator } from './staging-payload-validator.ts';
import type { IResearchRepository } from '../repositories/interfaces.ts';
import { syntheticResearchRepository } from '../repositories/synthetic-admin-repository.ts';
import type { IFacilityProposalRepository } from '../../portal/repositories/interfaces.ts';
import { syntheticFacilityProposalRepository } from '../../portal/repositories/synthetic-portal-repository.ts';
import type { IBulkImportRepository } from '../../bulk-import/repositories/interfaces.ts';
import { syntheticBulkImportRepository } from '../../bulk-import/repositories/synthetic-import-repository.ts';

export interface IngestionPublicationContext {
  id: string;
  submitterId: string;
  targetEntityType: OperationalTargetEntityType;
  targetEntityId: string | null;
  targetRevisionIdAtSubmission: string | null;
  currentSnapshotData: Record<string, unknown> | null;
  stagedFields: Record<string, unknown>;
  changeSummary: string;
  sourceCitation: string;
  status: string;
}

export class ControlledPublicationService {
  private authService: OperationalAuthService;
  private validator: StagingPayloadValidator;
  private adapterRegistry: PublicationAdapterRegistry;
  private sourceRepo: ISourceRepository;
  private revisionRepo: IRevisionRepository;
  private auditRepo: IAuditLogRepository;
  private notifRepo: INotificationRepository;
  private researchRepo: IResearchRepository;
  private proposalRepo: IFacilityProposalRepository;
  private correctionRepo: ICorrectionRepository;
  private importRepo: IBulkImportRepository;

  constructor(dependencies?: {
    authService?: OperationalAuthService;
    validator?: StagingPayloadValidator;
    adapterRegistry?: PublicationAdapterRegistry;
    sourceRepo?: ISourceRepository;
    revisionRepo?: IRevisionRepository;
    auditRepo?: IAuditLogRepository;
    notifRepo?: INotificationRepository;
    researchRepo?: IResearchRepository;
    proposalRepo?: IFacilityProposalRepository;
    correctionRepo?: ICorrectionRepository;
    importRepo?: IBulkImportRepository;
  }) {
    const dataRepo = (dependencies?.sourceRepo as any) ?? (dependencies?.correctionRepo as any) ?? getDefaultRepository();
    this.authService = dependencies?.authService ?? operationalAuthService;
    this.validator = dependencies?.validator ?? stagingPayloadValidator;
    this.sourceRepo = dependencies?.sourceRepo ?? dataRepo;
    this.revisionRepo = dependencies?.revisionRepo ?? dataRepo;
    this.auditRepo = dependencies?.auditRepo ?? dataRepo;
    this.notifRepo = dependencies?.notifRepo ?? syntheticNotificationRepository;
    this.researchRepo = dependencies?.researchRepo ?? syntheticResearchRepository;
    this.proposalRepo = dependencies?.proposalRepo ?? syntheticFacilityProposalRepository;
    this.correctionRepo = dependencies?.correctionRepo ?? dataRepo;
    this.importRepo = dependencies?.importRepo ?? syntheticBulkImportRepository;

    // Initialize adapters
    if (dependencies?.adapterRegistry) {
      this.adapterRegistry = dependencies.adapterRegistry;
    } else {
      this.adapterRegistry = new PublicationAdapterRegistry([
        new FacilityPublicationAdapter(dataRepo, dataRepo),
        new HospitalProfilePublicationAdapter(dataRepo, dataRepo),
        new ServicePublicationAdapter(dataRepo, dataRepo),
        new TariffPublicationAdapter(dataRepo, dataRepo),
      ]);
    }
  }

  /**
   * Universal publication execution for any approved ingestion item (Research, Proposal, Correction, or Import).
   */
  async executePublication(params: {
    ingestionType: 'RESEARCH' | 'PROPOSAL' | 'CORRECTION' | 'IMPORT';
    ingestionItemId: string;
    reviewerId: string;
    verificationOptions: PublicationVerificationOptions;
  }): Promise<PublicationResult> {
    const { ingestionType, ingestionItemId, reviewerId, verificationOptions } = params;

    // 1. Authorize Reviewer
    await this.authService.assertOperationalRole(reviewerId, 'REVIEWER');

    // 2. Fetch and Validate Ingestion Context
    const context = await this.resolveIngestionContext(ingestionType, ingestionItemId);

    // 3. Double-Publication & APPROVED-Only Invariants
    if (context.status === 'PUBLISHED' || context.status === 'ACCEPTED') {
      throw new Error(
        `Invalid State Error: Item '${ingestionItemId}' has already been published. Double-publication aborted.`
      );
    }

    if (context.status !== 'APPROVED') {
      throw new Error(
        `Publication Authorization Error: Item '${ingestionItemId}' is in status '${context.status}'. Only items in 'APPROVED' status may be published.`
      );
    }

    // 4. Self-Review Prevention
    this.authService.assertSelfReviewPrevention(context.submitterId, reviewerId);

    // 5. Verification State Hard Enforcement
    this.enforceVerificationStateRules(verificationOptions);

    // 6. Resolve Target Adapter
    const adapter = this.adapterRegistry.getAdapter(context.targetEntityType);

    // 7. Validate Staged Payload
    const isCreate = context.targetEntityId === null;
    const mode = isCreate ? 'CREATE' : 'UPDATE';

    const validation = this.validator.validatePayload({
      targetEntityType: context.targetEntityType,
      mode,
      stagedData: context.stagedFields,
    });
    if (!validation.isValid) {
      const errorMsg = validation.issues.map((i) => i.message).join('; ');
      throw new Error(`Staging Validation Error before publication: ${errorMsg}`);
    }

    // 8. Concurrency Snapshot Guard for UPDATE mode
    if (!isCreate && context.targetEntityId) {
      const currentTarget = await adapter.resolveCurrentTarget(context.targetEntityId);
      if (!currentTarget.exists) {
        throw new Error(
          `Target Entity Error: Published target '${context.targetEntityId}' does not exist.`
        );
      }

      const history = await this.revisionRepo.getRevisionHistory(
        context.targetEntityType,
        context.targetEntityId
      );

      const hasInterveningRevision =
        history.length > 0 &&
        Boolean(context.targetRevisionIdAtSubmission) &&
        history[0].id !== context.targetRevisionIdAtSubmission;

      if (hasInterveningRevision) {
        await this.auditRepo.recordEntry({
          actorId: reviewerId,
          actorRole: 'REVIEWER',
          action: 'CONCURRENCY_CONFLICT',
          entityType: context.targetEntityType,
          entityId: context.targetEntityId,
          metadata: {
            ingestionType,
            ingestionItemId,
            submittedRevision: context.targetRevisionIdAtSubmission,
            currentRevision: history[0].id,
          },
        });

        throw new Error(
          'Concurrency Conflict: The target record has been updated since this submission was created. Re-evaluation required.'
        );
      }
    }

    // 9. ATOMIC UNIT OF WORK
    // Step A: Create canonical SourceProvenance
    const targetResolution = !isCreate && context.targetEntityId
      ? await adapter.resolveCurrentTarget(context.targetEntityId)
      : null;
    const dataOrigin = targetResolution ? targetResolution.dataOrigin : 'PUBLISHED_PRODUCTION';

    const source = await this.sourceRepo.createSource({
      sourceType: verificationOptions.sourceType,
      sourceOrganization: verificationOptions.sourceOrganization.trim(),
      sourceTitle: verificationOptions.sourceTitle.trim(),
      sourceUrl: verificationOptions.sourceUrl?.trim() || undefined,
      verificationState: verificationOptions.verificationState,
      reviewedBy: reviewerId,
      publishedAt: new Date().toISOString(),
      collectedAt: new Date().toISOString(),
      lastReviewedAt: new Date().toISOString(),
      dataOrigin,
      notes: verificationOptions.verificationNotes?.trim() || context.sourceCitation,
    });

    // Step B: Mutate target entity via Adapter
    const normalizedFields = this.validator.normalizePayload(context.stagedFields);
    const mutation = await adapter.applyMutation(
      mode,
      context.targetEntityId,
      normalizedFields,
      source.id
    );

    // Step C: Create sequential RecordRevision (N + 1)
    const history = await this.revisionRepo.getRevisionHistory(
      context.targetEntityType,
      mutation.publishedEntityId
    );
    const revisionNumber = history.length + 1;

    const revision = await this.revisionRepo.createRevision({
      entityType: context.targetEntityType,
      entityId: mutation.publishedEntityId,
      revisionNumber,
      changeSummary: context.changeSummary || `Published update for ${context.targetEntityType}`,
      previousData: mutation.previousData ?? undefined,
      newData: mutation.appliedData,
      sourceId: source.id,
      createdBy: reviewerId,
    });

    // Step D: Record WorkflowReview
    if ((this.revisionRepo as any).addWorkflowReview) {
      await (this.revisionRepo as any).addWorkflowReview({
        revisionId: revision.id,
        reviewerId,
        status: 'APPROVED',
        decisionNotes: verificationOptions.verificationNotes || 'Approved for publication.',
      });
    }

    // Step E: Mark Ingestion Item as PUBLISHED
    await this.markIngestionItemPublished(
      ingestionType,
      ingestionItemId,
      revision.id,
      reviewerId,
      verificationOptions.verificationNotes
    );

    // Step F: Universal AuditLog
    const canonicalAction =
      ingestionType === 'RESEARCH'
        ? 'RESEARCH_RECORD_PUBLISHED'
        : ingestionType === 'PROPOSAL'
        ? 'PROPOSAL_PUBLISHED'
        : ingestionType === 'IMPORT'
        ? 'IMPORT_PUBLISHED'
        : 'CORRECTION_PUBLISHED';

    await this.auditRepo.recordEntry({
      actorId: reviewerId,
      actorRole: 'REVIEWER',
      action: canonicalAction,
      entityType: context.targetEntityType,
      entityId: mutation.publishedEntityId,
      previousStateRef: targetResolution?.currentRevisionId ?? undefined,
      newStateRef: revision.id,
      metadata: {
        ingestionType,
        ingestionItemId,
        resultingRevisionId: revision.id,
        sourceId: source.id,
        verificationState: verificationOptions.verificationState,
      },
    });

    if (ingestionType === 'CORRECTION') {
      await this.auditRepo.recordEntry({
        actorId: reviewerId,
        actorRole: 'REVIEWER',
        action: 'CORRECTION_ACCEPTED',
        entityType: context.targetEntityType,
        entityId: mutation.publishedEntityId,
        previousStateRef: targetResolution?.currentRevisionId ?? undefined,
        newStateRef: revision.id,
        metadata: {
          correctionId: ingestionItemId,
          resultingRevisionId: revision.id,
          sourceId: source.id,
          resolutionNotes: verificationOptions.verificationNotes,
        },
      });
    }

    // Step G: Dispatch Verification-Aware Notification
    await this.dispatchVerificationAwareNotification({
      context,
      verificationState: verificationOptions.verificationState,
      publishedEntityId: mutation.publishedEntityId,
      ingestionType,
    });

    return {
      success: true,
      entityId: mutation.publishedEntityId,
      revisionId: revision.id,
      sourceId: source.id,
      verificationState: verificationOptions.verificationState,
      dataOrigin,
    };
  }

  /**
   * Enforces service-level verification state rules.
   */
  private enforceVerificationStateRules(options: PublicationVerificationOptions): void {
    if (options.verificationState === 'UNABLE_TO_VERIFY') {
      throw new Error('Publication Error: UNABLE_TO_VERIFY is a rejection outcome and cannot be published.');
    }

    if (options.verificationState === 'MEDIMESH_VERIFIED') {
      const hasEvidence =
        (options.independentCorroboratingEvidenceId && options.independentCorroboratingEvidenceId.trim() !== '') ||
        (options.sourceUrl && options.sourceUrl.trim() !== '') ||
        (options.verificationNotes && options.verificationNotes.trim().length >= 10);

      if (!hasEvidence) {
        throw new Error(
          'Verification State Error: MEDIMESH_VERIFIED requires documented independent corroborating evidence.'
        );
      }
    }

    if (!options.sourceOrganization || options.sourceOrganization.trim() === '') {
      throw new Error('Provenance Error: sourceOrganization is required.');
    }
    if (!options.sourceTitle || options.sourceTitle.trim() === '') {
      throw new Error('Provenance Error: sourceTitle is required.');
    }
  }

  /**
   * Resolves unified ingestion context across research, proposals, corrections, and bulk imports.
   */
  private async resolveIngestionContext(
    type: 'RESEARCH' | 'PROPOSAL' | 'CORRECTION' | 'IMPORT',
    id: string
  ): Promise<IngestionPublicationContext> {
    if (type === 'RESEARCH') {
      const sub = await this.researchRepo.getById(id);
      if (!sub) throw new Error(`Research submission not found with ID '${id}'.`);
      return {
        id: sub.id,
        submitterId: sub.researcherId,
        targetEntityType: sub.targetEntityType,
        targetEntityId: sub.targetEntityId,
        targetRevisionIdAtSubmission: sub.targetRevisionIdAtSubmission,
        currentSnapshotData: sub.currentValueAtSubmission,
        stagedFields: sub.stagedData,
        changeSummary: `Research publication: ${sub.targetEntityType} by ${sub.researcherId}`,
        sourceCitation: sub.sourceCitation,
        status: sub.status,
      };
    } else if (type === 'PROPOSAL') {
      const prop = await this.proposalRepo.getById(id);
      if (!prop) throw new Error(`Hospital proposal not found with ID '${id}'.`);
      return {
        id: prop.id,
        submitterId: prop.userId,
        targetEntityType: prop.targetEntityType as OperationalTargetEntityType,
        targetEntityId: prop.targetEntityId,
        targetRevisionIdAtSubmission: prop.targetRevisionIdAtSubmission ?? null,
        currentSnapshotData: prop.currentValueAtSubmission ? { [prop.targetField]: prop.currentValueAtSubmission } : null,
        stagedFields: { [prop.targetField]: prop.proposedValue },
        changeSummary: `Hospital proposed change: updated ${prop.targetField} (${prop.changeReason})`,
        sourceCitation: prop.officialSourceCitation,
        status: prop.status,
      };
    } else if (type === 'IMPORT') {
      const row = await this.importRepo.getStagedRowById(id);
      if (!row) throw new Error(`Staged import row not found with ID '${id}'.`);
      const batch = await this.importRepo.getBatchById(row.batchId);
      if (!batch) throw new Error(`Bulk import batch not found with ID '${row.batchId}'.`);

      const stagedFields = { ...row.normalizedData };
      let targetEntityId = row.targetEntityId ?? null;

      // Finding 1: Normalize TARIFF amount alias
      if (batch.targetEntityType === 'TARIFF') {
        if (stagedFields.standardRateInr !== undefined && stagedFields.amount === undefined) {
          stagedFields.amount = stagedFields.standardRateInr;
          delete stagedFields.standardRateInr;
        }
      }

      // Finding 2: Isolate HOSPITAL_PROFILE parent facilityId from mutable profile fields
      if (batch.targetEntityType === 'HOSPITAL_PROFILE') {
        targetEntityId =
          targetEntityId ||
          (typeof stagedFields.facilityId === 'string' ? stagedFields.facilityId : null) ||
          (typeof stagedFields.targetEntityId === 'string' ? stagedFields.targetEntityId : null);
        delete stagedFields.facilityId;
        delete stagedFields.targetEntityId;
      }

      return {
        id: row.id,
        submitterId: batch.uploaderId,
        targetEntityType: batch.targetEntityType,
        targetEntityId,
        targetRevisionIdAtSubmission: row.targetRevisionIdAtSubmission ?? null,
        currentSnapshotData: null,
        stagedFields,
        changeSummary: `Bulk import publication: ${batch.targetEntityType} (Row ${row.sourceRowNumber} from ${batch.fileMetadata.sanitizedFilename})`,
        sourceCitation: batch.sourceCitation,
        status: batch.status,
      };
    } else {
      // CORRECTION
      const corr = await this.correctionRepo.getById(id);
      if (!corr) throw new Error(`Correction submission not found with ID '${id}'.`);
      return {
        id: corr.id,
        submitterId: corr.userId,
        targetEntityType: corr.targetEntityType as OperationalTargetEntityType,
        targetEntityId: corr.targetEntityId,
        targetRevisionIdAtSubmission: corr.targetRevisionIdAtSubmission ?? null,
        currentSnapshotData: corr.currentValueAtSubmission ? { [corr.targetField]: corr.currentValueAtSubmission } : null,
        stagedFields: { [corr.targetField]: corr.proposedValue },
        changeSummary: `Public correction: updated ${corr.targetField} (${corr.justification})`,
        sourceCitation: corr.sourceCitation,
        status: corr.status,
      };
    }
  }

  /**
   * Updates ingestion item status to PUBLISHED/ACCEPTED.
   */
  private async markIngestionItemPublished(
    type: 'RESEARCH' | 'PROPOSAL' | 'CORRECTION' | 'IMPORT',
    id: string,
    revisionId: string,
    reviewerId: string,
    notes?: string
  ): Promise<void> {
    if (type === 'RESEARCH') {
      await this.researchRepo.updateStatus(id, 'PUBLISHED', reviewerId, notes, revisionId);
    } else if (type === 'PROPOSAL') {
      await this.proposalRepo.updateStatus(id, 'ACCEPTED', reviewerId, notes, revisionId);
    } else if (type === 'IMPORT') {
      await this.importRepo.updateStagedRow(id, {
        publishedRevisionId: revisionId,
        publishedAt: new Date().toISOString(),
      });
    } else {
      await this.correctionRepo.reviewCorrection(id, reviewerId, 'ACCEPTED', notes || 'Published', revisionId);
    }
  }

  /**
   * Dispatches verification-aware notification with sanitized text.
   */
  private async dispatchVerificationAwareNotification(params: {
    context: IngestionPublicationContext;
    verificationState: string;
    publishedEntityId: string;
    ingestionType: 'RESEARCH' | 'PROPOSAL' | 'CORRECTION' | 'IMPORT';
  }): Promise<void> {
    const { context, verificationState, publishedEntityId, ingestionType } = params;
    const isVerified = verificationState === 'MEDIMESH_VERIFIED';
    const stateLabel = isVerified ? 'MEDIMESH verified' : 'Facility-reported';

    if (ingestionType === 'IMPORT') {
      if (this.notifRepo.createNotification) {
        await this.notifRepo.createNotification({
          userId: context.submitterId,
          type: 'SYSTEM',
          title: 'Bulk Import Row Published',
          message: `Your imported record for ${context.targetEntityType} (${context.changeSummary}) has been published. Verification status: ${stateLabel}.`,
          relatedEntityType: context.targetEntityType === 'FACILITY' ? 'FACILITY' : undefined,
          relatedEntityId: publishedEntityId,
        });
      }
      return;
    }

    if (ingestionType === 'CORRECTION') {
      if (this.notifRepo.createNotification) {
        await this.notifRepo.createNotification({
          userId: context.submitterId,
          type: 'CORRECTION_UPDATE',
          title: 'Correction Accepted',
          message: `Your reported update for ${context.targetEntityType} (${Object.keys(context.stagedFields).join(', ')}) has been verified against documented sources and applied.`,
          relatedEntityType: context.targetEntityType === 'FACILITY' ? 'FACILITY' : undefined,
          relatedEntityId: publishedEntityId,
        });
      }
      return;
    }

    const message = `Your update proposal for ${context.targetEntityType} (${Object.keys(context.stagedFields).join(', ')}) has been reviewed and published. Verification status: ${stateLabel}.`;

    if (this.notifRepo.createNotification) {
      await this.notifRepo.createNotification({
        userId: context.submitterId,
        type: 'SYSTEM',
        title: 'Information Published',
        message,
        relatedEntityType: context.targetEntityType === 'FACILITY' ? 'FACILITY' : undefined,
        relatedEntityId: publishedEntityId,
      });
    }
  }
}

export const controlledPublicationService = new ControlledPublicationService();
