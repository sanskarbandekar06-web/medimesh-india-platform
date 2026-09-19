/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * MEDIMESH INDIA 2.0 — Service Publication Adapter
 *
 * Phase 09: Admin + Research Operations
 */

import type {
  IServiceRepository,
  IRevisionRepository,
} from '../../data-architecture/repositories/interfaces.ts';
import type { ServiceCapability } from '../../data-architecture/domain/index.ts';
import type {
  IPublicationTargetAdapter,
  TargetResolutionResult,
  AdapterValidationResult,
  AdapterMutationResult,
} from './interfaces.ts';

export const SERVICE_ALLOWED_FIELDS = [
  'name',
  'slug',
  'category',
  'description',
] as const;

export class ServicePublicationAdapter implements IPublicationTargetAdapter {
  readonly targetEntityType = 'SERVICE';
  readonly allowedFields = SERVICE_ALLOWED_FIELDS;

  private serviceRepo: IServiceRepository;
  private revisionRepo: IRevisionRepository;

  constructor(
    serviceRepo: IServiceRepository,
    revisionRepo: IRevisionRepository
  ) {
    this.serviceRepo = serviceRepo;
    this.revisionRepo = revisionRepo;
  }

  async resolveCurrentTarget(entityId: string): Promise<TargetResolutionResult> {
    let service: ServiceCapability | null = null;
    const services = await this.serviceRepo.listServices();
    service = services.find((s) => s.id === entityId || s.slug === entityId) || null;

    if (!service) {
      return {
        exists: false,
        publishedEntityId: null,
        currentRevisionId: null,
        currentData: null,
        dataOrigin: 'PUBLISHED_PRODUCTION',
      };
    }

    const history = await this.revisionRepo.getRevisionHistory('SERVICE', service.id);
    const currentRevisionId = history.length > 0 ? history[0].id : `rev-${service.id}-0`;

    const currentData: Record<string, unknown> = {
      name: service.name,
      slug: service.slug,
      category: service.category,
      description: service.description,
    };

    return {
      exists: true,
      publishedEntityId: service.id,
      currentRevisionId,
      currentData,
      dataOrigin: 'PUBLISHED_PRODUCTION',
    };
  }

  validateStagedPayload(
    mode: 'CREATE' | 'UPDATE',
    payload: Record<string, unknown>
  ): AdapterValidationResult {
    const errors: string[] = [];

    if (mode === 'CREATE') {
      if (!payload.name || typeof payload.name !== 'string' || payload.name.trim() === '') {
        errors.push("Service creation requires a non-empty 'name'.");
      }
      if (!payload.category || typeof payload.category !== 'string') {
        errors.push("Service creation requires a valid 'category'.");
      }
    }

    for (const key of Object.keys(payload)) {
      if (!this.allowedFields.includes(key as any)) {
        errors.push(`Field '${key}' is not in the whitelist for target SERVICE.`);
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
    _provenanceId: string
  ): Promise<AdapterMutationResult> {
    void _provenanceId;
    const validation = this.validateStagedPayload(mode, validatedData);
    if (!validation.isValid) {
      throw new Error(`Service Adapter Error: ${validation.errors.join('; ')}`);
    }

    if (mode === 'UPDATE') {
      if (!entityId) {
        throw new Error('Service Adapter Error: Update requires valid entityId.');
      }

      const resolution = await this.resolveCurrentTarget(entityId);
      if (!resolution.exists || !resolution.publishedEntityId) {
        throw new Error(`Service not found for update with ID '${entityId}'.`);
      }

      const targetId = resolution.publishedEntityId;
      const services = await this.serviceRepo.listServices();
      const target = services.find((s) => s.id === targetId)!;

      const updatedService: ServiceCapability = {
        ...target,
        name: validatedData.name !== undefined ? String(validatedData.name) : target.name,
        category: validatedData.category !== undefined ? (validatedData.category as any) : target.category,
        description: validatedData.description !== undefined ? String(validatedData.description) : target.description,
      };

      if ((this.serviceRepo as any).services && (this.serviceRepo as any).services.set) {
        (this.serviceRepo as any).services.set(targetId, updatedService);
      }

      return {
        publishedEntityId: targetId,
        appliedData: { ...validatedData },
        previousData: resolution.currentData,
      };
    } else {
      // CREATE Mode
      const serviceId = `svc-${Date.now()}`;
      const slug =
        (validatedData.slug as string) ||
        String(validatedData.name)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '');

      const newService: ServiceCapability = {
        id: serviceId,
        slug,
        name: String(validatedData.name),
        category: (validatedData.category as any) || 'Diagnostic Imaging',
        description: validatedData.description ? String(validatedData.description) : '',
      };

      if ((this.serviceRepo as any).services && (this.serviceRepo as any).services.set) {
        (this.serviceRepo as any).services.set(serviceId, newService);
      }

      return {
        publishedEntityId: serviceId,
        appliedData: { ...validatedData },
        previousData: null,
      };
    }
  }
}
