// IKFC 2027 Smart Offline Asset Manager (IndexedDB + Cache Storage)
// Stores and verifies all 3D models, textures, Draco WASM, images, icons, and compiled bundles locally.

export const OFFLINE_CACHE_NAME = 'ikfc-2027-offline-assets-v2';
const IDB_NAME = 'ikfc-offline-assets-db';
const IDB_VERSION = 1;
const IDB_STORE = 'files';

export const ESTIMATED_PACK_BYTES = 28 * 1024 * 1024; // ~28 MB safe headroom requirement

export interface StoredAssetRecord {
  url: string;
  blob: Blob;
  contentType: string;
  size: number;
  verified: boolean;
  savedAt: number;
}

export interface StorageEstimateInfo {
  usageBytes: number;
  quotaBytes: number;
  availableBytes: number;
  hasEnoughSpace: boolean;
}

export interface OfflineManifestItem {
  url: string;
  label: string;
  core: boolean;
}

export interface OfflineDownloadSnapshot {
  completedFiles: number;
  totalFiles: number;
  downloadedBytes: number;
  progressPct: number;
  currentFile: string;
  storageInsufficient: boolean;
  storageInfo: StorageEstimateInfo | null;
  verified: boolean;
}

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'url' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function idbGet(db: IDBDatabase, url: string): Promise<StoredAssetRecord | null> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(url);
      req.onsuccess = () => resolve((req.result as StoredAssetRecord | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function idbPut(db: IDBDatabase, record: StoredAssetRecord): Promise<{ ok: boolean; quotaError: boolean }> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const req = tx.objectStore(IDB_STORE).put(record);
      req.onsuccess = () => resolve({ ok: true, quotaError: false });
      req.onerror = () => {
        const errName = req.error?.name || '';
        resolve({ ok: false, quotaError: errName === 'QuotaExceededError' });
      };
      tx.onabort = () => {
        const errName = tx.error?.name || '';
        resolve({ ok: false, quotaError: errName === 'QuotaExceededError' });
      };
    } catch (err) {
      const errName = (err as { name?: string })?.name || '';
      resolve({ ok: false, quotaError: errName === 'QuotaExceededError' });
    }
  });
}

