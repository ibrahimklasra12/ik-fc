import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  getAdminToken,
  getCountdownParts,
  isVerifiedPubliclyLaunched,
  LAUNCH_TARGET_UTC_MS,
  persistVerifiedPublicLaunch,
  syncTrustedUtcTime,
} from '../utils/launchGate';
import { NewYearLaunchScreen } from './NewYearLaunchScreen';

interface LaunchGateProps {
  children: ReactNode;
}

type GatePhase = 'countdown' | 'celebrating' | 'exiting' | 'unlocked';

const CELEBRATION_DURATION_MS = 3400;
const EXIT_FADE_MS = 650;

export function LaunchGate({ children }: LaunchGateProps) {
  const [phase, setPhase] = useState<GatePhase>(() => {
    if (isVerifiedPubliclyLaunched() || getAdminToken()) {
      return 'unlocked';
    }
    return 'countdown';
  });

  const [nowUtcMs, setNowUtcMs] = useState<number>(() => Date.now());
  const [needsAdminSetup, setNeedsAdminSetup] = useState<boolean>(false);

  // Monotonic anchor to prevent device clock tampering after server sync
  const anchorUtcRef = useRef<number>(Date.now());
  const anchorPerfRef = useRef<number>(typeof performance !== 'undefined' ? performance.now() : 0);
  const serverVerifiedRef = useRef<boolean>(false);
  const alreadyVerifiedRef = useRef<boolean>(isVerifiedPubliclyLaunched());
  const unlockingRef = useRef<boolean>(false);
  const exitTimerRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);

  const clearTransitionTimers = useCallback(() => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
  }, []);

  const enterGameSmoothly = useCallback(() => {
    clearTransitionTimers();
    setPhase('exiting');
    finishTimerRef.current = window.setTimeout(() => {
      setPhase('unlocked');
    }, EXIT_FADE_MS);
  }, [clearTransitionTimers]);

  const triggerLaunchCelebration = useCallback(
    (verifiedUtcMs: number | null) => {
      if (unlockingRef.current) return;
      unlockingRef.current = true;
      if (verifiedUtcMs !== null && verifiedUtcMs >= LAUNCH_TARGET_UTC_MS) {
        persistVerifiedPublicLaunch(verifiedUtcMs);
      }
      setNowUtcMs(Math.max(LAUNCH_TARGET_UTC_MS, verifiedUtcMs ?? Date.now()));
      setPhase('celebrating');
      exitTimerRef.current = window.setTimeout(() => {
        enterGameSmoothly();
      }, CELEBRATION_DURATION_MS);
    },
    [enterGameSmoothly]
  );

  const performTimeSync = useCallback(async () => {
    const res = await syncTrustedUtcTime();
    anchorUtcRef.current = res.utcMs;
    anchorPerfRef.current = performance.now();
    serverVerifiedRef.current = res.verifiedByServer;
    setNeedsAdminSetup(res.needsAdminSetup);
    setNowUtcMs(res.utcMs);

    if (res.adminAuthenticated) {
      setPhase('unlocked');
      return;
    }

    if (res.utcMs >= LAUNCH_TARGET_UTC_MS) {
      if (alreadyVerifiedRef.current) {
        setPhase('unlocked');
      } else {
        alreadyVerifiedRef.current = res.verifiedByServer;
        triggerLaunchCelebration(res.verifiedByServer ? res.utcMs : null);
      }
    }
  }, [triggerLaunchCelebration]);

  useEffect(() => {
    if (phase === 'unlocked') {
      if (!isVerifiedPubliclyLaunched()) {
        void syncTrustedUtcTime();
      }
      return;
    }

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
  }, [phase, performTimeSync]);

  // High-precision monotonic countdown loop (cannot be bypassed by changing device clock)
  useEffect(() => {
    if (phase !== 'countdown') return;

    const timer = window.setInterval(() => {
      const current = anchorUtcRef.current + (performance.now() - anchorPerfRef.current);
      setNowUtcMs(current);
      const parts = getCountdownParts(current);
      if (parts.isLaunched && !unlockingRef.current) {
        if (serverVerifiedRef.current) {
          triggerLaunchCelebration(current);
        } else {
          void performTimeSync().then(() => {
            const refreshed = anchorUtcRef.current + (performance.now() - anchorPerfRef.current);
            if (refreshed >= LAUNCH_TARGET_UTC_MS && !unlockingRef.current) {
              triggerLaunchCelebration(serverVerifiedRef.current ? refreshed : null);
            }
          });
        }
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [phase, performTimeSync, triggerLaunchCelebration]);

  useEffect(() => {
    return () => {
      clearTransitionTimers();
    };
  }, [clearTransitionTimers]);

  const handleAdminUnlock = useCallback(() => {
    clearTransitionTimers();
    setNeedsAdminSetup(false);
    setPhase('unlocked');
  }, [clearTransitionTimers]);

  if (phase === 'unlocked') {
    return <>{children}</>;
  }

  return (
    <div
      className={`transition-opacity duration-[650ms] ease-out ${
        phase === 'exiting' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <NewYearLaunchScreen
        nowUtcMs={nowUtcMs}
        celebrating={phase === 'celebrating' || phase === 'exiting'}
        needsAdminSetup={needsAdminSetup}
        onAdminUnlock={handleAdminUnlock}
        onEnterGame={enterGameSmoothly}
        onRefreshStatus={() => {
          void performTimeSync();
        }}
      />
    </div>
  );
}
