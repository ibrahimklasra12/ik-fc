import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { ClubId, KitVariant } from '../types/game';
import { LoadedPlayerAssets } from './playerAssetLoader';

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
let sharedFabricNormalTex: THREE.DataTexture | null = null;
let sharedHairCardTex: THREE.CanvasTexture | null = null;
let sharedHairCardNormalTex: THREE.DataTexture | null = null;
let sharedContactShadowTex: THREE.CanvasTexture | null = null;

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
        skin: '#d99668',
        hairTint: '#3e2d23',
        hairCardBase: '#1b120d',
        hairCardHighlight: '#4a3629',
        hairStyle: 'ronaldo_fade',
        facialHair: 'none',
        heightScale: 1.19,
        buildScale: 1.18,
        wristTape: true,
      };
    case 'messi':
      return {
        skin: '#eab993',
        hairTint: '#594233',
        hairCardBase: '#2b1d14',
        hairCardHighlight: '#5e4332',
        hairStyle: 'messi_swept',
        facialHair: 'messi_beard',
        heightScale: 1.05,
        buildScale: 1.06,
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
        heightScale: 1.13,
        buildScale: 1.16,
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
        heightScale: 1.15,
        buildScale: 1.14,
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
        heightScale: 1.15,
        buildScale: 1.16,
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
        buildScale: 1.06,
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
        buildScale: 1.06,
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
        heightScale: 1.16,
        buildScale: 1.15,
        wristTape: false,
      };
    default:
      return {
        skin: '#e1b18a',
        hairTint: '#47362a',
        hairCardBase: '#221914',
        hairCardHighlight: '#4f3c30',
        hairStyle: 'short',
        facialHair: 'none',
        heightScale: 1.13,
        buildScale: 1.11,
        wristTape: false,
      };
  }
}

/**
 * Generates a high-resolution 1024x1024 anatomical skin & likeness texture mapped accurately to Ch38_Body UV layout.
 * Note: Face UV in body-bw.png is rotated 90 deg CCW:
 *   Forehead: x ~ 90..180 | Eyebrows: x ~ 190..216 | Eyes: x ~ 225..266
 *   Nose bridge: x ~ 230..312 | Upper lip (mustache): x ~ 320..340 | Lips: x ~ 344..368
 *   Chin/Jawline: x ~ 372..465 | Centerline: y = 512 | Ears: y ~ 275 & y ~ 745
 *   Separate Eyeball UV islands: (569, 194) and (802, 392)
 */
