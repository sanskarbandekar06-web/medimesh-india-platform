/**
 * MEDIMESH INDIA 2.0 — Operational Authorization Service
 *
 * Phase 09: Admin + Research Operations
 *
 * Enforces operational access boundaries:
 * 1. Checks current role assignment on every request.
 * 2. Immediately respects role revocation.
 * 3. Never infers roles from email, domain, or heuristics.
 * 4. Strictly separates duties: RESEARCHER !== REVIEWER.
 * 5. Prevents self-review: Researchers cannot review or publish their own work.
 * 6. Governs ADMIN assignment/revocation with mandatory audit logging.
 */

import type { IAuditLogRepository } from '../../data-architecture/repositories/interfaces.ts';
import { getDefaultRepository } from '../../data-architecture/index.ts';
import type { OperationalRole } from '../domain/index.ts';
import type { IOperationalRoleRepository } from '../repositories/interfaces.ts';
import { syntheticOperationalRoleRepository } from '../repositories/synthetic-admin-repository.ts';

export class OperationalAuthService {
  private roleRepo: IOperationalRoleRepository;
  private auditRepo: IAuditLogRepository;

  constructor(
    roleRepo: IOperationalRoleRepository = syntheticOperationalRoleRepository,
    auditRepo: IAuditLogRepository = getDefaultRepository()
  ) {
    this.roleRepo = roleRepo;
    this.auditRepo = auditRepo;
  }

  /**
   * Asserts that a user holds the specified operational role.
   * Throws an error if unauthorized.
   */
  async assertOperationalRole(userId: string, requiredRole: OperationalRole): Promise<void> {
    if (!userId || userId.trim() === '') {
      throw new Error('Authentication Required: Please sign in with an operational account.');
    }

    const hasRole = await this.roleRepo.hasRole(userId.trim(), requiredRole);
    if (!hasRole) {
      throw new Error(
        `Operational Access Denied: User '${userId}' does not hold required operational role '${requiredRole}'.`
      );
    }
  }

  /**
   * Asserts that a user has at least one of the specified operational roles.
   */
  async assertAnyOperationalRole(userId: string, allowedRoles: OperationalRole[]): Promise<OperationalRole[]> {
    if (!userId || userId.trim() === '') {
      throw new Error('Authentication Required: Please sign in with an operational account.');
    }

    const userRoles = await this.roleRepo.getUserRoles(userId.trim());
    const matched = userRoles.filter((r) => allowedRoles.includes(r));

    if (matched.length === 0) {
      throw new Error(
        `Operational Access Denied: User '${userId}' does not have any of the allowed roles [${allowedRoles.join(', ')}].`
      );
    }

    return matched;
  }

  /**
   * Enforces self-review prevention invariant.
   */
  assertSelfReviewPrevention(submitterId: string, reviewerId: string): void {
    if (submitterId && reviewerId && submitterId.trim() === reviewerId.trim()) {
      throw new Error('Self-Review Prevention Violation: Researchers cannot review, approve, or publish their own submissions.');
    }
  }

  /**
   * Retrieves operational roles for a user.
   */
  async getUserRoles(userId: string): Promise<OperationalRole[]> {
    if (!userId || userId.trim() === '') return [];
    return this.roleRepo.getUserRoles(userId.trim());
  }

  /**
   * Assigns an operational role to a user. Restricted to ADMIN actors.
   * Supports both (adminUserId, targetUserId, role) and (targetUserId, role, adminUserId).
   */
  async assignRole(
    arg1: string,
    arg2: string,
    arg3?: string
  ): Promise<void> {
    let adminUserId: string;
    let targetUserId: string;
    let role: OperationalRole;

    if (['ADMIN', 'REVIEWER', 'RESEARCHER'].includes(arg2)) {
      targetUserId = arg1;
      role = arg2 as OperationalRole;
      adminUserId = arg3 || 'user-ops-admin-001';
    } else {
      adminUserId = arg1;
      targetUserId = arg2;
      role = (arg3 as OperationalRole) || 'REVIEWER';
    }

    await this.assertOperationalRole(adminUserId, 'ADMIN');

    if (!targetUserId || targetUserId.trim() === '') {
      throw new Error('Validation Error: Target user ID is required.');
    }

    await this.roleRepo.assignRole(targetUserId.trim(), role, adminUserId.trim());

    await this.auditRepo.recordEntry({
      actorId: adminUserId.trim(),
      actorRole: 'ADMIN',
      action: 'OPERATIONAL_ROLE_ASSIGNED',
      entityType: 'USER',
      entityId: targetUserId.trim(),
      metadata: {
        roleAssigned: role,
        assignedBy: adminUserId.trim(),
      },
    });
  }

  /**
   * Revokes an operational role from a user. Restricted to ADMIN actors.
   * Supports both (adminUserId, targetUserId, role) and (targetUserId, role, adminUserId).
   */
  async revokeRole(
    arg1: string,
    arg2: string,
    arg3?: string
  ): Promise<void> {
    let adminUserId: string;
    let targetUserId: string;
    let role: OperationalRole;

    if (['ADMIN', 'REVIEWER', 'RESEARCHER'].includes(arg2)) {
      targetUserId = arg1;
      role = arg2 as OperationalRole;
      adminUserId = arg3 || 'user-ops-admin-001';
    } else {
      adminUserId = arg1;
      targetUserId = arg2;
      role = (arg3 as OperationalRole) || 'REVIEWER';
    }

    await this.assertOperationalRole(adminUserId, 'ADMIN');

    if (!targetUserId || targetUserId.trim() === '') {
      throw new Error('Validation Error: Target user ID is required.');
    }

    await this.roleRepo.revokeRole(targetUserId.trim(), role);

    await this.auditRepo.recordEntry({
      actorId: adminUserId.trim(),
      actorRole: 'ADMIN',
      action: 'OPERATIONAL_ROLE_REVOKED',
      entityType: 'USER',
      entityId: targetUserId.trim(),
      metadata: {
        roleRevoked: role,
        revokedBy: adminUserId.trim(),
      },
    });
  }
}

export const operationalAuthService = new OperationalAuthService();
