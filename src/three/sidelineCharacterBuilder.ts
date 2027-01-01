import * as THREE from 'three';

export type SidelineExpression = 'neutral' | 'focused' | 'roar' | 'smile' | 'frustrated';

export type SidelineRole =
  | 'manager'
  | 'assistant'
  | 'sub_bench'
  | 'sub_warmup'
  | 'official'
  | 'ball_boy'
  | 'medic'
  | 'cam_op'
  | 'photographer'
  | 'steward'
  | 'spectator';

export type SidelineHairStyle =
  | 'swept_classic'
  | 'short_fade'
  | 'curly_crop'
  | 'buzz'
  | 'side_part'
  | 'silver_swept'
  | 'cap_sport';

export interface SidelineCharacterSpec {
  role: SidelineRole;
  seed: number;
  shirtPrimary: string;
  shirtSecondary?: string;
  accentColor?: string;
  pantsColor?: string;
  shoeColor?: string;
  clubCode?: string;
  bibColor?: string;
  skinHex?: string;
  hairColor?: string;
  hairHighlight?: string;
  eyeColor?: string;
  hairStyle?: SidelineHairStyle;
  beardStyle?: 'none' | 'stubble' | 'trimmed' | 'full';
  glasses?: boolean;
  heightScale?: number;
  buildScale?: number;
  seated?: boolean;
  seatHeight?: number;
  hasClipboard?: boolean;
  hasCap?: boolean;
  managerName?: string;
  maxAnisotropy?: number;
}

export interface SidelineCharacterRig {
  root: THREE.Group;
  hipGroup: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForeArm: THREE.Group;
  rightForeArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  setExpression: (expr: SidelineExpression) => void;
  dispose: () => void;
}

