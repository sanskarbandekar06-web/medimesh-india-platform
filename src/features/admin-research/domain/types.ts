/**
 * MEDIMESH INDIA 2.0 — Admin & Research Domain Types & DTOs
 *
 * Phase 09: Admin + Research Operations
 *
 * Strongly typed DTOs and data transfer structures for:
 * - Research collection, editing, and submission (explicit CREATE vs UPDATE)
 * - Controlled publication options and result contracts
 * - Operational queue inspection and counting
 * - Staging validation results
 * - Foundational batch staging metadata
 */

import type {
  SourceType,
  VerificationState,
  DataOrigin,
} from '../../data-architecture/domain/index.ts';
import type {
  OperationalTargetEntityType,
  ValidationSeverity,
} from './enums.ts';

export interface CreateResearchDraftDTO {
  researcherId: string;
  targetEntityType: OperationalTargetEntityType;
  // CREATE mode: targetEntityId is null
  // UPDATE mode: targetEntityId, targetRevisionIdAtSubmission, and currentValueAtSubmission must be supplied
  targetEntityId?: string | null;
  targetRevisionIdAtSubmission?: string | null;
  currentValueAtSubmission?: Record<string, unknown> | null;
  schemaVersion?: string;
  stagedData: Record<string, unknown>;
  sourceCitation: string;
  sourceType: SourceType;
  sourceUrl?: string;
}

export interface UpdateResearchDraftDTO {
  stagedData?: Record<string, unknown>;
  sourceCitation?: string;
  sourceType?: SourceType;
  sourceUrl?: string;
}

export interface AppendResearchEvidenceDTO {
  evidenceText: string;
  sourceUrl?: string;
  submittedBy: string;
}

export interface StagingValidationIssue {
  field: string;
  message: string;
  severity: ValidationSeverity;
  ruleId: string;
  code?: string;
}

export interface StagingValidationResult {
  isValid: boolean;
  issues: StagingValidationIssue[];
}

export interface PublicationVerificationOptions {
  verificationState: VerificationState;
  sourceType: SourceType;
  sourceOrganization: string;
  sourceTitle: string;
  sourceUrl?: string;
  verificationNotes?: string;
  independentCorroboratingEvidenceId?: string;
}

export interface PublicationResult {
  success: boolean;
  entityId: string;
  revisionId: string;
  sourceId: string;
  verificationState: VerificationState;
  dataOrigin: DataOrigin;
}

export interface QueueCounts {
  representations: number;
  proposals: number;
  corrections: number;
  research: number;
  sources: number;
}

export interface BatchImportMetadata {
  id: string;
  batchName: string;
  targetEntityType: OperationalTargetEntityType;
  totalRows: number;
  validRows: number;
  errorRows: number;
  dataOrigin: DataOrigin;
  sourceCitation: string;
  uploadedBy: string;
  uploadedAt: string;
  status: 'STAGED' | 'VALIDATED' | 'UNDER_REVIEW' | 'PUBLISHED' | 'REJECTED';
}
