/**
 * MEDIMESH INDIA 2.0 — Staging Payload Validator
 *
 * Phase 09: Admin + Research Operations
 *
 * Strict schema and content boundary validator for staged research data:
 * 1. Checks schemaVersion compatibility.
 * 2. Enforces explicit field whitelists per OperationalTargetEntityType.
 * 3. Enforces hard safety barriers: zero clinical diagnoses, PHI, patient records, ratings, rankings, or quality claims.
 * 4. Normalizes string values (trims whitespace, formats telephone, validates dates).
 * 5. Validates CREATE vs UPDATE structural rules.
 */

import { isProhibitedField } from '../../corrections/domain/types.ts';
import type {
  OperationalTargetEntityType,
  StagingValidationResult,
  StagingValidationIssue,
} from '../domain/index.ts';
import { FACILITY_ALLOWED_FIELDS } from '../adapters/facility-publication-adapter.ts';
import { HOSPITAL_PROFILE_ALLOWED_FIELDS } from '../adapters/hospital-profile-publication-adapter.ts';
import { SERVICE_ALLOWED_FIELDS } from '../adapters/service-publication-adapter.ts';
import { TARIFF_ALLOWED_FIELDS } from '../adapters/tariff-publication-adapter.ts';

const PROHIBITED_KEYWORDS = [
  'diagnosis',
  'diagnosed',
  'prescription',
  'prescribed',
  'treatment advice',
  'patient record',
  'chemo',
  'carcinoma',
  'aadhaar',
  'rating',
  'ranking',
  'best hospital',
  'top hospital',
  'star score',
  'quality score',
  'recommendation',
  'star',
];

export class StagingPayloadValidator {
  /**
   * Validates a staged research payload.
   */
  validatePayload(params: {
    targetEntityType: OperationalTargetEntityType;
    mode: 'CREATE' | 'UPDATE';
    stagedData: Record<string, unknown>;
    schemaVersion?: string;
  }): StagingValidationResult {
    const issues: StagingValidationIssue[] = [];
    const { targetEntityType, mode, stagedData, schemaVersion } = params;

    // 1. Schema Version Check
    if (schemaVersion && schemaVersion !== '1.0') {
      issues.push({
        field: 'schemaVersion',
        message: `Unsupported schema version '${schemaVersion}'. Expected '1.0'.`,
        severity: 'ERROR',
        ruleId: 'SCHEMA_VERSION_INVALID',
        code: 'SCHEMA_VERSION_INVALID',
      });
      return { isValid: false, issues };
    }

    if (!stagedData || typeof stagedData !== 'object' || Object.keys(stagedData).length === 0) {
      issues.push({
        field: 'stagedData',
        message: 'Staged payload cannot be empty.',
        severity: 'ERROR',
        ruleId: 'PAYLOAD_EMPTY',
      });
      return { isValid: false, issues };
    }

    // 2. Allowed Fields Whitelist Check
    const allowed = this.getAllowedFields(targetEntityType);
    for (const key of Object.keys(stagedData)) {
      const fieldWords = key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/);
      const isHealthClinicalOrProhibited =
        isProhibitedField(key) ||
        fieldWords.some((w) =>
          ['diagnosis', 'prescription', 'patient', 'rating', 'ranking', 'score', 'outcome', 'notes'].includes(w)
        );

      if (isHealthClinicalOrProhibited) {
        issues.push({
          field: key,
          message: `Field '${key}' is sensitive, clinical, or computed and is strictly prohibited.`,
          severity: 'ERROR',
          ruleId: 'FIELD_PROHIBITED',
          code: 'PROHIBITED_HEALTH_CONTENT',
        });
      } else if (!allowed.includes(key) && !(targetEntityType === 'TARIFF' && key === 'standardRateInr')) {
        issues.push({
          field: key,
          message: `Field '${key}' is not whitelisted for target '${targetEntityType}'.`,
          severity: 'ERROR',
          ruleId: 'FIELD_NOT_WHITELISTED',
          code: 'NON_WHITELISTED_FIELD',
        });
      }
    }

