/**
 * MEDIMESH INDIA 2.0 — Hospital Portal Service
 *
 * Phase 08: Hospital Portal
 *
 * INSTITUTIONAL SUBMISSION WORKSPACE SERVICE:
 * - Allows approved representatives to inspect current published facility data.
 * - Submits controlled, whitelisted factual change proposals with snapshot concurrency checks.
 * - Supports append-only clarification evidence when a reviewer requests more information.
 *
 * NON-NEGOTIABLE ARCHITECTURAL INVARIANT:
 * HOSPITAL PORTAL HAS ZERO DIRECT WRITE ACCESS TO PUBLISHED HEALTHCARE DATA.
 * This service writes proposals ONLY. It never mutates Facility, HospitalProfile,
 * Doctor, Service, Tariff, or any other published healthcare record.
 * Reviewer acceptance and publication belongs strictly to Phase 09.
 */

import type {
  FacilityProposedChange,
  ProposeChangeInput,
  ProvideClarificationInput,
  FacilityDashboardView,
} from '../domain/index.ts';
import {
  getFieldLabel,
  isProhibitedField,
} from '../domain/index.ts';
import type { IFacilityProposalRepository } from '../repositories/interfaces.ts';
import { syntheticFacilityProposalRepository } from '../repositories/synthetic-portal-repository.ts';
import {
  PortalAuthorizationService,
  portalAuthorizationService,
} from './portal-auth-service.ts';
import {
  getDefaultRepository,
  type SyntheticRepository,
  type IAuditLogRepository,
} from '../../data-architecture/index.ts';
import {
  CorrectionTargetResolver,
  type ICorrectionTargetResolver,
} from '../../corrections/services/correction-target-resolver.ts';
import {
  syntheticNotificationRepository,
  type INotificationRepository,
} from '../../user/repositories/synthetic-user-repository.ts';

export class HospitalPortalService {
  private portalAuth: PortalAuthorizationService;
  private proposalRepo: IFacilityProposalRepository;
  private dataRepo: SyntheticRepository;
  private targetResolver: ICorrectionTargetResolver;
  private auditRepo: IAuditLogRepository;
  private notifRepo: INotificationRepository;

  constructor(
    portalAuth: PortalAuthorizationService = portalAuthorizationService,
    proposalRepo: IFacilityProposalRepository = syntheticFacilityProposalRepository,
    dataRepo: SyntheticRepository = getDefaultRepository(),
    targetResolver?: ICorrectionTargetResolver,
    auditRepo: IAuditLogRepository = getDefaultRepository(),
    notifRepo: INotificationRepository = syntheticNotificationRepository
  ) {
    this.portalAuth = portalAuth;
    this.proposalRepo = proposalRepo;
    this.dataRepo = dataRepo;
    this.targetResolver = targetResolver ?? new CorrectionTargetResolver(dataRepo);
    this.auditRepo = auditRepo;
    this.notifRepo = notifRepo;
  }

  /**
   * Resolves a facility entity by ID or slug.
   */
  private async resolveFacility(facilityIdOrSlug: string) {
    let facility = await this.dataRepo.findById(facilityIdOrSlug);
    if (!facility) {
      facility = await this.dataRepo.findBySlug(facilityIdOrSlug);
    }
    return facility;
  }

  /**
   * Retrieves the facility workspace dashboard for an authorized representative.
   */
  async getFacilityDashboard(
    userId: string,
    facilityIdOrSlug: string
  ): Promise<FacilityDashboardView> {
    const facility = await this.resolveFacility(facilityIdOrSlug);
    if (!facility) {
      throw new Error(`Facility not found: '${facilityIdOrSlug}'.`);
    }

    // Strict institutional authorization check: user must be an approved representative
    const rep = await this.portalAuth.assertFacilityAccess(userId, facility.id);

    // Retrieve hospital profile if applicable
    const hospitalProfile = await this.dataRepo.getProfileByFacilityId(facility.id);

    // Retrieve all proposals for this facility
    const proposals = await this.proposalRepo.listByFacility(facility.id);

    const activeProposals = proposals.filter((p) =>
      ['SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION'].includes(p.status)
    );
    const needsInfoProposals = proposals.filter((p) => p.status === 'NEEDS_INFORMATION');

    return {
      facility: {
        id: facility.id,
        slug: facility.slug,
        name: facility.name,
        category: facility.category,
        ownershipType: facility.ownershipType,
        address: facility.location.address,
        city: facility.location.city,
        state: facility.location.state,
        primaryPhone: facility.contact.primaryPhone,
        emergencyPhone: facility.contact.emergencyPhone,
        email: facility.contact.email,
        websiteUrl: facility.contact.websiteUrl,
        operatingHours: facility.operatingHours,
        verificationState: facility.verificationState,
        workflowStatus: facility.workflowStatus,
      },
      hospitalProfile: hospitalProfile
        ? {
            id: hospitalProfile.id,
            hospitalType: hospitalProfile.hospitalType,
            bedCapacityTotal: hospitalProfile.bedCapacityTotal,
            icuBedCapacity: hospitalProfile.icuBedCapacity,
            traumaCapability: hospitalProfile.traumaCapability,
            emergencyIntakeOperational: hospitalProfile.emergencyIntakeOperational,
            isMedicalCollege: hospitalProfile.isMedicalCollege,
            accreditationSummary: hospitalProfile.accreditationSummary,
          }
        : null,
      representative: {
        id: rep.id,
        role: rep.role,
        status: rep.status,
        officialDesignation: rep.officialDesignation,
        department: rep.department,
      },
      activeProposalsCount: activeProposals.length,
      needsInformationCount: needsInfoProposals.length,
      recentProposals: proposals.slice(0, 10).map((p) => ({
        id: p.id,
        targetEntityType: p.targetEntityType,
        targetField: p.targetField,
        fieldLabel: getFieldLabel(p.targetEntityType, p.targetField),
        proposedValue: p.proposedValue,
        status: p.status,
        submittedAt: p.submittedAt,
      })),
    };
  }

