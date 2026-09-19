/**
 * MEDIMESH INDIA 2.0 — Publication Target Adapter Interface
 *
 * Phase 09: Admin + Research Operations
 *
 * Typed adapter contract for entity-specific publication:
 * - Replaces generic, unsafe mutation switches with dedicated target adapters.
 * - Each adapter encapsulates field whitelisting, current revision snapshotting,
 *   payload validation, and non-destructive entity mutation.
 */

import type { DataOrigin } from '../../data-architecture/domain/index.ts';
import type { OperationalTargetEntityType } from '../domain/index.ts';

export interface TargetResolutionResult {
  exists: boolean;
  publishedEntityId: string | null;
  currentRevisionId: string | null;
  currentData: Record<string, unknown> | null;
  dataOrigin: DataOrigin;
}

export interface AdapterValidationResult {
  isValid: boolean;
  errors: string[];
}

export interface AdapterMutationResult {
  publishedEntityId: string;
  appliedData: Record<string, unknown>;
  previousData: Record<string, unknown> | null;
}

export interface IPublicationTargetAdapter {
  readonly targetEntityType: OperationalTargetEntityType;
  readonly allowedFields: readonly string[];

  resolveCurrentTarget(entityId: string): Promise<TargetResolutionResult>;

  validateStagedPayload(
    mode: 'CREATE' | 'UPDATE',
    payload: Record<string, unknown>
  ): AdapterValidationResult;

  applyMutation(
    mode: 'CREATE' | 'UPDATE',
    entityId: string | null,
    validatedData: Record<string, unknown>,
    provenanceId: string
  ): Promise<AdapterMutationResult>;
}
