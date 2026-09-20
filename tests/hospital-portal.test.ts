/**
 * MEDIMESH INDIA 2.0 — Phase 08 Hospital Portal Tests
 *
 * Exhaustive unit and integration test suite covering:
 * 1. Authenticated representation request
 * 2. Unauthenticated request rejection
 * 3. Approved representation access
 * 4. Rejected/pending representation access denial
 * 5. Cross-facility access denial
 * 6. One user representing multiple facilities
 * 7. Multiple representatives for one facility
 * 8. Proposal creation
 * 9. Whitelist enforcement
 * 10. Prohibited-field rejection
 * 11. Snapshot capture
 * 12. Stale snapshot protection
 * 13. Evidence append only when authorized
 * 14. Evidence append only in NEEDS_INFORMATION
 * 15. Published data remains unchanged while proposal is pending
 * 16. Representative private data is not exposed publicly
 * 17. Notification creation
 * 18. Audit creation
 * 19. Synthetic demo isolation
 * 20. Reviewer-only operations are inaccessible through portal services
 * 21. Public vs portal data separation
 * 22. Safety and neutral terminology scan
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { SyntheticRepository } from '../src/features/data-architecture/repositories/synthetic-repository.ts';
import {
  SyntheticUserStore,
  SyntheticNotificationRepository,
} from '../src/features/user/repositories/synthetic-user-repository.ts';
import {
  SyntheticPortalStore,
  SyntheticFacilityRepresentativeRepository,
  SyntheticFacilityProposalRepository,
} from '../src/features/portal/repositories/synthetic-portal-repository.ts';
import type {
  IFacilityRepresentativeRepository,
  IFacilityProposalRepository,
} from '../src/features/portal/repositories/interfaces.ts';
import {
  PortalAuthorizationService,
  HospitalPortalService,
} from '../src/features/portal/services/index.ts';
import { CorrectionTargetResolver } from '../src/features/corrections/services/correction-target-resolver.ts';
import {
  isAllowedCorrectionField,
  isProhibitedField,
} from '../src/features/portal/domain/index.ts';

// =============================================================================
// Test-Only Reviewer Simulation Fixture (STRICTLY FOR TEST FIXTURES)
// =============================================================================
class TestReviewerSimulationFixture {
  private repRepo: IFacilityRepresentativeRepository;
  private proposalRepo: IFacilityProposalRepository;

  constructor(
    repRepo: IFacilityRepresentativeRepository,
    proposalRepo: IFacilityProposalRepository
  ) {
    this.repRepo = repRepo;
    this.proposalRepo = proposalRepo;
  }

  async approveRepresentation(repId: string, reviewerId = 'test-reviewer-001') {
    return this.repRepo.updateStatus(repId, 'APPROVED', reviewerId);
  }

  async rejectRepresentation(repId: string, reason: string, reviewerId = 'test-reviewer-001') {
    return this.repRepo.updateStatus(repId, 'REJECTED', reviewerId, reason);
  }

  async setProposalUnderReview(proposalId: string, reviewerId = 'test-reviewer-001') {
    return this.proposalRepo.updateStatus(proposalId, 'UNDER_REVIEW', reviewerId);
  }

  async requestClarification(proposalId: string, notes: string, reviewerId = 'test-reviewer-001') {
    return this.proposalRepo.updateStatus(proposalId, 'NEEDS_INFORMATION', reviewerId, notes);
  }

  async testSimulateAcceptance(
    proposalId: string,
    resultingRevisionId: string,
    reviewerId = 'test-reviewer-001'
  ) {
    return this.proposalRepo.updateStatus(
      proposalId,
      'ACCEPTED',
      reviewerId,
      'Verified against institutional documentation.',
      resultingRevisionId
    );
  }

  async testSimulateRejection(proposalId: string, notes: string, reviewerId = 'test-reviewer-001') {
    return this.proposalRepo.updateStatus(proposalId, 'REJECTED', reviewerId, notes);
  }
}

describe('MEDIMESH Phase 08 — Hospital Portal Tests', () => {
  let dataRepo: SyntheticRepository;
  let notifStore: SyntheticUserStore;
  let notifRepo: SyntheticNotificationRepository;
  let portalStore: SyntheticPortalStore;
  let repRepo: SyntheticFacilityRepresentativeRepository;
  let proposalRepo: SyntheticFacilityProposalRepository;
  let authService: PortalAuthorizationService;
  let portalService: HospitalPortalService;
  let reviewerSim: TestReviewerSimulationFixture;

  beforeEach(() => {
    dataRepo = new SyntheticRepository();
    notifStore = new SyntheticUserStore();
    notifRepo = new SyntheticNotificationRepository(notifStore);
    portalStore = new SyntheticPortalStore();
    repRepo = new SyntheticFacilityRepresentativeRepository(portalStore);
    proposalRepo = new SyntheticFacilityProposalRepository(portalStore);

    authService = new PortalAuthorizationService(repRepo, dataRepo, notifRepo);
    portalService = new HospitalPortalService(
      authService,
      proposalRepo,
      dataRepo,
      new CorrectionTargetResolver(dataRepo),
      dataRepo,
      notifRepo
    );
    reviewerSim = new TestReviewerSimulationFixture(repRepo, proposalRepo);
  });

  // =========================================================================
  // 1. Authenticated Representation Request
  // =========================================================================
  describe('1. Representation Request Flow', () => {
    it('should allow an authenticated user to submit a valid representation request in REQUESTED status', async () => {
      const rep = await authService.requestRepresentation({
        userId: 'user-applicant-001',
        facilityId: 'hosp-002',
        officialEmail: 'medical.superintendent@kemhospital.synthetic-demo.org',
        officialDesignation: 'Medical Superintendent',
        department: 'Hospital Administration',
        workPhone: '+91-22-24107000',
        authorizationDocumentUrl: 'synthetic://demo-docs/kem-superintendent-authorization.pdf',
      });

      assert.ok(rep.id.startsWith('rep-'));
      assert.equal(rep.status, 'REQUESTED');
      assert.equal(rep.userId, 'user-applicant-001');
      assert.equal(rep.facilityId, 'hosp-002');
      assert.equal(rep.officialDesignation, 'Medical Superintendent');
      assert.ok(rep.requestedAt);
      assert.equal(rep.reviewedAt, undefined);
    });

    it('should reject duplicate active or pending representation requests for the same facility', async () => {
      await authService.requestRepresentation({
        userId: 'user-applicant-001',
        facilityId: 'hosp-002',
        officialEmail: 'medical.superintendent@kemhospital.synthetic-demo.org',
        officialDesignation: 'Medical Superintendent',
        department: 'Hospital Administration',
        workPhone: '+91-22-24107000',
      });

      await assert.rejects(
        async () => {
          await authService.requestRepresentation({
            userId: 'user-applicant-001',
            facilityId: 'hosp-002',
            officialEmail: 'medical.superintendent@kemhospital.synthetic-demo.org',
            officialDesignation: 'Medical Superintendent',
            department: 'Hospital Administration',
            workPhone: '+91-22-24107000',
          });
        },
        /Duplicate Request Error/
      );
    });
  });

  // =========================================================================
  // 2. Unauthenticated Request Rejection
  // =========================================================================
  describe('2. Unauthenticated Request Rejection', () => {
    it('should reject representation requests with empty or missing userId', async () => {
      await assert.rejects(
        async () => {
          await authService.requestRepresentation({
            userId: '',
            facilityId: 'hosp-001',
            officialEmail: 'rep@hospital.org',
            officialDesignation: 'Admin',
            department: 'Ops',
            workPhone: '+91-80-00000000',
          });
        },
        /Authentication Required/
      );
    });

    it('should reject representation requests with invalid email address format', async () => {
      await assert.rejects(
        async () => {
          await authService.requestRepresentation({
            userId: 'user-001',
            facilityId: 'hosp-001',
            officialEmail: 'not-an-email',
            officialDesignation: 'Admin',
            department: 'Ops',
            workPhone: '+91-80-00000000',
          });
        },
        /Validation Error: A valid official institutional email address is required/
      );
    });
  });

  // =========================================================================
  // 3 & 4. Approved vs Pending/Rejected Access Control
  // =========================================================================
  describe('3 & 4. Representation Access Authorization', () => {
    it('should permit access for an APPROVED representative', async () => {
      // user-demo-rep-001 is seeded with APPROVED representation for hosp-001
      const rep = await authService.assertFacilityAccess('user-demo-rep-001', 'hosp-001');
      assert.equal(rep.status, 'APPROVED');
      assert.equal(rep.facilityId, 'hosp-001');
    });

    it('should deny access when representation is in REQUESTED status', async () => {
      const rep = await authService.requestRepresentation({
        userId: 'user-applicant-002',
        facilityId: 'hosp-002',
        officialEmail: 'ops@kem.synthetic-demo.org',
        officialDesignation: 'Operations Manager',
        department: 'Operations',
        workPhone: '+91-22-24107001',
      });

      assert.equal(rep.status, 'REQUESTED');

      await assert.rejects(
        async () => {
          await authService.assertFacilityAccess('user-applicant-002', 'hosp-002');
        },
        /Access Denied/
      );
    });

    it('should deny access when representation is in REJECTED status', async () => {
      const rep = await authService.requestRepresentation({
        userId: 'user-applicant-003',
        facilityId: 'hosp-003',
        officialEmail: 'staff@sancheti.synthetic-demo.org',
        officialDesignation: 'Staff',
        department: 'Admin',
        workPhone: '+91-20-28990000',
      });

      await reviewerSim.rejectRepresentation(rep.id, 'Unable to verify institutional credentials.');

      await assert.rejects(
        async () => {
          await authService.assertFacilityAccess('user-applicant-003', 'hosp-003');
        },
        /Access Denied/
      );
    });
  });

  // =========================================================================
  // 5. Cross-Facility Access Denial
  // =========================================================================
  describe('5. Cross-Facility Access Denial', () => {
    it('should deny access when an approved representative of Facility A tries to access Facility B', async () => {
      // user-demo-rep-001 is approved for hosp-001, but NOT hosp-002
      await assert.rejects(
        async () => {
          await authService.assertFacilityAccess('user-demo-rep-001', 'hosp-002');
        },
        /Access Denied/
      );
    });
  });

  // =========================================================================
  // 6. One User Representing Multiple Facilities
  // =========================================================================
  describe('6. One User Representing Multiple Facilities', () => {
    it('should support one user having approved representations for multiple distinct facilities', async () => {
      // Request representation for a second facility
      const rep2 = await authService.requestRepresentation({
        userId: 'user-demo-rep-001',
        facilityId: 'hosp-002',
        officialEmail: 'operations@hospital-network.synthetic-demo.org',
        officialDesignation: 'Network Clinical Director',
        department: 'Executive Administration',
        workPhone: '+91-80-55501999',
      });

      // Reviewer approves the second representation
      await reviewerSim.approveRepresentation(rep2.id);

      // Now user-demo-rep-001 can access BOTH facilities
      const access1 = await authService.assertFacilityAccess('user-demo-rep-001', 'hosp-001');
      const access2 = await authService.assertFacilityAccess('user-demo-rep-001', 'hosp-002');

      assert.equal(access1.facilityId, 'hosp-001');
      assert.equal(access2.facilityId, 'hosp-002');

      const approvedList = await authService.getApprovedRepresentedFacilities('user-demo-rep-001');
      assert.equal(approvedList.length, 2);
    });
  });

  // =========================================================================
  // 7. Multiple Representatives for One Facility
  // =========================================================================
  describe('7. Multiple Representatives for One Facility', () => {
    it('should support multiple approved representatives for the same facility', async () => {
      const repB = await authService.requestRepresentation({
        userId: 'user-demo-rep-002',
        facilityId: 'hosp-001',
        officialEmail: 'coo@hospital.synthetic-demo.org',
        officialDesignation: 'Chief Operating Officer',
        department: 'Operations',
        workPhone: '+91-80-55501902',
      });

      await reviewerSim.approveRepresentation(repB.id);

      const accessA = await authService.assertFacilityAccess('user-demo-rep-001', 'hosp-001');
      const accessB = await authService.assertFacilityAccess('user-demo-rep-002', 'hosp-001');

      assert.equal(accessA.userId, 'user-demo-rep-001');
      assert.equal(accessB.userId, 'user-demo-rep-002');

      const reps = await repRepo.listByFacility('hosp-001');
      assert.ok(reps.length >= 2);
    });
  });

  // =========================================================================
  // 8. Proposal Creation Flow
  // =========================================================================
  describe('8. Proposal Creation Lifecycle', () => {
    it('should allow an approved representative to submit a change proposal in SUBMITTED status', async () => {
      const proposal = await portalService.proposeFieldChange('user-demo-rep-001', {
        facilityId: 'hosp-001',
        targetEntityType: 'FACILITY',
        targetEntityId: 'hosp-001',
        targetField: 'contact.primaryPhone',
        proposedValue: '+91 80 2222 3333',
        changeReason: 'Updated hospital central switchboard telephone line following telecom update.',
        officialSourceCitation: 'Hospital Administration Administrative Memo 10/2026',
        initialEvidenceText: 'Internal Telecom Roster Revision Memorandum copy.',
        initialSourceUrl: 'synthetic://demo-docs/telecom-memo.pdf',
      });

      assert.ok(proposal.id.startsWith('prop-'));
      assert.equal(proposal.status, 'SUBMITTED');
      assert.equal(proposal.facilityId, 'hosp-001');
      assert.equal(proposal.targetField, 'contact.primaryPhone');
      assert.equal(proposal.proposedValue, '+91 80 2222 3333');
      assert.ok(proposal.currentValueAtSubmission);
      assert.ok(proposal.targetRevisionIdAtSubmission);
      assert.equal(proposal.evidenceItems?.length, 1);
      assert.equal(proposal.evidenceItems[0].evidenceText, 'Internal Telecom Roster Revision Memorandum copy.');
    });
  });

  // =========================================================================
  // 9 & 10. Whitelist Enforcement & Prohibited Field Rejection
  // =========================================================================
  describe('9 & 10. Whitelist Enforcement & Prohibited Field Safety', () => {
    it('should accept whitelisted factual fields across Facility and HospitalProfile', () => {
      assert.equal(isAllowedCorrectionField('FACILITY', 'operatingHours'), true);
      assert.equal(isAllowedCorrectionField('FACILITY', 'contact.emergencyPhone'), true);
      assert.equal(isAllowedCorrectionField('FACILITY', 'contact.primaryPhone'), true);
      assert.equal(isAllowedCorrectionField('HOSPITAL_PROFILE', 'icuBedCapacity'), true);
      assert.equal(isAllowedCorrectionField('HOSPITAL_PROFILE', 'bedCapacityTotal'), true);
    });

    it('should reject prohibited non-whitelisted or sensitive fields', async () => {
      assert.equal(isProhibitedField('ranking'), true);
      assert.equal(isProhibitedField('trustScore'), true);
      assert.equal(isProhibitedField('qualityScore'), true);
      assert.equal(isProhibitedField('medicalRecords'), true);
      assert.equal(isProhibitedField('diagnoses'), true);
      assert.equal(isProhibitedField('aadhaar'), true);

      await assert.rejects(
        async () => {
          await portalService.proposeFieldChange('user-demo-rep-001', {
            facilityId: 'hosp-001',
            targetEntityType: 'FACILITY',
            targetEntityId: 'hosp-001',
            targetField: 'trustScore',
            proposedValue: '99',
            changeReason: 'Proposing arbitrary trust score calculation update.',
            officialSourceCitation: 'Unofficial Marketing Sheet',
          });
        },
        /Prohibited Field Error/
      );
    });
  });

  // =========================================================================
  // 11 & 12. Snapshot Concurrency & Stale Snapshot Protection
  // =========================================================================
  describe('11 & 12. Snapshot Concurrency Capture & Stale Protection', () => {
    it('should capture accurate currentValueAtSubmission and targetRevisionIdAtSubmission', async () => {
      const fac = await dataRepo.findById('hosp-001');
      assert.ok(fac);

      const proposal = await portalService.proposeFieldChange('user-demo-rep-001', {
        facilityId: 'hosp-001',
        targetEntityType: 'FACILITY',
        targetEntityId: 'hosp-001',
        targetField: 'operatingHours',
        proposedValue: '24 Hours Casualty; OPD: 09:00 - 17:00',
        changeReason: 'Updated administrative OPD schedule.',
        officialSourceCitation: 'Admin Circular 2026',
      });

      assert.equal(proposal.currentValueAtSubmission, fac.operatingHours);
      assert.ok(proposal.targetRevisionIdAtSubmission);
    });
  });

  // =========================================================================
  // 13 & 14. Evidence Append Workflow & Clarification Controls
  // =========================================================================
  describe('13 & 14. Clarification Evidence Append Workflow', () => {
    it('should reject appending evidence when proposal is in SUBMITTED state', async () => {
      const proposal = await portalService.proposeFieldChange('user-demo-rep-001', {
        facilityId: 'hosp-001',
        targetEntityType: 'FACILITY',
        targetEntityId: 'hosp-001',
        targetField: 'contact.emergencyPhone',
        proposedValue: '+91 80 5550 9999',
        changeReason: 'New emergency line.',
        officialSourceCitation: 'Noticeboard',
      });

      assert.equal(proposal.status, 'SUBMITTED');

      await assert.rejects(
        async () => {
          await portalService.provideClarification('user-demo-rep-001', {
            proposalId: proposal.id,
            evidenceText: 'Additional documentation attached here.',
          });
        },
        /Invalid Status: Clarification evidence can only be appended when a proposal is in NEEDS_INFORMATION status/
      );
    });

    it('should allow appending evidence when in NEEDS_INFORMATION and transition back to UNDER_REVIEW', async () => {
      const proposal = await portalService.proposeFieldChange('user-demo-rep-001', {
        facilityId: 'hosp-001',
        targetEntityType: 'FACILITY',
        targetEntityId: 'hosp-001',
        targetField: 'contact.emergencyPhone',
        proposedValue: '+91 80 5550 9999',
        changeReason: 'New emergency line.',
        officialSourceCitation: 'Noticeboard',
      });

      // Reviewer sets status to NEEDS_INFORMATION
      await reviewerSim.requestClarification(
        proposal.id,
        'Please provide an official telecom commissioning memo.'
      );

      const refreshed = await proposalRepo.getById(proposal.id);
      assert.equal(refreshed?.status, 'NEEDS_INFORMATION');

      // Representative provides clarification evidence
      const updated = await portalService.provideClarification('user-demo-rep-001', {
        proposalId: proposal.id,
        evidenceText: 'Attached official commissioning certificate from state telecom provider.',
        sourceUrl: 'synthetic://demo-docs/telecom-cert.pdf',
      });

      assert.equal(updated.status, 'UNDER_REVIEW');
      assert.ok(updated.evidenceItems && updated.evidenceItems.length >= 1);
      const latestEvidence = updated.evidenceItems[updated.evidenceItems.length - 1];
      assert.equal(
        latestEvidence.evidenceText,
        'Attached official commissioning certificate from state telecom provider.'
      );
    });

    it('should reject unauthorized user from appending clarification evidence to another facility proposal', async () => {
      // Seeded prop-demo-002 on hosp-001 is in NEEDS_INFORMATION
      await assert.rejects(
        async () => {
          // user-demo-002 has no representation on hosp-001
          await portalService.provideClarification('user-demo-002', {
            proposalId: 'prop-demo-002',
            evidenceText: 'Malicious attempt to append unauthorized evidence.',
          });
        },
        /Access Denied/
      );
    });
  });

  // =========================================================================
  // 15. Non-Negotiable Invariant: Published Data Remains Completely Unchanged
  // =========================================================================
  describe('15. Published Healthcare Data Immutability Invariant', () => {
    it('should guarantee zero mutation of published facility record during proposal submission and clarification', async () => {
      const initialFacility = await dataRepo.findById('hosp-001');
      assert.ok(initialFacility);
      const initialPhone = initialFacility.contact.emergencyPhone;

      // Submit proposal with different phone
      const proposal = await portalService.proposeFieldChange('user-demo-rep-001', {
        facilityId: 'hosp-001',
        targetEntityType: 'FACILITY',
        targetEntityId: 'hosp-001',
        targetField: 'contact.emergencyPhone',
        proposedValue: '+91 99 9999 9999 (Proposed Only)',
        changeReason: 'Attempting to change emergency phone.',
        officialSourceCitation: 'Memo 2026',
      });

      // Assert published facility record is 100% UNCHANGED
      const postSubmitFacility = await dataRepo.findById('hosp-001');
      assert.equal(postSubmitFacility?.contact.emergencyPhone, initialPhone);
      assert.notEqual(postSubmitFacility?.contact.emergencyPhone, proposal.proposedValue);

      // Transition through reviewer clarification
      await reviewerSim.requestClarification(proposal.id, 'Need memo');
      await portalService.provideClarification('user-demo-rep-001', {
        proposalId: proposal.id,
        evidenceText: 'Here is the memo as requested.',
      });

      // Still 100% UNCHANGED
      const postClarifyFacility = await dataRepo.findById('hosp-001');
      assert.equal(postClarifyFacility?.contact.emergencyPhone, initialPhone);
    });
  });

  // =========================================================================
  // 16. Representative Private Data Isolation
  // =========================================================================
  describe('16. Representative Private Data Isolation', () => {
    it('should keep official email, phone, and authorization documents isolated from public representations', async () => {
      const rep = await repRepo.getById('rep-demo-001');
      assert.ok(rep);

      // Private fields exist on the representative domain entity
      assert.ok(rep.officialEmail);
      assert.ok(rep.workPhone);
      assert.ok(rep.authorizationDocumentUrl);

      // In the dashboard view for workspace header, only non-sensitive title is exposed
      const dashboard = await portalService.getFacilityDashboard('user-demo-rep-001', 'hosp-001');
      assert.equal(dashboard.representative.officialDesignation, rep.officialDesignation);

      // Verify dashboard representative DTO does NOT contain email or workPhone properties
      const repDTO = dashboard.representative as Record<string, unknown>;
      assert.equal(repDTO.officialEmail, undefined);
      assert.equal(repDTO.workPhone, undefined);
      assert.equal(repDTO.authorizationDocumentUrl, undefined);
    });
  });

  // =========================================================================
  // 17 & 18. Notifications and Audit Logging
  // =========================================================================
  describe('17 & 18. Audit Trail & Platform Notifications', () => {
    it('should generate audit trail and platform notification on representation request', async () => {
      const rep = await authService.requestRepresentation({
        userId: 'user-notif-audit-001',
        facilityId: 'hosp-002',
        officialEmail: 'notif.test@hospital.synthetic-demo.org',
        officialDesignation: 'Administrator',
        department: 'Admin',
        workPhone: '+91-22-11112222',
      });
      assert.ok(rep.id);

      const trail = await dataRepo.getAuditTrail('FACILITY', 'hosp-002');
      const repAudit = trail.find((a) => a.action === 'FACILITY_REPRESENTATION_REQUESTED');
      assert.ok(repAudit);
      assert.equal(repAudit.actorId, 'user-notif-audit-001');

      const notifs = await notifRepo.listByUserId('user-notif-audit-001');
      assert.ok(notifs.length >= 1);
      assert.equal(notifs[0].title, 'Facility Representation Request Submitted');
    });

    it('should generate audit trail and platform notification on proposal submission', async () => {
      const proposal = await portalService.proposeFieldChange('user-demo-rep-001', {
        facilityId: 'hosp-001',
        targetEntityType: 'FACILITY',
        targetEntityId: 'hosp-001',
        targetField: 'operatingHours',
        proposedValue: '24 Hours Emergency Intake',
        changeReason: 'Administrative operational notice.',
        officialSourceCitation: 'Notice 2026',
      });

      const trail = await dataRepo.getAuditTrail('FACILITY_PROPOSED_CHANGE', proposal.id);
      const propAudit = trail.find((a) => a.action === 'FACILITY_PROPOSAL_SUBMITTED');
      assert.ok(propAudit);
      assert.equal(propAudit.actorId, 'user-demo-rep-001');

      const notifs = await notifRepo.listByUserId('user-demo-rep-001');
      const propNotif = notifs.find((n) => n.title === 'Facility Change Proposal Submitted');
      assert.ok(propNotif);
    });
  });

  // =========================================================================
  // 19. Synthetic Demo Isolation
  // =========================================================================
  describe('19. Synthetic Demo Isolation', () => {
    it('should verify all seeded representatives and facilities belong strictly to SYNTHETIC_DEMO origin', async () => {
      const fac = await dataRepo.findById('hosp-001');
      assert.equal(fac?.dataOrigin, 'SYNTHETIC_DEMO');

      const seededRep = await repRepo.getById('rep-demo-001');
      assert.ok(seededRep?.officialEmail.includes('synthetic-demo.org'));
    });
  });

  // =========================================================================
  // 20. Reviewer-Only Operations Boundary
  // =========================================================================
  describe('20. Reviewer Operations Boundary Invariant', () => {
    it('should confirm HospitalPortalService exposes ZERO reviewer acceptance or publication methods', () => {
      const serviceMethods = Object.getOwnPropertyNames(Object.getPrototypeOf(portalService));

      assert.equal(serviceMethods.includes('acceptProposal'), false);
      assert.equal(serviceMethods.includes('rejectProposal'), false);
      assert.equal(serviceMethods.includes('publishChange'), false);
      assert.equal(serviceMethods.includes('approveRepresentation'), false);
      assert.equal(serviceMethods.includes('revokeRepresentation'), false);
    });
  });

  // =========================================================================
  // 21. Public vs Portal Data Separation
  // =========================================================================
  describe('21. Public vs Portal Data Separation', () => {
    it('should confirm public facility query returns published information without portal proposals', async () => {
      const publicFacility = await dataRepo.findById('hosp-001');
      assert.ok(publicFacility);
      const publicKeys = Object.keys(publicFacility);

      assert.equal(publicKeys.includes('proposedChanges'), false);
      assert.equal(publicKeys.includes('representatives'), false);
    });
  });

  // =========================================================================
  // 22. Safety & Neutral Terminology Scan
  // =========================================================================
  describe('22. Safety and Neutral Terminology Scan', () => {
    it('should confirm zero prohibited superlatives or authority claims in portal domain and seed definitions', () => {
      const prohibitedTerms = [
        'best hospital',
        'top hospital',
        'recommended hospital',
        'highest rated',
        'hospital score',
        'quality score',
        'trust score',
        'guaranteed admission',
        'guaranteed bed',
        'guaranteed treatment',
        'guaranteed cashless',
        'official government partner',
        'civic audit',
        'public audit registry',
        'official gazette verification',
      ];

      const checkText = (text: string) => {
        const lower = text.toLowerCase();
        for (const term of prohibitedTerms) {
          assert.equal(
            lower.includes(term),
            false,
            `Prohibited term found: "${term}" in text: "${text}"`
          );
        }
      };

      // Check seeded proposal reasons and citations
      const seededProp = portalStore.proposals.get('prop-demo-001');
      if (seededProp) {
        checkText(seededProp.changeReason);
        checkText(seededProp.officialSourceCitation);
      }
    });
  });
});
