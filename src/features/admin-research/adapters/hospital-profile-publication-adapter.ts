/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * MEDIMESH INDIA 2.0 — Hospital Profile Publication Adapter
 *
 * Phase 09: Admin + Research Operations
 *
 * Typed publication adapter for HOSPITAL_PROFILE:
 * - Owns whitelist for bed counts, ICU capacity, trauma capability, and emergency intake.
 * - Resolves hospital profile baseline and revision snapshot.
 * - Applies non-destructive mutations linking canonical SourceProvenance.
 */

import type {
  IHospitalRepository,
  IRevisionRepository,
} from '../../data-architecture/repositories/interfaces.ts';
import type { HospitalProfile } from '../../data-architecture/domain/index.ts';
import type {
  IPublicationTargetAdapter,
  TargetResolutionResult,
  AdapterValidationResult,
  AdapterMutationResult,
} from './interfaces.ts';

export const HOSPITAL_PROFILE_ALLOWED_FIELDS = [
  'hospitalType',
  'bedCapacityTotal',
  'icuBedCapacity',
  'traumaCapability',
  'emergencyIntakeOperational',
  'isMedicalCollege',
  'accreditationSummary',
] as const;

export class HospitalProfilePublicationAdapter implements IPublicationTargetAdapter {
  readonly targetEntityType = 'HOSPITAL_PROFILE';
  readonly allowedFields = HOSPITAL_PROFILE_ALLOWED_FIELDS;

  private hospitalRepo: IHospitalRepository;
  private revisionRepo: IRevisionRepository;

  constructor(
    hospitalRepo: IHospitalRepository,
    revisionRepo: IRevisionRepository
  ) {
    this.hospitalRepo = hospitalRepo;
    this.revisionRepo = revisionRepo;
  }

  async resolveCurrentTarget(entityId: string): Promise<TargetResolutionResult> {
    // Attempt lookup by facility ID or matching profile ID
    let profile = await this.hospitalRepo.getProfileByFacilityId(entityId);
    if (!profile && (this.hospitalRepo as any).hospitalProfiles) {
      for (const p of (this.hospitalRepo as any).hospitalProfiles.values()) {
        if (p.id === entityId || p.facilityId === entityId) {
          profile = { ...p };
          break;
        }
      }
    }

    if (!profile) {
      return {
        exists: false,
        publishedEntityId: null,
        currentRevisionId: null,
        currentData: null,
        dataOrigin: 'PUBLISHED_PRODUCTION',
      };
    }

    const history = await this.revisionRepo.getRevisionHistory('HOSPITAL_PROFILE', profile.id);
    const currentRevisionId =
      history.length > 0
        ? history[0].id
        : profile.currentRevisionId || `${profile.id}:${profile.updatedAt}`;

    const currentData: Record<string, unknown> = {
      hospitalType: profile.hospitalType,
      bedCapacityTotal: profile.bedCapacityTotal,
      icuBedCapacity: profile.icuBedCapacity,
      traumaCapability: profile.traumaCapability,
      emergencyIntakeOperational: profile.emergencyIntakeOperational,
      isMedicalCollege: profile.isMedicalCollege,
      accreditationSummary: profile.accreditationSummary,
    };

    return {
      exists: true,
      publishedEntityId: profile.id,
      currentRevisionId,
      currentData,
      dataOrigin: profile.dataOrigin,
    };
  }

