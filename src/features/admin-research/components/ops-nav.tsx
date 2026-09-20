'use client';

/**
 * MEDIMESH INDIA 2.0 — Operations Navigation
 *
 * Phase 09: Admin + Research Operations
 *
 * Secondary tab navigation for operational workspaces:
 * - Role-tailored routes.
 * - Highlights active route.
 */

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import type { OperationalRole } from '../domain/index.ts';

export interface OpsNavProps {
  activeRole?: OperationalRole | null;
  className?: string;
}

export function OpsNav({ activeRole = 'REVIEWER', className }: OpsNavProps) {
  const pathname = usePathname();

  const links = [
    {
      label: 'Overview',
      href: '/ops',
      exact: true,
      roles: ['ADMIN', 'REVIEWER', 'RESEARCHER'],
    },
    {
      label: 'Research Staging',
      href: '/ops/research',
      exact: false,
      roles: ['ADMIN', 'RESEARCHER'],
    },
    {
      label: 'Bulk Import',
      href: '/ops/imports',
      exact: false,
      roles: ['ADMIN', 'REVIEWER', 'RESEARCHER'],
    },
    {
      label: 'Review Queues',
      href: '/ops/review',
      exact: false,
      roles: ['ADMIN', 'REVIEWER'],
    },
    {
      label: 'Sources & Provenance',
      href: '/ops/review/sources',
      exact: true,
      roles: ['ADMIN', 'REVIEWER'],
    },
    {
      label: 'Universal Audit',
      href: '/ops/audit',
      exact: true,
      roles: ['ADMIN', 'REVIEWER'],
    },
    {
      label: 'User Roles',
      href: '/ops/users',
      exact: true,
      roles: ['ADMIN'],
    },
  ];

  const visibleLinks = links.filter((link) => {
    if (!activeRole) return link.href === '/ops';
    return link.roles.includes(activeRole);
  });

  return (
    <nav className={cn('bg-[var(--color-surface-elevated)] border-b border-[var(--color-border-default)]', className)}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex gap-2 sm:gap-6 overflow-x-auto py-2">
          {visibleLinks.map((link) => {
            const isActive = link.exact
              ? pathname === link.href
              : pathname.startsWith(link.href);

            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors',
                  isActive
                    ? 'bg-teal-50 text-teal-800 border border-teal-200 font-semibold'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-sunken)]'
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
