/**
 * MEDIMESH INDIA 2.0 — Formula Injection Sanitizer
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Enforces defense against CSV/Excel Command Injection (Formula Injection / DDE).
 * Leading characters such as '=', '+', '-', '@', '\t', '\r' are sanitized or neutralized
 * so imported healthcare data cannot execute commands when exported or processed.
 */

export const FORMULA_PREFIX_CHARS = ['=', '+', '-', '@', '\t', '\r'];

export class FormulaSanitizer {
  /**
   * Detects whether a string begins with a formula trigger character.
   */
  static isDangerousFormula(value: unknown): boolean {
    if (typeof value !== 'string') return false;
    const trimmed = value.trim();
    if (trimmed.length === 0) return false;
    // Note: A standalone negative number (e.g. -500 or -0.5) is numeric, not formula injection.
    if (trimmed.startsWith('-') || trimmed.startsWith('+')) {
      return isNaN(Number(trimmed));
    }
    return FORMULA_PREFIX_CHARS.some((prefix) => trimmed.startsWith(prefix));
  }

  /**
   * Sanitizes a cell value by prefixing dangerous characters with an apostrophe
   * or stripping dangerous formula invocations.
   */
  static sanitizeCellValue(value: unknown): unknown {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    if (this.isDangerousFormula(trimmed)) {
      // Prefix with single quote to force spreadsheet programs to treat as text literal
      return `'${trimmed}`;
    }
    return value;
  }

  /**
   * Sanitizes all string values within an object payload.
   */
  static sanitizeRecord(record: Record<string, unknown>): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(record)) {
      if (typeof val === 'string') {
        result[key] = this.sanitizeCellValue(val);
      } else if (val && typeof val === 'object' && !Array.isArray(val)) {
        result[key] = this.sanitizeRecord(val as Record<string, unknown>);
      } else {
        result[key] = val;
      }
    }
    return result;
  }
}
