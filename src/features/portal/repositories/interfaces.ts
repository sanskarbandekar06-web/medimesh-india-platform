/**
 * MEDIMESH INDIA 2.0 — Hospital Portal Repository Interfaces
 *
 * Phase 08: Hospital Portal
 *
 * Strongly typed repository boundaries for:
 * 1. Facility representative lifecycle and authorization lookup.
 * 2. Facility change proposal storage, evidence attachment, and status tracking.
 *
 * REVIEWER BOUNDARY:
 * Methods updating reviewer states (e.g. updateStatus) are integration contracts
 * prepared for Phase 09 and test fixtures. They are strictly NOT exposed through
 * HospitalPortalService or portal UI.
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

export interface IFacilityRepresentativeRepository {
  requestAccess(data: CreateRepresentationRequestDTO): Promise<FacilityRepresentative>;
  getById(id: string): Promise<FacilityRepresentative | null>;
  findByUserAndFacility(userId: string, facilityId: string): Promise<FacilityRepresentative | null>;
  listByUser(userId: string): Promise<FacilityRepresentative[]>;
  listByFacility(facilityId: string): Promise<FacilityRepresentative[]>;
  updateStatus(
    id: string,
    status: RepresentationStatus,
    reviewerId?: string,
    rejectionReason?: string
  ): Promise<FacilityRepresentative>;
}

export interface IFacilityProposalRepository {
  createProposal(data: CreateProposedChangeDTO): Promise<FacilityProposedChange>;
  getById(id: string): Promise<FacilityProposedChange | null>;
  listByFacility(facilityId: string): Promise<FacilityProposedChange[]>;
  listByRepresentative(representativeId: string): Promise<FacilityProposedChange[]>;
  listByUser(userId: string): Promise<FacilityProposedChange[]>;
  appendEvidence(proposalId: string, evidence: AppendProposalEvidenceDTO): Promise<ProposedChangeEvidence>;
  updateStatus(
    proposalId: string,
    status: ProposedChangeStatus,
    reviewerId?: string,
    reviewerNotes?: string,
    resultingRevisionId?: string
  ): Promise<FacilityProposedChange>;
}
