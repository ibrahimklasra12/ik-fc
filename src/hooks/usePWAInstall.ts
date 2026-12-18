import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

const OFFLINE_CACHE_NAME = 'ik-fc-2026-offline-assets-v1';

export type OfflinePackState = 'idle' | 'downloading' | 'ready';

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true
    );
  });
  const [isIOS, setIsIOS] = useState(false);
  const [offlineState, setOfflineState] = useState<OfflinePackState>('idle');
  const [downloadProgress, setDownloadProgress] = useState<number>(0);

  useEffect(() => {
    const ua = window.navigator.userAgent;
    const ios =
      /iPad|iPhone|iPod/.test(ua) &&
      !(window as unknown as { MSStream?: unknown }).MSStream;
    setIsIOS(ios);

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);

    // Check if core 3D game assets are already cached locally
    if ('caches' in window) {
      caches
        .open(OFFLINE_CACHE_NAME)
        .then(async (cache) => {
          const base = import.meta.env.BASE_URL;
          const match = await cache.match(`${base}models/player.glb`);
          if (match) {
            setOfflineState('ready');
            setDownloadProgress(100);
          }
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredPrompt) return 'unavailable';
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
    return outcome;
  }, [deferredPrompt]);

  // Pre-cache all 3D models, Draco decoders, images, and app shell for 100% offline gameplay
  const downloadOfflineGame = useCallback(async () => {
    if (offlineState === 'downloading') return;
    setOfflineState('downloading');
    setDownloadProgress(10);

    const base = import.meta.env.BASE_URL;
    const assetUrls = [
      `${base}`,
      `${base}models/player.glb`,
      `${base}models/body-bw.png`,
      `${base}models/body-details.png`,
      `${base}draco/draco_decoder.js`,
      `${base}draco/draco_decoder.wasm`,
      `${base}draco/draco_wasm_wrapper.js`,
      `${base}images/ronaldo-hero.jpg`,
      `${base}images/messi-hero.jpg`,
      `${base}images/stadium-bg.jpg`,
      `${base}pwa-192x192.png`,
      `${base}pwa-512x512.png`,
    ];

    try {
      if ('caches' in window) {
        const cache = await caches.open(OFFLINE_CACHE_NAME);
        let done = 0;
        for (const url of assetUrls) {
          try {
            const res = await fetch(url, { cache: 'reload' });
            if (res.ok) {
              await cache.put(url, res);
            }
          } catch {
            // Continue caching remaining assets cleanly even if one optional request fails
          }
          done += 1;
          setDownloadProgress(Math.round((done / assetUrls.length) * 100));
        }
      }
      setOfflineState('ready');
      setDownloadProgress(100);
    } catch {
      setOfflineState('idle');
    }
  }, [offlineState]);

  return {
    canPromptInstall: deferredPrompt !== null,
    isInstalled,
    isIOS,
    offlineState,
    downloadProgress,
    promptInstall,
    downloadOfflineGame,
  };
}
