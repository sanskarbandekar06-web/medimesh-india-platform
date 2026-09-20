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
   * Standardizes dates into ISO 8601 YYYY-MM-DD format with strict calendar validation.
   */
  static normalizeDate(value: string | number): string {
    const trimmed = String(value).trim();

    // Already YYYY-MM-DD
    const ymdMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (ymdMatch) {
      const year = parseInt(ymdMatch[1], 10);
      const month = parseInt(ymdMatch[2], 10);
      const day = parseInt(ymdMatch[3], 10);
      if (month < 1 || month > 12 || day < 1 || day > 31) return trimmed;
      const utcDate = new Date(Date.UTC(year, month - 1, day));
      if (
        utcDate.getUTCFullYear() !== year ||
        utcDate.getUTCMonth() !== month - 1 ||
        utcDate.getUTCDate() !== day
      ) {
        return trimmed;
      }
      return trimmed;
    }

    // Format DD/MM/YYYY or DD-MM-YYYY
    const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dmyMatch) {
      const day = parseInt(dmyMatch[1], 10);
      const month = parseInt(dmyMatch[2], 10);
      const year = parseInt(dmyMatch[3], 10);

      // Inverted month/day (e.g. 12/31/2025) or impossible ranges
      if (month < 1 || month > 12 || day < 1 || day > 31) {
        return trimmed;
      }

      // Check real calendar day validity (e.g. leap years, 31 Feb)
      const utcDate = new Date(Date.UTC(year, month - 1, day));
      if (
        utcDate.getUTCFullYear() !== year ||
        utcDate.getUTCMonth() !== month - 1 ||
        utcDate.getUTCDate() !== day
      ) {
        return trimmed;
      }

      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }

    // Support Excel numeric serial date (e.g. 45231)
    const serialNum = Number(trimmed);
    if (!isNaN(serialNum) && serialNum >= 10000 && serialNum <= 70000 && Number.isInteger(serialNum)) {
      const utcDays = Math.floor(serialNum - 25569);
      const date = new Date(utcDays * 86400 * 1000);
      if (!isNaN(date.getTime())) {
        return date.toISOString().split('T')[0];
      }
    }

    return trimmed;
  }
}
