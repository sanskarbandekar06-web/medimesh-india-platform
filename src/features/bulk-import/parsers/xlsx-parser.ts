/**
 * MEDIMESH INDIA 2.0 — Safe XLSX Workbook Parser
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Safe Open Packaging Conventions (OPC) XLSX reader using `fflate`:
 * 1. Safely decompresses ZIP container without external heavy binaries or CVE vulnerabilities.
 * 2. Enumerates worksheet names from xl/workbook.xml.
 * 3. Allows selecting any worksheet by name or index.
 * 4. Resolves shared strings table from xl/sharedStrings.xml.
 * 5. Safely parses XML cell data without formula execution or macro execution.
 * 6. Preserves exact 1-based source row numbers (attribute r="...").
 * 7. Applies formula-injection sanitization to all extracted cell text.
 */

import { unzipSync } from 'fflate';
import { FormulaSanitizer } from './formula-sanitizer.ts';

export interface ParsedXlsxRow {
  rowNumber: number;
  data: Record<string, string>;
  rawValues: string[];
}

export interface ParsedXlsxResult {
  sheetNames: string[];
  selectedSheet: string;
  headers: string[];
  rows: ParsedXlsxRow[];
}

export const MAX_UNCOMPRESSED_ARCHIVE_BYTES = 50 * 1024 * 1024; // 50 MB threshold
export const MAX_ZIP_ENTRIES = 150;

export class XlsxParser {
  /**
   * Safely unzips an archive enforcing memory bounds and entry limits.
   */
  private static safeUnzip(content: Uint8Array): Record<string, Uint8Array> {
    let entryCount = 0;
    let totalUncompressedBytes = 0;

    return unzipSync(content, {
      filter(file) {
        entryCount++;
        if (entryCount > MAX_ZIP_ENTRIES) {
          throw new Error(`XLSX Parse Error: ZIP entry limit exceeded (>${MAX_ZIP_ENTRIES}).`);
        }
        totalUncompressedBytes += file.originalSize;
        if (totalUncompressedBytes > MAX_UNCOMPRESSED_ARCHIVE_BYTES) {
          throw new Error(
            `XLSX Parse Error: Archive uncompressed size exceeds ${MAX_UNCOMPRESSED_ARCHIVE_BYTES / (1024 * 1024)}MB safety threshold.`
          );
        }
        return (
          file.name.startsWith('xl/') ||
          file.name === '[Content_Types].xml' ||
          file.name.startsWith('_rels/')
        );
      },
    });
  }

  /**
   * Inspects workbook and lists available worksheet names.
   */
  static getWorksheetNames(content: Uint8Array): string[] {
    let files: Record<string, Uint8Array>;
    try {
      files = this.safeUnzip(content);
    } catch (err) {
      throw new Error(`XLSX Parse Error: Failed to inspect XLSX archive. ${err instanceof Error ? err.message : String(err)}`);
    }

    const workbookXmlBytes = files['xl/workbook.xml'];
    if (!workbookXmlBytes) {
      throw new Error('XLSX Parse Error: Invalid XLSX file (xl/workbook.xml missing).');
    }

    const workbookXml = new TextDecoder('utf-8').decode(workbookXmlBytes);
    return this.extractSheetNamesFromXml(workbookXml);
  }

  /**
   * Parses workbook and extracts data from the requested worksheet.
   */
  static parse(content: Uint8Array, sheetNameOrIndex?: string | number): ParsedXlsxResult {
    let files: Record<string, Uint8Array>;
    try {
      files = this.safeUnzip(content);
    } catch (err) {
      throw new Error(`XLSX Parse Error: Failed to decompress XLSX archive. ${err instanceof Error ? err.message : String(err)}`);
    }

    const workbookXmlBytes = files['xl/workbook.xml'];
    if (!workbookXmlBytes) {
      throw new Error('XLSX Parse Error: Invalid XLSX file (xl/workbook.xml missing).');
    }

    const workbookXml = new TextDecoder('utf-8').decode(workbookXmlBytes);
    const sheetEntries = this.extractSheetEntries(workbookXml);
    const sheetNames = sheetEntries.map((s) => s.name);

    if (sheetNames.length === 0) {
      throw new Error('XLSX Parse Error: No worksheets found in workbook.');
    }

    // Determine target sheet
    let targetSheetEntry: { name: string; sheetId: string; rId?: string } | undefined;
    if (typeof sheetNameOrIndex === 'number') {
      targetSheetEntry = sheetEntries[sheetNameOrIndex];
      if (!targetSheetEntry) {
        throw new Error(`XLSX Parse Error: Sheet index ${sheetNameOrIndex} out of bounds (0-${sheetNames.length - 1}).`);
      }
    } else if (typeof sheetNameOrIndex === 'string' && sheetNameOrIndex.trim() !== '') {
      targetSheetEntry = sheetEntries.find((s) => s.name.toLowerCase() === sheetNameOrIndex.toLowerCase());
      if (!targetSheetEntry) {
        throw new Error(`XLSX Parse Error: Worksheet '${sheetNameOrIndex}' not found. Available sheets: ${sheetNames.join(', ')}.`);
      }
    } else {
      targetSheetEntry = sheetEntries[0];
    }

    const selectedSheet = targetSheetEntry.name;

    // Resolve sheet XML file path
    const sheetFilePath = this.resolveSheetFilePath(files, targetSheetEntry, sheetEntries);
    const sheetXmlBytes = files[sheetFilePath];
    if (!sheetXmlBytes) {
      throw new Error(`XLSX Parse Error: Could not locate worksheet XML at '${sheetFilePath}'.`);
    }

    // Shared strings table
    const sharedStrings = this.extractSharedStrings(files['xl/sharedStrings.xml']);

    // Parse sheet XML
    const sheetXml = new TextDecoder('utf-8').decode(sheetXmlBytes);
    const { headers, rows } = this.parseSheetXml(sheetXml, sharedStrings);

    return {
      sheetNames,
      selectedSheet,
      headers,
      rows,
    };
  }

