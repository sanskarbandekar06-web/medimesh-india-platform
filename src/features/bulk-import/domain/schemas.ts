/**
 * MEDIMESH INDIA 2.0 — Bulk Import Schema Registry
 *
 * Phase 10: Controlled Bulk Import + File Parsing
 *
 * Defines canonical schemas for all supported publication adapter targets:
 * - FACILITY
 * - HOSPITAL_PROFILE
 * - SERVICE
 * - TARIFF
 *
 * Enforces explicit required fields, allowed types, and controlled aliases
 * for deterministic column mapping.
 */

import type { OperationalTargetEntityType } from '../../admin-research/domain/enums.ts';
import type { ImportSchema } from './types.ts';

export const FACILITY_IMPORT_SCHEMA: ImportSchema = {
  schemaId: 'schema-facility-v1',
  version: '1.0',
  targetEntityType: 'FACILITY',
  description: 'Ingestion schema for healthcare facilities and clinics in India.',
  defaultMode: 'CREATE',
  columns: [
    {
      canonicalName: 'name',
      label: 'Facility Name',
      description: 'Official legal or registered name of the healthcare facility',
      type: 'string',
      required: true,
      aliases: ['facility_name', 'hospital_name', 'clinic_name', 'facilityname', 'institution_name', 'provider_name'],
    },
    {
      canonicalName: 'category',
      label: 'Category',
      description: 'Primary facility classification (e.g. HOSPITAL, CLINIC, DIAGNOSTIC_CENTER, PHARMACY)',
      type: 'string',
      required: true,
      aliases: ['facility_type', 'type', 'classification', 'institution_type'],
    },
    {
      canonicalName: 'ownershipType',
      label: 'Ownership Type',
      description: 'Entity ownership (e.g. PUBLIC, PRIVATE, TRUST, NON_PROFIT)',
      type: 'string',
      required: false,
      aliases: ['ownership', 'ownership_type', 'sector', 'management'],
    },
    {
      canonicalName: 'description',
      label: 'Description',
      description: 'Factual operational overview without promotional claims',
      type: 'string',
      required: false,
      aliases: ['about', 'overview', 'details'],
    },
    {
      canonicalName: 'operatingHours',
      label: 'Operating Hours',
      description: 'Standard operating hours schedule (e.g. 24x7, 08:00 - 20:00)',
      type: 'string',
      required: false,
      aliases: ['timings', 'hours', 'schedule', 'opening_hours'],
    },
    {
      canonicalName: 'contact.primaryPhone',
      label: 'Primary Phone',
      description: 'Official public contact telephone number',
      type: 'string',
      required: false,
      aliases: ['phone', 'contact_number', 'telephone', 'mobile', 'primary_phone', 'phone_number'],
    },
    {
      canonicalName: 'contact.emergencyPhone',
      label: 'Emergency Phone',
      description: '24-hour emergency helpline number',
      type: 'string',
      required: false,
      aliases: ['emergency_number', 'emergency_contact', 'ambulance_phone', 'helpline'],
    },
    {
      canonicalName: 'contact.email',
      label: 'Public Email',
      description: 'Public inquiry or patient desk email address',
      type: 'string',
      required: false,
      aliases: ['email', 'email_address', 'contact_email'],
    },
    {
      canonicalName: 'contact.websiteUrl',
      label: 'Website URL',
      description: 'Official verified domain URL',
      type: 'string',
      required: false,
      aliases: ['website', 'url', 'web', 'portal_url'],
    },
    {
      canonicalName: 'location.address',
      label: 'Street Address',
      description: 'Physical building/street address',
      type: 'string',
      required: false,
      aliases: ['address', 'street', 'street_address', 'full_address'],
    },
    {
      canonicalName: 'location.locality',
      label: 'Locality',
      description: 'Neighborhood or sub-district zone',
      type: 'string',
      required: false,
      aliases: ['locality', 'area', 'neighborhood', 'suburb'],
    },
    {
      canonicalName: 'location.city',
      label: 'City',
      description: 'Municipality or metropolitan region',
      type: 'string',
      required: false,
      aliases: ['city', 'town', 'district_headquarters'],
    },
    {
      canonicalName: 'location.district',
      label: 'District',
      description: 'Administrative district',
      type: 'string',
      required: false,
      aliases: ['district', 'revenue_district'],
    },
    {
      canonicalName: 'location.state',
      label: 'State / UT',
      description: 'Indian State or Union Territory',
      type: 'string',
      required: false,
      aliases: ['state', 'province', 'ut'],
    },
    {
      canonicalName: 'location.country',
      label: 'Country',
      description: 'Country of operation (defaults to India)',
      type: 'string',
      required: false,
      aliases: ['country', 'nation'],
    },
    {
      canonicalName: 'location.postalCode',
      label: 'PIN Code',
      description: '6-digit Indian Postal Index Number',
      type: 'string',
      required: false,
      aliases: ['pincode', 'pin_code', 'postal_code', 'zip', 'zip_code'],
    },
  ],
};

