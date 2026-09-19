'use client';

/**
 * MEDIMESH INDIA 2.0 — Operations Workspace Role Context
 *
 * Phase 09: Admin + Research Operations
 *
 * Provides operational state across all /ops routes:
 * - Active Operational Role: ADMIN, REVIEWER, RESEARCHER, or GUEST (null).
 * - Active Operational User ID.
 * - Dynamic role switcher with localStorage persistence.
 */

import React, { createContext, useContext, useState } from 'react';
import type { OperationalRole } from '@/features/admin-research/domain/index.ts';

interface OpsContextType {
  activeRole: OperationalRole | null;
  activeUserId: string;
  setRole: (role: OperationalRole | null) => void;
  isLoading: boolean;
}

const OpsContext = createContext<OpsContextType>({
  activeRole: 'REVIEWER',
  activeUserId: 'user-ops-reviewer-001',
  setRole: () => {},
  isLoading: false,
});

const ROLE_STORAGE_KEY = 'medimesh_ops_active_role';

const ROLE_USER_MAP: Record<OperationalRole, string> = {
  ADMIN: 'user-ops-admin-001',
  REVIEWER: 'user-ops-reviewer-001',
  RESEARCHER: 'user-ops-researcher-001',
};

export function OpsRoleProvider({ children }: { children: React.ReactNode }) {
  const [activeRole, setActiveRole] = useState<OperationalRole | null>('REVIEWER');
  const isLoading = false;

  React.useEffect(() => {
    try {
      const stored = window.localStorage.getItem(ROLE_STORAGE_KEY);
      if (stored === 'GUEST') {
        setActiveRole(null);
      } else if (stored === 'ADMIN' || stored === 'REVIEWER' || stored === 'RESEARCHER') {
        setActiveRole(stored as OperationalRole);
      }
    } catch {
      // localStorage unavailable
    }
  }, []);

  const setRole = (role: OperationalRole | null) => {
    setActiveRole(role);
    try {
      if (role === null) {
        window.localStorage.setItem(ROLE_STORAGE_KEY, 'GUEST');
      } else {
        window.localStorage.setItem(ROLE_STORAGE_KEY, role);
      }
    } catch {
      // ignore
    }
  };

  const activeUserId = activeRole ? ROLE_USER_MAP[activeRole] : 'guest-user-unauth';

  return (
    <OpsContext.Provider value={{ activeRole, activeUserId, setRole, isLoading }}>
      {children}
    </OpsContext.Provider>
  );
}

export function useOpsRole() {
  return useContext(OpsContext);
}