  /**
   * Retrieves current published facility information and whitelisted fields.
   */
  async getPublishedFacilityContext(userId: string, facilityIdOrSlug: string) {
    const facility = await this.resolveFacility(facilityIdOrSlug);
    if (!facility) {
      throw new Error(`Facility not found: '${facilityIdOrSlug}'.`);
    }

    await this.portalAuth.assertFacilityAccess(userId, facility.id);
    const hospitalProfile = await this.dataRepo.getProfileByFacilityId(facility.id);

    return {
      facility,
      hospitalProfile,
    };
  }

  /**
   * Submits a controlled factual change proposal.
   * STRICTLY CREATES PROPOSAL ONLY — ZERO DIRECT MUTATION OF PUBLISHED HEALTHCARE DATA.
   */
  async proposeFieldChange(
    userId: string,
    input: ProposeChangeInput
  ): Promise<FacilityProposedChange> {
    const facility = await this.resolveFacility(input.facilityId);
    if (!facility) {
      throw new Error(`Facility not found: '${input.facilityId}'.`);
    }

    // 1. Assert representative authorization
    const rep = await this.portalAuth.assertFacilityAccess(userId, facility.id);

    // 2. Validate inputs
    if (!input.proposedValue || input.proposedValue.trim() === '') {
      throw new Error('Validation Error: Proposed value cannot be empty.');
    }
    if (!input.changeReason || input.changeReason.trim().length < 10) {
      throw new Error('Validation Error: Reason for change must contain at least 10 characters.');
    }
    if (!input.officialSourceCitation || input.officialSourceCitation.trim().length < 5) {
      throw new Error('Validation Error: Source citation must contain at least 5 characters.');
    }

    // 3. Target resolution & field safety whitelist check
    if (isProhibitedField(input.targetField)) {
      throw new Error(
        `Prohibited Field Error: Field '${input.targetField}' is sensitive or calculated and cannot be proposed.`
      );
    }

    const resolution = await this.targetResolver.resolveTarget(
      input.targetEntityType,
      input.targetEntityId,
      input.targetField
    );

    if (!resolution.exists) {
      throw new Error(
        `Target Entity Error: Target ${input.targetEntityType} with ID '${input.targetEntityId}' does not exist.`
      );
    }

    if (!resolution.fieldEligible) {
      throw new Error(
        `Field Whitelist Error: Field '${input.targetField}' is not whitelisted for institutional proposals on ${input.targetEntityType}.`
      );
    }

    // 4. Concurrency snapshot capture: record currentValue and revision ID at time of proposal
    const currentValueAtSubmission = resolution.currentValue ?? undefined;
    const targetRevisionIdAtSubmission = resolution.currentRevisionId ?? undefined;

    // 5. Create proposal in SUBMITTED state (zero direct write to published records)
    const proposal = await this.proposalRepo.createProposal({
      facilityId: facility.id,
      representativeId: rep.id,
      userId,
      targetEntityType: input.targetEntityType,
      targetEntityId: input.targetEntityId,
      targetField: input.targetField,
      currentValueAtSubmission,
      targetRevisionIdAtSubmission,
      proposedValue: input.proposedValue.trim(),
      changeReason: input.changeReason.trim(),
      officialSourceCitation: input.officialSourceCitation.trim(),
    });

    // 6. Optional initial evidence item attachment
    if (input.initialEvidenceText || input.initialSourceUrl) {
      await this.proposalRepo.appendEvidence(proposal.id, {
        proposedChangeId: proposal.id,
        evidenceText:
          input.initialEvidenceText?.trim() ||
          `Supporting documentation reference: ${input.initialSourceUrl?.trim()}`,
        sourceUrl: input.initialSourceUrl?.trim(),
        submittedBy: userId,
      });
    }

    // 7. Audit log creation
    await this.auditRepo.recordEntry({
      actorId: userId,
      actorRole: 'FACILITY_REPRESENTATIVE',
      action: 'FACILITY_PROPOSAL_SUBMITTED',
      entityType: 'FACILITY_PROPOSED_CHANGE',
      entityId: proposal.id,
      metadata: {
        facilityId: facility.id,
        targetEntityType: input.targetEntityType,
        targetField: input.targetField,
      },
    });

    // 8. Platform notification
    if (this.notifRepo.createNotification) {
      await this.notifRepo.createNotification({
        userId,
        type: 'SYSTEM',
        title: 'Facility Change Proposal Submitted',
        message: `Your proposal to update ${input.targetField} for ${facility.name} has been submitted for MEDIMESH documentation review.`,
        relatedEntityType: 'FACILITY',
        relatedEntityId: facility.id,
      });
    }

    return proposal;
  }

