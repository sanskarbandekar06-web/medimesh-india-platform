/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * MEDIMESH INDIA 2.0 — PostgreSQL / Prisma Admin & Research Repositories
 *
 * Phase 09: Admin + Research Operations
 *
 * Implements persistent repository abstractions for:
 * 1. PrismaOperationalRoleRepository: IOperationalRoleRepository
 * 2. PrismaResearchRepository: IResearchRepository
 * 3. PrismaOperationalQueueRepository: IOperationalQueueRepository
 */

import type { AuditLogEntry } from '../../data-architecture/domain/index.ts';
import type {
  OperationalRole,
  OperationalTargetEntityType,
  ResearchRecordStatus,
  ResearchSubmission,
  ResearchEvidenceItem,
  CreateResearchDraftDTO,
  UpdateResearchDraftDTO,
  AppendResearchEvidenceDTO,
  QueueCounts,
} from '../domain';
import type {
  IOperationalRoleRepository,
  IResearchRepository,
  IOperationalQueueRepository,
} from './interfaces';

export interface PrismaAdminClientLike {
  operationalUserRole: any;
  researchSubmission: any;
  researchEvidenceItem: any;
  facilityRepresentative?: any;
  facilityProposedChange?: any;
  correctionSubmission?: any;
  sourceProvenance?: any;
  auditLog?: any;
}

// -----------------------------------------------------------------------------
// 1. Prisma Operational Role Repository
// -----------------------------------------------------------------------------

export class PrismaOperationalRoleRepository implements IOperationalRoleRepository {
  private prisma: PrismaAdminClientLike;

  constructor(prisma: PrismaAdminClientLike) {
    this.prisma = prisma;
  }

  async getUserRoles(userId: string): Promise<OperationalRole[]> {
    const records = await this.prisma.operationalUserRole.findMany({
      where: { userId },
      select: { role: true },
    });
    return records.map((r: any) => r.role as OperationalRole);
  }

  async hasRole(userId: string, role: OperationalRole): Promise<boolean> {
    const record = await this.prisma.operationalUserRole.findUnique({
      where: {
        userId_role: {
          userId,
          role,
        },
      },
    });
    return !!record;
  }

  async assignRole(userId: string, role: OperationalRole, assignedById: string): Promise<void> {
    await this.prisma.operationalUserRole.upsert({
      where: {
        userId_role: {
          userId,
          role,
        },
      },
      update: {},
      create: {
        userId,
        role,
        assignedById,
      },
    });
  }

  async revokeRole(userId: string, role: OperationalRole): Promise<void> {
    try {
      await this.prisma.operationalUserRole.delete({
        where: {
          userId_role: {
            userId,
            role,
          },
        },
      });
    } catch {
      // Ignore if record already does not exist
    }
  }

  async listUsersByRole(role: OperationalRole): Promise<string[]> {
    const records = await this.prisma.operationalUserRole.findMany({
      where: { role },
      select: { userId: true },
    });
    return records.map((r: any) => r.userId);
  }
}

// -----------------------------------------------------------------------------
// 2. Prisma Research Repository
// -----------------------------------------------------------------------------

export class PrismaResearchRepository implements IResearchRepository {
  private prisma: PrismaAdminClientLike;

  constructor(prisma: PrismaAdminClientLike) {
    this.prisma = prisma;
  }

  async createDraft(data: CreateResearchDraftDTO): Promise<ResearchSubmission> {
    const record = await this.prisma.researchSubmission.create({
      data: {
        researcherId: data.researcherId,
        targetEntityType: data.targetEntityType,
        targetEntityId: data.targetEntityId ?? null,
        targetRevisionIdAtSubmission: data.targetRevisionIdAtSubmission ?? null,
        currentValueAtSubmission: data.currentValueAtSubmission ?? null,
        schemaVersion: data.schemaVersion || '1.0',
        stagedData: data.stagedData,
        sourceCitation: data.sourceCitation.trim(),
        sourceType: data.sourceType,
        sourceUrl: data.sourceUrl?.trim() || null,
        status: 'DRAFT',
      },
      include: {
        evidenceItems: true,
      },
    });
    return this.mapSubmission(record);
  }

