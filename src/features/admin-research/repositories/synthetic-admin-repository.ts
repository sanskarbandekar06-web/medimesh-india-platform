/**
 * MEDIMESH INDIA 2.0 — Synthetic Admin & Research Repositories
 *
 * Phase 09: Admin + Research Operations
 *
 * In-memory synthetic stores and repositories with deterministic seeding:
 * - SyntheticOperationalRoleStore: Seeded with admin, reviewer, researcher demo users.
 * - SyntheticResearchStore: Seeded with initial research submissions and evidence.
 * - Parity implementations for IOperationalRoleRepository, IResearchRepository, IOperationalQueueRepository.
 */

import type { AuditLogEntry } from '../../data-architecture/domain/index.ts';
import type {
  OperationalRole,
  OperationalTargetEntityType,
  ResearchRecordStatus,
  ResearchSubmission,
  ResearchEvidenceItem,
  OperationalUserRole,
  CreateResearchDraftDTO,
  UpdateResearchDraftDTO,
  AppendResearchEvidenceDTO,
  QueueCounts,
} from '../domain/index.ts';
import type {
  IOperationalRoleRepository,
  IResearchRepository,
  IOperationalQueueRepository,
} from './interfaces.ts';
import {
  SyntheticPortalStore,
  defaultSyntheticPortalStore,
} from '../../portal/repositories/synthetic-portal-repository.ts';
import { SyntheticRepository } from '../../data-architecture/repositories/synthetic-repository.ts';

// -----------------------------------------------------------------------------
// 1. Synthetic Stores
// -----------------------------------------------------------------------------

export class SyntheticOperationalRoleStore {
  roles: Map<string, OperationalUserRole> = new Map();
  private idCounter = 100;

  constructor() {
    this.seed();
  }

  seed(): void {
    const now = '2026-09-19T00:00:00.000Z';
    const initial: OperationalUserRole[] = [
      {
        id: 'role-001',
        userId: 'user-ops-admin-001',
        role: 'ADMIN',
        assignedById: 'system-root',
        assignedAt: now,
      },
      {
        id: 'role-002',
        userId: 'user-ops-reviewer-001',
        role: 'REVIEWER',
        assignedById: 'user-ops-admin-001',
        assignedAt: now,
      },
      {
        id: 'role-003',
        userId: 'user-ops-researcher-001',
        role: 'RESEARCHER',
        assignedById: 'user-ops-admin-001',
        assignedAt: now,
      },
      {
        id: 'role-004',
        userId: 'reviewer-demo-001',
        role: 'REVIEWER',
        assignedById: 'user-ops-admin-001',
        assignedAt: now,
      },
    ];

    for (const r of initial) {
      this.roles.set(`${r.userId}:${r.role}`, { ...r });
    }
  }

  reset(): void {
    this.roles.clear();
    this.idCounter = 100;
    this.seed();
  }

  nextId(): string {
    return `role-${++this.idCounter}`;
  }
}

export class SyntheticResearchStore {
  submissions: Map<string, ResearchSubmission> = new Map();
  evidenceItems: Map<string, ResearchEvidenceItem> = new Map();
  private idCounter = 100;

  constructor() {
    this.seed();
  }

