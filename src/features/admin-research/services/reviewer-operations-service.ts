/**
 * MEDIMESH INDIA 2.0 — Reviewer Operations Service
 *
 * Phase 09: Admin + Research Operations
 *
 * Unified operational workspace service for reviewers and administrators:
 * - Aggregates and counts 5 operational queues (Representations, Proposals, Corrections, Research, Sources).
 * - Governs representation evaluation based on concrete evidence.
 * - Governs clarification requests (NEEDS_INFORMATION), rejections, and unable-to-verify resolutions.
 * - Enforces the explicit APPROVE vs PUBLISH boundary: APPROVE marks an item ready for publication;
 *   publication delegates to ControlledPublicationService.
 */

import type {
  IAuditLogRepository,
  ISourceRepository,
  ICorrectionRepository,
} from '../../data-architecture/repositories/interfaces.ts';
import { getDefaultRepository } from '../../data-architecture/index.ts';
import type { INotificationRepository } from '../../user/repositories/interfaces.ts';
import { syntheticNotificationRepository } from '../../user/repositories/synthetic-user-repository.ts';
import type {
  FacilityRepresentative,
  FacilityProposedChange,
} from '../../portal/domain/index.ts';
import type {
  CorrectionSubmission,
} from '../../data-architecture/domain/index.ts';
import type {
  QueueCounts,
  ResearchSubmission,
  PublicationVerificationOptions,
  PublicationResult,
  OperationalTargetEntityType,
} from '../domain/index.ts';
import type {
  IResearchRepository,
  IOperationalQueueRepository,
} from '../repositories/interfaces.ts';
import {
  syntheticResearchRepository,
  syntheticOperationalQueueRepository,
} from '../repositories/synthetic-admin-repository.ts';
import type {
  IFacilityRepresentativeRepository,
  IFacilityProposalRepository,
} from '../../portal/repositories/interfaces.ts';
import {
  syntheticFacilityRepresentativeRepository,
  syntheticFacilityProposalRepository,
} from '../../portal/repositories/synthetic-portal-repository.ts';
import { OperationalAuthService, operationalAuthService } from './operational-auth-service.ts';
import {
  ControlledPublicationService,
  controlledPublicationService,
} from './controlled-publication-service.ts';

export class ReviewerOperationsService {
  private authService: OperationalAuthService;
  private queueRepo: IOperationalQueueRepository;
  private researchRepo: IResearchRepository;
  private repRepo: IFacilityRepresentativeRepository;
  private proposalRepo: IFacilityProposalRepository;
  private correctionRepo: ICorrectionRepository;
  private sourceRepo: ISourceRepository;
  private auditRepo: IAuditLogRepository;
  private notifRepo: INotificationRepository;
  private pubService: ControlledPublicationService;

  constructor(dependencies?: {
    authService?: OperationalAuthService;
    queueRepo?: IOperationalQueueRepository;
    researchRepo?: IResearchRepository;
    repRepo?: IFacilityRepresentativeRepository;
    proposalRepo?: IFacilityProposalRepository;
    correctionRepo?: ICorrectionRepository;
    sourceRepo?: ISourceRepository;
    auditRepo?: IAuditLogRepository;
    notifRepo?: INotificationRepository;
    pubService?: ControlledPublicationService;
  }) {
    const dataRepo = getDefaultRepository();
    this.authService = dependencies?.authService ?? operationalAuthService;
    this.queueRepo = dependencies?.queueRepo ?? syntheticOperationalQueueRepository;
    this.researchRepo = dependencies?.researchRepo ?? syntheticResearchRepository;
    this.repRepo = dependencies?.repRepo ?? syntheticFacilityRepresentativeRepository;
    this.proposalRepo = dependencies?.proposalRepo ?? syntheticFacilityProposalRepository;
    this.correctionRepo = dependencies?.correctionRepo ?? dataRepo;
    this.sourceRepo = dependencies?.sourceRepo ?? dataRepo;
    this.auditRepo = dependencies?.auditRepo ?? dataRepo;
    this.notifRepo = dependencies?.notifRepo ?? syntheticNotificationRepository;
    this.pubService = dependencies?.pubService ?? controlledPublicationService;
  }

  /**
   * Retrieves aggregated queue counts across all operational queues.
   */
  async getQueueCounts(reviewerId: string): Promise<QueueCounts> {
    await this.authService.assertAnyOperationalRole(reviewerId, ['REVIEWER', 'ADMIN']);
    return this.queueRepo.getQueueCounts();
  }

  // ---------------------------------------------------------------------------
  // 1. Hospital Representation Review
  // ---------------------------------------------------------------------------

