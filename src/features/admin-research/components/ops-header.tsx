'use client';

/**
 * MEDIMESH INDIA 2.0 — Operations Workspace Header
 *
 * Phase 09: Admin + Research Operations
 *
 * Displays:
 * - Centralized Ops Header with active operational role badge.
 * - Prominent synthetic demo banner.
 * - Dynamic role switcher for local development and demonstration.
 * - Strict operational boundaries disclosure.
 */

import React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import type { OperationalRole } from '../domain/index.ts';

export interface OpsHeaderProps {
  activeRole?: OperationalRole | null;
  activeUserId?: string | null;
  onRoleChange?: (role: OperationalRole | null) => void;
  className?: string;
}

export function OpsHeader({
  activeRole = 'REVIEWER',
  activeUserId = 'user-ops-reviewer-001',
  onRoleChange,
  className,
}: OpsHeaderProps) {
  const getRoleBadge = (role: OperationalRole | null) => {
    switch (role) {
      case 'ADMIN':
        return 'bg-purple-100 text-purple-800 border-purple-300';
      case 'REVIEWER':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'RESEARCHER':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-300';
    }
  };

  return (
    <header className={cn('bg-[var(--color-surface-elevated)] border-b border-[var(--color-border-default)]', className)}>
      {/* Synthetic Demo Banner */}
      <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex items-center justify-between">
        <div className="flex items-center gap-2 max-w-7xl mx-auto w-full">
          <span className="font-bold uppercase tracking-wider text-[10px] bg-amber-200 text-amber-950 px-1.5 py-0.5 rounded">
            Ops Demo
          </span>
          <span>
            <strong>Synthetic Operational Environment:</strong> Role-governed staging, review queues, and controlled publication engine. All records and entities are synthetic demo models.
          </span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link
                href="/ops"
                className="text-lg font-bold tracking-tight text-[var(--color-text-primary)] hover:text-teal-700 transition-colors"
              >
                MEDIMESH Operations
              </Link>
              <span className="text-xs text-[var(--color-text-muted)] font-mono">v2.0 (Phase 09)</span>
              {activeRole ? (
                <span
                  className={cn(
                    'text-xs font-semibold px-2 py-0.5 rounded border inline-flex items-center gap-1',
                    getRoleBadge(activeRole)
                  )}
                >
                  {activeRole} ({activeUserId})
                </span>
              ) : (
                <span className="text-xs font-semibold px-2 py-0.5 rounded border bg-rose-50 text-rose-700 border-rose-200">
                  UNAUTHORIZED / GUEST
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Centralized Internal Governance • Staging & Review Queues • Controlled Publication Boundary
            </p>
          </div>

          {/* Development Role Switcher */}
          <div className="flex items-center gap-2 bg-[var(--color-surface-sunken)] p-1.5 rounded-lg border border-[var(--color-border-default)] text-xs">
            <span className="text-[var(--color-text-muted)] font-medium pl-1">Demo Role:</span>
            <button
              type="button"
              onClick={() => onRoleChange?.('ADMIN')}
              className={cn(
                'px-2.5 py-1 rounded font-medium transition-all',
                activeRole === 'ADMIN'
                  ? 'bg-purple-700 text-white shadow-xs'
                  : 'text-[var(--color-text-secondary)] hover:bg-white hover:text-black'
              )}
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => onRoleChange?.('REVIEWER')}
              className={cn(
                'px-2.5 py-1 rounded font-medium transition-all',
                activeRole === 'REVIEWER'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-[var(--color-text-secondary)] hover:bg-white hover:text-black'
              )}
            >
              Reviewer
            </button>
            <button
              type="button"
              onClick={() => onRoleChange?.('RESEARCHER')}
              className={cn(
                'px-2.5 py-1 rounded font-medium transition-all',
                activeRole === 'RESEARCHER'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-[var(--color-text-secondary)] hover:bg-white hover:text-black'
              )}
            >
              Researcher
            </button>
            <button
              type="button"
              onClick={() => onRoleChange?.(null)}
              className={cn(
                'px-2 py-1 rounded font-medium transition-all',
                activeRole === null
                  ? 'bg-rose-700 text-white shadow-xs'
                  : 'text-[var(--color-text-secondary)] hover:bg-white hover:text-black'
              )}
            >
              Guest
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
