import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { ClubId, KitVariant } from '../types/game';
import { LoadedPlayerAssets } from './playerAssetLoader';

export interface PlayerRig {
  root: THREE.Group;
  modelGroup: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: {
    idle: THREE.AnimationAction | null;
    walk: THREE.AnimationAction | null;
    run: THREE.AnimationAction | null;
    pass: THREE.AnimationAction | null;
    shot: THREE.AnimationAction | null;
    header: THREE.AnimationAction | null;
  };
  currentLocomotion: 'idle' | 'walk' | 'run';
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
  hairHex: string;
  hairStyle: 'ronaldo_fade' | 'messi_swept' | 'curly_mane' | 'headband_long' | 'buzz' | 'short';
  facialHair: 'none' | 'stubble' | 'messi_beard' | 'full_beard';
  heightScale: number;
  buildScale: number;
  wristTape: boolean;
}

function getAppearanceTrait(playerId: string): AppearanceTrait {
  switch (playerId) {
    case 'ronaldo':
      return {
        skin: '#da986e',
        hairHex: '#130d0a',
        hairStyle: 'ronaldo_fade',
        facialHair: 'none',
        heightScale: 1.18,
        buildScale: 1.17,
        wristTape: true,
      };
    case 'messi':
      return {
        skin: '#ebb992',
        hairHex: '#281b12',
        hairStyle: 'messi_swept',
        facialHair: 'messi_beard',
        heightScale: 1.05,
        buildScale: 1.06,
        wristTape: false,
      };
    case 'puyol':
      return {
        skin: '#deb089',
        hairHex: '#2c1e12',
        hairStyle: 'curly_mane',
        facialHair: 'stubble',
        heightScale: 1.12,
        buildScale: 1.16,
        wristTape: false,
      };
    case 'ramos':
      return {
        skin: '#dda67c',
        hairHex: '#291c13',
        hairStyle: 'headband_long',
        facialHair: 'stubble',
        heightScale: 1.15,
        buildScale: 1.14,
        wristTape: true,
      };
    case 'benzema':
      return {
        skin: '#dba37a',
        hairHex: '#151210',
        hairStyle: 'buzz',
        facialHair: 'full_beard',
        heightScale: 1.15,
        buildScale: 1.16,
        wristTape: true,
      };
    case 'iniesta':
      return {
        skin: '#f0c7a8',
        hairHex: '#31251d',
        hairStyle: 'short',
        facialHair: 'none',
        heightScale: 1.07,
        buildScale: 1.06,
        wristTape: false,
      };
    case 'xavi':
      return {
        skin: '#e4b592',
        hairHex: '#231913',
        hairStyle: 'short',
        facialHair: 'stubble',
        heightScale: 1.07,
        buildScale: 1.06,
        wristTape: false,
      };
    case 'casillas':
    case 'valdes':
      return {
        skin: '#e1b08a',
        hairHex: '#201712',
        hairStyle: 'short',
        facialHair: 'stubble',
        heightScale: 1.15,
        buildScale: 1.14,
        wristTape: false,
      };
    default:
      return {
        skin: '#e2b28b',
        hairHex: '#1c1512',
        hairStyle: 'short',
        facialHair: 'none',
        heightScale: 1.12,
        buildScale: 1.1,
        wristTape: false,
      };
  }
}

/**
 * Generates a high-resolution 1024x1024 anatomical skin & likeness texture aligned to Ch38_Body UV atlas.
 * (In Ch38_Body UV, the face is oriented horizontally: forehead x~120, brow x~225, eyes x~260, mouth x~368, chin x~456, centerline y=512).
 */
