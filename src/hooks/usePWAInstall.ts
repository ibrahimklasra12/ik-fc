import { useCallback, useEffect, useRef, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

const OFFLINE_CACHE_NAME = 'ikfc-2027-offline-assets-v1';

export type OfflinePackState = 'idle' | 'downloading' | 'ready' | 'error';
export type UpdateCheckState =
  | 'idle'
  | 'checking'
  | 'up_to_date'
  | 'available'
  | 'downloading'
  | 'ready_to_reload'
  | 'offline'
  | 'error';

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

  const [updateState, setUpdateState] = useState<UpdateCheckState>('idle');
  const [updateProgress, setUpdateProgress] = useState<number>(0);
  const [updateMessage, setUpdateMessage] = useState<string>('');
  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);
  const waitingWorkerRef = useRef<ServiceWorker | null>(null);
  const refreshingRef = useRef(false);

  // Track waiting / installing Service Worker cleanly
  const attachWorkerListeners = useCallback((worker: ServiceWorker) => {
    waitingWorkerRef.current = worker;
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed') {
        if (navigator.serviceWorker.controller) {
          waitingWorkerRef.current = worker;
          setUpdateState('available');
          setUpdateProgress(100);
          setUpdateMessage('A new update is ready to install.');
        } else {
          setOfflineState('ready');
          setDownloadProgress(100);
        }
      } else if (worker.state === 'activated') {
        setOfflineState('ready');
        setDownloadProgress(100);
      }
    });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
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

    // Check existing offline cache
    if ('caches' in window) {
      caches
        .open(OFFLINE_CACHE_NAME)
        .then(async (cache) => {
          const base = import.meta.env.BASE_URL;
          const [modelMatch, dracoMatch] = await Promise.all([
            cache.match(`${base}models/player.glb`),
            cache.match(`${base}draco/draco_decoder.wasm`),
          ]);
          if (modelMatch && dracoMatch) {
            setOfflineState('ready');
            setDownloadProgress(100);
          }
        })
        .catch(() => {});
    }

    // Real Service Worker registration + update lifecycle (vite-plugin-pwa outputs sw.js in BASE_URL)
    let onControllerChange: (() => void) | null = null;
    if ('serviceWorker' in navigator) {
      const swUrl = `${import.meta.env.BASE_URL}sw.js`;
      navigator.serviceWorker
        .register(swUrl, { scope: import.meta.env.BASE_URL })
        .then((reg) => {
          swRegRef.current = reg;
          if (reg.waiting && navigator.serviceWorker.controller) {
            waitingWorkerRef.current = reg.waiting;
            setUpdateState('available');
            setUpdateProgress(100);
            setUpdateMessage('A new update is ready to install.');
          }
          if (reg.installing) {
            attachWorkerListeners(reg.installing);
          }
          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            if (!newWorker) return;
            setUpdateState('downloading');
            setUpdateProgress(35);
            setUpdateMessage('Downloading update...');
            attachWorkerListeners(newWorker);
          });
        })
        .catch(() => {
          // Offline / dev fallback safely ignored
        });

      onControllerChange = () => {
        if (refreshingRef.current) return;
        refreshingRef.current = true;
        window.location.reload();
      };
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
      if (onControllerChange && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      }
    };
  }, [attachWorkerListeners]);

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredPrompt) return 'unavailable';
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      setIsInstalled(true);
    }
    return outcome;
  }, [deferredPrompt]);

  // Pre-cache all 3D models, Draco decoders, images, icons, and app shell with real progress
  const downloadOfflineGame = useCallback(async () => {
    if (offlineState === 'downloading') return;
    if (!('caches' in window)) {
      setOfflineState('error');
      return;
    }

    setOfflineState('downloading');
    setDownloadProgress(5);

    const base = import.meta.env.BASE_URL;
    const coreAssetUrls = [
      `${base}`,
      `${base}manifest.webmanifest`,
      `${base}models/player.glb`,
      `${base}models/body-bw.png`,
      `${base}models/body-details.png`,
      `${base}draco/draco_decoder.js`,
      `${base}draco/draco_decoder.wasm`,
      `${base}draco/draco_wasm_wrapper.js`,
    ];
    const optionalAssetUrls = [
      `${base}images/ronaldo-hero.jpg`,
      `${base}images/messi-hero.jpg`,
      `${base}images/stadium-bg.jpg`,
      `${base}assets/aistudio/IMG_E5344_fbdc751b.JPG`,
      `${base}pwa-192x192.png`,
      `${base}pwa-512x512.png`,
      `${base}pwa-maskable-512x512.png`,
      `${base}apple-touch-icon.png`,
      `${base}favicon.svg`,
    ];
    const allUrls = [...coreAssetUrls, ...optionalAssetUrls];

    try {
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      let done = 0;
      let coreSuccessCount = 0;

      for (const url of allUrls) {
        const isCore = coreAssetUrls.includes(url);
        try {
          const res = await fetch(url, { cache: 'reload' });
          if (res.ok) {
            await cache.put(url, res);
            if (isCore) coreSuccessCount += 1;
          }
        } catch {
          // Recorded via coreSuccessCount check below
        }
        done += 1;
        setDownloadProgress(Math.round((done / allUrls.length) * 100));
      }

      if (coreSuccessCount >= coreAssetUrls.length - 1) {
        setOfflineState('ready');
        setDownloadProgress(100);
      } else {
        setOfflineState('error');
      }
    } catch {
      setOfflineState('error');
    }
  }, [offlineState]);

  // Real Service Worker update check (never deletes saved localStorage data!)
  const checkForUpdates = useCallback(async () => {
    if (!navigator.onLine) {
      setUpdateState('offline');
      setUpdateProgress(0);
      setUpdateMessage('Offline — playing downloaded version.');
      return;
    }
    if (!('serviceWorker' in navigator)) {
      setUpdateState('up_to_date');
      setUpdateProgress(100);
      setUpdateMessage('YOUR GAME IS UP TO DATE.');
      return;
    }

    setUpdateState('checking');
    setUpdateProgress(25);
    setUpdateMessage('Checking for updates...');

    try {
      let reg = swRegRef.current;
      if (!reg) {
        reg = (await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL)) ?? null;
        swRegRef.current = reg;
      }
      if (!reg) {
        setUpdateState('up_to_date');
        setUpdateProgress(100);
        setUpdateMessage('YOUR GAME IS UP TO DATE.');
        return;
      }

      await reg.update();
      setUpdateProgress(65);

      if (reg.waiting && navigator.serviceWorker.controller) {
        waitingWorkerRef.current = reg.waiting;
        setUpdateState('available');
        setUpdateProgress(100);
        setUpdateMessage('New update available! Tap Install Update.');
        return;
      }

      if (reg.installing) {
        setUpdateState('downloading');
        setUpdateProgress(75);
        setUpdateMessage('Downloading update...');
        attachWorkerListeners(reg.installing);
        return;
      }

      // Brief settle window in case browser finishes fetching updated SW header
      await new Promise((r) => window.setTimeout(r, 650));
      if (reg.waiting && navigator.serviceWorker.controller) {
        waitingWorkerRef.current = reg.waiting;
        setUpdateState('available');
        setUpdateProgress(100);
        setUpdateMessage('New update available! Tap Install Update.');
      } else {
        setUpdateState('up_to_date');
        setUpdateProgress(100);
        setUpdateMessage('YOUR GAME IS UP TO DATE.');
      }
    } catch {
      setUpdateState('error');
      setUpdateProgress(0);
      setUpdateMessage('Could not check updates right now.');
    }
  }, [attachWorkerListeners]);

  const applyUpdate = useCallback(() => {
    const waiting = waitingWorkerRef.current ?? swRegRef.current?.waiting;
    if (waiting) {
      setUpdateState('ready_to_reload');
      setUpdateMessage('Installing update...');
      waiting.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  }, []);

  const dismissUpdateNotice = useCallback(() => {
    if (updateState !== 'available' && updateState !== 'downloading') {
      setUpdateState('idle');
      setUpdateMessage('');
    }
  }, [updateState]);

  return {
    canPromptInstall: deferredPrompt !== null,
    isInstalled,
    isIOS,
    offlineState,
    downloadProgress,
    promptInstall,
    downloadOfflineGame,
    updateState,
    updateProgress,
    updateMessage,
    checkForUpdates,
    applyUpdate,
    dismissUpdateNotice,
  };
}