  async listRepresentationQueue(reviewerId: string): Promise<FacilityRepresentative[]> {
    await this.authService.assertAnyOperationalRole(reviewerId, ['REVIEWER', 'ADMIN']);
    const list = await this.repRepo.listByFacility('hosp-001');
    const list2 = await this.repRepo.listByFacility('hosp-002');
    const combined = [...list, ...list2];
    const seen = new Set<string>();
    const unique: FacilityRepresentative[] = [];
    for (const r of combined) {
      if (!seen.has(r.id)) {
        seen.add(r.id);
        unique.push(r);
      }
    }
    return unique.filter((r) => r.status === 'REQUESTED' || r.status === 'UNDER_REVIEW');
  }

  async reviewRepresentation(
    reviewerId: string,
    representationId: string,
    decision: 'APPROVE' | 'REJECT',
    rejectionReason?: string
  ): Promise<FacilityRepresentative> {
    await this.authService.assertAnyOperationalRole(reviewerId, ['REVIEWER', 'ADMIN']);

    const rep = await this.repRepo.getById(representationId);
    if (!rep) {
      throw new Error(`Facility representative request not found with ID '${representationId}'.`);
    }

    if (decision === 'REJECT') {
      if (!rejectionReason || rejectionReason.trim().length < 10) {
        throw new Error('Validation Error: Rejection requires a detailed reason containing at least 10 characters.');
      }

      const updated = await this.repRepo.updateStatus(
        representationId,
        'REJECTED',
        reviewerId,
        rejectionReason.trim()
      );

      await this.auditRepo.recordEntry({
        actorId: reviewerId,
        actorRole: 'REVIEWER',
        action: 'FACILITY_REP_REJECTED',
        entityType: 'FACILITY',
        entityId: rep.facilityId,
        metadata: {
          representativeId: rep.id,
          applicantUserId: rep.userId,
          rejectionReason: rejectionReason.trim(),
        },
      });

      if (this.notifRepo.createNotification) {
        await this.notifRepo.createNotification({
          userId: rep.userId,
          type: 'SYSTEM',
          title: 'Facility Representation Request Not Approved',
          message: `Your institutional representation request for facility ${rep.facilityId} could not be approved at this time: ${rejectionReason.trim()}`,
          relatedEntityType: 'FACILITY',
          relatedEntityId: rep.facilityId,
        });
      }

      return updated;
    } else {
      // APPROVE
      const updated = await this.repRepo.updateStatus(
        representationId,
        'APPROVED',
        reviewerId
      );

      await this.auditRepo.recordEntry({
        actorId: reviewerId,
        actorRole: 'REVIEWER',
        action: 'FACILITY_REP_APPROVED',
        entityType: 'FACILITY',
        entityId: rep.facilityId,
        metadata: {
          representativeId: rep.id,
          applicantUserId: rep.userId,
          officialDesignation: rep.officialDesignation,
        },
      });

      if (this.notifRepo.createNotification) {
        await this.notifRepo.createNotification({
          userId: rep.userId,
          type: 'SYSTEM',
          title: 'Facility Representation Approved',
          message: `Your institutional representation request for facility ${rep.facilityId} has been approved. You now have access to the Hospital Portal.`,
          relatedEntityType: 'FACILITY',
          relatedEntityId: rep.facilityId,
        });
      }

      return updated;
    }
  }

  async reviewFacilityRepresentative(
    reviewerId: string,
    representationId: string,
    decision: 'APPROVE' | 'REJECT',
    rejectionReason?: string
  ): Promise<FacilityRepresentative> {
    return this.reviewRepresentation(reviewerId, representationId, decision, rejectionReason);
  }

  // ---------------------------------------------------------------------------
  // 2. Queue Listings
  // ---------------------------------------------------------------------------

  async listProposalQueue(reviewerId: string): Promise<FacilityProposedChange[]> {
    await this.authService.assertAnyOperationalRole(reviewerId, ['REVIEWER', 'ADMIN']);
    const list = await this.proposalRepo.listByFacility('hosp-001');
    return list.filter((p) => p.status === 'SUBMITTED' || p.status === 'UNDER_REVIEW' || p.status === 'NEEDS_INFORMATION');
  }

  async listCorrectionQueue(reviewerId: string): Promise<CorrectionSubmission[]> {
    await this.authService.assertAnyOperationalRole(reviewerId, ['REVIEWER', 'ADMIN']);
    return this.correctionRepo.listPendingCorrections();
  }

  async listResearchQueue(
    reviewerId: string,
    filter?: { targetEntityType?: OperationalTargetEntityType }
  ): Promise<ResearchSubmission[]> {
    await this.authService.assertAnyOperationalRole(reviewerId, ['REVIEWER', 'ADMIN']);
    return this.researchRepo.listQueue(filter);
  }

  // ---------------------------------------------------------------------------
  // 3. Review Decisions: Clarification, Rejection, Unable-to-verify
  // ---------------------------------------------------------------------------

