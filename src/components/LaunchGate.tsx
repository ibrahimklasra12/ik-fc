import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  getCountdownParts,
  getEffectiveNowUtcMs,
  hasActiveAdminSession,
  hasSeenNewYearPopupThisSession,
  isAdminSystemAvailable,
  isVerifiedPubliclyLaunched,
  LAUNCH_TARGET_UTC_MS,
  logoutAdminSession,
  markNewYearPopupSeenThisSession,
  persistVerifiedPublicLaunch,
  syncTrustedUtcTime,
} from '../utils/launchGate';
import { NewYearLaunchScreen } from './NewYearLaunchScreen';
import { NewYearWelcomePopup } from './NewYearWelcomePopup';

interface AdminSessionContextValue {
  isAdminLoggedIn: boolean;
  canUseAdmin: boolean;
  logoutAdmin: () => void;
  markAdminLoggedIn: () => void;
}

const AdminSessionContext = createContext<AdminSessionContextValue>({
  isAdminLoggedIn: false,
  canUseAdmin: false,
  logoutAdmin: () => {},
  markAdminLoggedIn: () => {},
});

export function useAdminSession() {
  return useContext(AdminSessionContext);
}

interface LaunchGateProps {
  children: ReactNode;
}

type GatePhase = 'countdown' | 'new_year_popup' | 'exiting' | 'unlocked';

const EXIT_FADE_MS = 520;