function createBodySkinTexture(
  assets: LoadedPlayerAssets,
  trait: AppearanceTrait,
  playerId: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const isStar = playerId === 'ronaldo' || playerId === 'messi';
  const size = isStar ? 1024 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.drawImage(assets.bodyBwImg, 0, 0, size, size);
  const imgData = ctx.getImageData(0, 0, size, size);
  const c = new THREE.Color(trait.skin);
  const mr = c.r * 1.15;
  const mg = c.g * 1.07;
  const mb = c.b * 1.01;
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = Math.min(255, d[i] * mr);
    d[i + 1] = Math.min(255, d[i + 1] * mg);
    d[i + 2] = Math.min(255, d[i + 2] * mb);
  }
  ctx.putImageData(imgData, 0, 0);

  ctx.save();
  ctx.scale(size / 1024, size / 1024);

  // Sclera, iris & lip detail layer
  ctx.drawImage(assets.bodyDetailsImg, 0, 0, 1024, 1024);

  // Subsurface skin warmth (rosy blood-flow tint on cheeks, nose tip, ears & palms/forearms)
  [
    [306, 422, 54, 'rgba(205, 86, 68, 0.16)'], // left cheek blush
    [306, 602, 54, 'rgba(205, 86, 68, 0.16)'], // right cheek blush
    [304, 512, 34, 'rgba(220, 108, 86, 0.15)'], // nose tip warmth
    [282, 275, 42, 'rgba(200, 74, 58, 0.2)'], // left ear SSS
    [742, 275, 42, 'rgba(200, 74, 58, 0.2)'], // right ear SSS
  ].forEach(([cx, cy, r, col]) => {
    const g = ctx.createRadialGradient(cx as number, cy as number, 4, cx as number, cy as number, r as number);
    g.addColorStop(0, col as string);
    g.addColorStop(1, 'rgba(205, 86, 68, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx as number, cy as number, r as number, 0, Math.PI * 2);
    ctx.fill();
  });

  // Natural vermilion lip tint (x ~ 344..366, y ~ 474..550)
  ctx.fillStyle = 'rgba(165, 76, 70, 0.34)';
  ctx.beginPath();
  ctx.ellipse(355, 512, 11, 36, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle nose-bridge & forehead floodlight specular highlight
  const noseGlow = ctx.createRadialGradient(272, 512, 4, 272, 512, 48);
  noseGlow.addColorStop(0, 'rgba(255, 232, 210, 0.24)');
  noseGlow.addColorStop(1, 'rgba(255, 232, 210, 0)');
  ctx.fillStyle = noseGlow;
  ctx.fillRect(220, 460, 104, 104);

  // Crisp realistic eyeball specular catchlights & clean sclera at actual eyeball UV islands!
  [
    [569, 194],
    [802, 392],
  ].forEach(([ex, ey]) => {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(ex - 4, ey - 4, 4.2, 0, Math.PI * 2);
    ctx.fill();
  });

  const isRonaldo = playerId === 'ronaldo';
  const isMessi = playerId === 'messi';

  if (isRonaldo) {
    // Sculpted chiseled cheekbone & jawline contour (along cheek hollows x ~ 328, y ~ 396 & 628)
    ctx.fillStyle = 'rgba(105, 54, 28, 0.26)';
    ctx.beginPath();
    ctx.ellipse(326, 392, 40, 16, 0.24, 0, Math.PI * 2);
    ctx.ellipse(326, 632, 40, 16, -0.24, 0, Math.PI * 2);
    ctx.fill();

    // Sharp Ronaldo athletic brows (aligned over eye sockets x ~ 198..214)
    ctx.strokeStyle = '#140d09';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(208, 416);
    ctx.quadraticCurveTo(192, 452, 206, 486);
    ctx.moveTo(206, 538);
    ctx.quadraticCurveTo(192, 572, 208, 608);
    ctx.stroke();

    // Clean tapered temple fade
    ctx.fillStyle = trait.hairCardBase;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(86, 326);
    ctx.lineTo(205, 316);
    ctx.lineTo(132, 372);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(86, 698);
    ctx.lineTo(205, 708);
    ctx.lineTo(132, 652);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  } else {
    // Natural sculpted eyebrows (x ~ 198..214)
    ctx.strokeStyle = trait.hairCardBase;
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(210, 420);
    ctx.quadraticCurveTo(198, 454, 210, 486);
    ctx.moveTo(210, 538);
    ctx.quadraticCurveTo(198, 570, 210, 604);
    ctx.stroke();
  }

  // Organic multi-tone beard & stubble aligned cleanly to chin (x ~ 372..464) & upper lip (x ~ 326..339)
  if (trait.facialHair === 'messi_beard' || trait.facialHair === 'full_beard') {
    // Chin & jawline shadow base
    const grad = ctx.createRadialGradient(418, 512, 22, 412, 512, 134);
    grad.addColorStop(0, trait.hairCardBase);
    grad.addColorStop(0.76, trait.hairCardBase);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.globalAlpha = trait.facialHair === 'full_beard' ? 0.64 : 0.52;
    ctx.beginPath();
    ctx.moveTo(324, 358);
    ctx.quadraticCurveTo(462, 386, 478, 512);
    ctx.quadraticCurveTo(462, 638, 324, 666);
    ctx.quadraticCurveTo(384, 588, 386, 512);
    ctx.quadraticCurveTo(384, 436, 324, 358);
    ctx.fill();

    // Fine directional beard hair strokes along chin & jaw
    ctx.strokeStyle = trait.hairCardBase;
    ctx.lineWidth = 1.6;
    for (let s = 0; s < 420; s++) {
      const bx = 368 + Math.random() * 96;
      const by = 374 + Math.random() * 276;
      if (Math.abs(by - 512) > 46 || bx > 374) {
        ctx.globalAlpha = 0.24 + Math.random() * 0.36;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + 5, by + (Math.random() - 0.5) * 3);
        ctx.stroke();
      }
    }

    // Mustache cleanly ABOVE upper lip (x ~ 326..339, leaving lips x ~ 344..366 untouched!)
    ctx.fillStyle = trait.hairCardBase;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(331, 512, 8, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (trait.facialHair === 'stubble') {
    ctx.fillStyle = trait.hairCardBase;
    for (let s = 0; s < 260; s++) {
      const bx = 368 + Math.random() * 88;
      const by = 406 + Math.random() * 212;
      ctx.globalAlpha = 0.14 + Math.random() * 0.18;
      ctx.fillRect(bx, by, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;
  }

  // Subtle sideburn fade for Messi
  if (isMessi) {
    ctx.fillStyle = trait.hairCardBase;
    ctx.globalAlpha = 0.52;
    ctx.fillRect(138, 336, 128, 28);
    ctx.fillRect(138, 660, 128, 28);
    ctx.globalAlpha = 1;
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
 * Generates an ultra-crisp 2048x2048 kit jersey texture aligned to Ch38_Shirt UV atlas.
 */
function createKitShirtTexture(
  assets: LoadedPlayerAssets,
  app: PlayerAppearance,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const isStar = app.playerId === 'ronaldo' || app.playerId === 'messi';
  const texSize = isStar ? 1024 : 512;
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = texSize;
  canvas.height = texSize;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(texSize / size, texSize / size);

  let base = '#FAFCFF';
  let stripe = '#EEF3FA';
  let accent = '#CFA63A';
  let numColor = '#111827';
  let numOutline = '#CFA63A';
  let sponsorColor = '#111827';

  if (app.playerId === 'referee') {
    base = '#1E293B';
    stripe = '#0F172A';
    accent = '#FACC15';
    numColor = '#FACC15';
    numOutline = '#000000';
    sponsorColor = '#FACC15';
  } else if (app.isGk) {
    base = app.clubId === 'real_madrid' ? '#10B981' : '#F59E0B';
    stripe = app.clubId === 'real_madrid' ? '#047857' : '#D97706';
    accent = '#080E1D';
    numColor = '#FFFFFF';
    numOutline = '#080E1D';
    sponsorColor = '#FFFFFF';
  } else if (app.clubId === 'real_madrid') {
    if (app.kitVariant === 'home') {
      base = '#FAFCFF';
      stripe = '#EDF2FA';
      accent = '#CFA63A';
      numColor = '#111827';
      numOutline = '#CFA63A';
      sponsorColor = '#111827';
    } else {
      base = '#0F172A';
      stripe = '#1E293B';
      accent = '#00A3FF';
      numColor = '#F8FAFC';
      numOutline = '#00A3FF';
      sponsorColor = '#F8FAFC';
    }
  } else {
    if (app.kitVariant === 'home') {
      base = '#9E003F';
      stripe = '#004B96';
      accent = '#FACC15';
      numColor = '#FACC15';
      numOutline = '#081226';
      sponsorColor = '#FACC15';
    } else {
      base = '#0F172A';
      stripe = '#1E293B';
      accent = '#38BDF8';
      numColor = '#38BDF8';
      numOutline = '#081226';
      sponsorColor = '#F8FAFC';
    }
  }

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  if (!app.isGk && app.playerId !== 'referee' && app.clubId === 'fc_barcelona' && app.kitVariant === 'home') {
    // Authentic 2011-12 Blaugrana stripes with refined thin tonal pinstripe seams
    for (let x = 0; x < size; x += 192) {
      ctx.fillStyle = stripe;
      ctx.fillRect(x, 0, 96, size);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
      ctx.fillRect(x, 0, 4, size);
      ctx.fillRect(x + 92, 0, 4, size);
    }
  } else {
    // Breathable athletic jacquard micro-stripes
    ctx.fillStyle = stripe;
    for (let x = 0; x < size; x += 64) {
      ctx.fillRect(x, 0, 12, size);
    }
  }

  // Fine breathable ClimaCool knit perforation grid
  ctx.fillStyle = 'rgba(0, 0, 0, 0.032)';
  for (let y = 0; y < size; y += 8) {
    ctx.fillRect(0, y, size, 3);
  }

  // Blend authentic GLB fabric folds, collar creases & ambient occlusion
  if (assets.shirtOverlayImg) {
    ctx.save();
    ctx.globalAlpha = 0.68;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(assets.shirtOverlayImg, 0, 0, size, size);
    ctx.restore();
  }

  // Collar, Cuff & 2011-12 Signature Triple Gold Shoulder Stripes (scaled to 2048px)
  if (app.clubId === 'real_madrid' && app.kitVariant === 'home' && !app.isGk && app.playerId !== 'referee') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 28;
    ctx.beginPath();
    ctx.arc(1264, 164, 236, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(284, 810, 390, 36);

    ctx.save();
    ctx.translate(420, 280);
    ctx.rotate(-0.42);
    [-32, 0, 32].forEach((off) => {
      ctx.fillStyle = accent;
      ctx.fillRect(-380, off - 8, 680, 16);
    });
    ctx.restore();

    ctx.save();
    ctx.translate(1280, 1730);
    ctx.rotate(0.42);
    [-32, 0, 32].forEach((off) => {
      ctx.fillStyle = accent;
      ctx.fillRect(-380, off - 8, 680, 16);
    });
    ctx.restore();
  } else if (app.clubId === 'fc_barcelona' && app.kitVariant === 'home' && !app.isGk && app.playerId !== 'referee') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.arc(1264, 164, 236, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(284, 810, 390, 32);
  }

  if (app.playerId !== 'referee') {
    // Embroidered Woven Club Crest on Left Chest (UV: x=1448, y=560 in 2048px)
    const cx = 1448;
    const cy = 560;
    ctx.fillStyle = app.clubId === 'real_madrid' ? '#FFFFFF' : '#004B96';
    ctx.beginPath();
    ctx.arc(cx, cy, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.stroke();

    if (app.clubId === 'real_madrid') {
      ctx.fillStyle = '#CFA63A';
      ctx.fillRect(cx - 32, cy - 88, 64, 24);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(cx - 20, cy - 80, 40, 8);
      ctx.strokeStyle = '#1D4ED8';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(cx - 42, cy - 42);
      ctx.lineTo(cx + 42, cy + 42);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx - 44, cy - 44, 44, 40);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(cx - 28, cy - 44, 12, 40);
      ctx.fillRect(cx - 44, cy - 30, 44, 12);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(cx, cy - 44, 44, 40);
      ctx.fillStyle = '#9E003F';
      ctx.fillRect(cx + 8, cy - 44, 10, 40);
      ctx.fillRect(cx + 26, cy - 44, 10, 40);
      ctx.fillStyle = '#004B96';
      ctx.fillRect(cx - 44, cy + 4, 88, 36);
      ctx.fillStyle = '#9E003F';
      ctx.fillRect(cx - 24, cy + 4, 16, 36);
      ctx.fillRect(cx + 8, cy + 4, 16, 36);
    }

    // Crisp Front Chest Sponsor
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = sponsorColor;
    ctx.font = '800 88px Archivo, sans-serif';
    ctx.fillText(app.clubId === 'real_madrid' ? 'IK 2026' : 'EL CLÁSICO', 1260, 824);
    ctx.fillStyle = accent;
    ctx.font = '800 42px Archivo, sans-serif';
    ctx.fillText(app.clubId === 'real_madrid' ? 'MADRID 11–12' : 'FCB 11–12', 1260, 912);

    // Back Surname (UV: x=480, y=1120 in 2048px)
    ctx.font = '800 92px Archivo, sans-serif';
    ctx.fillStyle = numColor;
    ctx.strokeStyle = numOutline;
    ctx.lineWidth = 10;
    const surname = app.shortName.toUpperCase().slice(0, 11);
    ctx.strokeText(surname, 480, 1120);
    ctx.fillText(surname, 480, 1120);

    // Back Jersey Number (UV: x=480, y=1448 in 2048px)
    ctx.font = '800 416px "Spline Sans Mono", monospace';
    ctx.lineWidth = 20;
    ctx.strokeText(String(app.number), 480, 1448);
    ctx.fillText(String(app.number), 480, 1448);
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
  maxAnisotropy: number
): THREE.CanvasTexture {
  const texSize = 512;
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = texSize;
  canvas.height = texSize;
  const ctx = canvas.getContext('2d')!;

  if (baseImg) {
    ctx.drawImage(baseImg, 0, 0, texSize, texSize);
    const imgData = ctx.getImageData(0, 0, texSize, texSize);
    const c = new THREE.Color(tintHex);
    const d = imgData.data;
    const boost = kind === 'shoes' ? 1.4 : 1.2;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = Math.min(255, d[i] * c.r * boost);
      d[i + 1] = Math.min(255, d[i + 1] * c.g * boost);
      d[i + 2] = Math.min(255, d[i + 2] * c.b * boost);
    }
    ctx.putImageData(imgData, 0, 0);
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
    // Sculpted Ronaldo swept undercut pompadour crest made of layered angled strand cards
    const topGeo = makeCurvedCard(11.5, 16.5, 3.2);
    const sideGeo = makeCurvedCard(8.5, 13.5, 2.2);
    const frontGeo = makeCurvedCard(10.5, 11.5, 2.8);

    [
      { g: topGeo, p: [0.2, 22.8, 1.5], r: [-Math.PI / 2 + 0.18, 0.05, -0.14] },
      { g: topGeo, p: [0.8, 23.6, 2.6], r: [-Math.PI / 2 + 0.25, 0.12, -0.2] },
      { g: frontGeo, p: [0.6, 22.0, 8.2], r: [-0.95, 0.15, -0.18] },
      { g: sideGeo, p: [-3.2, 21.8, 2.4], r: [-Math.PI / 2 + 0.35, -0.35, -0.1] },
      { g: sideGeo, p: [3.6, 21.5, 2.4], r: [-Math.PI / 2 + 0.35, 0.35, -0.22] },
    ].forEach((c) => {
      const m = new THREE.Mesh(c.g, cardMat);
      m.position.set(c.p[0], c.p[1], c.p[2]);
      m.rotation.set(c.r[0], c.r[1], c.r[2]);
      m.castShadow = false;
      parentBone.add(m);
    });
  } else if (style === 'messi_swept') {
    // Natural layered 2011-12 Messi swept fringe & crown hair-cards
    const crownGeo = makeCurvedCard(14.0, 15.0, 3.6);
    const fringeGeo = makeCurvedCard(13.5, 9.5, 2.4);
    const templeGeo = makeCurvedCard(8.5, 11.0, 1.8);

    [
      { g: crownGeo, p: [0, 22.2, 0.8], r: [-Math.PI / 2 + 0.14, 0, 0.1] },
      { g: fringeGeo, p: [-0.6, 19.6, 8.6], r: [-0.38, -0.12, 0.2] },
      { g: fringeGeo, p: [1.0, 20.1, 8.2], r: [-0.46, 0.1, 0.15] },
      { g: templeGeo, p: [-8.2, 16.5, 1.5], r: [0.1, -Math.PI / 2 + 0.2, 0.08] },
      { g: templeGeo, p: [8.2, 16.5, 1.5], r: [0.1, Math.PI / 2 - 0.2, -0.08] },
    ].forEach((c) => {
      const m = new THREE.Mesh(c.g, cardMat);
      m.position.set(c.p[0], c.p[1], c.p[2]);
      m.rotation.set(c.r[0], c.r[1], c.r[2]);
      m.castShadow = false;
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
      parentBone.add(m);
    });

    if (style === 'headband_long') {
      const bandGeo = new THREE.TorusGeometry(10.4, 0.72, 10, 28);
      const bandMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
      disposables.push(bandGeo, bandMat);
      const headband = new THREE.Mesh(bandGeo, bandMat);
      headband.rotation.x = Math.PI / 2 - 0.18;
      headband.position.set(0, 16.5, 0.8);
      parentBone.add(headband);
    }
  }
}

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

  const shortsHex =
    app.playerId === 'referee' || app.isGk
      ? '#111827'
      : app.clubId === 'real_madrid'
      ? app.kitVariant === 'home'
        ? '#FAFCFF'
        : '#0F172A'
      : app.kitVariant === 'home'
      ? '#004B96'
      : '#0F172A';

  const socksHex = shortsHex;
  const accentHex =
    app.playerId === 'referee'
      ? '#FACC15'
      : app.clubId === 'real_madrid'
      ? app.kitVariant === 'home'
        ? '#CFA63A'
        : '#00A3FF'
      : app.kitVariant === 'home'
      ? '#9E003F'
      : '#38BDF8';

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

  const skinNormalTex = getSharedSkinNormalTexture();
  const fabricNormalTex = getSharedFabricNormalTexture();

  const bodyTex = createBodySkinTexture(assets, trait, app.playerId, maxAnisotropy);
  const shirtTex = createKitShirtTexture(assets, app, maxAnisotropy);
  const shortsTex = createTintedFabricTexture(
    assets.shortsBaseImg,
    shortsHex,
    app.playerId === 'referee' ? null : accentHex,
    'shorts',
    maxAnisotropy
  );
  const socksTex = createTintedFabricTexture(
    assets.socksBaseImg,
    socksHex,
    app.playerId === 'referee' ? null : accentHex,
    'socks',
    maxAnisotropy
  );
  const shoesTex = createTintedFabricTexture(
    assets.shoesBaseImg,
    bootHex,
    bootAccent,
    'shoes',
    maxAnisotropy
  );

  // Calibrated fast PBR Materials (clearcoat reserved for boots to keep 60 FPS across 23 players)
  const bodyMat = new THREE.MeshStandardMaterial({
    map: bodyTex,
    normalMap: skinNormalTex,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughness: 0.48,
    metalness: 0.02,
    envMapIntensity: 0.85,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    map: shirtTex,
    normalMap: fabricNormalTex,
    normalScale: new THREE.Vector2(0.36, 0.36),
    roughness: 0.68,
    metalness: 0.04,
    envMapIntensity: 0.78,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    map: shortsTex,
    normalMap: fabricNormalTex,
    normalScale: new THREE.Vector2(0.3, 0.3),
    roughness: 0.74,
    metalness: 0.03,
  });
  const socksMat = new THREE.MeshStandardMaterial({
    map: socksTex,
    normalMap: fabricNormalTex,
    normalScale: new THREE.Vector2(0.26, 0.26),
    roughness: 0.76,
    metalness: 0.03,
  });
  const shoesMat = new THREE.MeshPhysicalMaterial({
    map: shoesTex,
    roughness: 0.18,
    metalness: 0.32,
    clearcoat: 0.78,
    clearcoatRoughness: 0.16,
  });

  disposables.push(bodyTex, shirtTex, shortsTex, socksTex, shoesTex, bodyMat, shirtMat, shortsMat, socksMat, shoesMat);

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
      mesh.material = bodyMat;
    } else if (mesh.name.includes('Shirt') || matName === 'Shirt_Material') {
      mesh.material = shirtMat;
    } else if (mesh.name.includes('Shorts') || matName === 'Shorts_Material') {
      mesh.material = shortsMat;
    } else if (mesh.name.includes('Socks') || matName === 'Socks_Material') {
      mesh.material = socksMat;
    } else if (mesh.name.includes('Shoes') || matName === 'Shoes_Material') {
      mesh.material = shoesMat;
    } else if (mesh.name.includes('Hair') || matName === 'Ch38_hair') {
      mesh.castShadow = false;
      // Preserve Ch38_hair's native 8k-vertex sculpted strands and built-in Hair-Hair normalMap!
      const hairClone = (origMat as THREE.MeshStandardMaterial).clone();
      hairClone.color.set(trait.hairTint);
      hairClone.roughness = trait.hairStyle === 'ronaldo_fade' ? 0.38 : 0.56;
      hairClone.metalness = 0.08;
      hairClone.alphaTest = 0.32;
      hairClone.transparent = false;
      hairClone.side = THREE.DoubleSide;
      if (trait.hairStyle === 'buzz') {
        mesh.scale.set(0.95, 0.96, 0.95);
      } else if (trait.hairStyle === 'ronaldo_fade') {
        // Taper sides slightly to showcase sharp undercut + crest cards
        mesh.scale.set(0.94, 1.01, 0.98);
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
    bones.leftArm.add(band);
  }

  // 3D Padded Goalkeeper Gloves (Casillas & Valdés)
  if (app.isGk && bones.leftHand && bones.rightHand) {
    const gloveGeo = new THREE.SphereGeometry(5.6, 14, 12);
    const cuffGeo = new THREE.CylinderGeometry(4.4, 4.2, 6.2, 12);
    const gloveMat = new THREE.MeshPhysicalMaterial({
      color: app.clubId === 'real_madrid' ? 0xf8fafc : 0xfef3c7,
      roughness: 0.42,
      clearcoat: 0.25,
    });
    const cuffMat = new THREE.MeshStandardMaterial({
      color: app.clubId === 'real_madrid' ? 0x10b981 : 0xf59e0b,
      roughness: 0.52,
    });
    disposables.push(gloveGeo, cuffGeo, gloveMat, cuffMat);

    [bones.leftHand, bones.rightHand].forEach((hand) => {
      const palm = new THREE.Mesh(gloveGeo, gloveMat);
      palm.scale.set(0.95, 1.38, 0.58);
      palm.position.set(0, 7.5, 0);
      hand.add(palm);

      const cuff = new THREE.Mesh(cuffGeo, cuffMat);
      cuff.position.set(0, 1.0, 0);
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
    bones.leftForeArm.add(leftTape);

    const rightTape = new THREE.Mesh(tapeGeo, tapeMat);
    rightTape.position.y = 19;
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

  return {
    root,
    modelGroup,
    refCardMesh: null,
    mixer,
    actions,
    currentLocomotion: 'idle',
    lastOneShot: 'none',
    bones,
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
  celebration?: 'siuuu' | 'skyward' | 'slide' | 'hug' | 'motivate' | 'argue' | 'handshake' | null;
  celebrationTime?: number;
  interaction?: PlayerInteraction | null;
  interactionTime?: number;
  lookAtAngle?: number;
}

function transitionLocomotion(rig: PlayerRig, next: LocomotionState, fadeSec = 0.14) {
  if (rig.currentLocomotion === next) return;
  const prevAction = rig.actions[rig.currentLocomotion];
  const nextAction = rig.actions[next] ?? rig.actions.run ?? rig.actions.idle;
  if (nextAction) {
    nextAction.reset();
    nextAction.setEffectiveWeight(1);
    nextAction.play();
    if (prevAction && prevAction !== nextAction) {
      prevAction.crossFadeTo(nextAction, fadeSec, true);
    }
  }
  rig.currentLocomotion = next;
}

const _axisX = new THREE.Vector3(1, 0, 0);
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);
const _qTmp = new THREE.Quaternion();

function rotateParentSpace(bone: THREE.Bone | null, axis: THREE.Vector3, angle: number) {
  if (!bone || angle === 0) return;
  bone.quaternion.premultiply(_qTmp.setFromAxisAngle(axis, angle));
}

export function animatePlayerRig(rig: PlayerRig, anim: AnimationInput) {
  const isRonaldo = anim.playerId === 'ronaldo';
  const isMessi = anim.playerId === 'messi';
  const dt = Math.max(0.001, anim.dt);
  const turnRate = anim.turnRate ?? 0;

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

  // 2. Locomotion state & speed scaling on skeletal mixer
  if (anim.celebration === 'siuuu') {
    const ct = anim.celebrationTime ?? 0;
    if (ct < 0.72) {
      transitionLocomotion(rig, 'run', 0.08);
      if (rig.actions.run) rig.actions.run.timeScale = 1.5;
    } else {
      transitionLocomotion(rig, 'idle', 0.1);
    }
  } else if (anim.celebration === 'hug') {
    if (anim.speed > 1.4) {
      transitionLocomotion(rig, 'run', 0.08);
      if (rig.actions.run) rig.actions.run.timeScale = 1.32;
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
    if (anim.celebration === 'siuuu') {
      if (ct < 0.72) {
        // Phase 1: Sprint toward corner flag pumping fist
        rig.modelGroup.position.y = Math.abs(Math.sin(ct * 14)) * 0.06;
        rotateParentSpace(b.rightShoulder, _axisZ, -0.72);
        rotateParentSpace(b.rightForeArm, _axisX, -0.65);
      } else if (ct < 1.32) {
        // Phase 2: Iconic soar & 180° mid-air spin
        const p = (ct - 0.72) / 0.6;
        const arc = Math.sin(p * Math.PI);
        rig.modelGroup.position.y = arc * 1.18;
        rig.modelGroup.rotation.y = p * Math.PI;
        rotateParentSpace(b.leftShoulder, _axisZ, 0.6 * arc);
        rotateParentSpace(b.rightShoulder, _axisZ, -0.6 * arc);
        rotateParentSpace(b.leftLeg, _axisX, 0.55 * arc);
        rotateParentSpace(b.rightLeg, _axisX, 0.55 * arc);
      } else {
        // Phase 3: SIUUU wide power stance facing the stands
        const impact = Math.max(0, 1 - (ct - 1.32) * 4);
        rig.modelGroup.position.y = -0.14 - impact * 0.06;
        rig.modelGroup.rotation.y = Math.PI;
        rotateParentSpace(b.spine2, _axisX, -0.24);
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
    } else if (anim.celebration === 'hug') {
      const hop = anim.speed < 1.4 ? Math.abs(Math.sin(anim.elapsed * 7.5)) * 0.14 : 0;
      rig.modelGroup.position.y = hop;
      rotateParentSpace(b.leftShoulder, _axisX, -0.92);
      rotateParentSpace(b.rightShoulder, _axisX, -0.92);
      rotateParentSpace(b.leftArm, _axisY, 0.42);
      rotateParentSpace(b.rightArm, _axisY, -0.42);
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
      rotateParentSpace(b.leftShoulder, _axisZ, 1.35);
      rotateParentSpace(b.rightShoulder, _axisZ, -1.35);
      rotateParentSpace(b.leftShoulder, _axisX, -0.45);
      rotateParentSpace(b.rightShoulder, _axisX, -0.45);
      rotateParentSpace(b.head, _axisX, -0.38);
      return;
    } else {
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
      // Iconic Overhead Bicycle Kick: soaring jump + inverted back-arch + vertical scissoring strike!
      rig.modelGroup.position.y = 0.25 + arc * 1.18;
      rig.modelGroup.rotation.x = -arc * 2.15;
      rotateParentSpace(b.spine, _axisX, -arc * 0.45);
      rotateParentSpace(b.leftUpLeg, _axisX, -arc * 0.85);
      rotateParentSpace(b.rightUpLeg, _axisX, -arc * 1.78 + p * 0.4);
      rotateParentSpace(b.rightLeg, _axisX, 0.15);
      rotateParentSpace(b.leftShoulder, _axisZ, arc * 0.75);
      rotateParentSpace(b.rightShoulder, _axisZ, -arc * 0.75);
      return;
    } else if (style === 'scissor') {
      // Acrobatic Side-Scissor Volley
      rig.modelGroup.position.y = 0.15 + arc * 0.78;
      rig.modelGroup.rotation.z = arc * 0.96;
      rig.modelGroup.rotation.x = -arc * 0.65;
      rotateParentSpace(b.rightUpLeg, _axisX, -arc * 1.32);
      rotateParentSpace(b.rightUpLeg, _axisZ, arc * 0.52);
      rotateParentSpace(b.leftShoulder, _axisZ, arc * 0.85);
      rotateParentSpace(b.rightShoulder, _axisZ, -arc * 0.6);
      return;
    } else if (style === 'volley') {
      // First-Time Mid-Air Volley
      rig.modelGroup.position.y = arc * 0.46;
      rig.modelGroup.rotation.z = arc * 0.42;
      rotateParentSpace(b.spine2, _axisY, arc * 0.38);
      rotateParentSpace(b.rightUpLeg, _axisX, -arc * 1.15);
      rotateParentSpace(b.leftShoulder, _axisZ, arc * 0.52);
      return;
    } else if (style === 'power' || style === 'knuckle' || style === 'curve') {
      // Signature Ronaldo Tomahawk / Knuckleball / Whipped Curler
      rig.modelGroup.rotation.z = -arc * 0.28;
      rotateParentSpace(b.spine2, _axisX, -arc * 0.18);
      rotateParentSpace(b.leftShoulder, _axisZ, arc * 0.62);
      rotateParentSpace(b.rightShoulder, _axisZ, -arc * 0.44);
      rotateParentSpace(b.rightUpLeg, _axisX, p < 0.45 ? 0.48 : -0.82 * arc);
      return;
    } else if (style === 'chip') {
      // Delicate Lobbed Chip Follow-Through
      rig.modelGroup.position.y = arc * 0.12;
      rotateParentSpace(b.spine2, _axisX, -arc * 0.12);
      rotateParentSpace(b.rightUpLeg, _axisX, -arc * 0.62);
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
    const p = 1 - (anim.headerTimer ?? 0) / 0.46;
    const leap = Math.sin(clampVal(p, 0, 1) * Math.PI) * (isRonaldo ? 0.92 : 0.58);
    rig.modelGroup.position.y = leap;
    rotateParentSpace(b.spine2, _axisX, Math.sin(clampVal(p, 0, 1) * Math.PI) * -0.24);
    rotateParentSpace(b.leftShoulder, _axisZ, Math.sin(clampVal(p, 0, 1) * Math.PI) * 0.45);
    rotateParentSpace(b.rightShoulder, _axisZ, -Math.sin(clampVal(p, 0, 1) * Math.PI) * 0.45);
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
      rotateParentSpace(b.spine2, _axisX, anim.isSprinting ? -0.14 : -0.08);
    } else if (isMessi) {
      rotateParentSpace(b.spine2, _axisX, 0.14);
      rig.modelGroup.position.y -= 0.03;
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
      rotateParentSpace(b.spine2, _axisX, breath * 0.025);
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
