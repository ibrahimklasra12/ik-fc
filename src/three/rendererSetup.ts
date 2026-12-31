import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GraphicsQuality, WeatherMode } from '../types/game';

export type GraphicsTier = 'ultra' | 'high' | 'medium' | 'low' | 'software';

export interface RendererSetupResult {
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
  isMobileGpu: boolean;
  initialTier: GraphicsTier;
  renderFrame: (scene: THREE.Scene, camera: THREE.Camera) => void;
  resize: (width: number, height: number) => void;
  reportFrameDt: (dt: number) => GraphicsTier;
  getQualityTier: () => GraphicsTier;
  disposeEnvironment: () => void;
}

let cachedIsSoftwareWebGL: boolean | null = null;

export function detectSoftwareWebGL(): boolean {
  if (cachedIsSoftwareWebGL !== null) return cachedIsSoftwareWebGL;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedIsSoftwareWebGL = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedIsSoftwareWebGL = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedIsSoftwareWebGL;
  } catch {
    cachedIsSoftwareWebGL = false;
    return false;
  }
}

function detectMobileGpu(): boolean {
  if (typeof navigator === 'undefined') return false;
  const uaMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const lowCores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4;
  return uaMobile || (lowCores && window.innerWidth < 1024);
}

function buildStadiumEnvironmentTexture(
  renderer: THREE.WebGLRenderer,
  weather: WeatherMode
): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();
  const disposables: { dispose: () => void }[] = [];

  const isDay = weather === 'clear_day' || weather === 'cloudy_day';
  const zenithHex =
    weather === 'clear_day'
      ? 0x3b82f6
      : weather === 'cloudy_day'
      ? 0x64748b
      : weather === 'crisp_evening'
      ? 0x163160
      : weather === 'rain_night'
      ? 0x0a1322
      : 0x0b1a36;
  const horizonHex =
    weather === 'clear_day'
      ? 0xbae6fd
      : weather === 'cloudy_day'
      ? 0xcbd5e1
      : weather === 'crisp_evening'
      ? 0x456ba1
      : weather === 'rain_night'
      ? 0x22364f
      : 0x1b345c;

  envScene.background = new THREE.Color(zenithHex);

  const hemi = new THREE.HemisphereLight(horizonHex, isDay ? 0x25703e : 0x165a34, isDay ? 1.85 : 1.35);
  envScene.add(hemi);

  const turfGeo = new THREE.CircleGeometry(42, 32);
  const turfMat = new THREE.MeshBasicMaterial({ color: isDay ? 0x217a45 : 0x1a5f39 });
  disposables.push(turfGeo, turfMat);
  const turfDisc = new THREE.Mesh(turfGeo, turfMat);
  turfDisc.rotation.x = -Math.PI / 2;
  turfDisc.position.y = -4;
  envScene.add(turfDisc);

  const haloGeo = new THREE.CylinderGeometry(36, 36, 8, 32, 1, true);
  const haloMat = new THREE.MeshBasicMaterial({
    color: horizonHex,
    side: THREE.BackSide,
  });
  disposables.push(haloGeo, haloMat);
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.position.y = 4;
  envScene.add(haloMesh);

  const panelGeo = new THREE.PlaneGeometry(14, 7);
  const floodColor =
    weather === 'clear_day'
      ? 0xfff4d4
      : weather === 'cloudy_day'
      ? 0xe2e8f0
      : weather === 'crisp_evening'
      ? 0xfff3de
      : 0xeef6ff;
  const panelMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(floodColor).multiplyScalar(isDay ? 2.6 : 3.8),
    side: THREE.DoubleSide,
  });
  disposables.push(panelGeo, panelMat);

  [
    [-26, 20, -18],
    [26, 20, -18],
    [-26, 20, 18],
    [26, 20, 18],
  ].forEach(([x, y, z]) => {
    const p = new THREE.Mesh(panelGeo, panelMat);
    p.position.set(x, y, z);
    p.lookAt(0, 0, 0);
    envScene.add(p);
  });

  const ledGeo = new THREE.CylinderGeometry(30, 30, 1.4, 32, 1, true);
  const ledMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x1f87ff).multiplyScalar(isDay ? 0.9 : 1.4),
    side: THREE.BackSide,
  });
  disposables.push(ledGeo, ledMat);
  const ledRing = new THREE.Mesh(ledGeo, ledMat);
  ledRing.position.y = 0.2;
  envScene.add(ledRing);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTarget = pmremGenerator.fromScene(envScene, 0.035);
  pmremGenerator.dispose();
  disposables.forEach((d) => d.dispose());

  return envTarget;
}

