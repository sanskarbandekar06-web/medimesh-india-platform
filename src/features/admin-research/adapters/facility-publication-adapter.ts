/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * MEDIMESH INDIA 2.0 — Facility Publication Adapter
 *
 * Phase 09: Admin + Research Operations
 *
 * Typed publication adapter for the FACILITY entity:
 * - Owns whitelist for facility contact, location, and operational hours.
 * - Resolves facility baseline and current revision snapshot.
 * - Applies non-destructive mutations linking canonical SourceProvenance.
 */

import type {
  IFacilityRepository,
  IRevisionRepository,
} from '../../data-architecture/repositories/interfaces.ts';
import type { Facility } from '../../data-architecture/domain/index.ts';
import type {
  IPublicationTargetAdapter,
  TargetResolutionResult,
  AdapterValidationResult,
  AdapterMutationResult,
} from './interfaces.ts';

export const FACILITY_ALLOWED_FIELDS = [
  'name',
  'category',
  'ownershipType',
  'description',
  'operatingHours',
  'contact.primaryPhone',
  'contact.emergencyPhone',
  'contact.email',
  'contact.websiteUrl',
  'location.address',
  'location.locality',
  'location.city',
  'location.state',
  'location.district',
  'location.country',
  'location.postalCode',
] as const;

export class FacilityPublicationAdapter implements IPublicationTargetAdapter {
  readonly targetEntityType = 'FACILITY';
  readonly allowedFields = FACILITY_ALLOWED_FIELDS;

  private facilityRepo: IFacilityRepository;
  private revisionRepo: IRevisionRepository;

  constructor(
    facilityRepo: IFacilityRepository,
    revisionRepo: IRevisionRepository
  ) {
    this.facilityRepo = facilityRepo;
    this.revisionRepo = revisionRepo;
  }

  async resolveCurrentTarget(entityId: string): Promise<TargetResolutionResult> {
    let facility = await this.facilityRepo.findById(entityId);
    if (!facility) {
      facility = await this.facilityRepo.findBySlug(entityId);
    }

    if (!facility) {
      return {
        exists: false,
        publishedEntityId: null,
        currentRevisionId: null,
        currentData: null,
        dataOrigin: 'PUBLISHED_PRODUCTION',
      };
    }

    const history = await this.revisionRepo.getRevisionHistory('FACILITY', facility.id);
    const currentRevisionId =
      history.length > 0
        ? history[0].id
        : facility.currentRevisionId || `${facility.id}:${facility.updatedAt}`;

    const currentData: Record<string, unknown> = {
      name: facility.name,
      category: facility.category,
      ownershipType: facility.ownershipType,
      description: facility.description,
      operatingHours: facility.operatingHours,
      'contact.primaryPhone': facility.contact?.primaryPhone,
      'contact.emergencyPhone': facility.contact?.emergencyPhone,
      'contact.email': facility.contact?.email,
      'contact.websiteUrl': facility.contact?.websiteUrl,
      'location.address': facility.location?.address,
      'location.locality': facility.location?.locality,
      'location.city': facility.location?.city,
      'location.state': facility.location?.state,
      'location.district': facility.location?.district,
      'location.country': facility.location?.country,
      'location.postalCode': facility.location?.postalCode,
    };

    return {
      exists: true,
      publishedEntityId: facility.id,
      currentRevisionId,
      currentData,
      dataOrigin: facility.dataOrigin,
    };
  }

