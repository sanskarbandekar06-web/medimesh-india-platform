/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * MEDIMESH INDIA 2.0 — Tariff Publication Adapter
 *
 * Phase 09: Admin + Research Operations
 */

import type {
  ITariffRepository,
  IRevisionRepository,
} from '../../data-architecture/repositories/interfaces.ts';
import type { TariffItem } from '../../data-architecture/domain/index.ts';
import type {
  IPublicationTargetAdapter,
  TargetResolutionResult,
  AdapterValidationResult,
  AdapterMutationResult,
} from './interfaces.ts';

export const TARIFF_ALLOWED_FIELDS = [
  'facilityId',
  'serviceId',
  'amount',
  'unit',
  'effectiveFrom',
  'effectiveTo',
  'notes',
] as const;

export class TariffPublicationAdapter implements IPublicationTargetAdapter {
  readonly targetEntityType = 'TARIFF';
  readonly allowedFields = TARIFF_ALLOWED_FIELDS;

  private tariffRepo: ITariffRepository;
  private revisionRepo: IRevisionRepository;

  constructor(
    tariffRepo: ITariffRepository,
    revisionRepo: IRevisionRepository
  ) {
    this.tariffRepo = tariffRepo;
    this.revisionRepo = revisionRepo;
  }

  async resolveCurrentTarget(entityId: string): Promise<TargetResolutionResult> {
    const tariffs = await this.tariffRepo.listAllTariffs({ includeExpired: true });
    const tariff = tariffs.find((t) => t.id === entityId);

    if (!tariff) {
      return {
        exists: false,
        publishedEntityId: null,
        currentRevisionId: null,
        currentData: null,
        dataOrigin: 'PUBLISHED_PRODUCTION',
      };
    }

    const history = await this.revisionRepo.getRevisionHistory('TARIFF', tariff.id);
    const currentRevisionId = history.length > 0 ? history[0].id : `rev-${tariff.id}-0`;

    const currentData: Record<string, unknown> = {
      facilityId: tariff.facilityId,
      serviceId: tariff.serviceId,
      amount: tariff.amount,
      unit: tariff.unit,
      currency: tariff.currency,
      effectiveFrom: tariff.effectiveFrom,
      effectiveTo: tariff.effectiveTo,
      notes: tariff.notes,
    };

    return {
      exists: true,
      publishedEntityId: tariff.id,
      currentRevisionId,
      currentData,
      dataOrigin: tariff.dataOrigin,
    };
  }

  validateStagedPayload(
    mode: 'CREATE' | 'UPDATE',
    payload: Record<string, unknown>
  ): AdapterValidationResult {
    const errors: string[] = [];

    if (mode === 'CREATE') {
      if (!payload.facilityId) errors.push("Tariff creation requires 'facilityId'.");
      if (!payload.serviceId) errors.push("Tariff creation requires 'serviceId'.");
      if (payload.amount === undefined || typeof payload.amount !== 'number') {
        errors.push("Tariff creation requires a numeric 'amount'.");
      }
      if (!payload.unit) errors.push("Tariff creation requires a 'unit' (e.g. per day, per procedure).");
    }

    for (const key of Object.keys(payload)) {
      if (!this.allowedFields.includes(key as any)) {
        errors.push(`Field '${key}' is not in the whitelist for target TARIFF.`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  async applyMutation(
    mode: 'CREATE' | 'UPDATE',
    entityId: string | null,
    validatedData: Record<string, unknown>,
    provenanceId: string
  ): Promise<AdapterMutationResult> {
    const validation = this.validateStagedPayload(mode, validatedData);
    if (!validation.isValid) {
      throw new Error(`Tariff Adapter Error: ${validation.errors.join('; ')}`);
    }

    if (mode === 'UPDATE') {
      if (!entityId) throw new Error('Tariff Adapter Error: Update requires valid entityId.');

      const resolution = await this.resolveCurrentTarget(entityId);
      if (!resolution.exists || !resolution.publishedEntityId) {
        throw new Error(`Tariff not found with ID '${entityId}'.`);
      }

      const targetId = resolution.publishedEntityId;
      const tariffs = await this.tariffRepo.listAllTariffs({ includeExpired: true });
      const target = tariffs.find((t) => t.id === targetId)!;

      const updatedTariff: TariffItem = {
        ...target,
        amount:
          validatedData.amount !== undefined
            ? Number(validatedData.amount)
            : target.amount,
        unit:
          validatedData.unit !== undefined
            ? String(validatedData.unit)
            : target.unit,
        effectiveFrom:
          validatedData.effectiveFrom !== undefined
            ? String(validatedData.effectiveFrom)
            : target.effectiveFrom,
        effectiveTo:
          validatedData.effectiveTo !== undefined
            ? String(validatedData.effectiveTo)
            : target.effectiveTo,
        notes: validatedData.notes !== undefined ? String(validatedData.notes) : target.notes,
        sourceId: provenanceId,
        updatedAt: new Date().toISOString(),
      };

      if ((this.tariffRepo as any).tariffs && (this.tariffRepo as any).tariffs.set) {
        (this.tariffRepo as any).tariffs.set(targetId, updatedTariff);
      }

      return {
        publishedEntityId: targetId,
        appliedData: { ...validatedData },
        previousData: resolution.currentData,
      };
    } else {
      // CREATE Mode
      const tariffId = `trf-${Date.now()}`;
      const now = new Date().toISOString();

      const newTariff: TariffItem = {
        id: tariffId,
        facilityId: String(validatedData.facilityId),
        serviceId: String(validatedData.serviceId),
        amount: Number(validatedData.amount),
        currency: 'INR',
        unit: String(validatedData.unit || 'per unit'),
        effectiveFrom: validatedData.effectiveFrom ? String(validatedData.effectiveFrom) : now,
        effectiveTo: validatedData.effectiveTo ? String(validatedData.effectiveTo) : undefined,
        workflowStatus: 'PUBLISHED',
        sourceId: provenanceId,
        verificationState: 'PUBLIC_SOURCE',
        dataOrigin: 'PUBLISHED_PRODUCTION',
        isArchived: false,
        notes: validatedData.notes ? String(validatedData.notes) : undefined,
        createdAt: now,
        updatedAt: now,
      };

      if ((this.tariffRepo as any).tariffs && (this.tariffRepo as any).tariffs.set) {
        (this.tariffRepo as any).tariffs.set(tariffId, newTariff);
      }

      return {
        publishedEntityId: tariffId,
        appliedData: { ...validatedData },
        previousData: null,
      };
    }
  }
}