export function createStadiumRenderer(
  container: HTMLElement,
  scene: THREE.Scene,
  camera?: THREE.Camera,
  weather: WeatherMode = 'clear_night',
  qualityPreset: GraphicsQuality = 'auto'
): RendererSetupResult {
  const isSoftwareGl = detectSoftwareWebGL();
  const isMobileGpu = detectMobileGpu();
  const width = Math.max(container.clientWidth || window.innerWidth, 320);
  const height = Math.max(container.clientHeight || window.innerHeight, 240);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl && qualityPreset !== 'low',
    powerPreference: 'high-performance',
  });

  let currentTier: GraphicsTier = isSoftwareGl
    ? 'software'
    : qualityPreset === 'ultra' || qualityPreset === 'high' || qualityPreset === 'medium' || qualityPreset === 'low'
    ? qualityPreset
    : isMobileGpu
    ? 'medium'
    : 'high';

  const getTargetDpr = (tier: GraphicsTier) => {
    const dpr = window.devicePixelRatio || 1;
    if (tier === 'software') return 1;
    if (tier === 'low') return isMobileGpu ? 0.9 : 1;
    if (tier === 'medium') return Math.min(dpr, 1.0);
    if (tier === 'high') return Math.min(dpr, 1.15);
    return Math.min(dpr, 1.5);
  };

  renderer.setSize(width, height);
  renderer.setPixelRatio(getTargetDpr(currentTier));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure =
    weather === 'clear_day' ? 1.05 : weather === 'cloudy_day' ? 1.08 : weather === 'crisp_evening' ? 1.14 : 1.12;
  renderer.shadowMap.enabled = !isSoftwareGl && currentTier !== 'low' && currentTier !== 'software';
  renderer.shadowMap.type = currentTier === 'ultra' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;

  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  container.appendChild(renderer.domElement);

  const envTarget = buildStadiumEnvironmentTexture(renderer, weather);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = weather === 'clear_day' || weather === 'cloudy_day' ? 0.92 : 0.85;

  let composer: EffectComposer | null = null;
  let renderPass: RenderPass | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  let outputPass: OutputPass | null = null;
  let composerRt: THREE.WebGLRenderTarget | null = null;

  // Enable post-processing bloom only when user explicitly selects Ultra on hardware WebGL
  // (avoids expensive 4x MSAA HalfFloatType stalls on integrated/mobile/default GPUs).
  if (!isSoftwareGl && camera && currentTier === 'ultra' && qualityPreset === 'ultra') {
    const dpr = renderer.getPixelRatio();
    const isWebGL2 = renderer.capabilities.isWebGL2;
    composerRt = new THREE.WebGLRenderTarget(Math.floor(width * dpr), Math.floor(height * dpr), {
      type: THREE.HalfFloatType,
      samples: isWebGL2 ? 2 : 0,
    });
    composer = new EffectComposer(renderer, composerRt);
    composer.setPixelRatio(dpr);
    composer.setSize(width, height);

    renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(160, Math.floor(width * 0.4)), Math.max(120, Math.floor(height * 0.4))),
      weather === 'clear_day' ? 0.14 : 0.22,
      0.42,
      0.94
    );
    composer.addPass(bloomPass);

    outputPass = new OutputPass();
    composer.addPass(outputPass);
  }

  let dtAccumulator = 0;
  let frameSamples = 0;
  let slowWindows = 0;
  let currentWidth = width;
  let currentHeight = height;

  const applyTierSettings = (nextTier: GraphicsTier) => {
    currentTier = nextTier;
    const dpr = getTargetDpr(nextTier);
    renderer.setPixelRatio(dpr);
    renderer.setSize(currentWidth, currentHeight);
    renderer.shadowMap.enabled = !isSoftwareGl && nextTier !== 'low' && nextTier !== 'software';
    renderer.shadowMap.type = nextTier === 'ultra' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    if (composer) {
      composer.setPixelRatio(dpr);
      composer.setSize(currentWidth, currentHeight);
    }
    if (bloomPass) {
      bloomPass.enabled = nextTier === 'ultra';
      bloomPass.resolution.set(
        Math.max(160, Math.floor(currentWidth * 0.4)),
        Math.max(120, Math.floor(currentHeight * 0.4))
      );
    }
  };

  const reportFrameDt = (rawDt: number): GraphicsTier => {
    if (currentTier === 'software' || currentTier === 'low') return currentTier;
    // Ignore giant tab-switch spikes so we only adapt to real sustained rendering load
    if (rawDt <= 0 || rawDt > 0.5) return currentTier;
    dtAccumulator += rawDt;
    frameSamples += 1;
    if (frameSamples >= 36) {
      const avgDt = dtAccumulator / frameSamples;
      dtAccumulator = 0;
      frameSamples = 0;

      if (avgDt > 0.028) {
        // Immediate step-down when running noticeably under ~35 FPS
        slowWindows = 0;
        if (currentTier === 'ultra') applyTierSettings('high');
        else if (currentTier === 'high') applyTierSettings('medium');
        else if (currentTier === 'medium') applyTierSettings('low');
      } else if (avgDt > 0.022) {
        slowWindows += 1;
        if (slowWindows >= 2) {
          slowWindows = 0;
          if (currentTier === 'ultra') applyTierSettings('high');
          else if (currentTier === 'high') applyTierSettings('medium');
          else if (currentTier === 'medium') applyTierSettings('low');
        }
      } else {
        slowWindows = Math.max(0, slowWindows - 1);
      }
    }
    return currentTier;
  };

  const renderFrame = (s: THREE.Scene, c: THREE.Camera) => {
    if (composer && currentTier === 'ultra') {
      if (renderPass) {
        renderPass.scene = s;
        renderPass.camera = c;
      }
      composer.render();
    } else {
      renderer.render(s, c);
    }
  };

  const resize = (w: number, h: number) => {
    currentWidth = w;
    currentHeight = h;
    renderer.setSize(w, h);
    if (composer) {
      composer.setSize(w, h);
      if (bloomPass) {
        bloomPass.resolution.set(Math.max(160, Math.floor(w * 0.4)), Math.max(120, Math.floor(h * 0.4)));
      }
    }
  };

  return {
    renderer,
    isSoftwareGl,
    isMobileGpu,
    initialTier: currentTier,
    renderFrame,
    resize,
    reportFrameDt,
    getQualityTier: () => currentTier,
    disposeEnvironment: () => {
      composer?.dispose();
      composerRt?.dispose();
      bloomPass?.dispose();
      outputPass?.dispose();
      envTarget.dispose();
    },
  };
}

export function afterSoftwareDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  registerTimer: (id: number) => void
) {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (typeof gl.fenceSync !== 'function') {
    registerTimer(window.setTimeout(cb, 16));
    return;
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
    if (state === gl.UNSIGNALED) {
      registerTimer(window.setTimeout(poll, 4));
    } else {
      if (sync) gl.deleteSync(sync);
      registerTimer(window.setTimeout(cb, 16));
    }
  };
  registerTimer(window.setTimeout(poll, 4));
}
