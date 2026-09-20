/**
 * MEDIMESH INDIA 2.0 — Row Normalization Service
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Deterministic normalization of mapped cell values:
 * - Trims whitespace and normalizes empty strings to null.
 * - Parses boolean representations (true/false, yes/no, 1/0).
 * - Sanitizes numeric quantities (removes Indian Rupee symbols, commas, decimals).
 * - Standardizes dates to ISO 8601 (YYYY-MM-DD).
 * - Normalizes known statutory enums (uppercase category, ownership type).
 * - Strictly NEVER fabricates or silently infers missing healthcare information.
 */

import type { ImportSchema } from '../domain/types.ts';

export class RowNormalizationService {
  /**
   * Normalizes a single row's mapped fields according to schema column definitions.
   */
  static normalizeRow(
    mappedData: Record<string, unknown>,
    schema: ImportSchema
  ): Record<string, unknown> {
    const normalized: Record<string, unknown> = {};

    const colDefMap = new Map(schema.columns.map((c) => [c.canonicalName, c]));

    for (const [field, rawValue] of Object.entries(mappedData)) {
      const colDef = colDefMap.get(field);

      if (rawValue === undefined || rawValue === null) {
        continue;
      }

      const strVal = String(rawValue).trim();
      if (strVal === '') {
        continue; // Treat empty values as absent
      }

      if (!colDef) {
        // Unknown field: pass trimmed string
        normalized[field] = strVal;
        continue;
      }

      switch (colDef.type) {
        case 'string':
          normalized[field] = this.normalizeString(strVal, field);
          break;
        case 'number':
          normalized[field] = this.normalizeNumber(strVal);
          break;
        case 'boolean':
          normalized[field] = this.normalizeBoolean(strVal);
          break;
        case 'date':
          normalized[field] = this.normalizeDate(strVal);
          break;
        default:
          normalized[field] = strVal;
      }
    }

    return normalized;
  }

  /**
   * Normalizes strings, preserving standard phone numbers and uppercase enums.
   */
  private static normalizeString(value: string, field: string): string {
    const trimmed = value.trim();

    // Uppercase for categorical enums
    if (field === 'category' || field === 'ownershipType' || field === 'hospitalType' || field === 'traumaCapability' || field === 'unit') {
      return trimmed.toUpperCase().replace(/\s+/g, '_');
    }

    // Standardize Indian phone numbers (strip spaces, dashes)
    if (field.includes('Phone')) {
      return trimmed.replace(/[^\d+]/g, '');
    }

    // Standardize PIN codes (digits only)
    if (field === 'location.postalCode') {
      return trimmed.replace(/[^\d]/g, '');
    }

    return trimmed;
  }

  /**
   * Parses numeric strings, removing Indian rupee symbols (₹, Rs), commas, and spaces.
   */
  private static normalizeNumber(value: string): number | string {
    const cleaned = value.replace(/[₹\s,]|Rs\.?|INR/gi, '');
    const num = Number(cleaned);
    if (!isNaN(num) && cleaned !== '') {
      return num;
    }
    return value; // Return raw value if parsing fails so validator can flag it with exact error
  }

  /**
   * Parses boolean values safely.
   */
  private static normalizeBoolean(value: string): boolean | string {
    const lower = value.toLowerCase().trim();
    if (['true', 'yes', 'y', '1', 'operational', 'active'].includes(lower)) {
      return true;
    }
    if (['false', 'no', 'n', '0', 'closed', 'inactive'].includes(lower)) {
      return false;
    }
    return value; // Return raw value if ambiguous so validator can flag it
  }

  /**
   * Standardizes dates into ISO 8601 YYYY-MM-DD format.
   */
  private static normalizeDate(value: string): string {
    const trimmed = value.trim();

    // Already YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }

    // Format DD/MM/YYYY or DD-MM-YYYY
    const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dmyMatch) {
      const day = dmyMatch[1].padStart(2, '0');
      const month = dmyMatch[2].padStart(2, '0');
      const year = dmyMatch[3];
      return `${year}-${month}-${day}`;
    }

    // Attempt Date parse
    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString().split('T')[0];
    }

    return trimmed;
  }
}