  /**
   * Extracts sheet names from xl/workbook.xml
   */
  private static extractSheetNamesFromXml(xml: string): string[] {
    return this.extractSheetEntries(xml).map((s) => s.name);
  }

  private static extractSheetEntries(xml: string): Array<{ name: string; sheetId: string; rId?: string }> {
    const sheetRegex = /<sheet\b[^>]*\bname="([^"]+)"[^>]*\bsheetId="([^"]+)"(?:[^>]*\br:id="([^"]+)")?[^>]*\/?>/gi;
    const entries: Array<{ name: string; sheetId: string; rId?: string }> = [];
    let match: RegExpExecArray | null;

    while ((match = sheetRegex.exec(xml)) !== null) {
      entries.push({
        name: this.decodeXml(match[1]),
        sheetId: match[2],
        rId: match[3],
      });
    }

    // Fallback if attributes appear in different order
    if (entries.length === 0) {
      const fallbackRegex = /<sheet\b([^>]+)\/?>/gi;
      while ((match = fallbackRegex.exec(xml)) !== null) {
        const attrs = match[1];
        const nameMatch = attrs.match(/name="([^"]+)"/i);
        const idMatch = attrs.match(/sheetId="([^"]+)"/i);
        const rIdMatch = attrs.match(/r:id="([^"]+)"/i);
        if (nameMatch) {
          entries.push({
            name: this.decodeXml(nameMatch[1]),
            sheetId: idMatch ? idMatch[1] : '1',
            rId: rIdMatch ? rIdMatch[1] : undefined,
          });
        }
      }
    }

    return entries;
  }

  /**
   * Resolves sheet file path in ZIP from sheet entry.
   */
  private static resolveSheetFilePath(
    files: Record<string, Uint8Array>,
    entry: { name: string; sheetId: string; rId?: string },
    allEntries: Array<{ name: string; sheetId: string; rId?: string }>
  ): string {
    const relsBytes = files['xl/_rels/workbook.xml.rels'];
    if (relsBytes && entry.rId) {
      const relsXml = new TextDecoder('utf-8').decode(relsBytes);
      const relRegex = new RegExp(`<Relationship[^>]*Id="${entry.rId}"[^>]*Target="([^"]+)"`, 'i');
      const match = relsXml.match(relRegex);
      if (match) {
        let target = match[1];
        if (target.startsWith('/')) target = target.slice(1);
        else if (!target.startsWith('xl/')) target = `xl/${target}`;
        if (files[target]) return target;
      }
    }

    // Try standard naming convention
    const index = allEntries.indexOf(entry) + 1;
    const candidate1 = `xl/worksheets/sheet${entry.sheetId}.xml`;
    if (files[candidate1]) return candidate1;

    const candidate2 = `xl/worksheets/sheet${index}.xml`;
    if (files[candidate2]) return candidate2;

    // Look for any worksheet XML
    for (const key of Object.keys(files)) {
      if (key.startsWith('xl/worksheets/sheet') && key.endsWith('.xml')) {
        return key;
      }
    }

    throw new Error(`XLSX Parse Error: Worksheet file for '${entry.name}' could not be located in archive.`);
  }

  /**
   * Extracts shared string table from xl/sharedStrings.xml.
   */
  private static extractSharedStrings(sharedStringsBytes?: Uint8Array): string[] {
    if (!sharedStringsBytes) return [];
    const xml = new TextDecoder('utf-8').decode(sharedStringsBytes);
    const strings: string[] = [];

    // Match each <si> item
    const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/gi;
    let siMatch: RegExpExecArray | null;

    while ((siMatch = siRegex.exec(xml)) !== null) {
      const siContent = siMatch[1];
      // Extract all <t> or <t ...> text inside this <si>
      const tRegex = /<t\b[^>]*>([^<]*)<\/t>/gi;
      let text = '';
      let tMatch: RegExpExecArray | null;
      while ((tMatch = tRegex.exec(siContent)) !== null) {
        text += tMatch[1];
      }
      strings.push(this.decodeXml(text));
    }

    return strings;
  }

  /**
   * Parses worksheet XML, extracts headers from first row and data from subsequent rows.
   */
  private static parseSheetXml(
    sheetXml: string,
    sharedStrings: string[]
  ): { headers: string[]; rows: ParsedXlsxRow[] } {
    const rows: ParsedXlsxRow[] = [];
    const rowRegex = /<row\b[^>]*\br="(\d+)"[^>]*>([\s\S]*?)<\/row>/gi;
    let rowMatch: RegExpExecArray | null;

    const headers: string[] = [];
    const colIndexToHeader = new Map<string, string>();

    while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
      const rowNumber = parseInt(rowMatch[1], 10);
      const rowContent = rowMatch[2];

      const cellMap = this.extractCellsFromRow(rowContent, sharedStrings);

      if (rowNumber === 1 || headers.length === 0) {
        // First row contains headers
        const sortedColLetters = Array.from(cellMap.keys()).sort(
          (a, b) => this.colLetterToIndex(a) - this.colLetterToIndex(b)
        );
        for (const col of sortedColLetters) {
          const rawHeader = cellMap.get(col) ?? '';
          const trimmed = rawHeader.trim();
          if (trimmed !== '') {
            colIndexToHeader.set(col, trimmed);
            headers.push(trimmed);
          }
        }
        continue;
      }

      // Skip completely empty rows
      const hasAnyValue = Array.from(cellMap.values()).some((v) => v.trim() !== '');
      if (!hasAnyValue) {
        continue;
      }

      const rowData: Record<string, string> = {};
      const rawValues: string[] = [];

      // Physical column-letter mapping: read cell at exact column letter corresponding to each header
      for (const [colLetter, header] of colIndexToHeader.entries()) {
        const cellValue = cellMap.get(colLetter) ?? '';
        const sanitized = FormulaSanitizer.sanitizeCellValue(cellValue);
        rowData[header] = String(sanitized ?? '');
        rawValues.push(cellValue);
      }

      rows.push({
        rowNumber,
        data: rowData,
        rawValues,
      });
    }

    return { headers, rows };
  }

  /**
   * Extracts cell values from a <row> element.
   */
  private static extractCellsFromRow(rowContent: string, sharedStrings: string[]): Map<string, string> {
    const cells = new Map<string, string>();
    const cellRegex = /<c\b[^>]*\br="([A-Z]+)(\d+)"(?:[^>]*\bt="([^"]+)")?[^>]*>([\s\S]*?)<\/c>/gi;
    let cellMatch: RegExpExecArray | null;

    while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
      const colLetter = cellMatch[1];
      const type = cellMatch[3];
      const cellInner = cellMatch[4];

      let value = '';

      if (type === 's') {
        // Shared string lookup
        const vMatch = cellInner.match(/<v>(\d+)<\/v>/i);
        if (vMatch) {
          const stringIndex = parseInt(vMatch[1], 10);
          value = sharedStrings[stringIndex] ?? '';
        }
      } else if (type === 'inlineStr') {
        const tMatch = cellInner.match(/<t\b[^>]*>([^<]*)<\/t>/i);
        if (tMatch) value = this.decodeXml(tMatch[1]);
      } else if (type === 'b') {
        const vMatch = cellInner.match(/<v>([^<]*)<\/v>/i);
        value = vMatch && vMatch[1] === '1' ? 'true' : 'false';
      } else {
        // Number or default value
        const vMatch = cellInner.match(/<v>([^<]*)<\/v>/i);
        if (vMatch) {
          value = this.decodeXml(vMatch[1]);
        }
      }

      cells.set(colLetter, value);
    }

    return cells;
  }

  /**
   * Converts Excel column letter (e.g. A, B, Z, AA) to 0-based index.
   */
  static colLetterToIndex(col: string): number {
    let index = 0;
    for (let i = 0; i < col.length; i++) {
      index = index * 26 + (col.charCodeAt(i) - 64);
    }
    return index - 1;
  }

  /**
   * Converts 0-based index to Excel column letter (0 -> A, 1 -> B, 26 -> AA).
   */
  static indexToColLetter(index: number): string {
    let temp = index + 1;
    let letter = '';
    while (temp > 0) {
      const rem = (temp - 1) % 26;
      letter = String.fromCharCode(65 + rem) + letter;
      temp = Math.floor((temp - 1) / 26);
    }
    return letter;
  }

  /**
   * Decodes basic XML entities.
   */
  private static decodeXml(text: string): string {
    return text
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code, 10)))
      .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  }
}
