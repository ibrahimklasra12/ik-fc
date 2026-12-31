import { useCallback, useEffect, useRef, useState } from 'react';
import {
  downloadAndVerifyOfflinePack,
  ESTIMATED_PACK_BYTES,
  getStorageEstimate,
  StorageEstimateInfo,
  verifyOfflinePack,
} from '../utils/offlineAssets';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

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
  const [completedFiles, setCompletedFiles] = useState<number>(0);
  const [totalFiles, setTotalFiles] = useState<number>(0);
  const [downloadedBytes, setDownloadedBytes] = useState<number>(0);
  const [currentFileLabel, setCurrentFileLabel] = useState<string>('');
  const [storageInsufficient, setStorageInsufficient] = useState<boolean>(false);
  const [storageInfo, setStorageInfo] = useState<StorageEstimateInfo | null>(null);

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

    // Check existing verified IndexedDB + Cache Storage pack & device storage quota
    void getStorageEstimate().then((info) => {
      if (info) setStorageInfo(info);
    });
    void verifyOfflinePack()
      .then((res) => {
        setCompletedFiles(res.completedFiles);
        setTotalFiles(res.totalFiles);
        setDownloadedBytes(res.downloadedBytes);
        if (res.verified) {
          setOfflineState('ready');
          setDownloadProgress(100);
          setCurrentFileLabel('Your IK FC 27 game is downloaded successfully. You can now play offline.');
        }
      })
      .catch(() => {});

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

  // Smart resumable download & verification into IndexedDB + Cache Storage
  const downloadOfflineGame = useCallback(async () => {
    if (offlineState === 'downloading') return;
    if (!('caches' in window) && typeof indexedDB === 'undefined') {
      setOfflineState('error');
      setCurrentFileLabel('Offline storage is not supported in this browser.');
      return;
    }

    setOfflineState('downloading');
    setStorageInsufficient(false);

    const finalSnap = await downloadAndVerifyOfflinePack((snap) => {
      setCompletedFiles(snap.completedFiles);
      setTotalFiles(snap.totalFiles);
      setDownloadedBytes(snap.downloadedBytes);
      setDownloadProgress(snap.progressPct);
      setCurrentFileLabel(snap.currentFile);
      setStorageInsufficient(snap.storageInsufficient);
      if (snap.storageInfo) {
        setStorageInfo(snap.storageInfo);
      }
    });

    if (finalSnap.verified) {
      setOfflineState('ready');
      setDownloadProgress(100);
      setCurrentFileLabel('Your IK FC 27 game is downloaded successfully. You can now play offline.');
    } else {
      setOfflineState('error');
    }
  }, [offlineState]);

  // Real Service Worker update check (never deletes saved localStorage data!)
  const checkForUpdates = useCallback(async () => {
    if (!navigator.onLine) {
      setUpdateState('offline');
      setUpdateProgress(0);
      setUpdateMessage('Playing downloaded offline version.');
      return;
    }
    if (!('serviceWorker' in navigator)) {
      setUpdateState('up_to_date');
      setUpdateProgress(100);
      setUpdateMessage('Your game is up to date!');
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
        setUpdateMessage('Your game is up to date!');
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

      await new Promise((r) => window.setTimeout(r, 650));
      if (reg.waiting && navigator.serviceWorker.controller) {
        waitingWorkerRef.current = reg.waiting;
        setUpdateState('available');
        setUpdateProgress(100);
        setUpdateMessage('New update available! Tap Install Update.');
      } else {
        setUpdateState('up_to_date');
        setUpdateProgress(100);
        setUpdateMessage('Your game is up to date!');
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
    completedFiles,
    totalFiles,
    downloadedBytes,
    currentFileLabel,
    storageInsufficient,
    storageInfo,
    estimatedPackBytes: ESTIMATED_PACK_BYTES,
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
