import { useCallback, useEffect, useState } from 'react';

type OrientationLockType =
  | 'any'
  | 'natural'
  | 'landscape'
  | 'portrait'
  | 'landscape-primary'
  | 'landscape-secondary';

interface OrientationLockTarget {
  lock?: (orientation: OrientationLockType) => Promise<void>;
}

export async function requestLandscapeOrientation(enterFullscreen = false): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const docEl = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void>;
  };

  if (enterFullscreen && isTouch && !document.fullscreenElement) {
    try {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked outside direct user interaction; continue to orientation lock
    }
  }

  const orientation = (window.screen?.orientation ?? null) as OrientationLockTarget | null;
  if (!orientation || typeof orientation.lock !== 'function') {
    return false;
  }

  try {
    await orientation.lock('landscape-primary');
    return true;
  } catch {
    try {
      await orientation.lock('landscape');
      return true;
    } catch {
      return false;
    }
  }
}

export function useLandscapeOrientation() {
  const getIsPortrait = useCallback(() => {
    if (typeof window === 'undefined') return false;
    const w = window.visualViewport?.width ?? window.innerWidth;
    const h = window.visualViewport?.height ?? window.innerHeight;
    return h > w;
  }, []);

  const getIsMobileViewport = useCallback(() => {
    if (typeof window === 'undefined') return false;
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const minDim = Math.min(window.innerWidth, window.innerHeight);
    return isTouch || minDim <= 640;
  }, []);

  const [isPortrait, setIsPortrait] = useState<boolean>(getIsPortrait);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(getIsMobileViewport);
  const [lockAttempted, setLockAttempted] = useState<boolean>(false);
  const [lockSupported, setLockSupported] = useState<boolean>(false);

  const tryLockLandscape = useCallback(async (withFullscreen = false) => {
    const locked = await requestLandscapeOrientation(withFullscreen);
    setLockAttempted(true);
    setLockSupported(locked);
    return locked;
  }, []);

  useEffect(() => {
    // Attempt automatic landscape lock on load (succeeds in installed PWA / WebAPK on Android)
    tryLockLandscape(false);

    const updateOrientationState = () => {
      setIsPortrait(getIsPortrait());
      setIsMobileViewport(getIsMobileViewport());
    };

    window.addEventListener('resize', updateOrientationState);
    window.addEventListener('orientationchange', updateOrientationState);
    window.visualViewport?.addEventListener('resize', updateOrientationState);
    window.screen?.orientation?.addEventListener?.('change', updateOrientationState);

    return () => {
      window.removeEventListener('resize', updateOrientationState);
      window.removeEventListener('orientationchange', updateOrientationState);
      window.visualViewport?.removeEventListener('resize', updateOrientationState);
      window.screen?.orientation?.removeEventListener?.('change', updateOrientationState);
    };
  }, [getIsMobileViewport, getIsPortrait, tryLockLandscape]);

  return {
    isPortrait,
    isMobileViewport,
    needsRotatePrompt: isPortrait && isMobileViewport,
    lockAttempted,
    lockSupported,
    tryLockLandscape,
  };
}
