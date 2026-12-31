import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { ClubId, KitVariant } from '../types/game';
import { CLUBS } from '../data/gameData';
import { LoadedPlayerAssets } from './playerAssetLoader';
import type { CelebrationType, FacialExpression } from './celebrationSystem';

export type { CelebrationType, FacialExpression };

export type ShotStyle =
  | 'normal'
  | 'power'
  | 'bicycle'
  | 'volley'
  | 'scissor'
  | 'chip'
  | 'knuckle'
  | 'curve';

export type SkillStyle =
  | 'stepover'
  | 'double_stepover'
  | 'ronaldo_chop'
  | 'ball_roll'
  | 'drag_back'
  | 'body_feint'
  | 'elastico'
  | 'heel_flick'
  | 'nutmeg';

export type PlayerInteraction =
  | 'high_five'
  | 'shoulder_pat'
  | 'encourage'
  | 'call_pass'
  | 'point_space'
  | 'help_up'
  | 'frustration'
  | 'tackle_celebrate'
  | 'miss_reaction'
  | 'glance_pass';

export type RefereeSignal =
  | 'none'
  | 'whistle'
  | 'yellow_card'
  | 'red_card'
  | 'var_box'
  | 'throw_in'
  | 'corner'
  | 'penalty'
  | 'handball'
  | 'offside'
  | 'coin_toss';

export type LocomotionState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'strafeLeft'
  | 'strafeRight'
  | 'turnLeft'
  | 'turnRight';

export interface PlayerRig {
  root: THREE.Group;
  modelGroup: THREE.Group;
  refCardMesh?: THREE.Mesh | null;
  mixer: THREE.AnimationMixer;
  actions: {
    idle: THREE.AnimationAction | null;
    walk: THREE.AnimationAction | null;
    run: THREE.AnimationAction | null;
    strafeLeft: THREE.AnimationAction | null;
    strafeRight: THREE.AnimationAction | null;
    turnLeft: THREE.AnimationAction | null;
    turnRight: THREE.AnimationAction | null;
    pass: THREE.AnimationAction | null;
    shot: THREE.AnimationAction | null;
    header: THREE.AnimationAction | null;
  };
  currentLocomotion: LocomotionState;
  lastOneShot: 'none' | 'pass' | 'shot' | 'header';
  bones: {
    hips: THREE.Bone | null;
    spine: THREE.Bone | null;
    spine2: THREE.Bone | null;
    head: THREE.Bone | null;
    leftShoulder: THREE.Bone | null;
    rightShoulder: THREE.Bone | null;
    leftArm: THREE.Bone | null;
    rightArm: THREE.Bone | null;
    leftForeArm: THREE.Bone | null;
    rightForeArm: THREE.Bone | null;
    leftHand: THREE.Bone | null;
    rightHand: THREE.Bone | null;
    leftUpLeg: THREE.Bone | null;
    rightUpLeg: THREE.Bone | null;
    leftLeg: THREE.Bone | null;
    rightLeg: THREE.Bone | null;
  };
  shirtMesh?: THREE.SkinnedMesh | null;
  bareTorsoMesh?: THREE.SkinnedMesh | null;
  shirtTexture?: THREE.Texture | null;
  shirtColorHex?: string;
  currentExpression?: FacialExpression;
  setExpression?: (expr: FacialExpression) => void;
  setShirtless?: (off: boolean) => void;
  dispose: () => void;
}

export interface ActiveIndicatorHandle {
  group: THREE.Group;
  ring: THREE.Mesh;
  arrow: THREE.Mesh;
  headMarker: THREE.Mesh;
  nameSprite: THREE.Sprite;
  setPlayerLabel: (number: number, shortName: string) => void;
  setIndicatorTone: (tone: 'red' | 'yellow') => void;
  update: (
    dt: number,
    elapsed: number,
    targetX: number,
    targetZ: number,
    targetYaw: number,
    visible: boolean
  ) => void;
  dispose: () => void;
}

export interface PlayerAppearance {
  playerId: string;
  shortName: string;
  number: number;
  clubId: ClubId;
  kitVariant: KitVariant;
  isGk: boolean;
  isCaptain?: boolean;
}

interface AppearanceTrait {
  skin: string;
  hairTint: string;
  hairCardBase: string;
  hairCardHighlight: string;
  hairStyle: 'ronaldo_fade' | 'messi_swept' | 'curly_mane' | 'headband_long' | 'buzz' | 'short';
  facialHair: 'none' | 'stubble' | 'messi_beard' | 'full_beard';
  heightScale: number;
  buildScale: number;
  wristTape: boolean;
}

// Shared micro-normal, strand-card, and contact-shadow textures
let sharedSkinNormalTex: THREE.DataTexture | null = null;
let sharedRonaldoSkinNormalTex: THREE.DataTexture | null = null;
let sharedMessiSkinNormalTex: THREE.DataTexture | null = null;
let sharedFabricNormalTex: THREE.DataTexture | null = null;
let sharedHairCardTex: THREE.CanvasTexture | null = null;
let sharedHairCardNormalTex: THREE.DataTexture | null = null;
let sharedContactShadowTex: THREE.CanvasTexture | null = null;

function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Dedicated UV-space micro-pore + subtle facial contour + beard-follicle normal map for Ronaldo & Messi.
 * Runs non-tiled (repeat 1x1) so beard follicles and forehead pores stay strictly on their real UV landmarks.
 */
function getStarSkinNormalTexture(playerId: 'ronaldo' | 'messi'): THREE.DataTexture {
  if (playerId === 'ronaldo' && sharedRonaldoSkinNormalTex) return sharedRonaldoSkinNormalTex;
  if (playerId === 'messi' && sharedMessiSkinNormalTex) return sharedMessiSkinNormalTex;

  const size = 512;
  const data = new Uint8Array(size * size * 4);
  const rng = createSeededRng(playerId === 'ronaldo' ? 7007 : 1010);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      // Coordinates mapped to 1024px UV layout
      const ux = x * 2;
      const uy = y * 2;

      let nx = (Math.sin(x * 1.45 + y * 0.92) * 0.35 + (rng() - 0.5) * 0.65) * 9;
      let ny = (Math.cos(y * 1.38 - x * 0.74) * 0.35 + (rng() - 0.5) * 0.65) * 9;

      // Stronger sebaceous pore relief on nose, cheeks, forehead (real face UV centered at cy=579)
      const onFace = ux > 110 && ux < 470 && uy > 360 && uy < 795;
      if (onFace) {
        const poreFreq = Math.sin(x * 2.1) * Math.cos(y * 2.1);
        const onNose = ux > 235 && ux < 318 && Math.abs(uy - 579) < 48;
        const onCheeks = ux > 250 && ux < 345 && Math.abs(uy - 579) > 48 && Math.abs(uy - 579) < 160;
        const poreGain = onNose ? 2.1 : onCheeks ? 1.55 : 1.15;
        nx += poreFreq * 6.5 * poreGain;
        ny += Math.cos(x * 1.9 - y * 2.2) * 5.8 * poreGain;

        if (playerId === 'ronaldo') {
          // Subtle horizontal forehead expression creases & defined jaw stubble texture
          if (ux > 125 && ux < 176 && Math.abs(uy - 579) < 115) {
            ny += Math.sin(ux * 0.42) * 10;
          }
          if (ux > 365 && ux < 472 && Math.abs(uy - 579) < 185) {
            nx += (rng() - 0.5) * 18;
            ny += (rng() - 0.5) * 18;
          }
        } else {
          // Messi full closely-trimmed 3D beard-follicle relief along jaw, chin, cheeks & mustache
          const inBeardJaw =
            ux > 366 &&
            ux < 478 &&
            Math.abs(uy - 579) < 192 - Math.max(0, ux - 425) * 0.85;
          const inBeardCheek =
            ux > 318 &&
            ux <= 372 &&
            Math.abs(uy - 579) > 64 &&
            Math.abs(uy - 579) < 198;
          const inMustache = ux > 316 && ux < 336 && Math.abs(uy - 579) < 58;
          if (inBeardJaw || inBeardCheek || inMustache) {
            const strand = Math.sin(uy * 0.85 + Math.sin(ux * 0.16) * 2.0);
            nx += strand * 22 + (rng() - 0.5) * 20;
            ny += (rng() - 0.5) * 24;
          }
        }
      }

      data[idx] = Math.max(0, Math.min(255, Math.round(128 + nx)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + ny)));
      data[idx + 2] = 242;
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size);
  tex.flipY = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;

  if (playerId === 'ronaldo') sharedRonaldoSkinNormalTex = tex;
  else sharedMessiSkinNormalTex = tex;
  return tex;
}

/**
 * Performs real 3D anatomical vertex sculpting on cloned Ch38_Body BufferGeometry
 * exclusively for Cristiano Ronaldo (Image 1) and Lionel Messi (Image 2).
 * Protects spherical eyeball and hand UV islands (u > 0.48) and fades cleanly above the collar seam.
 */
