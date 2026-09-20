'use client';

/**
 * MEDIMESH INDIA 2.0 — Column Mapping Card Component
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Visual representation of deterministic header-to-schema field mapping:
 * - Shows source header -> target Medimesh schema field.
 * - Confidence badges (EXACT, ALIAS, CUSTOM, UNMAPPED).
 * - Interactive mapping selector.
 * - Highlights missing required fields.
 */

import React from 'react';
import { cn } from '@/lib/utils';
import type { ImportSchema, ColumnMapping } from '../domain/types.ts';

export interface ColumnMappingCardProps {
  schema: ImportSchema;
  mappings: ColumnMapping[];
  onMappingChange: (sourceHeader: string, newTargetField: string | null) => void;
  className?: string;
}

export function ColumnMappingCard({
  schema,
  mappings,
  onMappingChange,
  className,
}: ColumnMappingCardProps) {
  const mappedTargetFields = new Set(
    mappings.map((m) => m.targetField).filter((f): f is string => Boolean(f))
  );

  const missingRequired = schema.columns.filter(
    (col) => col.required && !mappedTargetFields.has(col.canonicalName)
  );

  return (
    <div className={cn('bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-6 space-y-4', className)}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--color-border-default)] pb-4">
        <div>
          <h3 className="text-base font-semibold text-[var(--color-text-primary)]">
            Deterministic Column Mapping
          </h3>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Verify canonical field alignments for target entity: <strong className="text-primary">{schema.targetEntityType}</strong>
          </p>
        </div>
        <span className="text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary font-medium self-start sm:self-center">
          Schema v{schema.version}
        </span>
      </div>

      {missingRequired.length > 0 && (
        <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg text-xs text-amber-700 dark:text-amber-400">
          <strong>Warning: Missing Required Fields:</strong>{' '}
          {missingRequired.map((col) => `${col.label} (${col.canonicalName})`).join(', ')}.
          Please map source headers to these fields before submitting.
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--color-border-default)] text-[var(--color-text-secondary)]">
              <th className="pb-2 font-medium">Source Header</th>
              <th className="pb-2 font-medium"></th>
              <th className="pb-2 font-medium">Medimesh Schema Field</th>
              <th className="pb-2 font-medium">Match Confidence</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border-default)]/40">
            {mappings.map((mapping) => (
              <tr key={mapping.sourceHeader} className="hover:bg-slate-500/5 transition-colors">
                  <td className="py-2.5 font-mono text-[var(--color-text-primary)] font-medium">
                    {mapping.sourceHeader}
                  </td>
                  <td className="py-2.5 text-[var(--color-text-secondary)] px-2">→</td>
                  <td className="py-2.5">
                    <select
                      value={mapping.targetField || ''}
                      onChange={(e) => {
                        const val = e.target.value === '' ? null : e.target.value;
                        onMappingChange(mapping.sourceHeader, val);
                      }}
                      className="bg-[var(--color-surface)] border border-[var(--color-border-default)] rounded px-2 py-1 text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-primary"
                    >
                      <option value="">(Do Not Import / Ignore)</option>
                      {schema.columns.map((col) => (
                        <option key={col.canonicalName} value={col.canonicalName}>
                          {col.label} {col.required ? '*' : ''} ({col.canonicalName})
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5">
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded text-[11px] font-medium inline-block',
                        mapping.confidence === 'EXACT' && 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
                        mapping.confidence === 'ALIAS' && 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
                        mapping.confidence === 'CUSTOM' && 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
                        mapping.confidence === 'UNMAPPED' && 'bg-slate-500/10 text-slate-500'
                      )}
                    >
                      {mapping.confidence}
                    </span>
                  </td>
                </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
