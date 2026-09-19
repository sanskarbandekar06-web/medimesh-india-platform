/**
 * MEDIMESH INDIA 2.0 — Admin & Research Domain Entities
 *
 * Phase 09: Admin + Research Operations
 *
 * Core domain entities:
 * 1. OperationalUserRole: Associates a User with ADMIN, REVIEWER, or RESEARCHER role.
 * 2. ResearchSubmission: Governs research data collection and staging with explicit CREATE vs UPDATE.
 * 3. ResearchEvidenceItem: Verifiable documentation attached to a research submission.
 */

import type { SourceType } from '../../data-architecture/domain/index.ts';
import type {
  OperationalRole,
  OperationalTargetEntityType,
  ResearchRecordStatus,
} from './enums.ts';

export interface OperationalUserRole {
  id: string;
  userId: string;
  role: OperationalRole;
  assignedById: string;
  assignedAt: string;
}

export interface ResearchEvidenceItem {
  id: string;
  researchSubmissionId: string;
  evidenceText: string;
  sourceUrl?: string;
  submittedBy: string;
  submittedAt: string;
}

export interface ResearchSubmission {
  id: string;
  researcherId: string;
  targetEntityType: OperationalTargetEntityType;

  // Explicit CREATE vs UPDATE semantics:
  // CREATE: targetEntityId = null, targetRevisionIdAtSubmission = null, currentValueAtSubmission = null
  // UPDATE: targetEntityId = valid target ID, targetRevisionIdAtSubmission = snapshot rev ID, currentValueAtSubmission = snapshot data
  targetEntityId: string | null;
  targetRevisionIdAtSubmission: string | null;
  currentValueAtSubmission: Record<string, unknown> | null;

  schemaVersion: string;
  stagedData: Record<string, unknown>;
  sourceCitation: string;
  sourceType: SourceType;
  sourceUrl?: string;

  status: ResearchRecordStatus;
  reviewerId?: string;
  reviewerNotes?: string;
  resultingRevisionId?: string;

  submittedAt?: string;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;

  evidenceItems?: ResearchEvidenceItem[];
}
