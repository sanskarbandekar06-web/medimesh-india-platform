'use client';

/**
 * MEDIMESH INDIA 2.0 — Operational Role Management
 *
 * Phase 09: Admin + Research Operations
 */

import React, { useState } from 'react';
import Link from 'next/link';
import { useOpsRole } from '../ops-context';
import { operationalAuthService } from '@/features/admin-research/services/operational-auth-service.ts';
import { defaultSyntheticRoleStore } from '@/features/admin-research/repositories/synthetic-admin-repository.ts';
import type { OperationalRole, OperationalUserRole } from '@/features/admin-research/domain/index.ts';

export default function OperationalUsersPage() {
  const { activeRole, activeUserId } = useOpsRole();
  const [roles, setRoles] = useState<OperationalUserRole[]>(() =>
    Array.from(defaultSyntheticRoleStore.roles.values())
  );
  const [newUserId, setNewUserId] = useState('');
  const [newRole, setNewRole] = useState<OperationalRole>('REVIEWER');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadRoles = () => {
    const list = Array.from(defaultSyntheticRoleStore.roles.values());
    setRoles(list);
  };

  if (activeRole !== 'ADMIN') {
    return (
      <div className="p-8 text-center bg-rose-50 border border-rose-200 rounded-xl space-y-3">
        <h2 className="text-base font-bold text-rose-900">Administrator Authorization Required</h2>
        <p className="text-xs text-rose-800">
          Managing operational role assignments is strictly restricted to the <code>ADMIN</code> role.
        </p>
      </div>
    );
  }

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserId.trim()) return;
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      await operationalAuthService.assignRole(newUserId.trim(), newRole, activeUserId);
      setSuccess(`Role ${newRole} assigned to ${newUserId.trim()}.`);
      setNewUserId('');
      loadRoles();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async (targetUserId: string, targetRole: OperationalRole) => {
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      await operationalAuthService.revokeRole(targetUserId, targetRole, activeUserId);
      setSuccess(`Role ${targetRole} revoked from ${targetUserId}.`);
      loadRoles();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="border-b border-[var(--color-border-default)] pb-4">
        <Link href="/ops" className="text-xs text-teal-700 hover:underline font-medium inline-block mb-1">
          ← Back to Operations Gateway
        </Link>
        <h1 className="text-xl font-bold text-[var(--color-text-primary)]">
          Operational Role Management
        </h1>
        <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
          Admin: <strong className="font-mono text-purple-800">{activeUserId}</strong> • Assign and revoke operational credentials with auditable authorization.
        </p>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-xl text-xs text-rose-900 font-medium">
          {error}
        </div>
      )}

      {success && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-900 font-medium">
          {success}
        </div>
      )}

      {/* Role Policy Notice */}
      <div className="p-3.5 bg-purple-50/70 border border-purple-200 rounded-xl text-xs text-purple-950 space-y-1">
        <strong>Strict Operational Role Invariants:</strong>
        <p className="leading-relaxed">
          Roles are never inferred from email domains or heuristics. Revocations take effect immediately on subsequent requests.
          All role modifications generate immutable <code>OPERATIONAL_ROLE_ASSIGNED</code> and <code>OPERATIONAL_ROLE_REVOKED</code> audit entries.
        </p>
      </div>

      {/* Assign Role Form */}
      <form onSubmit={handleAssign} className="p-5 bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl space-y-3 text-xs">
        <h3 className="font-bold text-sm text-[var(--color-text-primary)]">
          Grant Operational Role
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)] mb-1">
              User ID *
            </label>
            <input
              type="text"
              value={newUserId}
              onChange={(e) => setNewUserId(e.target.value)}
              placeholder="e.g., user-ops-reviewer-002"
              required
              className="w-full p-2 border border-[var(--color-border-default)] rounded-md font-mono text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)] mb-1">
              Operational Role *
            </label>
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as OperationalRole)}
              className="w-full p-2 border border-[var(--color-border-default)] rounded-md text-xs font-semibold"
            >
              <option value="REVIEWER">REVIEWER (Queue triage & publication)</option>
              <option value="RESEARCHER">RESEARCHER (Staging & drafting)</option>
              <option value="ADMIN">ADMIN (Full operational governance)</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2 px-4 rounded-md font-bold text-white bg-purple-700 hover:bg-purple-800 transition-colors shadow-xs"
            >
              {loading ? 'Assigning...' : 'Assign Role ✓'}
            </button>
          </div>
        </div>
      </form>

      {/* Current Operational Roles Table */}
      <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-5 space-y-3 text-xs">
        <h3 className="font-bold text-sm text-[var(--color-text-primary)]">
          Active Role Assignments ({roles.length})
        </h3>

        <div className="divide-y divide-[var(--color-border-default)] border border-[var(--color-border-default)] rounded-lg overflow-hidden">
          <div className="grid grid-cols-12 bg-[var(--color-surface-sunken)] p-2.5 font-semibold text-[var(--color-text-secondary)] text-[11px]">
            <div className="col-span-4">User ID</div>
            <div className="col-span-3">Role</div>
            <div className="col-span-3">Assigned By</div>
            <div className="col-span-2 text-right">Actions</div>
          </div>

          {roles.map((r) => (
            <div key={r.id || `${r.userId}:${r.role}`} className="grid grid-cols-12 p-2.5 items-center gap-2">
              <div className="col-span-4 font-mono font-medium text-[var(--color-text-primary)]">
                {r.userId}
              </div>
              <div className="col-span-3">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                  r.role === 'ADMIN' ? 'bg-purple-100 text-purple-800 border-purple-300' :
                  r.role === 'REVIEWER' ? 'bg-blue-100 text-blue-800 border-blue-300' :
                  'bg-emerald-100 text-emerald-800 border-emerald-300'
                }`}>
                  {r.role}
                </span>
              </div>
              <div className="col-span-3 font-mono text-[11px] text-[var(--color-text-muted)]">
                {r.assignedById}
              </div>
              <div className="col-span-2 text-right">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleRevoke(r.userId, r.role)}
                  className="px-2 py-1 rounded text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors"
                >
                  Revoke
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