  /**
   * Appends clarification evidence to a proposal that is in NEEDS_INFORMATION status.
   * Evidence is append-only. Transitions proposal back to UNDER_REVIEW.
   */
  async provideClarification(
    userId: string,
    input: ProvideClarificationInput
  ): Promise<FacilityProposedChange> {
    if (!input.evidenceText || input.evidenceText.trim().length < 10) {
      throw new Error('Validation Error: Clarification evidence text must contain at least 10 characters.');
    }

    const proposal = await this.proposalRepo.getById(input.proposalId);
    if (!proposal) {
      throw new Error(`Proposal not found: '${input.proposalId}'.`);
    }

    // Assert access for the proposal's facility
    await this.portalAuth.assertFacilityAccess(userId, proposal.facilityId);

    // Only proposals in NEEDS_INFORMATION can receive representative clarification
    if (proposal.status !== 'NEEDS_INFORMATION') {
      throw new Error(
        `Invalid Status: Clarification evidence can only be appended when a proposal is in NEEDS_INFORMATION status. Current status: ${proposal.status}.`
      );
    }

    // Append evidence item (append-only)
    await this.proposalRepo.appendEvidence(proposal.id, {
      proposedChangeId: proposal.id,
      evidenceText: input.evidenceText.trim(),
      sourceUrl: input.sourceUrl?.trim(),
      submittedBy: userId,
    });

    // Transition status to UNDER_REVIEW per controlled clarification protocol
    const updated = await this.proposalRepo.updateStatus(
      proposal.id,
      'UNDER_REVIEW',
      undefined,
      'Clarification documentation provided by representative.'
    );

    // Audit log
    await this.auditRepo.recordEntry({
      actorId: userId,
      actorRole: 'FACILITY_REPRESENTATIVE',
      action: 'FACILITY_PROPOSAL_EVIDENCE_APPENDED',
      entityType: 'FACILITY_PROPOSED_CHANGE',
      entityId: proposal.id,
      metadata: {
        facilityId: proposal.facilityId,
        sourceUrl: input.sourceUrl,
      },
    });

    // Platform notification
    if (this.notifRepo.createNotification) {
      await this.notifRepo.createNotification({
        userId,
        type: 'SYSTEM',
        title: 'Clarification Submitted',
        message: `Clarification documentation for proposal #${proposal.id} has been submitted and returned to review.`,
        relatedEntityType: 'FACILITY',
        relatedEntityId: proposal.facilityId,
      });
    }

    return updated;
  }

  /**
   * Lists all proposals for a facility.
   */
  async listFacilityProposals(
    userId: string,
    facilityIdOrSlug: string
  ): Promise<FacilityProposedChange[]> {
    const facility = await this.resolveFacility(facilityIdOrSlug);
    if (!facility) {
      throw new Error(`Facility not found: '${facilityIdOrSlug}'.`);
    }

    await this.portalAuth.assertFacilityAccess(userId, facility.id);
    return this.proposalRepo.listByFacility(facility.id);
  }

  /**
   * Gets details of a specific proposal.
   */
  async getProposalDetails(userId: string, proposalId: string): Promise<FacilityProposedChange> {
    const proposal = await this.proposalRepo.getById(proposalId);
    if (!proposal) {
      throw new Error(`Proposal not found: '${proposalId}'.`);
    }

    // Enforce authorization: user must be an approved representative for this facility
    await this.portalAuth.assertFacilityAccess(userId, proposal.facilityId);

    return proposal;
  }
}

export const hospitalPortalService = new HospitalPortalService();
