import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { readOfflineAssetBlob } from '../utils/offlineAssets';

export interface LoadedPlayerAssets {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  bodyBwImg: HTMLImageElement;
  bodyDetailsImg: HTMLImageElement;
  shirtOverlayImg: HTMLImageElement | null;
  shortsBaseImg: HTMLImageElement | null;
  socksBaseImg: HTMLImageElement | null;
  shoesBaseImg: HTMLImageElement | null;
}

let cachedAssetsPromise: Promise<LoadedPlayerAssets> | null = null;

function loadImage(url: string, revokeAfter = false): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (revokeAfter) URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      if (revokeAfter) URL.revokeObjectURL(url);
      reject(new Error(`Failed to load image: ${url} (${String(err)})`));
    };
    img.src = url;
  });
}

async function loadImagePreferOffline(url: string): Promise<HTMLImageElement> {
  try {
    const blob = await readOfflineAssetBlob(url);
    if (blob && blob.size > 0) {
      const objectUrl = URL.createObjectURL(blob);
      return await loadImage(objectUrl, true);
    }
  } catch {
    // Fall back to direct URL load
  }
  return loadImage(url, false);
}

function extractMaterialImage(root: THREE.Object3D, materialName: string): HTMLImageElement | null {
  let found: HTMLImageElement | null = null;
  root.traverse((obj) => {
    if (found) return;
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (mat.name === materialName) {
        const std = mat as THREE.MeshStandardMaterial;
        const img = std.map?.image as HTMLImageElement | ImageBitmap | undefined;
        if (img) {
          found = img as HTMLImageElement;
          return;
        }
      }
    }
  });
  return found;
}

export function loadPlayerAssets(): Promise<LoadedPlayerAssets> {
  if (cachedAssetsPromise) return cachedAssetsPromise;

  cachedAssetsPromise = (async () => {
    const rawBase = import.meta.env.BASE_URL || '/';
    const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
    const modelUrl = `${base}models/player.glb`;

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(`${base}draco/`);
    dracoLoader.preload();

    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);

    // Prefer IndexedDB / Cache Storage blob for zero-latency offline loading
    const loadGltf = async (): Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }> => {
      try {
        const offlineBlob = await readOfflineAssetBlob(modelUrl);
        if (offlineBlob && offlineBlob.size > 0) {
          const objectUrl = URL.createObjectURL(offlineBlob);
          try {
            return await new Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>(
              (resolve, reject) => {
                gltfLoader.load(
                  objectUrl,
                  (res) => resolve({ scene: res.scene, animations: res.animations }),
                  undefined,
                  (err) => reject(err)
                );
              }
            );
          } finally {
            URL.revokeObjectURL(objectUrl);
          }
        }
      } catch {
        // Fallback to standard URL load (served via SW cache or network)
      }
      return new Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>((resolve, reject) => {
        gltfLoader.load(
          modelUrl,
          (res) => resolve({ scene: res.scene, animations: res.animations }),
          undefined,
          (err) => reject(err)
        );
      });
    };

    const [gltf, bodyBwImg, bodyDetailsImg] = await Promise.all([
      loadGltf(),
      loadImagePreferOffline(`${base}models/textures/body-bw.png`),
      loadImagePreferOffline(`${base}models/textures/body-details.png`),
    ]);

    const shirtOverlayImg = extractMaterialImage(gltf.scene, 'Shirt_Material');
    const shortsBaseImg = extractMaterialImage(gltf.scene, 'Shorts_Material');
    const socksBaseImg = extractMaterialImage(gltf.scene, 'Socks_Material');
    const shoesBaseImg = extractMaterialImage(gltf.scene, 'Shoes_Material');

    dracoLoader.dispose();

    return {
      scene: gltf.scene,
      animations: gltf.animations,
      bodyBwImg,
      bodyDetailsImg,
      shirtOverlayImg,
      shortsBaseImg,
      socksBaseImg,
      shoesBaseImg,
    };
  })().catch((err) => {
    cachedAssetsPromise = null;
    throw err;
  });

  return cachedAssetsPromise;
}

/**
 * Optional loader for custom external GLB/GLTF player or stadium assets (e.g., custom star scans or stadium bowls).
 * Resolves relative paths against Vite's BASE_URL so `/ik-fc/` deployments remain intact.
 */
export async function loadOptionalGlbAsset(
  relativeOrAbsoluteUrl: string
): Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }> {
  const rawBase = import.meta.env.BASE_URL || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const resolvedUrl =
    /^https?:\/\//i.test(relativeOrAbsoluteUrl) || relativeOrAbsoluteUrl.startsWith(base)
      ? relativeOrAbsoluteUrl
      : `${base}${relativeOrAbsoluteUrl.replace(/^\/+/, '')}`;

  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath(`${base}draco/`);
  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);

  try {
    return await new Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>(
      (resolve, reject) => {
        gltfLoader.load(
          resolvedUrl,
          (res) => resolve({ scene: res.scene, animations: res.animations }),
          undefined,
          (err) => reject(err)
        );
      }
    );
  } finally {
    dracoLoader.dispose();
  }
}