  async updateDraft(
    id: string,
    data: UpdateResearchDraftDTO,
    researcherId: string
  ): Promise<ResearchSubmission> {
    const existing = await this.prisma.researchSubmission.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new Error(`Research submission not found with ID '${id}'.`);
    }
    if (existing.researcherId !== researcherId) {
      throw new Error('Forbidden: You can only edit research submissions you authored.');
    }
    if (existing.status !== 'DRAFT' && existing.status !== 'NEEDS_INFORMATION') {
      throw new Error(`Invalid State: Submissions in status '${existing.status}' cannot be edited.`);
    }

    const record = await this.prisma.researchSubmission.update({
      where: { id },
      data: {
        stagedData: data.stagedData ? data.stagedData : existing.stagedData,
        sourceCitation: data.sourceCitation?.trim() || existing.sourceCitation,
        sourceType: data.sourceType || existing.sourceType,
        sourceUrl: data.sourceUrl !== undefined ? data.sourceUrl?.trim() || null : existing.sourceUrl,
      },
      include: {
        evidenceItems: true,
      },
    });

    return this.mapSubmission(record);
  }

  async getById(id: string): Promise<ResearchSubmission | null> {
    const record = await this.prisma.researchSubmission.findUnique({
      where: { id },
      include: {
        evidenceItems: {
          orderBy: { submittedAt: 'asc' },
        },
      },
    });
    return record ? this.mapSubmission(record) : null;
  }

  async listByResearcher(researcherId: string): Promise<ResearchSubmission[]> {
    const records = await this.prisma.researchSubmission.findMany({
      where: { researcherId },
      include: { evidenceItems: true },
      orderBy: { createdAt: 'desc' },
    });
    return records.map((r: any) => this.mapSubmission(r));
  }

  async listQueue(filter?: {
    status?: ResearchRecordStatus;
    targetEntityType?: OperationalTargetEntityType;
  }): Promise<ResearchSubmission[]> {
    const where: any = {};
    if (filter?.status) where.status = filter.status;
    if (filter?.targetEntityType) where.targetEntityType = filter.targetEntityType;

    const records = await this.prisma.researchSubmission.findMany({
      where,
      include: { evidenceItems: true },
      orderBy: { createdAt: 'desc' },
    });
    return records.map((r: any) => this.mapSubmission(r));
  }

  async appendEvidence(
    submissionId: string,
    evidence: AppendResearchEvidenceDTO
  ): Promise<ResearchEvidenceItem> {
    const record = await this.prisma.researchEvidenceItem.create({
      data: {
        researchSubmissionId: submissionId,
        evidenceText: evidence.evidenceText.trim(),
        sourceUrl: evidence.sourceUrl?.trim() || null,
        submittedBy: evidence.submittedBy,
      },
    });
    return {
      id: record.id,
      researchSubmissionId: record.researchSubmissionId,
      evidenceText: record.evidenceText,
      sourceUrl: record.sourceUrl ?? undefined,
      submittedBy: record.submittedBy,
      submittedAt: record.submittedAt instanceof Date ? record.submittedAt.toISOString() : String(record.submittedAt),
    };
  }

  async listEvidence(submissionId: string): Promise<ResearchEvidenceItem[]> {
    const records = await this.prisma.researchEvidenceItem.findMany({
      where: { researchSubmissionId: submissionId },
      orderBy: { submittedAt: 'asc' },
    });
    return records.map((record: any) => ({
      id: record.id,
      researchSubmissionId: record.researchSubmissionId,
      evidenceText: record.evidenceText,
      sourceUrl: record.sourceUrl ?? undefined,
      submittedBy: record.submittedBy,
      submittedAt: record.submittedAt instanceof Date ? record.submittedAt.toISOString() : String(record.submittedAt),
    }));
  }

  async updateStatus(
    id: string,
    status: ResearchRecordStatus,
    reviewerId?: string,
    notes?: string,
    resultingRevisionId?: string
  ): Promise<ResearchSubmission> {
    const data: any = { status };
    if (reviewerId !== undefined) data.reviewerId = reviewerId;
    if (notes !== undefined) data.reviewerNotes = notes;
    if (resultingRevisionId !== undefined) data.resultingRevisionId = resultingRevisionId;
    if (status === 'SUBMITTED') data.submittedAt = new Date();
    if (status === 'PUBLISHED' || status === 'REJECTED' || status === 'UNABLE_TO_VERIFY') {
      data.resolvedAt = new Date();
    }

    const record = await this.prisma.researchSubmission.update({
      where: { id },
      data,
      include: { evidenceItems: true },
    });

    return this.mapSubmission(record);
  }

  private mapSubmission(record: any): ResearchSubmission {
    return {
      id: record.id,
      researcherId: record.researcherId,
      targetEntityType: record.targetEntityType as OperationalTargetEntityType,
      targetEntityId: record.targetEntityId ?? null,
      targetRevisionIdAtSubmission: record.targetRevisionIdAtSubmission ?? null,
      currentValueAtSubmission: record.currentValueAtSubmission ?? null,
      schemaVersion: record.schemaVersion,
      stagedData: record.stagedData,
      sourceCitation: record.sourceCitation,
      sourceType: record.sourceType,
      sourceUrl: record.sourceUrl ?? undefined,
      status: record.status as ResearchRecordStatus,
      reviewerId: record.reviewerId ?? undefined,
      reviewerNotes: record.reviewerNotes ?? undefined,
      resultingRevisionId: record.resultingRevisionId ?? undefined,
      submittedAt: record.submittedAt instanceof Date ? record.submittedAt.toISOString() : record.submittedAt ?? undefined,
      resolvedAt: record.resolvedAt instanceof Date ? record.resolvedAt.toISOString() : record.resolvedAt ?? undefined,
      createdAt: record.createdAt instanceof Date ? record.createdAt.toISOString() : String(record.createdAt),
      updatedAt: record.updatedAt instanceof Date ? record.updatedAt.toISOString() : String(record.updatedAt),
      evidenceItems: record.evidenceItems?.map((e: any) => ({
        id: e.id,
        researchSubmissionId: e.researchSubmissionId,
        evidenceText: e.evidenceText,
        sourceUrl: e.sourceUrl ?? undefined,
        submittedBy: e.submittedBy,
        submittedAt: e.submittedAt instanceof Date ? e.submittedAt.toISOString() : String(e.submittedAt),
      })),
    };
  }
}

