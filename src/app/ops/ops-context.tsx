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

import React, { createContext, useContext } from 'react';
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

let memoryRole: OperationalRole | null = 'REVIEWER';
const listeners = new Set<() => void>();

function subscribe(callback: () => void) {
  listeners.add(callback);
  const handleStorage = () => callback();
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

function getSnapshot(): OperationalRole | null {
  if (typeof window === 'undefined') return 'REVIEWER';
  try {
    const stored = window.localStorage.getItem(ROLE_STORAGE_KEY);
    if (stored === 'GUEST') return null;
    if (stored === 'ADMIN' || stored === 'REVIEWER' || stored === 'RESEARCHER') {
      return stored as OperationalRole;
    }
  } catch {
    // ignore
  }
  return memoryRole;
}

function getServerSnapshot(): OperationalRole | null {
  return 'REVIEWER';
}

export function OpsRoleProvider({ children }: { children: React.ReactNode }) {
  const activeRole = React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const isLoading = false;

  const setRole = (role: OperationalRole | null) => {
    memoryRole = role;
    try {
      if (role === null) {
        window.localStorage.setItem(ROLE_STORAGE_KEY, 'GUEST');
      } else {
        window.localStorage.setItem(ROLE_STORAGE_KEY, role);
      }
    } catch {
      // ignore
    }
    listeners.forEach((listener) => listener());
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