  async requestClarification(
    reviewerId: string,
    ingestionType: 'RESEARCH' | 'PROPOSAL' | 'CORRECTION',
    id: string,
    notes: string
  ): Promise<void> {
    await this.authService.assertAnyOperationalRole(reviewerId, ['REVIEWER', 'ADMIN']);

    if (!notes || notes.trim().length < 10) {
      throw new Error('Validation Error: Clarification requests require detailed notes (min 10 characters).');
    }

    if (ingestionType === 'RESEARCH') {
      const sub = await this.researchRepo.getById(id);
      if (!sub) throw new Error(`Research submission ${id} not found.`);
      this.authService.assertSelfReviewPrevention(sub.researcherId, reviewerId);
      await this.researchRepo.updateStatus(id, 'NEEDS_INFORMATION', reviewerId, notes.trim());
      await this.auditRepo.recordEntry({
        actorId: reviewerId,
        actorRole: 'REVIEWER',
        action: 'RESEARCH_INFO_REQUESTED',
        entityType: sub.targetEntityType,
        entityId: sub.id,
        metadata: { notes: notes.trim() },
      });
    } else if (ingestionType === 'PROPOSAL') {
      const prop = await this.proposalRepo.getById(id);
      if (!prop) throw new Error(`Proposal ${id} not found.`);
      this.authService.assertSelfReviewPrevention(prop.userId, reviewerId);
      await this.proposalRepo.updateStatus(id, 'NEEDS_INFORMATION', reviewerId, notes.trim());
      await this.auditRepo.recordEntry({
        actorId: reviewerId,
        actorRole: 'REVIEWER',
        action: 'PROPOSAL_INFO_REQUESTED',
        entityType: prop.targetEntityType,
        entityId: prop.targetEntityId,
        metadata: { proposalId: prop.id, notes: notes.trim() },
      });
    } else {
      const corr = await this.correctionRepo.getById(id);
      if (!corr) throw new Error(`Correction ${id} not found.`);
      this.authService.assertSelfReviewPrevention(corr.userId, reviewerId);
      await this.correctionRepo.reviewCorrection(id, reviewerId, 'NEEDS_INFORMATION', notes.trim());
      await this.auditRepo.recordEntry({
        actorId: reviewerId,
        actorRole: 'REVIEWER',
        action: 'CORRECTION_INFO_REQUESTED',
        entityType: corr.targetEntityType,
        entityId: corr.targetEntityId,
        metadata: { correctionId: corr.id, notes: notes.trim() },
      });
    }
  }

  async rejectItem(
    reviewerId: string,
    ingestionType: 'RESEARCH' | 'PROPOSAL' | 'CORRECTION',
    id: string,
    notes: string
  ): Promise<void> {
    await this.authService.assertAnyOperationalRole(reviewerId, ['REVIEWER', 'ADMIN']);

    if (!notes || notes.trim().length < 5) {
      throw new Error('Validation Error: Rejection requires a reason containing at least 5 characters.');
    }

    if (ingestionType === 'RESEARCH') {
      const sub = await this.researchRepo.getById(id);
      if (!sub) throw new Error(`Research submission ${id} not found.`);
      this.authService.assertSelfReviewPrevention(sub.researcherId, reviewerId);
      await this.researchRepo.updateStatus(id, 'REJECTED', reviewerId, notes.trim());
      await this.auditRepo.recordEntry({
        actorId: reviewerId,
        actorRole: 'REVIEWER',
        action: 'RESEARCH_RECORD_REJECTED',
        entityType: sub.targetEntityType,
        entityId: sub.id,
        metadata: { notes: notes.trim() },
      });
    } else if (ingestionType === 'PROPOSAL') {
      const prop = await this.proposalRepo.getById(id);
      if (!prop) throw new Error(`Proposal ${id} not found.`);
      this.authService.assertSelfReviewPrevention(prop.userId, reviewerId);
      await this.proposalRepo.updateStatus(id, 'REJECTED', reviewerId, notes.trim());
      await this.auditRepo.recordEntry({
        actorId: reviewerId,
        actorRole: 'REVIEWER',
        action: 'PROPOSAL_REJECTED',
        entityType: prop.targetEntityType,
        entityId: prop.targetEntityId,
        metadata: { proposalId: prop.id, notes: notes.trim() },
      });
    } else {
      const corr = await this.correctionRepo.getById(id);
      if (!corr) throw new Error(`Correction ${id} not found.`);
      this.authService.assertSelfReviewPrevention(corr.userId, reviewerId);
      await this.correctionRepo.reviewCorrection(id, reviewerId, 'REJECTED', notes.trim());
      await this.auditRepo.recordEntry({
        actorId: reviewerId,
        actorRole: 'REVIEWER',
        action: 'CORRECTION_REJECTED',
        entityType: corr.targetEntityType,
        entityId: corr.targetEntityId,
        metadata: { correctionId: corr.id, notes: notes.trim() },
      });
    }
  }

