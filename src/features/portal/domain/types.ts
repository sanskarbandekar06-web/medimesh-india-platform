/**
 * MEDIMESH INDIA 2.0 — Hospital Portal Domain Types
 *
 * Phase 08: Hospital Portal
 *
 * Defines the core types and statuses for the institutional facility portal:
 * 1. Representation lifecycle (REQUESTED -> UNDER_REVIEW -> APPROVED / REJECTED / REVOKED).
 * 2. Representative roles (REPRESENTATIVE, ADMINISTRATOR).
 * 3. Proposed change workflow (SUBMITTED, UNDER_REVIEW, NEEDS_INFORMATION, ACCEPTED, REJECTED, UNABLE_TO_VERIFY).
 * 4. Whitelisted factual target entities and descriptive fields.
 * 5. Data transfer objects for portal application and repository boundaries.
 */

import {
  type CorrectionTargetEntityType,
  type WhitelistFieldDefinition,
  isAllowedCorrectionField,
  getAllowedFieldsForTarget,
  getFieldLabel,
  isProhibitedField,
  PROHIBITED_CORRECTION_FIELDS,
} from '../../corrections/domain/types.ts';

export type RepresentationStatus =
  | 'REQUESTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'REVOKED';

export type RepresentativeRole =
  | 'REPRESENTATIVE'
  | 'ADMINISTRATOR';

export type ProposedChangeStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'NEEDS_INFORMATION'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'UNABLE_TO_VERIFY';

export type ProposalTargetEntityType = CorrectionTargetEntityType;

export {
  isAllowedCorrectionField,
  getAllowedFieldsForTarget,
  getFieldLabel,
  isProhibitedField,
  PROHIBITED_CORRECTION_FIELDS,
};
export type { WhitelistFieldDefinition };

// -----------------------------------------------------------------------------
// Data Transfer Objects
// -----------------------------------------------------------------------------

export interface RepresentationRequestInput {
  facilityId: string;
  officialEmail: string;
  officialDesignation: string;
  department?: string;
  workPhone?: string;
  authorizationDocumentUrl?: string;
}

export interface CreateRepresentationRequestDTO extends RepresentationRequestInput {
  userId: string;
  role?: RepresentativeRole;
}

export interface ProposeChangeInput {
  facilityId: string;
  targetEntityType: ProposalTargetEntityType;
  targetEntityId: string;
  targetField: string;
  proposedValue: string;
  changeReason: string;
  officialSourceCitation: string;
  initialEvidenceText?: string;
  initialSourceUrl?: string;
}

export interface CreateProposedChangeDTO {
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
}

export interface ProvideClarificationInput {
  proposalId: string;
  evidenceText: string;
  sourceUrl?: string;
}

export interface AppendProposalEvidenceDTO {
  proposedChangeId: string;
  evidenceText: string;
  sourceUrl?: string;
  submittedBy: string;
}

export interface FacilityDashboardView {
  facility: {
    id: string;
    slug: string;
    name: string;
    category: string;
    ownershipType?: string;
    address: string;
    city: string;
    state: string;
    primaryPhone: string;
    emergencyPhone?: string;
    email?: string;
    websiteUrl?: string;
    operatingHours?: string;
    verificationState: string;
    workflowStatus: string;
  };
  hospitalProfile?: {
    id: string;
    hospitalType: string;
    bedCapacityTotal: number;
    icuBedCapacity: number;
    traumaCapability: boolean;
    emergencyIntakeOperational: boolean;
    isMedicalCollege: boolean;
    accreditationSummary?: string;
  } | null;
  representative: {
    id: string;
    role: RepresentativeRole;
    status: RepresentationStatus;
    officialDesignation: string;
    department?: string;
  };
  activeProposalsCount: number;
  needsInformationCount: number;
  recentProposals: Array<{
    id: string;
    targetEntityType: string;
    targetField: string;
    fieldLabel: string;
    proposedValue: string;
    status: ProposedChangeStatus;
    submittedAt: string;
  }>;
}
