/**
 * MEDIMESH INDIA 2.0 — Research Operations Service
 *
 * Phase 09: Admin + Research Operations
 *
 * Governs the researcher collection and staging lifecycle:
 * - Creates drafts with explicit CREATE vs UPDATE semantics.
 * - Captures immutable target snapshots and targetRevisionIdAtSubmission for UPDATE mode.
 * - Enforces pre-flight staging validation.
 * - Supports evidence attachment and clarification responses.
 * - Prevents self-approval: researchers have zero review or publication capabilities.
 */

import type { IAuditLogRepository } from '../../data-architecture/repositories/interfaces.ts';
import { getDefaultRepository } from '../../data-architecture/index.ts';
import type {
  ResearchSubmission,
  ResearchEvidenceItem,
  CreateResearchDraftDTO,
  UpdateResearchDraftDTO,
  AppendResearchEvidenceDTO,
} from '../domain/index.ts';
import type { IResearchRepository } from '../repositories/interfaces.ts';
import { syntheticResearchRepository } from '../repositories/synthetic-admin-repository.ts';
import { OperationalAuthService, operationalAuthService } from './operational-auth-service.ts';
import { StagingPayloadValidator, stagingPayloadValidator } from './staging-payload-validator.ts';
import { PublicationAdapterRegistry } from '../adapters/adapter-registry.ts';
import { FacilityPublicationAdapter } from '../adapters/facility-publication-adapter.ts';
import { HospitalProfilePublicationAdapter } from '../adapters/hospital-profile-publication-adapter.ts';
import { ServicePublicationAdapter } from '../adapters/service-publication-adapter.ts';
import { TariffPublicationAdapter } from '../adapters/tariff-publication-adapter.ts';

export class ResearchOperationsService {
  private authService: OperationalAuthService;
  private researchRepo: IResearchRepository;
  private validator: StagingPayloadValidator;
  private auditRepo: IAuditLogRepository;
  private adapterRegistry: PublicationAdapterRegistry;