  async markUnableToVerify(
    reviewerId: string,
    ingestionType: 'RESEARCH' | 'PROPOSAL' | 'CORRECTION',
    id: string,
    notes: string
  ): Promise<void> {
    await this.authService.assertAnyOperationalRole(reviewerId, ['REVIEWER', 'ADMIN']);

    if (ingestionType === 'RESEARCH') {
      const sub = await this.researchRepo.getById(id);
      if (!sub) throw new Error(`Research submission ${id} not found.`);
      this.authService.assertSelfReviewPrevention(sub.researcherId, reviewerId);
      await this.researchRepo.updateStatus(id, 'UNABLE_TO_VERIFY', reviewerId, notes.trim());
    } else if (ingestionType === 'PROPOSAL') {
      const prop = await this.proposalRepo.getById(id);
      if (!prop) throw new Error(`Proposal ${id} not found.`);
      this.authService.assertSelfReviewPrevention(prop.userId, reviewerId);
      await this.proposalRepo.updateStatus(id, 'UNABLE_TO_VERIFY', reviewerId, notes.trim());
    } else {
      const corr = await this.correctionRepo.getById(id);
      if (!corr) throw new Error(`Correction ${id} not found.`);
      this.authService.assertSelfReviewPrevention(corr.userId, reviewerId);
      await this.correctionRepo.reviewCorrection(id, reviewerId, 'UNABLE_TO_VERIFY', notes.trim());
    }
  }

  // ---------------------------------------------------------------------------
  // 4. APPROVED-Only Boundary: approveItem vs publishApprovedItem
  // ---------------------------------------------------------------------------

  /**
   * Transitions an ingestion item to APPROVED state.
   * INVARIANT: Setting status to APPROVED does NOT modify published records.
   */
  async approveItem(
    reviewerId: string,
    ingestionType: 'RESEARCH' | 'PROPOSAL' | 'CORRECTION',
    id: string,
    notes?: string
  ): Promise<void> {
    await this.authService.assertAnyOperationalRole(reviewerId, ['REVIEWER', 'ADMIN']);

    if (ingestionType === 'RESEARCH') {
      const sub = await this.researchRepo.getById(id);
      if (!sub) throw new Error(`Research submission ${id} not found.`);
      this.authService.assertSelfReviewPrevention(sub.researcherId, reviewerId);
      await this.researchRepo.updateStatus(id, 'APPROVED', reviewerId, notes);
      await this.auditRepo.recordEntry({
        actorId: reviewerId,
        actorRole: 'REVIEWER',
        action: 'RESEARCH_RECORD_APPROVED',
        entityType: sub.targetEntityType,
        entityId: sub.id,
        metadata: { notes },
      });
    } else if (ingestionType === 'PROPOSAL') {
      const prop = await this.proposalRepo.getById(id);
      if (!prop) throw new Error(`Proposal ${id} not found.`);
      this.authService.assertSelfReviewPrevention(prop.userId, reviewerId);
      await this.proposalRepo.updateStatus(id, 'APPROVED' as unknown as FacilityProposedChange['status'], reviewerId, notes);
      await this.auditRepo.recordEntry({
        actorId: reviewerId,
        actorRole: 'REVIEWER',
        action: 'PROPOSAL_APPROVED',
        entityType: prop.targetEntityType,
        entityId: prop.targetEntityId,
        metadata: { proposalId: prop.id, notes },
      });
    } else {
      const corr = await this.correctionRepo.getById(id);
      if (!corr) throw new Error(`Correction ${id} not found.`);
      this.authService.assertSelfReviewPrevention(corr.userId, reviewerId);
      await this.correctionRepo.reviewCorrection(id, reviewerId, 'APPROVED' as unknown as CorrectionSubmission['status'], notes || 'Approved');
      await this.auditRepo.recordEntry({
        actorId: reviewerId,
        actorRole: 'REVIEWER',
        action: 'CORRECTION_APPROVED',
        entityType: corr.targetEntityType,
        entityId: corr.targetEntityId,
        metadata: { correctionId: corr.id, notes },
      });
    }
  }

  /**
   * Executes explicit controlled publication on an approved item.
   * Delegates to ControlledPublicationService.
   */
  async publishApprovedItem(
    reviewerId: string,
    ingestionType: 'RESEARCH' | 'PROPOSAL' | 'CORRECTION',
    id: string,
    verificationOptions: PublicationVerificationOptions
  ): Promise<PublicationResult> {
    return this.pubService.executePublication({
      ingestionType,
      ingestionItemId: id,
      reviewerId,
      verificationOptions,
    });
  }
}

export const reviewerOperationsService = new ReviewerOperationsService();
