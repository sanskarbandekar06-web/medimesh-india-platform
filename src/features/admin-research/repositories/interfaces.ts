/**
 * MEDIMESH INDIA 2.0 — Admin & Research Repository Interfaces
 *
 * Phase 09: Admin + Research Operations
 *
 * Strongly typed repository boundaries for:
 * 1. IOperationalRoleRepository: Role assignment, verification, and revocation.
 * 2. IResearchRepository: Research draft staging, evidence handling, and queue queries.
 * 3. IOperationalQueueRepository: Cross-queue counts and audit activity.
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

export interface IOperationalRoleRepository {
  getUserRoles(userId: string): Promise<OperationalRole[]>;
  hasRole(userId: string, role: OperationalRole): Promise<boolean>;
  assignRole(userId: string, role: OperationalRole, assignedById: string): Promise<void>;
  revokeRole(userId: string, role: OperationalRole): Promise<void>;
  listUsersByRole(role: OperationalRole): Promise<string[]>;
}

export interface IResearchRepository {
  createDraft(data: CreateResearchDraftDTO): Promise<ResearchSubmission>;
  updateDraft(id: string, data: UpdateResearchDraftDTO, researcherId: string): Promise<ResearchSubmission>;
  getById(id: string): Promise<ResearchSubmission | null>;
  listByResearcher(researcherId: string): Promise<ResearchSubmission[]>;
  listQueue(filter?: { status?: ResearchRecordStatus; targetEntityType?: OperationalTargetEntityType }): Promise<ResearchSubmission[]>;
  appendEvidence(submissionId: string, evidence: AppendResearchEvidenceDTO): Promise<ResearchEvidenceItem>;
  listEvidence(submissionId: string): Promise<ResearchEvidenceItem[]>;
  updateStatus(
    id: string,
    status: ResearchRecordStatus,
    reviewerId?: string,
    notes?: string,
    resultingRevisionId?: string
  ): Promise<ResearchSubmission>;
}

export interface IOperationalQueueRepository {
  getQueueCounts(): Promise<QueueCounts>;
  listRecentAuditLogs(limit?: number): Promise<AuditLogEntry[]>;
}