export const HOSPITAL_PROFILE_IMPORT_SCHEMA: ImportSchema = {
  schemaId: 'schema-hospital-profile-v1',
  version: '1.0',
  targetEntityType: 'HOSPITAL_PROFILE',
  description: 'Ingestion schema for hospital-specific clinical infrastructure details.',
  defaultMode: 'UPDATE',
  columns: [
    {
      canonicalName: 'facilityId',
      label: 'Target Facility ID',
      description: 'Identifier of the parent Facility record',
      type: 'string',
      required: true,
      aliases: ['hospital_id', 'facility_id', 'target_facility_id'],
    },
    {
      canonicalName: 'hospitalType',
      label: 'Hospital Type',
      description: 'Hospital specialization (e.g. GENERAL, MULTISPECIALTY, SUPERSPECIALTY)',
      type: 'string',
      required: false,
      aliases: ['type', 'hospital_classification'],
    },
    {
      canonicalName: 'bedCapacityTotal',
      label: 'Total Bed Capacity',
      description: 'Total licensed operational inpatient beds',
      type: 'number',
      required: false,
      aliases: ['total_beds', 'beds', 'bed_count', 'capacity'],
    },
    {
      canonicalName: 'icuBedCapacity',
      label: 'ICU Bed Capacity',
      description: 'Total operational intensive care beds',
      type: 'number',
      required: false,
      aliases: ['icu_beds', 'icu_capacity', 'critical_care_beds'],
    },
    {
      canonicalName: 'traumaCapability',
      label: 'Trauma Capability',
      description: 'Designated emergency trauma capability level (e.g. LEVEL_1, NONE)',
      type: 'string',
      required: false,
      aliases: ['trauma_level', 'trauma', 'emergency_trauma'],
    },
    {
      canonicalName: 'emergencyIntakeOperational',
      label: 'Emergency Intake Operational',
      description: 'Flag indicating whether emergency intake is actively open',
      type: 'boolean',
      required: false,
      aliases: ['emergency_open', 'emergency_operational', 'intake_active'],
    },
    {
      canonicalName: 'isMedicalCollege',
      label: 'Medical College Affiliation',
      description: 'Flag indicating teaching hospital or medical college affiliation',
      type: 'boolean',
      required: false,
      aliases: ['medical_college', 'teaching_hospital', 'is_teaching'],
    },
    {
      canonicalName: 'accreditationSummary',
      label: 'Accreditation Summary',
      description: 'Government or statutory accreditation status (e.g. NABH, NABL)',
      type: 'string',
      required: false,
      aliases: ['accreditation', 'accreditations', 'nabh_status'],
    },
  ],
};

