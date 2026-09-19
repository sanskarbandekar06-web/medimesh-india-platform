/**
 * MEDIMESH INDIA 2.0 — Hospital Portal Domain Entities
 *
 * Phase 08: Hospital Portal
 *
 * Defines the core domain entities:
 * 1. FacilityRepresentative: Authorized institutional association between User and Facility.
 * 2. FacilityProposedChange: Structured operational update proposal submitted by representative.
 * 3. ProposedChangeEvidence: Append-only evidence provided by representative.
 *
 * DATA PRIVACY INVARIANT:
 * Representative contact details (officialEmail, officialDesignation, department,
 * workPhone, authorizationDocumentUrl) are strictly private institutional account data.
 * They are NEVER exposed on public directory pages or public API responses.
 */

import type {
  RepresentationStatus,
  RepresentativeRole,
  ProposedChangeStatus,
  ProposalTargetEntityType,
} from './types.ts';

export interface FacilityRepresentative {
  id: string;
  facilityId: string;
  userId: string;
  role: RepresentativeRole;
  status: RepresentationStatus;
  officialEmail: string;              // Private institutional attribute
  officialDesignation: string;        // Private institutional attribute
  department?: string;                // Private institutional attribute
  workPhone?: string;                 // Private institutional attribute
  authorizationDocumentUrl?: string; // Private document reference
  rejectionReason?: string;           // Private to representative and reviewers
  requestedAt: string;                // ISO 8601
  reviewedAt?: string;                // ISO 8601
  reviewedBy?: string;                // Reviewer ID from Phase 09
  createdAt: string;
  updatedAt: string;
}

export interface ProposedChangeEvidence {
  id: string;
  proposedChangeId: string;
  evidenceText: string;
  sourceUrl?: string;
  submittedBy: string;
  submittedAt: string;
}

export interface FacilityProposedChange {
  id: string;
  facilityId: string;
  representativeId: string;
  userId: string;
  targetEntityType: ProposalTargetEntityType;
  targetEntityId: string;
  targetField: string;
  currentValueAtSubmission?: string;
  targetRevisionIdAtSubmission?: string;
  proposedValue: string;
  changeReason: string;
  officialSourceCitation: string;
  status: ProposedChangeStatus;
  submittedAt: string;
  reviewedBy?: string;
  reviewerNotes?: string;
  resultingRevisionId?: string;
  resolvedAt?: string;
  evidenceItems?: ProposedChangeEvidence[];
}
