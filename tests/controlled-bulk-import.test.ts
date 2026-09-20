/**
 * MEDIMESH INDIA 2.0 — Phase 10 Test Suite
 * Controlled Bulk Import + File Parsing
 *
 * Covers all core bulk-import invariants across 12 requirement areas:
 * 1. File Handling & Safety (valid CSV/XLSX, unsupported ext, empty, oversized, SHA-256 hash).
 * 2. Formula Injection Sanitization (=, +, -, @ prefix neutralization).
 * 3. RFC-4180 CSV Parsing (quotes, commas in quotes, multiline cells, row tracking, duplicate headers).
 * 4. XLSX Parsing (workbook sheet inspection, sheet selection, shared strings, formula ignore).
 * 5. Schema Registry & Deterministic Column Mapping (exact, aliases, missing required, ambiguous).
 * 6. Row Normalization (whitespace, empty to null, booleans, numeric INR cleaning, dates, enums).
 * 7. Row-Level Validation & Clinical Safety (PHI, diagnoses, prescriptions, superlatives, ratings).
 * 8. Intra-Batch Duplicate Detection (composite key matching, collision flagging).
 * 9. CREATE vs UPDATE Semantics & Concurrency Conflict Detection.
 * 10. Async Queue & Worker Execution (enqueue, process, state transition).
 * 11. Role Authorization & Strict Self-Review / Self-Publication Prevention.
 * 12. Controlled Publication Integration (delegation to ControlledPublicationService, N+1 revision,
 *     canonical SourceProvenance, universal AuditLog, verification-aware notifications).
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { zipSync, strToU8 } from 'fflate';

import {
  FileSafetyValidator,
  FormulaSanitizer,
  CsvParser,
  XlsxParser,
  ColumnMapper,
} from '../src/features/bulk-import/parsers/index.ts';

import {
  RowNormalizationService,
  BulkImportValidator,
  DuplicateDetectionService,
  BulkImportService,
} from '../src/features/bulk-import/services/index.ts';

import {
  ImportSchemaRegistry,
  FACILITY_IMPORT_SCHEMA,
  TARIFF_IMPORT_SCHEMA,
  SERVICE_IMPORT_SCHEMA,
  HOSPITAL_PROFILE_IMPORT_SCHEMA,
} from '../src/features/bulk-import/domain/schemas.ts';

import {
  SyntheticImportStore,
  SyntheticBulkImportRepository,
} from '../src/features/bulk-import/repositories/synthetic-import-repository.ts';

import {
  LocalAsyncImportQueue,
  LocalImportWorker,
} from '../src/features/bulk-import/queue/local-async-import-queue.ts';

import { SyntheticRepository } from '../src/features/data-architecture/repositories/synthetic-repository.ts';
import {
  SyntheticOperationalRoleStore,
  SyntheticOperationalRoleRepository,
} from '../src/features/admin-research/repositories/synthetic-admin-repository.ts';
import { OperationalAuthService } from '../src/features/admin-research/services/operational-auth-service.ts';
import { ControlledPublicationService } from '../src/features/admin-research/services/controlled-publication-service.ts';
import { SyntheticNotificationRepository } from '../src/features/user/repositories/synthetic-user-repository.ts';

// Helper to create an in-memory XLSX archive for testing
function createMockXlsxArchive(options: {
  sheetName?: string;
  additionalSheets?: string[];
  headers: string[];
  rows: string[][];
}): Uint8Array {
  const primarySheet = options.sheetName || 'Clinics';
  const allSheetNames = [primarySheet, ...(options.additionalSheets || [])];

  const sheetsXml = allSheetNames
    .map((name, i) => `<sheet name="${name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
    .join('');

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${sheetsXml}</sheets>
</workbook>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${allSheetNames.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}
</Relationships>`;

  // Collect strings
  const stringPool: string[] = [];
  const stringIndexMap = new Map<string, number>();
  const addString = (s: string): number => {
    if (stringIndexMap.has(s)) return stringIndexMap.get(s)!;
    const idx = stringPool.length;
    stringPool.push(s);
    stringIndexMap.set(s, idx);
    return idx;
  };

  // Build sheet1 XML
  let sheetRowsXml = `<row r="1">`;
  options.headers.forEach((h, colIdx) => {
    const colLetter = String.fromCharCode(65 + colIdx);
    const sIdx = addString(h);
    sheetRowsXml += `<c r="${colLetter}1" t="s"><v>${sIdx}</v></c>`;
  });
  sheetRowsXml += `</row>`;

  options.rows.forEach((rowVals, rowIdx) => {
    const rNum = rowIdx + 2;
    sheetRowsXml += `<row r="${rNum}">`;
    rowVals.forEach((val, colIdx) => {
      const colLetter = String.fromCharCode(65 + colIdx);
      const sIdx = addString(val);
      sheetRowsXml += `<c r="${colLetter}${rNum}" t="s"><v>${sIdx}</v></c>`;
    });
    sheetRowsXml += `</row>`;
  });

  const sheet1Xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${sheetRowsXml}</sheetData>
</worksheet>`;

  const sharedStringsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${stringPool.length}" uniqueCount="${stringPool.length}">
  ${stringPool.map((s) => `<si><t>${s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</t></si>`).join('')}
</sst>`;

  const files: Record<string, Uint8Array> = {
    'xl/workbook.xml': strToU8(workbookXml),
    'xl/_rels/workbook.xml.rels': strToU8(relsXml),
    'xl/sharedStrings.xml': strToU8(sharedStringsXml),
    'xl/worksheets/sheet1.xml': strToU8(sheet1Xml),
  };

  // Add dummy XMLs for additional sheets
  if (options.additionalSheets) {
    options.additionalSheets.forEach((_, i) => {
      const idx = i + 2;
      files[`xl/worksheets/sheet${idx}.xml`] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c></row></sheetData></worksheet>`);
    });
  }

  return zipSync(files);
}

// Helper to create an in-memory sparse XLSX archive with non-contiguous columns
function createSparseMockXlsxArchive(options: {
  sheetName?: string;
  headerCells: Array<{ col: string; value: string }>;
  dataRows: Array<Array<{ col: string; value: string }>>;
}): Uint8Array {
  const primarySheet = options.sheetName || 'Clinics';
  const sheetsXml = `<sheet name="${primarySheet}" sheetId="1" r:id="rId1"/>`;
  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheetsXml}</sheets></workbook>`;
  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`;

  const stringPool: string[] = [];
  const stringIndexMap = new Map<string, number>();
  const addString = (s: string): number => {
    if (stringIndexMap.has(s)) return stringIndexMap.get(s)!;
    const idx = stringPool.length;
    stringPool.push(s);
    stringIndexMap.set(s, idx);
    return idx;
  };

  let sheetRowsXml = `<row r="1">`;
  for (const h of options.headerCells) {
    const sIdx = addString(h.value);
    sheetRowsXml += `<c r="${h.col}1" t="s"><v>${sIdx}</v></c>`;
  }
  sheetRowsXml += `</row>`;

  options.dataRows.forEach((rowCells, rowIdx) => {
    const rNum = rowIdx + 2;
    sheetRowsXml += `<row r="${rNum}">`;
    for (const cell of rowCells) {
      const sIdx = addString(cell.value);
      sheetRowsXml += `<c r="${cell.col}${rNum}" t="s"><v>${sIdx}</v></c>`;
    }
    sheetRowsXml += `</row>`;
  });

  const sheet1Xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRowsXml}</sheetData></worksheet>`;
  const sharedStringsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${stringPool.length}" uniqueCount="${stringPool.length}">${stringPool.map((s) => `<si><t>${s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</t></si>`).join('')}</sst>`;

  return zipSync({
    'xl/workbook.xml': strToU8(workbookXml),
    'xl/_rels/workbook.xml.rels': strToU8(relsXml),
    'xl/sharedStrings.xml': strToU8(sharedStringsXml),
    'xl/worksheets/sheet1.xml': strToU8(sheet1Xml),
  });
}

describe('MEDIMESH Phase 10 — Controlled Bulk Import Tests', () => {
  let dataRepo: SyntheticRepository;
  let importStore: SyntheticImportStore;
  let importRepo: SyntheticBulkImportRepository;
  let roleStore: SyntheticOperationalRoleStore;
  let roleRepo: SyntheticOperationalRoleRepository;
  let authService: OperationalAuthService;
  let notifRepo: SyntheticNotificationRepository;
  let publicationService: ControlledPublicationService;
  let bulkImportService: BulkImportService;

  beforeEach(() => {
    dataRepo = new SyntheticRepository();
    importStore = new SyntheticImportStore();
    importRepo = new SyntheticBulkImportRepository(importStore);
    roleStore = new SyntheticOperationalRoleStore();
    roleRepo = new SyntheticOperationalRoleRepository(roleStore);
    authService = new OperationalAuthService(roleRepo, dataRepo);
    notifRepo = new SyntheticNotificationRepository();

    publicationService = new ControlledPublicationService({
      authService,
      sourceRepo: dataRepo,
      revisionRepo: dataRepo,
      auditRepo: dataRepo,
      notifRepo,
      importRepo,
    });

    bulkImportService = new BulkImportService({
      importRepo,
      authService,
      controlledPubService: publicationService,
      auditRepo: dataRepo,
      sourceRepo: dataRepo,
    });
  });

  // =========================================================================
  // 1. File Handling & Safety Boundaries
  // =========================================================================
  describe('1. File Handling & Safety Boundaries', () => {
    it('should validate a standard CSV file and extract metadata with SHA-256', () => {
      const content = new TextEncoder().encode('facility_name,type,city\nCity Clinic,CLINIC,Bangalore\n');
      const result = FileSafetyValidator.validate({
        filename: 'clinics.csv',
        mimeType: 'text/csv',
        content,
      });

      assert.strictEqual(result.isValid, true);
      assert.strictEqual(result.format, 'CSV');
      assert.ok(result.metadata);
      assert.strictEqual(result.metadata.sanitizedFilename, 'clinics.csv');
      assert.strictEqual(result.metadata.sizeBytes, content.byteLength);
      assert.strictEqual(typeof result.metadata.checksumSha256, 'string');
      assert.strictEqual(result.metadata.checksumSha256.length, 64); // SHA-256 hex length
    });

    it('should validate a standard XLSX file', () => {
      const xlsxBuffer = createMockXlsxArchive({
        headers: ['facility_name', 'type'],
        rows: [['Metro Hospital', 'HOSPITAL']],
      });
      const result = FileSafetyValidator.validate({
        filename: 'hospitals_2026.xlsx',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        content: xlsxBuffer,
      });

      assert.strictEqual(result.isValid, true);
      assert.strictEqual(result.format, 'XLSX');
      assert.strictEqual(result.metadata?.sanitizedFilename, 'hospitals_2026.xlsx');
    });

    it('should reject unsupported file extensions (.exe, .pdf, .json)', () => {
      const content = new TextEncoder().encode('executable binary');
      const result = FileSafetyValidator.validate({
        filename: 'malicious_script.exe',
        mimeType: 'application/octet-stream',
        content,
      });

      assert.strictEqual(result.isValid, false);
      assert.ok(result.error?.includes('Unsupported file extension'));
    });

    it('should reject empty files (0 bytes)', () => {
      const emptyContent = new Uint8Array(0);
      const result = FileSafetyValidator.validate({
        filename: 'empty.csv',
        mimeType: 'text/csv',
        content: emptyContent,
      });

      assert.strictEqual(result.isValid, false);
      assert.ok(result.error?.includes('File is empty'));
    });

    it('should reject oversized files exceeding maximum threshold', () => {
      const largeContent = new Uint8Array(200);
      const result = FileSafetyValidator.validate({
        filename: 'large.csv',
        mimeType: 'text/csv',
        content: largeContent,
        maxSizeBytes: 100, // force small max limit
      });

      assert.strictEqual(result.isValid, false);
      assert.ok(result.error?.includes('exceeds maximum permitted threshold'));
    });

    it('should sanitize path traversal characters in filenames', () => {
      const sanitized = FileSafetyValidator.sanitizeFilename('../../etc/passwd.csv');
      assert.ok(!sanitized.includes('/'));
      assert.ok(!sanitized.includes('..'));
      assert.ok(sanitized.endsWith('.csv'));
    });
  });

  // =========================================================================
  // 2. Formula Injection Sanitization
  // =========================================================================
  describe('2. Formula Injection Sanitization', () => {
    it('should detect formula injection triggers (=, +, -, @, \\t, \\r)', () => {
      assert.strictEqual(FormulaSanitizer.isDangerousFormula('=CMD|"/c calc"!A0'), true);
      assert.strictEqual(FormulaSanitizer.isDangerousFormula('+12345*cmd()'), true);
      assert.strictEqual(FormulaSanitizer.isDangerousFormula('@SUM(A1:A10)'), true);
      assert.strictEqual(FormulaSanitizer.isDangerousFormula('\t=1+1'), true);
      // Legitimate negative numbers should NOT be flagged as formula injection
      assert.strictEqual(FormulaSanitizer.isDangerousFormula('-500'), false);
      assert.strictEqual(FormulaSanitizer.isDangerousFormula('Standard Text'), false);
    });

    it('should neutralize formula injection strings by prefixing with a single quote', () => {
      const sanitized = FormulaSanitizer.sanitizeCellValue('=2+5');
      assert.strictEqual(sanitized, "'=2+5");
    });
  });

  // =========================================================================
  // 3. RFC-4180 Deterministic CSV Parser
  // =========================================================================
  describe('3. RFC-4180 Deterministic CSV Parser', () => {
    it('should parse standard CSV and track 1-based source row numbers', () => {
      const csv = `facility_name,category,city\nApollo Clinic,CLINIC,Bangalore\nManipal Hospital,HOSPITAL,Mysore\n`;
      const result = CsvParser.parse(csv);

      assert.deepStrictEqual(result.headers, ['facility_name', 'category', 'city']);
      assert.strictEqual(result.rows.length, 2);
      assert.strictEqual(result.rows[0].rowNumber, 2);
      assert.strictEqual(result.rows[0].data.facility_name, 'Apollo Clinic');
      assert.strictEqual(result.rows[1].rowNumber, 3);
      assert.strictEqual(result.rows[1].data.city, 'Mysore');
    });

    it('should handle quoted fields containing commas', () => {
      const csv = `name,address,city\n"Apollo Clinic, Indiranagar","100 Feet Rd, HAL 2nd Stage",Bangalore\n`;
      const result = CsvParser.parse(csv);

      assert.strictEqual(result.rows.length, 1);
      assert.strictEqual(result.rows[0].data.name, 'Apollo Clinic, Indiranagar');
      assert.strictEqual(result.rows[0].data.address, '100 Feet Rd, HAL 2nd Stage');
    });

    it('should handle multi-line quoted fields and increment line numbers accurately', () => {
      const csv = `name,description,city\nClinic A,"First Line\nSecond Line\nThird Line",Delhi\nClinic B,Standard,Mumbai\n`;
      const result = CsvParser.parse(csv);

      assert.strictEqual(result.rows.length, 2);
      assert.strictEqual(result.rows[0].rowNumber, 2);
      assert.strictEqual(result.rows[0].data.description, 'First Line\nSecond Line\nThird Line');
      assert.strictEqual(result.rows[1].rowNumber, 5); // Multi-line row spanned lines 2, 3, 4
    });

    it('should handle escaped quotes ("")', () => {
      const csv = `name,notes\n"Apex ""Specialty"" Clinic","NABH ""A"" Accredited"\n`;
      const result = CsvParser.parse(csv);

      assert.strictEqual(result.rows[0].data.name, 'Apex "Specialty" Clinic');
      assert.strictEqual(result.rows[0].data.notes, 'NABH "A" Accredited');
    });

    it('should reject malformed unclosed quotes with explicit error', () => {
      const malformedCsv = `name,city\n"Unclosed clinic,Delhi\n`;
      assert.throws(() => {
        CsvParser.parse(malformedCsv);
      }, /Unclosed quoted string/);
    });

    it('should reject duplicate header columns', () => {
      const duplicateHeaderCsv = `name,city,NAME\nApollo,Delhi,Apollo\n`;
      assert.throws(() => {
        CsvParser.parse(duplicateHeaderCsv);
      }, /Duplicate column header/);
    });
  });

  // =========================================================================
  // 4. XLSX Safe Parser
  // =========================================================================
  describe('4. XLSX Safe Parser', () => {
    it('should enumerate worksheets from workbook.xml', () => {
      const buffer = createMockXlsxArchive({
        sheetName: 'Karnataka_Clinics',
        additionalSheets: ['Metadata', 'Excluded'],
        headers: ['name', 'type'],
        rows: [['Apex Health', 'CLINIC']],
      });

      const sheets = XlsxParser.getWorksheetNames(buffer);
      assert.deepStrictEqual(sheets, ['Karnataka_Clinics', 'Metadata', 'Excluded']);
    });

    it('should parse selected worksheet, extract headers and data', () => {
      const buffer = createMockXlsxArchive({
        sheetName: 'Hospitals',
        headers: ['hospital_name', 'city', 'beds'],
        rows: [
          ['Victoria Hospital', 'Bangalore', '500'],
          ['Bowring Hospital', 'Bangalore', '350'],
        ],
      });

      const parsed = XlsxParser.parse(buffer, 'Hospitals');
      assert.strictEqual(parsed.selectedSheet, 'Hospitals');
      assert.deepStrictEqual(parsed.headers, ['hospital_name', 'city', 'beds']);
      assert.strictEqual(parsed.rows.length, 2);
      assert.strictEqual(parsed.rows[0].rowNumber, 2);
      assert.strictEqual(parsed.rows[0].data.hospital_name, 'Victoria Hospital');
      assert.strictEqual(parsed.rows[1].data.beds, '350');
    });

    it('should preserve 1-based source row numbers in XLSX parsing', () => {
      const buffer = createMockXlsxArchive({
        headers: ['name'],
        rows: [['Facility 1'], ['Facility 2'], ['Facility 3']],
      });

      const parsed = XlsxParser.parse(buffer);
      assert.strictEqual(parsed.rows[0].rowNumber, 2);
      assert.strictEqual(parsed.rows[1].rowNumber, 3);
      assert.strictEqual(parsed.rows[2].rowNumber, 4);
    });

    it('should reject non-existent worksheet selection', () => {
      const buffer = createMockXlsxArchive({
        sheetName: 'Sheet1',
        headers: ['name'],
        rows: [['Sample']],
      });

      assert.throws(() => {
        XlsxParser.parse(buffer, 'NonExistentSheet');
      }, /Worksheet 'NonExistentSheet' not found/);
    });
  });

  // =========================================================================
  // 5. Schemas & Deterministic Column Mapping
  // =========================================================================
  describe('5. Schemas & Deterministic Column Mapping', () => {
    it('should retrieve registered schemas for FACILITY, HOSPITAL_PROFILE, SERVICE, and TARIFF', () => {
      assert.ok(ImportSchemaRegistry.hasSchema('FACILITY'));
      assert.ok(ImportSchemaRegistry.hasSchema('HOSPITAL_PROFILE'));
      assert.ok(ImportSchemaRegistry.hasSchema('SERVICE'));
      assert.ok(ImportSchemaRegistry.hasSchema('TARIFF'));

      const facilitySchema = ImportSchemaRegistry.getSchema('FACILITY');
      assert.strictEqual(facilitySchema.targetEntityType, 'FACILITY');
      assert.strictEqual(facilitySchema.version, '1.0');
      assert.strictEqual(SERVICE_IMPORT_SCHEMA.targetEntityType, 'SERVICE');
      assert.strictEqual(SERVICE_IMPORT_SCHEMA.columns[0].canonicalName, 'name');
    });

    it('should match canonical column names exactly', () => {
      const headers = ['name', 'category', 'description'];
      const res = ColumnMapper.resolve(headers, FACILITY_IMPORT_SCHEMA);

      assert.strictEqual(res.mappings[0].targetField, 'name');
      assert.strictEqual(res.mappings[0].confidence, 'EXACT');
      assert.strictEqual(res.mappings[1].targetField, 'category');
      assert.strictEqual(res.mappings[1].confidence, 'EXACT');
    });

    it('should resolve controlled aliases (e.g. hospital_name -> name, pincode -> location.postalCode)', () => {
      const headers = ['hospital_name', 'facility_type', 'pincode', 'phone_number'];
      const res = ColumnMapper.resolve(headers, FACILITY_IMPORT_SCHEMA);

      assert.strictEqual(res.mappedFields.get('name'), 'hospital_name');
      assert.strictEqual(res.mappedFields.get('category'), 'facility_type');
      assert.strictEqual(res.mappedFields.get('location.postalCode'), 'pincode');
      assert.strictEqual(res.mappedFields.get('contact.primaryPhone'), 'phone_number');
    });

    it('should identify missing required fields', () => {
      const headers = ['description', 'city']; // missing 'name' and 'category' for FACILITY
      const res = ColumnMapper.resolve(headers, FACILITY_IMPORT_SCHEMA);

      assert.ok(res.missingRequiredFields.includes('name'));
      assert.ok(res.missingRequiredFields.includes('category'));
    });

    it('should flag ambiguous duplicate mappings to the same field', () => {
      const headers = ['facility_name', 'hospital_name']; // both map to 'name'
      const res = ColumnMapper.resolve(headers, FACILITY_IMPORT_SCHEMA);

      assert.strictEqual(res.ambiguousMappings.length, 1);
      assert.ok(res.ambiguousMappings[0].includes("is mapped to multiple source headers"));
    });
  });

  // =========================================================================
  // 6. Row Normalization
  // =========================================================================
  describe('6. Row Normalization', () => {
    it('should trim whitespace and convert empty strings to absent values', () => {
      const raw = {
        name: '   Bangalore Wellness Clinic   ',
        category: '  clinic  ',
        description: '   ',
      };
      const normalized = RowNormalizationService.normalizeRow(raw, FACILITY_IMPORT_SCHEMA);

      assert.strictEqual(normalized.name, 'Bangalore Wellness Clinic');
      assert.strictEqual(normalized.category, 'CLINIC');
      assert.strictEqual(normalized.description, undefined);
    });

    it('should normalize boolean values (true/false, yes/no, 1/0)', () => {
      const raw1 = { hospitalType: 'GENERAL', emergencyIntakeOperational: 'yes', isMedicalCollege: '1' };
      const norm1 = RowNormalizationService.normalizeRow(raw1, HOSPITAL_PROFILE_IMPORT_SCHEMA);
      assert.strictEqual(norm1.emergencyIntakeOperational, true);
      assert.strictEqual(norm1.isMedicalCollege, true);

      const raw2 = { hospitalType: 'GENERAL', emergencyIntakeOperational: 'no', isMedicalCollege: '0' };
      const norm2 = RowNormalizationService.normalizeRow(raw2, HOSPITAL_PROFILE_IMPORT_SCHEMA);
      assert.strictEqual(norm2.emergencyIntakeOperational, false);
      assert.strictEqual(norm2.isMedicalCollege, false);
    });

    it('should clean Indian Rupee symbols, commas, and whitespace from amounts', () => {
      const raw = {
        facilityId: 'fac-001',
        serviceId: 'srv-001',
        amount: '₹ 15,000.00',
      };
      const norm = RowNormalizationService.normalizeRow(raw, TARIFF_IMPORT_SCHEMA);
      assert.strictEqual(norm.amount, 15000);
    });

    it('should standardize dates into ISO YYYY-MM-DD format', () => {
      const raw = {
        facilityId: 'fac-001',
        serviceId: 'srv-001',
        amount: '100',
        effectiveFrom: '25/09/2026',
      };
      const norm = RowNormalizationService.normalizeRow(raw, TARIFF_IMPORT_SCHEMA);
      assert.strictEqual(norm.effectiveFrom, '2026-09-25');
    });
  });

  // =========================================================================
  // 7. Row-Level Validation & Clinical Safety Rules
  // =========================================================================
  describe('7. Row-Level Validation & Clinical Safety Rules', () => {
    it('should accept 100% valid row and assign VALID status', () => {
      const row = BulkImportValidator.validateRow({
        rowNumber: 2,
        normalizedData: {
          name: 'Mysore District Hospital',
          category: 'HOSPITAL',
          'location.city': 'Mysore',
        },
        schema: FACILITY_IMPORT_SCHEMA,
        mode: 'CREATE',
        batchId: 'batch-test-01',
        rowId: 'row-001',
      });

      assert.strictEqual(row.validationStatus, 'VALID');
      assert.strictEqual(row.issues.length, 0);
    });

    it('should assign WARNING status for non-blocking formatting issues (e.g. 5-digit PIN)', () => {
      const row = BulkImportValidator.validateRow({
        rowNumber: 2,
        normalizedData: {
          name: 'Mysore District Hospital',
          category: 'HOSPITAL',
          'location.postalCode': '57001', // 5-digit PIN warning
        },
        schema: FACILITY_IMPORT_SCHEMA,
        mode: 'CREATE',
        batchId: 'batch-test-01',
        rowId: 'row-001',
      });

      assert.strictEqual(row.validationStatus, 'WARNING');
      assert.strictEqual(row.issues.length, 1);
      assert.strictEqual(row.issues[0].ruleId, 'INVALID_PINCODE_FORMAT');
    });

    it('should assign INVALID status when required fields are missing', () => {
      const row = BulkImportValidator.validateRow({
        rowNumber: 2,
        normalizedData: {
          description: 'A facility without name or category',
        },
        schema: FACILITY_IMPORT_SCHEMA,
        mode: 'CREATE',
        batchId: 'batch-test-01',
        rowId: 'row-001',
      });

      assert.strictEqual(row.validationStatus, 'INVALID');
      assert.ok(row.issues.some((i) => i.field === 'name'));
      assert.ok(row.issues.some((i) => i.field === 'category'));
    });

    it('should strictly reject prohibited clinical and diagnostic keywords', () => {
      const clinicalTerms = ['patient record', 'prescription', 'chemo', 'carcinoma', 'diagnosis'];

      for (const term of clinicalTerms) {
        const row = BulkImportValidator.validateRow({
          rowNumber: 2,
          normalizedData: {
            facilityId: 'fac-01',
            serviceId: 'srv-01',
            amount: 500,
            notes: `Specialist package including ${term}`,
          },
          schema: TARIFF_IMPORT_SCHEMA,
          mode: 'CREATE',
          batchId: 'batch-test-01',
          rowId: 'row-001',
        });

        assert.strictEqual(row.validationStatus, 'INVALID');
        assert.ok(row.issues.some((i) => i.ruleId === 'CONTENT_SAFETY_VIOLATION'));
      }
    });

    it('should strictly reject promotional superlatives and star scores', () => {
      const superlatives = ['best hospital in karnataka', 'top hospital', 'star score: 5/5', '#1 hospital'];

      for (const sup of superlatives) {
        const row = BulkImportValidator.validateRow({
          rowNumber: 2,
          normalizedData: {
            name: 'Apex Health',
            category: 'HOSPITAL',
            description: `Awarded as ${sup}`,
          },
          schema: FACILITY_IMPORT_SCHEMA,
          mode: 'CREATE',
          batchId: 'batch-test-01',
          rowId: 'row-001',
        });

        assert.strictEqual(row.validationStatus, 'INVALID');
        assert.ok(row.issues.some((i) => i.ruleId === 'CONTENT_SAFETY_VIOLATION'));
      }
    });

    it('should reject negative financial rates in tariff schema', () => {
      const row = BulkImportValidator.validateRow({
        rowNumber: 2,
        normalizedData: {
          facilityId: 'fac-01',
          serviceId: 'srv-01',
          amount: -250,
        },
        schema: TARIFF_IMPORT_SCHEMA,
        mode: 'CREATE',
        batchId: 'batch-test-01',
        rowId: 'row-001',
      });

      assert.strictEqual(row.validationStatus, 'INVALID');
      assert.ok(row.issues.some((i) => i.ruleId === 'NEGATIVE_VALUE_PROHIBITED'));
    });
  });

  // =========================================================================
  // 8. Intra-Batch Duplicate Detection
  // =========================================================================
  describe('8. Intra-Batch Duplicate Detection', () => {
    it('should detect duplicate records within the same batch sharing identical natural keys', () => {
      const rows = [
        {
          id: 'row-1',
          batchId: 'b-01',
          sourceRowNumber: 2,
          rawData: {},
          normalizedData: { name: 'KIMS Hospital', 'location.city': 'Hubli', 'location.state': 'Karnataka', category: 'HOSPITAL' },
          validationStatus: 'VALID' as const,
          issues: [],
          mode: 'CREATE' as const,
        },
        {
          id: 'row-2',
          batchId: 'b-01',
          sourceRowNumber: 3,
          rawData: {},
          normalizedData: { name: 'KIMS Hospital', 'location.city': 'Hubli', 'location.state': 'Karnataka', category: 'HOSPITAL' },
          validationStatus: 'VALID' as const,
          issues: [],
          mode: 'CREATE' as const,
        },
      ];

      const scanned = DuplicateDetectionService.detectDuplicates(rows, 'FACILITY');
      assert.strictEqual(scanned[0].isDuplicate, undefined);
      assert.strictEqual(scanned[1].isDuplicate, true);
      assert.strictEqual(scanned[1].validationStatus, 'WARNING');
      assert.ok(scanned[1].duplicateDetails?.includes('Duplicate of row 2'));
    });
  });

  // =========================================================================
  // 9. CREATE vs UPDATE Semantics
  // =========================================================================
  describe('9. CREATE vs UPDATE Semantics', () => {
    it('should require targetEntityId when in UPDATE mode', () => {
      const rowWithoutTarget = BulkImportValidator.validateRow({
        rowNumber: 2,
        normalizedData: {
          bedCapacityTotal: 200,
        },
        schema: HOSPITAL_PROFILE_IMPORT_SCHEMA,
        mode: 'UPDATE',
        batchId: 'batch-test-01',
        rowId: 'row-001',
      });

      assert.strictEqual(rowWithoutTarget.validationStatus, 'INVALID');
      assert.ok(rowWithoutTarget.issues.some((i) => i.ruleId === 'UPDATE_TARGET_MISSING'));

      const rowWithTarget = BulkImportValidator.validateRow({
        rowNumber: 2,
        normalizedData: {
          facilityId: 'facility-aiims-delhi',
          bedCapacityTotal: 200,
        },
        schema: HOSPITAL_PROFILE_IMPORT_SCHEMA,
        mode: 'UPDATE',
        batchId: 'batch-test-01',
        rowId: 'row-001',
      });

      assert.strictEqual(rowWithTarget.validationStatus, 'VALID');
    });
  });

  // =========================================================================
  // 10. Async Queue & Worker Execution
  // =========================================================================
  describe('10. Async Queue & Worker Execution', () => {
    it('should enqueue import job and process it asynchronously via LocalImportWorker', async () => {
      const queue = new LocalAsyncImportQueue();
      const worker = new LocalImportWorker(queue);

      let processedBatchId = '';
      worker.setProcessor({
        async processBatch(batchId) {
          processedBatchId = batchId;
        },
        async publishBatch() {},
      });

      const job = await queue.enqueue({
        batchId: 'batch-async-001',
        type: 'PARSE_AND_VALIDATE',
        payload: { fileContent: 'test' },
      });

      assert.strictEqual(job.status, 'QUEUED');

      // Process job through worker
      const processed = await worker.processNext();
      assert.strictEqual(processed, true);
      assert.strictEqual(processedBatchId, 'batch-async-001');

      const updatedJob = await queue.getJob(job.id);
      assert.strictEqual(updatedJob?.status, 'COMPLETED');
    });
  });

  // =========================================================================
  // 11. Role Authorization & Self-Review Prevention
  // =========================================================================
  describe('11. Role Authorization & Self-Review Prevention', () => {
    it('should reject bulk import creation from unauthorized user', async () => {
      await assert.rejects(
        bulkImportService.createBatch({
          batchName: 'Unauthorized Ingestion',
          targetEntityType: 'FACILITY',
          format: 'CSV',
          fileMetadata: {
            originalFilename: 'test.csv',
            sanitizedFilename: 'test.csv',
            mimeType: 'text/csv',
            sizeBytes: 100,
            checksumSha256: 'abc',
            uploadedAt: new Date().toISOString(),
          },
          fileContent: 'test',
          uploaderId: 'unauthorized-user-999',
          sourceCitation: 'Test',
        }),
        /Operational Access Denied/
      );
    });

    it('should strictly block the uploader from reviewing their own import batch', async () => {
      // Create batch as user-ops-researcher-001
      const csv = 'name,category\nBangalore General,HOSPITAL\n';
      const batch = await bulkImportService.createBatch({
        batchName: 'Self Review Test Batch',
        targetEntityType: 'FACILITY',
        format: 'CSV',
        fileMetadata: {
          originalFilename: 'test.csv',
          sanitizedFilename: 'test.csv',
          mimeType: 'text/csv',
          sizeBytes: csv.length,
          checksumSha256: 'a1b2c3',
          uploadedAt: new Date().toISOString(),
        },
        fileContent: csv,
        uploaderId: 'user-ops-researcher-001',
        sourceCitation: 'Statutory Health Bulletin',
      });

      await bulkImportService.processBatch(batch.id, csv);
      await bulkImportService.submitBatchForReview(batch.id, 'user-ops-researcher-001');

      // Assign REVIEWER role so user passes role assert and triggers self-review check
      await roleRepo.assignRole('user-ops-researcher-001', 'REVIEWER', 'user-ops-admin-001');

      // Attempt self-review as user-ops-researcher-001
      await assert.rejects(
        bulkImportService.reviewBatch({
          batchId: batch.id,
          decision: 'APPROVE',
          reviewerId: 'user-ops-researcher-001', // SAME AS UPLOADER
          notes: 'Self approval attempt',
        }),
        /Self-Review Prevention Violation/
      );
    });

    it('should strictly block the uploader from publishing their own import batch', async () => {
      const batch = await importRepo.createBatch({
        id: 'batch-self-pub-test',
        batchName: 'Self Pub Test',
        targetEntityType: 'FACILITY',
        format: 'CSV',
        fileMetadata: {
          originalFilename: 'test.csv',
          sanitizedFilename: 'test.csv',
          mimeType: 'text/csv',
          sizeBytes: 100,
          checksumSha256: 'sha-001',
          uploadedAt: new Date().toISOString(),
        },
        schemaVersion: '1.0',
        status: 'APPROVED',
        mode: 'CREATE',
        columnMappings: [],
        counts: { totalRows: 1, validRows: 1, warningRows: 0, errorRows: 0, duplicateRows: 0, skippedRows: 0 },
        uploaderId: 'user-ops-reviewer-001', // UPLOADER IS REVIEWER
        sourceCitation: 'Govt Registry',
        sourceType: 'GOVERNMENT_PUBLICATION',
        verificationState: 'FACILITY_REPORTED',
        dataOrigin: 'SYNTHETIC_DEMO',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      await assert.rejects(
        bulkImportService.publishApprovedBatch({
          batchId: batch.id,
          reviewerId: 'user-ops-reviewer-001', // SAME PERSON
          verificationOptions: {
            verificationState: 'FACILITY_REPORTED',
            sourceType: 'GOVERNMENT_PUBLICATION',
            sourceOrganization: 'Govt Health Dept',
            sourceTitle: 'Bulletin',
          },
        }),
        /Self-Review Prevention Violation/
      );
    });
  });

  // =========================================================================
  // 12. Controlled Publication Integration & Invariants
  // =========================================================================
  describe('12. Controlled Publication Integration & Invariants', () => {
    it('should publish approved staged rows using ControlledPublicationService without direct database bypass', async () => {
      const now = new Date().toISOString();
      const batch = await importRepo.createBatch({
        id: 'batch-pub-001',
        batchName: 'Publication Pipeline Test Batch',
        targetEntityType: 'FACILITY',
        format: 'CSV',
        fileMetadata: {
          originalFilename: 'facilities.csv',
          sanitizedFilename: 'facilities.csv',
          mimeType: 'text/csv',
          sizeBytes: 500,
          checksumSha256: 'hash-pub-001',
          uploadedAt: now,
        },
        schemaVersion: '1.0',
        status: 'APPROVED',
        mode: 'CREATE',
        columnMappings: [],
        counts: { totalRows: 1, validRows: 1, warningRows: 0, errorRows: 0, duplicateRows: 0, skippedRows: 0 },
        uploaderId: 'user-ops-researcher-001',
        reviewerId: 'user-ops-reviewer-001',
        sourceCitation: 'Statutory Health Directory 2026',
        sourceType: 'GOVERNMENT_PUBLICATION',
        verificationState: 'FACILITY_REPORTED',
        dataOrigin: 'SYNTHETIC_DEMO',
        createdAt: now,
        updatedAt: now,
      });

      const stagedRow = {
        id: 'row-pub-101',
        batchId: batch.id,
        sourceRowNumber: 2,
        rawData: { facility_name: 'Dharwad Community Hospital', category: 'HOSPITAL', city: 'Dharwad' },
        normalizedData: { name: 'Dharwad Community Hospital', category: 'HOSPITAL', 'location.city': 'Dharwad' },
        validationStatus: 'VALID' as const,
        issues: [],
        mode: 'CREATE' as const,
      };
      await importRepo.saveStagedRows([stagedRow]);

      // Execute Controlled Publication
      const pubResult = await bulkImportService.publishApprovedBatch({
        batchId: batch.id,
        reviewerId: 'user-ops-reviewer-001',
        verificationOptions: {
          verificationState: 'FACILITY_REPORTED',
          sourceType: 'GOVERNMENT_PUBLICATION',
          sourceOrganization: 'Karnataka Department of Health',
          sourceTitle: 'Statutory Health Directory 2026',
          verificationNotes: 'Verified against statutory gazette.',
        },
      });

      assert.strictEqual(pubResult.publishedRows, 1);
      assert.strictEqual(pubResult.batch.status, 'PUBLISHED');

      // Verify the staged row is marked as published
      const updatedRow = await importRepo.getStagedRowById(stagedRow.id);
      assert.ok(updatedRow?.publishedRevisionId);
      assert.ok(updatedRow?.publishedAt);

      // Verify canonical SourceProvenance was created
      const sources = await dataRepo.listSources();
      const createdSource = sources.find((s) => s.sourceTitle === 'Statutory Health Directory 2026');
      assert.ok(createdSource);
      assert.strictEqual(createdSource.reviewedBy, 'user-ops-reviewer-001');

      // Verify universal AuditLog entry
      const auditTrail = await dataRepo.getAuditTrail();
      const pubAudit = auditTrail.find((a) => a.action === 'IMPORT_PUBLISHED' && a.entityId === batch.id);
      assert.ok(pubAudit);
      assert.strictEqual(pubAudit.actorId, 'user-ops-reviewer-001');

      // Verify Platform Notification was dispatched
      const notifs = await notifRepo.listByUserId('user-ops-researcher-001');
      assert.ok(notifs.some((n) => n.title === 'Bulk Import Row Published'));
    });

    it('should block double-publication of already published rows', async () => {
      const batch = await importRepo.getBatchById('import-batch-001'); // Seeded as PUBLISHED
      assert.ok(batch);

      await assert.rejects(
        bulkImportService.publishApprovedBatch({
          batchId: batch.id,
          reviewerId: 'user-ops-reviewer-001',
          verificationOptions: {
            verificationState: 'MEDIMESH_VERIFIED',
            sourceType: 'GOVERNMENT_PUBLICATION',
            sourceOrganization: 'Govt Org',
            sourceTitle: 'Govt Gazette',
          },
        }),
        /Only 'APPROVED' batches can be published/
      );
    });
  });

  // =========================================================================
  // 13. Adversarial Review Remediations & High-Value Regression Suite
  // =========================================================================
  describe('13. Adversarial Review Remediations & Regression Suite', () => {
    // -----------------------------------------------------------------------
    // Finding 1 & Test 1: TARIFF Publication Contract & Normalization
    // -----------------------------------------------------------------------
    it('F1 & T1: should successfully publish TARIFF CREATE import using canonical amount', async () => {
      const now = new Date().toISOString();
      const batch = await importRepo.createBatch({
        id: 'batch-f1-tariff-amount',
        batchName: 'Tariff Canonical Import',
        targetEntityType: 'TARIFF',
        format: 'CSV',
        fileMetadata: {
          originalFilename: 'tariffs.csv',
          sanitizedFilename: 'tariffs.csv',
          mimeType: 'text/csv',
          sizeBytes: 300,
          checksumSha256: 'hash-f1-01',
          uploadedAt: now,
        },
        schemaVersion: '1.0',
        status: 'APPROVED',
        mode: 'CREATE',
        columnMappings: [],
        counts: { totalRows: 1, validRows: 1, warningRows: 0, errorRows: 0, duplicateRows: 0, skippedRows: 0 },
        uploaderId: 'user-ops-researcher-001',
        reviewerId: 'user-ops-reviewer-001',
        sourceCitation: 'Karnataka Health Gazette 2026',
        sourceType: 'GOVERNMENT_PUBLICATION',
        verificationState: 'FACILITY_REPORTED',
        dataOrigin: 'SYNTHETIC_DEMO',
        createdAt: now,
        updatedAt: now,
      });

      const stagedRow = {
        id: 'row-f1-tariff-001',
        batchId: batch.id,
        sourceRowNumber: 2,
        rawData: { facilityId: 'kims-hubballi', serviceId: 'svc-001', amount: '850', unit: 'per consultation' },
        normalizedData: { facilityId: 'kims-hubballi', serviceId: 'svc-001', amount: 850, unit: 'per consultation' },
        validationStatus: 'VALID' as const,
        issues: [],
        mode: 'CREATE' as const,
      };
      await importRepo.saveStagedRows([stagedRow]);

      const pubResult = await bulkImportService.publishApprovedBatch({
        batchId: batch.id,
        reviewerId: 'user-ops-reviewer-001',
        verificationOptions: {
          verificationState: 'FACILITY_REPORTED',
          sourceType: 'GOVERNMENT_PUBLICATION',
          sourceOrganization: 'Karnataka Health Dept',
          sourceTitle: 'Karnataka Health Gazette 2026',
        },
      });

      assert.strictEqual(pubResult.publishedRows, 1);
      assert.strictEqual(pubResult.batch.status, 'PUBLISHED');

      const tariffs = await dataRepo.listAllTariffs({ includeExpired: true });
      const publishedTariff = tariffs.find((t) => t.facilityId === 'kims-hubballi' && t.amount === 850);
      assert.ok(publishedTariff, 'Tariff with amount 850 must be created in repository');
      assert.strictEqual(publishedTariff.unit, 'per consultation');
    });

    it('F1: should normalize supported alias standardRateInr to canonical amount and publish', async () => {
      const now = new Date().toISOString();
      const batch = await importRepo.createBatch({
        id: 'batch-f1-tariff-alias',
        batchName: 'Tariff Alias Import',
        targetEntityType: 'TARIFF',
        format: 'CSV',
        fileMetadata: {
          originalFilename: 'tariffs_alias.csv',
          sanitizedFilename: 'tariffs_alias.csv',
          mimeType: 'text/csv',
          sizeBytes: 300,
          checksumSha256: 'hash-f1-02',
          uploadedAt: now,
        },
        schemaVersion: '1.0',
        status: 'APPROVED',
        mode: 'CREATE',
        columnMappings: [],
        counts: { totalRows: 1, validRows: 1, warningRows: 0, errorRows: 0, duplicateRows: 0, skippedRows: 0 },
        uploaderId: 'user-ops-researcher-001',
        reviewerId: 'user-ops-reviewer-001',
        sourceCitation: 'Govt Circular 2026',
        sourceType: 'GOVERNMENT_PUBLICATION',
        verificationState: 'FACILITY_REPORTED',
        dataOrigin: 'SYNTHETIC_DEMO',
        createdAt: now,
        updatedAt: now,
      });

      const stagedRow = {
        id: 'row-f1-tariff-002',
        batchId: batch.id,
        sourceRowNumber: 2,
        rawData: { facilityId: 'kims-hubballi', serviceId: 'svc-002', standardRateInr: '1250', unit: 'per procedure' },
        normalizedData: { facilityId: 'kims-hubballi', serviceId: 'svc-002', standardRateInr: 1250, unit: 'per procedure' },
        validationStatus: 'VALID' as const,
        issues: [],
        mode: 'CREATE' as const,
      };
      await importRepo.saveStagedRows([stagedRow]);

      const pubResult = await bulkImportService.publishApprovedBatch({
        batchId: batch.id,
        reviewerId: 'user-ops-reviewer-001',
        verificationOptions: {
          verificationState: 'FACILITY_REPORTED',
          sourceType: 'GOVERNMENT_PUBLICATION',
          sourceOrganization: 'Govt Org',
          sourceTitle: 'Govt Circular 2026',
        },
      });

      assert.strictEqual(pubResult.publishedRows, 1);
      assert.strictEqual(pubResult.batch.status, 'PUBLISHED');

      const tariffs = await dataRepo.listAllTariffs({ includeExpired: true });
      const publishedTariff = tariffs.find((t) => t.facilityId === 'kims-hubballi' && t.amount === 1250);
      assert.ok(publishedTariff, 'Tariff must normalize standardRateInr to canonical amount 1250');
    });

    it('F1: should reject missing amount or non-whitelisted tariff fields during validation', () => {
      // Missing amount
      const rowMissingAmount = BulkImportValidator.validateRow({
        rowNumber: 2,
        normalizedData: {
          facilityId: 'kims-hubballi',
          serviceId: 'svc-001',
          unit: 'per consultation',
        },
        schema: TARIFF_IMPORT_SCHEMA,
        mode: 'CREATE',
        batchId: 'batch-f1-val',
        rowId: 'row-val-01',
      });
      assert.strictEqual(rowMissingAmount.validationStatus, 'INVALID');
      assert.ok(rowMissingAmount.issues.some((i) => i.field === 'amount'));

      // Prohibited clinical/sensitive field
      const rowNonWhitelisted = BulkImportValidator.validateRow({
        rowNumber: 3,
        normalizedData: {
          facilityId: 'hosp-001',
          serviceId: 'svc-001',
          amount: 500,
          patientDiagnosis: 'Hypertension',
        },
        schema: TARIFF_IMPORT_SCHEMA,
        mode: 'CREATE',
        batchId: 'batch-f1-val',
        rowId: 'row-val-02',
      });
      assert.strictEqual(rowNonWhitelisted.validationStatus, 'INVALID');
      assert.ok(rowNonWhitelisted.issues.some((i) => i.ruleId === 'PROHIBITED_FIELD_DETECTED'));
    });

    // -----------------------------------------------------------------------
    // Finding 2 & Test 2: HOSPITAL_PROFILE facilityId Whitelist Conflict
    // -----------------------------------------------------------------------
    it('F2 & T2: should successfully publish HOSPITAL_PROFILE UPDATE without passing facilityId into adapter whitelist', async () => {
      const facilityId = 'hosp-001';
      const initialProfile = await dataRepo.getProfileByFacilityId(facilityId);
      assert.ok(initialProfile, 'Seeded hospital profile must exist');

      const now = new Date().toISOString();
      const batch = await importRepo.createBatch({
        id: 'batch-f2-hosp-prof',
        batchName: 'Hospital Profile Update Import',
        targetEntityType: 'HOSPITAL_PROFILE',
        format: 'CSV',
        fileMetadata: {
          originalFilename: 'hospital_profiles.csv',
          sanitizedFilename: 'hospital_profiles.csv',
          mimeType: 'text/csv',
          sizeBytes: 400,
          checksumSha256: 'hash-f2-01',
          uploadedAt: now,
        },
        schemaVersion: '1.0',
        status: 'APPROVED',
        mode: 'UPDATE',
        columnMappings: [],
        counts: { totalRows: 1, validRows: 1, warningRows: 0, errorRows: 0, duplicateRows: 0, skippedRows: 0 },
        uploaderId: 'user-ops-researcher-001',
        reviewerId: 'user-ops-reviewer-001',
        sourceCitation: 'Annual Hospital Survey 2026',
        sourceType: 'FACILITY_REPORTED',
        verificationState: 'FACILITY_REPORTED',
        dataOrigin: 'SYNTHETIC_DEMO',
        createdAt: now,
        updatedAt: now,
      });

      const stagedRow = {
        id: 'row-f2-prof-001',
        batchId: batch.id,
        sourceRowNumber: 2,
        rawData: {
          facilityId,
          hospitalType: 'TERTIARY_REFERRAL',
          bedCapacityTotal: '650',
          icuBedCapacity: '80',
        },
        normalizedData: {
          facilityId,
          hospitalType: 'TERTIARY_REFERRAL',
          bedCapacityTotal: 650,
          icuBedCapacity: 80,
        },
        validationStatus: 'VALID' as const,
        issues: [],
        mode: 'UPDATE' as const,
        targetEntityId: facilityId,
      };
      await importRepo.saveStagedRows([stagedRow]);

      const pubResult = await bulkImportService.publishApprovedBatch({
        batchId: batch.id,
        reviewerId: 'user-ops-reviewer-001',
        verificationOptions: {
          verificationState: 'FACILITY_REPORTED',
          sourceType: 'FACILITY_REPORTED',
          sourceOrganization: 'Hospital Board',
          sourceTitle: 'Annual Hospital Survey 2026',
        },
      });

      assert.strictEqual(pubResult.publishedRows, 1);
      assert.strictEqual(pubResult.batch.status, 'PUBLISHED');

      const updatedProfile = await dataRepo.getProfileByFacilityId(facilityId);
      assert.ok(updatedProfile);
      assert.strictEqual(updatedProfile.bedCapacityTotal, 650);
      assert.strictEqual(updatedProfile.icuBedCapacity, 80);
      assert.strictEqual(updatedProfile.hospitalType, 'TERTIARY_REFERRAL');
    });

    // -----------------------------------------------------------------------
    // Test 3: SERVICE CREATE End-to-End Publication
    // -----------------------------------------------------------------------
    it('T3: should successfully publish SERVICE CREATE end-to-end', async () => {
      const now = new Date().toISOString();
      const batch = await importRepo.createBatch({
        id: 'batch-t3-service',
        batchName: 'Service Capability Import',
        targetEntityType: 'SERVICE',
        format: 'CSV',
        fileMetadata: {
          originalFilename: 'services.csv',
          sanitizedFilename: 'services.csv',
          mimeType: 'text/csv',
          sizeBytes: 300,
          checksumSha256: 'hash-t3-01',
          uploadedAt: now,
        },
        schemaVersion: '1.0',
        status: 'APPROVED',
        mode: 'CREATE',
        columnMappings: [],
        counts: { totalRows: 1, validRows: 1, warningRows: 0, errorRows: 0, duplicateRows: 0, skippedRows: 0 },
        uploaderId: 'user-ops-researcher-001',
        reviewerId: 'user-ops-reviewer-001',
        sourceCitation: 'Clinical Services Registry 2026',
        sourceType: 'GOVERNMENT_PUBLICATION',
        verificationState: 'FACILITY_REPORTED',
        dataOrigin: 'SYNTHETIC_DEMO',
        createdAt: now,
        updatedAt: now,
      });

      const stagedRow = {
        id: 'row-t3-srv-001',
        batchId: batch.id,
        sourceRowNumber: 2,
        rawData: {
          name: 'Advanced Interventional Cardiology',
          category: 'CARDIOLOGY',
          description: 'Catheter-based structural heart interventions and stenting.',
        },
        normalizedData: {
          name: 'Advanced Interventional Cardiology',
          category: 'CARDIOLOGY',
          description: 'Catheter-based structural heart interventions and stenting.',
        },
        validationStatus: 'VALID' as const,
        issues: [],
        mode: 'CREATE' as const,
      };
      await importRepo.saveStagedRows([stagedRow]);

      const pubResult = await bulkImportService.publishApprovedBatch({
        batchId: batch.id,
        reviewerId: 'user-ops-reviewer-001',
        verificationOptions: {
          verificationState: 'FACILITY_REPORTED',
          sourceType: 'GOVERNMENT_PUBLICATION',
          sourceOrganization: 'National Health Board',
          sourceTitle: 'Clinical Services Registry 2026',
        },
      });

      assert.strictEqual(pubResult.publishedRows, 1);
      assert.strictEqual(pubResult.batch.status, 'PUBLISHED');

      const allServices = await dataRepo.listServices();
      const publishedService = allServices.find((s) => s.name === 'Advanced Interventional Cardiology');
      assert.ok(publishedService, 'Service must be created in repository');
      assert.strictEqual(publishedService.category, 'CARDIOLOGY');
    });

    // -----------------------------------------------------------------------
    // Finding 3 & Test 4: XLSX Sparse/Offset Column Misalignment
    // -----------------------------------------------------------------------
    it('F3 & T4: should accurately parse sparse/offset XLSX columns when column A is blank and headers are in B and D', () => {
      // Col A is empty. Col B is hospital_name, Col C is empty, Col D is facility_type
      const sparseArchive = createSparseMockXlsxArchive({
        sheetName: 'Clinics',
        headerCells: [
          { col: 'B', value: 'hospital_name' },
          { col: 'D', value: 'facility_type' },
        ],
        dataRows: [
          [
            { col: 'B', value: 'Hubballi Community Hospital' },
            { col: 'D', value: 'HOSPITAL' },
          ],
          [
            { col: 'B', value: 'Belagavi Specialty Clinic' },
            { col: 'D', value: 'CLINIC' },
          ],
        ],
      });

      const parsed = XlsxParser.parse(sparseArchive, 'Clinics');

      assert.deepStrictEqual(parsed.headers, ['hospital_name', 'facility_type']);
      assert.strictEqual(parsed.rows.length, 2);

      // Verify row 1 reads physical column B and D accurately without offset drift into A
      assert.strictEqual(parsed.rows[0].data['hospital_name'], 'Hubballi Community Hospital');
      assert.strictEqual(parsed.rows[0].data['facility_type'], 'HOSPITAL');

      // Verify row 2
      assert.strictEqual(parsed.rows[1].data['hospital_name'], 'Belagavi Specialty Clinic');
      assert.strictEqual(parsed.rows[1].data['facility_type'], 'CLINIC');
    });

    // -----------------------------------------------------------------------
    // Finding 5 & Test 5: Column Mapping Collision Detection
    // -----------------------------------------------------------------------
    it('F5 & T5: should detect and reject column alias collisions that map to the same canonical field', async () => {
      // Both 'hospital_name' and 'facility_name' alias to canonical 'name' in FACILITY_IMPORT_SCHEMA
      const fileHeaders = ['hospital_name', 'facility_name', 'category', 'city'];
      const mappingRes = ColumnMapper.resolve(fileHeaders, FACILITY_IMPORT_SCHEMA);

      assert.strictEqual(mappingRes.ambiguousMappings.length, 1);
      assert.ok(mappingRes.ambiguousMappings[0].includes("'name' is mapped to multiple source headers"));

      // Attempting to process batch with colliding columns must fail immediately with actionable error
      const collisionCsv = 'hospital_name,facility_name,category,city\nHospital A,Hospital B,HOSPITAL,Bengaluru\n';
      const now = new Date().toISOString();
      const collidingBatch = await bulkImportService.createBatch({
        batchName: 'Collision Test Batch',
        targetEntityType: 'FACILITY',
        format: 'CSV',
        fileMetadata: {
          originalFilename: 'collision.csv',
          sanitizedFilename: 'collision.csv',
          mimeType: 'text/csv',
          sizeBytes: 100,
          checksumSha256: 'hash-col-01',
          uploadedAt: now,
        },
        fileContent: Buffer.from(collisionCsv),
        uploaderId: 'user-ops-researcher-001',
        sourceCitation: 'Test Citation',
        mode: 'CREATE',
      });

      await assert.rejects(
        bulkImportService.processBatch(collidingBatch.id, collisionCsv),
        /Column Mapping Collision/
      );

      // Explicit custom mappings resolve the collision cleanly
      const resolvedBatch = await bulkImportService.createBatch({
        batchName: 'Resolved Collision Batch',
        targetEntityType: 'FACILITY',
        format: 'CSV',
        fileMetadata: {
          originalFilename: 'collision_resolved.csv',
          sanitizedFilename: 'collision_resolved.csv',
          mimeType: 'text/csv',
          sizeBytes: 100,
          checksumSha256: 'hash-col-02',
          uploadedAt: now,
        },
        fileContent: Buffer.from(collisionCsv),
        uploaderId: 'user-ops-researcher-001',
        sourceCitation: 'Test Citation',
        mode: 'CREATE',
        customColumnMappings: {
          hospital_name: 'name',
          facility_name: 'notes',
          category: 'category',
          city: 'location.city',
        },
      });

      await bulkImportService.processBatch(resolvedBatch.id, collisionCsv);
      const stagedBatch = await importRepo.getBatchById(resolvedBatch.id);
      assert.ok(stagedBatch);
      assert.strictEqual(stagedBatch.status, 'STAGED');
    });

    // -----------------------------------------------------------------------
    // Finding 6 & Test 6: Clinical Safety Contextual Validation (Oncology Support)
    // -----------------------------------------------------------------------
    it('F6 & T6: should allow legitimate oncology services/departments while rejecting patient-level PHI and diagnoses', () => {
      // 1. Legitimate oncology service name -> VALID
      const rowValidOncology = BulkImportValidator.validateRow({
        rowNumber: 2,
        normalizedData: {
          name: 'Chemotherapy Day Care',
          category: 'ONCOLOGY',
          description: 'Outpatient intravenous chemotherapy infusion and monitoring.',
        },
        schema: SERVICE_IMPORT_SCHEMA,
        mode: 'CREATE',
        batchId: 'batch-f6',
        rowId: 'row-f6-01',
      });
      assert.strictEqual(rowValidOncology.validationStatus, 'VALID');
      assert.strictEqual(rowValidOncology.issues.length, 0);

      // 2. Legitimate oncology clinic -> VALID
      const rowValidCarcinoma = BulkImportValidator.validateRow({
        rowNumber: 3,
        normalizedData: {
          name: 'Oncology Carcinoma Clinic',
          category: 'ONCOLOGY',
          description: 'Specialist multidisciplinary consultation for solid tumors.',
        },
        schema: SERVICE_IMPORT_SCHEMA,
        mode: 'CREATE',
        batchId: 'batch-f6',
        rowId: 'row-f6-02',
      });
      assert.strictEqual(rowValidCarcinoma.validationStatus, 'VALID');
      assert.strictEqual(rowValidCarcinoma.issues.length, 0);

      // 3. Patient-level diagnostic phrase in SERVICE -> REJECTED
      const rowPatientDiag = BulkImportValidator.validateRow({
        rowNumber: 4,
        normalizedData: {
          name: 'Inpatient Oncology Ward',
          category: 'ONCOLOGY',
          description: 'Patient diagnosed with metastatic carcinoma undergoing active protocol.',
        },
        schema: SERVICE_IMPORT_SCHEMA,
        mode: 'CREATE',
        batchId: 'batch-f6',
        rowId: 'row-f6-03',
      });
      assert.strictEqual(rowPatientDiag.validationStatus, 'INVALID');
      assert.ok(rowPatientDiag.issues.some((i) => i.ruleId === 'CONTENT_SAFETY_VIOLATION'));

      // 4. Prescription/PHI phrase in SERVICE -> REJECTED
      const rowPrescription = BulkImportValidator.validateRow({
        rowNumber: 5,
        normalizedData: {
          name: 'Chemo Infusion Desk',
          category: 'ONCOLOGY',
          description: 'Prescription for cisplatin dosage 50mg per patient chart.',
        },
        schema: SERVICE_IMPORT_SCHEMA,
        mode: 'CREATE',
        batchId: 'batch-f6',
        rowId: 'row-f6-04',
      });
      assert.strictEqual(rowPrescription.validationStatus, 'INVALID');
      assert.ok(rowPrescription.issues.some((i) => i.ruleId === 'CONTENT_SAFETY_VIOLATION'));

      // 5. Promotional superlative claim -> REJECTED
      const rowSuperlative = BulkImportValidator.validateRow({
        rowNumber: 6,
        normalizedData: {
          name: 'Premier Cancer Institute',
          category: 'ONCOLOGY',
          description: 'Ranked #1 hospital in India with 100% cure rate guarantee.',
        },
        schema: SERVICE_IMPORT_SCHEMA,
        mode: 'CREATE',
        batchId: 'batch-f6',
        rowId: 'row-f6-05',
      });
      assert.strictEqual(rowSuperlative.validationStatus, 'INVALID');
      assert.ok(rowSuperlative.issues.some((i) => i.ruleId === 'CONTENT_SAFETY_VIOLATION'));
    });

    // -----------------------------------------------------------------------
    // Finding 7 & Test 7: Partial Publication Failure & Structured Accounting
    // -----------------------------------------------------------------------
    it('F7 & T7: should isolate row-level publication failures, report PARTIALLY_PUBLISHED, and record error accounting', async () => {
      const now = new Date().toISOString();
      const batch = await importRepo.createBatch({
        id: 'batch-f7-partial',
        batchName: 'Partial Publication Test Batch',
        targetEntityType: 'FACILITY',
        format: 'CSV',
        fileMetadata: {
          originalFilename: 'facilities_partial.csv',
          sanitizedFilename: 'facilities_partial.csv',
          mimeType: 'text/csv',
          sizeBytes: 500,
          checksumSha256: 'hash-f7-01',
          uploadedAt: now,
        },
        schemaVersion: '1.0',
        status: 'APPROVED',
        mode: 'CREATE',
        columnMappings: [],
        counts: { totalRows: 3, validRows: 3, warningRows: 0, errorRows: 0, duplicateRows: 0, skippedRows: 0 },
        uploaderId: 'user-ops-researcher-001',
        reviewerId: 'user-ops-reviewer-001',
        sourceCitation: 'Public Health Registry 2026',
        sourceType: 'GOVERNMENT_PUBLICATION',
        verificationState: 'FACILITY_REPORTED',
        dataOrigin: 'SYNTHETIC_DEMO',
        createdAt: now,
        updatedAt: now,
      });

      // Row 1: Valid Facility
      const row1 = {
        id: 'row-f7-001',
        batchId: batch.id,
        sourceRowNumber: 2,
        rawData: { facility_name: 'Hubballi Health Center', category: 'CLINIC', city: 'Hubballi' },
        normalizedData: { name: 'Hubballi Health Center', category: 'CLINIC', 'location.city': 'Hubballi' },
        validationStatus: 'VALID' as const,
        issues: [],
        mode: 'CREATE' as const,
      };

      // Row 2: Invalid Data that triggers publication adapter validation failure (missing name and invalid category)
      const row2 = {
        id: 'row-f7-002',
        batchId: batch.id,
        sourceRowNumber: 3,
        rawData: { facility_name: '', category: '', city: 'Dharwad' },
        normalizedData: { name: '', category: '', 'location.city': 'Dharwad' },
        validationStatus: 'VALID' as const, // approved in review despite flaw
        issues: [],
        mode: 'CREATE' as const,
      };

      // Row 3: Valid Facility
      const row3 = {
        id: 'row-f7-003',
        batchId: batch.id,
        sourceRowNumber: 4,
        rawData: { facility_name: 'Belagavi Community Clinic', category: 'CLINIC', city: 'Belagavi' },
        normalizedData: { name: 'Belagavi Community Clinic', category: 'CLINIC', 'location.city': 'Belagavi' },
        validationStatus: 'VALID' as const,
        issues: [],
        mode: 'CREATE' as const,
      };

      await importRepo.saveStagedRows([row1, row2, row3]);

      const pubResult = await bulkImportService.publishApprovedBatch({
        batchId: batch.id,
        reviewerId: 'user-ops-reviewer-001',
        verificationOptions: {
          verificationState: 'FACILITY_REPORTED',
          sourceType: 'GOVERNMENT_PUBLICATION',
          sourceOrganization: 'Health Authority',
          sourceTitle: 'Public Health Registry 2026',
        },
      });

      // Verify outcomes: 2 published, 1 failed, status PARTIALLY_PUBLISHED
      assert.strictEqual(pubResult.publishedRows, 2);
      assert.strictEqual(pubResult.failedRows, 1);
      assert.strictEqual(pubResult.batch.status, 'PARTIALLY_PUBLISHED');

      // Verify structured publicationErrors
      assert.ok(pubResult.batch.publicationErrors);
      assert.strictEqual(pubResult.batch.publicationErrors.length, 1);
      assert.strictEqual(pubResult.batch.publicationErrors[0].rowId, 'row-f7-002');
      assert.strictEqual(pubResult.batch.publicationErrors[0].rowNumber, 3);

      // Verify row 1 and row 3 are published
      const updatedRow1 = await importRepo.getStagedRowById('row-f7-001');
      const updatedRow2 = await importRepo.getStagedRowById('row-f7-002');
      const updatedRow3 = await importRepo.getStagedRowById('row-f7-003');

      assert.ok(updatedRow1?.publishedRevisionId);
      assert.strictEqual(updatedRow2?.publishedRevisionId, undefined);
      assert.ok(updatedRow3?.publishedRevisionId);

      // Verify audit trail recorded failure
      const auditTrail = await dataRepo.getAuditTrail();
      const failureAudit = auditTrail.find(
        (a) => a.action === 'IMPORT_ROW_REJECTED' && a.entityId === 'row-f7-002'
      );
      assert.ok(failureAudit);
    });

    // -----------------------------------------------------------------------
    // Finding 8 & Test 9: Date Validation & Calendar Leap Years
    // -----------------------------------------------------------------------
    it('F8 & T9: should validate calendar validity, leap years, and reject impossible or inverted dates', () => {
      // Valid calendar date
      assert.strictEqual(RowNormalizationService.normalizeDate('31/12/2025'), '2025-12-31');

      // Valid leap year day (2024 is a leap year)
      assert.strictEqual(RowNormalizationService.normalizeDate('29/02/2024'), '2024-02-29');

      // Invalid leap day (2025 is NOT a leap year) -> impossible date kept as raw unnormalized string so validator flags it
      assert.strictEqual(RowNormalizationService.normalizeDate('29/02/2025'), '29/02/2025');

      // Impossible calendar day (February 31) -> kept raw unnormalized
      assert.strictEqual(RowNormalizationService.normalizeDate('31/02/2025'), '31/02/2025');

      // Inverted month/day (12/31/2025 with declared DD/MM/YYYY) -> kept raw unnormalized
      assert.strictEqual(RowNormalizationService.normalizeDate('12/31/2025'), '12/31/2025');

      // Excel serial date 45657 -> 2024-12-31
      assert.strictEqual(RowNormalizationService.normalizeDate(45657), '2024-12-31');

      // Validator rejects invalid date value with INVALID_DATE_VALUE error
      const row = BulkImportValidator.validateRow({
        rowNumber: 2,
        normalizedData: {
          facilityId: 'fac-001',
          serviceId: 'srv-001',
          amount: 500,
          effectiveFrom: '2025-02-31', // impossible date
        },
        schema: TARIFF_IMPORT_SCHEMA,
        mode: 'CREATE',
        batchId: 'batch-f8',
        rowId: 'row-f8-01',
      });
      assert.strictEqual(row.validationStatus, 'INVALID');
      assert.ok(row.issues.some((i) => i.ruleId === 'INVALID_DATE_VALUE'));
    });

    // -----------------------------------------------------------------------
    // Finding 9 & Test 10: SERVICE Schema Required Category Discrepancy
    // -----------------------------------------------------------------------
    it('F9 & T10: should enforce category as a required field in SERVICE_IMPORT_SCHEMA during import validation', () => {
      const categoryCol = SERVICE_IMPORT_SCHEMA.columns.find((c) => c.canonicalName === 'category');
      assert.ok(categoryCol);
      assert.strictEqual(categoryCol.required, true, 'Category must be declared required in SERVICE schema');

      const rowMissingCategory = BulkImportValidator.validateRow({
        rowNumber: 2,
        normalizedData: {
          name: 'Emergency Ambulance Coordination',
          description: '24/7 central ambulance dispatch',
        },
        schema: SERVICE_IMPORT_SCHEMA,
        mode: 'CREATE',
        batchId: 'batch-f9',
        rowId: 'row-f9-01',
      });

      assert.strictEqual(rowMissingCategory.validationStatus, 'INVALID');
      assert.ok(rowMissingCategory.issues.some((i) => i.field === 'category' && i.ruleId === 'REQUIRED_FIELD_MISSING'));
    });

    // -----------------------------------------------------------------------
    // Finding 10 & Test 11: XLSX ZIP Bomb & Entry Count Safety Limits
    // -----------------------------------------------------------------------
    it('F10 & T11: should reject suspicious/oversized XLSX archive exceeding entry limits before full expansion', () => {
      const bombFiles: Record<string, Uint8Array> = {
        'xl/workbook.xml': strToU8('<workbook></workbook>'),
      };
      // Add 152 dummy files (exceeding MAX_ZIP_ENTRIES = 150)
      for (let i = 0; i < 152; i++) {
        bombFiles[`file_${i}.txt`] = strToU8('x');
      }
      const bombZip = zipSync(bombFiles);

      assert.throws(
        () => {
          XlsxParser.parse(bombZip);
        },
        /ZIP entry limit exceeded/
      );
    });

    // -----------------------------------------------------------------------
    // Test 8: UPDATE Stale Concurrency Rejection
    // -----------------------------------------------------------------------
    it('T8: should detect and reject stale concurrency during bulk import publication when target entity was modified externally', async () => {
      const facilityId = 'hosp-001';
      const facility = await dataRepo.findById(facilityId);
      assert.ok(facility);

      const now = new Date().toISOString();
      const batch = await importRepo.createBatch({
        id: 'batch-t8-concurrency',
        batchName: 'Stale Concurrency Test Batch',
        targetEntityType: 'FACILITY',
        format: 'CSV',
        fileMetadata: {
          originalFilename: 'facility_update.csv',
          sanitizedFilename: 'facility_update.csv',
          mimeType: 'text/csv',
          sizeBytes: 300,
          checksumSha256: 'hash-t8-01',
          uploadedAt: now,
        },
        schemaVersion: '1.0',
        status: 'APPROVED',
        mode: 'UPDATE',
        columnMappings: [],
        counts: { totalRows: 1, validRows: 1, warningRows: 0, errorRows: 0, duplicateRows: 0, skippedRows: 0 },
        uploaderId: 'user-ops-researcher-001',
        reviewerId: 'user-ops-reviewer-001',
        sourceCitation: 'Hospital Admin Notice',
        sourceType: 'FACILITY_REPORTED',
        verificationState: 'FACILITY_REPORTED',
        dataOrigin: 'SYNTHETIC_DEMO',
        createdAt: now,
        updatedAt: now,
      });

      // Capture submission revision baseline
      const initialHistory = await dataRepo.getRevisionHistory('FACILITY', facilityId);
      const baselineRevisionId = initialHistory.length > 0 ? initialHistory[0].id : `rev-${facilityId}-0`;

      const stagedRow = {
        id: 'row-t8-stale-001',
        batchId: batch.id,
        sourceRowNumber: 2,
        rawData: { facilityId, operatingHours: 'OPD: 08:00 - 20:00' },
        normalizedData: { operatingHours: 'OPD: 08:00 - 20:00' },
        validationStatus: 'VALID' as const,
        issues: [],
        mode: 'UPDATE' as const,
        targetEntityId: facilityId,
        targetRevisionIdAtSubmission: baselineRevisionId,
      };
      await importRepo.saveStagedRows([stagedRow]);

      // Simulate intervening external revision on facility
      await dataRepo.createRevision({
        entityType: 'FACILITY',
        entityId: facilityId,
        revisionNumber: 2,
        changeSummary: 'Intervening emergency phone update',
        previousData: {},
        newData: { 'contact.primaryPhone': '+91 836 222 9999' },
        sourceId: 'src-intervening-t8',
        createdBy: 'admin-external',
      });

      // Attempting publication on the stale row must fail and record error in publicationErrors
      await assert.rejects(
        bulkImportService.publishApprovedBatch({
          batchId: batch.id,
          reviewerId: 'user-ops-reviewer-001',
          verificationOptions: {
            verificationState: 'FACILITY_REPORTED',
            sourceType: 'FACILITY_REPORTED',
            sourceOrganization: 'Hospital Admin',
            sourceTitle: 'Hospital Admin Notice',
          },
        }),
        /All rows failed to publish.*Concurrency Conflict/
      );
    });

    // -----------------------------------------------------------------------
    // Finding 4 & Test 12: LocalImportWorker Scheduled Processing Lifecycle
    // -----------------------------------------------------------------------
    it('F4 & T12: should process queued jobs via LocalImportWorker and verify lifecycle state transitions', async () => {
      const queue = new LocalAsyncImportQueue();
      const worker = new LocalImportWorker(queue);

      let processedBatchId = '';
      worker.setProcessor({
        async processBatch(batchId: string) {
          processedBatchId = batchId;
        },
        async publishBatch() {},
      });

      const queuedJob = await queue.enqueue({
        batchId: 'batch-f4-queue',
        type: 'PARSE_AND_VALIDATE',
        payload: { fileContent: 'facility_name,category,city\nBelagavi Clinic,CLINIC,Belagavi\n' },
      });

      assert.strictEqual(queuedJob.status, 'QUEUED');

      // Start worker
      worker.start();

      // Drain queued jobs
      await worker.drain();
      worker.stop();

      assert.strictEqual(processedBatchId, 'batch-f4-queue');
      const completedJob = await queue.getJob(queuedJob.id);
      assert.ok(completedJob);
      assert.strictEqual(completedJob.status, 'COMPLETED');
      assert.ok(completedJob.completedAt);
    });
  });
});