export const SERVICE_IMPORT_SCHEMA: ImportSchema = {
  schemaId: 'schema-service-v1',
  version: '1.0',
  targetEntityType: 'SERVICE',
  description: 'Ingestion schema for clinical service capabilities.',
  defaultMode: 'CREATE',
  columns: [
    {
      canonicalName: 'name',
      label: 'Service Name',
      description: 'Canonical name of clinical service or procedure',
      type: 'string',
      required: true,
      aliases: ['service_name', 'procedure_name', 'treatment_name', 'service'],
    },
    {
      canonicalName: 'slug',
      label: 'Service Slug',
      description: 'URL-friendly unique alphanumeric identifier',
      type: 'string',
      required: false,
      aliases: ['service_slug', 'code', 'identifier'],
    },
    {
      canonicalName: 'category',
      label: 'Service Category',
      description: 'High-level medical department or grouping',
      type: 'string',
      required: false,
      aliases: ['department', 'category', 'specialty'],
    },
    {
      canonicalName: 'description',
      label: 'Service Description',
      description: 'Neutral clinical scope explanation',
      type: 'string',
      required: false,
      aliases: ['details', 'overview', 'scope'],
    },
  ],
};

export const TARIFF_IMPORT_SCHEMA: ImportSchema = {
  schemaId: 'schema-tariff-v1',
  version: '1.0',
  targetEntityType: 'TARIFF',
  description: 'Ingestion schema for facility procedure tariffs and standard fee schedules.',
  defaultMode: 'CREATE',
  columns: [
    {
      canonicalName: 'facilityId',
      label: 'Facility ID',
      description: 'Target facility offering this tariff',
      type: 'string',
      required: true,
      aliases: ['hospital_id', 'facility_id', 'hospital_code'],
    },
    {
      canonicalName: 'serviceId',
      label: 'Service ID / Code',
      description: 'Target service capability identifier or slug',
      type: 'string',
      required: true,
      aliases: ['procedure_id', 'service_id', 'service_code'],
    },
    {
      canonicalName: 'amount',
      label: 'Standard Rate (INR)',
      description: 'Published statutory or institutional rate in Indian Rupees',
      type: 'number',
      required: true,
      aliases: ['standardRateInr', 'price', 'rate', 'cost', 'fee', 'charge_inr', 'tariff_inr'],
    },
    {
      canonicalName: 'unit',
      label: 'Tariff Unit',
      description: 'Billing basis (e.g. PER_SESSION, PER_DAY, PACKAGE)',
      type: 'string',
      required: false,
      aliases: ['billing_unit', 'per', 'billing_type'],
    },
    {
      canonicalName: 'effectiveFrom',
      label: 'Effective Date',
      description: 'ISO 8601 date when tariff was gazetted or established',
      type: 'date',
      required: false,
      aliases: ['valid_from', 'effective_date', 'start_date'],
    },
    {
      canonicalName: 'effectiveTo',
      label: 'Expiry Date',
      description: 'ISO 8601 date when tariff schedule expires',
      type: 'date',
      required: false,
      aliases: ['valid_to', 'expiry_date', 'end_date'],
    },
    {
      canonicalName: 'notes',
      label: 'Regulatory Notes',
      description: 'Applicable scheme terms, package inclusions, or government guidelines',
      type: 'string',
      required: false,
      aliases: ['remarks', 'conditions', 'inclusions'],
    },
  ],
};

export class ImportSchemaRegistry {
  private static schemas: Map<OperationalTargetEntityType, ImportSchema> = new Map([
    ['FACILITY', FACILITY_IMPORT_SCHEMA],
    ['HOSPITAL_PROFILE', HOSPITAL_PROFILE_IMPORT_SCHEMA],
    ['SERVICE', SERVICE_IMPORT_SCHEMA],
    ['TARIFF', TARIFF_IMPORT_SCHEMA],
  ]);

  static getSchema(targetEntityType: OperationalTargetEntityType): ImportSchema {
    const schema = this.schemas.get(targetEntityType);
    if (!schema) {
      throw new Error(`Unsupported import target entity type: '${targetEntityType}'.`);
    }
    return schema;
  }

  static hasSchema(targetEntityType: OperationalTargetEntityType): boolean {
    return this.schemas.has(targetEntityType);
  }

  static listSupportedTargets(): OperationalTargetEntityType[] {
    return Array.from(this.schemas.keys());
  }
}