function sculptStarBodyGeometry(geo: THREE.BufferGeometry, playerId: 'ronaldo' | 'messi') {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute | undefined;
  const smooth = (edge0: number, edge1: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };
  const gauss = (v: number, c: number, s: number) => {
    const d = (v - c) / s;
    return Math.exp(-d * d);
  };

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const ax = Math.abs(x);
    const sgnX = x >= 0 ? 1 : -1;

    // Protect eyeball and hand UV islands so spheres remain perfectly round
    const u = uv ? uv.getX(i) : 0;
    const isHeadZone = y > 1.44 && ax < 0.14 && u < 0.48;

    if (playerId === 'ronaldo') {
      if (isHeadZone) {
        const collarFade = smooth(1.445, 1.495, y);
        const frontMask = smooth(-0.015, 0.045, z);

        // Chiseled square angular jawline (gonial width + crisp chin forward projection)
        const jawW = gauss(y, 1.545, 0.028) * smooth(0.025, 0.058, ax) * smooth(-0.01, 0.04, z);
        x += sgnX * jawW * 0.0052 * collarFade;
        z += gauss(y, 1.532, 0.022) * gauss(ax, 0.0, 0.032) * frontMask * 0.0046 * collarFade;

        // Prominent sculpted high cheekbones + subtle cheek hollow underneath
        const cheekHigh = gauss(y, 1.616, 0.02) * gauss(ax, 0.053, 0.018) * frontMask;
        x += sgnX * cheekHigh * 0.0034;
        z += cheekHigh * 0.0042;
        const cheekHollow = gauss(y, 1.578, 0.017) * gauss(ax, 0.052, 0.016) * frontMask;
        x -= sgnX * cheekHollow * 0.0024;
        z -= cheekHollow * 0.0018;

        // Strong defined athletic brow ridge (matches Image 1 deep-set focused gaze)
        const brow = gauss(y, 1.662, 0.016) * smooth(0.068, 0.015, ax) * smooth(0.055, 0.095, z);
        z += brow * 0.0044;

        // Straight strong nose bridge refinement
        const noseBridge = gauss(y, 1.628, 0.024) * gauss(ax, 0.0, 0.014) * smooth(0.088, 0.115, z);
        z += noseBridge * 0.0034;
        x += sgnX * gauss(y, 1.602, 0.014) * gauss(ax, 0.013, 0.009) * smooth(0.085, 0.112, z) * 0.0018;

        // Athletic neck definition
        const neck = gauss(y, 1.495, 0.025) * smooth(0.08, 0.035, ax) * collarFade;
        x += sgnX * neck * 0.0026;
      }

      // Athletic V-taper waist & broad shoulder contour (sleek CR7 silhouette)
      if (y > 0.94 && y < 1.46 && ax < 0.27) {
        const waistTaper = gauss(y, 1.03, 0.09);
        const shoulderLat = gauss(y, 1.38, 0.08) * smooth(0.08, 0.22, ax);
        x *= 1 - waistTaper * 0.045;
        x += sgnX * shoulderLat * 0.008;
        // Subtle sculpted chest projection
        const chest = gauss(y, 1.30, 0.065) * smooth(0.01, 0.09, z) * smooth(0.14, 0.03, ax);
        z += chest * 0.007;
      }

      // Naturally muscular, well-defined, lean footballer legs (NOT thick or oversized!)
      if (y > 0.06 && y < 0.93 && ax > 0.025 && ax < 0.23) {
        const legCx = 0.098;
        const dx = x - sgnX * legCx;
        // Slim excess lateral thigh bulk & keep natural athletic taper down to the knee
        const upperThigh = gauss(y, 0.72, 0.14);
        x = sgnX * legCx + dx * (1 - upperThigh * 0.11);
        z *= 1 - upperThigh * 0.06;
        // Subtle front quadricep teardrop muscle curve above knee
        const quad = gauss(y, 0.62, 0.1) * smooth(0.02, 0.08, z);
        z += quad * 0.0055;
        // Crisp athletic knee taper
        const kneeTaper = gauss(y, 0.47, 0.055);
        x = sgnX * legCx + (x - sgnX * legCx) * (1 - kneeTaper * 0.08);
        // Defined gastrocnemius calf contour & trim athletic ankle
        const calf = gauss(y, 0.31, 0.075) * smooth(0.01, -0.05, z);
        z -= calf * 0.006;
        const ankleTaper = smooth(0.22, 0.09, y);
        x = sgnX * legCx + (x - sgnX * legCx) * (1 - ankleTaper * 0.09);
      }

      // Slightly stronger athletic forearms/upper arms silhouette
      if (ax > 0.28 && y > 1.1 && y < 1.46) {
        const armBoost = gauss(y, 1.32, 0.12) * smooth(0.28, 0.36, ax);
        y += armBoost * 0.003;
        z += (z >= 0 ? 1 : -1) * armBoost * 0.0036;
      }
    } else {
      // Lionel Messi (Image 2): longer oval-tapered jaw, subtle 3D beard contour, prominent ears, refined nose
      if (isHeadZone) {
        const collarFade = smooth(1.445, 1.495, y);
        const frontMask = smooth(-0.01, 0.04, z);

        // Slightly longer rounded-oval chin & softer tapered jawline
        const chinLen = gauss(y, 1.522, 0.024) * gauss(ax, 0.0, 0.035) * frontMask;
        y -= chinLen * 0.0045 * collarFade;
        z += chinLen * 0.0028 * collarFade;

        // Real 3D closely-trimmed beard volume along jaw, lower cheeks & chin (catches real floodlight grazing!)
        const beardZone =
          gauss(y, 1.545, 0.032) * smooth(0.012, 0.052, z) * smooth(0.082, 0.02, ax) * collarFade;
        z += beardZone * 0.0036;
        x += sgnX * beardZone * 0.0028;

        // Iconic slightly more prominent authentic ears matching Image 2
        const earMask =
          gauss(y, 1.622, 0.034) * smooth(0.068, 0.086, ax) * gauss(z, 0.004, 0.036);
        x += sgnX * earMask * 0.0052;

        // Refined slightly longer nose bridge & rounded tip matching Image 2
        const noseTip = gauss(y, 1.606, 0.018) * gauss(ax, 0.0, 0.015) * smooth(0.088, 0.118, z);
        z += noseTip * 0.0046;
        y -= noseTip * 0.0028;

        // Subtle softer brow & temple fullness
        const temple = gauss(y, 1.675, 0.022) * gauss(ax, 0.046, 0.02) * frontMask;
        z += temple * 0.0018;
      }
    }

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

/**
 * Sculpts the 8k-vertex Ch38_hair mesh in real 3D to match Ronaldo's tight high-fade crest (Image 1)
 * and Messi's neatly swept-back chestnut crown with exposed forehead (Image 2).
 */
function sculptStarHairGeometry(geo: THREE.BufferGeometry, playerId: 'ronaldo' | 'messi') {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const smooth = (edge0: number, edge1: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };
  const gauss = (v: number, c: number, s: number) => {
    const d = (v - c) / s;
    return Math.exp(-d * d);
  };

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const ax = Math.abs(x);
    const sgnX = x >= 0 ? 1 : -1;

    if (playerId === 'ronaldo') {
      // Razor-tight high-fade sides hugging temples cleanly
      const sideFade = smooth(0.052, 0.088, ax) * smooth(1.72, 1.61, y);
      x -= sgnX * sideFade * 0.011;
      z -= sideFade * 0.003;

      // Sculpted upward-and-left textured pompadour crest matching Image 1
      const crownLift = smooth(1.695, 1.755, y) * smooth(0.08, 0.01, ax);
      const frontPeak = smooth(-0.02, 0.085, z);
      y += crownLift * (0.006 + frontPeak * 0.011);
      x += crownLift * frontPeak * 0.0055; // subtle sweep parting from his right to left
      z += crownLift * frontPeak * 0.004;

      // Crisp clean nape taper at back
      const nape = smooth(-0.035, -0.095, z) * smooth(1.69, 1.59, y);
      z += nape * 0.008;
    } else {
      // Messi (Image 2): fuller neatly combed-back chestnut crown with soft tapered sides revealing ears
      const sideTaper = smooth(0.064, 0.095, ax) * smooth(1.71, 1.60, y);
      x -= sgnX * sideTaper * 0.006;

      // Swept-back forehead hairline exposing Messi's distinct forehead
      const hairline = gauss(y, 1.72, 0.032) * smooth(0.03, 0.095, z);
      z -= hairline * 0.008;
      y += hairline * 0.006;

      // Gentle fuller crown wave swept slightly back-and-left
      const crown = smooth(1.69, 1.76, y);
      y += crown * 0.0085;
      z -= crown * 0.0055;
      x -= crown * 0.0035;
    }

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeBoundingSphere();
}

function getSharedSkinNormalTexture(): THREE.DataTexture {
  if (sharedSkinNormalTex) return sharedSkinNormalTex;
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const pore = Math.sin(x * 0.8 + y * 0.6) * 5 + (Math.random() - 0.5) * 14;
      const poreY = Math.cos(y * 0.85 - x * 0.4) * 5 + (Math.random() - 0.5) * 14;
      data[idx] = Math.round(128 + pore);
      data[idx + 1] = Math.round(128 + poreY);
      data[idx + 2] = 248;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.needsUpdate = true;
  sharedSkinNormalTex = tex;
  return tex;
}

function getSharedFabricNormalTexture(): THREE.DataTexture {
  if (sharedFabricNormalTex) return sharedFabricNormalTex;
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const weaveX = Math.sin(x * 1.57) * 18 + Math.sin(y * 0.45) * 4;
      const weaveY = Math.cos(y * 1.57) * 18 + Math.cos(x * 0.45) * 4;
      data[idx] = Math.round(128 + weaveX);
      data[idx + 1] = Math.round(128 + weaveY);
      data[idx + 2] = 242;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.needsUpdate = true;
  sharedFabricNormalTex = tex;
  return tex;
}

function getSharedHairCardTexture(): THREE.CanvasTexture {
  if (sharedHairCardTex) return sharedHairCardTex;
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Feathered individual hair strands running vertically from dense root to tapered tip
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * w;
    const len = h * (0.62 + Math.random() * 0.36);
    const startY = h - len;
    const curve = (Math.random() - 0.5) * 14;
    const bright = 165 + Math.floor(Math.random() * 80);
    const alpha = 0.35 + Math.random() * 0.55;

    const grad = ctx.createLinearGradient(x, h, x + curve, startY);
    grad.addColorStop(0, `rgba(${bright}, ${bright - 8}, ${bright - 16}, ${alpha})`);
    grad.addColorStop(0.7, `rgba(${Math.min(255, bright + 18)}, ${bright}, ${bright - 10}, ${alpha * 0.9})`);
    grad.addColorStop(1, `rgba(${bright}, ${bright}, ${bright}, 0)`);

    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.0 + Math.random() * 1.8;
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.quadraticCurveTo(x + curve * 0.45, h - len * 0.5, x + curve, startY);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  sharedHairCardTex = tex;
  return tex;
}

function getSharedHairCardNormalTexture(): THREE.DataTexture {
  if (sharedHairCardNormalTex) return sharedHairCardNormalTex;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const groove = Math.sin(x * 1.85 + Math.sin(y * 0.12) * 1.4) * 34;
      data[idx] = Math.round(128 + groove);
      data[idx + 1] = Math.round(128 + (Math.random() - 0.5) * 10);
      data[idx + 2] = 236;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  sharedHairCardNormalTex = tex;
  return tex;
}

function getSharedContactShadowTexture(): THREE.CanvasTexture {
  if (sharedContactShadowTex) return sharedContactShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(3, 6, 14, 0.72)');
  grad.addColorStop(0.55, 'rgba(3, 6, 14, 0.34)');
  grad.addColorStop(1, 'rgba(3, 6, 14, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  sharedContactShadowTex = tex;
  return tex;
}

function getAppearanceTrait(playerId: string): AppearanceTrait {
  switch (playerId) {
    case 'ronaldo':
      return {
        skin: '#d59365', // Authentic sun-tanned Iberian olive tone (Image 1)
        hairTint: '#1f1814', // Crisp dark black-brown short fade (Image 1)
        hairCardBase: '#120e0c',
        hairCardHighlight: '#362a23',
        hairStyle: 'ronaldo_fade',
        facialHair: 'stubble',
        heightScale: 1.16, // Tall 1.87m athletic footballer frame
        buildScale: 1.07, // Lean sculpted physique — legs stay naturally proportional!
        wristTape: true,
      };
    case 'messi':
      return {
        skin: '#e6b492', // Fair-warm Mediterranean rosy-olive tone (Image 2)
        hairTint: '#3f2c20', // Rich dark chestnut-brown (Image 2)
        hairCardBase: '#281b12',
        hairCardHighlight: '#6b432a',
        hairStyle: 'messi_swept',
        facialHair: 'messi_beard',
        heightScale: 1.05,
        buildScale: 1.04,
        wristTape: false,
      };
    case 'puyol':
      return {
        skin: '#deb089',
        hairTint: '#5a4130',
        hairCardBase: '#2c1e14',
        hairCardHighlight: '#6b4d37',
        hairStyle: 'curly_mane',
        facialHair: 'stubble',
        heightScale: 1.12,
        buildScale: 1.10,
        wristTape: false,
      };
    case 'ramos':
      return {
        skin: '#dca57a',
        hairTint: '#553f30',
        hairCardBase: '#281b13',
        hairCardHighlight: '#5a4130',
        hairStyle: 'headband_long',
        facialHair: 'stubble',
        heightScale: 1.14,
        buildScale: 1.08,
        wristTape: true,
      };
    case 'benzema':
      return {
        skin: '#daa278',
        hairTint: '#322822',
        hairCardBase: '#171310',
        hairCardHighlight: '#3b3029',
        hairStyle: 'buzz',
        facialHair: 'full_beard',
        heightScale: 1.14,
        buildScale: 1.10,
        wristTape: true,
      };
    case 'iniesta':
      return {
        skin: '#efc7a8',
        hairTint: '#634f41',
        hairCardBase: '#33261e',
        hairCardHighlight: '#634d3e',
        hairStyle: 'short',
        facialHair: 'none',
        heightScale: 1.07,
        buildScale: 1.04,
        wristTape: false,
      };
    case 'xavi':
      return {
        skin: '#e3b491',
        hairTint: '#4f3b2e',
        hairCardBase: '#251b14',
        hairCardHighlight: '#523e30',
        hairStyle: 'short',
        facialHair: 'stubble',
        heightScale: 1.07,
        buildScale: 1.04,
        wristTape: false,
      };
    case 'casillas':
    case 'valdes':
      return {
        skin: '#e0af89',
        hairTint: '#4d3a2d',
        hairCardBase: '#241a14',
        hairCardHighlight: '#4f3b2f',
        hairStyle: 'short',
        facialHair: 'stubble',
        heightScale: 1.15,
        buildScale: 1.09,
        wristTape: false,
      };
    default: {
      // Deterministic realistic appearance variety across all 80 club players & referee
      let hash = 0;
      for (let i = 0; i < playerId.length; i++) {
        hash = ((hash << 5) - hash + playerId.charCodeAt(i)) | 0;
      }
      const absH = Math.abs(hash);
      const skins = ['#e6be9d', '#daa47a', '#c98d62', '#8f5d3e', '#ad7651', '#ebd0b7', '#d8a178', '#e1b18a'];
      const hairs = [
        ['#1e1714', '#14100e', '#3a2c24'],
        ['#3c2b20', '#241913', '#5c4130'],
        ['#5a4232', '#33241c', '#7c5d47'],
        ['#151416', '#0e0e10', '#2c2b30'],
      ];
      const hPick = hairs[absH % hairs.length];
      const fHair: AppearanceTrait['facialHair'] =
        playerId === 'referee' ? 'stubble' : absH % 5 === 0 ? 'full_beard' : absH % 2 === 0 ? 'stubble' : 'none';
      return {
        skin: playerId === 'referee' ? '#e1b18a' : skins[absH % skins.length],
        hairTint: hPick[0],
        hairCardBase: hPick[1],
        hairCardHighlight: hPick[2],
        hairStyle: absH % 4 === 0 ? 'buzz' : absH % 6 === 1 ? 'curly_mane' : 'short',
        facialHair: fHair,
        heightScale: playerId === 'referee' ? 1.12 : 1.08 + ((absH % 8) * 0.01),
        buildScale: playerId === 'referee' ? 1.06 : 1.04 + ((absH % 5) * 0.012),
        wristTape: absH % 7 === 0,
      };
    }
  }
}

/**
 * Generates a high-resolution anatomical skin & likeness texture mapped pixel-accurately to Ch38_Body UV atlas.
 * Verified pixel landmarks on 1024x1024 rotated face UV (centerline y = 579):
 *   Forehead: x ~ 95..185 | Eyebrows: brow_L (199,520), brow_R (199,642)
 *   Eyes: eye_L (235,511), eye_R (235,648) | Nostrils: (301,564), (300,595)
 *   Lips/Mouth: x ~ 334..364, y ~ 534..622 (center cy = 578)
 *   Chin/Jawline: x ~ 368..482 | Ears: (309,325) & (318,827)
 *   Separate Eyeball UV islands: eyeball_1 (579,191 r=73), eyeball_2 (819,427 r=71)
 */
function createBodySkinTexture(
  assets: LoadedPlayerAssets,
  trait: AppearanceTrait,
  playerId: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const isRonaldo = playerId === 'ronaldo';
  const isMessi = playerId === 'messi';
  const isStar = isRonaldo || isMessi;
  const size = isStar ? 1024 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(isRonaldo ? 7771 : isMessi ? 10101 : playerId.length * 913 + 37);

  ctx.drawImage(assets.bodyBwImg, 0, 0, size, size);
  const imgData = ctx.getImageData(0, 0, size, size);
  const c = new THREE.Color(trait.skin);
  const mr = c.r * (isRonaldo ? 1.18 : isMessi ? 1.16 : 1.15);
  const mg = c.g * (isRonaldo ? 1.08 : isMessi ? 1.09 : 1.07);
  const mb = c.b * (isRonaldo ? 1.01 : isMessi ? 1.04 : 1.01);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = Math.min(255, d[i] * mr);
    d[i + 1] = Math.min(255, d[i + 1] * mg);
    d[i + 2] = Math.min(255, d[i + 2] * mb);
  }
  ctx.putImageData(imgData, 0, 0);

  ctx.save();
  ctx.scale(size / 1024, size / 1024);

  // Base eye/lip detail layer
  ctx.drawImage(assets.bodyDetailsImg, 0, 0, 1024, 1024);

  const FCY = 579; // Exact pixel-verified face centerline!

  // Subsurface skin warmth (rosy blood-flow tint aligned strictly to true face landmarks)
  const sssSpots: [number, number, number, string][] = isRonaldo
    ? [
        [278, 492, 56, 'rgba(198, 88, 60, 0.14)'], // left cheekbone warmth
        [278, 666, 56, 'rgba(198, 88, 60, 0.14)'], // right cheekbone warmth
        [292, FCY, 34, 'rgba(212, 100, 74, 0.16)'], // nose bridge/tip warmth
        [309, 325, 44, 'rgba(195, 74, 54, 0.22)'], // left ear SSS
        [318, 827, 44, 'rgba(195, 74, 54, 0.22)'], // right ear SSS
      ]
    : isMessi
    ? [
        [278, 488, 64, 'rgba(216, 98, 82, 0.19)'], // Messi warm rosy cheeks
        [278, 670, 64, 'rgba(216, 98, 82, 0.19)'],
        [294, FCY, 38, 'rgba(224, 108, 92, 0.19)'], // rosy nose tip
        [156, FCY, 72, 'rgba(214, 118, 96, 0.08)'], // natural forehead warmth
        [309, 325, 48, 'rgba(210, 82, 68, 0.26)'], // left ear SSS (prominent in Image 2)
        [318, 827, 48, 'rgba(210, 82, 68, 0.26)'], // right ear SSS
      ]
    : [
        [278, 492, 54, 'rgba(205, 86, 68, 0.15)'],
        [278, 666, 54, 'rgba(205, 86, 68, 0.15)'],
        [294, FCY, 34, 'rgba(220, 108, 86, 0.14)'],
        [309, 325, 42, 'rgba(200, 74, 58, 0.2)'],
        [318, 827, 42, 'rgba(200, 74, 58, 0.2)'],
      ];
  sssSpots.forEach(([cx, cy, r, col]) => {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(205, 86, 68, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  });

  // High-resolution skin pore & micro-variation pass for Ronaldo & Messi (never plastic!)
  if (isStar) {
    for (let i = 0; i < 1650; i++) {
      const px = 112 + rng() * 360;
      const py = 365 + rng() * 430;
      // Avoid painting pores directly over eye slits or mouth
      if (Math.abs(px - 235) < 18 && (Math.abs(py - 511) < 22 || Math.abs(py - 648) < 22)) continue;
      if (Math.abs(px - 347) < 12 && Math.abs(py - FCY) < 42) continue;
      const isWarm = rng() > 0.52;
      ctx.fillStyle = isWarm
        ? `rgba(128, 62, 38, ${0.045 + rng() * 0.065})`
        : `rgba(255, 224, 198, ${0.035 + rng() * 0.055})`;
      const r = 0.8 + rng() * 1.4;
      ctx.fillRect(px, py, r, r);
    }

    // Subtle natural T-zone forehead & nose-bridge specular highlight
    const bridgeGlow = ctx.createRadialGradient(268, FCY, 3, 268, FCY, 44);
    bridgeGlow.addColorStop(0, isRonaldo ? 'rgba(255, 226, 196, 0.28)' : 'rgba(255, 232, 214, 0.22)');
    bridgeGlow.addColorStop(1, 'rgba(255, 226, 196, 0)');
    ctx.fillStyle = bridgeGlow;
    ctx.fillRect(220, FCY - 46, 98, 92);

    // Subtle forehead athletic tension / expression lines
    ctx.strokeStyle = isRonaldo ? 'rgba(110, 56, 30, 0.14)' : 'rgba(135, 76, 52, 0.11)';
    ctx.lineWidth = 1.6;
    [142, 160].forEach((lx) => {
      ctx.beginPath();
      ctx.moveTo(lx, FCY - 82);
      ctx.quadraticCurveTo(lx - 4, FCY, lx, FCY + 82);
      ctx.stroke();
    });

    // Subtle nasolabial folds flanking nose & mouth corners
    ctx.strokeStyle = isRonaldo ? 'rgba(102, 50, 26, 0.2)' : 'rgba(128, 70, 48, 0.14)';
    ctx.lineWidth = isRonaldo ? 2.4 : 1.8;
    ctx.beginPath();
    ctx.moveTo(298, 548);
    ctx.quadraticCurveTo(332, 522, 362, 526);
    ctx.moveTo(298, 610);
    ctx.quadraticCurveTo(332, 636, 362, 632);
    ctx.stroke();

    // Crisp subtle upper & lower eyelid depth + lash line
    [
      [235, 511],
      [235, 648],
    ].forEach(([ex, ey]) => {
      ctx.strokeStyle = 'rgba(42, 22, 14, 0.58)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ex - 11, ey - 18);
      ctx.quadraticCurveTo(ex - 15, ey, ex - 11, ey + 18);
      ctx.stroke();
      // Subtle under-eye natural contour
      ctx.strokeStyle = isRonaldo ? 'rgba(102, 52, 28, 0.24)' : 'rgba(132, 74, 54, 0.18)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(ex + 13, ey - 16);
      ctx.quadraticCurveTo(ex + 18, ey, ex + 13, ey + 16);
      ctx.stroke();
    });
  }

  // Natural anatomical vermilion lips at exact mouth pixels (x ~ 336..360, y ~ 536..620)
  const lipGrad = ctx.createRadialGradient(347, FCY, 3, 347, FCY, 44);
  if (isRonaldo) {
    lipGrad.addColorStop(0, 'rgba(164, 86, 74, 0.52)');
    lipGrad.addColorStop(0.65, 'rgba(148, 76, 66, 0.34)');
    lipGrad.addColorStop(1, 'rgba(148, 76, 66, 0)');
  } else {
    lipGrad.addColorStop(0, 'rgba(182, 92, 84, 0.48)');
    lipGrad.addColorStop(0.65, 'rgba(164, 82, 76, 0.28)');
    lipGrad.addColorStop(1, 'rgba(164, 82, 76, 0)');
  }
  ctx.fillStyle = lipGrad;
  ctx.beginPath();
  ctx.ellipse(347, FCY, 13, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  // Crisp mouth parting line
  ctx.strokeStyle = 'rgba(72, 28, 22, 0.62)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(346, 538);
  ctx.quadraticCurveTo(344, FCY, 346, 618);
  ctx.stroke();
  // Subtle lower-lip floodlight specular
  ctx.fillStyle = 'rgba(255, 224, 214, 0.22)';
  ctx.beginPath();
  ctx.ellipse(353, FCY, 3.6, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Photorealistic eyeballs painted onto EXACT pixel-verified eyeball islands!
  const eyeballs: [number, number, number][] = [
    [579, 191, 70],
    [819, 427, 68],
  ];
  eyeballs.forEach(([ex, ey, er]) => {
    if (isStar) {
      // Natural warm-ivory sclera with faint outer lid-shadow gradient (removes muddy red tint!)
      const scGrad = ctx.createRadialGradient(ex, ey, er * 0.25, ex, ey, er);
      scGrad.addColorStop(0, '#f7f4f0');
      scGrad.addColorStop(0.62, '#ebe4de');
      scGrad.addColorStop(0.86, '#cdb5b0');
      scGrad.addColorStop(1, '#7a3f3a');
      ctx.fillStyle = scGrad;
      ctx.beginPath();
      ctx.arc(ex, ey, er, 0, Math.PI * 2);
      ctx.fill();

      // Delicate capillary hint at corners
      ctx.strokeStyle = 'rgba(176, 64, 58, 0.2)';
      ctx.lineWidth = 1.1;
      for (let v = 0; v < 6; v++) {
        const a = v * 1.05 + 0.3;
        ctx.beginPath();
        ctx.moveTo(ex + Math.cos(a) * er * 0.88, ey + Math.sin(a) * er * 0.88);
        ctx.quadraticCurveTo(
          ex + Math.cos(a + 0.14) * er * 0.65,
          ey + Math.sin(a + 0.14) * er * 0.65,
          ex + Math.cos(a) * er * 0.44,
          ey + Math.sin(a) * er * 0.44
        );
        ctx.stroke();
      }

      // Rich radial fibrous iris (Ronaldo: deep dark espresso | Messi: warm chestnut-amber brown)
      const ir = er * 0.42;
      const irisGrad = ctx.createRadialGradient(ex, ey, ir * 0.25, ex, ey, ir);
      if (isRonaldo) {
        irisGrad.addColorStop(0, '#120b07');
        irisGrad.addColorStop(0.55, '#3b2416');
        irisGrad.addColorStop(0.84, '#24150c');
        irisGrad.addColorStop(1, '#0b0705');
      } else {
        irisGrad.addColorStop(0, '#1c110a');
        irisGrad.addColorStop(0.52, '#5e3c22');
        irisGrad.addColorStop(0.84, '#362112');
        irisGrad.addColorStop(1, '#120a05');
      }
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.arc(ex, ey, ir, 0, Math.PI * 2);
      ctx.fill();

      // Radial iris fibers
      ctx.strokeStyle = isRonaldo ? 'rgba(130, 84, 52, 0.26)' : 'rgba(196, 134, 78, 0.34)';
      ctx.lineWidth = 0.9;
      for (let k = 0; k < 44; k++) {
        const ang = (k / 44) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(ex + Math.cos(ang) * ir * 0.35, ey + Math.sin(ang) * ir * 0.35);
        ctx.lineTo(ex + Math.cos(ang) * ir * 0.9, ey + Math.sin(ang) * ir * 0.9);
        ctx.stroke();
      }

      // Deep sharp pupil
      ctx.fillStyle = '#050404';
      ctx.beginPath();
      ctx.arc(ex, ey, ir * 0.4, 0, Math.PI * 2);
      ctx.fill();

      // Dual floodlight specular catchlights (brings face to life in close-ups!)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.beginPath();
      ctx.arc(ex - ir * 0.32, ey - ir * 0.32, ir * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(220, 238, 255, 0.65)';
      ctx.beginPath();
      ctx.arc(ex + ir * 0.26, ey + ir * 0.24, ir * 0.08, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.arc(ex - 4, ey - 4, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Helper to paint realistic directional multi-hair eyebrows (zero cartoon strokes!)
  const paintEyebrow = (
    yStart: number,
    yEnd: number,
    archOffset: number,
    thickness: number,
    colorHex: string,
    highlightHex: string,
    strokeCount: number
  ) => {
    const dir = yEnd > yStart ? 1 : -1;
    const span = Math.abs(yEnd - yStart);
    for (let i = 0; i < strokeCount; i++) {
      const t = i / strokeCount;
      const baseY = yStart + dir * (t * span + (rng() - 0.5) * 3.5);
      // Taper brow thicker near inner head, crisp arched tail at outer edge
      const taper = Math.sin(Math.pow(t, 0.72) * Math.PI);
      const arch = -Math.sin(Math.pow(t, 0.85) * Math.PI) * archOffset;
      const baseX = 203 + arch + (rng() - 0.5) * thickness * (0.45 + 0.65 * taper);
      const len = 5 + taper * 5;
      const tilt = dir * (0.35 + t * 0.65);
      ctx.strokeStyle = rng() > 0.22 ? colorHex : highlightHex;
      ctx.globalAlpha = 0.28 + taper * 0.52;
      ctx.lineWidth = 1.0 + rng() * 0.8;
      ctx.beginPath();
      ctx.moveTo(baseX + 2.5, baseY);
      ctx.lineTo(baseX - len * 0.7, baseY + tilt * len * 0.85);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };

  if (isRonaldo) {
    // Sculpted chiseled cheekbone & jawline contour (aligned to true cy = 579!)
    ctx.fillStyle = 'rgba(98, 48, 24, 0.24)';
    ctx.beginPath();
    ctx.ellipse(326, 462, 42, 16, 0.24, 0, Math.PI * 2);
    ctx.ellipse(326, 696, 42, 16, -0.24, 0, Math.PI * 2);
    ctx.fill();

    // Subtle sculpted straight nose-bridge side planes
    ctx.fillStyle = 'rgba(104, 52, 28, 0.14)';
    ctx.fillRect(228, FCY - 22, 70, 9);
    ctx.fillRect(228, FCY + 13, 70, 9);

    // Subtle chin dimple / cleft shadow matching Image 1
    const cleft = ctx.createRadialGradient(398, FCY, 2, 398, FCY, 16);
    cleft.addColorStop(0, 'rgba(92, 44, 24, 0.22)');
    cleft.addColorStop(1, 'rgba(92, 44, 24, 0)');
    ctx.fillStyle = cleft;
    ctx.beginPath();
    ctx.arc(398, FCY, 16, 0, Math.PI * 2);
    ctx.fill();

    // Ronaldo thick crisp dark-espresso arched eyebrows (inner head low, sharp outer arch - Image 1)
    paintEyebrow(548, 476, 11, 11.5, '#140e0b', '#2f221b', 250);
    paintEyebrow(610, 682, 11, 11.5, '#140e0b', '#2f221b', 250);

    // Subtle natural athletic jaw stubble shadow (Image 1 has crisp faint razor stubble!)
    ctx.fillStyle = '#1d1511';
    for (let s = 0; s < 620; s++) {
      const bx = 368 + rng() * 98;
      const by = 415 + rng() * 328;
      if (Math.hypot(bx - 420, (by - FCY) * 0.72) < 118) {
        ctx.globalAlpha = 0.09 + rng() * 0.14;
        ctx.fillRect(bx, by, 1.6, 1.9);
      }
    }
    // Faint upper-lip shadow stubble above lips (x ~ 318..334)
    for (let s = 0; s < 130; s++) {
      const bx = 319 + rng() * 14;
      const by = FCY - 46 + rng() * 92;
      ctx.globalAlpha = 0.07 + rng() * 0.1;
      ctx.fillRect(bx, by, 1.4, 1.6);
    }
    ctx.globalAlpha = 1;

    // Clean razor-tapered high-fade temple hairline matching Image 1
    ctx.fillStyle = '#16110e';
    ctx.globalAlpha = 0.68;
    ctx.beginPath();
    ctx.moveTo(82, 370);
    ctx.lineTo(222, 360);
    ctx.lineTo(148, 424);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(82, 788);
    ctx.lineTo(222, 798);
    ctx.lineTo(148, 734);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (isMessi) {
    // Messi natural softer warm-brown straight-arched eyebrows (Image 2)
    paintEyebrow(548, 478, 7, 10.5, '#3b281c', '#6e4931', 210);
    paintEyebrow(610, 680, 7, 10.5, '#3b281c', '#6e4931', 210);

    // Subtle nose side shading matching Messi's refined straight bridge in Image 2
    ctx.fillStyle = 'rgba(130, 72, 52, 0.11)';
    ctx.fillRect(228, FCY - 20, 72, 8);
    ctx.fillRect(228, FCY + 12, 72, 8);

    // Authentic Messi closely-trimmed full beard & mustache (Image 2)
    // Multi-tone blend: dark brown (#2d1c12), chestnut (#53321e), warm auburn highlight (#7c4c2f)
    const beardBase = ctx.createRadialGradient(422, FCY, 26, 412, FCY, 152);
    beardBase.addColorStop(0, 'rgba(46, 28, 17, 0.68)');
    beardBase.addColorStop(0.68, 'rgba(66, 40, 24, 0.56)');
    beardBase.addColorStop(1, 'rgba(66, 40, 24, 0)');
    ctx.fillStyle = beardBase;
    ctx.beginPath();
    ctx.moveTo(318, 392);
    ctx.quadraticCurveTo(476, 416, 492, FCY);
    ctx.quadraticCurveTo(476, 742, 318, 766);
    ctx.quadraticCurveTo(372, 668, 372, FCY);
    ctx.quadraticCurveTo(372, 490, 318, 392);
    ctx.fill();

    const beardPalette = ['#26170f', '#3c2416', '#56341f', '#75472a', '#895838'];
    // 2,600+ fine tapered directional beard strokes across jaw, chin & clean curved cheek line
    ctx.lineCap = 'round';
    for (let s = 0; s < 2650; s++) {
      const sideBias = rng();
      let bx: number;
      let by: number;
      if (sideBias < 0.72) {
        // Dense chin & jawline beard body
        bx = 368 + rng() * 108;
        by = 398 + rng() * 362;
      } else {
        // Tapered cheek & sideburn rise toward ears (clean natural cheek line matching Image 2)
        const isLeft = rng() < 0.5;
        bx = 310 + rng() * 78;
        const cheekT = (bx - 310) / 78;
        by = isLeft
          ? 392 + rng() * (76 + cheekT * 36)
          : 766 - rng() * (76 + cheekT * 36);
      }

      // Fade naturally along jaw boundary and leave lips x ~ 336..362, y ~ 534..622 completely clean!
      const dy = by - FCY;
      if (Math.abs(bx - 349) < 16 && Math.abs(dy) < 46) continue;
      if (Math.hypot((bx - 420) * 0.92, dy * 0.62) > 122) continue;

      const isAuburnZone = Math.abs(dy) < 58 && bx > 372 && bx < 445;
      const colIdx = isAuburnZone && rng() > 0.35
        ? 2 + Math.floor(rng() * 3)
        : Math.floor(rng() * 4);
      ctx.strokeStyle = beardPalette[colIdx];
      ctx.globalAlpha = 0.24 + rng() * 0.42;
      ctx.lineWidth = 0.9 + rng() * 1.1;
      const len = 4.5 + rng() * 5.5;
      const flowY = dy * 0.012 + (rng() - 0.5) * 2.2;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + len, by + flowY);
      ctx.stroke();
    }

    // Soul patch cleanly beneath lower lip
    for (let s = 0; s < 110; s++) {
      const bx = 362 + rng() * 20;
      const by = FCY - 18 + rng() * 36;
      ctx.strokeStyle = beardPalette[Math.floor(rng() * 3)];
      ctx.globalAlpha = 0.35 + rng() * 0.35;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + 5, by + (rng() - 0.5) * 1.6);
      ctx.stroke();
    }

    // Authentic tapered Messi mustache arching neatly above upper lip (leaving lips clear!)
    ctx.fillStyle = 'rgba(54, 32, 19, 0.48)';
    ctx.beginPath();
    ctx.ellipse(326, FCY, 8.5, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let s = 0; s < 260; s++) {
      const t = rng() * 2 - 1;
      const by = FCY + t * 52;
      const bx = 319 + Math.abs(t) * 6 + rng() * 11;
      const col = rng() > 0.45 ? beardPalette[3] : beardPalette[1];
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.32 + rng() * 0.38;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(bx - 3, by - t * 2);
      ctx.lineTo(bx + 4.5, by + t * 3.5);
      ctx.stroke();
    }

    // Soft sideburn connection into swept chestnut hair (Image 2)
    ctx.fillStyle = '#312116';
    ctx.globalAlpha = 0.52;
    ctx.fillRect(148, 376, 168, 28);
    ctx.fillRect(148, 754, 168, 28);
    ctx.globalAlpha = 1;
  } else {
    // Crisp high-detail pores, eyelid depth, nose contour & eyebrows for ALL players and referee
    for (let i = 0; i < 650; i++) {
      const px = 120 + rng() * 340;
      const py = 380 + rng() * 400;
      if (Math.abs(px - 235) < 18 && (Math.abs(py - 511) < 22 || Math.abs(py - 648) < 22)) continue;
      if (Math.abs(px - 347) < 12 && Math.abs(py - FCY) < 42) continue;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(118, 58, 34, 0.055)' : 'rgba(255, 228, 204, 0.045)';
      ctx.fillRect(px, py, 1.3, 1.3);
    }
    // Crisp subtle upper eyelid lash line + nose bridge side shading
    [
      [235, 511],
      [235, 648],
    ].forEach(([ex, ey]) => {
      ctx.strokeStyle = 'rgba(38, 20, 14, 0.55)';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(ex - 11, ey - 17);
      ctx.quadraticCurveTo(ex - 14, ey, ex - 11, ey + 17);
      ctx.stroke();
    });
    ctx.fillStyle = 'rgba(104, 52, 28, 0.11)';
    ctx.fillRect(228, FCY - 21, 70, 8);
    ctx.fillRect(228, FCY + 13, 70, 8);

    // Clean natural directional eyebrows aligned accurately for all players & referee
    paintEyebrow(548, 478, 9, 10.5, trait.hairCardBase, trait.hairCardHighlight, 165);
    paintEyebrow(610, 680, 9, 10.5, trait.hairCardBase, trait.hairCardHighlight, 165);

    if (trait.facialHair === 'full_beard') {
      const grad = ctx.createRadialGradient(420, FCY, 24, 412, FCY, 140);
      grad.addColorStop(0, trait.hairCardBase);
      grad.addColorStop(0.76, trait.hairCardBase);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.globalAlpha = 0.58;
      ctx.beginPath();
      ctx.moveTo(324, 405);
      ctx.quadraticCurveTo(470, 425, 486, FCY);
      ctx.quadraticCurveTo(470, 733, 324, 753);
      ctx.quadraticCurveTo(378, 660, 378, FCY);
      ctx.quadraticCurveTo(378, 498, 324, 405);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (trait.facialHair === 'stubble') {
      ctx.fillStyle = trait.hairCardBase;
      for (let s = 0; s < 380; s++) {
        const bx = 368 + rng() * 94;
        const by = 428 + rng() * 302;
        ctx.globalAlpha = 0.11 + rng() * 0.14;
        ctx.fillRect(bx, by, 1.8, 2.0);
      }
      ctx.globalAlpha = 1;
    }
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an athletic muscular shirtless torso texture matching Ronaldo's
 * sun-tanned Iberian skin tone (#d59365) mapped onto the cloned Shirt_Material UV layout.
 */
function createBareTorsoTexture(skinHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle sweat & warm muscular sheen gradients across chest, abs & upper back
  const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
  baseGrad.addColorStop(0, 'rgba(255, 224, 198, 0.22)');
  baseGrad.addColorStop(0.32, 'rgba(213, 147, 101, 0.0)');
  baseGrad.addColorStop(0.68, 'rgba(130, 74, 42, 0.22)');
  baseGrad.addColorStop(1, 'rgba(92, 48, 26, 0.34)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  const drawTorsoFront = (cx: number) => {
    // Collarbones
    ctx.strokeStyle = 'rgba(110, 62, 34, 0.42)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 58, 128);
    ctx.quadraticCurveTo(cx - 24, 142, cx - 6, 136);
    ctx.moveTo(cx + 58, 128);
    ctx.quadraticCurveTo(cx + 24, 142, cx + 6, 136);
    ctx.stroke();

    // Sculpted pectorals
    [-1, 1].forEach((s) => {
      const pg = ctx.createRadialGradient(cx + s * 36, 178, 8, cx + s * 36, 184, 48);
      pg.addColorStop(0, 'rgba(255, 222, 194, 0.32)');
      pg.addColorStop(0.72, 'rgba(213, 147, 101, 0.0)');
      pg.addColorStop(1, 'rgba(98, 52, 28, 0.42)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(cx + s * 34, 186, 38, 28, s * 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Lower pec crease shadow
      ctx.strokeStyle = 'rgba(84, 42, 20, 0.48)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(cx + s * 6, 204);
      ctx.quadraticCurveTo(cx + s * 34, 218, cx + s * 68, 198);
      ctx.stroke();
    });

    // Sternum groove & linea alba
    ctx.strokeStyle = 'rgba(88, 46, 24, 0.36)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, 152);
    ctx.lineTo(cx, 355);
    ctx.stroke();

    // 6-pack abs & obliques
    for (let row = 0; row < 3; row++) {
      const ay = 236 + row * 36;
      [-1, 1].forEach((s) => {
        const ag = ctx.createRadialGradient(cx + s * 17, ay, 2, cx + s * 17, ay + 4, 20);
        ag.addColorStop(0, 'rgba(255, 222, 196, 0.25)');
        ag.addColorStop(1, 'rgba(86, 44, 22, 0.38)');
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.roundRect(cx + (s < 0 ? -34 : 3), ay - 12, 31, 26, 9);
        ctx.fill();
      });
    }
    [-1, 1].forEach((s) => {
      ctx.strokeStyle = 'rgba(86, 44, 22, 0.34)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + s * 42, 222);
      ctx.quadraticCurveTo(cx + s * 58, 286, cx + s * 40, 352);
      ctx.stroke();
    });
  };

  // Paint chest anatomy across both UV shirt panels (front & back mirror)
  drawTorsoFront(132);
  // Subtle athletic back traps/lats/spine groove on back panel
  const backCx = 382;
  ctx.strokeStyle = 'rgba(88, 46, 24, 0.38)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(backCx, 130);
  ctx.lineTo(backCx, 355);
  ctx.stroke();
  [-1, 1].forEach((s) => {
    const lg = ctx.createRadialGradient(backCx + s * 36, 210, 6, backCx + s * 36, 210, 48);
    lg.addColorStop(0, 'rgba(255, 222, 196, 0.22)');
    lg.addColorStop(1, 'rgba(86, 44, 22, 0.38)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(backCx + s * 34, 206, 36, 56, s * -0.18, 0, Math.PI * 2);
    ctx.fill();
  });

  // Subtle pore grain for close-up realism
  const rng = createSeededRng(7007);
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,226,204,0.08)' : 'rgba(80,40,18,0.1)';
    ctx.fillRect(rng() * size, rng() * size, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Paints photorealistic UV-verified facial expressions directly onto the star
 * character's 1024x1024 face canvas (called ONLY on expression change — zero per-frame cost).
 */
function paintStarFacialExpression(
  canvas: HTMLCanvasElement,
  baseSnapshot: ImageData,
  expr: FacialExpression,
  isRonaldo: boolean
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.putImageData(baseSnapshot, 0, 0);
  if (expr === 'neutral') return;

  // Logical 1024x1024 face frame rotated 90° CCW (forehead left, chin right, centerline y=579)
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.translate(-512, -512);

  if (expr === 'roar') {
    // Passionate open-mouth SIUUU roar / celebration scream
    ctx.fillStyle = '#310d0f';
    ctx.beginPath();
    ctx.ellipse(349, 579, 17, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    // Upper teeth highlight
    ctx.fillStyle = 'rgba(248, 245, 238, 0.92)';
    ctx.beginPath();
    ctx.roundRect(334, 553, 8, 52, 3);
    ctx.fill();
    // Lower teeth rim
    ctx.fillStyle = 'rgba(232, 224, 214, 0.65)';
    ctx.beginPath();
    ctx.roundRect(357, 560, 5, 38, 2);
    ctx.fill();
    // Tense stretched lips border
    ctx.strokeStyle = isRonaldo ? '#9d5d4e' : '#a86757';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(349, 579, 18.5, 37.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Furrowed intense brow shadow & forehead lines
    ctx.strokeStyle = 'rgba(68, 34, 18, 0.42)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(192, 542);
    ctx.quadraticCurveTo(205, 579, 192, 616);
    ctx.stroke();
    // Flushed adrenaline cheeks
    [514, 646].forEach((cy) => {
      const cg = ctx.createRadialGradient(288, cy, 4, 288, cy, 42);
      cg.addColorStop(0, 'rgba(218, 86, 68, 0.24)');
      cg.addColorStop(1, 'rgba(218, 86, 68, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(288, cy, 42, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (expr === 'smile') {
    // Warm beaming joyful smile (authentic Messi skyward / teammate celebration)
    ctx.fillStyle = '#3b1516';
    ctx.beginPath();
    ctx.moveTo(340, 536);
    ctx.quadraticCurveTo(366, 579, 340, 622);
    ctx.quadraticCurveTo(348, 579, 340, 536);
    ctx.fill();
    ctx.fillStyle = 'rgba(250, 246, 240, 0.9)';
    ctx.beginPath();
    ctx.moveTo(342, 545);
    ctx.quadraticCurveTo(352, 579, 342, 613);
    ctx.lineTo(347, 610);
    ctx.quadraticCurveTo(356, 579, 347, 548);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#9e5d4d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(337, 532);
    ctx.quadraticCurveTo(368, 579, 337, 626);
    ctx.stroke();
  } else if (expr === 'intense') {
    // Determined furrowed brow & set jaw
    ctx.strokeStyle = 'rgba(64, 34, 18, 0.36)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(190, 534);
    ctx.lineTo(208, 566);
    ctx.moveTo(190, 624);
    ctx.lineTo(208, 592);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(92, 46, 36, 0.48)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(346, 542);
    ctx.lineTo(346, 616);
    ctx.stroke();
  } else if (expr === 'disappointed') {
    // Downturned mouth corners
    ctx.strokeStyle = 'rgba(92, 46, 38, 0.52)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(355, 538);
    ctx.quadraticCurveTo(338, 579, 355, 620);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Generates an ultra-crisp 2048x2048 kit jersey texture aligned to Ch38_Shirt UV atlas.
 */
function createKitShirtTexture(
  assets: LoadedPlayerAssets,
  app: PlayerAppearance,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const isStar = app.playerId === 'ronaldo' || app.playerId === 'messi';
  const texSize = isStar ? 2048 : 512;
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = texSize;
  canvas.height = texSize;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(texSize / size, texSize / size);

  const club = CLUBS[app.clubId] ?? CLUBS.real_madrid;
  const cc = club.colors;

  let base = cc.homePrimary;
  let stripe = cc.homeSecondary;
  let accent = cc.homeAccent;
  let numColor = cc.homeText;
  let numOutline = cc.homeAccent;
  let sponsorColor = cc.homeText;

  if (app.playerId === 'referee') {
    base = '#1E293B';
    stripe = '#0F172A';
    accent = '#FACC15';
    numColor = '#FACC15';
    numOutline = '#000000';
    sponsorColor = '#FACC15';
  } else if (app.isGk) {
    base = cc.gkPrimary;
    stripe = cc.gkAccent;
    accent = '#080E1D';
    numColor = '#FFFFFF';
    numOutline = '#080E1D';
    sponsorColor = '#FFFFFF';
  } else if (app.kitVariant === 'away') {
    base = cc.awayPrimary;
    stripe = cc.awaySecondary;
    accent = cc.awayAccent;
    numColor = cc.awayText;
    numOutline = cc.awayAccent;
    sponsorColor = cc.awayText;
  }

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  if (!app.isGk && app.playerId !== 'referee' && app.kitVariant === 'home') {
    if (club.kitPattern === 'vertical_stripes') {
      // Authentic vertical stripes (Barcelona Blaugrana, Inter Nerazzurri)
      for (let x = 0; x < size; x += 192) {
        ctx.fillStyle = stripe;
        ctx.fillRect(x, 0, 96, size);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
        ctx.fillRect(x, 0, 4, size);
        ctx.fillRect(x + 92, 0, 4, size);
      }
    } else if (club.kitPattern === 'center_stripe') {
      // Classic PSG Hechter central vertical stripe with crisp white borders
      ctx.fillStyle = accent;
      ctx.fillRect(1088, 0, 344, size);
      ctx.fillStyle = stripe;
      ctx.fillRect(1136, 0, 248, size);
      // Mirror on back panel
      ctx.fillStyle = accent;
      ctx.fillRect(308, 0, 344, size);
      ctx.fillStyle = stripe;
      ctx.fillRect(356, 0, 248, size);
    } else if (club.kitPattern === 'contrast_sleeves') {
      // Classic Arsenal white contrast sleeves
      ctx.fillStyle = stripe;
      ctx.fillRect(0, 0, 740, 860);
      ctx.fillRect(1420, 1260, 628, 788);
      ctx.fillStyle = accent;
      ctx.fillRect(284, 810, 390, 34);
    } else if (club.kitPattern === 'diagonal_band') {
      ctx.save();
      ctx.fillStyle = stripe;
      ctx.beginPath();
      ctx.moveTo(860, 180);
      ctx.lineTo(1060, 180);
      ctx.lineTo(1760, 1680);
      ctx.lineTo(1560, 1680);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      // Subtle tonal athletic jacquard micro-stripes
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      for (let x = 0; x < size; x += 64) {
        ctx.fillRect(x, 0, 12, size);
      }
      ctx.fillStyle = 'rgba(0, 0, 0, 0.04)';
      for (let x = 32; x < size; x += 64) {
        ctx.fillRect(x, 0, 10, size);
      }
    }
  } else {
    // Breathable athletic jacquard micro-stripes for away/GK/ref
    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
    for (let x = 0; x < size; x += 64) {
      ctx.fillRect(x, 0, 12, size);
    }
  }

  // Fine breathable ClimaCool knit perforation grid
  ctx.fillStyle = 'rgba(0, 0, 0, 0.032)';
  for (let y = 0; y < size; y += 8) {
    ctx.fillRect(0, y, size, 3);
  }

  // Realistic double-stitched jersey hem & raglan shoulder seam accents
  ctx.strokeStyle = app.playerId === 'referee' ? 'rgba(250, 204, 21, 0.25)' : 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(0, size - 26);
  ctx.lineTo(size, size - 26);
  ctx.moveTo(0, size - 42);
  ctx.lineTo(size, size - 42);
  ctx.stroke();
  ctx.setLineDash([]);

  // Authentic Referee shirt detailing: twin stitched chest pockets, flap seams, button placket & official badge
  if (app.playerId === 'referee') {
    const fCx = 1260;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 6;
    // Left & right breast pocket outlines + button flaps
    [fCx - 165, fCx + 55].forEach((px) => {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.fillRect(px, 600, 110, 130);
      ctx.strokeRect(px, 600, 110, 130);
      ctx.beginPath();
      ctx.moveTo(px, 636);
      ctx.lineTo(px + 110, 636);
      ctx.stroke();
    });
    // Button placket down center front
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(fCx, 430);
    ctx.lineTo(fCx, 590);
    ctx.stroke();
    // Official circular gold referee crest
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(fCx + 110, 675, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('REF', fCx + 110, 675);
  }

  // Blend authentic GLB fabric folds, collar creases & ambient occlusion
  if (assets.shirtOverlayImg) {
    ctx.save();
    ctx.globalAlpha = 0.68;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(assets.shirtOverlayImg, 0, 0, size, size);
    ctx.restore();
  }

  // Collar, Cuff & Signature Shoulder Trim
  if (!app.isGk && app.playerId !== 'referee') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = app.clubId === 'real_madrid' && app.kitVariant === 'home' ? 28 : 24;
    ctx.beginPath();
    ctx.arc(1264, 164, 236, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(284, 810, 390, 34);

    if (
      (app.clubId === 'real_madrid' || app.clubId === 'bayern_munich' || app.clubId === 'man_city') &&
      app.kitVariant === 'home'
    ) {
      const shoulderStripeColor = app.clubId === 'real_madrid' ? accent : '#FFFFFF';
      ctx.save();
      ctx.translate(420, 280);
      ctx.rotate(-0.42);
      [-32, 0, 32].forEach((off) => {
        ctx.fillStyle = shoulderStripeColor;
        ctx.fillRect(-380, off - 8, 680, 16);
      });
      ctx.restore();

      ctx.save();
      ctx.translate(1280, 1730);
      ctx.rotate(0.42);
      [-32, 0, 32].forEach((off) => {
        ctx.fillStyle = shoulderStripeColor;
        ctx.fillRect(-380, off - 8, 680, 16);
      });
      ctx.restore();
    }
  }

  // Double-needle stitch seam lines across collar, raglan shoulders, cuffs & hem for sharp AAA close-up detail
  if (isStar) {
    ctx.save();
    ctx.strokeStyle =
      app.clubId === 'real_madrid' && app.kitVariant === 'home'
        ? 'rgba(15, 23, 42, 0.14)'
        : 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(1264, 164, 254, 0.12, Math.PI - 0.12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(284, 796);
    ctx.lineTo(674, 796);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(100, 1790);
    ctx.lineTo(1948, 1790);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  if (app.playerId !== 'referee') {
    // Embroidered Woven Club Crest on Left Chest (UV: x=1448, y=560 in 2048px)
    const cx = 1448;
    const cy = 560;
    ctx.fillStyle =
      app.clubId === 'real_madrid'
        ? '#FFFFFF'
        : app.clubId === 'fc_barcelona'
        ? '#004B96'
        : cc.homePrimary;
    ctx.beginPath();
    ctx.arc(cx, cy, 72, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 11;
    ctx.stroke();
    if (isStar) {
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 78, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (app.clubId === 'real_madrid') {
      // Gold embroidered crown + jewels + diagonal royal sash
      ctx.fillStyle = '#CFA63A';
      ctx.beginPath();
      ctx.moveTo(cx - 38, cy - 68);
      ctx.lineTo(cx - 30, cy - 96);
      ctx.lineTo(cx - 12, cy - 82);
      ctx.lineTo(cx, cy - 102);
      ctx.lineTo(cx + 12, cy - 82);
      ctx.lineTo(cx + 30, cy - 96);
      ctx.lineTo(cx + 38, cy - 68);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(cx - 22, cy - 78, 44, 7);
      ctx.strokeStyle = '#1D4ED8';
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(cx - 46, cy - 46);
      ctx.lineTo(cx + 46, cy + 46);
      ctx.stroke();
      ctx.strokeStyle = '#CFA63A';
      ctx.lineWidth = 5;
      ctx.strokeRect(cx - 22, cy - 22, 44, 44);
      ctx.fillStyle = '#0F172A';
      ctx.font = '900 26px Archivo, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('RMA', cx, cy + 2);
    } else if (app.clubId === 'fc_barcelona') {
      // FC Barcelona shield quadrants: St. George Cross, Senyera stripes, Blaugrana + golden ball
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx - 48, cy - 48, 48, 44);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(cx - 30, cy - 48, 12, 44);
      ctx.fillRect(cx - 48, cy - 32, 48, 12);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(cx, cy - 48, 48, 44);
      ctx.fillStyle = '#9E003F';
      ctx.fillRect(cx + 6, cy - 48, 8, 44);
      ctx.fillRect(cx + 22, cy - 48, 8, 44);
      ctx.fillRect(cx + 38, cy - 48, 6, 44);
      ctx.fillStyle = '#004B96';
      ctx.fillRect(cx - 48, cy + 4, 96, 40);
      ctx.fillStyle = '#9E003F';
      ctx.fillRect(cx - 28, cy + 4, 16, 40);
      ctx.fillRect(cx + 12, cy + 4, 16, 40);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(cx - 48, cy - 6, 96, 12);
      ctx.fillStyle = '#0F172A';
      ctx.font = '900 18px Archivo, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('FCB', cx, cy + 1);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(cx, cy + 26, 12, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Bespoke club shield crest for Manchester City, Bayern, Liverpool, PSG, Arsenal, Inter Milan
      ctx.fillStyle = cc.homeSecondary;
      ctx.beginPath();
      ctx.arc(cx, cy, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = cc.homePrimary;
      ctx.beginPath();
      ctx.arc(cx, cy, 38, 0, Math.PI * 2);
      ctx.fill();
      // Gold top stars
      ctx.fillStyle = cc.homeAccent;
      ctx.beginPath();
      ctx.arc(cx, cy - 58, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = cc.homeText;
      ctx.font = '900 24px Archivo, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(club.shortCode, cx, cy + 2);
    }

    // Crisp Front Chest Sponsor with sharp tracking
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = sponsorColor;
    ctx.font = '900 84px Archivo, sans-serif';
    ctx.fillText('IKFC 2027', 1260, 824);
    ctx.fillStyle = accent;
    ctx.font = '800 42px Archivo, sans-serif';
    ctx.fillText(`${club.shortCode} • ${club.name.toUpperCase().slice(0, 14)}`, 1260, 914);

    // Authentic lower-hem jock-tag patch for stars
    if (isStar) {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(1560, 1650, 148, 56);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.strokeRect(1560, 1650, 148, 56);
      ctx.fillStyle = accent;
      ctx.font = '800 22px "Spline Sans Mono", monospace';
      ctx.fillText(app.playerId === 'ronaldo' ? 'AUTH #07' : 'AUTH #10', 1634, 1679);
    }

    // Razor-sharp Back Surname (UV: x=480, y=1120 in 2048px)
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.font = '900 96px Archivo, sans-serif';
    ctx.fillStyle = numColor;
    ctx.strokeStyle = numOutline;
    ctx.lineWidth = 12;
    const surname = app.shortName.toUpperCase().slice(0, 11);
    ctx.strokeText(surname, 480, 1120);
    ctx.fillText(surname, 480, 1120);

    // Ultra-sharp Back Jersey Number with double keyline border (UV: x=480, y=1448 in 2048px)
    ctx.font = '900 426px "Spline Sans Mono", monospace';
    ctx.lineWidth = 26;
    ctx.strokeStyle = numOutline;
    ctx.strokeText(String(app.number), 480, 1448);
    ctx.fillStyle = numColor;
    ctx.fillText(String(app.number), 480, 1448);
    if (isStar) {
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.strokeText(String(app.number), 480, 1448);
    }
  } else {
    ctx.fillStyle = accent;
    ctx.fillRect(1400, 500, 100, 124);
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 36px Archivo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('REF', 1450, 562);
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createTintedFabricTexture(
  baseImg: HTMLImageElement | null,
  tintHex: string,
  accentHex: string | null,
  kind: 'shorts' | 'socks' | 'shoes',
  maxAnisotropy: number,
  isStar = false
): THREE.CanvasTexture {
  const texSize = isStar ? 1024 : 512;
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = texSize;
  canvas.height = texSize;
  const ctx = canvas.getContext('2d')!;

  if (baseImg) {
    // Hardware-accelerated tinting (avoids blocking the main thread with getImageData pixel loops)
    const c = new THREE.Color(tintHex);
    const boost = kind === 'shoes' ? 1.32 : 1.16;
    const r = Math.min(255, Math.round(c.r * 255 * boost));
    const g = Math.min(255, Math.round(c.g * 255 * boost));
    const b = Math.min(255, Math.round(c.b * 255 * boost));
    ctx.drawImage(baseImg, 0, 0, texSize, texSize);
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, 0, texSize, texSize);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(baseImg, 0, 0, texSize, texSize);
    ctx.restore();
  } else {
    ctx.fillStyle = tintHex;
    ctx.fillRect(0, 0, texSize, texSize);
  }

  ctx.save();
  ctx.scale(texSize / size, texSize / size);

  if (kind === 'socks') {
    // Ribbed knit sock texture
    ctx.fillStyle = 'rgba(0, 0, 0, 0.06)';
    for (let y = 0; y < size; y += 10) {
      ctx.fillRect(0, y, size, 4);
    }
  }

  if (accentHex) {
    if (kind === 'shorts') {
      ctx.save();
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.92;
      ctx.translate(130, 260);
      ctx.rotate(0.62);
      ctx.fillRect(-20, -180, 40, 360);
      ctx.restore();

      ctx.save();
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.92;
      ctx.translate(910, 580);
      ctx.rotate(-0.34);
      ctx.fillRect(-20, -280, 40, 560);
      ctx.restore();
    } else if (kind === 'socks') {
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.94;
      ctx.fillRect(356, 444, 32, 576);
      ctx.fillRect(736, 444, 32, 576);
      ctx.globalAlpha = 1;
    } else if (kind === 'shoes') {
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(56, 60, 460, 260);
      ctx.fillRect(460, 620, 480, 330);
      // Contrast cleat lace stripes
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.6;
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(220, 120 + i * 32, 95, 10);
      }
      ctx.globalAlpha = 1;
    }
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates curved hair-card planes (feathered hair strand alpha + normal) instead of clay spheres.
 */
function buildHairCardLayer(
  parentBone: THREE.Bone,
  style: AppearanceTrait['hairStyle'],
  baseHex: string,
  highlightHex: string,
  disposables: { dispose: () => void }[]
) {
  const cardTex = getSharedHairCardTexture();
  const cardNorm = getSharedHairCardNormalTexture();

  const cardMat = new THREE.MeshStandardMaterial({
    color: baseHex,
    map: cardTex,
    normalMap: cardNorm,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: style === 'ronaldo_fade' ? 0.38 : 0.6,
    metalness: 0.06,
    alphaTest: 0.16,
    side: THREE.DoubleSide,
  });
  disposables.push(cardMat);

  const makeCurvedCard = (w: number, h: number, bend: number) => {
    const geo = new THREE.PlaneGeometry(w, h, 3, 3);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const nx = x / (w * 0.5);
      const ny = y / (h * 0.5);
      pos.setZ(i, -(nx * nx * bend + ny * ny * bend * 0.4));
    }
    geo.computeVertexNormals();
    disposables.push(geo);
    return geo;
  };

  if (style === 'ronaldo_fade') {
    // Sculpted Ronaldo razor-fade undercut + swept dark crest matched closely to Image 1
    const topGeo = makeCurvedCard(11.0, 15.8, 3.0);
    const sideGeo = makeCurvedCard(7.8, 12.2, 2.0);
    const frontGeo = makeCurvedCard(10.2, 10.6, 2.6);

    [
      { g: topGeo, p: [0.35, 22.9, 1.8], r: [-Math.PI / 2 + 0.16, 0.06, -0.16] },
      { g: topGeo, p: [0.95, 23.75, 2.9], r: [-Math.PI / 2 + 0.24, 0.14, -0.22] },
      { g: frontGeo, p: [0.75, 22.3, 8.0], r: [-0.98, 0.18, -0.2] },
      { g: sideGeo, p: [-2.8, 21.8, 2.5], r: [-Math.PI / 2 + 0.34, -0.32, -0.1] },
      { g: sideGeo, p: [3.3, 21.5, 2.5], r: [-Math.PI / 2 + 0.34, 0.32, -0.24] },
    ].forEach((c) => {
      const m = new THREE.Mesh(c.g, cardMat);
      m.position.set(c.p[0], c.p[1], c.p[2]);
      m.rotation.set(c.r[0], c.r[1], c.r[2]);
      m.castShadow = false;
      m.frustumCulled = false;
      parentBone.add(m);
    });
  } else if (style === 'messi_swept') {
    // Authentic Messi neatly combed-back dark chestnut crown exposing forehead (matched to Image 2)
    const crownGeo = makeCurvedCard(13.8, 15.2, 3.4);
    const backGeo = makeCurvedCard(12.2, 10.5, 2.6);
    const templeGeo = makeCurvedCard(7.8, 10.6, 1.7);

    [
      { g: crownGeo, p: [-0.3, 22.4, 0.4], r: [-Math.PI / 2 + 0.08, -0.05, 0.12] },
      { g: crownGeo, p: [0.4, 22.9, -0.8], r: [-Math.PI / 2 - 0.04, 0.06, 0.08] },
      { g: backGeo, p: [0, 21.0, 6.2], r: [-1.18, 0.04, 0.14] },
      { g: templeGeo, p: [-7.8, 17.6, 0.8], r: [0.06, -Math.PI / 2 + 0.18, 0.12] },
      { g: templeGeo, p: [7.8, 17.6, 0.8], r: [0.06, Math.PI / 2 - 0.18, -0.12] },
    ].forEach((c) => {
      const m = new THREE.Mesh(c.g, cardMat);
      m.position.set(c.p[0], c.p[1], c.p[2]);
      m.rotation.set(c.r[0], c.r[1], c.r[2]);
      m.castShadow = false;
      m.frustumCulled = false;
      parentBone.add(m);
    });
  } else if (style === 'curly_mane' || style === 'headband_long') {
    // Cascading layered wavy locks down the back & sides
    const lockGeo = makeCurvedCard(11.0, 15.0, 2.5);
    [
      { p: [0, 13.5, -9.2], r: [0.22, Math.PI, 0] },
      { p: [-5.8, 12.2, -7.2], r: [0.18, Math.PI - 0.45, 0.12] },
      { p: [5.8, 12.2, -7.2], r: [0.18, Math.PI + 0.45, -0.12] },
      { p: [0, 7.2, -10.0], r: [0.3, Math.PI, 0] },
    ].forEach((c) => {
      const m = new THREE.Mesh(lockGeo, cardMat);
      m.position.set(c.p[0], c.p[1], c.p[2]);
      m.rotation.set(c.r[0], c.r[1], c.r[2]);
      m.castShadow = false;
      m.frustumCulled = false;
      parentBone.add(m);
    });

    if (style === 'headband_long') {
      const bandGeo = new THREE.TorusGeometry(10.4, 0.72, 10, 28);
      const bandMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
      disposables.push(bandGeo, bandMat);
      const headband = new THREE.Mesh(bandGeo, bandMat);
      headband.rotation.x = Math.PI / 2 - 0.18;
      headband.position.set(0, 16.5, 0.8);
      headband.frustumCulled = false;
      parentBone.add(headband);
    }
  }
}

const sharedKitMatCache = new Map<string, THREE.MeshStandardMaterial>();

export function createFootballerRig(
  app: PlayerAppearance,
  assets: LoadedPlayerAssets,
  maxAnisotropy: number
): PlayerRig {
  const disposables: { dispose: () => void }[] = [];
  const trait = getAppearanceTrait(app.playerId);

  const root = new THREE.Group();
  const modelGroup = new THREE.Group();
  modelGroup.scale.set(trait.buildScale, trait.heightScale, trait.buildScale);
  root.add(modelGroup);

  const clonedModel = cloneSkeleton(assets.scene) as THREE.Group;
  modelGroup.add(clonedModel);

  const clubCfg = CLUBS[app.clubId] ?? CLUBS.real_madrid;
  const shortsHex =
    app.playerId === 'referee' || app.isGk
      ? '#111827'
      : app.kitVariant === 'home'
      ? clubCfg.colors.homeShorts
      : clubCfg.colors.awayShorts;

  const socksHex =
    app.playerId === 'referee' || app.isGk
      ? '#111827'
      : app.kitVariant === 'home'
      ? clubCfg.colors.homeSocks
      : clubCfg.colors.awaySocks;
  const accentHex =
    app.playerId === 'referee'
      ? '#FACC15'
      : app.isGk
      ? clubCfg.colors.gkAccent
      : app.kitVariant === 'home'
      ? clubCfg.colors.homeAccent
      : clubCfg.colors.awayAccent;

  const bootHex =
    app.playerId === 'ronaldo'
      ? '#00A3FF'
      : app.playerId === 'messi'
      ? '#F59E0B'
      : app.playerId === 'referee'
      ? '#111827'
      : '#1E293B';
  const bootAccent =
    app.playerId === 'ronaldo'
      ? '#CFA63A'
      : app.playerId === 'messi'
      ? '#FEF08A'
      : null;

  const isStar = app.playerId === 'ronaldo' || app.playerId === 'messi';
  const skinNormalTex = isStar
    ? getStarSkinNormalTexture(app.playerId as 'ronaldo' | 'messi')
    : getSharedSkinNormalTexture();
  const fabricNormalTex = getSharedFabricNormalTexture();

  const bodyTex = createBodySkinTexture(assets, trait, app.playerId, maxAnisotropy);
  const shirtTex = createKitShirtTexture(assets, app, maxAnisotropy);

  // Cache identical shorts/socks/shoes textures & materials across non-star teammates
  // to cut match-start freeze & mobile VRAM usage dramatically without sacrificing quality.
  const getSharedKitMat = (
    part: 'shorts' | 'socks' | 'shoes',
    baseImg: HTMLImageElement | null,
    baseHex: string,
    trimHex: string | null,
    roughness: number,
    metalness: number,
    normScale: number
  ): THREE.MeshStandardMaterial => {
    const key = `${part}|${baseHex}|${trimHex ?? 'none'}`;
    let cached = sharedKitMatCache.get(key);
    if (!cached) {
      const tex = createTintedFabricTexture(baseImg, baseHex, trimHex, part, maxAnisotropy, false);
      cached = new THREE.MeshStandardMaterial({
        map: tex,
        normalMap: part === 'shoes' ? undefined : fabricNormalTex,
        normalScale: part === 'shoes' ? undefined : new THREE.Vector2(normScale, normScale),
        roughness,
        metalness,
      });
      sharedKitMatCache.set(key, cached);
    }
    return cached;
  };

  // Keep full MeshPhysicalMaterial sheen & clearcoat on hero superstars (Ronaldo & Messi),
  // and crisp PBR MeshStandardMaterial on teammates/referee to cut fragment shader cost in half.
  const bodyMat = isStar
    ? new THREE.MeshPhysicalMaterial({
        map: bodyTex,
        normalMap: skinNormalTex,
        normalScale: new THREE.Vector2(app.playerId === 'messi' ? 0.52 : 0.42, app.playerId === 'messi' ? 0.52 : 0.42),
        roughness: app.playerId === 'ronaldo' ? 0.42 : 0.48,
        metalness: 0.02,
        sheen: 0.36,
        sheenRoughness: 0.58,
        sheenColor: new THREE.Color(app.playerId === 'messi' ? '#ffcdb8' : '#f5c09e'),
        clearcoat: 0.14,
        clearcoatRoughness: 0.34,
        envMapIntensity: 0.9,
      })
    : new THREE.MeshStandardMaterial({
        map: bodyTex,
        normalMap: skinNormalTex,
        normalScale: new THREE.Vector2(0.30, 0.30),
        roughness: 0.48,
        metalness: 0.02,
        envMapIntensity: 0.85,
      });
  const shirtMat = isStar
    ? new THREE.MeshPhysicalMaterial({
        map: shirtTex,
        normalMap: fabricNormalTex,
        normalScale: new THREE.Vector2(0.48, 0.48),
        roughness: 0.65,
        metalness: 0.04,
        sheen: 0.38,
        sheenRoughness: 0.54,
        sheenColor: new THREE.Color('#ffffff'),
        envMapIntensity: 0.82,
      })
    : new THREE.MeshStandardMaterial({
        map: shirtTex,
        normalMap: fabricNormalTex,
        normalScale: new THREE.Vector2(0.38, 0.38),
        roughness: 0.68,
        metalness: 0.04,
        envMapIntensity: 0.78,
      });

  let shortsMat: THREE.MeshStandardMaterial;
  let socksMat: THREE.MeshStandardMaterial;
  let shoesMat: THREE.MeshStandardMaterial;

  if (isStar) {
    const shortsTex = createTintedFabricTexture(
      assets.shortsBaseImg,
      shortsHex,
      accentHex,
      'shorts',
      maxAnisotropy,
      true
    );
    const socksTex = createTintedFabricTexture(
      assets.socksBaseImg,
      socksHex,
      accentHex,
      'socks',
      maxAnisotropy,
      true
    );
    const shoesTex = createTintedFabricTexture(
      assets.shoesBaseImg,
      bootHex,
      bootAccent,
      'shoes',
      maxAnisotropy,
      true
    );
    shortsMat = new THREE.MeshStandardMaterial({
      map: shortsTex,
      normalMap: fabricNormalTex,
      normalScale: new THREE.Vector2(0.3, 0.3),
      roughness: 0.74,
      metalness: 0.03,
    });
    socksMat = new THREE.MeshStandardMaterial({
      map: socksTex,
      normalMap: fabricNormalTex,
      normalScale: new THREE.Vector2(0.26, 0.26),
      roughness: 0.76,
      metalness: 0.03,
    });
    shoesMat = new THREE.MeshPhysicalMaterial({
      map: shoesTex,
      roughness: 0.18,
      metalness: 0.32,
      clearcoat: 0.78,
      clearcoatRoughness: 0.16,
    });
    disposables.push(shortsTex, socksTex, shoesTex, shortsMat, socksMat, shoesMat);
  } else {
    shortsMat = getSharedKitMat(
      'shorts',
      assets.shortsBaseImg,
      shortsHex,
      app.playerId === 'referee' ? null : accentHex,
      0.74,
      0.03,
      0.3
    );
    socksMat = getSharedKitMat(
      'socks',
      assets.socksBaseImg,
      socksHex,
      app.playerId === 'referee' ? null : accentHex,
      0.76,
      0.03,
      0.26
    );
    shoesMat = getSharedKitMat('shoes', assets.shoesBaseImg, bootHex, bootAccent, 0.22, 0.28, 0);
  }

  disposables.push(bodyTex, shirtTex, bodyMat, shirtMat);

  const bones: PlayerRig['bones'] = {
    hips: null,
    spine: null,
    spine2: null,
    head: null,
    leftShoulder: null,
    rightShoulder: null,
    leftArm: null,
    rightArm: null,
    leftForeArm: null,
    rightForeArm: null,
    leftHand: null,
    rightHand: null,
    leftUpLeg: null,
    rightUpLeg: null,
    leftLeg: null,
    rightLeg: null,
  };

  let shirtMeshRef: THREE.SkinnedMesh | null = null;
  let bareTorsoMeshRef: THREE.SkinnedMesh | null = null;

  clonedModel.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      const b = obj as THREE.Bone;
      const n = b.name;
      if (n.endsWith('Hips')) bones.hips = b;
      else if (n.endsWith('Spine')) bones.spine = b;
      else if (n.endsWith('Spine2')) bones.spine2 = b;
      else if (n.endsWith('Head')) bones.head = b;
      else if (n.endsWith('LeftShoulder')) bones.leftShoulder = b;
      else if (n.endsWith('RightShoulder')) bones.rightShoulder = b;
      else if (n.endsWith('LeftArm')) bones.leftArm = b;
      else if (n.endsWith('RightArm')) bones.rightArm = b;
      else if (n.endsWith('LeftForeArm')) bones.leftForeArm = b;
      else if (n.endsWith('RightForeArm')) bones.rightForeArm = b;
      else if (n.endsWith('LeftHand')) bones.leftHand = b;
      else if (n.endsWith('RightHand')) bones.rightHand = b;
      else if (n.endsWith('LeftUpLeg')) bones.leftUpLeg = b;
      else if (n.endsWith('RightUpLeg')) bones.rightUpLeg = b;
      else if (n.endsWith('LeftLeg')) bones.leftLeg = b;
      else if (n.endsWith('RightLeg')) bones.rightLeg = b;
    }

    const mesh = obj as THREE.SkinnedMesh;
    if (!mesh.isMesh) return;
    const isHairMesh = mesh.name.includes('Hair');
    mesh.castShadow = !isHairMesh;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;

    const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const matName = origMat?.name ?? '';

    if (mesh.name.includes('Body') || matName === 'Body_Material') {
      if (isStar) {
        // Real 3D facial topology sculpting exclusively for Ronaldo (Image 1) & Messi (Image 2)
        const sculptedBodyGeo = mesh.geometry.clone();
        sculptStarBodyGeometry(sculptedBodyGeo, app.playerId as 'ronaldo' | 'messi');
        mesh.geometry = sculptedBodyGeo;
        disposables.push(sculptedBodyGeo);
      }
      mesh.material = bodyMat;
    } else if (mesh.name.includes('Shirt') || matName === 'Shirt_Material') {
      mesh.material = shirtMat;
      shirtMeshRef = mesh;
    } else if (mesh.name.includes('Shorts') || matName === 'Shorts_Material') {
      mesh.material = shortsMat;
    } else if (mesh.name.includes('Socks') || matName === 'Socks_Material') {
      mesh.material = socksMat;
    } else if (mesh.name.includes('Shoes') || matName === 'Shoes_Material') {
      mesh.material = shoesMat;
    } else if (mesh.name.includes('Hair') || matName === 'Ch38_hair') {
      mesh.castShadow = false;
      if (isStar) {
        const sculptedHairGeo = mesh.geometry.clone();
        sculptStarHairGeometry(sculptedHairGeo, app.playerId as 'ronaldo' | 'messi');
        mesh.geometry = sculptedHairGeo;
        disposables.push(sculptedHairGeo);
      }
      // Preserve Ch38_hair's native 8k-vertex sculpted strands and built-in Hair-Hair normalMap!
      const hairClone = (origMat as THREE.MeshStandardMaterial).clone();
      hairClone.color.set(trait.hairTint);
      hairClone.roughness = trait.hairStyle === 'ronaldo_fade' ? 0.34 : 0.54;
      hairClone.metalness = 0.08;
      hairClone.alphaTest = 0.32;
      hairClone.transparent = false;
      hairClone.side = THREE.DoubleSide;
      if (trait.hairStyle === 'buzz') {
        mesh.scale.set(0.95, 0.96, 0.95);
      } else if (trait.hairStyle === 'ronaldo_fade') {
        // Taper sides slightly to showcase razor high-fade + sculpted crest
        mesh.scale.set(0.95, 1.01, 0.985);
      }
      disposables.push(hairClone);
      mesh.material = hairClone;
    }
  });

  // Layered feathered hair-cards on signature players (no low-poly plastic spheres!)
  if (
    bones.head &&
    (trait.hairStyle === 'ronaldo_fade' ||
      trait.hairStyle === 'messi_swept' ||
      trait.hairStyle === 'curly_mane' ||
      trait.hairStyle === 'headband_long')
  ) {
    buildHairCardLayer(
      bones.head,
      trait.hairStyle,
      trait.hairCardBase,
      trait.hairCardHighlight,
      disposables
    );
  }

  // Captain Armband
  if (app.isCaptain && bones.leftArm) {
    const bandGeo = new THREE.CylinderGeometry(6.2, 5.9, 6.4, 16);
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.36 });
    disposables.push(bandGeo, bandMat);
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.position.y = 14;
    band.frustumCulled = false;
    bones.leftArm.add(band);
  }

  // 3D Padded Goalkeeper Gloves (Casillas & Valdés)
  if (app.isGk && bones.leftHand && bones.rightHand) {
    const gloveGeo = new THREE.SphereGeometry(5.6, 14, 12);
    const cuffGeo = new THREE.CylinderGeometry(4.4, 4.2, 6.2, 12);
    const gloveMat = new THREE.MeshPhysicalMaterial({
      color: app.clubId === 'real_madrid' ? 0xf8fafc : new THREE.Color(clubCfg.colors.homeSecondary),
      roughness: 0.42,
      clearcoat: 0.25,
    });
    const cuffMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(clubCfg.colors.gkPrimary),
      roughness: 0.52,
    });
    disposables.push(gloveGeo, cuffGeo, gloveMat, cuffMat);

    [bones.leftHand, bones.rightHand].forEach((hand) => {
      const palm = new THREE.Mesh(gloveGeo, gloveMat);
      palm.scale.set(0.95, 1.38, 0.58);
      palm.position.set(0, 7.5, 0);
      palm.frustumCulled = false;
      hand.add(palm);

      const cuff = new THREE.Mesh(cuffGeo, cuffMat);
      cuff.position.set(0, 1.0, 0);
      cuff.frustumCulled = false;
      hand.add(cuff);
    });
  }

  // White Athletic Wrist Tape (Ronaldo / Ramos / Benzema)
  if (trait.wristTape && !app.isGk && bones.leftForeArm && bones.rightForeArm) {
    const tapeGeo = new THREE.CylinderGeometry(4.2, 4.0, 5.5, 14);
    const tapeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78 });
    disposables.push(tapeGeo, tapeMat);
    const leftTape = new THREE.Mesh(tapeGeo, tapeMat);
    leftTape.position.y = 19;
    leftTape.frustumCulled = false;
    bones.leftForeArm.add(leftTape);

    const rightTape = new THREE.Mesh(tapeGeo, tapeMat);
    rightTape.position.y = 19;
    rightTape.frustumCulled = false;
    bones.rightForeArm.add(rightTape);
  }

  // Grounding contact shadow directly beneath cleats
  const shadowTex = getSharedContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(1.24, 1.24);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  disposables.push(shadowGeo, shadowMat);
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.024;
  contactShadow.frustumCulled = false;
  root.add(contactShadow);

  // Skeletal AnimationMixer + Full GLB Clip Mapping
  const mixer = new THREE.AnimationMixer(clonedModel);
  const findClip = (name: string) => THREE.AnimationClip.findByName(assets.animations, name);

  const mkAction = (name: string, once = false): THREE.AnimationAction | null => {
    const clip = findClip(name);
    if (!clip) return null;
    const act = mixer.clipAction(clip);
    if (once) {
      act.setLoop(THREE.LoopOnce, 1);
      act.clampWhenFinished = true;
    } else {
      act.setLoop(THREE.LoopRepeat, Infinity);
    }
    return act;
  };

  const actions: PlayerRig['actions'] = {
    idle: mkAction('sk.soccer_idle') ?? mkAction('sk.offensive_idle.anim'),
    walk: mkAction('sk.walking.anim'),
    run: mkAction('sk.jog_forward'),
    strafeLeft: mkAction('sk.jog_strafe_left.anim'),
    strafeRight: mkAction('sk.jog_strafe_right.anim'),
    turnLeft: mkAction('sk.left_turn.anim'),
    turnRight: mkAction('sk.right_turn.anim'),
    pass: mkAction('sk.soccer_pass.anim', true),
    shot: mkAction('sk.strike_forward_jog.anim', true),
    header: mkAction('sk.soccer_header.anim', true),
  };

  if (actions.idle) {
    actions.idle.play();
  }

  // Optional bare athletic torso clone ONLY for Ronaldo (supports rare shirt-removal celebration!)
  if (app.playerId === 'ronaldo' && shirtMeshRef) {
    const srcShirt = shirtMeshRef as THREE.SkinnedMesh;
    const bareGeo = srcShirt.geometry.clone();
    const bPos = bareGeo.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
      const x = bPos.getX(i);
      const y = bPos.getY(i);
      const z = bPos.getZ(i);
      // Taper slightly inward so bare torso sits athletic & flush without poking into jersey sleeves
      bPos.setXYZ(i, x * 0.945, y > 1.44 ? y - 0.012 : y, z * 0.925);
    }
    bPos.needsUpdate = true;
    bareGeo.computeVertexNormals();
    const bareTex = createBareTorsoTexture(trait.skin, maxAnisotropy);
    const bareMat = new THREE.MeshPhysicalMaterial({
      map: bareTex,
      normalMap: skinNormalTex,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.38,
      metalness: 0.03,
      sheen: 0.35,
      sheenColor: new THREE.Color('#f5c09e'),
      clearcoat: 0.24,
      clearcoatRoughness: 0.26,
      envMapIntensity: 0.95,
    });
    const bareSkinned = new THREE.SkinnedMesh(bareGeo, bareMat);
    bareSkinned.bind(srcShirt.skeleton, srcShirt.bindMatrix.clone());
    bareSkinned.position.copy(srcShirt.position);
    bareSkinned.rotation.copy(srcShirt.rotation);
    bareSkinned.scale.copy(srcShirt.scale);
    bareSkinned.castShadow = true;
    bareSkinned.receiveShadow = false;
    bareSkinned.frustumCulled = false;
    bareSkinned.visible = false;
    (srcShirt.parent ?? clonedModel).add(bareSkinned);
    bareTorsoMeshRef = bareSkinned;
    disposables.push(bareGeo, bareTex, bareMat);
  }

  // UV-verified dynamic facial expression switcher for Ronaldo & Messi (zero per-frame overhead)
  let currentExpression: FacialExpression = 'neutral';
  let setExpressionFn: ((expr: FacialExpression) => void) | undefined;
  if (isStar && bodyTex.image instanceof HTMLCanvasElement) {
    const faceCanvas = bodyTex.image as HTMLCanvasElement;
    const faceCtx = faceCanvas.getContext('2d');
    const baseSnapshot = faceCtx ? faceCtx.getImageData(0, 0, faceCanvas.width, faceCanvas.height) : null;
    if (baseSnapshot) {
      setExpressionFn = (expr: FacialExpression) => {
        if (currentExpression === expr) return;
        currentExpression = expr;
        paintStarFacialExpression(faceCanvas, baseSnapshot, expr, app.playerId === 'ronaldo');
        bodyTex.needsUpdate = true;
      };
    }
  }

  const setShirtlessFn = (off: boolean) => {
    if (shirtMeshRef) shirtMeshRef.visible = !off;
    if (bareTorsoMeshRef) bareTorsoMeshRef.visible = off;
  };

  return {
    root,
    modelGroup,
    refCardMesh: null,
    mixer,
    actions,
    currentLocomotion: 'idle',
    lastOneShot: 'none',
    bones,
    shirtMesh: shirtMeshRef,
    bareTorsoMesh: bareTorsoMeshRef,
    shirtTexture: shirtTex,
    shirtColorHex:
      app.playerId === 'referee'
        ? '#111827'
        : app.isGk
        ? clubCfg.colors.gkPrimary
        : app.kitVariant === 'home'
        ? clubCfg.colors.homePrimary
        : clubCfg.colors.awayPrimary,
    currentExpression,
    setExpression: setExpressionFn,
    setShirtless: setShirtlessFn,
    dispose: () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(clonedModel);
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function createActivePlayerIndicator(): ActiveIndicatorHandle {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const RED_HEX = 0xef4444;
  const YELLOW_HEX = 0xfacc15;
  const RED_CSS = '#EF4444';
  const YELLOW_CSS = '#FACC15';

  let activeTone: 'red' | 'yellow' = 'red';

  const ringGeo = new THREE.RingGeometry(0.64, 0.9, 36);
  const ringMat = new THREE.MeshBasicMaterial({
    color: RED_HEX,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const arrowGeo = new THREE.ConeGeometry(0.25, 0.42, 3);
  const arrowMat = new THREE.MeshBasicMaterial({ color: RED_HEX });
  disposables.push(ringGeo, ringMat, arrowGeo, arrowMat);

  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.036;
  group.add(ring);

  const arrow = new THREE.Mesh(arrowGeo, arrowMat);
  arrow.rotation.x = Math.PI / 2;
  arrow.position.set(0, 0.07, 1.12);
  group.add(arrow);

  // Clearly visible RED / YELLOW overhead diamond-triangle pointer positioned above head without obstructing face/hair
  const headMarkerGeo = new THREE.ConeGeometry(0.27, 0.44, 4);
  const headMarkerMat = new THREE.MeshBasicMaterial({
    color: RED_HEX,
  });
  const headOutlineGeo = new THREE.RingGeometry(0.22, 0.3, 4);
  const headOutlineMat = new THREE.MeshBasicMaterial({
    color: 0x090f1d,
    side: THREE.DoubleSide,
  });
  disposables.push(headMarkerGeo, headMarkerMat, headOutlineGeo, headOutlineMat);

  const headMarker = new THREE.Mesh(headMarkerGeo, headMarkerMat);
  headMarker.rotation.x = Math.PI;
  headMarker.position.y = 2.68;
  group.add(headMarker);

  const headRim = new THREE.Mesh(headOutlineGeo, headOutlineMat);
  headRim.rotation.x = -Math.PI / 2;
  headRim.position.y = -0.22;
  headMarker.add(headRim);

  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 256;
  labelCanvas.height = 64;
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const spriteMat = new THREE.SpriteMaterial({
    map: labelTex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  disposables.push(labelTex, spriteMat);

  const nameSprite = new THREE.Sprite(spriteMat);
  nameSprite.position.y = 3.16;
  nameSprite.scale.set(2.35, 0.56, 1);
  nameSprite.renderOrder = 20;
  group.add(nameSprite);

  let currentLabel = '';
  let currentNumber = 7;
  let currentShortName = 'PLAYER';
  let popBoost = 0;
  let needsSnap = false;

  const redrawLabel = (number: number, shortName: string) => {
    const toneCss = activeTone === 'yellow' ? YELLOW_CSS : RED_CSS;
    const ctx = labelCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 64);

    ctx.fillStyle = 'rgba(8, 14, 29, 0.9)';
    ctx.beginPath();
    ctx.roundRect(12, 10, 232, 44, 8);
    ctx.fill();

    ctx.strokeStyle = toneCss;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = toneCss;
    ctx.font = '800 22px "Spline Sans Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(number), 26, 33);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 22px Archivo, sans-serif';
    ctx.fillText(shortName.toUpperCase().slice(0, 10), 66, 33);

    labelTex.needsUpdate = true;
  };

  const setPlayerLabel = (number: number, shortName: string) => {
    const playerChanged = currentNumber !== number || currentShortName !== shortName;
    const key = `#${number} ${shortName} ${activeTone}`;
    currentNumber = number;
    currentShortName = shortName;
    if (key === currentLabel) return;
    currentLabel = key;
    if (playerChanged) {
      needsSnap = true;
    }
    popBoost = 0.38;
    redrawLabel(number, shortName);
  };

  const setIndicatorTone = (tone: 'red' | 'yellow') => {
    if (activeTone === tone) return;
    activeTone = tone;
    const hex = tone === 'yellow' ? YELLOW_HEX : RED_HEX;
    ringMat.color.setHex(hex);
    arrowMat.color.setHex(hex);
    headMarkerMat.color.setHex(hex);
    currentLabel = `#${currentNumber} ${currentShortName} ${activeTone}`;
    redrawLabel(currentNumber, currentShortName);
  };

  let curX = 0;
  let curZ = 0;
  let initialized = false;

  const update = (
    dt: number,
    elapsed: number,
    targetX: number,
    targetZ: number,
    targetYaw: number,
    visible: boolean
  ) => {
    group.visible = visible;
    if (!visible) return;

    if (!initialized || needsSnap) {
      curX = targetX;
      curZ = targetZ;
      initialized = true;
      needsSnap = false;
    } else {
      curX = THREE.MathUtils.damp(curX, targetX, 24, dt);
      curZ = THREE.MathUtils.damp(curZ, targetZ, 24, dt);
    }

    group.position.set(curX, 0, curZ);

    arrow.position.set(Math.sin(targetYaw) * 1.12, 0.07, Math.cos(targetYaw) * 1.12);
    arrow.rotation.y = targetYaw;

    popBoost = Math.max(0, popBoost - dt * 2.0);
    const hover = Math.sin(elapsed * 5.2) * 0.055;
    headMarker.position.y = 2.68 + hover;
    headMarker.rotation.y = elapsed * 2.3;
    headMarker.scale.setScalar(1 + popBoost);
    nameSprite.position.y = 3.16 + hover;
    ring.scale.setScalar(1 + popBoost * 0.32);
  };

  return {
    group,
    ring,
    arrow,
    headMarker,
    nameSprite,
    setPlayerLabel,
    setIndicatorTone,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function createRefereeRig(assets: LoadedPlayerAssets, maxAnisotropy: number): PlayerRig {
  const rig = createFootballerRig(
    {
      playerId: 'referee',
      shortName: 'REF',
      number: 0,
      clubId: 'real_madrid',
      kitVariant: 'away',
      isGk: false,
    },
    assets,
    maxAnisotropy
  );

  if (rig.bones.rightHand) {
    const cardGeo = new THREE.BoxGeometry(6.5, 9.5, 0.8);
    const cardMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.25,
      roughness: 0.32,
    });
    const cardMesh = new THREE.Mesh(cardGeo, cardMat);
    cardMesh.position.set(0, 9.5, 2.2);
    cardMesh.visible = false;
    rig.bones.rightHand.add(cardMesh);
    rig.refCardMesh = cardMesh;

    const origDispose = rig.dispose;
    rig.dispose = () => {
      cardGeo.dispose();
      cardMat.dispose();
      origDispose();
    };
  }

  return rig;
}

export interface AnimationInput {
  playerId?: string;
  isGk?: boolean;
  vx?: number;
  vz?: number;
  yaw?: number;
  turnRate?: number;
  dt: number;
  speed: number;
  elapsed: number;
  phaseOffset: number;
  isSprinting: boolean;
  isTackling: boolean;
  isStandingTackle?: boolean;
  isInjured?: boolean;
  isSkill: boolean;
  skillStyle?: SkillStyle;
  skillProgress?: number;
  isDribbling?: boolean;
  feintLean?: number;
  kickTimer: number;
  isPassKick?: boolean;
  shotStyle?: ShotStyle;
  headerTimer?: number;
  diveDir: number;
  refSignal?: RefereeSignal;
  celebration?: CelebrationType | null;
  celebrationTime?: number;
  shirtless?: boolean;
  expression?: FacialExpression;
  interaction?: PlayerInteraction | null;
  interactionTime?: number;
  lookAtAngle?: number;
}

export function getRightHandWorldPos(rig: PlayerRig, out: THREE.Vector3): THREE.Vector3 {
  if (rig.bones.rightHand) {
    rig.bones.rightHand.getWorldPosition(out);
    return out;
  }
  out.set(rig.root.position.x + 0.35, rig.root.position.y + 1.85, rig.root.position.z);
  return out;
}

function transitionLocomotion(rig: PlayerRig, next: LocomotionState, fadeSec = 0.14) {
  if (rig.currentLocomotion === next) return;
  const prevAction = rig.actions[rig.currentLocomotion];
  const nextAction = rig.actions[next] ?? rig.actions.run ?? rig.actions.idle;
  if (nextAction) {
    nextAction.enabled = true;
    nextAction.reset();
    nextAction.setEffectiveWeight(1);
    nextAction.play();
    if (prevAction && prevAction !== nextAction && prevAction.isRunning()) {
      prevAction.crossFadeTo(nextAction, fadeSec, false);
    }
  }
  rig.currentLocomotion = next;
}

const _axisX = new THREE.Vector3(1, 0, 0);
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);
const _qTmp = new THREE.Quaternion();

function rotateParentSpace(bone: THREE.Bone | null, axis: THREE.Vector3, angle: number) {
  if (!bone || angle === 0 || !Number.isFinite(angle)) return;
  bone.quaternion.premultiply(_qTmp.setFromAxisAngle(axis, angle));
}

export function animatePlayerRig(rig: PlayerRig, anim: AnimationInput) {
  const isRonaldo = anim.playerId === 'ronaldo';
  const isMessi = anim.playerId === 'messi';
  const dt = Math.min(0.05, Math.max(0.001, Number.isFinite(anim.dt) ? anim.dt : 0.016));
  const turnRate = Number.isFinite(anim.turnRate) ? (anim.turnRate ?? 0) : 0;

  rig.modelGroup.position.set(0, 0, 0);
  rig.modelGroup.rotation.set(0, 0, 0);

  // 1. Trigger skeletal one-shot clips (Header / Shot / Pass)
  const wantOneShot: 'none' | 'pass' | 'shot' | 'header' =
    (anim.headerTimer ?? 0) > 0
      ? 'header'
      : anim.kickTimer > 0
      ? anim.isPassKick
        ? 'pass'
        : 'shot'
      : 'none';

  if (wantOneShot !== 'none' && rig.lastOneShot !== wantOneShot) {
    const clipAction = rig.actions[wantOneShot];
    const locoAction = rig.actions[rig.currentLocomotion];
    if (clipAction) {
      clipAction.reset();
      clipAction.setEffectiveTimeScale(wantOneShot === 'header' ? 1.55 : 1.78);
      clipAction.setEffectiveWeight(1);
      clipAction.play();
      if (locoAction) {
        locoAction.crossFadeTo(clipAction, 0.08, false);
      }
    }
  } else if (wantOneShot === 'none' && rig.lastOneShot !== 'none') {
    const prevOneShot = rig.actions[rig.lastOneShot];
    const locoAction = rig.actions[rig.currentLocomotion];
    if (locoAction) {
      locoAction.reset();
      locoAction.setEffectiveWeight(1);
      locoAction.play();
      if (prevOneShot) {
        prevOneShot.crossFadeTo(locoAction, 0.14, false);
      }
    }
  }
  rig.lastOneShot = wantOneShot;

  // Apply dynamic facial expression & shirtless toggle cleanly (only updates on change!)
  if (rig.setExpression) {
    rig.setExpression(anim.expression ?? 'neutral');
  }
  if (rig.setShirtless) {
    rig.setShirtless(Boolean(anim.shirtless));
  }

  // 2. Locomotion state & speed scaling on skeletal mixer
  if (anim.celebration === 'siuuu' || anim.celebration === 'siuuu_shirt') {
    const ct = anim.celebrationTime ?? 0;
    const cutoff = anim.celebration === 'siuuu_shirt' ? 0.85 : 0.78;
    if (ct < cutoff && anim.speed > 1.2) {
      transitionLocomotion(rig, 'run', 0.08);
      if (rig.actions.run) rig.actions.run.timeScale = 1.5;
    } else {
      transitionLocomotion(rig, 'idle', 0.1);
    }
  } else if (
    anim.celebration === 'hug' ||
    anim.celebration === 'captain_hug' ||
    anim.celebration === 'jump_wave' ||
    anim.celebration === 'arms_out' ||
    anim.celebration === 'fist_pump' ||
    anim.celebration === 'clap_cheer' ||
    anim.celebration === 'point_scorer'
  ) {
    if (anim.speed > 1.4) {
      transitionLocomotion(rig, 'run', 0.08);
      if (rig.actions.run) rig.actions.run.timeScale = 1.35;
    } else {
      transitionLocomotion(rig, 'idle', 0.1);
    }
  } else if (wantOneShot === 'none') {
    if (anim.isGk && anim.speed > 0.4 && anim.vx !== undefined && anim.vz !== undefined && anim.yaw !== undefined) {
      const rightX = Math.cos(anim.yaw);
      const rightZ = -Math.sin(anim.yaw);
      const latDot = (anim.vx * rightX + anim.vz * rightZ) / Math.max(0.1, anim.speed);
      if (Math.abs(latDot) > 0.52) {
        const strafeDir: LocomotionState = latDot > 0 ? 'strafeLeft' : 'strafeRight';
        transitionLocomotion(rig, strafeDir, 0.12);
        const sAct = rig.actions[strafeDir];
        if (sAct) sAct.timeScale = clampVal(anim.speed / 4.8, 0.85, 1.5);
      } else if (anim.speed > 3.6) {
        transitionLocomotion(rig, 'run', 0.14);
      } else {
        transitionLocomotion(rig, 'walk', 0.14);
      }
    } else if (anim.speed > 3.3) {
      transitionLocomotion(rig, 'run', 0.12);
      if (rig.actions.run) {
        rig.actions.run.timeScale = clampVal(
          (anim.speed / 7.0) * (anim.isSprinting ? 1.42 : 1.08),
          0.92,
          1.7
        );
      }
    } else if (anim.speed > 0.35) {
      transitionLocomotion(rig, 'walk', 0.14);
      if (rig.actions.walk) {
        rig.actions.walk.timeScale = clampVal(anim.speed / 2.2, 0.85, 1.45);
      }
    } else if (Math.abs(turnRate) > 1.8) {
      const tState: LocomotionState = turnRate > 0 ? 'turnLeft' : 'turnRight';
      transitionLocomotion(rig, tState, 0.12);
    } else {
      transitionLocomotion(rig, 'idle', 0.16);
      if (rig.actions.idle) rig.actions.idle.timeScale = 1.0;
    }
  }

  rig.mixer.update(dt);

  // 3. Expressive parent-space bone overlays layered cleanly onto animated Mixamo skeleton
  const b = rig.bones;

  if (anim.celebration) {
    const ct = anim.celebrationTime ?? 0;
    const pOff = anim.phaseOffset;
    if (anim.celebration === 'siuuu') {
      if (ct < 0.78) {
        // Phase 1: Sprint toward touchline / corner flag pumping fist
        rig.modelGroup.position.y = Math.abs(Math.sin(ct * 14)) * 0.06;
        rotateParentSpace(b.rightShoulder, _axisZ, -0.72);
        rotateParentSpace(b.rightForeArm, _axisX, -0.65);
      } else if (ct < 1.38) {
        // Phase 2: Iconic soar & 180° mid-air spin
        const p = (ct - 0.78) / 0.6;
        const arc = Math.sin(p * Math.PI);
        rig.modelGroup.position.y = arc * 1.18;
        rig.modelGroup.rotation.y = p * Math.PI;
        rotateParentSpace(b.leftShoulder, _axisZ, 0.6 * arc);
        rotateParentSpace(b.rightShoulder, _axisZ, -0.6 * arc);
        rotateParentSpace(b.leftLeg, _axisX, 0.55 * arc);
        rotateParentSpace(b.rightLeg, _axisX, 0.55 * arc);
      } else {
        // Phase 3: SIUUU wide power stance facing the stands, roaring
        const impact = Math.max(0, 1 - (ct - 1.38) * 4);
        rig.modelGroup.position.y = -0.14 - impact * 0.06;
        rig.modelGroup.rotation.y = Math.PI;
        rotateParentSpace(b.spine2, _axisX, -0.26);
        rotateParentSpace(b.head, _axisX, -0.34);
        rotateParentSpace(b.leftUpLeg, _axisZ, -0.34);
        rotateParentSpace(b.rightUpLeg, _axisZ, 0.34);
        rotateParentSpace(b.leftUpLeg, _axisX, -0.2);
        rotateParentSpace(b.rightUpLeg, _axisX, -0.2);
        rotateParentSpace(b.leftLeg, _axisX, 0.38);
        rotateParentSpace(b.rightLeg, _axisX, 0.38);
        rotateParentSpace(b.leftShoulder, _axisZ, 0.38);
        rotateParentSpace(b.rightShoulder, _axisZ, -0.38);
        rotateParentSpace(b.leftShoulder, _axisX, 0.44);
        rotateParentSpace(b.rightShoulder, _axisX, 0.44);
      }
      return;
    } else if (anim.celebration === 'siuuu_shirt') {
      if (ct < 0.85) {
        // Phase 1: Explosive touchline sprint gripping jersey hem
        rig.modelGroup.position.y = Math.abs(Math.sin(ct * 14.5)) * 0.06;
        rotateParentSpace(b.leftShoulder, _axisX, -0.42);
        rotateParentSpace(b.rightShoulder, _axisX, -0.42);
        rotateParentSpace(b.leftForeArm, _axisX, -0.58);
        rotateParentSpace(b.rightForeArm, _axisX, -0.58);
      } else if (ct < 1.2) {
        // Phase 2: Pulling jersey straight up overhead!
        const p = (ct - 0.85) / 0.35;
        rotateParentSpace(b.leftShoulder, _axisX, -0.5 - p * 1.45);
        rotateParentSpace(b.rightShoulder, _axisX, -0.5 - p * 1.45);
        rotateParentSpace(b.leftShoulder, _axisZ, 0.28 * p);
        rotateParentSpace(b.rightShoulder, _axisZ, -0.28 * p);
        rotateParentSpace(b.spine2, _axisX, -0.14 * p);
        rotateParentSpace(b.head, _axisX, -0.22 * p);
      } else {
        // Phase 3: Shirtless athletic roar, waving cloth jersey overhead with right hand!
        const wave = Math.sin(ct * 9.5);
        const hop = Math.max(0, Math.sin(Math.min(1, (ct - 1.2) / 0.42) * Math.PI)) * 0.26;
        rig.modelGroup.position.y = hop - 0.08;
        rotateParentSpace(b.spine2, _axisX, -0.28);
        rotateParentSpace(b.head, _axisX, -0.32 + Math.sin(ct * 5) * 0.06);
        rotateParentSpace(b.leftUpLeg, _axisZ, -0.24);
        rotateParentSpace(b.rightUpLeg, _axisZ, 0.24);
        rotateParentSpace(b.leftLeg, _axisX, 0.22);
        rotateParentSpace(b.rightLeg, _axisX, 0.22);
        // Right arm high spinning the cloth jersey overhead
        rotateParentSpace(b.rightShoulder, _axisZ, -1.55);
        rotateParentSpace(b.rightShoulder, _axisX, -0.35 + wave * 0.42);
        rotateParentSpace(b.rightForeArm, _axisY, wave * 0.55);
        // Left arm clenched flex across side/chest
        rotateParentSpace(b.leftShoulder, _axisZ, 0.72);
        rotateParentSpace(b.leftShoulder, _axisX, -0.22);
        rotateParentSpace(b.leftForeArm, _axisX, -0.82);
      }
      return;
    } else if (anim.celebration === 'captain_hug') {
      const arrived = anim.speed < 1.3;
      const bounce = arrived ? Math.abs(Math.sin(anim.elapsed * 6.8 + pOff)) * 0.1 : 0;
      rig.modelGroup.position.y = bounce;
      rotateParentSpace(b.leftShoulder, _axisX, arrived ? -1.12 : -0.58);
      rotateParentSpace(b.rightShoulder, _axisX, arrived ? -1.12 : -0.58);
      rotateParentSpace(b.leftArm, _axisY, arrived ? 0.52 : 0.22);
      rotateParentSpace(b.rightArm, _axisY, arrived ? -0.52 : -0.22);
      if (arrived) {
        const pat = Math.sin(anim.elapsed * 8.5 + pOff) * 0.18;
        rotateParentSpace(b.rightForeArm, _axisX, -0.45 + pat);
        rotateParentSpace(b.spine2, _axisX, 0.14);
      }
      return;
    } else if (anim.celebration === 'hug') {
      const arrived = anim.speed < 1.4;
      const hop = arrived ? Math.abs(Math.sin(anim.elapsed * 7.2 + pOff)) * 0.14 : 0;
      rig.modelGroup.position.y = hop;
      rotateParentSpace(b.leftShoulder, _axisX, arrived ? -0.96 : -0.45);
      rotateParentSpace(b.rightShoulder, _axisX, arrived ? -0.96 : -0.45);
      rotateParentSpace(b.leftArm, _axisY, 0.42);
      rotateParentSpace(b.rightArm, _axisY, -0.42);
      return;
    } else if (anim.celebration === 'fist_pump') {
      const pump = Math.sin(anim.elapsed * 9.2 + pOff);
      rig.modelGroup.position.y = Math.max(0, pump) * 0.18;
      rotateParentSpace(b.rightShoulder, _axisZ, -1.22);
      rotateParentSpace(b.rightShoulder, _axisX, -0.45 - pump * 0.35);
      rotateParentSpace(b.rightForeArm, _axisX, -0.68);
      rotateParentSpace(b.leftShoulder, _axisZ, 0.48);
      rotateParentSpace(b.spine2, _axisX, -0.14);
      return;
    } else if (anim.celebration === 'arms_out') {
      const sway = Math.sin(anim.elapsed * 4.5 + pOff) * 0.14;
      rig.modelGroup.position.y = anim.speed < 1.4 ? Math.abs(Math.sin(anim.elapsed * 5.2 + pOff)) * 0.08 : 0;
      rotateParentSpace(b.leftShoulder, _axisZ, 1.15 + sway);
      rotateParentSpace(b.rightShoulder, _axisZ, -1.15 - sway);
      rotateParentSpace(b.spine2, _axisX, -0.2);
      rotateParentSpace(b.head, _axisX, -0.24);
      return;
    } else if (anim.celebration === 'jump_wave') {
      const jmp = Math.abs(Math.sin(anim.elapsed * 6.4 + pOff));
      rig.modelGroup.position.y = anim.speed < 1.4 ? jmp * 0.42 : 0;
      rotateParentSpace(b.leftShoulder, _axisZ, 1.38);
      rotateParentSpace(b.rightShoulder, _axisZ, -1.38);
      rotateParentSpace(b.leftShoulder, _axisX, -0.25 + Math.sin(anim.elapsed * 9 + pOff) * 0.25);
      rotateParentSpace(b.rightShoulder, _axisX, -0.25 - Math.sin(anim.elapsed * 9 + pOff) * 0.25);
      return;
    } else if (anim.celebration === 'clap_cheer') {
      const clap = Math.sin(anim.elapsed * 13.5 + pOff);
      rotateParentSpace(b.leftShoulder, _axisX, -0.92);
      rotateParentSpace(b.rightShoulder, _axisX, -0.92);
      rotateParentSpace(b.leftForeArm, _axisY, -0.58 + clap * 0.34);
      rotateParentSpace(b.rightForeArm, _axisY, 0.58 - clap * 0.34);
      rotateParentSpace(b.head, _axisX, -0.14);
      return;
    } else if (anim.celebration === 'point_scorer') {
      const nod = Math.sin(anim.elapsed * 6 + pOff) * 0.12;
      rotateParentSpace(b.rightShoulder, _axisX, -1.18 + nod);
      rotateParentSpace(b.rightArm, _axisZ, -0.22);
      rotateParentSpace(b.leftShoulder, _axisZ, 0.52);
      rotateParentSpace(b.spine2, _axisX, -0.12);
      return;
    } else if (anim.celebration === 'dejected') {
      // Opponent hands on hips, bowed head looking deflated
      rotateParentSpace(b.spine2, _axisX, 0.22);
      rotateParentSpace(b.head, _axisX, 0.32);
      rotateParentSpace(b.leftShoulder, _axisZ, 0.42);
      rotateParentSpace(b.rightShoulder, _axisZ, -0.42);
      rotateParentSpace(b.leftForeArm, _axisY, -0.45);
      rotateParentSpace(b.rightForeArm, _axisY, 0.45);
      return;
    } else if (anim.celebration === 'handshake') {
      rotateParentSpace(b.rightShoulder, _axisX, -0.78);
      rotateParentSpace(b.rightForeArm, _axisX, -0.22);
      rotateParentSpace(b.spine2, _axisX, 0.12);
      return;
    } else if (anim.celebration === 'motivate') {
      const clap = Math.sin(anim.elapsed * 12);
      rotateParentSpace(b.leftShoulder, _axisX, -0.85);
      rotateParentSpace(b.rightShoulder, _axisX, -0.85);
      rotateParentSpace(b.leftForeArm, _axisY, -0.55 + clap * 0.35);
      rotateParentSpace(b.rightForeArm, _axisY, 0.55 - clap * 0.35);
      return;
    } else if (anim.celebration === 'argue') {
      const wave = Math.sin(anim.elapsed * 10);
      rotateParentSpace(b.leftShoulder, _axisZ, 0.85 + wave * 0.25);
      rotateParentSpace(b.rightShoulder, _axisZ, -0.85 - wave * 0.25);
      rotateParentSpace(b.head, _axisY, wave * 0.25);
      return;
    } else if (anim.celebration === 'skyward') {
      const gentle = Math.sin(anim.elapsed * 3.8) * 0.06;
      rotateParentSpace(b.leftShoulder, _axisZ, 1.35 + gentle);
      rotateParentSpace(b.rightShoulder, _axisZ, -1.35 - gentle);
      rotateParentSpace(b.leftShoulder, _axisX, -0.45);
      rotateParentSpace(b.rightShoulder, _axisX, -0.45);
      rotateParentSpace(b.head, _axisX, -0.38);
      return;
    } else {
      // Knee slide
      rig.modelGroup.position.y = -0.34;
      rig.modelGroup.rotation.x = -0.18;
      rotateParentSpace(b.leftUpLeg, _axisX, -0.65);
      rotateParentSpace(b.rightUpLeg, _axisX, -0.65);
      rotateParentSpace(b.leftLeg, _axisX, 1.35);
      rotateParentSpace(b.rightLeg, _axisX, 1.35);
      rotateParentSpace(b.leftShoulder, _axisZ, 0.6);
      rotateParentSpace(b.rightShoulder, _axisZ, -0.6);
      return;
    }
  }

  if (rig.refCardMesh) {
    if (anim.refSignal === 'yellow_card' || anim.refSignal === 'red_card') {
      rig.refCardMesh.visible = true;
      const mat = rig.refCardMesh.material as THREE.MeshStandardMaterial;
      if (anim.refSignal === 'red_card') {
        mat.color.setHex(0xef4444);
        mat.emissive.setHex(0x991b1b);
      } else {
        mat.color.setHex(0xfacc15);
        mat.emissive.setHex(0xca8a04);
      }
    } else {
      rig.refCardMesh.visible = false;
    }
  }

  if (anim.refSignal && anim.refSignal !== 'none') {
    if (anim.refSignal === 'yellow_card' || anim.refSignal === 'red_card') {
      rotateParentSpace(b.rightShoulder, _axisZ, -1.35);
      rotateParentSpace(b.rightShoulder, _axisX, -0.35);
      rotateParentSpace(b.rightArm, _axisZ, -0.55);
    } else if (anim.refSignal === 'var_box') {
      const boxPulse = Math.sin(anim.elapsed * 7) * 0.25;
      rotateParentSpace(b.leftShoulder, _axisX, -0.95);
      rotateParentSpace(b.rightShoulder, _axisX, -0.95);
      rotateParentSpace(b.leftForeArm, _axisZ, 0.7 + boxPulse);
      rotateParentSpace(b.rightForeArm, _axisZ, -0.7 - boxPulse);
    } else if (anim.refSignal === 'whistle') {
      rotateParentSpace(b.rightShoulder, _axisX, -0.85);
      rotateParentSpace(b.rightForeArm, _axisX, -1.1);
    } else if (anim.refSignal === 'throw_in' || anim.refSignal === 'offside') {
      rotateParentSpace(b.leftShoulder, _axisZ, 1.1);
      rotateParentSpace(b.leftShoulder, _axisX, -0.35);
    } else if (anim.refSignal === 'corner' || anim.refSignal === 'penalty') {
      rotateParentSpace(b.rightShoulder, _axisX, -1.05);
      rotateParentSpace(b.rightShoulder, _axisZ, -0.32);
    } else if (anim.refSignal === 'handball') {
      rotateParentSpace(b.leftShoulder, _axisX, -0.7);
      rotateParentSpace(b.rightShoulder, _axisX, -0.7);
      rotateParentSpace(b.rightForeArm, _axisZ, -0.45);
    } else if (anim.refSignal === 'coin_toss') {
      const flip = Math.abs(Math.sin(anim.elapsed * 8)) * 0.45;
      rotateParentSpace(b.rightShoulder, _axisX, -0.95 - flip);
    }
  }

  // Signature Ronaldo & Striker Shooting Animations (Bicycle Kick, Scissor, Volley, Power, Knuckleball, Chip)
  if (anim.kickTimer > 0 && !anim.isPassKick) {
    const p = clampVal(1 - anim.kickTimer / 0.52, 0, 1);
    const arc = Math.sin(p * Math.PI);
    const style = anim.shotStyle ?? 'normal';

    if (style === 'bicycle') {
      // Iconic CR7 Overhead Bicycle Kick: explosive takeoff coil -> suspended inverted arch -> crisp scissoring strike!
      const takeoff = Math.sin(clampVal(p / 0.28, 0, 1) * Math.PI * 0.5);
      const strike = Math.sin(clampVal((p - 0.18) / 0.56, 0, 1) * Math.PI);
      rig.modelGroup.position.y = 0.22 + arc * 1.24;
      rig.modelGroup.rotation.x = -arc * 2.28;
      rig.modelGroup.rotation.z = strike * 0.14;
      rotateParentSpace(b.spine, _axisX, -arc * 0.48);
      rotateParentSpace(b.spine2, _axisY, strike * 0.22);
      rotateParentSpace(b.head, _axisX, -arc * 0.28);
      // Chamber non-kicking left leg, snap full-extension right strike leg overhead
      rotateParentSpace(b.leftUpLeg, _axisX, -arc * 0.92 + takeoff * 0.18);
      rotateParentSpace(b.leftLeg, _axisX, 0.55 * arc);
      rotateParentSpace(b.rightUpLeg, _axisX, -strike * 1.92 + (1 - strike) * -0.45);
      rotateParentSpace(b.rightLeg, _axisX, 0.22 * (1 - strike));
      rotateParentSpace(b.leftShoulder, _axisZ, arc * 0.86);
      rotateParentSpace(b.rightShoulder, _axisZ, -arc * 0.86);
      rotateParentSpace(b.leftForeArm, _axisX, -0.38 * arc);
      rotateParentSpace(b.rightForeArm, _axisX, -0.38 * arc);
      return;
    } else if (style === 'scissor') {
      // Acrobatic Side-Scissor Volley
      rig.modelGroup.position.y = 0.15 + arc * 0.82;
      rig.modelGroup.rotation.z = arc * 0.98;
      rig.modelGroup.rotation.x = -arc * 0.68;
      rotateParentSpace(b.rightUpLeg, _axisX, -arc * 1.38);
      rotateParentSpace(b.rightUpLeg, _axisZ, arc * 0.52);
      rotateParentSpace(b.rightLeg, _axisX, 0.12);
      rotateParentSpace(b.leftShoulder, _axisZ, arc * 0.88);
      rotateParentSpace(b.rightShoulder, _axisZ, -arc * 0.64);
      return;
    } else if (style === 'volley') {
      // First-Time Mid-Air Volley
      rig.modelGroup.position.y = arc * 0.48;
      rig.modelGroup.rotation.z = arc * 0.44;
      rotateParentSpace(b.spine2, _axisY, arc * 0.42);
      rotateParentSpace(b.rightUpLeg, _axisX, -arc * 1.22);
      rotateParentSpace(b.rightLeg, _axisX, (1 - p) * 0.42);
      rotateParentSpace(b.leftShoulder, _axisZ, arc * 0.56);
      return;
    } else if (style === 'power' || style === 'knuckle' || style === 'curve') {
      // Signature Ronaldo Tomahawk / Knuckleball / Whipped Curler with wind-up & snapping knee extension
      const windup = p < 0.36 ? Math.sin((p / 0.36) * Math.PI * 0.5) : Math.max(0, 1 - (p - 0.36) / 0.2);
      const follow = p >= 0.32 ? Math.sin(clampVal((p - 0.32) / 0.68, 0, 1) * Math.PI) : 0;
      rig.modelGroup.rotation.z = -arc * (isRonaldo ? 0.32 : 0.26);
      rotateParentSpace(b.spine2, _axisX, -follow * 0.22 + windup * 0.1);
      rotateParentSpace(b.spine2, _axisY, follow * 0.32 - windup * 0.28);
      rotateParentSpace(b.leftShoulder, _axisZ, arc * 0.72);
      rotateParentSpace(b.leftShoulder, _axisX, -follow * 0.25);
      rotateParentSpace(b.rightShoulder, _axisZ, -arc * 0.48);
      rotateParentSpace(b.rightUpLeg, _axisX, windup * 0.58 - follow * 0.96);
      rotateParentSpace(b.rightLeg, _axisX, windup * 0.72 - follow * 0.12);
      return;
    } else if (style === 'chip') {
      // Delicate Lobbed Chip Follow-Through
      rig.modelGroup.position.y = arc * 0.12;
      rotateParentSpace(b.spine2, _axisX, -arc * 0.14);
      rotateParentSpace(b.rightUpLeg, _axisX, -arc * 0.68);
      rotateParentSpace(b.rightLeg, _axisX, 0.22 * (1 - p));
      return;
    }
  }

  if (anim.diveDir !== 0) {
    rig.modelGroup.position.y = 0.56;
    rig.modelGroup.rotation.z = anim.diveDir * 1.28;
    rotateParentSpace(b.leftShoulder, _axisZ, 1.25);
    rotateParentSpace(b.rightShoulder, _axisZ, -1.25);
    return;
  }

  if ((anim.headerTimer ?? 0) > 0) {
    const p = clampVal(1 - (anim.headerTimer ?? 0) / 0.46, 0, 1);
    const arcH = Math.sin(p * Math.PI);
    const leap = arcH * (isRonaldo ? 1.02 : 0.62);
    rig.modelGroup.position.y = leap;
    // Explosive CR7 hang-time coil: arched chest -> snapping forehead strike -> tucked athletic trail legs
    rotateParentSpace(b.spine2, _axisX, p < 0.48 ? -arcH * 0.34 : arcH * 0.22);
    rotateParentSpace(b.head, _axisX, p < 0.48 ? -0.18 * arcH : 0.28 * arcH);
    rotateParentSpace(b.leftUpLeg, _axisX, -0.35 * arcH);
    rotateParentSpace(b.leftLeg, _axisX, 0.65 * arcH);
    rotateParentSpace(b.rightLeg, _axisX, 0.48 * arcH);
    rotateParentSpace(b.leftShoulder, _axisZ, arcH * 0.58);
    rotateParentSpace(b.rightShoulder, _axisZ, -arcH * 0.58);
    return;
  }

  if (anim.isInjured) {
    rig.modelGroup.position.y = -0.38;
    rig.modelGroup.rotation.x = 0.26;
    rotateParentSpace(b.spine2, _axisX, 0.35);
    rotateParentSpace(b.rightUpLeg, _axisX, -0.85);
    rotateParentSpace(b.rightLeg, _axisX, 1.35);
    rotateParentSpace(b.leftShoulder, _axisX, -0.65);
    rotateParentSpace(b.rightShoulder, _axisX, -0.65);
    return;
  }

  if (anim.isTackling) {
    if (anim.isStandingTackle) {
      // Quick upright standing poke tackle lunge
      rig.modelGroup.position.y = -0.08;
      rig.modelGroup.rotation.x = 0.12;
      rotateParentSpace(b.rightUpLeg, _axisX, -0.78);
      rotateParentSpace(b.leftUpLeg, _axisX, 0.38);
      rotateParentSpace(b.leftShoulder, _axisZ, 0.42);
      rotateParentSpace(b.rightShoulder, _axisZ, -0.42);
    } else {
      // Low dynamic slide tackle posture (hip drop + extended strike boot + tucked trail leg + arm brace)
      rig.modelGroup.position.y = -0.52;
      rig.modelGroup.rotation.x = -0.68;
      rotateParentSpace(b.spine, _axisX, 0.16);
      rotateParentSpace(b.rightUpLeg, _axisX, -0.96);
      rotateParentSpace(b.leftUpLeg, _axisX, 0.34);
      rotateParentSpace(b.leftLeg, _axisX, 0.92);
      rotateParentSpace(b.leftShoulder, _axisZ, 0.52);
      rotateParentSpace(b.rightShoulder, _axisZ, -0.32);
    }
    return;
  }

  if (anim.isSkill) {
    const sStyle = anim.skillStyle ?? 'stepover';
    const p = clampVal(anim.skillProgress ?? 0.5, 0, 1);
    const arc = Math.sin(p * Math.PI);

    if (sStyle === 'stepover') {
      const feint = Math.sin(p * Math.PI * 2);
      rig.modelGroup.position.y = Math.abs(feint) * 0.08;
      rig.modelGroup.rotation.z = feint * 0.24;
      rotateParentSpace(b.rightUpLeg, _axisZ, feint * 0.52);
      rotateParentSpace(b.leftUpLeg, _axisZ, -feint * 0.36);
      rotateParentSpace(b.spine2, _axisY, Math.cos(p * Math.PI * 2) * 0.34);
    } else if (sStyle === 'double_stepover') {
      const feint = Math.sin(p * Math.PI * 4);
      rig.modelGroup.position.y = Math.abs(feint) * 0.09;
      rig.modelGroup.rotation.z = feint * 0.28;
      rotateParentSpace(b.rightUpLeg, _axisZ, feint * 0.56);
      rotateParentSpace(b.leftUpLeg, _axisZ, -feint * 0.56);
      rotateParentSpace(b.spine2, _axisY, -feint * 0.38);
      rotateParentSpace(b.leftShoulder, _axisZ, feint * 0.3);
      rotateParentSpace(b.rightShoulder, _axisZ, -feint * 0.3);
    } else if (sStyle === 'ronaldo_chop') {
      // Iconic CR7 mid-sprint heel chop behind standing leg + sharp torso lean
      rig.modelGroup.position.y = arc * 0.14;
      rig.modelGroup.rotation.z = arc * 0.34;
      rig.modelGroup.rotation.y = -arc * 0.45;
      rotateParentSpace(b.rightUpLeg, _axisX, arc * 0.38);
      rotateParentSpace(b.rightUpLeg, _axisZ, -arc * 0.62);
      rotateParentSpace(b.rightLeg, _axisX, arc * 0.65);
      rotateParentSpace(b.spine2, _axisY, arc * 0.42);
      rotateParentSpace(b.leftShoulder, _axisZ, arc * 0.45);
    } else if (sStyle === 'ball_roll') {
      // Smooth sole drag roll laterally across body
      rig.modelGroup.rotation.z = arc * 0.18;
      rotateParentSpace(b.rightUpLeg, _axisX, -0.35 * arc);
      rotateParentSpace(b.rightUpLeg, _axisZ, Math.sin(p * Math.PI * 1.5) * 0.42);
      rotateParentSpace(b.spine2, _axisY, -arc * 0.22);
    } else if (sStyle === 'drag_back') {
      const sweep = Math.sin(p * Math.PI * 2);
      rig.modelGroup.rotation.y = sweep * 0.48;
      rotateParentSpace(b.rightUpLeg, _axisX, 0.55 * sweep);
      rotateParentSpace(b.spine2, _axisX, -0.16);
    } else if (sStyle === 'body_feint') {
      const drop = Math.sin(p * Math.PI * 2);
      rig.modelGroup.position.y = -0.08 * Math.abs(drop);
      rig.modelGroup.rotation.z = drop * 0.36;
      rotateParentSpace(b.spine2, _axisZ, -drop * 0.28);
      rotateParentSpace(b.leftShoulder, _axisZ, drop * 0.38);
      rotateParentSpace(b.rightShoulder, _axisZ, drop * 0.25);
    } else if (sStyle === 'elastico') {
      // Whip outside-to-inside flick with rapid ankle snap
      const whip = Math.sin(p * Math.PI * 2.5);
      rig.modelGroup.position.y = arc * 0.06;
      rig.modelGroup.rotation.z = -whip * 0.28;
      rotateParentSpace(b.rightUpLeg, _axisZ, whip * 0.58);
      rotateParentSpace(b.rightLeg, _axisX, Math.abs(whip) * 0.48);
      rotateParentSpace(b.spine2, _axisY, whip * 0.32);
    } else if (sStyle === 'heel_flick') {
      // Back-heel flick pop over defender's foot
      rig.modelGroup.position.y = arc * 0.16;
      rig.modelGroup.rotation.x = 0.22 * arc;
      rotateParentSpace(b.rightUpLeg, _axisX, 0.72 * arc);
      rotateParentSpace(b.rightLeg, _axisX, 0.92 * arc);
      rotateParentSpace(b.spine2, _axisX, 0.22 * arc);
    } else {
      // Nutmeg quick flick lunge
      rig.modelGroup.position.y = 0.06 * arc;
      rotateParentSpace(b.rightUpLeg, _axisX, -0.62 * arc);
      rotateParentSpace(b.spine2, _axisY, 0.32 * arc);
    }
    return;
  }

  // Contextual player interactions (hand gestures, calling for pass, teammate support, frustration)
  if (anim.interaction) {
    const it = anim.interactionTime ?? anim.elapsed;
    const wave = Math.sin(it * 10);
    if (anim.interaction === 'call_pass') {
      rotateParentSpace(b.rightShoulder, _axisZ, -1.25 - wave * 0.18);
      rotateParentSpace(b.rightShoulder, _axisX, -0.35);
      rotateParentSpace(b.head, _axisY, wave * 0.12);
    } else if (anim.interaction === 'point_space') {
      rotateParentSpace(b.rightShoulder, _axisX, -1.15);
      rotateParentSpace(b.rightShoulder, _axisZ, -0.2);
      rotateParentSpace(b.spine2, _axisY, -0.18);
    } else if (anim.interaction === 'high_five') {
      rotateParentSpace(b.rightShoulder, _axisX, -1.05);
      rotateParentSpace(b.rightShoulder, _axisZ, -0.35);
      rotateParentSpace(b.rightForeArm, _axisX, -0.25 + wave * 0.15);
    } else if (anim.interaction === 'shoulder_pat') {
      rotateParentSpace(b.leftShoulder, _axisX, -0.82);
      rotateParentSpace(b.leftArm, _axisY, 0.32 + wave * 0.12);
    } else if (anim.interaction === 'encourage') {
      const clap = Math.sin(it * 13);
      rotateParentSpace(b.leftShoulder, _axisX, -0.85);
      rotateParentSpace(b.rightShoulder, _axisX, -0.85);
      rotateParentSpace(b.leftForeArm, _axisY, -0.5 + clap * 0.32);
      rotateParentSpace(b.rightForeArm, _axisY, 0.5 - clap * 0.32);
    } else if (anim.interaction === 'help_up') {
      rotateParentSpace(b.spine, _axisX, 0.38);
      rotateParentSpace(b.rightShoulder, _axisX, -0.95);
      rotateParentSpace(b.rightForeArm, _axisX, -0.25);
    } else if (anim.interaction === 'tackle_celebrate') {
      rotateParentSpace(b.rightShoulder, _axisX, -0.95);
      rotateParentSpace(b.rightForeArm, _axisX, -0.9);
      rotateParentSpace(b.spine2, _axisX, -0.16);
    } else if (anim.interaction === 'miss_reaction' || anim.interaction === 'frustration') {
      rotateParentSpace(b.leftShoulder, _axisZ, 1.15);
      rotateParentSpace(b.rightShoulder, _axisZ, -1.15);
      rotateParentSpace(b.leftForeArm, _axisX, -1.2);
      rotateParentSpace(b.rightForeArm, _axisX, -1.2);
      rotateParentSpace(b.head, _axisX, -0.28);
    } else if (anim.interaction === 'glance_pass') {
      rotateParentSpace(b.head, _axisY, Math.sin(it * 8) * 0.38);
    }
  }

  // Natural athletic banking into turns + subtle close-control dribbling micro-feints + signature posture
  const feintLean = anim.feintLean ?? 0;
  const bankRoll = clampVal(-turnRate * 0.052 + feintLean * 0.24, -0.28, 0.28);
  if (Math.abs(bankRoll) > 0.01 && anim.speed > 0.45) {
    rig.modelGroup.rotation.z = bankRoll;
    rotateParentSpace(b.spine2, _axisY, clampVal(turnRate * 0.038 + feintLean * 0.16, -0.22, 0.22));
  }

  if (anim.speed > 0.35 && wantOneShot === 'none') {
    if (anim.isSprinting) {
      rotateParentSpace(b.spine, _axisX, 0.13);
    }
    if (anim.isDribbling && !anim.isSprinting) {
      // Ball-carrier eyes scanning space slightly while keeping compact dribble posture
      rotateParentSpace(b.spine, _axisX, 0.06);
      rotateParentSpace(b.head, _axisY, Math.sin(anim.elapsed * 3.1 + anim.phaseOffset) * 0.14);
    } else if (
      !anim.isDribbling &&
      !anim.interaction &&
      anim.lookAtAngle !== undefined &&
      Math.abs(anim.lookAtAngle) > 0.04
    ) {
      // Off-ball teammate visually tracks the ball carrier while running/supporting
      rotateParentSpace(b.head, _axisY, clampVal(anim.lookAtAngle, -0.72, 0.72));
    }
    if (isRonaldo) {
      // Signature CR7 athletic upright chest, crisp pumping sprinter arms, knee drive & focused gaze
      const strideRate = anim.isSprinting ? 14.2 : 9.2;
      const stride = Math.sin(anim.elapsed * strideRate + anim.phaseOffset);
      rotateParentSpace(b.spine2, _axisX, anim.isSprinting ? -0.14 : -0.09);
      rotateParentSpace(b.spine2, _axisY, stride * (anim.isSprinting ? 0.08 : 0.04));
      rotateParentSpace(b.head, _axisX, anim.isSprinting ? 0.08 : 0.04);
      rotateParentSpace(b.leftShoulder, _axisZ, 0.09);
      rotateParentSpace(b.rightShoulder, _axisZ, -0.09);
      rotateParentSpace(b.leftShoulder, _axisX, -stride * (anim.isSprinting ? 0.28 : 0.14));
      rotateParentSpace(b.rightShoulder, _axisX, stride * (anim.isSprinting ? 0.28 : 0.14));
      rotateParentSpace(b.leftForeArm, _axisX, -0.28 + stride * 0.14);
      rotateParentSpace(b.rightForeArm, _axisX, -0.28 - stride * 0.14);
      // Slight athletic high-knee sprint lift (never stiff or sluggish)
      if (anim.isSprinting) {
        rig.modelGroup.position.y += Math.abs(stride) * 0.035;
      }
    } else if (isMessi) {
      // Signature Messi compact low center-of-gravity lean, tucked balancing arms & rapid dribble sway
      rotateParentSpace(b.spine2, _axisX, 0.16);
      rig.modelGroup.position.y -= 0.036;
      rotateParentSpace(b.leftShoulder, _axisZ, 0.18);
      rotateParentSpace(b.rightShoulder, _axisZ, -0.18);
      rotateParentSpace(b.leftForeArm, _axisX, -0.32);
      rotateParentSpace(b.rightForeArm, _axisX, -0.32);
      if (anim.isDribbling) {
        const sway = Math.sin(anim.elapsed * 12.5 + anim.phaseOffset);
        rig.modelGroup.rotation.z += sway * 0.065;
        rotateParentSpace(b.head, _axisX, 0.09);
      }
    }
  } else if (wantOneShot === 'none') {
    if (anim.isGk) {
      // Goalkeeper ready bounce & defensive organizing gesture
      const bounce = Math.abs(Math.sin(anim.elapsed * 4.5 + anim.phaseOffset)) * 0.035;
      rig.modelGroup.position.y = -0.06 + bounce;
      rotateParentSpace(b.spine, _axisX, 0.18);
      rotateParentSpace(b.leftShoulder, _axisZ, 0.42);
      rotateParentSpace(b.rightShoulder, _axisZ, -0.42);
      rotateParentSpace(b.leftForeArm, _axisX, -0.68);
      rotateParentSpace(b.rightForeArm, _axisX, -0.68);
    } else {
      const breath = Math.sin(anim.elapsed * 2.4 + anim.phaseOffset);
      rotateParentSpace(b.spine2, _axisX, breath * 0.025 + (isRonaldo ? -0.07 : isMessi ? 0.05 : 0));
      if (isRonaldo) {
        // Focused chest-out standing readiness posture (matches Image 1 composure)
        rotateParentSpace(b.leftShoulder, _axisZ, 0.11);
        rotateParentSpace(b.rightShoulder, _axisZ, -0.11);
      }
      const headLook =
        !anim.interaction && anim.lookAtAngle !== undefined
          ? clampVal(anim.lookAtAngle, -0.75, 0.75)
          : Math.sin(anim.elapsed * 1.1 + anim.phaseOffset) * 0.06;
      rotateParentSpace(b.head, _axisY, headLook);
    }
  }
}

function clampVal(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}
