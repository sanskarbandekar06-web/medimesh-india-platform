'use client';

/**
 * MEDIMESH INDIA 2.0 — Hospital Portal Access Management
 *
 * Phase 08: Hospital Portal
 *
 * Route: /portal/access
 * Allows facility representatives to request institutional representation
 * and monitor application review statuses.
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/features/user/auth';
import { portalAuthorizationService } from '@/features/portal/services';
import { getDefaultRepository } from '@/features/data-architecture';
import type { FacilityRepresentative, RepresentationRequestInput } from '@/features/portal/domain';
import type { Facility } from '@/features/data-architecture/domain';
import {
  RepresentationRequestForm,
  type FacilityOption,
} from '@/features/portal/components/representation-request-form.tsx';
import { ShieldIcon, ArrowLeftIcon } from '@/components/global/icons';

export default function PortalAccessPage() {
  const { user, isAuthenticated, isLoading } = useAuth();

  const [facilities, setFacilities] = useState<FacilityOption[]>([]);
  const [representations, setRepresentations] = useState<FacilityRepresentative[]>([]);
  const [facilitiesMap, setFacilitiesMap] = useState<Record<string, Facility>>({});
  const [isDataLoading, setIsDataLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function fetchData() {
      try {
        const dataRepo = getDefaultRepository();
        const facs = await dataRepo.findMany();
        const options: FacilityOption[] = facs.map((f) => ({
          id: f.id,
          name: f.name,
          city: f.location.city,
          state: f.location.state,
        }));
        const map: Record<string, Facility> = {};
        facs.forEach((f) => {
          map[f.id] = f;
        });

        let reps: FacilityRepresentative[] = [];
        if (user) {
          reps = await portalAuthorizationService.listRepresentedFacilities(user.id);
        }

        if (isMounted) {
          setFacilities(options);
          setFacilitiesMap(map);
          setRepresentations(reps);
          setIsDataLoading(false);
        }
      } catch (err) {
        console.error('Failed to load access page data:', err);
        if (isMounted) {
          setIsDataLoading(false);
        }
      }
    }

    if (!isLoading) {
      fetchData();
    }

    return () => {
      isMounted = false;
    };
  }, [isLoading, user]);

  const handleRequestAccess = async (input: RepresentationRequestInput) => {
    if (!user) return;
    await portalAuthorizationService.requestRepresentation({
      ...input,
      userId: user.id,
    });
    const reps = await portalAuthorizationService.listRepresentedFacilities(user.id);
    setRepresentations(reps);
  };

  if (isLoading || isDataLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="animate-spin w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full mx-auto mb-4" />
        <p className="text-xs text-[var(--color-text-secondary)]">Loading representation data...</p>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-8 shadow-sm">
          <ShieldIcon className="w-10 h-10 text-teal-700 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-[var(--color-text-primary)]">
            Sign In Required
          </h2>
          <p className="text-xs text-[var(--color-text-secondary)] mt-2 mb-6">
            Please sign in to request or manage institutional representation.
          </p>
          <Link
            href="/portal"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors"
          >
            Go to Portal Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-6">
        <Link
          href="/portal"
          className="inline-flex items-center gap-1 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] mb-3"
        >
          <ArrowLeftIcon className="w-3.5 h-3.5" />
          Back to Portal Gateway
        </Link>
        <h1 className="text-2xl font-bold text-[var(--color-text-primary)]">
          Institutional Representation & Access
        </h1>
        <p className="text-xs text-[var(--color-text-secondary)] mt-1">
          Apply for institutional representation of an authorized facility or track application review statuses.
        </p>
      </div>

      {/* Existing Applications / Representations Table */}
      {representations.length > 0 && (
        <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-6 shadow-sm mb-8">
          <h2 className="text-base font-bold text-[var(--color-text-primary)] mb-4">
            Your Facility Representation Applications
          </h2>

          <div className="space-y-3">
            {representations.map((rep) => {
              const fac = facilitiesMap[rep.facilityId];
              return (
                <div
                  key={rep.id}
                  className="p-4 bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-[var(--color-text-primary)] text-sm">
                        {fac?.name || `Facility ${rep.facilityId}`}
                      </span>
                      <span
                        className={`font-semibold text-[10px] uppercase px-2 py-0.5 rounded ${
                          rep.status === 'APPROVED'
                            ? 'bg-teal-100 text-teal-900 border border-teal-200'
                            : rep.status === 'REJECTED'
                            ? 'bg-slate-200 text-slate-800'
                            : 'bg-amber-100 text-amber-900 border border-amber-200'
                        }`}
                      >
                        {rep.status}
                      </span>
                    </div>
                    <p className="text-[var(--color-text-secondary)]">
                      {rep.officialDesignation} ({rep.department}) · Requested: {new Date(rep.requestedAt).toLocaleDateString()}
                    </p>
                  </div>

                  {rep.status === 'APPROVED' && fac && (
                    <Link
                      href={`/portal/facilities/${fac.slug}`}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded transition-colors self-start sm:self-auto"
                    >
                      Enter Workspace
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Representation Request Form */}
      <RepresentationRequestForm
        facilities={facilities}
        onRequestAccess={handleRequestAccess}
      />
    </div>
  );
}
