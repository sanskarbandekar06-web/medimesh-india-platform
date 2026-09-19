/**
 * MEDIMESH INDIA 2.0 — Publication Adapter Registry
 *
 * Phase 09: Admin + Research Operations
 *
 * Central registry mapping OperationalTargetEntityType to its dedicated
 * IPublicationTargetAdapter implementation.
 */

import type { OperationalTargetEntityType } from '../domain/index.ts';
import type { IPublicationTargetAdapter } from './interfaces.ts';

export class PublicationAdapterRegistry {
  private adapters: Map<OperationalTargetEntityType, IPublicationTargetAdapter> = new Map();

  constructor(initialAdapters: IPublicationTargetAdapter[] = []) {
    for (const adapter of initialAdapters) {
      this.registerAdapter(adapter);
    }
  }

  registerAdapter(adapter: IPublicationTargetAdapter): void {
    this.adapters.set(adapter.targetEntityType, adapter);
  }

  getAdapter(targetEntityType: OperationalTargetEntityType): IPublicationTargetAdapter {
    const adapter = this.adapters.get(targetEntityType);
    if (!adapter) {
      throw new Error(
        `Publication Adapter Error: No publication adapter registered for target '${targetEntityType}'.`
      );
    }
    return adapter;
  }

  hasAdapter(targetEntityType: OperationalTargetEntityType): boolean {
    return this.adapters.has(targetEntityType);
  }
}
