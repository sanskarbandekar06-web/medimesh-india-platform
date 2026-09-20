/**
 * MEDIMESH INDIA 2.0 — Admin & Research Domain Enums
 *
 * Phase 09: Admin + Research Operations
 *
 * Strongly typed operational domain enumerations:
 * - OperationalRole: Minimal 3-role internal operational access.
 * - OperationalTargetEntityType: Canonical whitelisted entity targets matching Phase 07 and Phase 08.
 * - ResearchRecordStatus: Lifecycle states for research collection and staging.
 * - ReviewDecision: Concrete operational reviewer outcomes.
 * - QueueType: Operational queue categorization.
 * - ValidationSeverity: Staging validation feedback severity.
 */

export type OperationalRole = 'ADMIN' | 'REVIEWER' | 'RESEARCHER';

export type OperationalTargetEntityType =
  | 'FACILITY'
  | 'HOSPITAL_PROFILE'
  | 'DOCTOR'
  | 'SPECIALTY'
  | 'SERVICE'
  | 'SCHEME'
  | 'TARIFF'
  | 'AVAILABILITY';

export type ResearchRecordStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'NEEDS_INFORMATION'
  | 'APPROVED'
  | 'REJECTED'
  | 'UNABLE_TO_VERIFY'
  | 'PUBLISHED'
  | 'ARCHIVED';

export type ReviewDecision =
  | 'APPROVE'
  | 'REJECT'
  | 'NEEDS_INFORMATION'
  | 'UNABLE_TO_VERIFY';

export type QueueType =
  | 'REPRESENTATIONS'
  | 'PROPOSALS'
  | 'CORRECTIONS'
  | 'RESEARCH'
  | 'SOURCES';

export type ValidationSeverity = 'ERROR' | 'WARNING' | 'INFO';