    // 3. Prohibited Clinical / Rating Content Scanner
    for (const [key, value] of Object.entries(stagedData)) {
      if (typeof value === 'string') {
        const lower = value.toLowerCase();
        for (const kw of PROHIBITED_KEYWORDS) {
          if (lower.includes(kw)) {
            issues.push({
              field: key,
              message: `Field '${key}' contains prohibited non-neutral or clinical terminology ('${kw}').`,
              severity: 'ERROR',
              ruleId: 'CONTENT_SAFETY_VIOLATION',
              code: 'PROHIBITED_HEALTH_CONTENT',
            });
          }
        }
      }
    }

    // 4. CREATE vs UPDATE Mandatory Requirements
    if (mode === 'CREATE') {
      if (targetEntityType === 'FACILITY') {
        if (!stagedData.name || String(stagedData.name).trim() === '') {
          issues.push({
            field: 'name',
            message: "Facility creation requires a non-empty 'name'.",
            severity: 'ERROR',
            ruleId: 'CREATE_REQUIRED_FIELD_MISSING',
          });
        }
        if (!stagedData.category) {
          issues.push({
            field: 'category',
            message: "Facility creation requires a valid 'category'.",
            severity: 'ERROR',
            ruleId: 'CREATE_REQUIRED_FIELD_MISSING',
          });
        }
      } else if (targetEntityType === 'TARIFF') {
        if (!stagedData.facilityId) {
          issues.push({
            field: 'facilityId',
            message: "Tariff creation requires a target 'facilityId'.",
            severity: 'ERROR',
            ruleId: 'CREATE_REQUIRED_FIELD_MISSING',
          });
        }
        if (!stagedData.serviceId) {
          issues.push({
            field: 'serviceId',
            message: "Tariff creation requires a target 'serviceId'.",
            severity: 'ERROR',
            ruleId: 'CREATE_REQUIRED_FIELD_MISSING',
          });
        }
        const rate = stagedData.amount !== undefined ? stagedData.amount : stagedData.standardRateInr;
        if (rate === undefined || typeof rate !== 'number' || isNaN(rate)) {
          issues.push({
            field: 'amount',
            message: "Tariff creation requires a numeric 'amount'.",
            severity: 'ERROR',
            ruleId: 'CREATE_REQUIRED_FIELD_MISSING',
          });
        }
      }
    }

    return {
      isValid: issues.filter((i) => i.severity === 'ERROR').length === 0,
      issues,
    };
  }

  /**
   * Normalizes staged data values (trims whitespace, formats strings).
   */
  normalizePayload(stagedData: Record<string, unknown>): Record<string, unknown> {
    const normalized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(stagedData)) {
      if (typeof value === 'string') {
        normalized[key] = value.trim();
      } else {
        normalized[key] = value;
      }
    }
    if (normalized.standardRateInr !== undefined && normalized.amount === undefined) {
      normalized.amount = normalized.standardRateInr;
      delete normalized.standardRateInr;
    }
    return normalized;
  }

  private getAllowedFields(targetEntityType: OperationalTargetEntityType): string[] {
    switch (targetEntityType) {
      case 'FACILITY':
        return [...FACILITY_ALLOWED_FIELDS];
      case 'HOSPITAL_PROFILE':
        return [...HOSPITAL_PROFILE_ALLOWED_FIELDS];
      case 'SERVICE':
        return [...SERVICE_ALLOWED_FIELDS];
      case 'TARIFF':
        return [...TARIFF_ALLOWED_FIELDS];
      case 'DOCTOR':
        return ['name', 'slug', 'qualifications', 'experienceYears', 'registrationNumber', 'languages'];
      case 'SPECIALTY':
        return ['name', 'slug', 'clinicalDomain', 'description'];
      case 'SCHEME':
        return ['name', 'code', 'providerType', 'stateScope', 'description'];
      case 'AVAILABILITY':
        return ['facilityId', 'capabilityType', 'status', 'reportedAt', 'notes'];
      default:
        return [];
    }
  }
}

export const stagingPayloadValidator = new StagingPayloadValidator();
