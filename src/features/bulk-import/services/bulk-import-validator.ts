/**
 * MEDIMESH INDIA 2.0 — Bulk Import Validator
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Reuses and extends Phase 09 StagingPayloadValidator safety rules:
 * - Checks required schema columns per mode (CREATE vs UPDATE).
 * - Enforces hard safety barriers: zero clinical diagnoses, PHI, patient records,
 *   prescriptions, ratings, rankings, or promotional superlatives ("best hospital").
 * - Validates normalized types (numeric, boolean, ISO dates).
 * - Generates structured, actionable row-level issues (ERROR vs WARNING).
 */

import { isProhibitedField } from '../../corrections/domain/types.ts';
import type {
  ImportSchema,
  RowValidationIssue,
  StagedImportRow,
} from '../domain/types.ts';
import type { ImportMode, RowValidationStatus } from '../domain/enums.ts';

const PROHIBITED_SUPERLATIVES = [
  '#1 hospital',
  '#1 clinic',
  'best hospital',
  'best clinic',
  'top hospital',
  'top clinic',
  'star score',
  'quality score',
  'recommendation score',
  'superlative',
  'guaranteed cure',
  '100% cure',
];

const PROHIBITED_PATIENT_PHI_KEYWORDS = [
  'patient record',
  'patient history',
  'patient name',
  'patient id',
  'patient aadhaar',
  'treatment advice',
  'diagnosed with',
  'patient diagnosis',
  'prescription fee',
  'prescription drugs',
  'prescribed medicine',
  'prescribed for patient',
  'prescribed to',
  'aadhaar',
];

const STRICT_CLINICAL_TERMS = [
  'diagnosis',
  'diagnosed',
  'prescription',
  'prescribed',
  'chemo',
  'carcinoma',
];

export class BulkImportValidator {
  /**
   * Validates a normalized import row against its target schema and mode.
   */
  static validateRow(params: {
    rowNumber: number;
    normalizedData: Record<string, unknown>;
    rawValues?: Record<string, unknown>;
    schema: ImportSchema;
    mode: ImportMode;
    batchId: string;
    rowId: string;
  }): StagedImportRow {
    const { rowNumber, normalizedData, rawValues = {}, schema, mode, batchId, rowId } = params;
    const issues: RowValidationIssue[] = [];

    // 1. Check required columns
    for (const col of schema.columns) {
      if (col.required) {
        const val = normalizedData[col.canonicalName];
        if (val === undefined || val === null || val === '') {
          issues.push({
            rowNumber,
            field: col.canonicalName,
            severity: 'ERROR',
            ruleId: 'REQUIRED_FIELD_MISSING',
            message: `Required column '${col.label}' (${col.canonicalName}) is missing or empty.`,
            originalValue: rawValues[col.canonicalName],
            normalizedValue: val,
          });
        }
      }
    }

    // 2. Allowed fields and prohibited field detection
    const allowedFields = new Set(schema.columns.map((c) => c.canonicalName));

    for (const [key, val] of Object.entries(normalizedData)) {
      const fieldWords = key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/);
      const isHealthClinicalOrProhibited =
        isProhibitedField(key) ||
        fieldWords.some((w) =>
          ['diagnosis', 'prescription', 'patient', 'rating', 'ranking', 'score', 'outcome'].includes(w)
        );

      if (isHealthClinicalOrProhibited && !allowedFields.has(key)) {
        issues.push({
          rowNumber,
          field: key,
          severity: 'ERROR',
          ruleId: 'PROHIBITED_FIELD_DETECTED',
          message: `Field '${key}' is sensitive, clinical, or computed and is strictly prohibited in bulk imports.`,
          originalValue: rawValues[key],
          normalizedValue: val,
        });
      } else if (!allowedFields.has(key)) {
        issues.push({
          rowNumber,
          field: key,
          severity: 'WARNING',
          ruleId: 'NON_SCHEMA_FIELD',
          message: `Field '${key}' is not part of the schema for '${schema.targetEntityType}' and will be ignored.`,
          originalValue: rawValues[key],
          normalizedValue: val,
        });
      }
    }

    // 3. Prohibited clinical terminology and superlative scanner
    for (const [key, val] of Object.entries(normalizedData)) {
      if (typeof val === 'string') {
        const lower = val.toLowerCase();

        // Check global superlatives
        for (const kw of PROHIBITED_SUPERLATIVES) {
          if (lower.includes(kw)) {
            issues.push({
              rowNumber,
              field: key,
              severity: 'ERROR',
              ruleId: 'CONTENT_SAFETY_VIOLATION',
              message: `Field '${key}' contains prohibited promotional superlative claim ('${kw}').`,
              originalValue: rawValues[key],
              normalizedValue: val,
            });
          }
        }

        // Check patient PHI / treatment advice
        for (const kw of PROHIBITED_PATIENT_PHI_KEYWORDS) {
          if (lower.includes(kw)) {
            issues.push({
              rowNumber,
              field: key,
              severity: 'ERROR',
              ruleId: 'CONTENT_SAFETY_VIOLATION',
              message: `Field '${key}' contains prohibited patient record or clinical outcome terminology ('${kw}').`,
              originalValue: rawValues[key],
              normalizedValue: val,
            });
          }
        }

        // Strict clinical terms (diagnosis, prescription):
        // In SERVICE schema, legitimate capability/department names (e.g. "Chemotherapy Day Care", "Carcinoma Screening") are permitted.
        // But patient-level diagnosis or prescription text is blocked everywhere.
        if (schema.targetEntityType !== 'SERVICE') {
          for (const kw of STRICT_CLINICAL_TERMS) {
            if (new RegExp(`\\b${kw}\\b`, 'i').test(lower)) {
              issues.push({
                rowNumber,
                field: key,
                severity: 'ERROR',
                ruleId: 'CONTENT_SAFETY_VIOLATION',
                message: `Field '${key}' contains prohibited diagnostic or prescription terminology ('${kw}').`,
                originalValue: rawValues[key],
                normalizedValue: val,
              });
            }
          }
        } else {
          // Inside SERVICE, check for patient-level diagnoses or prescription phrases
          const patientDiagnosisRegex = /\b(diagnos(is|ed)\s+(with|of\s+patient)|prescription\s+(for|to|dosage)|patient\s+record)\b/i;
          if (patientDiagnosisRegex.test(lower)) {
            issues.push({
              rowNumber,
              field: key,
              severity: 'ERROR',
              ruleId: 'CONTENT_SAFETY_VIOLATION',
              message: `Field '${key}' contains prohibited patient-level diagnostic or prescription content.`,
              originalValue: rawValues[key],
              normalizedValue: val,
            });
          }
        }
      }
    }