function createRng(seed: number): () => number {
  let a = (seed >>> 0) || 1337;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Module-level shared procedural assets for zero wasted allocations & high FPS
let sharedSkinNormal: THREE.DataTexture | null = null;
let sharedFabricNormal: THREE.DataTexture | null = null;
let sharedHairNormal: THREE.DataTexture | null = null;
let sharedContactShadowTex: THREE.CanvasTexture | null = null;
let sharedHeadGeo: THREE.BufferGeometry | null = null;
let sharedEarGeo: THREE.BufferGeometry | null = null;
let sharedNoseGeo: THREE.BufferGeometry | null = null;
let sharedEyeGeo: THREE.BufferGeometry | null = null;
let sharedTorsoGeo: THREE.BufferGeometry | null = null;
let sharedUpperArmGeo: THREE.BufferGeometry | null = null;
let sharedForeArmGeo: THREE.BufferGeometry | null = null;
let sharedHandGeo: THREE.BufferGeometry | null = null;
let sharedThighGeo: THREE.BufferGeometry | null = null;
let sharedCalfGeo: THREE.BufferGeometry | null = null;
let sharedShoeGeo: THREE.BufferGeometry | null = null;
let sharedNeckGeo: THREE.BufferGeometry | null = null;
let sharedPelvisGeo: THREE.BufferGeometry | null = null;

function getSharedSkinNormal(): THREE.DataTexture {
  if (sharedSkinNormal) return sharedSkinNormal;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  const rng = createRng(9901);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const nx = (rng() - 0.5) * 0.28 + Math.sin(x * 0.45) * 0.06;
      const ny = (rng() - 0.5) * 0.28 + Math.cos(y * 0.42) * 0.06;
      data[i] = Math.round(128 + nx * 110);
      data[i + 1] = Math.round(128 + ny * 110);
      data[i + 2] = 248;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  sharedSkinNormal = tex;
  return tex;
}

function getSharedFabricNormal(): THREE.DataTexture {
  if (sharedFabricNormal) return sharedFabricNormal;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const weaveX = Math.sin(x * 1.57) * 0.34;
      const weaveY = Math.cos(y * 1.57) * 0.34;
      const twill = ((x + y) % 4 === 0 ? 0.14 : -0.05);
      data[i] = Math.round(128 + (weaveX + twill) * 90);
      data[i + 1] = Math.round(128 + (weaveY - twill) * 90);
      data[i + 2] = 240;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.needsUpdate = true;
  sharedFabricNormal = tex;
  return tex;
}

function getSharedHairNormal(): THREE.DataTexture {
  if (sharedHairNormal) return sharedHairNormal;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  const rng = createRng(4417);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const groove = Math.sin(x * 0.92 + rng() * 0.25) * 0.55;
      data[i] = Math.round(128 + groove * 100);
      data[i + 1] = Math.round(128 + (rng() - 0.5) * 24);
      data[i + 2] = 236;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.needsUpdate = true;
  sharedHairNormal = tex;
  return tex;
}

function getSharedContactShadowTex(): THREE.CanvasTexture {
  if (sharedContactShadowTex) return sharedContactShadowTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(6, 12, 22, 0.55)');
  g.addColorStop(0.55, 'rgba(6, 12, 22, 0.22)');
  g.addColorStop(1, 'rgba(6, 12, 22, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  sharedContactShadowTex = tex;
  return tex;
}

/**
 * Anatomically sculpted human cranium, brow ridge, cheekbones, jawline, and chin
 * (NOT a blank sphere!). Oriented facing +Z.
 */
function getSculptedHeadGeo(): THREE.BufferGeometry {
  if (sharedHeadGeo) return sharedHeadGeo;
  const geo = new THREE.SphereGeometry(0.105, 28, 22);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const gauss = (v: number, c: number, s: number) => {
    const d = (v - c) / s;
    return Math.exp(-d * d);
  };
  const smooth = (e0: number, e1: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Overall oval human skull proportions: taller, slightly narrower at sides, deeper front-to-back
    x *= 0.87;
    y *= 1.18;
    z *= 0.99;

    const ax = Math.abs(x);
    const front = smooth(-0.015, 0.045, z);

    // Flatten side temples gently
    const temple = gauss(y, 0.025, 0.04) * smooth(0.06, 0.088, ax);
    x *= 1 - temple * 0.09;

    // Subtle parietal skull fullness at back-top
    const backCrown = smooth(-0.01, -0.09, z) * smooth(-0.02, 0.08, y);
    z -= backCrown * 0.014;
    y += backCrown * 0.006;

    // Prominent brow ridge above eye sockets
    const brow = gauss(y, 0.032, 0.018) * smooth(0.072, 0.01, ax) * front;
    z += brow * 0.011;

    // Recessed eye sockets (so real 3D eyeballs sit naturally inside the skull)
    const eyeSocket =
      gauss(y, 0.012, 0.017) *
      (gauss(x, -0.031, 0.017) + gauss(x, 0.031, 0.017)) *
      smooth(0.04, 0.095, z);
    z -= eyeSocket * 0.012;

    // Cheekbones (zygomatic arch)
    const cheek = gauss(y, -0.012, 0.022) * gauss(ax, 0.048, 0.02) * front;
    x += (x >= 0 ? 1 : -1) * cheek * 0.008;
    z += cheek * 0.01;

    // Tapered athletic jawline & gonial angle
    const lowerFace = smooth(0.0, -0.105, y);
    const jawNarrow = lowerFace * (0.14 + 0.16 * smooth(-0.03, -0.12, y));
    x *= 1 - jawNarrow * (1 - front * 0.25);

    // Crisp chin forward projection
    const chin = gauss(y, -0.098, 0.024) * gauss(ax, 0, 0.032) * front;
    z += chin * 0.019;
    y -= chin * 0.008;

    // Slight upper-lip maxilla fullness & mouth indentation
    const maxilla = gauss(y, -0.044, 0.016) * gauss(ax, 0, 0.034) * front;
    z += maxilla * 0.007;
    const lipCrease = gauss(y, -0.062, 0.008) * gauss(ax, 0, 0.028) * front;
    z -= lipCrease * 0.005;

    // Gentle back-of-neck taper under occiput
    const underBack = smooth(-0.035, -0.115, y) * smooth(0.02, -0.06, z);
    z += underBack * 0.028;

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  sharedHeadGeo = geo;
  return geo;
}

function getEarGeo(): THREE.BufferGeometry {
  if (sharedEarGeo) return sharedEarGeo;
  const geo = new THREE.SphereGeometry(0.021, 10, 10);
  geo.scale(0.45, 1.32, 0.78);
  sharedEarGeo = geo;
  return geo;
}

function getNoseGeo(): THREE.BufferGeometry {
  if (sharedNoseGeo) return sharedNoseGeo;
  // Smooth sculpted triangular-rounded nasal bridge + tip
  const geo = new THREE.ConeGeometry(0.0185, 0.056, 10, 3);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Flatten back side, round front tip
    if (z < 0) z *= 0.35;
    const tipRound = Math.max(0, (0.015 - y) / 0.035);
    x *= 1 + tipRound * 0.16;
    z *= 1.15;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  sharedNoseGeo = geo;
  return geo;
}

function getEyeGeo(): THREE.BufferGeometry {
  if (sharedEyeGeo) return sharedEyeGeo;
  sharedEyeGeo = new THREE.SphereGeometry(0.0135, 12, 10);
  return sharedEyeGeo;
}

function getNeckGeo(): THREE.BufferGeometry {
  if (sharedNeckGeo) return sharedNeckGeo;
  sharedNeckGeo = new THREE.CylinderGeometry(0.052, 0.062, 0.135, 16);
  return sharedNeckGeo;
}

function getTorsoGeo(): THREE.BufferGeometry {
  if (sharedTorsoGeo) return sharedTorsoGeo;
  // Sculpted athletic human torso via LatheGeometry (waist -> ribcage -> broad shoulders -> neck seam)
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.145, 0.01),
    new THREE.Vector2(0.152, 0.09),
    new THREE.Vector2(0.148, 0.19),
    new THREE.Vector2(0.168, 0.31),
    new THREE.Vector2(0.192, 0.42),
    new THREE.Vector2(0.196, 0.49),
    new THREE.Vector2(0.165, 0.54),
    new THREE.Vector2(0.095, 0.56),
    new THREE.Vector2(0.062, 0.575),
    new THREE.Vector2(0.0, 0.575),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.scale(1.06, 1.0, 0.64);
  geo.computeVertexNormals();
  sharedTorsoGeo = geo;
  return geo;
}

function getPelvisGeo(): THREE.BufferGeometry {
  if (sharedPelvisGeo) return sharedPelvisGeo;
  const pts = [
    new THREE.Vector2(0.0, -0.09),
    new THREE.Vector2(0.132, -0.07),
    new THREE.Vector2(0.156, 0.0),
    new THREE.Vector2(0.152, 0.09),
    new THREE.Vector2(0.142, 0.115),
    new THREE.Vector2(0.0, 0.115),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.scale(1.04, 1.0, 0.72);
  geo.computeVertexNormals();
  sharedPelvisGeo = geo;
  return geo;
}

function getUpperArmGeo(): THREE.BufferGeometry {
  if (sharedUpperArmGeo) return sharedUpperArmGeo;
  const pts = [
    new THREE.Vector2(0.0, -0.29),
    new THREE.Vector2(0.044, -0.27),
    new THREE.Vector2(0.048, -0.18),
    new THREE.Vector2(0.056, -0.06),
    new THREE.Vector2(0.058, 0.0),
    new THREE.Vector2(0.042, 0.045),
    new THREE.Vector2(0.0, 0.052),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.computeVertexNormals();
  sharedUpperArmGeo = geo;
  return geo;
}

function getForeArmGeo(): THREE.BufferGeometry {
  if (sharedForeArmGeo) return sharedForeArmGeo;
  const pts = [
    new THREE.Vector2(0.0, -0.265),
    new THREE.Vector2(0.032, -0.25),
    new THREE.Vector2(0.036, -0.16),
    new THREE.Vector2(0.046, -0.05),
    new THREE.Vector2(0.044, 0.01),
    new THREE.Vector2(0.0, 0.02),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.computeVertexNormals();
  sharedForeArmGeo = geo;
  return geo;
}

function getHandGeo(): THREE.BufferGeometry {
  if (sharedHandGeo) return sharedHandGeo;
  const geo = new THREE.SphereGeometry(0.036, 10, 8);
  geo.scale(0.62, 1.32, 0.92);
  sharedHandGeo = geo;
  return geo;
}

function getThighGeo(): THREE.BufferGeometry {
  if (sharedThighGeo) return sharedThighGeo;
  // Natural sculpted footballer/coach thigh (NOT thick/oversized!)
  const pts = [
    new THREE.Vector2(0.0, -0.43),
    new THREE.Vector2(0.056, -0.40),
    new THREE.Vector2(0.068, -0.28),
    new THREE.Vector2(0.082, -0.14),
    new THREE.Vector2(0.086, -0.02),
    new THREE.Vector2(0.068, 0.04),
    new THREE.Vector2(0.0, 0.05),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.scale(0.96, 1.0, 1.02);
  geo.computeVertexNormals();
  sharedThighGeo = geo;
  return geo;
}

function getCalfGeo(): THREE.BufferGeometry {
  if (sharedCalfGeo) return sharedCalfGeo;
  // Natural tapered calf + athletic ankle
  const pts = [
    new THREE.Vector2(0.0, -0.41),
    new THREE.Vector2(0.038, -0.39),
    new THREE.Vector2(0.046, -0.29),
    new THREE.Vector2(0.060, -0.17),
    new THREE.Vector2(0.058, -0.06),
    new THREE.Vector2(0.052, 0.01),
    new THREE.Vector2(0.0, 0.02),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.computeVertexNormals();
  sharedCalfGeo = geo;
  return geo;
}

function getShoeGeo(): THREE.BufferGeometry {
  if (sharedShoeGeo) return sharedShoeGeo;
  const geo = new THREE.BoxGeometry(0.095, 0.072, 0.255, 3, 2, 4);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Taper toe box smoothly forward
    if (z > 0.03) {
      const t = (z - 0.03) / 0.1;
      x *= 1 - t * 0.28;
      if (y > 0) y *= 1 - t * 0.42;
    }
    // Slight heel curve
    if (z < -0.06 && y > 0) {
      x *= 0.88;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  sharedShoeGeo = geo;
  return geo;
}

/**
 * Generates a realistic 512x256 facial albedo CanvasTexture aligned to Three.js SphereGeometry equirectangular UV
 * where +Z (face center) sits at u = 0.25. (Wait: in Three.js SphereGeometry, u=0.25 faces +Z when theta=0 starts +X.)
 */
function paintRealisticFaceTexture(
  canvas: HTMLCanvasElement,
  spec: {
    skinHex: string;
    hairColor: string;
    beardStyle: 'none' | 'stubble' | 'trimmed' | 'full';
    role: SidelineRole;
    seed: number;
    expr: SidelineExpression;
  }
) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  const rng = createRng(spec.seed + 17);
  const baseCol = new THREE.Color(spec.skinHex);

  ctx.fillStyle = spec.skinHex;
  ctx.fillRect(0, 0, w, h);

  // SphereGeometry UV mapping: u=0.25 is +Z (nose/face front), u=0.75 is -Z (back of head).
  const cx = w * 0.25;
  const cy = h * 0.5;

  // Subsurface cheek warmth & natural skin tonal gradients
  const drawRadial = (x: number, y: number, r: number, col: string) => {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  // Forehead slight warm sheen & eye-socket ambient occlusion
  drawRadial(cx, h * 0.34, w * 0.11, 'rgba(255,232,212,0.16)');
  drawRadial(cx - w * 0.055, h * 0.53, w * 0.065, 'rgba(198,84,68,0.16)'); // left cheek blush
  drawRadial(cx + w * 0.055, h * 0.53, w * 0.065, 'rgba(198,84,68,0.16)'); // right cheek blush
  drawRadial(cx, h * 0.52, w * 0.04, 'rgba(212,98,78,0.16)'); // nose warmth
  drawRadial(cx - w * 0.048, h * 0.44, w * 0.04, 'rgba(84,48,32,0.18)'); // left socket AO
  drawRadial(cx + w * 0.048, h * 0.44, w * 0.04, 'rgba(84,48,32,0.18)'); // right socket AO

  // Realistic skin pores & micro-variation across face
  for (let i = 0; i < 650; i++) {
    const px = rng() * w;
    const py = h * 0.22 + rng() * h * 0.62;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(92,48,28,0.06)' : 'rgba(255,232,210,0.06)';
    ctx.fillRect(px, py, 1.5, 1.5);
  }

  // Subtle forehead & crow's feet lines for mature managers/coaches
  if (spec.role === 'manager' || spec.role === 'assistant') {
    ctx.strokeStyle = 'rgba(88, 48, 28, 0.2)';
    ctx.lineWidth = 1.6;
    [0.32, 0.355].forEach((fy) => {
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.065, h * fy);
      ctx.quadraticCurveTo(cx, h * (fy - 0.012), cx + w * 0.065, h * fy);
      ctx.stroke();
    });
    // Nasolabial folds
    ctx.strokeStyle = 'rgba(86, 46, 28, 0.24)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.022, h * 0.54);
    ctx.quadraticCurveTo(cx - w * 0.042, h * 0.60, cx - w * 0.040, h * 0.67);
    ctx.moveTo(cx + w * 0.022, h * 0.54);
    ctx.quadraticCurveTo(cx + w * 0.042, h * 0.60, cx + w * 0.040, h * 0.67);
    ctx.stroke();
  }

  // Crisp realistic hair base & temple fade around upper skull/nape so zero bald seam shows
  ctx.fillStyle = spec.hairColor;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(0, 0, w, h * 0.27);
  // Nape & back of head hair wrap
  ctx.fillRect(w * 0.48, h * 0.2, w * 0.52, h * 0.44);
  // Subtle fade sideburns
  ctx.globalAlpha = 0.58;
  ctx.fillRect(cx - w * 0.14, h * 0.3, w * 0.035, h * 0.28);
  ctx.fillRect(cx + w * 0.105, h * 0.3, w * 0.035, h * 0.28);
  ctx.globalAlpha = 1;

  // Directional multi-hair eyebrows (tilted naturally by facial expression!)
  const browTilt = spec.expr === 'frustrated' || spec.expr === 'roar' ? 0.016 : spec.expr === 'focused' ? 0.009 : 0.003;
  [-1, 1].forEach((s) => {
    const startX = cx + s * w * 0.018;
    const endX = cx + s * w * 0.072;
    for (let i = 0; i < 42; i++) {
      const t = i / 42;
      const bx = THREE.MathUtils.lerp(startX, endX, t);
      const arch = -Math.sin(t * Math.PI) * h * 0.014;
      const exprLift = s < 0 ? browTilt * (1 - t) : browTilt * (1 - t);
      const by = h * 0.395 + arch + exprLift * h + (rng() - 0.5) * 4;
      ctx.strokeStyle = spec.hairColor;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.62 + (1 - t) * 0.3;
      ctx.beginPath();
      ctx.moveTo(bx, by + 1.5);
      ctx.lineTo(bx + s * 3.5, by - 2.5);
      ctx.stroke();
    }
  });
  ctx.globalAlpha = 1;

  // Subtle dark upper/lower eyelid crease framing the 3D eyeballs
  [-1, 1].forEach((s) => {
    const ex = cx + s * w * 0.044;
    const ey = h * 0.448;
    ctx.strokeStyle = 'rgba(34, 20, 14, 0.72)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(ex - w * 0.021, ey);
    ctx.quadraticCurveTo(ex, ey - h * 0.022, ex + w * 0.021, ey);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(66, 36, 24, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ex - w * 0.018, ey + h * 0.012);
    ctx.quadraticCurveTo(ex, ey + h * 0.022, ex + w * 0.018, ey + h * 0.012);
    ctx.stroke();
  });

  // Facial hair / beard texture if configured
  if (spec.beardStyle !== 'none') {
    const density = spec.beardStyle === 'full' ? 1600 : spec.beardStyle === 'trimmed' ? 950 : 480;
    const alpha = spec.beardStyle === 'full' ? 0.46 : spec.beardStyle === 'trimmed' ? 0.34 : 0.16;
    const darker = baseCol.clone().multiplyScalar(0.28);
    ctx.fillStyle = spec.hairColor;
    for (let i = 0; i < density; i++) {
      const bx = cx + (rng() - 0.5) * w * 0.19;
      const by = h * 0.58 + rng() * h * 0.25;
      const dist = Math.hypot((bx - cx) / (w * 0.095), (by - h * 0.72) / (h * 0.16));
      if (dist > 1.0) continue;
      // Leave clean space around lips
      if (Math.abs(bx - cx) < w * 0.036 && Math.abs(by - h * 0.655) < h * 0.036) continue;
      ctx.globalAlpha = alpha * (0.4 + rng() * 0.6);
      ctx.fillStyle = rng() > 0.25 ? spec.hairColor : `#${darker.getHexString()}`;
      ctx.fillRect(bx, by, 1.8, 2.5);
    }
    // Mustache band above upper lip
    for (let i = 0; i < (spec.beardStyle === 'stubble' ? 90 : 220); i++) {
      const mx = cx + (rng() - 0.5) * w * 0.095;
      const my = h * 0.595 + rng() * h * 0.036;
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = spec.hairColor;
      ctx.fillRect(mx, my, 1.7, 2.2);
    }
    ctx.globalAlpha = 1;
  }

  // Expressive sculpted lips & mouth!
  const mouthY = h * 0.652;
  const mouthW = w * 0.038;
  if (spec.expr === 'roar') {
    ctx.fillStyle = '#330f11';
    ctx.beginPath();
    ctx.ellipse(cx, mouthY + 4, mouthW * 0.95, h * 0.044, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f1ede4';
    ctx.fillRect(cx - mouthW * 0.68, mouthY - h * 0.022, mouthW * 1.36, h * 0.015);
    ctx.strokeStyle = '#8e4f44';
    ctx.lineWidth = 3.2;
    ctx.stroke();
  } else if (spec.expr === 'smile') {
    ctx.fillStyle = '#471819';
    ctx.beginPath();
    ctx.moveTo(cx - mouthW, mouthY - 2);
    ctx.quadraticCurveTo(cx, mouthY + h * 0.048, cx + mouthW, mouthY - 2);
    ctx.quadraticCurveTo(cx, mouthY + h * 0.008, cx - mouthW, mouthY - 2);
    ctx.fill();
    ctx.fillStyle = '#f5f2eb';
    ctx.beginPath();
    ctx.moveTo(cx - mouthW * 0.78, mouthY + 1);
    ctx.quadraticCurveTo(cx, mouthY + h * 0.024, cx + mouthW * 0.78, mouthY + 1);
    ctx.lineTo(cx + mouthW * 0.68, mouthY + h * 0.01);
    ctx.quadraticCurveTo(cx, mouthY + h * 0.006, cx - mouthW * 0.68, mouthY + h * 0.01);
    ctx.fill();
    ctx.strokeStyle = '#99594d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - mouthW * 1.05, mouthY - 3);
    ctx.quadraticCurveTo(cx, mouthY + h * 0.05, cx + mouthW * 1.05, mouthY - 3);
    ctx.stroke();
  } else if (spec.expr === 'frustrated') {
    ctx.strokeStyle = '#753d34';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - mouthW * 0.9, mouthY + h * 0.018);
    ctx.quadraticCurveTo(cx, mouthY - h * 0.018, cx + mouthW * 0.9, mouthY + h * 0.018);
    ctx.stroke();
  } else {
    // Natural composed lips with philtrum highlight
    ctx.fillStyle = '#9a584c';
    ctx.beginPath();
    ctx.ellipse(cx, mouthY, mouthW * 0.92, h * 0.016, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#62312a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - mouthW * 0.95, mouthY + 1);
    ctx.quadraticCurveTo(cx, mouthY + (spec.expr === 'focused' ? -2 : 4), cx + mouthW * 0.95, mouthY + 1);
    ctx.stroke();
    // Subtle lower-lip specular sheen
    ctx.fillStyle = 'rgba(255, 224, 214, 0.25)';
    ctx.beginPath();
    ctx.ellipse(cx, mouthY + h * 0.008, mouthW * 0.48, h * 0.005, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Nostrils subtle shadow
  ctx.fillStyle = 'rgba(66, 30, 20, 0.55)';
  ctx.beginPath();
  ctx.ellipse(cx - w * 0.014, h * 0.545, 3.2, 2.2, 0.2, 0, Math.PI * 2);
  ctx.ellipse(cx + w * 0.014, h * 0.545, 3.2, 2.2, -0.2, 0, Math.PI * 2);
  ctx.fill();
  void cy;
}

/**
 * High-res procedural clothing texture with tailored stitching, zipper/collar,
 * club crest badge, shoulder stripes, and breathable fabric weave.
 */
function createClothingTexture(
  spec: SidelineCharacterSpec,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const primary = spec.bibColor ?? spec.shirtPrimary;
  const secondary = spec.shirtSecondary ?? spec.accentColor ?? '#ffffff';
  const accent = spec.accentColor ?? '#e2e8f0';

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, size, size);

  // Micro-weave texture grain
  const rng = createRng(spec.seed + 911);
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(rng() * size, rng() * size, 3, 2);
  }

  // LatheGeometry UV: u wraps 0..1 around waist (u=0.0/+Z? Wait: Lathe theta starts +X or +Z; draw front chest at u=0.5 AND subtle back accent at u=0.0!)
  const drawFrontPanel = (fx: number) => {
    // Subtle chest athletic shading
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, 'rgba(255,255,255,0.12)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = grad;
    ctx.fillRect(fx - 90, 0, 180, size);

    if (spec.role === 'manager') {
      // Tailored Executive Manager Suit: crisp white dress shirt V, dark wool lapels, club silk tie & pocket square
      // Jacket subtle vertical fabric sheen
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      ctx.fillRect(fx - 76, 12, 152, size - 24);
      // White dress shirt V opening at chest
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(fx - 38, 0);
      ctx.lineTo(fx + 38, 0);
      ctx.lineTo(fx, 185);
      ctx.closePath();
      ctx.fill();
      // Silk tie in club accent color
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(fx - 9, 10);
      ctx.lineTo(fx + 9, 10);
      ctx.lineTo(fx + 14, 152);
      ctx.lineTo(fx, 178);
      ctx.lineTo(fx - 14, 152);
      ctx.closePath();
      ctx.fill();
      // Tie knot highlight
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(fx - 7, 10, 14, 12);
      // Dark tailored notched suit lapels
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(fx - 46, 0);
      ctx.lineTo(fx - 64, 72);
      ctx.lineTo(fx, 198);
      ctx.moveTo(fx + 46, 0);
      ctx.lineTo(fx + 64, 72);
      ctx.lineTo(fx, 198);
      ctx.stroke();
      // Suit buttons
      ctx.fillStyle = '#1f2937';
      [235, 295].forEach((by) => {
        ctx.beginPath();
        ctx.arc(fx, by, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });
      // Crisp white folded pocket square on left chest
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(fx + 26, 152);
      ctx.lineTo(fx + 56, 152);
      ctx.lineTo(fx + 56, 140);
      ctx.lineTo(fx + 42, 134);
      ctx.lineTo(fx + 28, 142);
      ctx.closePath();
      ctx.fill();
      // Subtle club enamel lapel pin
      if (spec.clubCode) {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(fx + 42, 74, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      // Tailored suit flap pockets
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(fx - 66, 336);
      ctx.lineTo(fx - 26, 336);
      ctx.moveTo(fx + 26, 336);
      ctx.lineTo(fx + 66, 336);
      ctx.stroke();
    } else if (spec.role === 'assistant' || spec.role === 'cam_op' || spec.role === 'photographer') {
      // Tailored official coaching tracksuit / technical jacket with zipper, collar trim, pockets & crest!
      ctx.fillStyle = secondary;
      ctx.fillRect(fx - 86, 60, 14, size - 120);
      ctx.fillRect(fx + 72, 60, 14, size - 120);

      // Stand-up coaching jacket collar
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(fx - 64, 0, 128, 42);
      ctx.fillStyle = accent;
      ctx.fillRect(fx - 64, 38, 128, 6);

      // Center metallic zipper seam & pull-tab
      ctx.strokeStyle = 'rgba(226,232,240,0.65)';
      ctx.lineWidth = 4;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.moveTo(fx, 44);
      ctx.lineTo(fx, size - 16);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(fx - 4, 52, 8, 22);

      // Side pocket stitched welt seams
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(fx - 56, 330);
      ctx.lineTo(fx - 38, 425);
      ctx.moveTo(fx + 56, 330);
      ctx.lineTo(fx + 38, 425);
      ctx.stroke();

      // Official club badge on left chest
      if (spec.clubCode) {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.roundRect(fx + 22, 138, 36, 44, 8);
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(spec.clubCode.slice(0, 3), fx + 40, 160);
      }
      // Sponsor / brand mark on right chest
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '800 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('IKFC', fx - 38, 160);
    } else if (spec.role === 'official') {
      // Dark referee shirt with twin stitched breast pockets & yellow badge
      ctx.strokeStyle = 'rgba(255,255,255,0.34)';
      ctx.lineWidth = 3;
      ctx.strokeRect(fx - 58, 148, 42, 46);
      ctx.strokeRect(fx + 16, 148, 42, 46);
      ctx.beginPath();
      ctx.moveTo(fx - 58, 160);
      ctx.lineTo(fx - 16, 160);
      ctx.moveTo(fx + 16, 160);
      ctx.lineTo(fx + 58, 160);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(fx + 37, 178, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(fx - 38, 172, 18, 10);
      // Button placket
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(fx, 0);
      ctx.lineTo(fx, 130);
      ctx.stroke();
    } else {
      // Official Team Training Kit / Warm-up Bib with collar, crest, IKFC 2027 print & stitched hems
      ctx.fillStyle = secondary;
      ctx.fillRect(0, 0, size, 32);
      ctx.fillRect(0, size - 26, size, 26);

      // Diagonal training stripe detail
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(fx - 76, 80);
      ctx.lineTo(fx - 18, 80);
      ctx.lineTo(fx + 62, 430);
      ctx.lineTo(fx + 4, 430);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Club crest + IKFC 2027 training wordmark
      if (spec.clubCode) {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(fx + 34, 152, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = '900 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(spec.clubCode.slice(0, 3), fx + 34, 152);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = '900 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(spec.role === 'steward' ? 'STAFF' : spec.role === 'medic' ? 'MEDICAL' : 'IKFC 27', fx, 250);

      // Double-stitched seams
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(fx - 74, 34);
      ctx.lineTo(fx - 74, size - 28);
      ctx.moveTo(fx + 74, 34);
      ctx.lineTo(fx + 74, size - 28);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  };

  // LatheGeometry starts at phi=0 (+Z = front chest, u=0 & u=1) and u=0.5 is back (-Z).
  drawFrontPanel(0);
  drawFrontPanel(size);
  drawFrontPanel(size * 0.5);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function addLayeredHair(
  headGroup: THREE.Group,
  style: SidelineHairStyle,
  hairColor: string,
  hairHighlight: string,
  disposables: { dispose: () => void }[]
) {
  const hairMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hairColor),
    normalMap: getSharedHairNormal(),
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: style === 'swept_classic' || style === 'silver_swept' ? 0.52 : 0.64,
    metalness: 0.05,
  });
  const hlMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(hairHighlight),
    normalMap: getSharedHairNormal(),
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.58,
    metalness: 0.05,
  });
  disposables.push(hairMat, hlMat);

  if (style === 'cap_sport') {
    // Authentic manager baseball cap (e.g. Jürgen Klopp style!)
    const capGeo = new THREE.SphereGeometry(0.109, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52);
    capGeo.scale(0.91, 1.04, 1.03);
    const brimGeo = new THREE.CylinderGeometry(0.098, 0.106, 0.012, 16, 1, false, -Math.PI * 0.42, Math.PI * 0.84);
    const capMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78 });
    disposables.push(capGeo, brimGeo, capMat);
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.set(0, 0.025, -0.002);
    cap.rotation.x = -0.14;
    const brim = new THREE.Mesh(brimGeo, capMat);
    brim.position.set(0, 0.058, 0.088);
    brim.rotation.x = 0.08;
    headGroup.add(cap, brim);
    // Side hair peeking below cap
    const sideGeo = new THREE.BoxGeometry(0.175, 0.055, 0.11);
    const side = new THREE.Mesh(sideGeo, hairMat);
    side.position.set(0, 0.022, -0.03);
    disposables.push(sideGeo);
    headGroup.add(side);
    return;
  }

  // Sculpted outer hair shell covering upper cranium & nape cleanly (never a helmet dome)
  const capGeo = new THREE.SphereGeometry(0.107, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const pos = capGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * 0.9;
    let y = pos.getY(i) * 1.15;
    let z = pos.getZ(i) * 1.01;
    // Slight crown sweep/volume depending on style
    if (style === 'swept_classic' || style === 'silver_swept') {
      if (z > 0.02 && y > 0.04) y += 0.015;
      if (z > 0.04) z -= 0.008;
    } else if (style === 'curly_crop') {
      y += Math.sin(x * 80) * Math.cos(z * 80) * 0.007;
      x += Math.sin(y * 75) * 0.005;
    } else if (style === 'buzz') {
      x *= 0.97;
      y *= 0.96;
      z *= 0.97;
    } else if (style === 'short_fade') {
      if (Math.abs(x) > 0.068) x *= 0.93;
      if (y > 0.075 && z > 0.0) y += 0.014;
    }
    pos.setXYZ(i, x, y, z);
  }
  capGeo.computeVertexNormals();
  disposables.push(capGeo);
  const cap = new THREE.Mesh(capGeo, hairMat);
  cap.position.set(0, 0.016, -0.006);
  cap.rotation.x = style === 'swept_classic' || style === 'silver_swept' ? -0.18 : -0.12;
  headGroup.add(cap);

  // Layered feathered front quiff / side-part volume for realistic silhouette
  if (style === 'swept_classic' || style === 'silver_swept' || style === 'side_part' || style === 'short_fade') {
    const quiffGeo = new THREE.SphereGeometry(0.062, 14, 10);
    quiffGeo.scale(1.18, 0.42, 0.92);
    disposables.push(quiffGeo);
    const quiff = new THREE.Mesh(quiffGeo, hlMat);
    quiff.position.set(style === 'side_part' ? 0.016 : 0, 0.118, 0.036);
    quiff.rotation.set(-0.24, style === 'side_part' ? 0.25 : 0.08, style === 'side_part' ? -0.18 : -0.06);
    headGroup.add(quiff);
  }

  // Tapered back-of-head hair coverage
  const backGeo = new THREE.SphereGeometry(0.098, 16, 12, Math.PI * 0.5, Math.PI, Math.PI * 0.25, Math.PI * 0.45);
  backGeo.scale(0.86, 1.05, 0.96);
  disposables.push(backGeo);
  const back = new THREE.Mesh(backGeo, hairMat);
  back.rotation.y = Math.PI;
  back.position.set(0, 0.008, -0.014);
  headGroup.add(back);
}

const SKIN_PALETTE = ['#e5b592', '#d79a6f', '#c6885d', '#ecc4a5', '#8c5a3c', '#a9734f', '#dfab84', '#f0cfb6'];
const HAIR_PALETTE: Array<[string, string]> = [
  ['#1a1512', '#3a2e27'],
  ['#2b1e16', '#563c2b'],
  ['#4a3728', '#785a42'],
  ['#6a523c', '#987c5d'],
  ['#8d8e91', '#c7cbd1'], // salt-and-pepper / silver
  ['#121214', '#2e2f35'],
];

/**
 * Builds a realistic articulated 3D human character (head with sculpted jaw/cheekbones/nose/ears/eyes/brows/lips,
 * layered hair, tailored clothing textures with stitching, elbows, knees, hands, shoes, and optional accessories).
 */
export function buildRealisticSidelineHuman(spec: SidelineCharacterSpec): SidelineCharacterRig {
  const disposables: { dispose: () => void }[] = [];
  const rng = createRng(spec.seed);
  const maxAniso = spec.maxAnisotropy ?? 4;

  const skinHex = spec.skinHex ?? SKIN_PALETTE[Math.floor(rng() * SKIN_PALETTE.length)];
  const [hairColor, hairHighlight] = spec.hairColor
    ? [spec.hairColor, spec.hairHighlight ?? spec.hairColor]
    : HAIR_PALETTE[Math.floor(rng() * HAIR_PALETTE.length)];
  const eyeColor = spec.eyeColor ?? (rng() > 0.72 ? '#4b6b8a' : rng() > 0.4 ? '#4d3322' : '#261a14');
  const hairStyle: SidelineHairStyle =
    spec.hairStyle ??
    (spec.hasCap
      ? 'cap_sport'
      : spec.role === 'manager'
      ? 'swept_classic'
      : rng() > 0.68
      ? 'curly_crop'
      : rng() > 0.35
      ? 'short_fade'
      : 'side_part');
  const beardStyle: 'none' | 'stubble' | 'trimmed' | 'full' =
    spec.beardStyle ??
    (spec.role === 'manager'
      ? rng() > 0.5
        ? 'stubble'
        : 'none'
      : rng() > 0.72
      ? 'trimmed'
      : rng() > 0.42
      ? 'stubble'
      : 'none');

  const hScale = spec.heightScale ?? (0.97 + rng() * 0.08);
  const bScale = spec.buildScale ?? (spec.role === 'manager' ? 1.03 : 0.98 + rng() * 0.06);

  const root = new THREE.Group();
  const bodyScaleGroup = new THREE.Group();
  bodyScaleGroup.scale.set(bScale, hScale, bScale);
  root.add(bodyScaleGroup);

  const hipGroup = new THREE.Group();
  // Standing hip height = 0.87m so shoe soles (thigh 0.415 + calf 0.415 + half-shoe 0.036 = 0.866m) sit flush on grass!
  // Seated hip height = seatHeight + 0.04m so thighs rest flush on dugout bucket cushion!
  const seatedHipY = (spec.seatHeight ?? 0.48) + 0.04;
  hipGroup.position.y = spec.seated ? seatedHipY : 0.87;
  bodyScaleGroup.add(hipGroup);

  // Materials
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 512;
  faceCanvas.height = 256;
  const paintOpts = { skinHex, hairColor, beardStyle, role: spec.role, seed: spec.seed, expr: 'neutral' as SidelineExpression };
  paintRealisticFaceTexture(faceCanvas, paintOpts);
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = maxAniso;

  const skinFaceMat = new THREE.MeshPhysicalMaterial({
    map: faceTex,
    normalMap: getSharedSkinNormal(),
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughness: 0.46,
    metalness: 0.02,
    sheen: 0.28,
    sheenRoughness: 0.62,
    sheenColor: new THREE.Color('#f4c4a8'),
  });
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(skinHex),
    normalMap: getSharedSkinNormal(),
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughness: 0.48,
    metalness: 0.02,
    sheen: 0.24,
    sheenColor: new THREE.Color('#f4c4a8'),
  });

  const shirtTex = createClothingTexture(spec, maxAniso);
  const shirtMat = new THREE.MeshPhysicalMaterial({
    map: shirtTex,
    normalMap: getSharedFabricNormal(),
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughness: 0.66,
    metalness: 0.04,
    sheen: 0.3,
    sheenRoughness: 0.58,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.bibColor ?? spec.shirtPrimary),
    normalMap: getSharedFabricNormal(),
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.68,
    metalness: 0.03,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.pantsColor ?? (spec.role === 'sub_bench' || spec.role === 'sub_warmup' ? '#111827' : '#0f172a')),
    normalMap: getSharedFabricNormal(),
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.72,
    metalness: 0.03,
  });
  const shoeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(spec.shoeColor ?? (spec.role === 'manager' ? '#111827' : '#e2e8f0')),
    roughness: spec.role === 'manager' ? 0.26 : 0.36,
    metalness: 0.14,
    clearcoat: spec.role === 'manager' ? 0.45 : 0.2,
  });
  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f3ef,
    roughness: 0.12,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });
  const irisMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(eyeColor) });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x050507 });

  disposables.push(faceTex, skinFaceMat, skinMat, shirtTex, shirtMat, sleeveMat, pantsMat, shoeMat, scleraMat, irisMat, pupilMat);

  // Pelvis / Hips
  const pelvis = new THREE.Mesh(getPelvisGeo(), pantsMat);
  pelvis.castShadow = true;
  hipGroup.add(pelvis);

  // Torso group pivoted at waist
  const torso = new THREE.Group();
  torso.position.set(0, 0.09, 0);
  hipGroup.add(torso);

  const torsoMesh = new THREE.Mesh(getTorsoGeo(), shirtMat);
  torsoMesh.castShadow = true;
  torso.add(torsoMesh);

  // Neck
  const neck = new THREE.Mesh(getNeckGeo(), skinMat);
  neck.position.set(0, 0.59, 0.005);
  torso.add(neck);

  // Sculpted Head Group pivoted cleanly at base of skull
  const head = new THREE.Group();
  head.position.set(0, 0.725, 0.012);
  torso.add(head);

  const headMesh = new THREE.Mesh(getSculptedHeadGeo(), skinFaceMat);
  // Three.js SphereGeometry maps u=0.25 (painted face center) directly to +Z natively
  headMesh.rotation.y = 0;
  headMesh.castShadow = true;
  head.add(headMesh);

  // Real 3D Ears
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(getEarGeo(), skinMat);
    ear.position.set(s * 0.092, -0.002, -0.008);
    ear.rotation.z = s * -0.1;
    ear.rotation.y = s * 0.25;
    head.add(ear);
  });

  // Real 3D Sculpted Nose
  const nose = new THREE.Mesh(getNoseGeo(), skinMat);
  nose.position.set(0, -0.006, 0.104);
  nose.rotation.x = 0.28;
  head.add(nose);

  // Real 3D Eyes (Recessed Sclera + Iris + Pupil for natural specular catchlights!)
  const irisGeo = new THREE.CircleGeometry(0.0062, 10);
  const pupilGeo = new THREE.CircleGeometry(0.0031, 8);
  disposables.push(irisGeo, pupilGeo);
  [-1, 1].forEach((s) => {
    const eye = new THREE.Mesh(getEyeGeo(), scleraMat);
    eye.position.set(s * 0.031, 0.015, 0.084);
    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(0, 0, 0.0132);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(0, 0, 0.0136);
    eye.add(iris, pupil);
    head.add(eye);
  });

  // Optional Glasses (e.g. Klopp / tactical analyst!)
  if (spec.glasses) {
    const rimGeo = new THREE.TorusGeometry(0.019, 0.0026, 6, 16);
    const bridgeGeo = new THREE.BoxGeometry(0.022, 0.0028, 0.003);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.65 });
    disposables.push(rimGeo, bridgeGeo, frameMat);
    const lRim = new THREE.Mesh(rimGeo, frameMat);
    lRim.position.set(-0.031, 0.015, 0.102);
    const rRim = new THREE.Mesh(rimGeo, frameMat);
    rRim.position.set(0.031, 0.015, 0.102);
    const br = new THREE.Mesh(bridgeGeo, frameMat);
    br.position.set(0, 0.017, 0.103);
    head.add(lRim, rRim, br);
  }

  // Layered 3D Hair
  addLayeredHair(head, hairStyle, hairColor, hairHighlight, disposables);

  // Arms: Upper Arm -> Elbow ForeArm -> Hand (proper 2-segment articulation!)
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.225, 0.47, 0);
    const upper = new THREE.Mesh(getUpperArmGeo(), sleeveMat);
    upper.castShadow = true;
    arm.add(upper);

    const fore = new THREE.Group();
    fore.position.set(0, -0.275, 0);
    const isShortSleeve = spec.role === 'sub_bench' || spec.role === 'sub_warmup' || spec.role === 'ball_boy';
    const foreMesh = new THREE.Mesh(getForeArmGeo(), isShortSleeve ? skinMat : sleeveMat);
    foreMesh.castShadow = true;
    fore.add(foreMesh);

    const hand = new THREE.Mesh(getHandGeo(), skinMat);
    hand.position.set(0, -0.285, 0.006);
    fore.add(hand);

    arm.add(fore);
    torso.add(arm);
    return { arm, fore };
  };

  const leftA = makeArm(-1);
  const rightA = makeArm(1);

  // Optional Tactical Clipboard / Tablet for Assistant Coaches
  if (spec.hasClipboard) {
    const boardGeo = new THREE.BoxGeometry(0.22, 0.3, 0.014);
    const screenGeo = new THREE.PlaneGeometry(0.19, 0.24);
    const boardMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.5 });
    const screenMat = new THREE.MeshBasicMaterial({ color: 0x166534 });
    disposables.push(boardGeo, screenGeo, boardMat, screenMat);
    const board = new THREE.Mesh(boardGeo, boardMat);
    board.position.set(0, -0.26, 0.11);
    board.rotation.x = -0.95;
    const scr = new THREE.Mesh(screenGeo, screenMat);
    scr.position.z = 0.008;
    board.add(scr);
    rightA.fore.add(board);
  }

  // Legs: Thigh -> Knee Shin -> Shoe (proper 2-segment articulation!)
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.095, -0.02, 0);
    const thigh = new THREE.Mesh(getThighGeo(), pantsMat);
    thigh.castShadow = true;
    leg.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.415, 0);
    const calfMat = spec.role === 'official' ? skinMat : pantsMat;
    const calf = new THREE.Mesh(getCalfGeo(), calfMat);
    calf.castShadow = true;
    knee.add(calf);

    // Tall official referee socks
    if (spec.role === 'official') {
      const sockGeo = new THREE.CylinderGeometry(0.056, 0.042, 0.28, 12);
      const sockMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72 });
      disposables.push(sockGeo, sockMat);
      const sock = new THREE.Mesh(sockGeo, sockMat);
      sock.position.y = -0.26;
      knee.add(sock);
    }

    const shoe = new THREE.Mesh(getShoeGeo(), shoeMat);
    shoe.position.set(0, -0.415, 0.058);
    knee.add(shoe);

    leg.add(knee);
    hipGroup.add(leg);
    return { leg, knee };
  };

  const leftL = makeLeg(-1);
  const rightL = makeLeg(1);

  if (spec.seated) {
    leftL.leg.rotation.x = -Math.PI * 0.48;
    rightL.leg.rotation.x = -Math.PI * 0.48;
    leftL.knee.rotation.x = Math.PI * 0.48;
    rightL.knee.rotation.x = Math.PI * 0.48;
    leftA.fore.rotation.x = -0.78;
    rightA.fore.rotation.x = -0.78;
    leftA.arm.rotation.x = -0.35;
    rightA.arm.rotation.x = -0.35;
  }

  // Contact shadow underneath standing character
  if (!spec.seated) {
    const shGeo = new THREE.PlaneGeometry(0.72, 0.72);
    const shMat = new THREE.MeshBasicMaterial({
      map: getSharedContactShadowTex(),
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    });
    disposables.push(shGeo, shMat);
    const sh = new THREE.Mesh(shGeo, shMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.025;
    root.add(sh);
  }

  let currentExpr: SidelineExpression = 'neutral';
  const setExpression = (expr: SidelineExpression) => {
    if (currentExpr === expr) return;
    currentExpr = expr;
    paintRealisticFaceTexture(faceCanvas, { ...paintOpts, expr });
    faceTex.needsUpdate = true;
  };

  return {
    root,
    hipGroup,
    torso,
    head,
    leftArm: leftA.arm,
    rightArm: rightA.arm,
    leftForeArm: leftA.fore,
    rightForeArm: rightA.fore,
    leftLeg: leftL.leg,
    rightLeg: rightL.leg,
    leftKnee: leftL.knee,
    rightKnee: rightL.knee,
    setExpression,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