  validateStagedPayload(
    mode: 'CREATE' | 'UPDATE',
    payload: Record<string, unknown>
  ): AdapterValidationResult {
    const errors: string[] = [];

    if (mode === 'CREATE') {
      if (!payload.name || typeof payload.name !== 'string' || payload.name.trim() === '') {
        errors.push("Facility creation requires a non-empty 'name'.");
      }
      if (!payload.category || typeof payload.category !== 'string') {
        errors.push("Facility creation requires a valid 'category'.");
      }
    }

    for (const key of Object.keys(payload)) {
      if (!this.allowedFields.includes(key as any)) {
        errors.push(`Field '${key}' is not in the whitelist for target FACILITY.`);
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
      throw new Error(`Facility Adapter Validation Error: ${validation.errors.join('; ')}`);
    }

    if (mode === 'UPDATE') {
      if (!entityId) {
        throw new Error('Facility Adapter Error: Update mode requires a valid entityId.');
      }

      const resolution = await this.resolveCurrentTarget(entityId);
      if (!resolution.exists || !resolution.publishedEntityId) {
        throw new Error(`Facility not found for update with ID '${entityId}'.`);
      }

      const targetId = resolution.publishedEntityId;
      const target = (await this.facilityRepo.findById(targetId))!;

      // Deep mutate fields safely
      const updatedFacility: Facility = {
        ...target,
        sourceId: provenanceId,
        updatedAt: new Date().toISOString(),
      };

      for (const [key, value] of Object.entries(validatedData)) {
        if (key === 'name') updatedFacility.name = String(value);
        else if (key === 'category') updatedFacility.category = value as any;
        else if (key === 'ownershipType') updatedFacility.ownershipType = value as 'Public' | 'Private' | 'Trust/Non-Profit' | 'Autonomous' | undefined;
        else if (key === 'description') updatedFacility.description = String(value);
        else if (key === 'operatingHours') updatedFacility.operatingHours = String(value);
        else if (key.startsWith('contact.')) {
          const subKey = key.split('.')[1] as keyof typeof target.contact;
          updatedFacility.contact = {
            ...updatedFacility.contact,
            [subKey]: value ? String(value) : undefined,
          };
        } else if (key.startsWith('location.')) {
          const subKey = key.split('.')[1] as keyof typeof target.location;
          updatedFacility.location = {
            ...updatedFacility.location,
            [subKey]: value ? String(value) : undefined,
          };
        }
      }

      // Persist in synthetic/in-memory repo store if available
      if ((this.facilityRepo as any).facilities && (this.facilityRepo as any).facilities.set) {
        (this.facilityRepo as any).facilities.set(targetId, updatedFacility);
      }

      return {
        publishedEntityId: targetId,
        appliedData: { ...validatedData },
        previousData: resolution.currentData,
      };
    } else {
      // CREATE Mode
      const slug =
        (validatedData.slug as string) ||
        String(validatedData.name)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '');

      const newFacilityId = `fac-${Date.now()}`;
      const now = new Date().toISOString();

      const newFacility: Facility = {
        id: newFacilityId,
        slug,
        name: String(validatedData.name),
        category: (validatedData.category as any) || 'Hospital',
        ownershipType: validatedData.ownershipType
          ? (validatedData.ownershipType as 'Public' | 'Private' | 'Trust/Non-Profit' | 'Autonomous')
          : undefined,
        description: validatedData.description ? String(validatedData.description) : '',
        operatingHours: validatedData.operatingHours ? String(validatedData.operatingHours) : undefined,
        location: {
          address: validatedData['location.address'] ? String(validatedData['location.address']) : '',
          locality: validatedData['location.locality'] ? String(validatedData['location.locality']) : undefined,
          city: validatedData['location.city'] ? String(validatedData['location.city']) : 'Bengaluru',
          state: validatedData['location.state'] ? String(validatedData['location.state']) : 'Karnataka',
          district: validatedData['location.district'] ? String(validatedData['location.district']) : undefined,
          country: 'India',
          postalCode: validatedData['location.postalCode'] ? String(validatedData['location.postalCode']) : '560001',
        },
        contact: {
          primaryPhone: validatedData['contact.primaryPhone'] ? String(validatedData['contact.primaryPhone']) : '+91-80-00000000',
          emergencyPhone: validatedData['contact.emergencyPhone'] ? String(validatedData['contact.emergencyPhone']) : undefined,
          email: validatedData['contact.email'] ? String(validatedData['contact.email']) : undefined,
          websiteUrl: validatedData['contact.websiteUrl'] ? String(validatedData['contact.websiteUrl']) : undefined,
        },
        workflowStatus: 'PUBLISHED',
        sourceId: provenanceId,
        verificationState: 'PUBLIC_SOURCE',
        dataOrigin: 'PUBLISHED_PRODUCTION',
        isArchived: false,
        createdAt: now,
        updatedAt: now,
      };

      if ((this.facilityRepo as any).facilities && (this.facilityRepo as any).facilities.set) {
        (this.facilityRepo as any).facilities.set(newFacilityId, newFacility);
      }

      return {
        publishedEntityId: newFacilityId,
        appliedData: { ...validatedData },
        previousData: null,
      };
    }
  }
}