    // 4. Data Type Validation
    const colDefMap = new Map(schema.columns.map((c) => [c.canonicalName, c]));

    for (const [field, val] of Object.entries(normalizedData)) {
      const colDef = colDefMap.get(field);
      if (!colDef || val === undefined || val === null) continue;

      if (colDef.type === 'number') {
        if (typeof val !== 'number' || isNaN(val)) {
          issues.push({
            rowNumber,
            field,
            severity: 'ERROR',
            ruleId: 'INVALID_NUMERIC_VALUE',
            message: `Field '${colDef.label}' requires a valid numeric value, but received '${String(val)}'.`,
            originalValue: rawValues[field],
            normalizedValue: val,
          });
        } else if (val < 0 && (field === 'amount' || field === 'bedCapacityTotal' || field === 'icuBedCapacity')) {
          issues.push({
            rowNumber,
            field,
            severity: 'ERROR',
            ruleId: 'NEGATIVE_VALUE_PROHIBITED',
            message: `Field '${colDef.label}' cannot be negative (${val}).`,
            originalValue: rawValues[field],
            normalizedValue: val,
          });
        }
      } else if (colDef.type === 'boolean') {
        if (typeof val !== 'boolean') {
          issues.push({
            rowNumber,
            field,
            severity: 'ERROR',
            ruleId: 'INVALID_BOOLEAN_VALUE',
            message: `Field '${colDef.label}' requires a boolean value (true/false), but received '${String(val)}'.`,
            originalValue: rawValues[field],
            normalizedValue: val,
          });
        }
      } else if (colDef.type === 'date') {
        let isDateValid = false;
        if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
          const [y, m, d] = val.split('-').map((n) => parseInt(n, 10));
          const dt = new Date(Date.UTC(y, m - 1, d));
          isDateValid = dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
        }
        if (!isDateValid) {
          issues.push({
            rowNumber,
            field,
            severity: 'ERROR',
            ruleId: 'INVALID_DATE_VALUE',
            message: `Field '${colDef.label}' requires a valid calendar date in ISO YYYY-MM-DD format, but received '${String(val)}'.`,
            originalValue: rawValues[field],
            normalizedValue: val,
          });
        }
      }
    }

    // 5. Entity-specific domain rules
    if (schema.targetEntityType === 'FACILITY') {
      const pincode = normalizedData['location.postalCode'];
      if (pincode && typeof pincode === 'string') {
        if (!/^\d{6}$/.test(pincode)) {
          issues.push({
            rowNumber,
            field: 'location.postalCode',
            severity: 'WARNING',
            ruleId: 'INVALID_PINCODE_FORMAT',
            message: `PIN code '${pincode}' does not match standard 6-digit Indian PIN format.`,
            originalValue: rawValues['location.postalCode'],
            normalizedValue: pincode,
          });
        }
      }
    }

    // 6. UPDATE Mode Validation & Target Entity Resolution
    let targetEntityId: string | null = null;
    if (mode === 'UPDATE' || schema.targetEntityType === 'HOSPITAL_PROFILE') {
      targetEntityId =
        (normalizedData.targetEntityId as string) ||
        (normalizedData.facilityId as string) ||
        (normalizedData.id as string) ||
        null;

      if (!targetEntityId) {
        issues.push({
          rowNumber,
          field: schema.targetEntityType === 'HOSPITAL_PROFILE' ? 'facilityId' : 'targetEntityId',
          severity: 'ERROR',
          ruleId: 'UPDATE_TARGET_MISSING',
          message: schema.targetEntityType === 'HOSPITAL_PROFILE'
            ? "Hospital Profile import requires a target 'facilityId'."
            : "UPDATE import requires a target entity identifier ('targetEntityId' or 'facilityId').",
          originalValue: rawValues.facilityId ?? rawValues.targetEntityId,
        });
      }
    }

    // Determine status
    const hasErrors = issues.some((i) => i.severity === 'ERROR');
    const hasWarnings = issues.some((i) => i.severity === 'WARNING');

    let validationStatus: RowValidationStatus = 'VALID';
    if (hasErrors) {
      validationStatus = 'INVALID';
    } else if (hasWarnings) {
      validationStatus = 'WARNING';
    }

    return {
      id: rowId,
      batchId,
      sourceRowNumber: rowNumber,
      rawData: rawValues,
      normalizedData,
      validationStatus,
      issues,
      mode,
      targetEntityId,
    };
  }
}