  seed(): void {
    const now = '2026-09-18T14:00:00.000Z';
    const seededSubmissionId = 'rsch-demo-001';

    // Seed 1 staged research submission in SUBMITTED state
    this.submissions.set(seededSubmissionId, {
      id: seededSubmissionId,
      researcherId: 'user-ops-researcher-001',
      targetEntityType: 'SERVICE',
      targetEntityId: 'svc-004',
      targetRevisionIdAtSubmission: 'rev-svc-004-1',
      currentValueAtSubmission: {
        name: '128-Slice Multi-Detector CT Scan',
        category: 'Diagnostic Imaging',
        description: 'High-resolution computed tomography including cardiac CT angiography and polytrauma scanning.',
      },
      schemaVersion: '1.0',
      stagedData: {
        name: '128-Slice Multi-Detector CT Scan',
        category: 'Diagnostic Imaging',
        description: 'High-resolution computed tomography with dual-energy spectral imaging capability and ultra-low dose cardiac protocols.',
      },
      sourceCitation: 'National Health Technical Diagnostic Registry 2026 (Synthetic Model Citation)',
      sourceType: 'PUBLIC_REGISTRY',
      sourceUrl: 'synthetic://demo-registry/technical-bulletin-ct128.pdf',
      status: 'SUBMITTED',
      submittedAt: now,
      createdAt: now,
      updatedAt: now,
    });

    const seededEvidenceId = 'ev-rsch-001';
    this.evidenceItems.set(seededEvidenceId, {
      id: seededEvidenceId,
      researchSubmissionId: seededSubmissionId,
      evidenceText: 'Technical specifications published in official diagnostic imaging circular section 4.2.',
      sourceUrl: 'synthetic://demo-registry/technical-bulletin-ct128.pdf',
      submittedBy: 'user-ops-researcher-001',
      submittedAt: now,
    });
  }

  reset(): void {
    this.submissions.clear();
    this.evidenceItems.clear();
    this.idCounter = 100;
    this.seed();
  }

  nextId(prefix: string): string {
    return `${prefix}-${++this.idCounter}`;
  }
}

export const defaultSyntheticRoleStore = new SyntheticOperationalRoleStore();
export const defaultSyntheticResearchStore = new SyntheticResearchStore();

// -----------------------------------------------------------------------------
// 2. Synthetic Operational Role Repository
// -----------------------------------------------------------------------------

export class SyntheticOperationalRoleRepository implements IOperationalRoleRepository {
  private store: SyntheticOperationalRoleStore;

  constructor(store: SyntheticOperationalRoleStore = defaultSyntheticRoleStore) {
    this.store = store;
  }

  async getUserRoles(userId: string): Promise<OperationalRole[]> {
    const roles: OperationalRole[] = [];
    for (const r of this.store.roles.values()) {
      if (r.userId === userId) {
        roles.push(r.role);
      }
    }
    return roles;
  }

  async hasRole(userId: string, role: OperationalRole): Promise<boolean> {
    return this.store.roles.has(`${userId}:${role}`);
  }

  async assignRole(userId: string, role: OperationalRole, assignedById: string): Promise<void> {
    const key = `${userId}:${role}`;
    if (this.store.roles.has(key)) return;

    const record: OperationalUserRole = {
      id: this.store.nextId(),
      userId,
      role,
      assignedById,
      assignedAt: new Date().toISOString(),
    };
    this.store.roles.set(key, record);
  }

  async revokeRole(userId: string, role: OperationalRole): Promise<void> {
    this.store.roles.delete(`${userId}:${role}`);
  }

  async listUsersByRole(role: OperationalRole): Promise<string[]> {
    const userIds = new Set<string>();
    for (const r of this.store.roles.values()) {
      if (r.role === role) {
        userIds.add(r.userId);
      }
    }
    return Array.from(userIds);
  }
}

// -----------------------------------------------------------------------------
// 3. Synthetic Research Repository
// -----------------------------------------------------------------------------

export class SyntheticResearchRepository implements IResearchRepository {
  private store: SyntheticResearchStore;

  constructor(store: SyntheticResearchStore = defaultSyntheticResearchStore) {
    this.store = store;
  }

