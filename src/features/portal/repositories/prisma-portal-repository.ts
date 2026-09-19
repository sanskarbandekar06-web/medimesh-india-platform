/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * MEDIMESH INDIA 2.0 — PostgreSQL / Prisma Portal Repositories
 *
 * Phase 08: Hospital Portal
 *
 * Implements persistent repository abstractions for:
 * 1. PrismaFacilityRepresentativeRepository: IFacilityRepresentativeRepository
 * 2. PrismaFacilityProposalRepository: IFacilityProposalRepository
 * 3. PrismaPortalCompositeRepository: Bundled facade
 *
 * MULTI-TENANT PRIVACY & BOUNDARY INVARIANTS:
 * - Representative private fields (email, phone, designation, documents) are strictly isolated.
 * - ZERO write paths to published facility tables.
 * - Strictly typed data mapping decoupled from ORM implementation details.
 */

import type {
  FacilityRepresentative,
  FacilityProposedChange,
  ProposedChangeEvidence,
  RepresentationStatus,
  ProposedChangeStatus,
  CreateRepresentationRequestDTO,
  CreateProposedChangeDTO,
  AppendProposalEvidenceDTO,
} from '../domain/index.ts';
import type {
  IFacilityRepresentativeRepository,
  IFacilityProposalRepository,
} from './interfaces.ts';

export interface PrismaPortalClientLike {
  facilityRepresentative: any;
  facilityProposedChange: any;
  facilityProposedChangeEvidence: any;
}

// ---------------------------------------------------------------------------
// 1. Prisma Facility Representative Repository
// ---------------------------------------------------------------------------

export class PrismaFacilityRepresentativeRepository implements IFacilityRepresentativeRepository {
  private prisma: PrismaPortalClientLike;

  constructor(prisma: PrismaPortalClientLike) {
    this.prisma = prisma;
  }

  async requestAccess(data: CreateRepresentationRequestDTO): Promise<FacilityRepresentative> {
    const existing = await this.findByUserAndFacility(data.userId, data.facilityId);
    if (existing && (existing.status === 'REQUESTED' || existing.status === 'UNDER_REVIEW' || existing.status === 'APPROVED')) {
      throw new Error(`Duplicate Request Error: An active or pending representation request already exists for this facility.`);
    }

    const record = await this.prisma.facilityRepresentative.create({
      data: {
        facilityId: data.facilityId,
        userId: data.userId,
        role: data.role ?? 'REPRESENTATIVE',
        status: 'REQUESTED',
        officialEmail: data.officialEmail.trim(),
        officialDesignation: data.officialDesignation.trim(),
        department: data.department?.trim() || null,
        workPhone: data.workPhone?.trim() || null,
        authorizationDocumentUrl: data.authorizationDocumentUrl?.trim() || null,
      },
    });

    return this.mapRepresentative(record);
  }

  async getById(id: string): Promise<FacilityRepresentative | null> {
    const record = await this.prisma.facilityRepresentative.findUnique({
      where: { id },
    });
    return record ? this.mapRepresentative(record) : null;
  }

  async findByUserAndFacility(userId: string, facilityId: string): Promise<FacilityRepresentative | null> {
    const record = await this.prisma.facilityRepresentative.findUnique({
      where: {
        facilityId_userId: {
          facilityId,
          userId,
        },
      },
    });
    return record ? this.mapRepresentative(record) : null;
  }

  async listByUser(userId: string): Promise<FacilityRepresentative[]> {
    const records = await this.prisma.facilityRepresentative.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return records.map((r: any) => this.mapRepresentative(r));
  }

  async listByFacility(facilityId: string): Promise<FacilityRepresentative[]> {
    const records = await this.prisma.facilityRepresentative.findMany({
      where: { facilityId },
      orderBy: { createdAt: 'desc' },
    });
    return records.map((r: any) => this.mapRepresentative(r));
  }

  async updateStatus(
    id: string,
    status: RepresentationStatus,
    reviewerId?: string,
    rejectionReason?: string
  ): Promise<FacilityRepresentative> {
    const record = await this.prisma.facilityRepresentative.update({
      where: { id },
      data: {
        status,
        reviewedBy: reviewerId ?? null,
        reviewedAt: new Date(),
        rejectionReason: rejectionReason ?? null,
      },
    });
    return this.mapRepresentative(record);
  }

  private mapRepresentative(row: any): FacilityRepresentative {
    return {
      id: row.id,
      facilityId: row.facilityId,
      userId: row.userId,
      role: row.role,
      status: row.status,
      officialEmail: row.officialEmail,
      officialDesignation: row.officialDesignation,
      department: row.department ?? undefined,
      workPhone: row.workPhone ?? undefined,
      authorizationDocumentUrl: row.authorizationDocumentUrl ?? undefined,
      rejectionReason: row.rejectionReason ?? undefined,
      requestedAt: row.requestedAt instanceof Date ? row.requestedAt.toISOString() : String(row.requestedAt),
      reviewedAt: row.reviewedAt ? (row.reviewedAt instanceof Date ? row.reviewedAt.toISOString() : String(row.reviewedAt)) : undefined,
      reviewedBy: row.reviewedBy ?? undefined,
      createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
      updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt),
    };
  }
}

// ---------------------------------------------------------------------------
// 2. Prisma Facility Proposal Repository
// ---------------------------------------------------------------------------

export class PrismaFacilityProposalRepository implements IFacilityProposalRepository {
  private prisma: PrismaPortalClientLike;

  constructor(prisma: PrismaPortalClientLike) {
    this.prisma = prisma;
  }