  validateStagedPayload(
    _mode: 'CREATE' | 'UPDATE',
    payload: Record<string, unknown>
  ): AdapterValidationResult {
    const errors: string[] = [];

    for (const key of Object.keys(payload)) {
      if (!this.allowedFields.includes(key as any)) {
        errors.push(`Field '${key}' is not in the whitelist for target HOSPITAL_PROFILE.`);
      }
    }

    if (payload.bedCapacityTotal !== undefined && typeof payload.bedCapacityTotal !== 'number') {
      errors.push('bedCapacityTotal must be a numeric integer.');
    }
    if (payload.icuBedCapacity !== undefined && typeof payload.icuBedCapacity !== 'number') {
      errors.push('icuBedCapacity must be a numeric integer.');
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
      throw new Error(`Hospital Profile Adapter Error: ${validation.errors.join('; ')}`);
    }

    if (mode === 'UPDATE') {
      if (!entityId) {
        throw new Error('Hospital Profile Adapter Error: Update requires valid entityId.');
      }

      const resolution = await this.resolveCurrentTarget(entityId);
      if (!resolution.exists || !resolution.publishedEntityId) {
        throw new Error(`Hospital profile not found for update with ID '${entityId}'.`);
      }

      const targetId = resolution.publishedEntityId;
      const target =
        (await this.hospitalRepo.getProfileByFacilityId(entityId)) ||
        (await this.hospitalRepo.getProfileByFacilityId(targetId)) ||
        (resolution.currentData ? ({ ...resolution.currentData, id: targetId, facilityId: entityId } as unknown as HospitalProfile) : null);

      if (!target) {
        throw new Error(`Hospital profile not found for ID '${targetId}'.`);
      }

      const updatedProfile: HospitalProfile = {
        ...target,
        sourceId: provenanceId,
        updatedAt: new Date().toISOString(),
      };

      if (validatedData.hospitalType !== undefined) updatedProfile.hospitalType = validatedData.hospitalType as any;
      if (validatedData.bedCapacityTotal !== undefined) updatedProfile.bedCapacityTotal = Number(validatedData.bedCapacityTotal);
      if (validatedData.icuBedCapacity !== undefined) updatedProfile.icuBedCapacity = Number(validatedData.icuBedCapacity);
      if (validatedData.traumaCapability !== undefined) updatedProfile.traumaCapability = Boolean(validatedData.traumaCapability);
      if (validatedData.emergencyIntakeOperational !== undefined) updatedProfile.emergencyIntakeOperational = Boolean(validatedData.emergencyIntakeOperational);
      if (validatedData.isMedicalCollege !== undefined) updatedProfile.isMedicalCollege = Boolean(validatedData.isMedicalCollege);
      if (validatedData.accreditationSummary !== undefined) updatedProfile.accreditationSummary = String(validatedData.accreditationSummary);

      if ((this.hospitalRepo as any).hospitalProfiles && (this.hospitalRepo as any).hospitalProfiles.set) {
        (this.hospitalRepo as any).hospitalProfiles.set(target.facilityId, updatedProfile);
        (this.hospitalRepo as any).hospitalProfiles.set(target.id, updatedProfile);
      }

      return {
        publishedEntityId: targetId,
        appliedData: { ...validatedData },
        previousData: resolution.currentData,
      };
    } else {
      // CREATE Mode
      const profileId = `prof-${Date.now()}`;
      const now = new Date().toISOString();

      const newProfile: HospitalProfile = {
        id: profileId,
        facilityId: (validatedData.facilityId as string) || `fac-${Date.now()}`,
        hospitalType: (validatedData.hospitalType as any) || 'Multi_Specialty_Hospital',
        bedCapacityTotal: Number(validatedData.bedCapacityTotal) || 100,
        icuBedCapacity: Number(validatedData.icuBedCapacity) || 10,
        traumaCapability: Boolean(validatedData.traumaCapability),
        emergencyIntakeOperational: Boolean(validatedData.emergencyIntakeOperational),
        isMedicalCollege: Boolean(validatedData.isMedicalCollege),
        accreditationSummary: validatedData.accreditationSummary ? String(validatedData.accreditationSummary) : undefined,
        workflowStatus: 'PUBLISHED',
        sourceId: provenanceId,
        verificationState: 'PUBLIC_SOURCE',
        dataOrigin: 'PUBLISHED_PRODUCTION',
        createdAt: now,
        updatedAt: now,
      };

      if ((this.hospitalRepo as any).hospitalProfiles && (this.hospitalRepo as any).hospitalProfiles.set) {
        (this.hospitalRepo as any).hospitalProfiles.set(profileId, newProfile);
      }

      return {
        publishedEntityId: profileId,
        appliedData: { ...validatedData },
        previousData: null,
      };
    }
  }
}