  constructor(dependencies?: {
    authService?: OperationalAuthService;
    researchRepo?: IResearchRepository;
    validator?: StagingPayloadValidator;
    auditRepo?: IAuditLogRepository;
    adapterRegistry?: PublicationAdapterRegistry;
  }) {
    const dataRepo = getDefaultRepository();
    this.authService = dependencies?.authService ?? operationalAuthService;
    this.researchRepo = dependencies?.researchRepo ?? syntheticResearchRepository;
    this.validator = dependencies?.validator ?? stagingPayloadValidator;
    this.auditRepo = dependencies?.auditRepo ?? dataRepo;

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
   * Initializes a new research draft with explicit CREATE vs UPDATE semantics.
   */
  async createDraft(
    firstArg: string | CreateResearchDraftDTO,
    secondArg?: Omit<CreateResearchDraftDTO, 'researcherId'>
  ): Promise<ResearchSubmission> {
    let researcherId: string;
    let dto: CreateResearchDraftDTO;

    if (typeof firstArg === 'object') {
      researcherId = firstArg.researcherId;
      dto = firstArg;
    } else {
      researcherId = firstArg;
      dto = { ...secondArg!, researcherId };
    }

    await this.authService.assertOperationalRole(researcherId, 'RESEARCHER');

    const isUpdate = Boolean(dto.targetEntityId && dto.targetEntityId.trim() !== '');
    const mode = isUpdate ? 'UPDATE' : 'CREATE';

    // 1. Pre-flight schema validation
    const validation = this.validator.validatePayload({
      targetEntityType: dto.targetEntityType,
      mode,
      stagedData: dto.stagedData,
      schemaVersion: dto.schemaVersion,
    });
    if (!validation.isValid) {
      throw new Error(
        `Pre-flight Staging Validation Failed: ${validation.issues.map((i) => i.message).join('; ')}`
      );
    }

    let targetRevisionIdAtSubmission: string | null = null;
    let currentValueAtSubmission: Record<string, unknown> | null = null;

    // 2. Capture snapshot for UPDATE mode
    if (isUpdate && dto.targetEntityId) {
      const adapter = this.adapterRegistry.getAdapter(dto.targetEntityType);
      const resolution = await adapter.resolveCurrentTarget(dto.targetEntityId);

      if (!resolution.exists) {
        throw new Error(
          `Target Entity Error: Cannot create UPDATE draft for nonexistent target '${dto.targetEntityId}'.`
        );
      }

      targetRevisionIdAtSubmission = resolution.currentRevisionId;
      currentValueAtSubmission = resolution.currentData;
    }

    // 3. Persist Draft
    const submission = await this.researchRepo.createDraft({
      ...dto,
      researcherId,
      targetEntityId: isUpdate ? dto.targetEntityId : null,
      targetRevisionIdAtSubmission,
      currentValueAtSubmission,
      stagedData: this.validator.normalizePayload(dto.stagedData),
    });

    // 4. Audit Log
    await this.auditRepo.recordEntry({
      actorId: researcherId,
      actorRole: 'RESEARCHER',
      action: 'RESEARCH_RECORD_CREATED',
      entityType: dto.targetEntityType,
      entityId: submission.id,
      metadata: {
        mode,
        targetEntityId: submission.targetEntityId,
        schemaVersion: submission.schemaVersion,
        sourceCitation: submission.sourceCitation,
      },
    });

    return submission;
  }

  /**
   * Updates an existing draft or responds to clarification.
   */
  async updateDraft(
    researcherId: string,
    submissionId: string,
    dto: UpdateResearchDraftDTO
  ): Promise<ResearchSubmission> {
    await this.authService.assertOperationalRole(researcherId, 'RESEARCHER');

    const existing = await this.researchRepo.getById(submissionId);
    if (!existing) {
      throw new Error(`Research submission not found with ID '${submissionId}'.`);
    }

    if (existing.researcherId !== researcherId) {
      throw new Error('Forbidden: You can only edit research submissions you authored.');
    }

    if (dto.stagedData) {
      const mode = existing.targetEntityId ? 'UPDATE' : 'CREATE';
      const validation = this.validator.validatePayload({
        targetEntityType: existing.targetEntityType,
        mode,
        stagedData: dto.stagedData,
      });
      if (!validation.isValid) {
        throw new Error(
          `Staging Validation Failed: ${validation.issues.map((i) => i.message).join('; ')}`
        );
      }
    }

    return this.researchRepo.updateDraft(
      submissionId,
      {
        ...dto,
        stagedData: dto.stagedData ? this.validator.normalizePayload(dto.stagedData) : undefined,
      },
      researcherId
    );
  }

  /**
   * Appends supporting documentation evidence to a research submission.
   * Supports both (researcherId, submissionId, evidence) and ({ submissionId, evidenceText, sourceUrl, submittedBy }).
   */
  async appendEvidence(
    firstArg: string | { submissionId: string; evidenceText: string; sourceUrl?: string; submittedBy: string },
    secondArg?: string,
    thirdArg?: Omit<AppendResearchEvidenceDTO, 'submittedBy'>
  ): Promise<ResearchEvidenceItem> {
    let researcherId: string;
    let submissionId: string;
    let evidenceText: string;
    let sourceUrl: string | undefined;

    if (typeof firstArg === 'object') {
      submissionId = firstArg.submissionId;
      researcherId = firstArg.submittedBy;
      evidenceText = firstArg.evidenceText;
      sourceUrl = firstArg.sourceUrl;
    } else {
      researcherId = firstArg;
      submissionId = secondArg!;
      evidenceText = thirdArg!.evidenceText;
      sourceUrl = thirdArg!.sourceUrl;
    }

    await this.authService.assertOperationalRole(researcherId, 'RESEARCHER');

    const existing = await this.researchRepo.getById(submissionId);
    if (!existing) {
      throw new Error(`Research submission not found with ID '${submissionId}'.`);
    }

    if (existing.researcherId !== researcherId) {
      throw new Error('Forbidden: You can only append evidence to submissions you authored.');
    }

    const item = await this.researchRepo.appendEvidence(submissionId, {
      evidenceText,
      sourceUrl,
      submittedBy: researcherId,
    });

    if (existing.status === 'NEEDS_INFORMATION') {
      await this.researchRepo.updateStatus(submissionId, 'UNDER_REVIEW');
    }

    return item;
  }

  /**
   * Submits a draft for reviewer evaluation (transitions DRAFT -> SUBMITTED).
   */
  async submitForReview(researcherId: string, submissionId: string): Promise<ResearchSubmission> {
    await this.authService.assertOperationalRole(researcherId, 'RESEARCHER');

    const existing = await this.researchRepo.getById(submissionId);
    if (!existing) {
      throw new Error(`Research submission not found with ID '${submissionId}'.`);
    }

    if (existing.researcherId !== researcherId) {
      throw new Error('Forbidden: You can only submit research submissions you authored.');
    }

    if (existing.status !== 'DRAFT') {
      throw new Error(
        `Invalid Transition: Submission is currently '${existing.status}', not in 'DRAFT'.`
      );
    }

    const updated = await this.researchRepo.updateStatus(submissionId, 'SUBMITTED');

    await this.auditRepo.recordEntry({
      actorId: researcherId,
      actorRole: 'RESEARCHER',
      action: 'RESEARCH_RECORD_SUBMITTED',
      entityType: existing.targetEntityType,
      entityId: existing.id,
      metadata: {
        targetEntityId: existing.targetEntityId,
        sourceType: existing.sourceType,
      },
    });

    return updated;
  }

  /**
   * Alias for submitForReview supporting (submissionId, researcherId) and (researcherId, submissionId).
   */
  async submitDraft(arg1: string, arg2: string): Promise<ResearchSubmission> {
    let researcherId: string;
    let submissionId: string;

    if (arg1.startsWith('user-') || arg1.startsWith('res-')) {
      researcherId = arg1;
      submissionId = arg2;
    } else {
      submissionId = arg1;
      researcherId = arg2;
    }

    return this.submitForReview(researcherId, submissionId);
  }

  /**
   * Responds to a clarification request (transitions NEEDS_INFORMATION -> UNDER_REVIEW).
   */
  async respondToClarification(
    researcherId: string,
    submissionId: string,
    evidenceText: string,
    sourceUrl?: string
  ): Promise<ResearchSubmission> {
    await this.authService.assertOperationalRole(researcherId, 'RESEARCHER');

    const existing = await this.researchRepo.getById(submissionId);
    if (!existing) {
      throw new Error(`Research submission not found with ID '${submissionId}'.`);
    }

    if (existing.researcherId !== researcherId) {
      throw new Error('Forbidden: You can only respond to clarification for your own submissions.');
    }

    if (existing.status !== 'NEEDS_INFORMATION') {
      throw new Error(
        `Invalid Transition: Submission is currently '${existing.status}', not awaiting information.`
      );
    }

    await this.researchRepo.appendEvidence(submissionId, {
      evidenceText: evidenceText.trim(),
      sourceUrl: sourceUrl?.trim() || undefined,
      submittedBy: researcherId,
    });

    return this.researchRepo.updateStatus(
      submissionId,
      'UNDER_REVIEW',
      undefined,
      'Clarification documentation provided by researcher; returned to queue.'
    );
  }

  /**
   * Lists research submissions authored by a specific researcher.
   */
  async listResearcherSubmissions(researcherId: string): Promise<ResearchSubmission[]> {
    await this.authService.assertOperationalRole(researcherId, 'RESEARCHER');
    return this.researchRepo.listByResearcher(researcherId);
  }

  /**
   * Retrieves a single research submission by ID.
   */
  async getSubmissionById(researcherId: string, id: string): Promise<ResearchSubmission | null> {
    await this.authService.assertAnyOperationalRole(researcherId, ['RESEARCHER', 'REVIEWER', 'ADMIN']);
    return this.researchRepo.getById(id);
  }
}

export const researchOperationsService = new ResearchOperationsService();
