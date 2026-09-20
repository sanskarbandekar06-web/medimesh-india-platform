/**
 * MEDIMESH INDIA 2.0 — Portal Authorization Service
 *
 * Phase 08: Hospital Portal
 *
 * Enforces institutional access boundaries:
 * 1. An authenticated user has NO facility privileges unless an approved representation exists.
 * 2. Never trusts browser-supplied slugs/IDs: resolves authenticated user -> representation -> facility.
 * 3. Handles institutional representation requests (REQUESTED status only).
 * 4. Zero exposure of reviewer operations (reviewing, approving, rejecting, revoking).
 */

import type {
  FacilityRepresentative,
  CreateRepresentationRequestDTO,
} from '../domain/index.ts';
import type { IFacilityRepresentativeRepository } from '../repositories/interfaces.ts';
import { syntheticFacilityRepresentativeRepository } from '../repositories/synthetic-portal-repository.ts';
import {
  getDefaultRepository,
  type IAuditLogRepository,
} from '../../data-architecture/index.ts';
import {
  syntheticNotificationRepository,
  type INotificationRepository,
} from '../../user/repositories/synthetic-user-repository.ts';

export class PortalAuthorizationService {
  private repRepo: IFacilityRepresentativeRepository;
  private auditRepo: IAuditLogRepository;
  private notifRepo: INotificationRepository;

  constructor(
    repRepo: IFacilityRepresentativeRepository = syntheticFacilityRepresentativeRepository,
    auditRepo: IAuditLogRepository = getDefaultRepository(),
    notifRepo: INotificationRepository = syntheticNotificationRepository
  ) {
    this.repRepo = repRepo;
    this.auditRepo = auditRepo;
    this.notifRepo = notifRepo;
  }

  /**
   * Asserts that the authenticated user holds an APPROVED representation for the given facility.
   * Throws an error if unauthorized.
   */
  async assertFacilityAccess(userId: string, facilityId: string): Promise<FacilityRepresentative> {
    if (!userId || userId.trim() === '') {
      throw new Error('Authentication Required: Please sign in to access the Hospital Portal.');
    }
    if (!facilityId || facilityId.trim() === '') {
      throw new Error('Validation Error: Facility ID is required.');
    }

    const rep = await this.repRepo.findByUserAndFacility(userId, facilityId);
    if (!rep || rep.status !== 'APPROVED') {
      throw new Error(
        `Access Denied: You do not have approved institutional representation for facility '${facilityId}'. Current status: ${rep?.status ?? 'NONE'}.`
      );
    }

    return rep;
  }

  /**
   * Lists all facility representations for a user (any status).
   */
  async listRepresentedFacilities(userId: string): Promise<FacilityRepresentative[]> {
    if (!userId || userId.trim() === '') {
      return [];
    }
    return this.repRepo.listByUser(userId);
  }

  /**
   * Lists only approved facility representations for a user.
   */
  async getApprovedRepresentedFacilities(userId: string): Promise<FacilityRepresentative[]> {
    const list = await this.listRepresentedFacilities(userId);
    return list.filter((r) => r.status === 'APPROVED');
  }

  /**
   * Submits a representation request for a healthcare facility.
   * Strictly creates REQUESTED state. Does not allow direct approval.
   */
  async requestRepresentation(
    data: CreateRepresentationRequestDTO
  ): Promise<FacilityRepresentative> {
    if (!data.userId || data.userId.trim() === '') {
      throw new Error('Authentication Required: Please sign in to submit a representation request.');
    }
    if (!data.facilityId || data.facilityId.trim() === '') {
      throw new Error('Validation Error: Facility selection is required.');
    }
    if (!data.officialEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.officialEmail.trim())) {
      throw new Error('Validation Error: A valid official institutional email address is required.');
    }
    if (!data.officialDesignation || data.officialDesignation.trim().length < 2) {
      throw new Error('Validation Error: Official designation must be at least 2 characters.');
    }
    if (!data.department || data.department.trim().length < 2) {
      throw new Error('Validation Error: Department must be at least 2 characters.');
    }
    if (!data.workPhone || data.workPhone.trim().length < 8) {
      throw new Error('Validation Error: Work telephone number must be at least 8 digits.');
    }

    const createdRep = await this.repRepo.requestAccess({
      ...data,
      officialEmail: data.officialEmail.trim(),
      officialDesignation: data.officialDesignation.trim(),
      department: data.department.trim(),
      workPhone: data.workPhone.trim(),
    });

    // Record audit event
    await this.auditRepo.recordEntry({
      actorId: data.userId,
      actorRole: 'FACILITY_REPRESENTATIVE_APPLICANT',
      action: 'FACILITY_REPRESENTATION_REQUESTED',
      entityType: 'FACILITY',
      entityId: data.facilityId,
      metadata: {
        representativeId: createdRep.id,
        officialDesignation: createdRep.officialDesignation,
        department: createdRep.department,
      },
    });

    // Send platform notification
    if (this.notifRepo.createNotification) {
      await this.notifRepo.createNotification({
        userId: data.userId,
        type: 'SYSTEM',
        title: 'Facility Representation Request Submitted',
        message: `Your representation request for facility ${data.facilityId} has been received and will be reviewed by MEDIMESH administrators.`,
        relatedEntityType: 'FACILITY',
        relatedEntityId: data.facilityId,
      });
    }

    return createdRep;
  }

  /**
   * Retrieves representation status for a user.
   */
  async getRepresentationStatus(
    userId: string,
    facilityId?: string
  ): Promise<FacilityRepresentative[]> {
    if (!userId || userId.trim() === '') {
      return [];
    }
    if (facilityId) {
      const rep = await this.repRepo.findByUserAndFacility(userId, facilityId);
      return rep ? [rep] : [];
    }
    return this.repRepo.listByUser(userId);
  }

  /**
   * Retrieves representative profile by ID (for authorized access verification).
   */
  async getRepresentativeById(id: string): Promise<FacilityRepresentative | null> {
    return this.repRepo.getById(id);
  }
}

export const portalAuthorizationService = new PortalAuthorizationService();