  async createProposal(data: CreateProposedChangeDTO): Promise<FacilityProposedChange> {
    const record = await this.prisma.facilityProposedChange.create({
      data: {
        facilityId: data.facilityId,
        representativeId: data.representativeId,
        userId: data.userId,
        targetEntityType: data.targetEntityType,
        targetEntityId: data.targetEntityId,
        targetField: data.targetField,
        currentValueAtSubmission: data.currentValueAtSubmission ?? null,
        targetRevisionIdAtSubmission: data.targetRevisionIdAtSubmission ?? null,
        proposedValue: data.proposedValue.trim(),
        changeReason: data.changeReason.trim(),
        officialSourceCitation: data.officialSourceCitation.trim(),
        status: 'SUBMITTED',
      },
      include: {
        evidenceItems: true,
      },
    });

    return this.mapProposal(record);
  }

  async getById(id: string): Promise<FacilityProposedChange | null> {
    const record = await this.prisma.facilityProposedChange.findUnique({
      where: { id },
      include: {
        evidenceItems: {
          orderBy: { submittedAt: 'asc' },
        },
      },
    });
    return record ? this.mapProposal(record) : null;
  }

  async listByFacility(facilityId: string): Promise<FacilityProposedChange[]> {
    const records = await this.prisma.facilityProposedChange.findMany({
      where: { facilityId },
      include: {
        evidenceItems: {
          orderBy: { submittedAt: 'asc' },
        },
      },
      orderBy: { submittedAt: 'desc' },
    });
    return records.map((r: any) => this.mapProposal(r));
  }

  async listByRepresentative(representativeId: string): Promise<FacilityProposedChange[]> {
    const records = await this.prisma.facilityProposedChange.findMany({
      where: { representativeId },
      include: {
        evidenceItems: {
          orderBy: { submittedAt: 'asc' },
        },
      },
      orderBy: { submittedAt: 'desc' },
    });
    return records.map((r: any) => this.mapProposal(r));
  }

  async listByUser(userId: string): Promise<FacilityProposedChange[]> {
    const records = await this.prisma.facilityProposedChange.findMany({
      where: { userId },
      include: {
        evidenceItems: {
          orderBy: { submittedAt: 'asc' },
        },
      },
      orderBy: { submittedAt: 'desc' },
    });
    return records.map((r: any) => this.mapProposal(r));
  }

  async appendEvidence(
    proposalId: string,
    evidence: AppendProposalEvidenceDTO
  ): Promise<ProposedChangeEvidence> {
    const record = await this.prisma.facilityProposedChangeEvidence.create({
      data: {
        proposedChangeId: proposalId,
        evidenceText: evidence.evidenceText.trim(),
        sourceUrl: evidence.sourceUrl?.trim() || null,
        submittedBy: evidence.submittedBy,
      },
    });

    return this.mapEvidence(record);
  }

  async updateStatus(
    proposalId: string,
    status: ProposedChangeStatus,
    reviewerId?: string,
    reviewerNotes?: string,
    resultingRevisionId?: string
  ): Promise<FacilityProposedChange> {
    const isResolved = status === 'ACCEPTED' || status === 'REJECTED' || status === 'UNABLE_TO_VERIFY';
    const record = await this.prisma.facilityProposedChange.update({
      where: { id: proposalId },
      data: {
        status,
        reviewedBy: reviewerId ?? undefined,
        reviewerNotes: reviewerNotes ?? undefined,
        resultingRevisionId: resultingRevisionId ?? undefined,
        resolvedAt: isResolved ? new Date() : undefined,
      },
      include: {
        evidenceItems: {
          orderBy: { submittedAt: 'asc' },
        },
      },
    });

    return this.mapProposal(record);
  }

  private mapProposal(row: any): FacilityProposedChange {
    return {
      id: row.id,
      facilityId: row.facilityId,
      representativeId: row.representativeId,
      userId: row.userId,
      targetEntityType: row.targetEntityType,
      targetEntityId: row.targetEntityId,
      targetField: row.targetField,
      currentValueAtSubmission: row.currentValueAtSubmission ?? undefined,
      targetRevisionIdAtSubmission: row.targetRevisionIdAtSubmission ?? undefined,
      proposedValue: row.proposedValue,
      changeReason: row.changeReason,
      officialSourceCitation: row.officialSourceCitation,
      status: row.status,
      submittedAt: row.submittedAt instanceof Date ? row.submittedAt.toISOString() : String(row.submittedAt),
      reviewedBy: row.reviewedBy ?? undefined,
      reviewerNotes: row.reviewerNotes ?? undefined,
      resultingRevisionId: row.resultingRevisionId ?? undefined,
      resolvedAt: row.resolvedAt ? (row.resolvedAt instanceof Date ? row.resolvedAt.toISOString() : String(row.resolvedAt)) : undefined,
      evidenceItems: row.evidenceItems ? row.evidenceItems.map((e: any) => this.mapEvidence(e)) : [],
    };
  }

  private mapEvidence(row: any): ProposedChangeEvidence {
    return {
      id: row.id,
      proposedChangeId: row.proposedChangeId,
      evidenceText: row.evidenceText,
      sourceUrl: row.sourceUrl ?? undefined,
      submittedBy: row.submittedBy,
      submittedAt: row.submittedAt instanceof Date ? row.submittedAt.toISOString() : String(row.submittedAt),
    };
  }
}

// ---------------------------------------------------------------------------
// 3. Composite Prisma Repository
// ---------------------------------------------------------------------------

export class PrismaPortalCompositeRepository {
  public readonly representatives: PrismaFacilityRepresentativeRepository;
  public readonly proposals: PrismaFacilityProposalRepository;

  constructor(prisma: PrismaPortalClientLike) {
    this.representatives = new PrismaFacilityRepresentativeRepository(prisma);
    this.proposals = new PrismaFacilityProposalRepository(prisma);
  }
}