  async createDraft(data: CreateResearchDraftDTO): Promise<ResearchSubmission> {
    const id = this.store.nextId('rsch');
    const now = new Date().toISOString();

    const submission: ResearchSubmission = {
      id,
      researcherId: data.researcherId,
      targetEntityType: data.targetEntityType,
      targetEntityId: data.targetEntityId ?? null,
      targetRevisionIdAtSubmission: data.targetRevisionIdAtSubmission ?? null,
      currentValueAtSubmission: data.currentValueAtSubmission ?? null,
      schemaVersion: data.schemaVersion || '1.0',
      stagedData: { ...data.stagedData },
      sourceCitation: data.sourceCitation.trim(),
      sourceType: data.sourceType,
      sourceUrl: data.sourceUrl?.trim() || undefined,
      status: 'DRAFT',
      createdAt: now,
      updatedAt: now,
    };

    this.store.submissions.set(id, submission);
    return { ...submission, evidenceItems: [] };
  }

  async updateDraft(
    id: string,
    data: UpdateResearchDraftDTO,
    researcherId: string
  ): Promise<ResearchSubmission> {
    const existing = this.store.submissions.get(id);
    if (!existing) {
      throw new Error(`Research submission not found with ID '${id}'.`);
    }
    if (existing.researcherId !== researcherId) {
      throw new Error('Forbidden: You can only edit research submissions you authored.');
    }
    if (existing.status !== 'DRAFT' && existing.status !== 'NEEDS_INFORMATION') {
      throw new Error(`Invalid State: Submissions in status '${existing.status}' cannot be edited.`);
    }

    const updated: ResearchSubmission = {
      ...existing,
      stagedData: data.stagedData ? { ...data.stagedData } : existing.stagedData,
      sourceCitation: data.sourceCitation?.trim() || existing.sourceCitation,
      sourceType: data.sourceType || existing.sourceType,
      sourceUrl: data.sourceUrl !== undefined ? data.sourceUrl?.trim() || undefined : existing.sourceUrl,
      updatedAt: new Date().toISOString(),
    };

    this.store.submissions.set(id, updated);
    return this.populateEvidence(updated);
  }

  async getById(id: string): Promise<ResearchSubmission | null> {
    const sub = this.store.submissions.get(id);
    if (!sub) return null;
    return this.populateEvidence(sub);
  }

