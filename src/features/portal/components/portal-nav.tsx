'use client';

/**
 * MEDIMESH INDIA 2.0 — Hospital Portal Navigation
 *
 * Phase 08: Hospital Portal
 *
 * Secondary tab navigation for facility workspaces.
 */

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

export interface PortalNavProps {
  slug: string;
  className?: string;
}

export function PortalNav({ slug, className }: PortalNavProps) {
  const pathname = usePathname();

  const links = [
    {
      label: 'Facility Overview',
      href: `/portal/facilities/${slug}`,
      exact: true,
    },
    {
      label: 'Propose Change',
      href: `/portal/facilities/${slug}/propose`,
      exact: false,
    },
    {
      label: 'Change Proposals',
      href: `/portal/facilities/${slug}/changes`,
      exact: false,
    },
    {
      label: 'Institutional Access',
      href: '/portal/access',
      exact: true,
    },
  ];

  return (
    <nav className={cn('bg-[var(--color-surface-elevated)] border-b border-[var(--color-border-default)]', className)}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex gap-2 sm:gap-6 overflow-x-auto py-2">
          {links.map((link) => {
            const isActive = link.exact
              ? pathname === link.href
              : pathname.startsWith(link.href);

            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'px-3 py-2 text-sm font-medium rounded-md whitespace-nowrap transition-colors',
                  isActive
                    ? 'bg-[var(--color-primary-subtle,#e6fffa)] text-teal-900 border border-teal-200'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-container)]'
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