// -----------------------------------------------------------------------------
// 3. Prisma Operational Queue Repository
// -----------------------------------------------------------------------------

export class PrismaOperationalQueueRepository implements IOperationalQueueRepository {
  private prisma: PrismaAdminClientLike;

  constructor(prisma: PrismaAdminClientLike) {
    this.prisma = prisma;
  }

  async getQueueCounts(): Promise<QueueCounts> {
    const representations = this.prisma.facilityRepresentative
      ? await this.prisma.facilityRepresentative.count({
          where: { status: { in: ['REQUESTED', 'UNDER_REVIEW'] } },
        })
      : 0;

    const proposals = this.prisma.facilityProposedChange
      ? await this.prisma.facilityProposedChange.count({
          where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION'] } },
        })
      : 0;

    const corrections = this.prisma.correctionSubmission
      ? await this.prisma.correctionSubmission.count({
          where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION'] } },
        })
      : 0;

    const research = await this.prisma.researchSubmission.count({
      where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION', 'APPROVED'] } },
    });

    const sources = this.prisma.sourceProvenance
      ? await this.prisma.sourceProvenance.count({
          where: { verificationState: 'PENDING_VERIFICATION' },
        })
      : 0;

    return {
      representations,
      proposals,
      corrections,
      research,
      sources,
    };
  }

  async listRecentAuditLogs(limit = 20): Promise<AuditLogEntry[]> {
    if (!this.prisma.auditLog) return [];
    const records = await this.prisma.auditLog.findMany({
      take: limit,
      orderBy: { timestamp: 'desc' },
    });

    return records.map((r: any) => ({
      id: r.id,
      actorId: r.actorId,
      actorRole: r.actorRole,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      timestamp: r.timestamp instanceof Date ? r.timestamp.toISOString() : String(r.timestamp),
      previousStateRef: r.previousStateRef ?? undefined,
      newStateRef: r.newStateRef ?? undefined,
      metadata: r.metadata ?? undefined,
    }));
  }
}
