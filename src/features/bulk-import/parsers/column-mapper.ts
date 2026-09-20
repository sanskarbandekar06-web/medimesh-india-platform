/**
 * MEDIMESH INDIA 2.0 — Deterministic Column Mapper
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Maps raw spreadsheet headers to canonical MEDIMESH schema fields deterministically:
 * - Exact canonical name matching (case-insensitive, whitespace-trimmed).
 * - Controlled alias dictionary resolution.
 * - Explicit user mapping overrides.
 * - Rejects ambiguous duplicate mappings.
 * - Flags unmapped columns and reports missing required schema fields.
 */

import type { ImportSchema, ColumnMapping } from '../domain/types.ts';

export interface ColumnMappingResolution {
  mappings: ColumnMapping[];
  mappedFields: Map<string, string>; // targetField -> sourceHeader
  unmappedHeaders: string[];
  missingRequiredFields: string[];
  ambiguousMappings: string[];
}

export class ColumnMapper {
  /**
   * Resolves raw source headers against an import schema.
   */
  static resolve(
    sourceHeaders: string[],
    schema: ImportSchema,
    customOverrides?: Record<string, string>
  ): ColumnMappingResolution {
    const mappings: ColumnMapping[] = [];
    const mappedFields = new Map<string, string>(); // targetField -> sourceHeader
    const unmappedHeaders: string[] = [];
    const ambiguousMappings: string[] = [];

    // Map of normalized search terms to canonical schema field
    const termToField = new Map<string, string>();

    for (const col of schema.columns) {
      // Canonical name
      termToField.set(this.normalize(col.canonicalName), col.canonicalName);
      // Aliases
      for (const alias of col.aliases) {
        termToField.set(this.normalize(alias), col.canonicalName);
      }
    }

    for (const rawHeader of sourceHeaders) {
      const trimmed = rawHeader.trim();
      const norm = this.normalize(trimmed);

      // Check user custom override first
      if (customOverrides && customOverrides[trimmed]) {
        const customTarget = customOverrides[trimmed];
        if (mappedFields.has(customTarget)) {
          ambiguousMappings.push(
            `Field '${customTarget}' is mapped to multiple source headers ('${mappedFields.get(customTarget)}' and '${trimmed}').`
          );
        }
        mappedFields.set(customTarget, trimmed);
        mappings.push({
          sourceHeader: trimmed,
          targetField: customTarget,
          confidence: 'CUSTOM',
        });
        continue;
      }

      // Check canonical exact match
      const exactCol = schema.columns.find((c) => this.normalize(c.canonicalName) === norm);
      if (exactCol) {
        const target = exactCol.canonicalName;
        if (mappedFields.has(target)) {
          ambiguousMappings.push(
            `Field '${target}' is mapped to multiple source headers ('${mappedFields.get(target)}' and '${trimmed}').`
          );
        }
        mappedFields.set(target, trimmed);
        mappings.push({
          sourceHeader: trimmed,
          targetField: target,
          confidence: 'EXACT',
        });
        continue;
      }

      // Check alias dictionary
      const aliasTarget = termToField.get(norm);
      if (aliasTarget) {
        if (mappedFields.has(aliasTarget)) {
          ambiguousMappings.push(
            `Field '${aliasTarget}' is mapped to multiple source headers ('${mappedFields.get(aliasTarget)}' and '${trimmed}').`
          );
        }
        mappedFields.set(aliasTarget, trimmed);
        mappings.push({
          sourceHeader: trimmed,
          targetField: aliasTarget,
          confidence: 'ALIAS',
        });
        continue;
      }

      // Unmapped
      unmappedHeaders.push(trimmed);
      mappings.push({
        sourceHeader: trimmed,
        targetField: null,
        confidence: 'UNMAPPED',
      });
    }

    // Identify missing required schema fields
    const missingRequiredFields: string[] = [];
    for (const col of schema.columns) {
      if (col.required && !mappedFields.has(col.canonicalName)) {
        missingRequiredFields.push(col.canonicalName);
      }
    }

    return {
      mappings,
      mappedFields,
      unmappedHeaders,
      missingRequiredFields,
      ambiguousMappings,
    };
  }

  /**
   * Transforms a raw row record using the resolved column mapping.
   */
  static applyMapping(
    rawRow: Record<string, string>,
    mappings: ColumnMapping[]
  ): Record<string, unknown> {
    const mapped: Record<string, unknown> = {};

    for (const m of mappings) {
      if (!m.targetField) continue;
      const val = rawRow[m.sourceHeader];
      if (val !== undefined) {
        mapped[m.targetField] = val;
      }
    }

    return mapped;
  }

  private static normalize(term: string): string {
    return term.toLowerCase().replace(/[^a-z0-9]/g, '');
  }
}
