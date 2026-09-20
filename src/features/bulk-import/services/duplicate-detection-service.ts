/**
 * MEDIMESH INDIA 2.0 — Duplicate Detection Service
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Deterministic duplicate detection:
 * - Detects intra-batch duplicates sharing identical natural keys.
 * - Enforces composite keys per OperationalTargetEntityType:
 *   - FACILITY: name + city + state
 *   - HOSPITAL_PROFILE: facilityId
 *   - SERVICE: name / slug
 *   - TARIFF: facilityId + serviceId
 * - Flags duplicate rows with explicit warnings so reviewers can review collisions.
 */

import type { OperationalTargetEntityType } from '../../admin-research/domain/enums.ts';
import type { StagedImportRow } from '../domain/types.ts';

export class DuplicateDetectionService {
  /**
   * Scans a set of staged rows for intra-batch duplicate records.
   */
  static detectDuplicates(
    rows: StagedImportRow[],
    targetEntityType: OperationalTargetEntityType
  ): StagedImportRow[] {
    const keyToFirstRowIndex = new Map<string, number>();

    return rows.map((row, idx) => {
      const key = this.generateCompositeKey(row.normalizedData, targetEntityType);
      if (!key) return row;

      if (keyToFirstRowIndex.has(key)) {
        const firstRowIndex = keyToFirstRowIndex.get(key)!;
        const firstRow = rows[firstRowIndex];

        const duplicateDetails = `Duplicate of row ${firstRow.sourceRowNumber} (key: ${key})`;

        const updatedIssues = [
          ...row.issues,
          {
            rowNumber: row.sourceRowNumber,
            field: 'duplicateCheck',
            severity: 'WARNING' as const,
            ruleId: 'INTRA_BATCH_DUPLICATE',
            message: duplicateDetails,
          },
        ];

        return {
          ...row,
          isDuplicate: true,
          duplicateDetails,
          issues: updatedIssues,
          validationStatus: row.validationStatus === 'INVALID' ? 'INVALID' : 'WARNING',
        };
      }

      keyToFirstRowIndex.set(key, idx);
      return row;
    });
  }

  /**
   * Generates a deterministic normalized composite key from row data.
   */
  private static generateCompositeKey(
    data: Record<string, unknown>,
    targetEntityType: OperationalTargetEntityType
  ): string | null {
    switch (targetEntityType) {
      case 'FACILITY': {
        const name = String(data.name || '').toLowerCase().trim().replace(/[^a-z0-9]/g, '');
        const city = String(data['location.city'] || '').toLowerCase().trim().replace(/[^a-z0-9]/g, '');
        const state = String(data['location.state'] || '').toLowerCase().trim().replace(/[^a-z0-9]/g, '');
        if (!name) return null;
        return `FACILITY:${name}:${city}:${state}`;
      }
      case 'HOSPITAL_PROFILE': {
        const facilityId = String(data.facilityId || data.targetEntityId || '').toLowerCase().trim();
        if (!facilityId) return null;
        return `HOSPITAL_PROFILE:${facilityId}`;
      }
      case 'SERVICE': {
        const name = String(data.name || '').toLowerCase().trim().replace(/[^a-z0-9]/g, '');
        if (!name) return null;
        return `SERVICE:${name}`;
      }
      case 'TARIFF': {
        const facilityId = String(data.facilityId || '').toLowerCase().trim();
        const serviceId = String(data.serviceId || '').toLowerCase().trim();
        if (!facilityId || !serviceId) return null;
        return `TARIFF:${facilityId}:${serviceId}`;
      }
      default:
        return null;
    }
  }
}
