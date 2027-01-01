import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import {
  getEffectiveNowUtcMs,
  hasActiveAdminSession,
  logoutAdminSession,
} from '../utils/launchGate';

interface AdminSessionContextValue {
  isAdminLoggedIn: boolean;
  canUseAdmin: boolean;
  logoutAdmin: () => void;
  markAdminLoggedIn: () => void;
}

const AdminSessionContext = createContext<AdminSessionContextValue>({
  isAdminLoggedIn: false,
  canUseAdmin: true,
  logoutAdmin: () => {},
  markAdminLoggedIn: () => {},
});

export function useAdminSession() {
  return useContext(AdminSessionContext);
}

interface LaunchGateProps {
  children: ReactNode;
}

/**
 * Provides permanent private Owner Admin session context without blocking
 * players behind the archived 2026 countdown lock.
 */
export function LaunchGate({ children }: LaunchGateProps) {
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(() =>
    hasActiveAdminSession(getEffectiveNowUtcMs())
  );

  const handleAdminUnlock = useCallback(() => {
    setIsAdminLoggedIn(true);
  }, []);

  const handleAdminLogout = useCallback(() => {
    logoutAdminSession();
    setIsAdminLoggedIn(false);
  }, []);

  const contextValue = useMemo<AdminSessionContextValue>(
    () => ({
      isAdminLoggedIn,
      canUseAdmin: true,
      logoutAdmin: handleAdminLogout,
      markAdminLoggedIn: handleAdminUnlock,
    }),
    [isAdminLoggedIn, handleAdminLogout, handleAdminUnlock]
  );

  return (
    <AdminSessionContext.Provider value={contextValue}>
      {children}
    </AdminSessionContext.Provider>
  );
}