  async listByResearcher(researcherId: string): Promise<ResearchSubmission[]> {
    const results: ResearchSubmission[] = [];
    for (const sub of this.store.submissions.values()) {
      if (sub.researcherId === researcherId) {
        results.push(this.populateEvidence(sub));
      }
    }
    return results.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async listQueue(filter?: {
    status?: ResearchRecordStatus;
    targetEntityType?: OperationalTargetEntityType;
  }): Promise<ResearchSubmission[]> {
    const results: ResearchSubmission[] = [];
    for (const sub of this.store.submissions.values()) {
      if (filter?.status && sub.status !== filter.status) continue;
      if (filter?.targetEntityType && sub.targetEntityType !== filter.targetEntityType) continue;
      results.push(this.populateEvidence(sub));
    }
    return results.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async appendEvidence(
    submissionId: string,
    evidence: AppendResearchEvidenceDTO
  ): Promise<ResearchEvidenceItem> {
    const sub = this.store.submissions.get(submissionId);
    if (!sub) {
      throw new Error(`Research submission not found with ID '${submissionId}'.`);
    }

    const id = this.store.nextId('ev-rsch');
    const item: ResearchEvidenceItem = {
      id,
      researchSubmissionId: submissionId,
      evidenceText: evidence.evidenceText.trim(),
      sourceUrl: evidence.sourceUrl?.trim() || undefined,
      submittedBy: evidence.submittedBy,
      submittedAt: new Date().toISOString(),
    };

    this.store.evidenceItems.set(id, item);
    return { ...item };
  }

  async listEvidence(submissionId: string): Promise<ResearchEvidenceItem[]> {
    const items: ResearchEvidenceItem[] = [];
    for (const ev of this.store.evidenceItems.values()) {
      if (ev.researchSubmissionId === submissionId) {
        items.push({ ...ev });
      }
    }
    return items.sort(
      (a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime()
    );
  }

  async updateStatus(
    id: string,
    status: ResearchRecordStatus,
    reviewerId?: string,
    notes?: string,
    resultingRevisionId?: string
  ): Promise<ResearchSubmission> {
    const sub = this.store.submissions.get(id);
    if (!sub) {
      throw new Error(`Research submission not found with ID '${id}'.`);
    }

    const now = new Date().toISOString();
    const updated: ResearchSubmission = {
      ...sub,
      status,
      reviewerId: reviewerId ?? sub.reviewerId,
      reviewerNotes: notes !== undefined ? notes : sub.reviewerNotes,
      resultingRevisionId: resultingRevisionId ?? sub.resultingRevisionId,
      submittedAt: status === 'SUBMITTED' ? now : sub.submittedAt,
      resolvedAt:
        status === 'PUBLISHED' || status === 'REJECTED' || status === 'UNABLE_TO_VERIFY'
          ? now
          : sub.resolvedAt,
      updatedAt: now,
    };

    this.store.submissions.set(id, updated);
    return this.populateEvidence(updated);
  }

  private populateEvidence(sub: ResearchSubmission): ResearchSubmission {
    const items: ResearchEvidenceItem[] = [];
    for (const ev of this.store.evidenceItems.values()) {
      if (ev.researchSubmissionId === sub.id) {
        items.push({ ...ev });
      }
    }
    items.sort(
      (a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime()
    );
    return {
      ...sub,
      evidenceItems: items,
    };
  }
}

// -----------------------------------------------------------------------------
// 4. Synthetic Operational Queue Repository
// -----------------------------------------------------------------------------

export class SyntheticOperationalQueueRepository implements IOperationalQueueRepository {
  private researchStore: SyntheticResearchStore;
  private dataRepo: SyntheticRepository;
  private portalStore: SyntheticPortalStore;

  constructor(
    researchStore: SyntheticResearchStore = defaultSyntheticResearchStore,
    dataRepo: SyntheticRepository = new SyntheticRepository(),
    portalStore: SyntheticPortalStore = defaultSyntheticPortalStore
  ) {
    this.researchStore = researchStore;
    this.dataRepo = dataRepo;
    this.portalStore = portalStore;
  }

  async getQueueCounts(): Promise<QueueCounts> {
    const portalStore = this.portalStore;

    // Count pending representations
    let representations = 0;
    for (const rep of portalStore.representatives.values()) {
      if (rep.status === 'REQUESTED' || rep.status === 'UNDER_REVIEW') {
        representations++;
      }
    }

    // Count pending proposals
    let proposals = 0;
    for (const prop of portalStore.proposals.values()) {
      if (prop.status === 'SUBMITTED' || prop.status === 'UNDER_REVIEW' || prop.status === 'NEEDS_INFORMATION') {
        proposals++;
      }
    }

    // Count pending corrections
    const correctionsList = await this.dataRepo.listPendingCorrections();
    const corrections = correctionsList.length;

    // Count pending research
    let research = 0;
    for (const sub of this.researchStore.submissions.values()) {
      if (sub.status === 'SUBMITTED' || sub.status === 'UNDER_REVIEW' || sub.status === 'NEEDS_INFORMATION' || sub.status === 'APPROVED') {
        research++;
      }
    }

    // Count sources pending verification
    let sources = 0;
    const allSources = await this.dataRepo.listSources();
    for (const src of allSources) {
      if (src.verificationState === 'PENDING_VERIFICATION') {
        sources++;
      }
    }

    return {
      representations,
      proposals,
      corrections,
      research,
      sources,
    };
  }

  async listRecentAuditLogs(limit = 20): Promise<AuditLogEntry[]> {
    const allLogs = await this.dataRepo.getAuditTrail();
    return allLogs
      .slice()
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit)
      .map((entry) => ({ ...entry }));
  }
}

export const syntheticOperationalRoleRepository = new SyntheticOperationalRoleRepository();
export const syntheticResearchRepository = new SyntheticResearchRepository();
export const syntheticOperationalQueueRepository = new SyntheticOperationalQueueRepository();