function createBodySkinTexture(
  assets: LoadedPlayerAssets,
  trait: AppearanceTrait,
  playerId: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.drawImage(assets.bodyBwImg, 0, 0, size, size);
  const imgData = ctx.getImageData(0, 0, size, size);
  const c = new THREE.Color(trait.skin);
  // Slightly warm athletic skin multiplier
  const mr = c.r * 1.12;
  const mg = c.g * 1.08;
  const mb = c.b * 1.04;
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = Math.min(255, d[i] * mr);
    d[i + 1] = Math.min(255, d[i + 1] * mg);
    d[i + 2] = Math.min(255, d[i + 2] * mb);
  }
  ctx.putImageData(imgData, 0, 0);

  // Composite sclera, iris & lip detail layer
  ctx.drawImage(assets.bodyDetailsImg, 0, 0, size, size);

  const isRonaldo = playerId === 'ronaldo';
  const isMessi = playerId === 'messi';

  // Sculpted jawline & cheekbone contour shading
  if (isRonaldo) {
    ctx.fillStyle = 'rgba(118, 66, 38, 0.28)';
    ctx.beginPath();
    ctx.ellipse(340, 412, 34, 16, 0.25, 0, Math.PI * 2);
    ctx.ellipse(340, 612, 34, 16, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Sharp determined Ronaldo eyebrows
    ctx.strokeStyle = '#120c09';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(222, 420);
    ctx.quadraticCurveTo(212, 456, 226, 488);
    ctx.moveTo(226, 536);
    ctx.quadraticCurveTo(212, 568, 222, 604);
    ctx.stroke();

    // Subtle sharp temple hairline fade
    ctx.fillStyle = trait.hairHex;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.moveTo(95, 340);
    ctx.lineTo(220, 330);
    ctx.lineTo(135, 375);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(95, 684);
    ctx.lineTo(220, 694);
    ctx.lineTo(135, 649);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Facial hair for Messi & bearded teammates
  if (trait.facialHair === 'messi_beard' || trait.facialHair === 'full_beard') {
    ctx.fillStyle = trait.hairHex;
    ctx.globalAlpha = trait.facialHair === 'full_beard' ? 0.72 : 0.62;
    ctx.beginPath();
    ctx.moveTo(318, 362);
    ctx.quadraticCurveTo(458, 385, 482, 512);
    ctx.quadraticCurveTo(458, 639, 318, 662);
    ctx.quadraticCurveTo(395, 580, 400, 512);
    ctx.quadraticCurveTo(395, 444, 318, 362);
    ctx.fill();

    // Mustache
    ctx.beginPath();
    ctx.ellipse(348, 512, 11, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    if (isMessi) {
      // Soft intense Messi eyebrows
      ctx.strokeStyle = trait.hairHex;
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(226, 424);
      ctx.quadraticCurveTo(218, 456, 228, 488);
      ctx.moveTo(228, 536);
      ctx.quadraticCurveTo(218, 568, 226, 600);
      ctx.stroke();
    }
  } else if (trait.facialHair === 'stubble') {
    ctx.fillStyle = trait.hairHex;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.ellipse(408, 512, 58, 108, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an authentic 1024x1024 kit jersey texture aligned to Ch38_Shirt UV atlas:
 * - Front chest: x 380..960, y 70..690 (Club crest x=724, y=280; Sponsor x=630, y=420)
 * - Back: x 0..480, y 410..1020 (Surname x=240, y=566; Number x=240, y=724)
 * - Sleeves: top-left (x 0..450, y 0..320) & bottom-right (x 410..890, y 696..1024)
 */
function createKitShirtTexture(
  assets: LoadedPlayerAssets,
  app: PlayerAppearance,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  let base = '#FAFCFF';
  let stripe = '#EEF2F8';
  let accent = '#CFA63A';
  let numColor = '#111827';
  let numOutline = '#CFA63A';
  let sponsorColor = '#1E293B';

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
      stripe = '#F1F5FA';
      accent = '#CFA63A'; // Iconic 2011-12 Real Madrid metallic gold
      numColor = '#111827';
      numOutline = '#CFA63A';
      sponsorColor = '#1E293B';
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
      // Iconic 2011-12 FC Barcelona claret & royal blue stripes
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
    // Bold Blaugrana vertical stripes across front & back UV islands
    ctx.fillStyle = stripe;
    for (let x = 0; x < size; x += 96) {
      ctx.fillRect(x, 0, 48, size);
    }
  } else {
    // Subtle athletic jacquard pin-stripes
    ctx.fillStyle = stripe;
    for (let x = 0; x < size; x += 32) {
      ctx.fillRect(x, 0, 5, size);
    }
  }

  // Breathable mesh micro-texture lines
  ctx.fillStyle = 'rgba(0, 0, 0, 0.025)';
  for (let y = 0; y < size; y += 6) {
    ctx.fillRect(0, y, size, 2);
  }

  // Overlay authentic GLB fabric shadows, collar stitching & seams underneath badges/numbers
  if (assets.shirtOverlayImg) {
    ctx.save();
    ctx.globalAlpha = 0.58;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(assets.shirtOverlayImg, 0, 0, size, size);
    ctx.restore();
  }

  // Collar & Hem & 2011-12 Sleeve Accent Stripes
  if (app.clubId === 'real_madrid' && app.kitVariant === 'home' && !app.isGk && app.playerId !== 'referee') {
    // 2011-12 Gold collar trim (front & back necklines)
    ctx.strokeStyle = accent;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(632, 82, 118, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(142, 405, 195, 18);

    // 2011-12 Triple gold stripes along top-left & bottom-right sleeves
    ctx.save();
    ctx.translate(210, 140);
    ctx.rotate(-0.42);
    [-16, 0, 16].forEach((off) => {
      ctx.fillStyle = accent;
      ctx.fillRect(-190, off - 4, 340, 8);
    });
    ctx.restore();

    ctx.save();
    ctx.translate(640, 865);
    ctx.rotate(0.42);
    [-16, 0, 16].forEach((off) => {
      ctx.fillStyle = accent;
      ctx.fillRect(-190, off - 4, 340, 8);
    });
    ctx.restore();
  } else if (app.clubId === 'fc_barcelona' && app.kitVariant === 'home' && !app.isGk && app.playerId !== 'referee') {
    // Barcelona gold/blue collar & sleeve cuff band
    ctx.strokeStyle = accent;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(632, 82, 118, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(142, 405, 195, 16);
  }

  if (app.playerId !== 'referee') {
    // Embroidered Club Crest on Left Chest (exact Ch38_Shirt crest UV: x=724, y=280)
    const cx = 724;
    const cy = 280;
    ctx.fillStyle = app.clubId === 'real_madrid' ? '#FFFFFF' : '#004B96';
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Crown/badge detail on Real Madrid crest
    if (app.clubId === 'real_madrid') {
      ctx.fillStyle = '#CFA63A';
      ctx.fillRect(cx - 14, cy - 42, 28, 10);
      ctx.strokeStyle = '#1D4ED8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - 20, cy - 20);
      ctx.lineTo(cx + 20, cy + 20);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#9E003F';
      ctx.fillRect(cx - 22, cy - 22, 44, 18);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(cx - 22, cy + 4, 44, 16);
    }

    // Front Chest Sponsor Print (centered on chest x=630, y=420)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = sponsorColor;
    ctx.font = '800 44px Archivo, sans-serif';
    ctx.fillText(app.clubId === 'real_madrid' ? 'IK 2026' : 'EL CLÁSICO', 630, 412);
    ctx.fillStyle = accent;
    ctx.font = '800 22px Archivo, sans-serif';
    ctx.fillText(app.clubId === 'real_madrid' ? 'MADRID 11–12' : 'FCB 11–12', 630, 456);

    // Back Surname (exact Ch38_Shirt back UV: x=240, y=560)
    ctx.font = '800 46px Archivo, sans-serif';
    ctx.fillStyle = numColor;
    ctx.strokeStyle = numOutline;
    ctx.lineWidth = 5;
    const surname = app.shortName.toUpperCase().slice(0, 11);
    ctx.strokeText(surname, 240, 560);
    ctx.fillText(surname, 240, 560);

    // Back Jersey Number (exact Ch38_Shirt back UV: x=240, y=724)
    ctx.font = '800 208px "Spline Sans Mono", monospace';
    ctx.lineWidth = 10;
    ctx.strokeText(String(app.number), 240, 724);
    ctx.fillText(String(app.number), 240, 724);
  } else {
    // Referee breast pocket & FIFA badge
    ctx.fillStyle = accent;
    ctx.fillRect(700, 250, 50, 62);
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 18px Archivo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('REF', 725, 281);
  }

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
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (baseImg) {
    ctx.drawImage(baseImg, 0, 0, size, size);
    const imgData = ctx.getImageData(0, 0, size, size);
    const c = new THREE.Color(tintHex);
    const d = imgData.data;
    // Preserve bright highlights & lace contrast on shoes
    const boost = kind === 'shoes' ? 1.35 : 1.18;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = Math.min(255, d[i] * c.r * boost);
      d[i + 1] = Math.min(255, d[i + 1] * c.g * boost);
      d[i + 2] = Math.min(255, d[i + 2] * c.b * boost);
    }
    ctx.putImageData(imgData, 0, 0);
  } else {
    ctx.fillStyle = tintHex;
    ctx.fillRect(0, 0, size, size);
  }

  if (accentHex) {
    if (kind === 'shorts') {
      // Accent stripes along left & right outer shorts seams
      ctx.save();
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.9;
      ctx.translate(65, 130);
      ctx.rotate(0.62);
      ctx.fillRect(-10, -90, 20, 180);
      ctx.restore();

      ctx.save();
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.9;
      ctx.translate(455, 290);
      ctx.rotate(-0.34);
      ctx.fillRect(-10, -140, 20, 280);
      ctx.restore();
    } else if (kind === 'socks') {
      // Sock fold accent band
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.92;
      ctx.fillRect(178, 222, 16, 288);
      ctx.fillRect(368, 222, 16, 288);
      ctx.globalAlpha = 1;
    } else if (kind === 'shoes') {
      // Boot soleplate & side swoosh accent
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.72;
      ctx.fillRect(28, 30, 230, 130);
      ctx.fillRect(230, 310, 240, 165);
      ctx.globalAlpha = 1;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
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

  const bodyMat = new THREE.MeshStandardMaterial({
    map: bodyTex,
    roughness: 0.52,
    metalness: 0.02,
    envMapIntensity: 0.75,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    map: shirtTex,
    roughness: 0.72,
    metalness: 0.05,
    envMapIntensity: 0.65,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    map: shortsTex,
    roughness: 0.76,
    metalness: 0.04,
  });
  const socksMat = new THREE.MeshStandardMaterial({
    map: socksTex,
    roughness: 0.78,
    metalness: 0.03,
  });
  const shoesMat = new THREE.MeshStandardMaterial({
    map: shoesTex,
    roughness: 0.28,
    metalness: 0.26,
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
      else if (n.endsWith('LeftUpLeg')) bones.leftUpLeg = b;
      else if (n.endsWith('RightUpLeg')) bones.rightUpLeg = b;
      else if (n.endsWith('LeftLeg')) bones.leftLeg = b;
      else if (n.endsWith('RightLeg')) bones.rightLeg = b;
    }

    const mesh = obj as THREE.SkinnedMesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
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
      const hairClone = (origMat as THREE.MeshStandardMaterial).clone();
      hairClone.color.set(trait.hairHex);
      hairClone.roughness = 0.72;
      hairClone.metalness = 0.08;
      hairClone.alphaTest = 0.25;
      hairClone.transparent = true;
      hairClone.depthWrite = true;
      disposables.push(hairClone);
      mesh.material = hairClone;
    }
  });

  // Bone-attached signature details (Note: Ch38 skeleton coordinates are in cm because root has 0.01 scale)
  if (bones.head) {
    const hairAccentMat = new THREE.MeshStandardMaterial({
      color: trait.hairHex,
      roughness: 0.72,
      metalness: 0.08,
    });
    disposables.push(hairAccentMat);

    if (trait.hairStyle === 'ronaldo_fade') {
      // Sculpted Ronaldo 2011-12 undercut pompadour & side-part peak
      const quiffGeo = new THREE.BoxGeometry(9.5, 5.2, 16.5);
      const peakGeo = new THREE.SphereGeometry(5.2, 12, 10);
      disposables.push(quiffGeo, peakGeo);

      const quiff = new THREE.Mesh(quiffGeo, hairAccentMat);
      quiff.position.set(0.8, 17.8, 2.2);
      quiff.rotation.z = -0.14;
      quiff.rotation.x = -0.08;
      bones.head.add(quiff);

      const peak = new THREE.Mesh(peakGeo, hairAccentMat);
      peak.position.set(1.2, 17.4, 8.6);
      peak.scale.set(0.92, 0.72, 0.9);
      bones.head.add(peak);
    } else if (trait.hairStyle === 'messi_swept') {
      // Classic Messi swept fringe & crown volume
      const fringeGeo = new THREE.BoxGeometry(12.8, 3.8, 14.5);
      disposables.push(fringeGeo);
      const fringe = new THREE.Mesh(fringeGeo, hairAccentMat);
      fringe.position.set(-0.6, 16.8, 3.2);
      fringe.rotation.z = 0.12;
      bones.head.add(fringe);
    } else if (trait.hairStyle === 'curly_mane' || trait.hairStyle === 'headband_long') {
      const maneGeo = new THREE.SphereGeometry(trait.hairStyle === 'curly_mane' ? 12.5 : 10.5, 12, 10);
      disposables.push(maneGeo);
      const mane = new THREE.Mesh(maneGeo, hairAccentMat);
      mane.position.set(0, 5.5, -8.5);
      bones.head.add(mane);

      if (trait.hairStyle === 'headband_long') {
        const bandGeo = new THREE.TorusGeometry(11.4, 0.9, 6, 20);
        const bandMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
        disposables.push(bandGeo, bandMat);
        const headband = new THREE.Mesh(bandGeo, bandMat);
        headband.rotation.x = Math.PI / 2 - 0.18;
        headband.position.set(0, 13.5, 0.6);
        bones.head.add(headband);
      }
    }
  }

  // Captain Armband
  if (app.isCaptain && bones.leftArm) {
    const bandGeo = new THREE.CylinderGeometry(6.3, 6.0, 6.5, 14);
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.36 });
    disposables.push(bandGeo, bandMat);
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.position.y = 14;
    bones.leftArm.add(band);
  }

  // White Wrist Tape (Ronaldo / Ramos / Benzema)
  if (trait.wristTape && !app.isGk && bones.leftForeArm && bones.rightForeArm) {
    const tapeGeo = new THREE.CylinderGeometry(4.2, 4.0, 5.5, 12);
    const tapeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78 });
    disposables.push(tapeGeo, tapeMat);
    const leftTape = new THREE.Mesh(tapeGeo, tapeMat);
    leftTape.position.y = 19;
    bones.leftForeArm.add(leftTape);

    const rightTape = new THREE.Mesh(tapeGeo, tapeMat);
    rightTape.position.y = 19;
    bones.rightForeArm.add(rightTape);
  }

  // Soft contact shadow directly under cleats
  const shadowGeo = new THREE.CircleGeometry(0.54, 20);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x04070f,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  disposables.push(shadowGeo, shadowMat);
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.022;
  root.add(contactShadow);

  // Skeletal AnimationMixer + GLB Clip Mapping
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

  // NOTE: Use sk.soccer_idle (facing +Z) rather than sk.idle.anim (turned 43deg sideways!)
  const actions: PlayerRig['actions'] = {
    idle: mkAction('sk.soccer_idle') ?? mkAction('sk.offensive_idle.anim'),
    walk: mkAction('sk.walking.anim'),
    run: mkAction('sk.jog_forward'),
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

  const ringGeo = new THREE.RingGeometry(0.62, 0.86, 32);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x00a3ff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  const arrowGeo = new THREE.ConeGeometry(0.24, 0.4, 3);
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0x00a3ff });
  disposables.push(ringGeo, ringMat, arrowGeo, arrowMat);

  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.036;
  group.add(ring);

  const arrow = new THREE.Mesh(arrowGeo, arrowMat);
  arrow.rotation.x = Math.PI / 2;
  arrow.position.set(0, 0.07, 1.08);
  group.add(arrow);

  const headMarkerGeo = new THREE.ConeGeometry(0.24, 0.36, 4);
  const headMarkerMat = new THREE.MeshBasicMaterial({
    color: 0x00a3ff,
  });
  disposables.push(headMarkerGeo, headMarkerMat);
  const headMarker = new THREE.Mesh(headMarkerGeo, headMarkerMat);
  headMarker.rotation.x = Math.PI;
  headMarker.position.y = 2.58;
  group.add(headMarker);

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
  nameSprite.position.y = 3.04;
  nameSprite.scale.set(2.45, 0.6, 1);
  nameSprite.renderOrder = 20;
  group.add(nameSprite);

  let currentLabel = '';
  let popBoost = 0;

  const setPlayerLabel = (number: number, shortName: string) => {
    const key = `#${number} ${shortName}`;
    if (key === currentLabel) return;
    currentLabel = key;
    popBoost = 0.35;

    const ctx = labelCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 64);

    ctx.fillStyle = 'rgba(8, 14, 29, 0.88)';
    ctx.beginPath();
    ctx.roundRect(12, 10, 232, 44, 8);
    ctx.fill();

    ctx.strokeStyle = '#00A3FF';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#00A3FF';
    ctx.font = '800 22px "Spline Sans Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(number), 26, 33);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 22px Archivo, sans-serif';
    ctx.fillText(shortName.toUpperCase().slice(0, 10), 66, 33);

    labelTex.needsUpdate = true;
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

    if (!initialized) {
      curX = targetX;
      curZ = targetZ;
      initialized = true;
    } else {
      curX = THREE.MathUtils.damp(curX, targetX, 22, dt);
      curZ = THREE.MathUtils.damp(curZ, targetZ, 22, dt);
    }

    group.position.set(curX, 0, curZ);

    arrow.position.set(Math.sin(targetYaw) * 1.08, 0.07, Math.cos(targetYaw) * 1.08);
    arrow.rotation.y = targetYaw;

    popBoost = Math.max(0, popBoost - dt * 1.8);
    const hover = Math.sin(elapsed * 5.2) * 0.06;
    headMarker.position.y = 2.58 + hover;
    headMarker.rotation.y = elapsed * 2.1;
    headMarker.scale.setScalar(1 + popBoost);
    nameSprite.position.y = 3.04 + hover;
    ring.scale.setScalar(1 + popBoost * 0.35);
  };

  return {
    group,
    ring,
    arrow,
    headMarker,
    nameSprite,
    setPlayerLabel,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function createRefereeRig(assets: LoadedPlayerAssets, maxAnisotropy: number): PlayerRig {
  return createFootballerRig(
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
}

export interface AnimationInput {
  playerId?: string;
  dt: number;
  speed: number;
  elapsed: number;
  phaseOffset: number;
  isSprinting: boolean;
  isTackling: boolean;
  isSkill: boolean;
  kickTimer: number;
  isPassKick?: boolean;
  headerTimer?: number;
  diveDir: number;
  celebration?: 'siuuu' | 'skyward' | 'slide' | null;
  celebrationTime?: number;
}

function transitionLocomotion(
  rig: PlayerRig,
  next: 'idle' | 'walk' | 'run',
  fadeSec = 0.16
) {
  if (rig.currentLocomotion === next) return;
  const prevAction = rig.actions[rig.currentLocomotion];
  const nextAction = rig.actions[next];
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
      clipAction.setEffectiveTimeScale(wantOneShot === 'header' ? 1.5 : 1.75);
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
    if (ct < 0.25) {
      transitionLocomotion(rig, 'run', 0.08);
      if (rig.actions.run) rig.actions.run.timeScale = 1.45;
    } else {
      transitionLocomotion(rig, 'idle', 0.1);
    }
  } else if (wantOneShot === 'none') {
    if (anim.speed > 3.6) {
      transitionLocomotion(rig, 'run', 0.14);
      if (rig.actions.run) {
        rig.actions.run.timeScale = clampVal(
          (anim.speed / 7.2) * (anim.isSprinting ? 1.38 : 1.05),
          0.9,
          1.62
        );
      }
    } else if (anim.speed > 0.35) {
      transitionLocomotion(rig, 'walk', 0.16);
      if (rig.actions.walk) {
        rig.actions.walk.timeScale = clampVal(anim.speed / 2.2, 0.85, 1.45);
      }
    } else {
      transitionLocomotion(rig, 'idle', 0.18);
      if (rig.actions.idle) rig.actions.idle.timeScale = 1.0;
    }
  }

  rig.mixer.update(dt);

  // 3. Expressive parent-space bone overlays layered cleanly onto animated Mixamo skeleton
  const b = rig.bones;

  if (anim.celebration) {
    const ct = anim.celebrationTime ?? 0;
    if (anim.celebration === 'siuuu') {
      if (ct < 0.25) {
        rig.modelGroup.position.y = Math.abs(Math.sin(ct * 14)) * 0.06;
      } else if (ct < 0.85) {
        // Soaring 1.15m leap + 180-deg mid-air spin
        const p = (ct - 0.25) / 0.6;
        const arc = Math.sin(p * Math.PI);
        rig.modelGroup.position.y = arc * 1.15;
        rig.modelGroup.rotation.y = p * Math.PI;
        rotateParentSpace(b.leftShoulder, _axisZ, 0.55 * arc);
        rotateParentSpace(b.rightShoulder, _axisZ, -0.55 * arc);
        rotateParentSpace(b.leftLeg, _axisX, 0.55 * arc);
        rotateParentSpace(b.rightLeg, _axisX, 0.55 * arc);
      } else {
        // Iconic Cristiano Ronaldo wide-stance SIUUU power landing
        const impact = Math.max(0, 1 - (ct - 0.85) * 4);
        rig.modelGroup.position.y = -0.14 - impact * 0.06;
        rig.modelGroup.rotation.y = Math.PI;
        rotateParentSpace(b.spine2, _axisX, -0.22);
        rotateParentSpace(b.head, _axisX, -0.32);
        rotateParentSpace(b.leftUpLeg, _axisZ, -0.32);
        rotateParentSpace(b.rightUpLeg, _axisZ, 0.32);
        rotateParentSpace(b.leftUpLeg, _axisX, -0.2);
        rotateParentSpace(b.rightUpLeg, _axisX, -0.2);
        rotateParentSpace(b.leftLeg, _axisX, 0.38);
        rotateParentSpace(b.rightLeg, _axisX, 0.38);
        rotateParentSpace(b.leftShoulder, _axisZ, 0.35);
        rotateParentSpace(b.rightShoulder, _axisZ, -0.35);
        rotateParentSpace(b.leftShoulder, _axisX, 0.42);
        rotateParentSpace(b.rightShoulder, _axisX, 0.42);
      }
      return;
    } else if (anim.celebration === 'skyward') {
      // Messi iconic pointing both arms skyward
      rotateParentSpace(b.leftShoulder, _axisZ, 1.35);
      rotateParentSpace(b.rightShoulder, _axisZ, -1.35);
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

  if (anim.diveDir !== 0) {
    rig.modelGroup.position.y = 0.56;
    rig.modelGroup.rotation.z = anim.diveDir * 1.28;
    rotateParentSpace(b.leftShoulder, _axisZ, 1.25);
    rotateParentSpace(b.rightShoulder, _axisZ, -1.25);
    return;
  }

  if ((anim.headerTimer ?? 0) > 0) {
    const p = 1 - (anim.headerTimer ?? 0) / 0.46;
    const leap = Math.sin(clampVal(p, 0, 1) * Math.PI) * (isRonaldo ? 0.78 : 0.55);
    rig.modelGroup.position.y = leap;
    return;
  }

  if (anim.isTackling) {
    rig.modelGroup.position.y = -0.44;
    rig.modelGroup.rotation.x = -0.74;
    rotateParentSpace(b.rightUpLeg, _axisX, -0.95);
    rotateParentSpace(b.leftUpLeg, _axisX, 0.35);
    rotateParentSpace(b.leftLeg, _axisX, 0.85);
    return;
  }

  if (anim.isSkill) {
    if (isRonaldo) {
      // Ronaldo Chop & stepover torso snap
      const feint = Math.sin(anim.elapsed * 26);
      rig.modelGroup.position.y = Math.abs(feint) * 0.08;
      rig.modelGroup.rotation.z = feint * 0.22;
      rotateParentSpace(b.spine2, _axisY, Math.cos(anim.elapsed * 26) * 0.34);
    } else if (isMessi) {
      // Messi low center-of-gravity drop-shoulder feint
      const feint = Math.sin(anim.elapsed * 28);
      rig.modelGroup.position.y = -0.05;
      rig.modelGroup.rotation.z = feint * 0.26;
      rotateParentSpace(b.spine2, _axisZ, -feint * 0.18);
    } else {
      const feint = Math.sin(anim.elapsed * 22);
      rig.modelGroup.rotation.z = feint * 0.18;
    }
    return;
  }

  // Characteristic Ronaldo proud upright chest sprint vs Messi low agile dribble stance
  if (anim.speed > 0.35 && wantOneShot === 'none') {
    if (isRonaldo) {
      rotateParentSpace(b.spine2, _axisX, anim.isSprinting ? -0.14 : -0.08);
    } else if (isMessi) {
      rotateParentSpace(b.spine2, _axisX, 0.1);
    }
  }
}

function clampVal(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}
