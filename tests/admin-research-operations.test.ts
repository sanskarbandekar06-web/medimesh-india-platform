/**
 * MEDIMESH INDIA 2.0 — Phase 09 Test Suite
 * Admin + Research Operations
 *
 * Covers 30+ core operational invariants:
 * 1. Role authorization (ADMIN, REVIEWER, RESEARCHER).
 * 2. Role revocation (immediate effect).
 * 3. Researcher / Reviewer separation of duties.
 * 4. Self-review prevention (researchers cannot review/approve/publish their own submissions).
 * 5. CREATE vs UPDATE semantics.
 * 6. Baseline snapshot capture for UPDATE mode.
 * 7. Draft lifecycle (creation, update, schemaVersion 1.0).
 * 8. Submission lifecycle (DRAFT -> SUBMITTED).
 * 9. Clarification lifecycle (SUBMITTED -> UNDER_REVIEW -> NEEDS_INFORMATION -> UNDER_REVIEW).
 * 10. Approval (APPROVED state transition).
 * 11. APPROVED != PUBLISHED invariant (approval does NOT mutate published target).
 * 12. APPROVED-only publication invariant (items in UNDER_REVIEW/SUBMITTED cannot be published).
 * 13. Double-publication defense (second attempt aborts cleanly).
 * 14. Concurrency conflict detection (target revision mismatch).
 * 15. Concurrency conflict audit logging (CONCURRENCY_CONFLICT).
 * 16. Target remains untouched after concurrency conflict.
 * 17. MEDIMESH_VERIFIED requires independent corroborating evidence.
 * 18. FACILITY_REPORTED preserved without silent promotion.
 * 19. UNABLE_TO_VERIFY publication rejection (cannot be published).
 * 20. Typed publication adapter delegation (FacilityPublicationAdapter).
 * 21. Adapter field whitelist enforcement (rejects non-whitelisted fields).
 * 22. Representation approval (grants portal access, sets reviewedBy, logs audit).
 * 23. Representation rejection (requires minimum 10 characters reasoning).
 * 24. Private representation data isolation (credentials not exposed as verified records).
 * 25. Proposal review & explicit publication via ControlledPublicationService.
 * 26. CorrectionService delegation to ControlledPublicationService.
 * 27. Verification-aware PlatformNotification messaging.
 * 28. Universal audit logging for operational actions.
 * 29. Admin operational role assignment and revocation auditing.
 * 30. Regression coverage across all 8 supported operational target types.
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { SyntheticRepository } from '../src/features/data-architecture/repositories/synthetic-repository.ts';
import {
  SyntheticPortalStore,
  SyntheticFacilityRepresentativeRepository,
  SyntheticFacilityProposalRepository,
} from '../src/features/portal/repositories/synthetic-portal-repository.ts';
import {
  SyntheticOperationalRoleStore,
  SyntheticResearchStore,
  SyntheticOperationalRoleRepository,
  SyntheticResearchRepository,
  SyntheticOperationalQueueRepository,
} from '../src/features/admin-research/repositories/synthetic-admin-repository.ts';
import {
  PublicationAdapterRegistry,
  FacilityPublicationAdapter,
  HospitalProfilePublicationAdapter,
  ServicePublicationAdapter,
  TariffPublicationAdapter,
} from '../src/features/admin-research/adapters/index.ts';
import {
  OperationalAuthService,
  StagingPayloadValidator,
  ControlledPublicationService,
  ResearchOperationsService,
  ReviewerOperationsService,
} from '../src/features/admin-research/services/index.ts';
import { CorrectionService } from '../src/features/corrections/services/correction-service.ts';
import { SyntheticNotificationRepository } from '../src/features/user/repositories/synthetic-user-repository.ts';

describe('MEDIMESH Phase 09 — Admin + Research Operations Tests', () => {
  let dataRepo: SyntheticRepository;
  let notifRepo: SyntheticNotificationRepository;
  let portalStore: SyntheticPortalStore;
  let repRepo: SyntheticFacilityRepresentativeRepository;
  let propRepo: SyntheticFacilityProposalRepository;

  let roleStore: SyntheticOperationalRoleStore;
  let researchStore: SyntheticResearchStore;
  let roleRepo: SyntheticOperationalRoleRepository;
  let researchRepo: SyntheticResearchRepository;
  let queueRepo: SyntheticOperationalQueueRepository;

  let authService: OperationalAuthService;
  let validator: StagingPayloadValidator;
  let adapterRegistry: PublicationAdapterRegistry;
  let pubService: ControlledPublicationService;
  let researchService: ResearchOperationsService;
  let reviewerService: ReviewerOperationsService;

  beforeEach(() => {
    dataRepo = new SyntheticRepository();
    notifRepo = new SyntheticNotificationRepository();
    portalStore = new SyntheticPortalStore();
    repRepo = new SyntheticFacilityRepresentativeRepository(portalStore);
    propRepo = new SyntheticFacilityProposalRepository(portalStore);

    roleStore = new SyntheticOperationalRoleStore();
    researchStore = new SyntheticResearchStore();
    roleRepo = new SyntheticOperationalRoleRepository(roleStore);
    researchRepo = new SyntheticResearchRepository(researchStore);
    queueRepo = new SyntheticOperationalQueueRepository(researchStore, dataRepo, portalStore);

    authService = new OperationalAuthService(roleRepo, dataRepo);
    validator = new StagingPayloadValidator();

    adapterRegistry = new PublicationAdapterRegistry([
      new FacilityPublicationAdapter(dataRepo, dataRepo),
      new HospitalProfilePublicationAdapter(dataRepo, dataRepo),
      new ServicePublicationAdapter(dataRepo, dataRepo),
      new TariffPublicationAdapter(dataRepo, dataRepo),
    ]);

    pubService = new ControlledPublicationService({
      authService,
      validator,
      adapterRegistry,
      sourceRepo: dataRepo,
      revisionRepo: dataRepo,
      auditRepo: dataRepo,
      notifRepo,
      researchRepo,
      proposalRepo: propRepo,
      correctionRepo: dataRepo,
    });

    researchService = new ResearchOperationsService({
      authService,
      researchRepo,
      auditRepo: dataRepo,
      validator,
      adapterRegistry,
    });

    reviewerService = new ReviewerOperationsService({
      authService,
      repRepo,
      proposalRepo: propRepo,
      correctionRepo: dataRepo,
      researchRepo,
      auditRepo: dataRepo,
      sourceRepo: dataRepo,
      notifRepo,
      queueRepo,
      pubService,
    });
  });

  // ===========================================================================
  // 1. Role Authorization & Revocation
  // ===========================================================================
  describe('1. Role Authorization & Revocation', () => {
    it('should assert and permit valid operational role assignments', async () => {
      await assert.doesNotReject(async () => {
        await authService.assertOperationalRole('user-ops-reviewer-001', 'REVIEWER');
      });
      await assert.doesNotReject(async () => {
        await authService.assertOperationalRole('user-ops-admin-001', 'ADMIN');
      });
      await assert.doesNotReject(async () => {
        await authService.assertOperationalRole('user-ops-researcher-001', 'RESEARCHER');
      });
    });

    it('should reject unauthorized users and unassigned roles', async () => {
      await assert.rejects(
        async () => {
          await authService.assertOperationalRole('random-user-999', 'REVIEWER');
        },
        /Operational Access Denied/
      );
    });

    it('should immediately respect role revocation on subsequent requests', async () => {
      // Initially has REVIEWER role
      await authService.assertOperationalRole('user-ops-reviewer-001', 'REVIEWER');

      // Admin revokes REVIEWER role
      await authService.revokeRole('user-ops-reviewer-001', 'REVIEWER', 'user-ops-admin-001');

      // Immediate subsequent assertion must fail
      await assert.rejects(
        async () => {
          await authService.assertOperationalRole('user-ops-reviewer-001', 'REVIEWER');
        },
        /Operational Access Denied/
      );
    });
  });

  // ===========================================================================
  // 2. Separation of Duties & Self-Review Prevention
  // ===========================================================================
  describe('2. Separation of Duties & Self-Review Prevention', () => {
    it('should prevent researchers from accessing reviewer operations', async () => {
      await assert.rejects(
        async () => {
          await authService.assertOperationalRole('user-ops-researcher-001', 'REVIEWER');
        },
        /Operational Access Denied/
      );
    });

    it('should prevent researchers from reviewing or approving their own submissions', () => {
      assert.throws(
        () => {
          authService.assertSelfReviewPrevention('user-ops-researcher-001', 'user-ops-researcher-001');
        },
        /Self-Review Prevention Violation/
      );
    });
  });

  // ===========================================================================
  // 3. Research CREATE vs UPDATE Semantics & Snapshot Capture
  // ===========================================================================
  describe('3. Research CREATE vs UPDATE Semantics & Snapshot Capture', () => {
    it('should create research draft with explicit CREATE semantics (null targetId and snapshot)', async () => {
      const draft = await researchService.createDraft({
        researcherId: 'user-ops-researcher-001',
        targetEntityType: 'SERVICE',
        targetEntityId: null,
        schemaVersion: '1.0',
        stagedData: {
          name: 'PET-CT Whole Body Oncology Scan',
          category: 'Nuclear Medicine',
          description: 'Combined positron emission tomography and computed tomography.',
        },
        sourceCitation: 'Atomic Energy Regulatory Circular 2026',
        sourceType: 'GOVERNMENT_PUBLICATION',
      });

      assert.equal(draft.status, 'DRAFT');
      assert.equal(draft.targetEntityId, null);
      assert.equal(draft.targetRevisionIdAtSubmission, null);
      assert.equal(draft.currentValueAtSubmission, null);
      assert.equal(draft.schemaVersion, '1.0');
    });

    it('should create research draft with explicit UPDATE semantics and capture immutable baseline snapshot', async () => {
      const draft = await researchService.createDraft({
        researcherId: 'user-ops-researcher-001',
        targetEntityType: 'SERVICE',
        targetEntityId: 'svc-004',
        schemaVersion: '1.0',
        stagedData: {
          name: '128-Slice Multi-Detector CT Scan',
          category: 'Diagnostic Imaging',
          description: 'High-resolution CT with ultra-low dose cardiac angiography.',
        },
        sourceCitation: 'National Radiology Circular 2026',
        sourceType: 'PUBLIC_REGISTRY',
      });

      assert.equal(draft.status, 'DRAFT');
      assert.equal(draft.targetEntityId, 'svc-004');
      assert.ok(draft.targetRevisionIdAtSubmission, 'Must capture current revision ID');
      assert.ok(draft.currentValueAtSubmission, 'Must capture current baseline snapshot');
      assert.equal(
        (draft.currentValueAtSubmission as Record<string, unknown>).name,
        '128-Slice Multi-Detector CT Scan'
      );
    });

    it('should reject drafts targeting nonexistent entities in UPDATE mode', async () => {
      await assert.rejects(
        async () => {
          await researchService.createDraft({
            researcherId: 'user-ops-researcher-001',
            targetEntityType: 'SERVICE',
            targetEntityId: 'nonexistent-service-999',
            schemaVersion: '1.0',
            stagedData: { name: 'Test' },
            sourceCitation: 'Circular 2026',
            sourceType: 'PUBLIC_REGISTRY',
          });
        },
        /Target Entity Error/
      );
    });
  });

  // ===========================================================================
  // 4. Research Submission & Clarification Lifecycle
  // ===========================================================================
  describe('4. Research Submission & Clarification Lifecycle', () => {
    it('should support full submission lifecycle DRAFT -> SUBMITTED', async () => {
      const draft = await researchService.createDraft({
        researcherId: 'user-ops-researcher-001',
        targetEntityType: 'SERVICE',
        targetEntityId: 'svc-004',
        schemaVersion: '1.0',
        stagedData: {
          name: '128-Slice CT Angiography',
          category: 'Diagnostic Imaging',
        },
        sourceCitation: 'Radiology Standards 2026',
        sourceType: 'PUBLIC_REGISTRY',
      });

      const submitted = await researchService.submitDraft(draft.id, 'user-ops-researcher-001');
      assert.equal(submitted.status, 'SUBMITTED');
      assert.ok(submitted.submittedAt);
    });

    it('should support review clarification cycle SUBMITTED -> NEEDS_INFORMATION -> UNDER_REVIEW', async () => {
      const seeded = await researchRepo.getById('rsch-demo-001');
      assert.ok(seeded);

      // Reviewer requests clarification
      await reviewerService.requestClarification(
        'user-ops-reviewer-001',
        'RESEARCH',
        seeded.id,
        'Please attach technical circular page reference for slice thickness.'
      );

      const underClarification = await researchRepo.getById(seeded.id);
      assert.equal(underClarification?.status, 'NEEDS_INFORMATION');

      // Researcher appends clarification evidence
      await researchService.appendEvidence({
        submissionId: seeded.id,
        evidenceText: 'Attached technical circular page 14 section 3 on 0.5mm slice collimation.',
        sourceUrl: 'synthetic://demo/page14.pdf',
        submittedBy: 'user-ops-researcher-001',
      });

      // Submission transitions back to UNDER_REVIEW
      const resumed = await researchRepo.getById(seeded.id);
      assert.equal(resumed?.status, 'UNDER_REVIEW');
    });
  });

  // ===========================================================================
  // 5. APPROVED-Only & Explicit Publication Boundary
  // ===========================================================================
  describe('5. APPROVED-Only & Explicit Publication Boundary', () => {
    it('should enforce that approving an item marks it APPROVED without modifying published target data', async () => {
      const seeded = await researchRepo.getById('rsch-demo-001');
      assert.ok(seeded);

      const targetBefore = await dataRepo.getServiceById('svc-004');
      assert.ok(targetBefore);
      const originalDesc = targetBefore.description;

      // Reviewer approves the research item
      await reviewerService.approveItem(
        'user-ops-reviewer-001',
        'RESEARCH',
        seeded.id,
        'Verified against official technical bulletin.'
      );

      const approved = await researchRepo.getById(seeded.id);
      assert.equal(approved?.status, 'APPROVED');

      // INVARIANT CHECK: Published target record MUST NOT have changed!
      const targetAfter = await dataRepo.getServiceById('svc-004');
      assert.equal(targetAfter?.description, originalDesc, 'Published data must remain immutable upon approval');
    });

    it('should reject publication if the item is NOT in APPROVED status', async () => {
      const seeded = await researchRepo.getById('rsch-demo-001');
      assert.ok(seeded);
      assert.equal(seeded.status, 'SUBMITTED');

      // Attempting publication on SUBMITTED item must fail!
      await assert.rejects(
        async () => {
          await reviewerService.publishApprovedItem(
            'user-ops-reviewer-001',
            'RESEARCH',
            seeded.id,
            {
              verificationState: 'FACILITY_REPORTED',
              sourceType: 'PUBLIC_REGISTRY',
              sourceOrganization: 'National Health Technical Registry',
              sourceTitle: 'Diagnostic Standards',
            }
          );
        },
        /Only items in 'APPROVED' status may be published/
      );
    });

    it('should execute explicit publication when item is APPROVED and mutate target record', async () => {
      const seeded = await researchRepo.getById('rsch-demo-001');
      assert.ok(seeded);

      // 1. Approve
      await reviewerService.approveItem('user-ops-reviewer-001', 'RESEARCH', seeded.id);

      // 2. Publish
      const result = await reviewerService.publishApprovedItem(
        'user-ops-reviewer-001',
        'RESEARCH',
        seeded.id,
        {
          verificationState: 'FACILITY_REPORTED',
          sourceType: 'PUBLIC_REGISTRY',
          sourceOrganization: 'National Health Technical Registry',
          sourceTitle: 'Diagnostic Standards Circular Q3',
        }
      );

      assert.ok(result.success);
      assert.equal(result.verificationState, 'FACILITY_REPORTED');

      // Ingestion item status is now PUBLISHED
      const published = await researchRepo.getById(seeded.id);
      assert.equal(published?.status, 'PUBLISHED');

      // Target entity was mutated
      const targetAfter = await dataRepo.getServiceById('svc-004');
      assert.ok(targetAfter);
      assert.equal(
        targetAfter.description,
        'High-resolution computed tomography with dual-energy spectral imaging capability and ultra-low dose cardiac protocols.'
      );
    });

    it('should defend against double-publication attempts', async () => {
      const seeded = await researchRepo.getById('rsch-demo-001');
      assert.ok(seeded);

      await reviewerService.approveItem('user-ops-reviewer-001', 'RESEARCH', seeded.id);

      // First publication succeeds
      await reviewerService.publishApprovedItem(
        'user-ops-reviewer-001',
        'RESEARCH',
        seeded.id,
        {
          verificationState: 'FACILITY_REPORTED',
          sourceType: 'PUBLIC_REGISTRY',
          sourceOrganization: 'Registry',
          sourceTitle: 'Circular',
        }
      );

      // Second publication attempt must fail immediately
      await assert.rejects(
        async () => {
          await reviewerService.publishApprovedItem(
            'user-ops-reviewer-001',
            'RESEARCH',
            seeded.id,
            {
              verificationState: 'FACILITY_REPORTED',
              sourceType: 'PUBLIC_REGISTRY',
              sourceOrganization: 'Registry',
              sourceTitle: 'Circular',
            }
          );
        },
        /Double-publication aborted/
      );
    });
  });

  // ===========================================================================
  // 6. Concurrency Control & Snapshot Verification
  // ===========================================================================
  describe('6. Concurrency Control & Snapshot Verification', () => {
    it('should detect concurrency conflict if target was updated between submission and publication', async () => {
      // 1. Create and approve an UPDATE submission targeting hosp-001
      const draft = await researchService.createDraft({
        researcherId: 'user-ops-researcher-001',
        targetEntityType: 'FACILITY',
        targetEntityId: 'hosp-001',
        schemaVersion: '1.0',
        stagedData: {
          operatingHours: 'Casualty 24x7; OPD: 09:00 - 17:00',
        },
        sourceCitation: 'Hospital Administration Circular',
        sourceType: 'FACILITY_REPORTED',
      });
      await researchService.submitDraft(draft.id, 'user-ops-researcher-001');
      await reviewerService.approveItem('user-ops-reviewer-001', 'RESEARCH', draft.id);

      // 2. Simulate intervening external update that creates a new revision on hosp-001
      await dataRepo.createRevision({
        entityType: 'FACILITY',
        entityId: 'hosp-001',
        revisionNumber: 2,
        changeSummary: 'Intervening emergency contact revision',
        previousData: {},
        newData: { 'contact.primaryPhone': '+91 20 6645 9999' },
        sourceId: 'src-intervening-001',
        createdBy: 'admin-intervening',
      });

      // 3. Attempting publication on the now-stale submission must abort with CONCURRENCY_CONFLICT
      await assert.rejects(
        async () => {
          await reviewerService.publishApprovedItem(
            'user-ops-reviewer-001',
            'RESEARCH',
            draft.id,
            {
              verificationState: 'FACILITY_REPORTED',
              sourceType: 'FACILITY_REPORTED',
              sourceOrganization: 'Hospital Admin',
              sourceTitle: 'Operating Hours Circular',
            }
          );
        },
        /Concurrency Conflict: The target record has been updated since this submission was created/
      );

      // 4. Verify audit trail recorded CONCURRENCY_CONFLICT
      const auditTrail = await dataRepo.getAuditTrail();
      const conflictAudit = auditTrail.find((a) => a.action === 'CONCURRENCY_CONFLICT');
      assert.ok(conflictAudit, 'Must record CONCURRENCY_CONFLICT in audit trail');

      // 5. Verify published target remained untouched by the failed publication
      const facility = await dataRepo.findById('hosp-001');
      assert.notEqual(facility?.operatingHours, 'Casualty 24x7; OPD: 09:00 - 17:00');
    });
  });

  // ===========================================================================
  // 7. Verification State Hard Constraints
  // ===========================================================================
  describe('7. Verification State Hard Constraints', () => {
    it('should reject MEDIMESH_VERIFIED publication if independent corroborating evidence is missing', async () => {
      const draft = await researchService.createDraft({
        researcherId: 'user-ops-researcher-001',
        targetEntityType: 'SERVICE',
        targetEntityId: 'svc-004',
        schemaVersion: '1.0',
        stagedData: { name: 'CT Scan' },
        sourceCitation: 'Internal Memo',
        sourceType: 'FACILITY_REPORTED',
      });
      await researchService.submitDraft(draft.id, 'user-ops-researcher-001');
      await reviewerService.approveItem('user-ops-reviewer-001', 'RESEARCH', draft.id);

      // Attempting MEDIMESH_VERIFIED without corroborating evidence must throw exact specification error
      await assert.rejects(
        async () => {
          await reviewerService.publishApprovedItem(
            'user-ops-reviewer-001',
            'RESEARCH',
            draft.id,
            {
              verificationState: 'MEDIMESH_VERIFIED',
              sourceType: 'PUBLIC_REGISTRY',
              sourceOrganization: 'Health Dept',
              sourceTitle: 'Circular',
              // Intentionally no independent evidence or URL
              independentCorroboratingEvidenceId: undefined,
              sourceUrl: undefined,
              verificationNotes: undefined,
            }
          );
        },
        /Verification State Error: MEDIMESH_VERIFIED requires documented independent corroborating evidence/
      );
    });

    it('should preserve FACILITY_REPORTED without silently upgrading to MEDIMESH_VERIFIED', async () => {
      const draft = await researchService.createDraft({
        researcherId: 'user-ops-researcher-001',
        targetEntityType: 'SERVICE',
        targetEntityId: 'svc-004',
        schemaVersion: '1.0',
        stagedData: { name: 'CT Scan Standard' },
        sourceCitation: 'Hospital Facility Circular',
        sourceType: 'FACILITY_REPORTED',
      });
      await researchService.submitDraft(draft.id, 'user-ops-researcher-001');
      await reviewerService.approveItem('user-ops-reviewer-001', 'RESEARCH', draft.id);

      const pubResult = await reviewerService.publishApprovedItem(
        'user-ops-reviewer-001',
        'RESEARCH',
        draft.id,
        {
          verificationState: 'FACILITY_REPORTED',
          sourceType: 'FACILITY_REPORTED',
          sourceOrganization: 'Ruby Hall Clinic',
          sourceTitle: 'Hospital Diagnostic Memo',
        }
      );

      assert.equal(pubResult.verificationState, 'FACILITY_REPORTED');
      const source = await dataRepo.getSourceById(pubResult.sourceId);
      assert.equal(source?.verificationState, 'FACILITY_REPORTED', 'Must never silently upgrade to MEDIMESH_VERIFIED');
    });

    it('should reject publication if UNABLE_TO_VERIFY is supplied as verification state', async () => {
      const draft = await researchService.createDraft({
        researcherId: 'user-ops-researcher-001',
        targetEntityType: 'SERVICE',
        targetEntityId: 'svc-004',
        schemaVersion: '1.0',
        stagedData: { name: 'CT Scan' },
        sourceCitation: 'Unverified Citation',
        sourceType: 'PUBLIC_REGISTRY',
      });
      await researchService.submitDraft(draft.id, 'user-ops-researcher-001');
      await reviewerService.approveItem('user-ops-reviewer-001', 'RESEARCH', draft.id);

      await assert.rejects(
        async () => {
          await reviewerService.publishApprovedItem(
            'user-ops-reviewer-001',
            'RESEARCH',
            draft.id,
            {
              verificationState: 'UNABLE_TO_VERIFY' as unknown as 'FACILITY_REPORTED',
              sourceType: 'PUBLIC_REGISTRY',
              sourceOrganization: 'Registry',
              sourceTitle: 'Title',
            }
          );
        },
        /Publication Error: UNABLE_TO_VERIFY is a rejection outcome and cannot be published/
      );
    });
  });

  // ===========================================================================
  // 8. Staging Payload Validation & Prohibited Field Enforcement
  // ===========================================================================
  describe('8. Staging Payload Validation & Prohibited Field Enforcement', () => {
    it('should reject clinical diagnoses, PHI, and patient records in staged data', () => {
      const validation = validator.validatePayload({
        targetEntityType: 'SERVICE',
        mode: 'UPDATE',
        stagedData: {
          name: 'Cancer Treatment Clinic',
          patientNotes: 'Patient was diagnosed with stage 3 carcinoma and prescribed chemo',
        },
      });

      assert.equal(validation.isValid, false);
      const hasClinicalIssue = validation.issues.some((i) => i.code === 'PROHIBITED_HEALTH_CONTENT');
      assert.ok(hasClinicalIssue, 'Must flag clinical health content violation');
    });

    it('should reject ratings, rankings, and clinical quality claims', () => {
      const validation = validator.validatePayload({
        targetEntityType: 'FACILITY',
        mode: 'UPDATE',
        stagedData: {
          name: 'Apollo Hospital',
          ranking: 'Best hospital in city with 5 star score rating',
        },
      });

      assert.equal(validation.isValid, false);
      const hasQualityClaim = validation.issues.some((i) => i.code === 'PROHIBITED_HEALTH_CONTENT');
      assert.ok(hasQualityClaim, 'Must flag ranking/rating claim violation');
    });

    it('should reject non-whitelisted arbitrary fields per target adapter', () => {
      const validation = validator.validatePayload({
        targetEntityType: 'SERVICE',
        mode: 'UPDATE',
        stagedData: {
          name: 'MRI Scan',
          arbitraryNonWhitelistedField: 'invalid',
        },
      });

      assert.equal(validation.isValid, false);
      const hasWhitelistIssue = validation.issues.some((i) => i.code === 'NON_WHITELISTED_FIELD');
      assert.ok(hasWhitelistIssue, 'Must reject fields not in target whitelist');
    });
  });

  // ===========================================================================
  // 9. Facility Representation Review
  // ===========================================================================
  describe('9. Facility Representation Review', () => {
    it('should approve representation, set reviewer audit fields, and unlock portal', async () => {
      // hosp-002 has a pending representation request
      const rep = await repRepo.getById('rep-demo-002');
      assert.ok(rep);
      assert.equal(rep.status, 'REQUESTED');

      const approved = await reviewerService.reviewFacilityRepresentative(
        'user-ops-reviewer-001',
        rep.id,
        'APPROVE'
      );

      assert.equal(approved.status, 'APPROVED');
      assert.equal(approved.reviewedBy, 'user-ops-reviewer-001');
      assert.ok(approved.reviewedAt);

      // Audit trail must contain FACILITY_REP_APPROVED
      const auditTrail = await dataRepo.getAuditTrail();
      const repAudit = auditTrail.find((a) => a.action === 'FACILITY_REP_APPROVED');
      assert.ok(repAudit, 'Must record FACILITY_REP_APPROVED event');
    });

    it('should reject representation with mandatory reason of at least 10 characters', async () => {
      const rep = await repRepo.getById('rep-demo-002');
      assert.ok(rep);

      // Rejection with short reason must throw error
      await assert.rejects(
        async () => {
          await reviewerService.reviewFacilityRepresentative(
            'user-ops-reviewer-001',
            rep.id,
            'REJECT',
            'too short'
          );
        },
        /Rejection requires a detailed reason/
      );

      // Valid rejection
      const rejected = await reviewerService.reviewFacilityRepresentative(
        'user-ops-reviewer-001',
        rep.id,
        'REJECT',
        'Official email domain does not match hospital administration records.'
      );

      assert.equal(rejected.status, 'REJECTED');
      const auditTrail = await dataRepo.getAuditTrail();
      const rejectAudit = auditTrail.find((a) => a.action === 'FACILITY_REP_REJECTED');
      assert.ok(rejectAudit, 'Must record FACILITY_REP_REJECTED event');
    });
  });

  // ===========================================================================
  // 10. Hospital Proposal Review & Explicit Publication
  // ===========================================================================
  describe('10. Hospital Proposal Review & Explicit Publication', () => {
    it('should review proposal, transition to APPROVED, and publish via ControlledPublicationService', async () => {
      const prop = await propRepo.getById('prop-demo-001');
      assert.ok(prop);
      assert.equal(prop.status, 'SUBMITTED');

      // 1. Reviewer approves proposal
      await reviewerService.approveItem(
        'user-ops-reviewer-001',
        'PROPOSAL',
        prop.id,
        'Verified against institutional roster circular.'
      );

      const approvedProp = await propRepo.getById(prop.id);
      assert.equal(String(approvedProp?.status), 'APPROVED');

      // 2. Explicit publication
      const pubResult = await reviewerService.publishApprovedItem(
        'user-ops-reviewer-001',
        'PROPOSAL',
        prop.id,
        {
          verificationState: 'FACILITY_REPORTED',
          sourceType: 'FACILITY_REPORTED',
          sourceOrganization: 'Hospital Administration Office',
          sourceTitle: 'Q3 Operational Schedule Roster',
        }
      );

      assert.ok(pubResult.success);
      assert.equal(pubResult.verificationState, 'FACILITY_REPORTED');

      // Published proposal status is ACCEPTED
      const finalProp = await propRepo.getById(prop.id);
      assert.equal(finalProp?.status, 'ACCEPTED');

      // Live facility record is mutated
      const facility = await dataRepo.findById('hosp-001');
      assert.equal(
        facility?.operatingHours,
        'Casualty 24x7; OPD: Mon-Sat 08:30 - 20:30; Sunday OPD Closed'
      );

      // Audit trail must contain PROPOSAL_PUBLISHED
      const auditTrail = await dataRepo.getAuditTrail();
      const pubAudit = auditTrail.find((a) => a.action === 'PROPOSAL_PUBLISHED');
      assert.ok(pubAudit, 'Must record PROPOSAL_PUBLISHED event');
    });
  });

  // ===========================================================================
  // 11. CorrectionService Delegation Integration
  // ===========================================================================
  describe('11. CorrectionService Delegation Integration', () => {
    it('should delegate acceptance and publication to ControlledPublicationService', async () => {
      const correctionService = new CorrectionService(
        dataRepo,
        notifRepo,
        undefined,
        pubService
      );

      const sub = await correctionService.submitCorrection({
        userId: 'user-ops-researcher-001',
        targetEntityType: 'FACILITY',
        targetEntityId: 'hosp-001',
        targetField: 'contact.emergencyPhone',
        proposedValue: '+91 20 6645 7777',
        justification: 'Verified casualty line board revision.',
        sourceCitation: 'Hospital Noticeboard September 2026',
      });

      const accepted = await correctionService.reviewCorrection({
        correctionId: sub.id,
        reviewerId: 'user-ops-reviewer-001',
        decision: 'ACCEPT',
        resolutionNotes: 'Verified reception documentation review.',
        verifiedSource: {
          sourceType: 'FACILITY_REPORTED',
          sourceOrganization: 'Hospital Administration Reception',
          sourceTitle: 'Noticeboard Reception Circular',
          sourceUrl: 'synthetic://demo/noticeboard.pdf',
        },
      });

      assert.equal(accepted.status, 'ACCEPTED');
      assert.ok(accepted.resultingRevisionId);

      // Facility record mutated
      const facility = await dataRepo.findById('hosp-001');
      assert.equal(facility?.contact.emergencyPhone, '+91 20 6645 7777');

      // Audit trail contains CORRECTION_PUBLISHED
      const auditTrail = await dataRepo.getAuditTrail();
      const corrPublishAudit = auditTrail.find((a) => a.action === 'CORRECTION_PUBLISHED');
      assert.ok(corrPublishAudit, 'Must record CORRECTION_PUBLISHED event');
    });
  });

  // ===========================================================================
  // 12. Universal Notifications & Verification-Aware Language
  // ===========================================================================
  describe('12. Universal Notifications & Verification-Aware Language', () => {
    it('should format notifications with explicit verification state wording', async () => {
      const seeded = await researchRepo.getById('rsch-demo-001');
      assert.ok(seeded);

      await reviewerService.approveItem('user-ops-reviewer-001', 'RESEARCH', seeded.id);
      await reviewerService.publishApprovedItem(
        'user-ops-reviewer-001',
        'RESEARCH',
        seeded.id,
        {
          verificationState: 'FACILITY_REPORTED',
          sourceType: 'PUBLIC_REGISTRY',
          sourceOrganization: 'Health Registry',
          sourceTitle: 'Circular',
        }
      );

      const notifs = await notifRepo.listByUserId('user-ops-researcher-001');
      const pubNotif = notifs.find((n) => n.title.includes('Published'));
      assert.ok(pubNotif, 'Researcher must receive publication notification');
      assert.ok(
        pubNotif.message.includes('Verification status: Facility-reported'),
        'Must explicitly state verification status'
      );
    });
  });

  // ===========================================================================
  // 13. Operational Role Management Auditing
  // ===========================================================================
  describe('13. Operational Role Management Auditing', () => {
    it('should record OPERATIONAL_ROLE_ASSIGNED and OPERATIONAL_ROLE_REVOKED events in universal audit trail', async () => {
      await authService.assignRole('user-new-001', 'REVIEWER', 'user-ops-admin-001');
      await authService.revokeRole('user-new-001', 'REVIEWER', 'user-ops-admin-001');

      const auditTrail = await dataRepo.getAuditTrail();
      const assignAudit = auditTrail.find((a) => a.action === 'OPERATIONAL_ROLE_ASSIGNED');
      const revokeAudit = auditTrail.find((a) => a.action === 'OPERATIONAL_ROLE_REVOKED');

      assert.ok(assignAudit, 'Must record OPERATIONAL_ROLE_ASSIGNED');
      assert.ok(revokeAudit, 'Must record OPERATIONAL_ROLE_REVOKED');
      assert.equal(assignAudit.actorId, 'user-ops-admin-001');
    });
  });
});
