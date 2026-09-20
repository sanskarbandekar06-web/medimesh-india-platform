/**
 * MEDIMESH INDIA 2.0 — Synthetic Portal Repository
 *
 * Phase 08: Hospital Portal
 *
 * In-memory repository implementation for local development, demo flows, and automated testing.
 * Provides:
 * 1. SyntheticFacilityRepresentativeRepository: IFacilityRepresentativeRepository
 * 2. SyntheticFacilityProposalRepository: IFacilityProposalRepository
 * 3. SyntheticPortalRepository: Composite facade
 * 4. Seeded synthetic demonstration records (clearly marked non-clinical synthetic demo).
 * 5. Referential isolation and reset capabilities for automated testing.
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

export class SyntheticPortalStore {
  public representatives: Map<string, FacilityRepresentative> = new Map();
  public proposals: Map<string, FacilityProposedChange> = new Map();
  public idCounter = 100;

  constructor() {
    this.seed();
  }

  seed(): void {
    // Seed Demo Representative on hosp-001
    const repId = 'rep-demo-001';
    const rep: FacilityRepresentative = {
      id: repId,
      facilityId: 'hosp-001',
      userId: 'user-demo-rep-001',
      role: 'REPRESENTATIVE',
      status: 'APPROVED',
      officialEmail: 'operations@hospital.synthetic-demo.org',
      officialDesignation: 'Medical Administration Officer',
      department: 'Clinical Operations',
      workPhone: '+91-80-55501901',
      authorizationDocumentUrl: 'synthetic://demo-docs/authorization-letter-001.pdf',
      requestedAt: '2026-09-17T09:00:00Z',
      reviewedAt: '2026-09-17T14:30:00Z',
      reviewedBy: 'reviewer-demo-001',
      createdAt: '2026-09-17T09:00:00Z',
      updatedAt: '2026-09-17T14:30:00Z',
    };
    this.representatives.set(repId, rep);

    // Seed 1 pending representation request for hosp-002 (Phase 09 requirement)
    const rep2Id = 'rep-demo-002';
    const rep2: FacilityRepresentative = {
      id: rep2Id,
      facilityId: 'hosp-002',
      userId: 'user-demo-rep-002',
      role: 'REPRESENTATIVE',
      status: 'REQUESTED',
      officialEmail: 'admin@kemhospital.synthetic-demo.org',
      officialDesignation: 'Assistant Medical Superintendent',
      department: 'Hospital Administration',
      workPhone: '+91-20-26065000',
      authorizationDocumentUrl: 'synthetic://demo-docs/kem-authorization-letter.pdf',
      requestedAt: '2026-09-18T09:00:00Z',
      createdAt: '2026-09-18T09:00:00Z',
      updatedAt: '2026-09-18T09:00:00Z',
    };
    this.representatives.set(rep2Id, rep2);

    // Seed 1 SUBMITTED proposal
    const prop1Id = 'prop-demo-001';
    this.proposals.set(prop1Id, {
      id: prop1Id,
      facilityId: 'hosp-001',
      representativeId: repId,
      userId: 'user-demo-rep-001',
      targetEntityType: 'FACILITY',
      targetEntityId: 'hosp-001',
      targetField: 'operatingHours',
      currentValueAtSubmission: 'Mon-Sun: 24 Hours Emergency; OPD: Mon-Sat 08:00 - 20:00',
      targetRevisionIdAtSubmission: 'rev-demo-001',
      proposedValue: 'Casualty 24x7; OPD: Mon-Sat 08:30 - 20:30; Sunday OPD Closed',
      changeReason: 'Updated administrative OPD schedule as per Q3 roster notification.',
      officialSourceCitation: 'Institutional Administrative Circular Q3-2026 (Synthetic Demo)',
      status: 'SUBMITTED',
      submittedAt: '2026-09-18T10:15:00Z',
      evidenceItems: [
        {
          id: 'ev-demo-001',
          proposedChangeId: prop1Id,
          evidenceText: 'Supporting institutional documentation: Q3 Revised Operational Schedule approved by administration.',
          sourceUrl: 'synthetic://demo-docs/opd-schedule-q3.pdf',
          submittedBy: 'user-demo-rep-001',
          submittedAt: '2026-09-18T10:15:00Z',
        },
      ],
    });

    // Seed 1 NEEDS_INFORMATION proposal
    const prop2Id = 'prop-demo-002';
    this.proposals.set(prop2Id, {
      id: prop2Id,
      facilityId: 'hosp-001',
      representativeId: repId,
      userId: 'user-demo-rep-001',
      targetEntityType: 'HOSPITAL_PROFILE',
      targetEntityId: 'prof-hosp-001',
      targetField: 'icuBedCapacity',
      currentValueAtSubmission: '32',
      targetRevisionIdAtSubmission: 'rev-demo-002',
      proposedValue: '40',
      changeReason: 'Commissioning of 8 additional critical care beds in Phase 2 ICU expansion ward.',
      officialSourceCitation: 'Hospital Administration Ward Commissioning Order No. 44/2026 (Synthetic Demo)',
      status: 'NEEDS_INFORMATION',
      submittedAt: '2026-09-18T11:00:00Z',
      reviewedBy: 'reviewer-demo-001',
      reviewerNotes: 'Please provide supporting institutional documentation or floor plan confirmation of operational ICU ventilator equipment for the 8 additional beds.',
      evidenceItems: [
        {
          id: 'ev-demo-002',
          proposedChangeId: prop2Id,
          evidenceText: 'Institutional commissioning memo reference cited in proposal.',
          sourceUrl: 'synthetic://demo-docs/ward-order-44.pdf',
          submittedBy: 'user-demo-rep-001',
          submittedAt: '2026-09-18T11:00:00Z',
        },
      ],
    });

    // Seed 1 Historical ACCEPTED proposal (demonstrates audit/history read-only display)
    const prop3Id = 'prop-demo-003';
    this.proposals.set(prop3Id, {
      id: prop3Id,
      facilityId: 'hosp-001',
      representativeId: repId,
      userId: 'user-demo-rep-001',
      targetEntityType: 'FACILITY',
      targetEntityId: 'hosp-001',
      targetField: 'contact.emergencyPhone',
      currentValueAtSubmission: '+91-80-55501900',
      targetRevisionIdAtSubmission: 'rev-demo-000',
      proposedValue: '+91-80-55501911',
      changeReason: 'Direct emergency casualty telephone line updated following telecom exchange upgrade.',
      officialSourceCitation: 'Telecom Facility Upgrade Memorandum (Synthetic Demo)',
      status: 'ACCEPTED',
      submittedAt: '2026-09-17T11:30:00Z',
      reviewedBy: 'reviewer-demo-001',
      reviewerNotes: 'Verified against institutional telephone switchboard documentation.',
      resultingRevisionId: 'rev-demo-003',
      resolvedAt: '2026-09-17T16:00:00Z',
      evidenceItems: [
        {
          id: 'ev-demo-003',
          proposedChangeId: prop3Id,
          evidenceText: 'Telephone service commissioning receipt and official switchboard schedule.',
          sourceUrl: 'synthetic://demo-docs/telecom-memo.pdf',
          submittedBy: 'user-demo-rep-001',
          submittedAt: '2026-09-17T11:30:00Z',
        },
      ],
    });
  }

  reset(): void {
    this.representatives.clear();
    this.proposals.clear();
    this.idCounter = 100;
    this.seed();
  }
}

export const defaultSyntheticPortalStore = new SyntheticPortalStore();

// ---------------------------------------------------------------------------
// 1. Synthetic Facility Representative Repository
// ---------------------------------------------------------------------------

export class SyntheticFacilityRepresentativeRepository
  implements IFacilityRepresentativeRepository
{
  private store: SyntheticPortalStore;

  constructor(store: SyntheticPortalStore = defaultSyntheticPortalStore) {
    this.store = store;
  }

  async requestAccess(data: CreateRepresentationRequestDTO): Promise<FacilityRepresentative> {
    const existing = await this.findByUserAndFacility(data.userId, data.facilityId);
    if (
      existing &&
      (existing.status === 'REQUESTED' ||
        existing.status === 'UNDER_REVIEW' ||
        existing.status === 'APPROVED')
    ) {
      throw new Error(
        `Duplicate Request Error: An active or pending representation request already exists for this facility.`
      );
    }

    const id = `rep-${++this.store.idCounter}`;
    const now = new Date().toISOString();
    const rep: FacilityRepresentative = {
      id,
      facilityId: data.facilityId,
      userId: data.userId,
      role: data.role ?? 'REPRESENTATIVE',
      status: 'REQUESTED',
      officialEmail: data.officialEmail.trim(),
      officialDesignation: data.officialDesignation.trim(),
      department: data.department?.trim(),
      workPhone: data.workPhone?.trim(),
      authorizationDocumentUrl: data.authorizationDocumentUrl?.trim(),
      requestedAt: now,
      createdAt: now,
      updatedAt: now,
    };

    this.store.representatives.set(id, rep);
    return { ...rep };
  }

  async getById(id: string): Promise<FacilityRepresentative | null> {
    const rep = this.store.representatives.get(id);
    return rep ? { ...rep } : null;
  }

  async findByUserAndFacility(
    userId: string,
    facilityId: string
  ): Promise<FacilityRepresentative | null> {
    for (const rep of this.store.representatives.values()) {
      if (rep.userId === userId && rep.facilityId === facilityId) {
        return { ...rep };
      }
    }
    return null;
  }

  async listByUser(userId: string): Promise<FacilityRepresentative[]> {
    const results: FacilityRepresentative[] = [];
    for (const rep of this.store.representatives.values()) {
      if (rep.userId === userId) {
        results.push({ ...rep });
      }
    }
    return results;
  }

  async listByFacility(facilityId: string): Promise<FacilityRepresentative[]> {
    const results: FacilityRepresentative[] = [];
    for (const rep of this.store.representatives.values()) {
      if (rep.facilityId === facilityId) {
        results.push({ ...rep });
      }
    }
    return results;
  }

  async updateStatus(
    id: string,
    status: RepresentationStatus,
    reviewerId?: string,
    rejectionReason?: string
  ): Promise<FacilityRepresentative> {
    const rep = this.store.representatives.get(id);
    if (!rep) {
      throw new Error(`Facility representative not found with ID '${id}'.`);
    }

    const updated: FacilityRepresentative = {
      ...rep,
      status,
      reviewedBy: reviewerId ?? rep.reviewedBy,
      reviewedAt: new Date().toISOString(),
      rejectionReason: rejectionReason ?? rep.rejectionReason,
      updatedAt: new Date().toISOString(),
    };

    this.store.representatives.set(id, updated);
    return { ...updated };
  }
}

// ---------------------------------------------------------------------------
// 2. Synthetic Facility Proposal Repository
// ---------------------------------------------------------------------------

export class SyntheticFacilityProposalRepository implements IFacilityProposalRepository {
  private store: SyntheticPortalStore;

  constructor(store: SyntheticPortalStore = defaultSyntheticPortalStore) {
    this.store = store;
  }

  async createProposal(data: CreateProposedChangeDTO): Promise<FacilityProposedChange> {
    const id = `prop-${++this.store.idCounter}`;
    const now = new Date().toISOString();

    const proposal: FacilityProposedChange = {
      id,
      facilityId: data.facilityId,
      representativeId: data.representativeId,
      userId: data.userId,
      targetEntityType: data.targetEntityType,
      targetEntityId: data.targetEntityId,
      targetField: data.targetField,
      currentValueAtSubmission: data.currentValueAtSubmission,
      targetRevisionIdAtSubmission: data.targetRevisionIdAtSubmission,
      proposedValue: data.proposedValue.trim(),
      changeReason: data.changeReason.trim(),
      officialSourceCitation: data.officialSourceCitation.trim(),
      status: 'SUBMITTED',
      submittedAt: now,
      evidenceItems: [],
    };

    this.store.proposals.set(id, proposal);
    return { ...proposal };
  }

  async getById(id: string): Promise<FacilityProposedChange | null> {
    const prop = this.store.proposals.get(id);
    return prop
      ? { ...prop, evidenceItems: prop.evidenceItems ? [...prop.evidenceItems] : [] }
      : null;
  }

  async listByFacility(facilityId: string): Promise<FacilityProposedChange[]> {
    const results: FacilityProposedChange[] = [];
    for (const prop of this.store.proposals.values()) {
      if (prop.facilityId === facilityId) {
        results.push({
          ...prop,
          evidenceItems: prop.evidenceItems ? [...prop.evidenceItems] : [],
        });
      }
    }
    return results.sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );
  }

  async listByRepresentative(representativeId: string): Promise<FacilityProposedChange[]> {
    const results: FacilityProposedChange[] = [];
    for (const prop of this.store.proposals.values()) {
      if (prop.representativeId === representativeId) {
        results.push({
          ...prop,
          evidenceItems: prop.evidenceItems ? [...prop.evidenceItems] : [],
        });
      }
    }
    return results.sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );
  }

  async listByUser(userId: string): Promise<FacilityProposedChange[]> {
    const results: FacilityProposedChange[] = [];
    for (const prop of this.store.proposals.values()) {
      if (prop.userId === userId) {
        results.push({
          ...prop,
          evidenceItems: prop.evidenceItems ? [...prop.evidenceItems] : [],
        });
      }
    }
    return results.sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );
  }

  async appendEvidence(
    proposalId: string,
    evidence: AppendProposalEvidenceDTO
  ): Promise<ProposedChangeEvidence> {
    const prop = this.store.proposals.get(proposalId);
    if (!prop) {
      throw new Error(`Proposed change not found with ID '${proposalId}'.`);
    }

    const id = `ev-${++this.store.idCounter}`;
    const evidenceItem: ProposedChangeEvidence = {
      id,
      proposedChangeId: proposalId,
      evidenceText: evidence.evidenceText.trim(),
      sourceUrl: evidence.sourceUrl?.trim() || undefined,
      submittedBy: evidence.submittedBy,
      submittedAt: new Date().toISOString(),
    };

    if (!prop.evidenceItems) {
      prop.evidenceItems = [];
    }
    prop.evidenceItems.push(evidenceItem);
    this.store.proposals.set(proposalId, { ...prop });

    return { ...evidenceItem };
  }

  async updateStatus(
    proposalId: string,
    status: ProposedChangeStatus,
    reviewerId?: string,
    reviewerNotes?: string,
    resultingRevisionId?: string
  ): Promise<FacilityProposedChange> {
    const prop = this.store.proposals.get(proposalId);
    if (!prop) {
      throw new Error(`Proposed change not found with ID '${proposalId}'.`);
    }

    const updated: FacilityProposedChange = {
      ...prop,
      status,
      reviewedBy: reviewerId ?? prop.reviewedBy,
      reviewerNotes: reviewerNotes ?? prop.reviewerNotes,
      resultingRevisionId: resultingRevisionId ?? prop.resultingRevisionId,
      resolvedAt:
        status === 'ACCEPTED' || status === 'REJECTED' || status === 'UNABLE_TO_VERIFY'
          ? new Date().toISOString()
          : prop.resolvedAt,
    };

    this.store.proposals.set(proposalId, updated);
    return {
      ...updated,
      evidenceItems: updated.evidenceItems ? [...updated.evidenceItems] : [],
    };
  }
}

// ---------------------------------------------------------------------------
// 3. Composite Facade & Singletons
// ---------------------------------------------------------------------------

export class SyntheticPortalRepository {
  public store: SyntheticPortalStore;
  public representatives: SyntheticFacilityRepresentativeRepository;
  public proposals: SyntheticFacilityProposalRepository;

  constructor(store: SyntheticPortalStore = defaultSyntheticPortalStore) {
    this.store = store;
    this.representatives = new SyntheticFacilityRepresentativeRepository(store);
    this.proposals = new SyntheticFacilityProposalRepository(store);
  }

  reset(): void {
    this.store.reset();
  }
}

export const syntheticPortalRepository = new SyntheticPortalRepository();
export const syntheticFacilityRepresentativeRepository =
  syntheticPortalRepository.representatives;
export const syntheticFacilityProposalRepository =
  syntheticPortalRepository.proposals;