export function LaunchGate({ children }: LaunchGateProps) {
  const [nowUtcMs, setNowUtcMs] = useState<number>(() => getEffectiveNowUtcMs());
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(() =>
    hasActiveAdminSession(getEffectiveNowUtcMs())
  );

  const [phase, setPhase] = useState<GatePhase>(() => {
    const initialNow = getEffectiveNowUtcMs();
    if (isVerifiedPubliclyLaunched() || initialNow >= LAUNCH_TARGET_UTC_MS) {
      return hasSeenNewYearPopupThisSession() ? 'unlocked' : 'new_year_popup';
    }
    if (hasActiveAdminSession(initialNow)) {
      return 'unlocked';
    }
    return 'countdown';
  });

  // Monotonic anchor to prevent device clock tampering after server sync
  const anchorUtcRef = useRef<number>(getEffectiveNowUtcMs());
  const anchorPerfRef = useRef<number>(typeof performance !== 'undefined' ? performance.now() : 0);
  const serverVerifiedRef = useRef<boolean>(false);
  const exitTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
  }, []);

  const enterGameSmoothly = useCallback(() => {
    clearTimers();
    markNewYearPopupSeenThisSession();
    setPhase('exiting');
    exitTimerRef.current = window.setTimeout(() => {
      setPhase('unlocked');
    }, EXIT_FADE_MS);
  }, [clearTimers]);

  const showNewYearPopup = useCallback(
    (verifiedUtcMs: number | null) => {
      logoutAdminSession();
      setIsAdminLoggedIn(false);
      if (verifiedUtcMs !== null && verifiedUtcMs >= LAUNCH_TARGET_UTC_MS) {
        persistVerifiedPublicLaunch(verifiedUtcMs);
      }
      setNowUtcMs(Math.max(LAUNCH_TARGET_UTC_MS, verifiedUtcMs ?? getEffectiveNowUtcMs()));
      if (!hasSeenNewYearPopupThisSession()) {
        setPhase('new_year_popup');
      } else {
        setPhase('unlocked');
      }
    },
    []
  );

  const performTimeSync = useCallback(async () => {
    const res = await syncTrustedUtcTime();
    anchorUtcRef.current = res.utcMs;
    anchorPerfRef.current = performance.now();
    serverVerifiedRef.current = res.verifiedByServer;
    setNowUtcMs(res.utcMs);

    const launched = res.utcMs >= LAUNCH_TARGET_UTC_MS || isVerifiedPubliclyLaunched();
    if (launched) {
      setIsAdminLoggedIn(false);
      logoutAdminSession();
      if (res.verifiedByServer && res.utcMs >= LAUNCH_TARGET_UTC_MS) {
        persistVerifiedPublicLaunch(res.utcMs);
      }
      setPhase((prev) => {
        if (prev === 'countdown') {
          return hasSeenNewYearPopupThisSession() ? 'unlocked' : 'new_year_popup';
        }
        return prev;
      });
      return;
    }

    const adminActive = res.adminAuthenticated || hasActiveAdminSession(res.utcMs);
    setIsAdminLoggedIn(adminActive);
    if (adminActive) {
      setPhase((prev) => (prev === 'countdown' ? 'unlocked' : prev));
    }
  }, []);

  useEffect(() => {
    void performTimeSync();

    const onOnline = () => {
      void performTimeSync();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void performTimeSync();
      }
    };

    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [performTimeSync]);

  // Continuous PKT clock watch (works both online & offline for Dec 31 → Jan 1 transition)
  useEffect(() => {
    const interval = window.setInterval(() => {
      const current = anchorUtcRef.current + (performance.now() - anchorPerfRef.current);
      if (phase === 'countdown') {
        setNowUtcMs(current);
      }
      const parts = getCountdownParts(current);
      if (parts.isLaunched) {
        setNowUtcMs(current);
        if (isAdminLoggedIn) {
          logoutAdminSession();
          setIsAdminLoggedIn(false);
        }
        if (phase === 'countdown') {
          showNewYearPopup(serverVerifiedRef.current ? current : null);
        }
      }
    }, phase === 'countdown' ? 1000 : 15000);

    return () => window.clearInterval(interval);
  }, [isAdminLoggedIn, phase, showNewYearPopup]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const handleAdminUnlock = useCallback(() => {
    const current = Math.max(getEffectiveNowUtcMs(), anchorUtcRef.current + (performance.now() - anchorPerfRef.current));
    if (!isAdminSystemAvailable(current)) {
      showNewYearPopup(current);
      return;
    }
    clearTimers();
    setIsAdminLoggedIn(true);
    setPhase('unlocked');
  }, [clearTimers, showNewYearPopup]);

  const handleAdminLogout = useCallback(() => {
    logoutAdminSession();
    setIsAdminLoggedIn(false);
    const current = Math.max(getEffectiveNowUtcMs(), anchorUtcRef.current + (performance.now() - anchorPerfRef.current));
    if (isAdminSystemAvailable(current)) {
      setPhase('countdown');
    }
  }, []);

  const canUseAdmin = isAdminSystemAvailable(nowUtcMs) && !isVerifiedPubliclyLaunched();
  const contextValue = useMemo<AdminSessionContextValue>(
    () => ({
      isAdminLoggedIn: canUseAdmin && isAdminLoggedIn,
      canUseAdmin,
      logoutAdmin: handleAdminLogout,
      markAdminLoggedIn: handleAdminUnlock,
    }),
    [canUseAdmin, isAdminLoggedIn, handleAdminLogout, handleAdminUnlock]
  );

  return (
    <AdminSessionContext.Provider value={contextValue}>
      {phase === 'unlocked' ? (
        children
      ) : phase === 'new_year_popup' || phase === 'exiting' ? (
        <>
          <div className={phase === 'exiting' ? 'opacity-100' : 'opacity-0 pointer-events-none'}>
            {children}
          </div>
          <NewYearWelcomePopup onEnterGame={enterGameSmoothly} />
        </>
      ) : (
        <NewYearLaunchScreen
          nowUtcMs={nowUtcMs}
          celebrating={false}
          needsAdminSetup={false}
          onAdminUnlock={handleAdminUnlock}
          onEnterGame={enterGameSmoothly}
          onRefreshStatus={() => {
            void performTimeSync();
          }}
        />
      )}
    </AdminSessionContext.Provider>
  );
}