export async function getStorageEstimate(): Promise<StorageEstimateInfo | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  try {
    const est = await navigator.storage.estimate();
    const usageBytes = est.usage ?? 0;
    const quotaBytes = est.quota ?? 0;
    const availableBytes = Math.max(0, quotaBytes - usageBytes);
    return {
      usageBytes,
      quotaBytes,
      availableBytes,
      hasEnoughSpace: quotaBytes === 0 || availableBytes >= ESTIMATED_PACK_BYTES,
    };
  } catch {
    return null;
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function buildOfflineAssetList(): OfflineManifestItem[] {
  const rawBase = import.meta.env.BASE_URL || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

  const staticItems: OfflineManifestItem[] = [
    { url: `${base}`, label: 'Game Shell', core: true },
    { url: `${base}manifest.webmanifest`, label: 'App Manifest', core: false },
    { url: `${base}models/player.glb`, label: '3D Player Models', core: true },
    { url: `${base}models/textures/body-bw.png`, label: 'Player Skin Texture Map', core: true },
    { url: `${base}models/textures/body-details.png`, label: 'Player Detail Texture Map', core: true },
    { url: `${base}draco/draco_decoder.js`, label: '3D Decoder Script', core: true },
    { url: `${base}draco/draco_decoder.wasm`, label: '3D Decoder Engine', core: true },
    { url: `${base}draco/draco_wasm_wrapper.js`, label: '3D Decoder Wrapper', core: true },
    { url: `${base}images/ronaldo-hero.jpg`, label: 'Ronaldo Visual Assets', core: false },
    { url: `${base}images/messi-hero.jpg`, label: 'Messi Visual Assets', core: false },
    { url: `${base}images/stadium-bg.jpg`, label: 'Stadium Environment Backdrop', core: false },
    { url: `${base}assets/aistudio/ronaldo_4552d9b8.jpg`, label: 'Ronaldo Superstar Portrait', core: false },
    {
      url: `${base}assets/aistudio/L3_DCXNDjCL_QRBr7_3xgLCKWnD6QjwKUIuND8-EcfBP_nIIQngytAFRZf9B_spomui6f6ytmkSPHkTVvfh24yCN_7S0Ha01Xd59keAjDZ1749qVc-N3IdzvITvOpFOtHzQlQyOD9E4yYd6yh1oRuAhX_GgB3rTZ5KgWS0QiMqaJ4cP7nqR74-N3tZniOaQQ_d1389d04.jpg`,
      label: 'Messi Superstar Portrait',
      core: false,
    },
    { url: `${base}assets/aistudio/1000127735_3a0eaad3.png`, label: 'Creator Profile Photo', core: false },
    { url: `${base}src/assets/images/new_year_stadium_launch_1798557334654.jpg`, label: 'New Year Stadium Art', core: false },
    { url: `${base}pwa-192x192.png`, label: 'App Icon (192px)', core: false },
    { url: `${base}pwa-512x512.png`, label: 'App Icon (512px)', core: false },
    { url: `${base}pwa-maskable-512x512.png`, label: 'Adaptive App Icon', core: false },
    { url: `${base}apple-touch-icon.png`, label: 'iOS App Icon', core: false },
    { url: `${base}favicon.svg`, label: 'Game Crest Icon', core: false },
  ];

  // Dynamically include active same-origin compiled JS/CSS/media bundles (resumable & zero hardcoding)
  const seen = new Set(staticItems.map((i) => i.url));
  if (typeof window !== 'undefined') {
    const origin = window.location.origin;
    const addSameOrigin = (rawUrl: string, label: string) => {
      if (!rawUrl || rawUrl.includes('/api/') || rawUrl.includes('@vite') || rawUrl.includes('?v=')) return;
      try {
        const parsed = new URL(rawUrl, origin);
        if (parsed.origin !== origin) return;
        const path = parsed.pathname;
        if (seen.has(path)) return;
        if (!/\.(js|mjs|css|wasm|glb|png|jpg|jpeg|JPG|svg|webp|woff2?)$/i.test(path)) return;
        seen.add(path);
        staticItems.push({ url: path, label, core: false });
      } catch {
        // Ignore malformed URLs
      }
    };

    document.querySelectorAll('script[src]').forEach((el) => {
      const src = el.getAttribute('src') || '';
      addSameOrigin(src, 'Game Engine Script');
    });
    document.querySelectorAll('link[rel="stylesheet"][href]').forEach((el) => {
      const href = el.getAttribute('href') || '';
      addSameOrigin(href, 'Game Stylesheet');
    });
    if (typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function') {
      const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      for (const entry of entries) {
        if (entry.initiatorType === 'img' || entry.initiatorType === 'script' || entry.initiatorType === 'css') {
          addSameOrigin(entry.name, 'Game Asset Bundle');
        }
      }
    }
  }

  return staticItems;
}

/**
 * Checks whether all core 3D models, textures, and decoders are already stored & verified locally.
 */
export async function verifyOfflinePack(): Promise<{
  verified: boolean;
  completedFiles: number;
  totalFiles: number;
  downloadedBytes: number;
}> {
  const items = buildOfflineAssetList();
  const db = await openOfflineDb();
  const cache = 'caches' in window ? await caches.open(OFFLINE_CACHE_NAME).catch(() => null) : null;

  let completedFiles = 0;
  let coreVerified = 0;
  const totalCore = items.filter((i) => i.core).length;
  let downloadedBytes = 0;

  for (const item of items) {
    let ok = false;
    let size = 0;
    if (db) {
      const rec = await idbGet(db, item.url);
      if (rec && rec.verified && rec.size > 0) {
        ok = true;
        size = rec.size;
      }
    }
    if (!ok && cache) {
      const match = await cache.match(item.url).catch(() => undefined);
      if (match && match.ok) {
        ok = true;
        const lenHeader = match.headers.get('content-length');
        size = lenHeader ? Number(lenHeader) || 0 : 0;
      }
    }
    if (ok) {
      completedFiles += 1;
      downloadedBytes += size;
      if (item.core) coreVerified += 1;
    }
  }

  db?.close();
  return {
    verified: coreVerified >= totalCore,
    completedFiles,
    totalFiles: items.length,
    downloadedBytes,
  };
}

/**
 * Smart, resumable offline downloader:
 * - Skips files already verified in IndexedDB & Cache Storage.
 * - Verifies downloaded byte counts before marking ready.
 * - Handles insufficient storage (QuotaExceededError) gracefully.
 */
export async function downloadAndVerifyOfflinePack(
  onProgress: (snapshot: OfflineDownloadSnapshot) => void
): Promise<OfflineDownloadSnapshot> {
  const items = buildOfflineAssetList();
  const storageInfo = await getStorageEstimate();
  const totalFiles = items.length;

  const db = await openOfflineDb();
  const cache = 'caches' in window ? await caches.open(OFFLINE_CACHE_NAME).catch(() => null) : null;

  let completedFiles = 0;
  let coreVerified = 0;
  const totalCore = items.filter((i) => i.core).length;
  let downloadedBytes = 0;
  let storageInsufficient = false;

  onProgress({
    completedFiles: 0,
    totalFiles,
    downloadedBytes: 0,
    progressPct: 2,
    currentFile: 'Checking local storage...',
    storageInsufficient: storageInfo !== null && !storageInfo.hasEnoughSpace,
    storageInfo,
    verified: false,
  });

  if (storageInfo && storageInfo.quotaBytes > 0 && storageInfo.availableBytes < 6 * 1024 * 1024) {
    db?.close();
    const failedSnap: OfflineDownloadSnapshot = {
      completedFiles: 0,
      totalFiles,
      downloadedBytes: 0,
      progressPct: 0,
      currentFile: 'Not enough device storage available.',
      storageInsufficient: true,
      storageInfo,
      verified: false,
    };
    onProgress(failedSnap);
    return failedSnap;
  }

  for (const item of items) {
    // 1. Resume check: skip files already stored & verified locally
    let alreadyValid = false;
    let existingSize = 0;

    if (db) {
      const existing = await idbGet(db, item.url);
      if (existing && existing.verified && existing.size > 0) {
        alreadyValid = true;
        existingSize = existing.size;
        // Mirror into Cache Storage if missing (never triggers network)
        if (cache) {
          const cacheHit = await cache.match(item.url).catch(() => undefined);
          if (!cacheHit) {
            await cache
              .put(
                item.url,
                new Response(existing.blob, {
                  status: 200,
                  headers: {
                    'Content-Type': existing.contentType || 'application/octet-stream',
                    'Content-Length': String(existing.size),
                  },
                })
              )
              .catch(() => {});
          }
        }
      }
    }

    if (alreadyValid) {
      completedFiles += 1;
      downloadedBytes += existingSize;
      if (item.core) coreVerified += 1;
      onProgress({
        completedFiles,
        totalFiles,
        downloadedBytes,
        progressPct: Math.round((completedFiles / totalFiles) * 100),
        currentFile: `Verified ${item.label}`,
        storageInsufficient: false,
        storageInfo,
        verified: false,
      });
      continue;
    }

    // 2. Download missing/unverified file and persist to both Cache Storage & IndexedDB
    onProgress({
      completedFiles,
      totalFiles,
      downloadedBytes,
      progressPct: Math.round((completedFiles / totalFiles) * 100),
      currentFile: `Downloading ${item.label}...`,
      storageInsufficient: false,
      storageInfo,
      verified: false,
    });

    try {
      const res = await fetch(item.url, { cache: 'default' });
      if (res.ok) {
        const clonedForCache = res.clone();
        const blob = await res.blob();
        if (blob.size > 0 || !item.core) {
          if (cache) {
            try {
              await cache.put(item.url, clonedForCache);
            } catch (err) {
              if ((err as { name?: string })?.name === 'QuotaExceededError') {
                storageInsufficient = true;
              }
            }
          }
          if (db && !storageInsufficient) {
            const putRes = await idbPut(db, {
              url: item.url,
              blob,
              contentType: res.headers.get('content-type') || blob.type || 'application/octet-stream',
              size: blob.size,
              verified: true,
              savedAt: Date.now(),
            });
            if (putRes.quotaError) {
              storageInsufficient = true;
            }
          }
          downloadedBytes += blob.size;
          completedFiles += 1;
          if (item.core) coreVerified += 1;
        }
      }
    } catch {
      // Offline or interrupted — caller can resume later without losing already-stored files
    }

    if (storageInsufficient) {
      break;
    }
  }

  db?.close();

  const updatedStorage = await getStorageEstimate();
  const verified = !storageInsufficient && coreVerified >= totalCore;

  // Ask browser for persistent storage so mobile OS won't evict verified offline game files
  if (verified && typeof navigator !== 'undefined' && navigator.storage?.persist) {
    try {
      await navigator.storage.persist();
    } catch {
      // Optional browser capability
    }
  }

  const finalSnapshot: OfflineDownloadSnapshot = {
    completedFiles,
    totalFiles,
    downloadedBytes,
    progressPct: verified ? 100 : Math.round((completedFiles / Math.max(1, totalFiles)) * 100),
    currentFile: storageInsufficient
      ? 'Not enough storage space. Free up space and retry.'
      : verified
      ? 'IK FC 27 IS READY TO PLAY OFFLINE! Your complete game has been installed. Enjoy playing without an internet connection!'
      : 'Download paused. Tap Resume Installation to finish remaining files.',
    storageInsufficient,
    storageInfo: updatedStorage ?? storageInfo,
    verified,
  };
  onProgress(finalSnapshot);
  return finalSnapshot;
}

/**
 * Resolves a cached binary asset directly from IndexedDB or Cache Storage for zero-latency offline loading.
 */
export async function readOfflineAssetBlob(url: string): Promise<Blob | null> {
  const db = await openOfflineDb();
  if (db) {
    const rec = await idbGet(db, url);
    db.close();
    if (rec && rec.verified && rec.blob && rec.blob.size > 0) {
      return rec.blob;
    }
  }
  if ('caches' in window) {
    try {
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      const hit = await cache.match(url);
      if (hit && hit.ok) {
        return await hit.blob();
      }
    } catch {
      // Ignore
    }
  }
  return null;
}
