'use client';

/**
 * MEDIMESH INDIA 2.0 — Hospital Portal Smart Gateway
 *
 * Phase 08: Hospital Portal
 *
 * Gateway route (/portal):
 * - Unauthenticated -> Sign-in prompt / demo representative login.
 * - Approved representation -> Direct workspace entry / facility selector.
 * - Pending representation -> Application status tracker.
 * - No representation -> Access onboarding / request initiation.
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/features/user/auth';
import { portalAuthorizationService } from '@/features/portal/services';
import { getDefaultRepository } from '@/features/data-architecture';
import type { FacilityRepresentative } from '@/features/portal/domain';
import type { Facility } from '@/features/data-architecture/domain';
import { BuildingIcon, ShieldIcon, InfoIcon, ArrowRightIcon } from '@/components/global/icons';

export default function PortalGatewayPage() {
  const { user, isAuthenticated, isLoading, signIn } = useAuth();

  const [representations, setRepresentations] = useState<FacilityRepresentative[]>([]);
  const [facilitiesMap, setFacilitiesMap] = useState<Record<string, Facility>>({});
  const [isDataLoading, setIsDataLoading] = useState(true);

  useEffect(() => {
    async function loadPortalGatewayData() {
      if (!isAuthenticated || !user) {
        setIsDataLoading(false);
        return;
      }

      try {
        setIsDataLoading(true);
        const reps = await portalAuthorizationService.listRepresentedFacilities(user.id);
        setRepresentations(reps);

        // Fetch facility details for each representation
        const dataRepo = getDefaultRepository();
        const map: Record<string, Facility> = {};
        for (const rep of reps) {
          const fac = await dataRepo.findById(rep.facilityId);
          if (fac) {
            map[rep.facilityId] = fac;
          }
        }
        setFacilitiesMap(map);
      } catch (err) {
        console.error('Failed to load portal gateway data:', err);
      } finally {
        setIsDataLoading(false);
      }
    }

    if (!isLoading) {
      loadPortalGatewayData();
    }
  }, [isAuthenticated, user, isLoading]);

  if (isLoading || (isAuthenticated && isDataLoading)) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="animate-spin w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full mx-auto mb-4" />
        <p className="text-xs text-[var(--color-text-secondary)]">Loading institutional portal session...</p>
      </div>
    );
  }

  // 1. Unauthenticated Gateway
  if (!isAuthenticated || !user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-8 shadow-sm text-center">
          <div className="w-12 h-12 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center mx-auto mb-4 border border-teal-200">
            <BuildingIcon className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-[var(--color-text-primary)]">
            MEDIMESH Hospital Portal
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)] mt-2 max-w-lg mx-auto">
            Institutional workspace for authorized facility representatives to inspect published records and submit factual change proposals.
          </p>

          <div className="my-8 p-4 bg-amber-50/70 border border-amber-200/80 rounded-lg text-xs text-amber-900 text-left max-w-lg mx-auto flex items-start gap-2.5">
            <InfoIcon className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <strong>Institutional Access Only:</strong> General consumer accounts do not have facility editing privileges. You must hold an approved institutional representation to access facility workspaces.
            </div>
          </div>

          <div className="space-y-3 max-w-sm mx-auto">
            <button
              onClick={() => signIn('user-demo-rep-001')}
              className="w-full flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors"
            >
              <ShieldIcon className="w-4 h-4" />
              Sign In as Demo Facility Representative
            </button>
            <Link
              href="/portal/access"
              className="w-full block px-5 py-2.5 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-container)] border border-[var(--color-border-default)] rounded-md transition-colors"
            >
              Request Representation for Your Facility
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const approvedReps = representations.filter((r) => r.status === 'APPROVED');
  const pendingReps = representations.filter(
    (r) => r.status === 'REQUESTED' || r.status === 'UNDER_REVIEW'
  );

  // 2. Approved Representation (Single or Multiple)
  if (approvedReps.length > 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10">
        <div className="mb-6">
          <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
            Verified Institutional Portal
          </span>
          <h1 className="text-2xl font-bold text-[var(--color-text-primary)] mt-1">
            Represented Facilities
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)] mt-1">
            Logged in as <strong className="text-[var(--color-text-primary)]">{user.displayName}</strong>. Select a facility workspace to inspect published profiles and submit factual proposals.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {approvedReps.map((rep) => {
            const facility = facilitiesMap[rep.facilityId];
            if (!facility) return null;

            return (
              <div
                key={rep.id}
                className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-lg p-5 shadow-sm hover:border-teal-500 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                      Approved Access
                    </span>
                    <span className="text-[10px] text-[var(--color-text-muted)]">
                      {rep.role}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[var(--color-text-primary)]">
                    {facility.name}
                  </h3>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    {facility.category} · {facility.location.city}, {facility.location.state}
                  </p>
                  <p className="text-xs text-[var(--color-text-secondary)] mt-2">
                    Designation: {rep.officialDesignation} ({rep.department})
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-[var(--color-border-default)]">
                  <Link
                    href={`/portal/facilities/${facility.slug}`}
                    className="w-full flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors"
                  >
                    Enter Facility Workspace
                    <ArrowRightIcon className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-8 text-center">
          <Link
            href="/portal/access"
            className="text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline"
          >
            + Request representation for an additional facility
          </Link>
        </div>
      </div>
    );
  }

  // 3. Pending Representation Requests Exist
  if (pendingReps.length > 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <ShieldIcon className="w-5 h-5 text-amber-600" />
            <h1 className="text-xl font-bold text-[var(--color-text-primary)]">
              Representation Request Pending Review
            </h1>
          </div>
          <p className="text-xs text-[var(--color-text-secondary)] mb-6">
            Your representation request is currently under review by MEDIMESH platform administrators.
          </p>

          <div className="space-y-4">
            {pendingReps.map((rep) => {
              const fac = facilitiesMap[rep.facilityId];
              return (
                <div
                  key={rep.id}
                  className="p-4 bg-amber-50/60 border border-amber-200 rounded-lg text-xs"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-amber-950">
                      {fac?.name || `Facility ${rep.facilityId}`}
                    </span>
                    <span className="font-semibold text-amber-800 uppercase px-2 py-0.5 bg-amber-100/80 rounded">
                      {rep.status}
                    </span>
                  </div>
                  <p className="text-amber-900">
                    Role requested: {rep.role} · Designation: {rep.officialDesignation} ({rep.department})
                  </p>
                  <p className="text-[10px] text-amber-800/80 mt-2">
                    Submitted: {new Date(rep.requestedAt).toLocaleDateString()}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-6 p-3 bg-blue-50 border border-blue-200 rounded text-xs text-blue-900">
            <strong>Administrator Review:</strong> Platform reviewers verify your institutional credentials before workspace access is unlocked. You will receive a platform notification once your application is approved.
          </div>

          <div className="mt-6 flex items-center justify-between">
            <Link
              href="/portal/access"
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Submit another representation request
            </Link>
            <button
              onClick={() => signIn('user-demo-rep-001')}
              className="text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] underline"
            >
              Switch to Approved Demo Representative Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 4. No Representations (Onboarding)
  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <div className="bg-[var(--color-surface-elevated)] border border-[var(--color-border-default)] rounded-xl p-8 shadow-sm text-center">
        <div className="w-12 h-12 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center mx-auto mb-4 border border-teal-200">
          <BuildingIcon className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-bold text-[var(--color-text-primary)]">
          Institutional Access Onboarding
        </h1>
        <p className="text-xs text-[var(--color-text-secondary)] mt-2 max-w-lg mx-auto">
          You are currently signed in as <strong>{user.displayName}</strong>. You have not yet been granted representation for any healthcare facility on MEDIMESH.
        </p>

        <div className="my-8 grid grid-cols-1 sm:grid-cols-2 gap-4 text-left max-w-xl mx-auto text-xs">
          <div className="p-4 bg-[var(--color-surface-container)] rounded-lg border border-[var(--color-border-default)]">
            <h4 className="font-semibold text-[var(--color-text-primary)] mb-1">
              Factual Proposals Only
            </h4>
            <p className="text-[var(--color-text-muted)]">
              Authorized representatives propose updates to contact details, operational hours, and bed capacities.
            </p>
          </div>

          <div className="p-4 bg-[var(--color-surface-container)] rounded-lg border border-[var(--color-border-default)]">
            <h4 className="font-semibold text-[var(--color-text-primary)] mb-1">
              Controlled Review
            </h4>
            <p className="text-[var(--color-text-muted)]">
              Proposals are reviewed by MEDIMESH administrators before any published directory record is changed.
            </p>
          </div>
        </div>

        <div className="space-y-3 max-w-sm mx-auto">
          <Link
            href="/portal/access"
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors"
          >
            <ShieldIcon className="w-4 h-4" />
            Request Facility Representation
          </Link>
          <button
            onClick={() => signIn('user-demo-rep-001')}
            className="w-full block px-5 py-2 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] underline"
          >
            Switch to Seeded Approved Representative (Demo)
          </button>
        </div>
      </div>
    </div>
  );
}
