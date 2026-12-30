import * as THREE from 'three';
import { ClubConfig, GraphicsQuality, StadiumProfile, WeatherMode } from '../types/game';
import {
  buildRealisticSidelineHuman,
  SidelineCharacterRig,
  SidelineCharacterSpec,
  SidelineHairStyle,
} from './sidelineCharacterBuilder';

export const PITCH_HALF_X = 64;
export const PITCH_HALF_Z = 42;
export const GOAL_HALF_W = 3.66;
export const GOAL_HEIGHT = 2.44;
export const GOAL_DEPTH = 2.25;

export interface StadiumHandle {
  group: THREE.Group;
  varDefenderLine: THREE.Mesh;
  varAttackerLine: THREE.Mesh;
  showSubBoard: (inNum: number, outNum: number) => void;
  triggerLinesmanFlag: (side: 'north' | 'south', duration?: number) => void;
  triggerMedicalStaff: (targetX: number, targetZ: number, duration?: number) => void;
  triggerGoalCelebration: (
    scoringTeam: 'user' | 'ai',
    targetX: number,
    targetZ: number,
    duration: number,
    isImportant: boolean
  ) => void;
  triggerMissReaction: (team: 'user' | 'ai', duration?: number) => void;
  clearGoalCelebration: () => void;
  update: (
    dt: number,
    elapsed: number,
    leftNetRipple: number,
    rightNetRipple: number,
    crowdExcitement: number,
    focusX?: number,
    focusZ?: number
  ) => void;
  dispose: () => void;
}

function createTeamBannerTexture(title: string, bg: string, fg: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 118, 512, 10);
  ctx.fillStyle = fg;
  ctx.font = 'italic 900 50px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 66);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawSubBoardCanvas(canvas: HTMLCanvasElement, inNum: number, outNum: number) {
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#060B17';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 248, 120);
  ctx.font = '900 62px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#22C55E';
  ctx.fillText(String(inNum).padStart(2, '0'), 68, 72);
  ctx.fillStyle = '#EF4444';
  ctx.fillText(String(outNum).padStart(2, '0'), 188, 72);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 18px sans-serif';
  ctx.fillText('IN', 68, 22);
  ctx.fillText('OUT', 188, 22);
}

function createSkyDomeTexture(weather: WeatherMode): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  if (weather === 'clear_day') {
    grad.addColorStop(0.0, '#1d4ed8');
    grad.addColorStop(0.45, '#3b82f6');
    grad.addColorStop(0.78, '#93c5fd');
    grad.addColorStop(0.95, '#dbeafe');
    grad.addColorStop(1.0, '#60a5fa');
  } else if (weather === 'cloudy_day') {
    grad.addColorStop(0.0, '#475569');
    grad.addColorStop(0.48, '#64748b');
    grad.addColorStop(0.82, '#94a3b8');
    grad.addColorStop(1.0, '#475569');
  } else if (weather === 'crisp_evening') {
    grad.addColorStop(0.0, '#071329');
    grad.addColorStop(0.45, '#132a52');
    grad.addColorStop(0.75, '#2b4d82');
    grad.addColorStop(0.92, '#3d587e');
    grad.addColorStop(1.0, '#0e192b');
  } else if (weather === 'rain_night') {
    grad.addColorStop(0.0, '#040811');
    grad.addColorStop(0.5, '#0b1424');
    grad.addColorStop(0.85, '#1b2c42');
    grad.addColorStop(1.0, '#09101c');
  } else {
    grad.addColorStop(0.0, '#040914');
    grad.addColorStop(0.48, '#0a162c');
    grad.addColorStop(0.82, '#1a3258');
    grad.addColorStop(1.0, '#091120');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  if (weather === 'clear_day' || weather === 'cloudy_day') {
    // Soft atmospheric clouds / sun glow
    if (weather === 'clear_day') {
      const sun = ctx.createRadialGradient(390, 62, 6, 390, 62, 95);
      sun.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
      sun.addColorStop(0.35, 'rgba(254, 240, 138, 0.42)');
      sun.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(280, 0, 220, 170);
    }
    for (let c = 0; c < 9; c++) {
      const cx = (c * 64 + 25) % 512;
      const cy = 65 + (c % 3) * 28;
      const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 56);
      cg.addColorStop(0, weather === 'cloudy_day' ? 'rgba(226,232,240,0.42)' : 'rgba(255,255,255,0.34)');
      cg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = cg;
      ctx.fillRect(cx - 56, cy - 56, 112, 112);
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const gx = 60 + i * 82;
      const rad = ctx.createRadialGradient(gx, 195, 4, gx, 195, 72);
      rad.addColorStop(
        0,
        weather === 'crisp_evening' ? 'rgba(130, 175, 240, 0.16)' : 'rgba(95, 165, 255, 0.14)'
      );
      rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rad;
      ctx.fillRect(gx - 72, 120, 144, 130);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPitchTextures(stadium: StadiumProfile, weather: WeatherMode): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  normal: THREE.DataTexture;
} {
  const w = 2048;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const rw = 1024;
  const rh = 512;
  const rCanvas = document.createElement('canvas');
  rCanvas.width = rw;
  rCanvas.height = rh;
  const rCtx = rCanvas.getContext('2d')!;

  const bands = 18;
  const bandW = w / bands;
  const rBandW = rw / bands;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? stadium.turfPrimary : stadium.turfStripe;
    ctx.fillRect(i * bandW, 0, bandW + 1, h);

    const rVal =
      i % 2 === 0
        ? weather === 'rain_night'
          ? 70
          : 152
        : weather === 'rain_night'
        ? 100
        : 198;
    rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rCtx.fillRect(i * rBandW, 0, rBandW + 1, rh);
  }

  const crossBands = 10;
  const crossH = h / crossBands;
  const rCrossH = rh / crossBands;
  for (let j = 0; j < crossBands; j++) {
    ctx.fillStyle = j % 2 === 0 ? 'rgba(255, 255, 255, 0.026)' : 'rgba(0, 0, 0, 0.028)';
    ctx.fillRect(0, j * crossH, w, crossH);

    rCtx.fillStyle = j % 2 === 0 ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.05)';
    rCtx.fillRect(0, j * rCrossH, rw, rCrossH);
  }

  const addWearPatch = (cx: number, cy: number, radius: number, alpha: number) => {
    const wear = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius);
    wear.addColorStop(0, `rgba(104, 88, 48, ${alpha})`);
    wear.addColorStop(0.6, `rgba(88, 86, 44, ${alpha * 0.45})`);
    wear.addColorStop(1, 'rgba(88, 86, 44, 0)');
    ctx.fillStyle = wear;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  };
  addWearPatch(165, h / 2, 105, 0.2);
  addWearPatch(w - 165, h / 2, 105, 0.2);
  addWearPatch(w / 2, h / 2, 62, 0.12);

  for (let i = 0; i < 24000; i++) {
    const gx = Math.random() * w;
    const gy = Math.random() * h;
    ctx.fillStyle =
      Math.random() > 0.45 ? 'rgba(232, 255, 206, 0.048)' : 'rgba(5, 26, 10, 0.058)';
    ctx.fillRect(gx, gy, 2, Math.random() > 0.5 ? 3 : 2);
  }
  for (let i = 0; i < 6500; i++) {
    const gx = Math.random() * rw;
    const gy = Math.random() * rh;
    rCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)';
    rCtx.fillRect(gx, gy, 2, 2);
  }

  if (weather === 'rain_night') {
    for (let i = 0; i < 24; i++) {
      const px = 140 + Math.random() * (rw - 280);
      const py = 70 + Math.random() * (rh - 140);
      const pr = 18 + Math.random() * 42;
      const pGrad = rCtx.createRadialGradient(px, py, 2, px, py, pr);
      pGrad.addColorStop(0, 'rgba(18, 18, 18, 0.75)');
      pGrad.addColorStop(1, 'rgba(18, 18, 18, 0)');
      rCtx.fillStyle = pGrad;
      rCtx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }
  }

  // Crisp chalk pitch markings
  const padX = 110;
  const padY = 82;
  const pw = w - padX * 2;
  const ph = h - padY * 2;
  const cx = w / 2;
  const cy = h / 2;
  const mToPxX = pw / (PITCH_HALF_X * 2);
  const mToPxY = ph / (PITCH_HALF_Z * 2);

  ctx.strokeStyle = 'rgba(246, 250, 255, 0.25)';
  ctx.lineWidth = 9;
  ctx.strokeRect(padX, padY, pw, ph);

  ctx.strokeStyle = 'rgba(248, 252, 255, 0.96)';
  ctx.lineWidth = 5;
  ctx.strokeRect(padX, padY, pw, ph);

  ctx.beginPath();
  ctx.moveTo(cx, padY);
  ctx.lineTo(cx, padY + ph);
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(cx, cy, 9.15 * mToPxX, 9.15 * mToPxY, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(248, 252, 255, 0.98)';
  ctx.beginPath();
  ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
  ctx.fill();

  const penW = 16.5 * mToPxX;
  const penH = 40.32 * mToPxY;
  const sixW = 5.5 * mToPxX;
  const sixH = 18.32 * mToPxY;
  const penSpotDist = 11 * mToPxX;

  ctx.strokeRect(padX, cy - penH / 2, penW, penH);
  ctx.strokeRect(padX, cy - sixH / 2, sixW, sixH);
  ctx.beginPath();
  ctx.arc(padX + penSpotDist, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(padX + penSpotDist, cy, 9.15 * mToPxX, 9.15 * mToPxY, 0, -0.66, 0.66);
  ctx.stroke();

  ctx.strokeRect(padX + pw - penW, cy - penH / 2, penW, penH);
  ctx.strokeRect(padX + pw - sixW, cy - sixH / 2, sixW, sixH);
  ctx.beginPath();
  ctx.arc(padX + pw - penSpotDist, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(padX + pw - penSpotDist, cy, 9.15 * mToPxX, 9.15 * mToPxY, 0, Math.PI - 0.66, Math.PI + 0.66);
  ctx.stroke();

  const cornerR = 1.4 * mToPxX;
  ctx.beginPath();
  ctx.arc(padX, padY, cornerR, 0, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + pw, padY, cornerR, Math.PI / 2, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + pw, padY + ph, cornerR, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX, padY + ph, cornerR, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(235, 245, 255, 0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(cx - 220, 20, 145, 44);
  ctx.strokeRect(cx + 75, 20, 145, 44);

  const nSize = 256;
  const nData = new Uint8Array(nSize * nSize * 4);
  for (let y = 0; y < nSize; y++) {
    for (let x = 0; x < nSize; x++) {
      const idx = (y * nSize + x) * 4;
      const blade = Math.sin(x * 0.9 + y * 0.35) * 0.4 + (Math.random() - 0.5) * 0.9;
      const cross = Math.cos(y * 1.15 - x * 0.25) * 0.35 + (Math.random() - 0.5) * 0.7;
      nData[idx] = Math.max(0, Math.min(255, Math.round(128 + blade * 28)));
      nData[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + cross * 28)));
      nData[idx + 2] = 242;
      nData[idx + 3] = 255;
    }
  }
  const normal = new THREE.DataTexture(nData, nSize, nSize);
  normal.wrapS = THREE.RepeatWrapping;
  normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(36, 24);
  normal.needsUpdate = true;

  const albedo = new THREE.CanvasTexture(canvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  const roughness = new THREE.CanvasTexture(rCanvas);
  return { albedo, roughness, normal };
}

/**
 * Builds a lightweight 3-blade curved grass tuft BufferGeometry with root-to-tip vertex colors.
 */
function createGrassTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];

  const bladeAngles = [0, 2.09, 4.18];
  const wBase = 0.028;
  const wMid = 0.018;
  const hMid = 0.055;
  const hTip = 0.115;

  bladeAngles.forEach((ang, bi) => {
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const lean = 0.025 + bi * 0.008;
    const ox = cos * 0.02;
    const oz = sin * 0.02;

    const pBL = [-sin * wBase + ox, 0, cos * wBase + oz];
    const pBR = [sin * wBase + ox, 0, -cos * wBase + oz];
    const pML = [-sin * wMid + ox + cos * lean * 0.45, hMid, cos * wMid + oz + sin * lean * 0.45];
    const pMR = [sin * wMid + ox + cos * lean * 0.45, hMid, -cos * wMid + oz + sin * lean * 0.45];
    const pT = [ox + cos * lean, hTip, oz + sin * lean];

    const pushVert = (p: number[], shade: number) => {
      positions.push(p[0], p[1], p[2]);
      normals.push(0, 1, 0);
      colors.push(shade, shade, shade);
    };

    // Lower quad (2 triangles) + Upper tip triangle
    pushVert(pBL, 0.42);
    pushVert(pBR, 0.42);
    pushVert(pMR, 0.78);

    pushVert(pBL, 0.42);
    pushVert(pMR, 0.78);
    pushVert(pML, 0.78);

    pushVert(pML, 0.78);
    pushVert(pMR, 0.78);
    pushVert(pT, 1.0);
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

/**
 * Builds sculpted anatomical human spectator torso (shoulders + chest + tapered waist) & raised cheering arms.
 */
function createSpectatorTorsoGeometry(): THREE.BufferGeometry {
  // Lathe / box-free sculpted upper body profile
  const pts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.18, 0.04),
    new THREE.Vector2(0.2, 0.25),
    new THREE.Vector2(0.26, 0.46), // Broad shoulders
    new THREE.Vector2(0.14, 0.56), // Collar
    new THREE.Vector2(0.08, 0.62), // Neck base
    new THREE.Vector2(0.01, 0.64),
  ];
  const geo = new THREE.LatheGeometry(pts, 6);
  geo.scale(1.12, 1.0, 0.72); // Natural human torso aspect ratio (wider across shoulders than front-to-back)
  geo.computeVertexNormals();
  return geo;
}

function createCheeringArmsGeometry(): THREE.BufferGeometry {
  // Two angled V-shaped cheering arms merged into a single BufferGeometry
  const positions: number[] = [];
  const normals: number[] = [];
  const addArm = (side: -1 | 1) => {
    const arm = new THREE.CylinderGeometry(0.055, 0.068, 0.46, 5);
    arm.translate(0, 0.23, 0);
    arm.rotateZ(side * -0.52);
    arm.rotateX(0.22);
    arm.translate(side * 0.23, 0.44, 0.04);
    const nonIdx = arm.toNonIndexed();
    const pos = nonIdx.attributes.position;
    const norm = nonIdx.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(norm.getX(i), norm.getY(i), norm.getZ(i));
    }
    arm.dispose();
    nonIdx.dispose();
  };
  addArm(-1);
  addArm(1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

function createGoalNetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  ctx.strokeStyle = 'rgba(248, 252, 255, 0.92)';
  ctx.lineWidth = 3.0;
  for (let i = -128; i < 256; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + 128, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 4.5);
  return tex;
}

function createLedBoardTexture(stadium: StadiumProfile, homeClub?: ClubConfig, awayClub?: ClubConfig): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#040814';
  ctx.fillRect(0, 0, 2048, 128);

  const hName = homeClub ? homeClub.name.toUpperCase() : 'REAL MADRID';
  const aName = awayClub ? awayClub.name.toUpperCase() : 'FC BARCELONA';
  const hCol = homeClub?.colors.homePrimary ?? '#00529F';
  const aCol = awayClub?.colors.homePrimary ?? '#8A0038';

  const panelColors = [
    ['#00529F', '#00A3FF', 'IKFC 2027  •  OFFICIAL TOURNAMENT EDITION'],
    ['#0F172A', '#CFA63A', 'MADE BY IBRAHIM KLASRA  •  IKFC 2027'],
    [hCol, aCol, `${hName}  vs  ${aName}`],
    ['#051025', '#38BDF8', `${stadium.name.toUpperCase()}  •  LIVE BROADCAST`],
  ];

  const pw = 2048 / panelColors.length;
  panelColors.forEach(([c1, c2, label], idx) => {
    const x0 = idx * pw;
    const grad = ctx.createLinearGradient(x0, 0, x0 + pw, 0);
    grad.addColorStop(0, c1);
    grad.addColorStop(0.5, c2);
    grad.addColorStop(1, c1);
    ctx.fillStyle = grad;
    ctx.fillRect(x0 + 4, 0, pw - 8, 10);
    ctx.fillRect(x0 + 4, 118, pw - 8, 10);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(x0 + 6, 14, pw - 12, 100);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 28px Archivo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x0 + pw / 2, 65);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2.5, 1);
  return tex;
}

function createTunnelBannerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#071022';
  ctx.fillRect(0, 0, 1024, 192);
  ctx.strokeStyle = '#CFA63A';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 1012, 180);

  ctx.fillStyle = '#00A3FF';
  ctx.font = '800 24px Archivo, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('IKFC 2027  •  MADE BY IBRAHIM KLASRA', 512, 56);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '900 44px Archivo, sans-serif';
  ctx.fillText('IBRAHIM KLASRA FOOTBALL CLUB', 512, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createJumbotronTexture(stadium: StadiumProfile, homeClub?: ClubConfig, awayClub?: ClubConfig): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070E1F';
  ctx.fillRect(0, 0, 512, 256);

  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, 'rgba(0, 163, 255, 0.3)');
  grad.addColorStop(0.5, 'rgba(15, 23, 42, 0.12)');
  grad.addColorStop(1, 'rgba(207, 166, 58, 0.3)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#00A3FF';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.fillStyle = '#00A3FF';
  ctx.font = '800 20px Archivo, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('IBRAHIM KLASRA FOOTBALL CLUB', 256, 46);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 50px Archivo, sans-serif';
  ctx.fillText(`${homeClub?.shortCode ?? 'RMA'}   vs   ${awayClub?.shortCode ?? 'FCB'}`, 256, 118);

  ctx.fillStyle = '#CFA63A';
  ctx.font = '700 20px Archivo, sans-serif';
  ctx.fillText(`IKFC 2027  •  ${stadium.name.toUpperCase()}`, 256, 178);

  ctx.fillStyle = '#B9C8DE';
  ctx.font = '700 15px Archivo, sans-serif';
  ctx.fillText('MADE BY IBRAHIM KLASRA', 256, 218);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDrapedNetGeometry(
  width: number,
  height: number,
  segW: number,
  segH: number,
  sagAmount: number
): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, height, segW, segH);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (width * 0.5);
    const ny = (y + height * 0.5) / height;
    const sag = Math.sin(ny * Math.PI) * (1 - nx * nx * 0.35) * sagAmount;
    pos.setZ(i, sag);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildStadium3D(
  scene: THREE.Scene,
  stadium: StadiumProfile,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  graphicsQuality: GraphicsQuality = 'auto',
  weatherOverride?: 'auto' | WeatherMode,
  homeClub?: ClubConfig,
  awayClub?: ClubConfig
): StadiumHandle {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const activeWeather: WeatherMode =
    weatherOverride && weatherOverride !== 'auto' ? weatherOverride : stadium.weather;
  const isDay = activeWeather === 'clear_day' || activeWeather === 'cloudy_day';

  const skyHex =
    activeWeather === 'clear_day'
      ? 0x60a5fa
      : activeWeather === 'cloudy_day'
      ? 0x64748b
      : activeWeather === 'crisp_evening'
      ? 0x0b1933
      : activeWeather === 'rain_night'
      ? 0x060b16
      : 0x060d1c;
  scene.background = new THREE.Color(skyHex);
  scene.fog = new THREE.FogExp2(
    skyHex,
    activeWeather === 'rain_night'
      ? 0.0028
      : activeWeather === 'cloudy_day'
      ? 0.0022
      : activeWeather === 'clear_day'
      ? 0.0012
      : 0.0019
  );

  // Gradient Sky Dome
  const skyTex = createSkyDomeTexture(activeWeather);
  const skyGeo = new THREE.SphereGeometry(330, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({
    map: skyTex,
    side: THREE.BackSide,
    fog: false,
  });
  disposables.push(skyTex, skyGeo, skyMat);
  group.add(new THREE.Mesh(skyGeo, skyMat));

  // Calibrated Broadcast Stadium Lighting Rig
  const hemi = new THREE.HemisphereLight(
    isDay ? 0xe0f2fe : 0xc8e0ff,
    isDay ? 0x22663c : 0x134d2c,
    activeWeather === 'clear_day' ? 1.25 : activeWeather === 'cloudy_day' ? 1.15 : 0.96
  );
  group.add(hemi);

  const keyLight = new THREE.DirectionalLight(
    activeWeather === 'clear_day'
      ? 0xfff3d4
      : activeWeather === 'cloudy_day'
      ? 0xe2e8f0
      : activeWeather === 'crisp_evening'
      ? 0xfff0db
      : 0xfff7ea,
    activeWeather === 'clear_day' ? 2.95 : activeWeather === 'cloudy_day' ? 1.85 : 2.55
  );
  keyLight.position.set(26, 58, 30);
  keyLight.castShadow = !isSoftwareGl && graphicsQuality !== 'low';
  const shadowRes =
    isSoftwareGl || graphicsQuality === 'low'
      ? 512
      : graphicsQuality === 'ultra'
      ? 2048
      : 1024;
  keyLight.shadow.mapSize.width = shadowRes;
  keyLight.shadow.mapSize.height = shadowRes;
  keyLight.shadow.camera.near = 14;
  keyLight.shadow.camera.far = 155;
  keyLight.shadow.camera.left = -34;
  keyLight.shadow.camera.right = 34;
  keyLight.shadow.camera.top = 28;
  keyLight.shadow.camera.bottom = -28;
  keyLight.shadow.bias = -0.0008;
  keyLight.shadow.normalBias = 0.055;
  group.add(keyLight);
  group.add(keyLight.target);

  const fillLight = new THREE.DirectionalLight(isDay ? 0xbae6fd : 0x8ec8ff, isDay ? 1.05 : 0.92);
  fillLight.position.set(-48, 38, -42);
  group.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xdcedff, isDay ? 0.55 : 0.72);
  rimLight.position.set(0, 32, -66);
  group.add(rimLight);

  // 1. High-Resolution Grass Pitch + Normal + Roughness Maps
  const { albedo: pitchTex, roughness: pitchRoughTex, normal: pitchNormalTex } =
    createPitchTextures(stadium, activeWeather);
  pitchTex.anisotropy = maxAnisotropy;
  pitchRoughTex.anisotropy = maxAnisotropy;
  pitchNormalTex.anisotropy = maxAnisotropy;
  disposables.push(pitchTex, pitchRoughTex, pitchNormalTex);

  const planeW = 142.0;
  const planeH = 98.0;
  const pitchGeo = new THREE.PlaneGeometry(planeW, planeH);
  const pitchMat = new THREE.MeshStandardMaterial({
    map: pitchTex,
    roughnessMap: pitchRoughTex,
    normalMap: pitchNormalTex,
    normalScale: new THREE.Vector2(0.48, 0.48),
    roughness: 1.0,
    metalness: activeWeather === 'rain_night' ? 0.16 : 0.02,
    envMapIntensity: activeWeather === 'rain_night' ? 1.15 : 0.48,
  });
  disposables.push(pitchGeo, pitchMat);

  const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.receiveShadow = true;
  group.add(pitchMesh);

  // 1b. Instanced 3D Grass Blade Clusters across playable turf (GPU wind shader)
  const grassUniforms = { uGrassTime: { value: 0 } };
  if (!isSoftwareGl && graphicsQuality !== 'low') {
    const tuftCount =
      graphicsQuality === 'medium' ? 1100 : graphicsQuality === 'high' ? 2100 : graphicsQuality === 'ultra' ? 3600 : 1850;
    const tuftGeo = createGrassTuftGeometry();
    const tuftMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    tuftMat.customProgramCacheKey = () => 'grass-tuft-wind-v1';
    tuftMat.onBeforeCompile = (shader) => {
      shader.uniforms.uGrassTime = grassUniforms.uGrassTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\nuniform float uGrassTime;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            float gPhase = instanceMatrix[3].x * 0.65 + instanceMatrix[3].z * 0.45;
            float tipMask = clamp(position.y / 0.115, 0.0, 1.0);
            transformed.x += sin(uGrassTime * 2.5 + gPhase) * 0.024 * tipMask * tipMask;
            transformed.z += cos(uGrassTime * 1.9 + gPhase * 1.2) * 0.018 * tipMask * tipMask;
          #endif`
        );
    };
    disposables.push(tuftGeo, tuftMat);

    const grassMesh = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
    grassMesh.receiveShadow = true;
    grassMesh.frustumCulled = false;

    const gDummy = new THREE.Object3D();
    const gCol = new THREE.Color();
    const primaryCol = new THREE.Color(stadium.turfPrimary).multiplyScalar(1.06);
    const stripeCol = new THREE.Color(stadium.turfStripe).multiplyScalar(1.06);
    const bandWidthM = planeW / 18;

    for (let i = 0; i < tuftCount; i++) {
      const gx = (Math.random() - 0.5) * (PITCH_HALF_X * 2 - 0.8);
      const gz = (Math.random() - 0.5) * (PITCH_HALF_Z * 2 - 0.8);
      gDummy.position.set(gx, 0.0, gz);
      gDummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
      const sc = 0.85 + Math.random() * 0.55;
      gDummy.scale.set(sc, 0.72 + Math.random() * 0.52, sc);
      gDummy.updateMatrix();
      grassMesh.setMatrixAt(i, gDummy.matrix);

      const bandIdx = Math.floor((gx + planeW * 0.5) / bandWidthM);
      gCol.copy(bandIdx % 2 === 0 ? primaryCol : stripeCol);
      gCol.offsetHSL((Math.random() - 0.5) * 0.015, 0, (Math.random() - 0.5) * 0.04);
      grassMesh.setColorAt(i, gCol);
    }
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    group.add(grassMesh);
  }

  // Synthetic Track / Technical Perimeter Apron
  const apronGeo = new THREE.PlaneGeometry(540, 540);
  const apronMat = new THREE.MeshStandardMaterial({
    color: isDay ? 0x1e293b : 0x0d1727,
    roughness: activeWeather === 'rain_night' ? 0.34 : 0.86,
    metalness: activeWeather === 'rain_night' ? 0.22 : 0.08,
  });
  disposables.push(apronGeo, apronMat);
  const apronMesh = new THREE.Mesh(apronGeo, apronMat);
  apronMesh.rotation.x = -Math.PI / 2;
  apronMesh.position.y = -0.04;
  apronMesh.receiveShadow = true;
  group.add(apronMesh);

  // Detailed Technical Dugouts (Recessed Concrete Hood + Glass Roof + Individual Bucket Seats)
  const dugoutBackGeo = new THREE.BoxGeometry(9.6, 2.1, 0.3);
  const dugoutSideGeo = new THREE.BoxGeometry(0.28, 2.1, 2.3);
  const dugoutMat = new THREE.MeshStandardMaterial({
    color: 0x162032,
    roughness: 0.42,
    metalness: 0.55,
  });
  const glassRoofGeo = new THREE.CylinderGeometry(1.4, 1.4, 9.6, 12, 1, true, 0, Math.PI * 0.55);
  const glassRoofMat = new THREE.MeshPhysicalMaterial({
    color: 0x67c7ff,
    transparent: true,
    opacity: 0.4,
    roughness: 0.12,
    clearcoat: 0.85,
    side: THREE.DoubleSide,
  });
  const seatBackGeo = new THREE.BoxGeometry(0.56, 0.90, 0.12);
  const seatBolsterGeo = new THREE.BoxGeometry(0.08, 0.72, 0.18);
  const seatHeadGeo = new THREE.BoxGeometry(0.42, 0.22, 0.14);
  const seatBaseGeo = new THREE.BoxGeometry(0.56, 0.12, 0.54);
  const seatPedestalGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.44, 10);
  const seatHomeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(homeClub?.colors.homePrimary ?? '#f8fafc'),
    roughness: 0.38,
    metalness: 0.08,
  });
  const seatAwayMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(awayClub?.colors.homePrimary ?? '#00529f'),
    roughness: 0.38,
    metalness: 0.08,
  });
  const seatTrimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.48, metalness: 0.35 });
  disposables.push(
    dugoutBackGeo,
    dugoutSideGeo,
    dugoutMat,
    glassRoofGeo,
    glassRoofMat,
    seatBackGeo,
    seatBolsterGeo,
    seatHeadGeo,
    seatBaseGeo,
    seatPedestalGeo,
    seatHomeMat,
    seatAwayMat,
    seatTrimMat
  );

  const northDugoutZ = -(PITCH_HALF_Z + 4.8);
  [-15.5, 15.5].forEach((dx, bIdx) => {
    const back = new THREE.Mesh(dugoutBackGeo, dugoutMat);
    back.position.set(dx, 1.05, northDugoutZ - 0.4);
    back.castShadow = true;
    const leftWall = new THREE.Mesh(dugoutSideGeo, dugoutMat);
    leftWall.position.set(dx - 4.7, 1.05, northDugoutZ + 0.7);
    const rightWall = new THREE.Mesh(dugoutSideGeo, dugoutMat);
    rightWall.position.set(dx + 4.7, 1.05, northDugoutZ + 0.7);
    const canopy = new THREE.Mesh(glassRoofGeo, glassRoofMat);
    canopy.rotation.z = Math.PI / 2;
    canopy.position.set(dx, 1.45, northDugoutZ + 0.2);
    group.add(back, leftWall, rightWall, canopy);

    // Ergonomic racing-style dugout bucket seats (cushion top flush at y = 0.55)
    for (let s = -3.6; s <= 3.6; s += 1.02) {
      const mat = bIdx === 0 ? seatHomeMat : seatAwayMat;
      const sBack = new THREE.Mesh(seatBackGeo, mat);
      sBack.position.set(dx + s, 0.96, northDugoutZ + 0.14);
      sBack.rotation.x = -0.14;
      const sHead = new THREE.Mesh(seatHeadGeo, seatTrimMat);
      sHead.position.set(dx + s, 1.42, northDugoutZ + 0.08);
      const lBol = new THREE.Mesh(seatBolsterGeo, seatTrimMat);
      lBol.position.set(dx + s - 0.27, 0.92, northDugoutZ + 0.20);
      lBol.rotation.x = -0.14;
      const rBol = new THREE.Mesh(seatBolsterGeo, seatTrimMat);
      rBol.position.set(dx + s + 0.27, 0.92, northDugoutZ + 0.20);
      rBol.rotation.x = -0.14;
      const sBase = new THREE.Mesh(seatBaseGeo, mat);
      sBase.position.set(dx + s, 0.45, northDugoutZ + 0.42);
      const ped = new THREE.Mesh(seatPedestalGeo, seatTrimMat);
      ped.position.set(dx + s, 0.21, northDugoutZ + 0.34);
      group.add(sBack, sHead, lBol, rBol, sBase, ped);
    }
  });

  // Pitchside Broadcast Cameras, Photographers & Ultra-Realistic Articulated Sideline Crew
  const camBodyGeo = new THREE.BoxGeometry(0.55, 0.45, 0.8);
  const camLensGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.45, 12);
  const camTripodGeo = new THREE.CylinderGeometry(0.05, 0.24, 0.92, 8);
  const camRecGeo = new THREE.SphereGeometry(0.05, 8, 8);
  const camMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 });
  const camRecMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const medKitGeo = new THREE.BoxGeometry(0.36, 0.24, 0.16);
  const medKitMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.36 });
  const spareBallGeo = new THREE.SphereGeometry(0.11, 14, 12);
  const spareBallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.34 });
  disposables.push(
    camBodyGeo,
    camLensGeo,
    camTripodGeo,
    camRecGeo,
    camMat,
    camRecMat,
    medKitGeo,
    medKitMat,
    spareBallGeo,
    spareBallMat
  );

  const cameraHeads: THREE.Mesh[] = [];

  const getManagerLikeness = (club?: ClubConfig, fallbackSeed = 100): Partial<SidelineCharacterSpec> => {
    const name = (club?.manager ?? '').toLowerCase();
    if (name.includes('mourinho')) {
      return { skinHex: '#deb08e', hairColor: '#7a7d84', hairHighlight: '#b8bdc7', hairStyle: 'silver_swept', beardStyle: 'stubble', heightScale: 1.0, buildScale: 1.03 };
    }
    if (name.includes('guardiola')) {
      return { skinHex: '#e2b594', hairColor: '#2c2521', hairHighlight: '#50463f', hairStyle: 'buzz', beardStyle: 'trimmed', heightScale: 1.01, buildScale: 0.97 };
    }
    if (name.includes('klopp')) {
      return { skinHex: '#ecc2a2', hairColor: '#8d6c47', hairHighlight: '#b59267', hairStyle: 'cap_sport', beardStyle: 'full', glasses: true, hasCap: true, heightScale: 1.06, buildScale: 1.03 };
    }
    if (name.includes('ancelotti')) {
      return { skinHex: '#e3b290', hairColor: '#9da2aa', hairHighlight: '#d2d6dd', hairStyle: 'silver_swept', beardStyle: 'none', heightScale: 1.01, buildScale: 1.08 };
    }
    if (name.includes('heynckes') || name.includes('wenger')) {
      return { skinHex: '#ecc3a6', hairColor: '#b5bac2', hairHighlight: '#e2e6ec', hairStyle: 'silver_swept', beardStyle: 'none', heightScale: 1.03, buildScale: 0.98 };
    }
    if (name.includes('mancini') || name.includes('inzaghi')) {
      return { skinHex: '#e1b28f', hairColor: '#221c18', hairHighlight: '#473c33', hairStyle: 'swept_classic', beardStyle: 'stubble', heightScale: 1.02, buildScale: 1.0 };
    }
    const styles: SidelineHairStyle[] = ['swept_classic', 'side_part', 'short_fade'];
    return { hairStyle: styles[fallbackSeed % styles.length], beardStyle: 'stubble', heightScale: 1.02, buildScale: 1.02 };
  };

  const spawnHuman = (
    x: number,
    z: number,
    spec: Omit<SidelineCharacterSpec, 'maxAnisotropy'>
  ): SidelineCharacterRig => {
    const rig = buildRealisticSidelineHuman({ ...spec, maxAnisotropy });
    rig.root.position.set(x, 0, z);
    group.add(rig.root);
    disposables.push(rig);
    return rig;
  };

  const homePrimary = homeClub?.colors.homePrimary ?? '#f8fafc';
  const homeSecondary = homeClub?.colors.homeSecondary ?? '#0f172a';
  const homeAccent = homeClub?.colors.homeAccent ?? '#CFA63A';
  const homeCoachCol = homeClub?.colors.coachColor ?? '#0f172a';
  const homeBib = homeClub?.colors.subBibColor ?? '#00a3ff';
  const homeCode = homeClub?.shortCode ?? 'HOM';

  const awayPrimary = awayClub?.colors.homePrimary ?? '#00529f';
  const awaySecondary = awayClub?.colors.homeSecondary ?? '#1e293b';
  const awayAccent = awayClub?.colors.homeAccent ?? '#f59e0b';
  const awayCoachCol = awayClub?.colors.coachColor ?? '#1e293b';
  const awayBib = awayClub?.colors.subBibColor ?? '#f97316';
  const awayCode = awayClub?.shortCode ?? 'AWY';

  const endCamX = PITCH_HALF_X + 3.8;
  [
    [-endCamX, -11],
    [-endCamX, 11],
    [endCamX, -11],
    [endCamX, 11],
  ].forEach(([cx, cz], idx) => {
    const tripod = new THREE.Mesh(camTripodGeo, camMat);
    tripod.position.set(cx, 0.46, cz);
    const body = new THREE.Mesh(camBodyGeo, camMat);
    body.position.set(cx, 1.02, cz);
    body.lookAt(0, 1, 0);
    const lens = new THREE.Mesh(camLensGeo, camMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0, 0.55);
    const recDot = new THREE.Mesh(camRecGeo, camRecMat);
    recDot.position.set(0.22, 0.2, 0.3);
    body.add(lens, recDot);
    group.add(tripod, body);
    cameraHeads.push(body);

    const op = spawnHuman(cx + (cx < 0 ? -0.78 : 0.78), cz, {
      role: 'cam_op',
      seed: 3100 + idx * 37,
      shirtPrimary: '#1e293b',
      shirtSecondary: '#334155',
      accentColor: '#38bdf8',
      pantsColor: '#0f172a',
      shoeColor: '#111827',
      seated: true,
      seatHeight: 0.46,
    });
    op.root.rotation.y = cx < 0 ? Math.PI / 2 : -Math.PI / 2;
  });

  // Two Head Coaches / Managers wearing tailored official club technical suits with authentic likenesses!
  const coaches = [
    {
      ...spawnHuman(-15.5, -(PITCH_HALF_Z + 2.4), {
        role: 'manager',
        seed: 701,
        shirtPrimary: homeCoachCol,
        shirtSecondary: homeSecondary,
        accentColor: homeAccent,
        pantsColor: '#0f172a',
        shoeColor: '#111827',
        clubCode: homeCode,
        ...getManagerLikeness(homeClub, 1),
      }),
      baseX: -15.5,
      baseZ: -(PITCH_HALF_Z + 2.4),
    },
    {
      ...spawnHuman(15.5, -(PITCH_HALF_Z + 2.4), {
        role: 'manager',
        seed: 809,
        shirtPrimary: awayCoachCol,
        shirtSecondary: awaySecondary,
        accentColor: awayAccent,
        pantsColor: '#0f172a',
        shoeColor: '#111827',
        clubCode: awayCode,
        ...getManagerLikeness(awayClub, 2),
      }),
      baseX: 15.5,
      baseZ: -(PITCH_HALF_Z + 2.4),
    },
  ];

  // Four Warm-up Substitutes in Official Club Training Kits + Stitched Bibs
  const warmSubs = [
    { x: -38.0, team: 'user' as const, phase: 0.4, seed: 2101 },
    { x: -34.2, team: 'user' as const, phase: 1.9, seed: 2102 },
    { x: 34.2, team: 'ai' as const, phase: 0.9, seed: 2201 },
    { x: 38.0, team: 'ai' as const, phase: 2.5, seed: 2202 },
  ].map((w) => {
    const isHome = w.team === 'user';
    return {
      ...spawnHuman(w.x, -(PITCH_HALF_Z + 2.7), {
        role: 'sub_warmup',
        seed: w.seed,
        shirtPrimary: isHome ? homePrimary : awayPrimary,
        shirtSecondary: isHome ? homeSecondary : awaySecondary,
        accentColor: isHome ? homeAccent : awayAccent,
        bibColor: isHome ? homeBib : awayBib,
        pantsColor: '#111827',
        shoeColor: isHome ? homeAccent : '#e2e8f0',
        clubCode: isHome ? homeCode : awayCode,
      }),
      baseX: w.x,
      baseZ: -(PITCH_HALF_Z + 2.7),
      team: w.team,
      phase: w.phase,
    };
  });

  // Goal celebration & narrow-miss emotional sideline state
  let celebTimer = 0;
  let celebScoringTeam: 'user' | 'ai' = 'user';
  let celebTargetX = 0;
  let celebTargetZ = -(PITCH_HALF_Z + 1.4);
  let celebImportant = false;
  let missTimer = 0;
  let missTeam: 'user' | 'ai' = 'user';

  // Four Ball Boys in athletic track tops holding spare match balls
  const ballBoys = [
    { x: -28, z: PITCH_HALF_Z + 3.0, rot: Math.PI, seed: 4101 },
    { x: 28, z: PITCH_HALF_Z + 3.0, rot: Math.PI, seed: 4102 },
    { x: -(PITCH_HALF_X + 4.1), z: 0, rot: Math.PI / 2, seed: 4103 },
    { x: PITCH_HALF_X + 4.1, z: 0, rot: -Math.PI / 2, seed: 4104 },
  ].map((b) => {
    const bb = spawnHuman(b.x, b.z, {
      role: 'ball_boy',
      seed: b.seed,
      shirtPrimary: '#059669',
      shirtSecondary: '#064e3b',
      accentColor: '#fde047',
      pantsColor: '#0f172a',
      shoeColor: '#e2e8f0',
      heightScale: 0.9,
      buildScale: 0.9,
      seated: true,
      seatHeight: 0.36,
    });
    bb.root.rotation.y = b.rot;
    const spareBall = new THREE.Mesh(spareBallGeo, spareBallMat);
    spareBall.position.set(0.24, 0.72, 0.24);
    bb.root.add(spareBall);
    return { ...bb, rot: b.rot };
  });

  // Two Medical Staff with Medical Kits near North tunnel touchline
  const medics = [
    { x: -4.8, seed: 5101, phase: 0 },
    { x: -3.5, seed: 5102, phase: 1.4 },
  ].map((m, idx) => {
    const mr = spawnHuman(m.x, -(PITCH_HALF_Z + 3.6), {
      role: 'medic',
      seed: m.seed,
      shirtPrimary: '#0284c7',
      shirtSecondary: '#f8fafc',
      accentColor: '#38bdf8',
      pantsColor: '#0f172a',
      shoeColor: '#1e293b',
    });
    if (idx === 0) {
      const kit = new THREE.Mesh(medKitGeo, medKitMat);
      kit.position.set(0.05, -0.26, 0.06);
      mr.rightForeArm.add(kit);
    }
    return { ...mr, homeX: m.x, homeZ: -(PITCH_HALF_Z + 3.6), phase: m.phase };
  });
  let medicalTimer = 0;
  let medicalTargetX = -4.0;
  let medicalTargetZ = -(PITCH_HALF_Z + 1.2);

  // Seated Dugout Assistant Coaches + Official-Kit Bench Substitutes (seated flush on bucket seats!)
  const benchSubs: Array<
    SidelineCharacterRig & {
      homeX: number;
      homeZ: number;
      team: 'user' | 'ai';
      slot: number;
      isAssistant: boolean;
    }
  > = [];
  const dugoutSeatOffsets = [-3.6, -1.56, -0.54, 0.48, 1.50, 2.52, 3.54];
  [-15.5, 15.5].forEach((dx, bIdx) => {
    const isHome = bIdx === 0;
    const team: 'user' | 'ai' = isHome ? 'user' : 'ai';
    dugoutSeatOffsets.forEach((offset, slot) => {
      const hx = dx + offset;
      const hz = northDugoutZ + 0.36;
      const isAssistant = slot === 0 || slot === 6;
      const rig = spawnHuman(hx, hz, {
        role: isAssistant ? 'assistant' : 'sub_bench',
        seed: (isHome ? 6100 : 6200) + slot * 53,
        shirtPrimary: isAssistant
          ? isHome ? homeCoachCol : awayCoachCol
          : isHome ? homePrimary : awayPrimary,
        shirtSecondary: isHome ? homeSecondary : awaySecondary,
        accentColor: isHome ? homeAccent : awayAccent,
        pantsColor: isAssistant ? '#0f172a' : isHome ? '#111827' : '#0f172a',
        shoeColor: isAssistant ? '#111827' : '#e2e8f0',
        clubCode: isHome ? homeCode : awayCode,
        seated: true,
        seatHeight: 0.50,
        hasClipboard: slot === 0,
      });
      benchSubs.push({ ...rig, homeX: hx, homeZ: hz, team, slot, isAssistant });
    });
  });

  // Pitchside Photographers with long telephoto lenses behind both goal lines
  const lensWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.45 });
  const linesmanFlagMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.2, side: THREE.DoubleSide });
  disposables.push(lensWhiteMat, linesmanFlagMat);

  const photoEndX = PITCH_HALF_X + 4.4;
  [
    [-photoEndX, -19],
    [-photoEndX, -14],
    [-photoEndX, 14],
    [-photoEndX, 19],
    [photoEndX, -19],
    [photoEndX, -14],
    [photoEndX, 14],
    [photoEndX, 19],
  ].forEach(([px, pz], idx) => {
    const photog = spawnHuman(px, pz, {
      role: 'photographer',
      seed: 7100 + idx * 41,
      shirtPrimary: '#111827',
      shirtSecondary: '#334155',
      accentColor: '#94a3b8',
      pantsColor: '#0f172a',
      shoeColor: '#1e293b',
      seated: true,
      seatHeight: 0.34,
    });
    photog.root.rotation.y = px < 0 ? Math.PI / 2 : -Math.PI / 2;
    const tele = new THREE.Mesh(camLensGeo, lensWhiteMat);
    tele.rotation.x = Math.PI / 2;
    tele.position.set(0, 1.12, 0.38);
    photog.root.add(tele);
  });

  // Security Personnel (Stewards) in hi-vis vests stationed around stands
  const stewardNorthZ = -(PITCH_HALF_Z + 8.5);
  const stewardSouthZ = PITCH_HALF_Z + 8.5;
  [
    [-46, stewardNorthZ, 0],
    [-23, stewardNorthZ, 0],
    [23, stewardNorthZ, 0],
    [46, stewardNorthZ, 0],
    [-46, stewardSouthZ, Math.PI],
    [0, stewardSouthZ, Math.PI],
    [46, stewardSouthZ, Math.PI],
  ].forEach(([sx, sz, rot], idx) => {
    const steward = spawnHuman(sx, sz, {
      role: 'steward',
      seed: 8100 + idx * 29,
      shirtPrimary: '#a3e635',
      shirtSecondary: '#1f2937',
      accentColor: '#facc15',
      pantsColor: '#111827',
      shoeColor: '#0f172a',
    });
    steward.root.rotation.y = rot;
  });

  // 2 Assistant Referees (Linesmen with official kits & signal flags) patrolling touchlines
  const buildLinesman = (startX: number, z: number, seed: number) => {
    const lm = spawnHuman(startX, z, {
      role: 'official',
      seed,
      shirtPrimary: '#1e293b',
      shirtSecondary: '#0f172a',
      accentColor: '#facc15',
      pantsColor: '#111827',
      shoeColor: '#0f172a',
    });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.68, 8), lensWhiteMat);
    pole.position.set(0, -0.32, 0.14);
    pole.rotation.x = Math.PI * 0.45;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.24), linesmanFlagMat);
    cloth.position.set(0, -0.22, 0.42);
    lm.rightForeArm.add(pole, cloth);
    disposables.push(pole.geometry, cloth.geometry);
    return { ...lm, flagTimer: 0 };
  };
  const linesmen = {
    north: buildLinesman(-26, -PITCH_HALF_Z - 1.45, 9101),
    south: buildLinesman(26, PITCH_HALF_Z + 1.45, 9102),
  };

  // 4th Official with LED Substitution Board at center North touchline
  const fourthOfficial = spawnHuman(0, -(PITCH_HALF_Z + 2.2), {
    role: 'official',
    seed: 9103,
    shirtPrimary: '#1e293b',
    shirtSecondary: '#0f172a',
    accentColor: '#facc15',
    pantsColor: '#111827',
    shoeColor: '#0f172a',
  });
  const subBoardCanvas = document.createElement('canvas');
  subBoardCanvas.width = 256;
  subBoardCanvas.height = 128;
  drawSubBoardCanvas(subBoardCanvas, 7, 20);
  const subBoardTex = new THREE.CanvasTexture(subBoardCanvas);
  subBoardTex.colorSpace = THREE.SRGBColorSpace;
  const subBoardMat = new THREE.MeshBasicMaterial({ map: subBoardTex });
  const subBoardGeo = new THREE.BoxGeometry(0.95, 0.48, 0.06);
  disposables.push(subBoardTex, subBoardMat, subBoardGeo);
  const subBoardMesh = new THREE.Mesh(subBoardGeo, subBoardMat);
  subBoardMesh.position.set(0, 1.35, 0.34);
  subBoardMesh.visible = false;
  fourthOfficial.root.add(subBoardMesh);
  let subBoardTimer = 0;

  // 2. Pro 3D Goals with Glossy Aluminum Frames, Guy Wires & Draped Hexagonal Nets
  const postMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.16,
    metalness: 0.48,
    clearcoat: 0.6,
    clearcoatRoughness: 0.15,
  });
  const netTex = createGoalNetTexture();
  netTex.anisotropy = maxAnisotropy;
  const netMat = new THREE.MeshStandardMaterial({
    map: netTex,
    color: 0xf4f9ff,
    transparent: true,
    opacity: 0.84,
    alphaTest: 0.08,
    side: THREE.DoubleSide,
    roughness: 0.6,
    depthWrite: false,
  });
  disposables.push(postMat, netTex, netMat);

  const netMeshes: { left: THREE.Group; right: THREE.Group } = {
    left: new THREE.Group(),
    right: new THREE.Group(),
  };

  const buildGoal = (side: 'left' | 'right') => {
    const dir = side === 'left' ? -1 : 1;
    const gx = dir * PITCH_HALF_X;
    const goalGroup = new THREE.Group();
    goalGroup.position.set(gx, 0, 0);

    const postGeo = new THREE.CylinderGeometry(0.088, 0.088, GOAL_HEIGHT, 16);
    const barGeo = new THREE.CylinderGeometry(0.088, 0.088, GOAL_HALF_W * 2 + 0.18, 16);
    const sideBaseGeo = new THREE.CylinderGeometry(0.055, 0.055, GOAL_DEPTH, 12);
    const backPostGeo = new THREE.CylinderGeometry(0.055, 0.055, GOAL_HEIGHT, 12);
    const stanchionGeo = new THREE.CylinderGeometry(0.042, 0.042, 3.15, 8);
    disposables.push(postGeo, barGeo, sideBaseGeo, backPostGeo, stanchionGeo);

    [-GOAL_HALF_W, GOAL_HALF_W].forEach((zPos) => {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(0, GOAL_HEIGHT / 2, zPos);
      post.castShadow = true;
      goalGroup.add(post);

      const baseBar = new THREE.Mesh(sideBaseGeo, postMat);
      baseBar.rotation.z = Math.PI / 2;
      baseBar.position.set(dir * (GOAL_DEPTH / 2), 0.055, zPos);
      goalGroup.add(baseBar);

      const topBar = new THREE.Mesh(sideBaseGeo, postMat);
      topBar.rotation.z = Math.PI / 2;
      topBar.position.set(dir * (GOAL_DEPTH / 2), GOAL_HEIGHT, zPos);
      goalGroup.add(topBar);

      const backUp = new THREE.Mesh(backPostGeo, postMat);
      backUp.position.set(dir * GOAL_DEPTH, GOAL_HEIGHT / 2, zPos);
      goalGroup.add(backUp);

      const stanchion = new THREE.Mesh(stanchionGeo, postMat);
      stanchion.position.set(dir * (GOAL_DEPTH + 0.58), GOAL_HEIGHT / 2, zPos);
      stanchion.rotation.z = dir * -0.28;
      goalGroup.add(stanchion);
    });

    const crossbar = new THREE.Mesh(barGeo, postMat);
    crossbar.rotation.x = Math.PI / 2;
    crossbar.position.set(0, GOAL_HEIGHT, 0);
    crossbar.castShadow = true;
    goalGroup.add(crossbar);

    const rearBar = new THREE.Mesh(barGeo, postMat);
    rearBar.rotation.x = Math.PI / 2;
    rearBar.position.set(dir * GOAL_DEPTH, GOAL_HEIGHT, 0);
    goalGroup.add(rearBar);

    const netContainer = new THREE.Group();
    const backNetGeo = createDrapedNetGeometry(GOAL_HALF_W * 2, GOAL_HEIGHT, 10, 6, -dir * 0.24);
    const sideNetGeo = createDrapedNetGeometry(GOAL_DEPTH, GOAL_HEIGHT, 6, 6, 0.08);
    const topNetGeo = createDrapedNetGeometry(GOAL_DEPTH, GOAL_HALF_W * 2, 6, 10, -0.14);
    disposables.push(backNetGeo, sideNetGeo, topNetGeo);

    const backNet = new THREE.Mesh(backNetGeo, netMat);
    backNet.rotation.y = Math.PI / 2;
    backNet.position.set(dir * GOAL_DEPTH, GOAL_HEIGHT / 2, 0);
    netContainer.add(backNet);

    [-GOAL_HALF_W, GOAL_HALF_W].forEach((zPos) => {
      const sNet = new THREE.Mesh(sideNetGeo, netMat);
      sNet.position.set(dir * (GOAL_DEPTH / 2), GOAL_HEIGHT / 2, zPos);
      netContainer.add(sNet);
    });

    const topNet = new THREE.Mesh(topNetGeo, netMat);
    topNet.rotation.x = Math.PI / 2;
    topNet.position.set(dir * (GOAL_DEPTH / 2), GOAL_HEIGHT, 0);
    netContainer.add(topNet);

    goalGroup.add(netContainer);
    netMeshes[side] = netContainer;
    group.add(goalGroup);
  };
  buildGoal('left');
  buildGoal('right');

  // 3. Fluttering Corner Flags
  const flagPoleGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.58, 8);
  const flagClothGeo = new THREE.PlaneGeometry(0.48, 0.32, 4, 2);
  const flagPoleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const flagClothMat = new THREE.MeshStandardMaterial({
    color: 0x00a3ff,
    side: THREE.DoubleSide,
    roughness: 0.55,
  });
  disposables.push(flagPoleGeo, flagClothGeo, flagPoleMat, flagClothMat);
  const flagCloths: THREE.Mesh[] = [];
  [
    [-PITCH_HALF_X, -PITCH_HALF_Z],
    [PITCH_HALF_X, -PITCH_HALF_Z],
    [-PITCH_HALF_X, PITCH_HALF_Z],
    [PITCH_HALF_X, PITCH_HALF_Z],
  ].forEach(([cx, cz]) => {
    const pole = new THREE.Mesh(flagPoleGeo, flagPoleMat);
    pole.position.set(cx, 0.79, cz);
    group.add(pole);
    const cloth = new THREE.Mesh(flagClothGeo, flagClothMat);
    cloth.position.set(cx + (cx < 0 ? 0.24 : -0.24), 1.4, cz);
    flagCloths.push(cloth);
    group.add(cloth);
  });

  // 4. Multi-Panel LED Perimeter Advertising Boards + Metallic Housing
  const ledTex = createLedBoardTexture(stadium, homeClub, awayClub);
  ledTex.anisotropy = maxAnisotropy;
  const ledMat = new THREE.MeshStandardMaterial({
    map: ledTex,
    emissiveMap: ledTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.92,
    roughness: 0.25,
  });
  const boardHousingMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.45,
    metalness: 0.65,
  });
  const sideBoardW = PITCH_HALF_X * 2 + 8;
  const endBoardD = PITCH_HALF_Z * 2 + 6;
  const sideBoardZ = PITCH_HALF_Z + 6.0;
  const endBoardX = PITCH_HALF_X + 6.0;

  const sideBoardGeo = new THREE.BoxGeometry(sideBoardW, 1.15, 0.24);
  const endBoardGeo = new THREE.BoxGeometry(0.24, 1.15, endBoardD);
  const sideHousingGeo = new THREE.BoxGeometry(sideBoardW + 1, 1.32, 0.42);
  const endHousingGeo = new THREE.BoxGeometry(0.42, 1.32, endBoardD + 1);
  disposables.push(ledTex, ledMat, boardHousingMat, sideBoardGeo, endBoardGeo, sideHousingGeo, endHousingGeo);

  const farBoard = new THREE.Mesh(sideBoardGeo, ledMat);
  farBoard.position.set(0, 0.62, -sideBoardZ);
  const farHouse = new THREE.Mesh(sideHousingGeo, boardHousingMat);
  farHouse.position.set(0, 0.58, -(sideBoardZ + 0.17));

  const nearBoard = new THREE.Mesh(sideBoardGeo, ledMat);
  nearBoard.position.set(0, 0.62, sideBoardZ);
  const nearHouse = new THREE.Mesh(sideHousingGeo, boardHousingMat);
  nearHouse.position.set(0, 0.58, sideBoardZ + 0.17);

  const leftBoard = new THREE.Mesh(endBoardGeo, ledMat);
  leftBoard.position.set(-endBoardX, 0.62, 0);
  const leftHouse = new THREE.Mesh(endHousingGeo, boardHousingMat);
  leftHouse.position.set(-(endBoardX + 0.17), 0.58, 0);

  const rightBoard = new THREE.Mesh(endBoardGeo, ledMat);
  rightBoard.position.set(endBoardX, 0.62, 0);
  const rightHouse = new THREE.Mesh(endHousingGeo, boardHousingMat);
  rightHouse.position.set(endBoardX + 0.17, 0.58, 0);
  group.add(farBoard, farHouse, nearBoard, nearHouse, leftBoard, leftHouse, rightBoard, rightHouse);

  // 5. Multi-Tiered Stadium Bowl, Curved Corner Terraces, VIP Boxes, Roof Trusses & Translucent Canopy
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x182235, roughness: 0.88, metalness: 0.12 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x0c1424, roughness: 0.42, metalness: 0.68 });
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x94bfff,
    transparent: true,
    opacity: 0.25,
    roughness: 0.18,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const glassRailMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.34,
    roughness: 0.12,
    clearcoat: 0.7,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x56647a, roughness: 0.35, metalness: 0.84 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x00a3ff,
    emissive: 0x00a3ff,
    emissiveIntensity: 1.35,
    roughness: 0.25,
  });
  const vipGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b5,
    emissive: 0xffb347,
    emissiveIntensity: 0.62,
    roughness: 0.2,
  });
  disposables.push(concreteMat, roofMat, canopyMat, glassRailMat, steelMat, trimMat, vipGlowMat);

  // Illuminated Players Tunnel + IBRAHIM KLASRA FOOTBALL CLUB Arch Fascia on North Stand
  const tunnelGeo = new THREE.BoxGeometry(5.8, 3.4, 3.8);
  const tunnelMat = new THREE.MeshStandardMaterial({
    color: 0x070d1b,
    emissive: 0x00a3ff,
    emissiveIntensity: 0.34,
  });
  const tunnelBannerTex = createTunnelBannerTexture();
  tunnelBannerTex.anisotropy = maxAnisotropy;
  const tunnelSignGeo = new THREE.PlaneGeometry(7.2, 1.35);
  const tunnelSignMat = new THREE.MeshBasicMaterial({ map: tunnelBannerTex });
  disposables.push(tunnelGeo, tunnelMat, tunnelBannerTex, tunnelSignGeo, tunnelSignMat);
  const tunnel = new THREE.Mesh(tunnelGeo, tunnelMat);
  tunnel.position.set(0, 1.7, -(PITCH_HALF_Z + 9.2));
  const tunnelSign = new THREE.Mesh(tunnelSignGeo, tunnelSignMat);
  tunnelSign.position.set(0, 4.1, -(PITCH_HALF_Z + 7.3));
  group.add(tunnel, tunnelSign);

  const seatPositions: { x: number; y: number; z: number; rotY: number; cheering: boolean }[] = [];

  const buildStandSide = (
    length: number,
    tiers: number,
    startDist: number,
    axis: 'north' | 'south' | 'west' | 'east',
    withRoof: boolean
  ) => {
    const stepDepth = 1.66;
    const stepHeight = 0.88;

    for (let t = 0; t < tiers; t++) {
      const vipLift = t >= 8 && axis !== 'south' ? 1.85 : 0;
      const dist = startDist + t * stepDepth + (t >= 8 && axis !== 'south' ? 1.2 : 0);
      const y = 0.8 + t * stepHeight + vipLift;
      const isNS = axis === 'north' || axis === 'south';
      const w = isNS ? length : stepDepth;
      const d = isNS ? stepDepth : length;
      const geo = new THREE.BoxGeometry(w, stepHeight * 1.45, d);
      disposables.push(geo);
      const stepMesh = new THREE.Mesh(geo, concreteMat);
      stepMesh.receiveShadow = true;

      if (axis === 'north') stepMesh.position.set(0, y, -dist);
      else if (axis === 'south') stepMesh.position.set(0, y, dist);
      else if (axis === 'west') stepMesh.position.set(-dist, y, 0);
      else stepMesh.position.set(dist, y, 0);
      group.add(stepMesh);

      if (t === 7 && axis !== 'south') {
        const ribGeo = new THREE.BoxGeometry(isNS ? length : 0.36, 0.72, isNS ? 0.36 : length);
        const vipGeo = new THREE.BoxGeometry(isNS ? length - 4 : 1.6, 1.55, isNS ? 1.6 : length - 4);
        const railGeo = new THREE.BoxGeometry(isNS ? length : 0.08, 0.65, isNS ? 0.08 : length);
        disposables.push(ribGeo, vipGeo, railGeo);

        const rib = new THREE.Mesh(ribGeo, ledMat);
        const vip = new THREE.Mesh(vipGeo, vipGlowMat);
        const rail = new THREE.Mesh(railGeo, glassRailMat);
        if (axis === 'north') {
          rib.position.set(0, y + 0.75, -dist + 0.82);
          vip.position.set(0, y + 1.85, -(dist + 1.0));
          rail.position.set(0, y + 1.45, -dist + 0.75);
        } else if (axis === 'west') {
          rib.position.set(-dist + 0.82, y + 0.75, 0);
          vip.position.set(-(dist + 1.0), y + 1.85, 0);
          rail.position.set(-dist + 0.75, y + 1.45, 0);
        } else {
          rib.position.set(dist - 0.82, y + 0.75, 0);
          vip.position.set(dist + 1.0, y + 1.85, 0);
          rail.position.set(dist - 0.75, y + 1.45, 0);
        }
        group.add(rib, vip, rail);
      }

      const seatSpacing = 1.28;
      const count = Math.floor((length - 4) / seatSpacing);
      for (let i = 0; i < count; i++) {
        const offset = -length / 2 + 2 + i * seatSpacing + (Math.random() - 0.5) * 0.16;
        if (i % 18 === 0) continue; // Staircase aisles
        if (axis === 'north' && t < 3 && Math.abs(offset) < 3.6) continue;

        const cheering = Math.random() < 0.34;
        if (axis === 'north') {
          seatPositions.push({ x: offset, y: y + 0.82, z: -dist, rotY: 0, cheering });
        } else if (axis === 'south') {
          seatPositions.push({ x: offset, y: y + 0.82, z: dist, rotY: Math.PI, cheering });
        } else if (axis === 'west') {
          seatPositions.push({ x: -dist, y: y + 0.82, z: offset, rotY: Math.PI / 2, cheering });
        } else {
          seatPositions.push({ x: dist, y: y + 0.82, z: offset, rotY: -Math.PI / 2, cheering });
        }
      }
    }

    if (withRoof) {
      const topY = 0.8 + tiers * stepHeight + 7.2;
      const topDist = startDist + (tiers * stepDepth) / 2 + 1.0;
      const isNS = axis === 'north' || axis === 'south';
      const roofW = isNS ? length + 18 : tiers * stepDepth + 9;
      const roofD = isNS ? tiers * stepDepth + 9 : length + 18;
      const roofGeo = new THREE.BoxGeometry(roofW, 0.95, roofD);
      const canopyGeo = new THREE.BoxGeometry(isNS ? length + 14 : 6.2, 0.16, isNS ? 6.2 : length + 14);
      const fascGeo = new THREE.BoxGeometry(isNS ? length + 16 : 0.45, 0.45, isNS ? 0.45 : length + 16);
      const colGeo = new THREE.CylinderGeometry(0.45, 0.58, topY, 8);
      const trussGeo = new THREE.BoxGeometry(
        isNS ? 0.7 : tiers * stepDepth + 14,
        1.35,
        isNS ? tiers * stepDepth + 14 : 0.7
      );
      disposables.push(roofGeo, canopyGeo, fascGeo, colGeo, trussGeo);

      const roofMesh = new THREE.Mesh(roofGeo, roofMat);
      const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
      const fascMesh = new THREE.Mesh(fascGeo, trimMat);

      if (axis === 'north') {
        roofMesh.position.set(0, topY, -topDist);
        roofMesh.rotation.x = 0.14;
        canopyMesh.position.set(0, topY - 1.05, -(startDist + 1.5));
        canopyMesh.rotation.x = 0.14;
        fascMesh.position.set(0, topY - 1.35, -(startDist - 1.6));
      } else if (axis === 'west') {
        roofMesh.position.set(-topDist, topY, 0);
        roofMesh.rotation.z = -0.14;
        canopyMesh.position.set(-(startDist + 1.5), topY - 1.05, 0);
        canopyMesh.rotation.z = -0.14;
        fascMesh.position.set(-(startDist - 1.6), topY - 1.35, 0);
      } else if (axis === 'east') {
        roofMesh.position.set(topDist, topY, 0);
        roofMesh.rotation.z = 0.14;
        canopyMesh.position.set(startDist + 1.5, topY - 1.05, 0);
        canopyMesh.rotation.z = 0.14;
        fascMesh.position.set(startDist - 1.6, topY - 1.35, 0);
      }
      group.add(roofMesh, canopyMesh, fascMesh);

      for (let c = -length / 2 + 6; c <= length / 2 - 6; c += 20) {
        const col = new THREE.Mesh(colGeo, steelMat);
        const truss = new THREE.Mesh(trussGeo, steelMat);
        if (axis === 'north') {
          col.position.set(c, topY / 2, -(startDist + tiers * stepDepth + 2));
          truss.position.set(c, topY - 0.75, -topDist + 1.6);
          truss.rotation.x = 0.14;
        } else if (axis === 'west') {
          col.position.set(-(startDist + tiers * stepDepth + 2), topY / 2, c);
          truss.position.set(-topDist + 1.6, topY - 0.75, c);
          truss.rotation.z = -0.14;
        } else if (axis === 'east') {
          col.position.set(startDist + tiers * stepDepth + 2, topY / 2, c);
          truss.position.set(topDist - 1.6, topY - 0.75, c);
          truss.rotation.z = 0.14;
        }
        group.add(col, truss);
      }
    }
  };

  buildStandSide(140, 16, PITCH_HALF_Z + 9.5, 'north', true);
  buildStandSide(94, 15, PITCH_HALF_X + 9.5, 'west', true);
  buildStandSide(94, 15, PITCH_HALF_X + 9.5, 'east', true);
  buildStandSide(140, 6, PITCH_HALF_Z + 24, 'south', false);

  // Curved Stepped Corner Bowl Quadrants (NO giant corner cubes!)
  const buildCurvedCorner = (cx: number, cz: number, startAngle: number, tiers: number, withRoof: boolean) => {
    const segs = 6;
    const stepDepth = 1.65;
    const stepHeight = 0.88;
    const baseR = 9.0;

    for (let t = 0; t < tiers; t++) {
      const vipLift = t >= 8 ? 1.85 : 0;
      const r = baseR + t * stepDepth + (t >= 8 ? 1.2 : 0);
      const y = 0.8 + t * stepHeight + vipLift;

      for (let s = 0; s < segs; s++) {
        const a0 = startAngle + ((s + 0.5) / segs) * (Math.PI / 2);
        const segLen = (r * Math.PI) / (2 * segs) + 0.45;
        const px = cx + Math.cos(a0) * r;
        const pz = cz + Math.sin(a0) * r;

        const segGeo = new THREE.BoxGeometry(stepDepth, stepHeight * 1.45, segLen);
        disposables.push(segGeo);
        const segMesh = new THREE.Mesh(segGeo, concreteMat);
        segMesh.position.set(px, y, pz);
        segMesh.rotation.y = -a0;
        group.add(segMesh);

        const fansInSeg = Math.max(2, Math.floor(segLen / 1.35));
        for (let f = 0; f < fansInSeg; f++) {
          const frac = (f + 0.5) / fansInSeg - 0.5;
          const fa = a0 + frac * (Math.PI / (2 * segs));
          seatPositions.push({
            x: cx + Math.cos(fa) * r,
            y: y + 0.82,
            z: cz + Math.sin(fa) * r,
            rotY: Math.atan2(-Math.cos(fa), -Math.sin(fa)),
            cheering: Math.random() < 0.34,
          });
        }
      }
    }

    if (withRoof) {
      const roofY = 0.8 + tiers * stepHeight + 7.2;
      const roofGeo = new THREE.CylinderGeometry(
        baseR + tiers * stepDepth + 4,
        baseR - 2,
        0.9,
        10,
        1,
        false,
        startAngle,
        Math.PI / 2
      );
      disposables.push(roofGeo);
      const cRoof = new THREE.Mesh(roofGeo, roofMat);
      cRoof.position.set(cx, roofY, cz);
      cRoof.rotation.y = Math.PI / 2 - startAngle * 2;
      cRoof.visible = false;
      for (let s = 0; s < 5; s++) {
        const a0 = startAngle + ((s + 0.5) / 5) * (Math.PI / 2);
        const rMid = baseR + (tiers * stepDepth) * 0.5 + 1.0;
        const pGeo = new THREE.BoxGeometry(tiers * stepDepth + 9, 0.9, 9.2);
        disposables.push(pGeo);
        const plate = new THREE.Mesh(pGeo, roofMat);
        plate.position.set(cx + Math.cos(a0) * rMid, roofY, cz + Math.sin(a0) * rMid);
        plate.rotation.y = -a0;
        plate.rotation.z = 0.14;
        group.add(plate);
      }
    }
  };

  buildCurvedCorner(-(PITCH_HALF_X + 2.5), -(PITCH_HALF_Z + 2.5), Math.PI, 15, true);
  buildCurvedCorner(PITCH_HALF_X + 2.5, -(PITCH_HALF_Z + 2.5), Math.PI * 1.5, 15, true);
  buildCurvedCorner(-(PITCH_HALF_X + 2.5), PITCH_HALF_Z + 18, Math.PI * 0.5, 6, false);
  buildCurvedCorner(PITCH_HALF_X + 2.5, PITCH_HALF_Z + 18, 0, 6, false);

  // Two Giant HD Stadium Jumbotrons suspended on West & East roof faces
  const jumboTex = createJumbotronTexture(stadium, homeClub, awayClub);
  jumboTex.anisotropy = maxAnisotropy;
  const jumboScreenMat = new THREE.MeshBasicMaterial({ map: jumboTex });
  const jumboFrameGeo = new THREE.BoxGeometry(0.8, 7.6, 15.2);
  const jumboScreenGeo = new THREE.PlaneGeometry(14.2, 6.8);
  disposables.push(jumboTex, jumboScreenMat, jumboFrameGeo, jumboScreenGeo);
  [-(PITCH_HALF_X + 8.0), PITCH_HALF_X + 8.0].forEach((jx) => {
    const frame = new THREE.Mesh(jumboFrameGeo, steelMat);
    frame.position.set(jx, 21.8, 0);
    group.add(frame);

    const screen = new THREE.Mesh(jumboScreenGeo, jumboScreenMat);
    screen.position.set(jx < 0 ? jx + 0.45 : jx - 0.45, 21.8, 0);
    screen.rotation.y = jx < 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(screen);
  });

  // 6. Molded Stadium Bucket Seats + Articulated Individual Spectators with GPU Cheering Wave!
  const crowdCount = seatPositions.length;
  const crowdUniforms = {
    uCrowdTime: { value: 0 },
    uCrowdExcite: { value: 0 },
  };

  const injectCrowdShader = (mat: THREE.MeshStandardMaterial, armAmp = 1.0) => {
    mat.customProgramCacheKey = () => `crowd-wave-${armAmp}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uCrowdTime = crowdUniforms.uCrowdTime;
      shader.uniforms.uCrowdExcite = crowdUniforms.uCrowdExcite;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\nuniform float uCrowdTime;\nuniform float uCrowdExcite;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            float fanPhase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.53;
            float wave = sin(uCrowdTime * (2.6 + uCrowdExcite * 6.8) + fanPhase);
            float lift = max(0.0, wave) * (0.035 + uCrowdExcite * 0.36) * ${armAmp.toFixed(2)};
            transformed.y += lift;
            transformed.x += sin(uCrowdTime * 1.8 + fanPhase * 1.3) * 0.022 * (0.35 + uCrowdExcite);
          #endif`
        );
    };
  };

  const seatShellGeo = new THREE.BoxGeometry(0.56, 0.52, 0.42);
  const seatShellMat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.1 });
  const torsoGeo = createSpectatorTorsoGeometry();
  const headGeo = new THREE.SphereGeometry(0.148, 10, 8);
  headGeo.scale(0.88, 1.14, 0.96);
  const hairCapGeo = new THREE.SphereGeometry(0.156, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56);
  hairCapGeo.scale(0.89, 1.14, 0.98);
  const armsGeo = createCheeringArmsGeometry();
  const scarfGeo = new THREE.BoxGeometry(0.86, 0.14, 0.08);

  const torsoMat = new THREE.MeshStandardMaterial({ roughness: 0.74, metalness: 0.04 });
  const headMat = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.02 });
  const hairCapMat = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.04 });
  const armsMat = new THREE.MeshStandardMaterial({ roughness: 0.74, metalness: 0.04 });
  const scarfMat = new THREE.MeshStandardMaterial({ roughness: 0.58 });

  injectCrowdShader(torsoMat, 1.0);
  injectCrowdShader(headMat, 1.0);
  injectCrowdShader(hairCapMat, 1.0);
  injectCrowdShader(armsMat, 1.28);
  injectCrowdShader(scarfMat, 1.45);

  disposables.push(
    seatShellGeo,
    seatShellMat,
    torsoGeo,
    headGeo,
    hairCapGeo,
    armsGeo,
    scarfGeo,
    torsoMat,
    headMat,
    hairCapMat,
    armsMat,
    scarfMat
  );

  const seatShells = new THREE.InstancedMesh(seatShellGeo, seatShellMat, crowdCount);
  const crowdTorsos = new THREE.InstancedMesh(torsoGeo, torsoMat, crowdCount);
  const crowdHeads = new THREE.InstancedMesh(headGeo, headMat, crowdCount);
  const crowdHair = new THREE.InstancedMesh(hairCapGeo, hairCapMat, crowdCount);
  const cheeringFans = seatPositions.filter((s) => s.cheering);
  const crowdArms = new THREE.InstancedMesh(armsGeo, armsMat, cheeringFans.length);
  const crowdScarves = new THREE.InstancedMesh(scarfGeo, scarfMat, cheeringFans.length);

  [seatShells, crowdTorsos, crowdHeads, crowdHair, crowdArms, crowdScarves].forEach((m) => {
    m.frustumCulled = false;
  });

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const hP = new THREE.Color(homeClub?.colors.homePrimary ?? '#f8fafc').getHex();
  const hS = new THREE.Color(homeClub?.colors.homeSecondary ?? '#cfa63a').getHex();
  const aP = new THREE.Color(awayClub?.colors.homePrimary ?? '#a50044').getHex();
  const aS = new THREE.Color(awayClub?.colors.homeSecondary ?? '#004d98').getHex();
  const palette = [hP, hP, hP, hS, aP, aP, aS, 0x1e293b, 0x334155, 0xf8fafc];
  const skinTones = [0xf2c29b, 0xe0ac82, 0xc68b59, 0x8d5524];
  const hairTones = [0x140e0b, 0x2a1d15, 0x453020, 0x6b4b32, 0x8c735b];
  const seatColorHex =
    stadium.id === 'camp_nou_evening' ? 0x003f7d : stadium.id === 'bernabeu_night' ? 0x0f274c : 0x1e293b;

  let cheerIdx = 0;
  for (let i = 0; i < crowdCount; i++) {
    const s = seatPositions[i];
    const scaleVar = 0.9 + Math.random() * 0.22;

    // Stadium seat shell
    dummy.position.set(s.x, s.y - 0.14, s.z);
    dummy.rotation.set(0, s.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    seatShells.setMatrixAt(i, dummy.matrix);
    color.setHex(seatColorHex);
    seatShells.setColorAt(i, color);

    // Sculpted human fan torso
    dummy.position.set(s.x, s.y - 0.08, s.z);
    dummy.rotation.set(0, s.rotY + (Math.random() - 0.5) * 0.22, 0);
    dummy.scale.set(scaleVar, scaleVar, scaleVar);
    dummy.updateMatrix();
    crowdTorsos.setMatrixAt(i, dummy.matrix);

    // Fan head
    dummy.position.set(s.x, s.y + 0.69 * scaleVar, s.z);
    dummy.updateMatrix();
    crowdHeads.setMatrixAt(i, dummy.matrix);

    // Fan hair cap
    dummy.position.set(s.x, s.y + 0.72 * scaleVar, s.z);
    dummy.updateMatrix();
    crowdHair.setMatrixAt(i, dummy.matrix);

    const shirtHex = palette[Math.floor(Math.random() * palette.length)];
    color.setHex(shirtHex);
    crowdTorsos.setColorAt(i, color);
    color.setHex(skinTones[Math.floor(Math.random() * skinTones.length)]);
    crowdHeads.setColorAt(i, color);
    color.setHex(hairTones[Math.floor(Math.random() * hairTones.length)]);
    crowdHair.setColorAt(i, color);

    if (s.cheering && cheerIdx < cheeringFans.length) {
      dummy.position.set(s.x, s.y - 0.08, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.scale.set(scaleVar, scaleVar, scaleVar);
      dummy.updateMatrix();
      crowdArms.setMatrixAt(cheerIdx, dummy.matrix);
      color.setHex(shirtHex);
      crowdArms.setColorAt(cheerIdx, color);

      dummy.position.set(s.x, s.y + 0.96 * scaleVar, s.z);
      dummy.rotation.set(0, s.rotY, (Math.random() - 0.5) * 0.24);
      dummy.updateMatrix();
      crowdScarves.setMatrixAt(cheerIdx, dummy.matrix);
      color.setHex(Math.random() > 0.45 ? 0x00a3ff : 0xfacc15);
      crowdScarves.setColorAt(cheerIdx, color);
      cheerIdx++;
    }
  }
  [seatShells, crowdTorsos, crowdHeads, crowdHair, crowdArms, crowdScarves].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  });
  group.add(seatShells, crowdTorsos, crowdHeads, crowdHair, crowdArms, crowdScarves);

  // Waving Supporter Flags in Stands (GPU wind-wave instanced cloth flags!)
  const supporterFlags = seatPositions.filter((_, idx) => idx % 38 === 0);
  const supPoleGeo = new THREE.CylinderGeometry(0.03, 0.035, 2.15, 6);
  const supClothGeo = new THREE.PlaneGeometry(1.15, 0.72, 4, 2);
  supClothGeo.translate(0.58, 0.9, 0);
  const supPoleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 });
  const supClothMat = new THREE.MeshStandardMaterial({
    roughness: 0.55,
    side: THREE.DoubleSide,
  });
  supClothMat.customProgramCacheKey = () => 'supporter-flag-wave-v1';
  supClothMat.onBeforeCompile = (shader) => {
    shader.uniforms.uCrowdTime = crowdUniforms.uCrowdTime;
    shader.uniforms.uCrowdExcite = crowdUniforms.uCrowdExcite;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uCrowdTime;\nuniform float uCrowdExcite;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float fPhase = instanceMatrix[3].x * 0.45 + instanceMatrix[3].z * 0.45;
          float ripple = sin(uCrowdTime * (4.2 + uCrowdExcite * 7.5) + position.x * 4.5 + fPhase);
          transformed.z += ripple * 0.16 * clamp(position.x, 0.0, 1.2);
          transformed.y += cos(uCrowdTime * (3.0 + uCrowdExcite * 5.0) + fPhase) * (0.06 + uCrowdExcite * 0.25);
        #endif`
      );
  };
  disposables.push(supPoleGeo, supClothGeo, supPoleMat, supClothMat);

  const supPoles = new THREE.InstancedMesh(supPoleGeo, supPoleMat, supporterFlags.length);
  const supCloths = new THREE.InstancedMesh(supClothGeo, supClothMat, supporterFlags.length);
  supPoles.frustumCulled = false;
  supCloths.frustumCulled = false;
  const flagColors = [hP, hS, aP, aS, 0xfacc15];
  supporterFlags.forEach((s, i) => {
    dummy.position.set(s.x, s.y + 0.85, s.z);
    dummy.rotation.set(0.14, s.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    supPoles.setMatrixAt(i, dummy.matrix);
    supCloths.setMatrixAt(i, dummy.matrix);
    color.setHex(flagColors[i % flagColors.length]);
    supCloths.setColorAt(i, color);
  });
  supPoles.instanceMatrix.needsUpdate = true;
  supCloths.instanceMatrix.needsUpdate = true;
  if (supCloths.instanceColor) supCloths.instanceColor.needsUpdate = true;
  group.add(supPoles, supCloths);

  // 7. Four Corner Stadium Floodlight Masts + 12-Pod LED Projector Arrays + Volumetric Light Cones
  const towerGeo = new THREE.CylinderGeometry(0.68, 1.24, 38, 12);
  const headBankGeo = new THREE.BoxGeometry(10.6, 5.2, 1.2);
  const podBezelGeo = new THREE.CylinderGeometry(0.68, 0.78, 0.45, 12);
  const podLensGeo = new THREE.CircleGeometry(0.62, 12);
  const coneGeo = new THREE.ConeGeometry(19, 52, 18, 1, true);
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.78 });
  const lampMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(isDay ? 0xdbeafe : 0xeef6ff).multiplyScalar(isDay ? 1.15 : 2.1),
  });
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xcce4ff,
    transparent: true,
    opacity: isDay ? 0.0 : activeWeather === 'rain_night' ? 0.048 : 0.032,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(towerGeo, headBankGeo, podBezelGeo, podLensGeo, coneGeo, towerMat, lampMat, coneMat);

  const floodX = PITCH_HALF_X + 18;
  const floodNorthZ = -(PITCH_HALF_Z + 14);
  const floodSouthZ = PITCH_HALF_Z + 24;
  [
    [-floodX, floodNorthZ],
    [floodX, floodNorthZ],
    [-floodX, floodSouthZ],
    [floodX, floodSouthZ],
  ].forEach(([tx, tz]) => {
    const tower = new THREE.Mesh(towerGeo, towerMat);
    tower.position.set(tx, 19, tz);
    group.add(tower);

    const bank = new THREE.Mesh(headBankGeo, towerMat);
    bank.position.set(tx, 38, tz);
    bank.lookAt(0, 0, 0);
    group.add(bank);

    // 4x3 = 12 individual stadium projector lamp pods per tower
    for (let r = -1; r <= 1; r++) {
      for (let c = -1.5; c <= 1.5; c += 1) {
        const bezel = new THREE.Mesh(podBezelGeo, steelMat);
        bezel.rotation.x = Math.PI / 2;
        bezel.position.set(c * 2.25, r * 1.45, 0.72);
        bank.add(bezel);

        const lens = new THREE.Mesh(podLensGeo, lampMat);
        lens.position.set(c * 2.25, r * 1.45, 0.96);
        bank.add(lens);
      }
    }

    if (!isDay && graphicsQuality !== 'low') {
      const beam = new THREE.Mesh(coneGeo, coneMat);
      beam.position.set(0, 0, 26);
      beam.rotation.x = -Math.PI / 2;
      bank.add(beam);
    }
  });

  // 7B. Team Banners & Scarves Hung Along Stadium Stand Walls
  const wallBannerNorthZ = -(PITCH_HALF_Z + 8.6);
  const wallBannerSideX = PITCH_HALF_X + 8.3;
  const bannerSpecs = [
    {
      title: `${homeClub?.name.toUpperCase() ?? 'REAL MADRID'} • ${homeClub?.shortCode ?? 'RMA'}`,
      bg: '#0A1935',
      fg: '#F8FAFC',
      accent: homeClub?.colors.homeAccent ?? '#D4AF37',
      x: -38,
      y: 8.6,
      z: wallBannerNorthZ,
      rotY: 0,
    },
    { title: 'IKFC 2027 • IBRAHIM KLASRA', bg: '#081226', fg: '#38BDF8', accent: '#00A3FF', x: 0, y: 9.2, z: wallBannerNorthZ, rotY: 0 },
    {
      title: `${awayClub?.name.toUpperCase() ?? 'FC BARCELONA'} • ${awayClub?.shortCode ?? 'FCB'}`,
      bg: '#1A1128',
      fg: '#FACC15',
      accent: awayClub?.colors.homeAccent ?? '#004D98',
      x: 38,
      y: 8.6,
      z: wallBannerNorthZ,
      rotY: 0,
    },
    { title: 'IKFC 2027 STADIUM', bg: '#0B162C', fg: '#FFFFFF', accent: '#00A3FF', x: -wallBannerSideX, y: 8.5, z: 0, rotY: Math.PI / 2 },
    { title: 'MADE BY IBRAHIM KLASRA', bg: '#0B162C', fg: '#D4AF37', accent: '#38BDF8', x: wallBannerSideX, y: 8.5, z: 0, rotY: -Math.PI / 2 },
  ];
  const wallBannerGeo = new THREE.PlaneGeometry(14.5, 2.2);
  disposables.push(wallBannerGeo);
  bannerSpecs.forEach((b) => {
    const tex = createTeamBannerTexture(b.title, b.bg, b.fg, b.accent);
    tex.anisotropy = maxAnisotropy;
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const mesh = new THREE.Mesh(wallBannerGeo, mat);
    mesh.position.set(b.x, b.y, b.z);
    mesh.rotation.y = b.rotY;
    disposables.push(tex, mat);
    group.add(mesh);
  });

  // 7C. Stadium Exterior Facade, Illuminated Entrance Arches & Spectators Entering Plaza
  const extPillarGeo = new THREE.BoxGeometry(2.6, 22.5, 3.2);
  const extFinsMat = new THREE.MeshStandardMaterial({ color: 0x162238, roughness: 0.45, metalness: 0.65 });
  const extGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.55,
    roughness: 0.2,
  });
  const extGateSignTex = createTeamBannerTexture('IKFC 2027 ARENA • WELCOME', '#071022', '#FFFFFF', '#00A3FF');
  const extGateSignMat = new THREE.MeshBasicMaterial({ map: extGateSignTex });
  const extGateSignGeo = new THREE.PlaneGeometry(24, 3.6);
  const extTurnstileGeo = new THREE.BoxGeometry(3.2, 4.6, 2.4);
  disposables.push(extPillarGeo, extFinsMat, extGlassMat, extGateSignTex, extGateSignMat, extGateSignGeo, extTurnstileGeo);

  const extNorthZ = -(PITCH_HALF_Z + 43);
  const extSouthZ = PITCH_HALF_Z + 40;
  const extSideX = PITCH_HALF_X + 41;
  // Exterior ribs around North, West, East, and South approaches
  for (let x = -78; x <= 78; x += 13) {
    [extNorthZ, extSouthZ].forEach((ez) => {
      const col = new THREE.Mesh(extPillarGeo, extFinsMat);
      col.position.set(x, 11.2, ez);
      group.add(col);
    });
  }
  for (let z = -74; z <= 70; z += 12) {
    [-extSideX, extSideX].forEach((ex) => {
      const col = new THREE.Mesh(extPillarGeo, extFinsMat);
      col.position.set(ex, 11.2, z);
      col.rotation.y = Math.PI / 2;
      group.add(col);
    });
  }

  // Main South & North Illuminated Entrance Portals
  [extNorthZ - 0.5, extSouthZ + 0.5].forEach((ez) => {
    const portalFacade = new THREE.Mesh(new THREE.BoxGeometry(36, 10, 2.4), extGlassMat);
    portalFacade.position.set(0, 5, ez);
    disposables.push(portalFacade.geometry);
    const sign = new THREE.Mesh(extGateSignGeo, extGateSignMat);
    sign.position.set(0, 8.6, ez < 0 ? ez - 1.3 : ez + 1.3);
    if (ez < 0) sign.rotation.y = Math.PI;
    group.add(portalFacade, sign);

    [-10, -3.5, 3.5, 10].forEach((gx) => {
      const gate = new THREE.Mesh(extTurnstileGeo, trimMat);
      gate.position.set(gx, 2.3, ez < 0 ? ez - 1.8 : ez + 1.8);
      group.add(gate);
    });
  });

  // Spectators Walking into Exterior Entrance Plaza (realistic sculpted humans during aerial intro)
  const plazaWalkers = Array.from({ length: 24 }, (_, idx) => {
    const isNorth = idx % 2 === 0;
    const laneX = ((idx % 12) - 5.5) * 3.8;
    const baseZ = isNorth ? extNorthZ - 20 - (idx % 3) * 5 : extSouthZ + 20 + (idx % 3) * 5;
    const isHome = idx % 3 === 0;
    const isAway = idx % 3 === 1;
    const walker = spawnHuman(laneX, baseZ, {
      role: 'spectator',
      seed: 12000 + idx * 71,
      shirtPrimary: isHome ? homePrimary : isAway ? awayPrimary : '#334155',
      shirtSecondary: isHome ? homeSecondary : isAway ? awaySecondary : '#1e293b',
      accentColor: isHome ? homeAccent : awayAccent,
      pantsColor: '#1e293b',
      shoeColor: '#0f172a',
    });
    walker.root.rotation.y = isNorth ? 0 : Math.PI;
    return { ...walker, laneX, baseZ, dirZ: isNorth ? 1 : -1, phase: idx * 0.7 };
  });

  // 8. 3D VAR Offside Laser Lines
  const varLineGeo = new THREE.PlaneGeometry(0.32, PITCH_HALF_Z * 2);
  const varDefMat = new THREE.MeshBasicMaterial({
    color: 0x00a3ff,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });
  const varAttMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });
  disposables.push(varLineGeo, varDefMat, varAttMat);

  const varDefenderLine = new THREE.Mesh(varLineGeo, varDefMat);
  varDefenderLine.rotation.x = -Math.PI / 2;
  varDefenderLine.position.y = 0.06;
  varDefenderLine.visible = false;

  const varAttackerLine = new THREE.Mesh(varLineGeo, varAttMat);
  varAttackerLine.rotation.x = -Math.PI / 2;
  varAttackerLine.position.y = 0.06;
  varAttackerLine.visible = false;

  group.add(varDefenderLine, varAttackerLine);

  // 9. 3D Rain Particles if Rain Weather Active
  let rainLines: THREE.LineSegments | null = null;
  let rainPositions: Float32Array | null = null;
  const rainCount = graphicsQuality === 'low' ? 480 : 1100;
  if (activeWeather === 'rain_night') {
    const rainGeo = new THREE.BufferGeometry();
    rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 156;
      const ry = Math.random() * 28;
      const rz = (Math.random() - 0.5) * 110;
      rainPositions[i * 6] = rx;
      rainPositions[i * 6 + 1] = ry;
      rainPositions[i * 6 + 2] = rz;
      rainPositions[i * 6 + 3] = rx - 0.14;
      rainPositions[i * 6 + 4] = ry - 0.95;
      rainPositions[i * 6 + 5] = rz + 0.08;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xc2d4ea,
      transparent: true,
      opacity: 0.36,
    });
    disposables.push(rainGeo, rainMat);
    rainLines = new THREE.LineSegments(rainGeo, rainMat);
    group.add(rainLines);
  }

  scene.add(group);

  let shadowFocusX = 0;
  let shadowFocusZ = 0;

  const update = (
    dt: number,
    elapsed: number,
    leftNetRipple: number,
    rightNetRipple: number,
    crowdExcitement: number,
    focusX = 0,
    focusZ = 0
  ) => {
    shadowFocusX = THREE.MathUtils.damp(shadowFocusX, THREE.MathUtils.clamp(focusX, -42, 42), 7, dt);
    shadowFocusZ = THREE.MathUtils.damp(shadowFocusZ, THREE.MathUtils.clamp(focusZ, -24, 24), 7, dt);
    keyLight.target.position.set(shadowFocusX, 0, shadowFocusZ);
    keyLight.position.set(shadowFocusX + 26, 58, shadowFocusZ + 30);

    grassUniforms.uGrassTime.value = elapsed;
    crowdUniforms.uCrowdTime.value = elapsed;
    crowdUniforms.uCrowdExcite.value = crowdExcitement;

    ledTex.offset.x = (elapsed * 0.025) % 1;

    netMeshes.left.scale.x = 1 + leftNetRipple * 0.3 * Math.sin(elapsed * 26);
    netMeshes.right.scale.x = 1 + rightNetRipple * 0.3 * Math.sin(elapsed * 26);

    flagCloths.forEach((cloth, idx) => {
      cloth.rotation.y = Math.sin(elapsed * 4.8 + idx) * 0.25;
    });

    // Camera operators track the active ball smoothly
    cameraHeads.forEach((head) => {
      head.lookAt(focusX, 1.0, focusZ);
    });

    // Ball boys watch active play cleanly
    ballBoys.forEach((bb) => {
      const targetYaw = Math.atan2(focusX - bb.root.position.x, focusZ - bb.root.position.z);
      bb.root.rotation.y = targetYaw;
    });

    if (celebTimer > 0) {
      celebTimer = Math.max(0, celebTimer - dt);
    }
    if (missTimer > 0) {
      missTimer = Math.max(0, missTimer - dt);
    }
    const isCelebActive = celebTimer > 0;
    const isMissActive = missTimer > 0 && !isCelebActive;

    // Head Coaches / Managers: tactical instructions, pacing, expressive faces & emotional reactions!
    coaches.forEach((c, idx) => {
      const coachTeam: 'user' | 'ai' = idx === 0 ? 'user' : 'ai';
      const headLook = THREE.MathUtils.clamp(Math.atan2(focusX - c.root.position.x, focusZ - c.root.position.z) * 0.45, -0.65, 0.65);

      if (isCelebActive && coachTeam === celebScoringTeam) {
        // Winning manager erupts, sprints toward touchline & pumps fists roaring!
        c.setExpression('roar');
        const allowedMaxOffset = celebImportant ? 7.5 : 4.2;
        const targetX = THREE.MathUtils.clamp(celebTargetX, c.baseX - allowedMaxOffset, c.baseX + allowedMaxOffset);
        const targetZ = -(PITCH_HALF_Z + 1.05);
        const dx = targetX - c.root.position.x;
        const dz = targetZ - c.root.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.28) {
          const spd = Math.min(5.2, dist * 3.0);
          c.root.position.x += (dx / dist) * spd * dt;
          c.root.position.z += (dz / dist) * spd * dt;
          c.root.rotation.y = Math.atan2(dx, dz);
          const stride = Math.sin(elapsed * 12.5 + idx) * 0.5;
          c.leftLeg.rotation.x = stride;
          c.rightLeg.rotation.x = -stride;
          c.leftKnee.rotation.x = Math.max(0, -stride) * 0.55;
          c.rightKnee.rotation.x = Math.max(0, stride) * 0.55;
        } else {
          c.leftLeg.rotation.x = 0;
          c.rightLeg.rotation.x = 0;
          c.leftKnee.rotation.x = 0;
          c.rightKnee.rotation.x = 0;
          c.root.rotation.y = Math.atan2(celebTargetX - c.root.position.x, celebTargetZ - c.root.position.z + 4);
        }
        c.root.position.y = Math.abs(Math.sin(elapsed * 7.8 + idx)) * (celebImportant ? 0.24 : 0.14);
        c.torso.rotation.x = -0.14;
        c.head.rotation.set(-0.18, 0, 0);
        c.rightArm.rotation.x = -2.45 + Math.sin(elapsed * 11.5) * 0.35;
        c.leftArm.rotation.x = -2.15 + Math.cos(elapsed * 10.2) * 0.32;
        c.rightForeArm.rotation.x = -0.45;
        c.leftForeArm.rotation.x = -0.45;
      } else if (isCelebActive && coachTeam !== celebScoringTeam) {
        // Conceding manager reacts with stunned hands-on-head / frustrated head shake!
        c.setExpression('frustrated');
        c.root.position.y = 0;
        c.root.position.x = THREE.MathUtils.damp(c.root.position.x, c.baseX, 4, dt);
        c.root.position.z = THREE.MathUtils.damp(c.root.position.z, c.baseZ, 4, dt);
        c.leftLeg.rotation.x = 0;
        c.rightLeg.rotation.x = 0;
        c.leftKnee.rotation.x = 0;
        c.rightKnee.rotation.x = 0;
        c.torso.rotation.x = 0.16;
        c.head.rotation.set(0.18, Math.sin(elapsed * 3.4) * 0.32, 0);
        c.rightArm.rotation.x = -1.95;
        c.leftArm.rotation.x = -1.95;
        c.rightForeArm.rotation.x = -1.35;
        c.leftForeArm.rotation.x = -1.35;
        c.root.rotation.y = Math.sin(elapsed * 1.4) * 0.2;
      } else if (isMissActive && coachTeam === missTeam) {
        // Dramatic agony reaction on narrow missed opportunity!
        c.setExpression('frustrated');
        c.root.position.y = Math.abs(Math.sin(elapsed * 5.0)) * 0.05;
        c.torso.rotation.x = 0.18;
        c.head.rotation.set(-0.22, Math.sin(elapsed * 5.5) * 0.24, 0);
        c.rightArm.rotation.x = -2.25;
        c.leftArm.rotation.x = -2.25;
        c.rightForeArm.rotation.x = -1.1;
        c.leftForeArm.rotation.x = -1.1;
      } else {
        // Active coaching: pacing technical area, breathing, pointing instructions & tracking the ball
        c.setExpression(crowdExcitement > 0.65 ? 'roar' : 'focused');
        c.root.position.y = 0;
        const pace = Math.sin(elapsed * 0.72 + idx * 1.7) * 1.45;
        c.root.position.x = THREE.MathUtils.damp(c.root.position.x, c.baseX + pace, 3.8, dt);
        c.root.position.z = THREE.MathUtils.damp(c.root.position.z, c.baseZ, 3.8, dt);
        const moveVel = Math.cos(elapsed * 0.72 + idx * 1.7);
        const walk = Math.abs(moveVel) > 0.25 ? Math.sin(elapsed * 5.2 + idx) * 0.22 : 0;
        c.leftLeg.rotation.x = walk;
        c.rightLeg.rotation.x = -walk;
        c.leftKnee.rotation.x = Math.max(0, -walk) * 0.35;
        c.rightKnee.rotation.x = Math.max(0, walk) * 0.35;
        c.torso.rotation.x = 0.04 + Math.sin(elapsed * 2.2 + idx) * 0.025;
        c.head.rotation.set(0.03, headLook * 0.75, 0);
        c.root.rotation.y = headLook * 0.55;
        // Expressive tactical hand gestures & clapping
        const instructWave = Math.sin(elapsed * (2.6 + crowdExcitement * 3.8) + idx);
        c.rightArm.rotation.x = -0.78 + instructWave * 0.38;
        c.rightForeArm.rotation.x = -0.58 + Math.cos(elapsed * 3.2 + idx) * 0.25;
        c.leftArm.rotation.x = -0.45 + Math.cos(elapsed * 2.0 + idx) * 0.2;
        c.leftForeArm.rotation.x = -0.72;
      }
    });

    // Warm-up substitutes sprint down the touchline to join goal celebration!
    warmSubs.forEach((ws, idx) => {
      if (isCelebActive && ws.team === celebScoringTeam) {
        ws.setExpression('roar');
        const destX = THREE.MathUtils.clamp(celebTargetX + (idx % 2 === 0 ? -2.2 : 2.2), -PITCH_HALF_X + 6, PITCH_HALF_X - 6);
        const destZ = -(PITCH_HALF_Z + 1.15);
        const dx = destX - ws.root.position.x;
        const dz = destZ - ws.root.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.65) {
          const spd = Math.min(7.4, dist * 3.4);
          ws.root.position.x += (dx / dist) * spd * dt;
          ws.root.position.z += (dz / dist) * spd * dt;
          ws.root.rotation.y = Math.atan2(dx, dz);
          const sprint = Math.sin(elapsed * 13.5 + ws.phase);
          ws.leftLeg.rotation.x = sprint * 0.56;
          ws.rightLeg.rotation.x = -sprint * 0.56;
          ws.leftKnee.rotation.x = Math.max(0, -sprint) * 0.65;
          ws.rightKnee.rotation.x = Math.max(0, sprint) * 0.65;
          ws.leftArm.rotation.x = -2.2 + sprint * 0.25;
          ws.rightArm.rotation.x = -2.2 - sprint * 0.25;
          ws.root.position.y = Math.abs(sprint) * 0.06;
        } else {
          ws.root.rotation.y = 0;
          ws.leftLeg.rotation.x = 0;
          ws.rightLeg.rotation.x = 0;
          ws.leftKnee.rotation.x = 0;
          ws.rightKnee.rotation.x = 0;
          ws.root.position.y = Math.abs(Math.sin(elapsed * 7.2 + ws.phase)) * 0.28;
          ws.leftArm.rotation.x = -2.55;
          ws.rightArm.rotation.x = -2.55;
        }
        return;
      }
      ws.setExpression('focused');
      ws.root.position.z = THREE.MathUtils.damp(ws.root.position.z, ws.baseZ, 4, dt);
      const jog = Math.sin(elapsed * 6.5 + ws.phase);
      const isStretch = Math.sin(elapsed * 0.55 + idx * 1.5) > 0.72;
      if (isStretch) {
        ws.root.position.y = -0.04;
        ws.torso.rotation.x = 0.22;
        ws.leftLeg.rotation.x = -0.45;
        ws.rightLeg.rotation.x = 0.35;
        ws.leftKnee.rotation.x = 0.45;
        ws.rightKnee.rotation.x = 0.1;
        ws.leftArm.rotation.x = -0.6;
        ws.rightArm.rotation.x = -0.6;
      } else {
        ws.root.position.y = 0;
        ws.torso.rotation.x = 0.08;
        ws.root.position.x = THREE.MathUtils.damp(ws.root.position.x, ws.baseX + Math.sin(elapsed * 0.9 + ws.phase) * 1.8, 3.5, dt);
        ws.leftLeg.rotation.x = jog * 0.44;
        ws.rightLeg.rotation.x = -jog * 0.44;
        ws.leftKnee.rotation.x = Math.max(0, -jog) * 0.55;
        ws.rightKnee.rotation.x = Math.max(0, jog) * 0.55;
        ws.leftArm.rotation.x = -jog * 0.4;
        ws.rightArm.rotation.x = jog * 0.4;
        ws.leftForeArm.rotation.x = -0.55;
        ws.rightForeArm.rotation.x = -0.55;
      }
    });

    // Seated Dugout Assistant Coaches & Substitutes (realistic flush seating, breathing, head tracking, reacting!)
    benchSubs.forEach((bs) => {
      const lookYaw = THREE.MathUtils.clamp(Math.atan2(focusX - bs.root.position.x, focusZ - bs.root.position.z) * 0.42, -0.58, 0.58);
      if (isCelebActive && bs.team === celebScoringTeam) {
        bs.setExpression(bs.slot % 2 === 0 ? 'roar' : 'smile');
        const leaveBench = !bs.isAssistant && celebImportant && bs.slot >= 3;
        const targetX = leaveBench
          ? THREE.MathUtils.clamp(celebTargetX + (bs.slot === 3 ? -1.4 : 1.4), bs.homeX - 9, bs.homeX + 9)
          : bs.homeX;
        const targetZ = leaveBench ? -(PITCH_HALF_Z + 1.35) : bs.homeZ + 1.15;
        const dx = targetX - bs.root.position.x;
        const dz = targetZ - bs.root.position.z;
        const dist = Math.hypot(dx, dz);
        bs.hipGroup.position.y = THREE.MathUtils.damp(bs.hipGroup.position.y, 0.87, 9, dt);
        bs.leftKnee.rotation.x = THREE.MathUtils.damp(bs.leftKnee.rotation.x, 0, 10, dt);
        bs.rightKnee.rotation.x = THREE.MathUtils.damp(bs.rightKnee.rotation.x, 0, 10, dt);
        if (dist > 0.35) {
          const spd = Math.min(6.4, dist * 3.8);
          bs.root.position.x += (dx / dist) * spd * dt;
          bs.root.position.z += (dz / dist) * spd * dt;
          bs.root.rotation.y = Math.atan2(dx, dz);
          const run = Math.sin(elapsed * 12 + bs.slot * 1.3) * 0.5;
          bs.leftLeg.rotation.x = run;
          bs.rightLeg.rotation.x = -run;
        } else {
          bs.leftLeg.rotation.x = 0;
          bs.rightLeg.rotation.x = 0;
          bs.root.rotation.y = 0;
        }
        bs.root.position.y = Math.abs(Math.sin(elapsed * 7.6 + bs.slot * 1.1)) * (leaveBench ? 0.28 : 0.18);
        bs.torso.rotation.x = -0.1;
        bs.leftArm.rotation.x = -2.45 + Math.sin(elapsed * 10 + bs.slot) * 0.28;
        bs.rightArm.rotation.x = -2.45 - Math.sin(elapsed * 10 + bs.slot) * 0.28;
        bs.leftForeArm.rotation.x = -0.35;
        bs.rightForeArm.rotation.x = -0.35;
      } else if (isCelebActive && bs.team !== celebScoringTeam) {
        // Conceding bench slumps disappointed with hands near face
        bs.setExpression('frustrated');
        bs.root.position.x = THREE.MathUtils.damp(bs.root.position.x, bs.homeX, 4.5, dt);
        bs.root.position.z = THREE.MathUtils.damp(bs.root.position.z, bs.homeZ, 4.5, dt);
        bs.root.position.y = THREE.MathUtils.damp(bs.root.position.y, 0, 6, dt);
        bs.hipGroup.position.y = THREE.MathUtils.damp(bs.hipGroup.position.y, 0.54, 7, dt);
        bs.leftLeg.rotation.x = THREE.MathUtils.damp(bs.leftLeg.rotation.x, -Math.PI * 0.48, 6, dt);
        bs.rightLeg.rotation.x = THREE.MathUtils.damp(bs.rightLeg.rotation.x, -Math.PI * 0.48, 6, dt);
        bs.leftKnee.rotation.x = THREE.MathUtils.damp(bs.leftKnee.rotation.x, Math.PI * 0.48, 6, dt);
        bs.rightKnee.rotation.x = THREE.MathUtils.damp(bs.rightKnee.rotation.x, Math.PI * 0.48, 6, dt);
        bs.torso.rotation.x = 0.22;
        bs.head.rotation.set(0.28, Math.sin(elapsed * 2.5 + bs.slot) * 0.14, 0);
        bs.leftArm.rotation.x = -1.3;
        bs.rightArm.rotation.x = -1.3;
        bs.leftForeArm.rotation.x = -1.3;
        bs.rightForeArm.rotation.x = -1.3;
      } else if (isMissActive && bs.team === missTeam) {
        // Bench leaps slightly forward leaning on knees on near misses!
        bs.setExpression('frustrated');
        bs.hipGroup.position.y = THREE.MathUtils.damp(bs.hipGroup.position.y, 0.68, 7, dt);
        bs.torso.rotation.x = 0.24;
        bs.leftArm.rotation.x = -1.85;
        bs.rightArm.rotation.x = -1.85;
        bs.leftForeArm.rotation.x = -0.9;
        bs.rightForeArm.rotation.x = -0.9;
        bs.head.rotation.set(-0.18, Math.sin(elapsed * 4.5 + bs.slot) * 0.18, 0);
      } else {
        // Natural seated watchfulness: flush on seat cushion, knees bent 90°, subtle breathing, ball tracking & talking!
        bs.setExpression(crowdExcitement > 0.7 ? 'focused' : 'neutral');
        bs.root.position.x = THREE.MathUtils.damp(bs.root.position.x, bs.homeX, 4.5, dt);
        bs.root.position.z = THREE.MathUtils.damp(bs.root.position.z, bs.homeZ, 4.5, dt);
        bs.root.position.y = THREE.MathUtils.damp(bs.root.position.y, 0, 6, dt);
        bs.root.rotation.y = 0;
        bs.hipGroup.position.y = THREE.MathUtils.damp(bs.hipGroup.position.y, 0.54, 7, dt);
        bs.leftLeg.rotation.x = THREE.MathUtils.damp(bs.leftLeg.rotation.x, -Math.PI * 0.48, 6, dt);
        bs.rightLeg.rotation.x = THREE.MathUtils.damp(bs.rightLeg.rotation.x, -Math.PI * 0.48, 6, dt);
        bs.leftKnee.rotation.x = THREE.MathUtils.damp(bs.leftKnee.rotation.x, Math.PI * 0.48, 6, dt);
        bs.rightKnee.rotation.x = THREE.MathUtils.damp(bs.rightKnee.rotation.x, Math.PI * 0.48, 6, dt);
        const breath = Math.sin(elapsed * 1.9 + bs.slot * 1.3) * 0.025;
        const lean = (crowdExcitement > 0.5 ? 0.14 : 0.03) + breath;
        bs.torso.rotation.x = lean;
        bs.head.rotation.set(0.02, lookYaw + Math.sin(elapsed * 0.8 + bs.slot * 2.1) * 0.08, 0);
        if (bs.slot === 0) {
          // Assistant coach checking tactical tablet & occasionally gesturing
          bs.rightArm.rotation.x = -0.58;
          bs.rightForeArm.rotation.x = -1.05;
          bs.leftArm.rotation.x = -0.45 + Math.sin(elapsed * 2.0) * 0.08;
          bs.leftForeArm.rotation.x = -0.82;
        } else {
          // Subs resting hands comfortably on knees / slight clapping on high excitement
          const clap = crowdExcitement > 0.72 ? Math.sin(elapsed * 9.5 + bs.slot) * 0.25 : 0;
          bs.leftArm.rotation.x = -0.38 - (crowdExcitement > 0.72 ? 0.45 : 0);
          bs.rightArm.rotation.x = -0.38 - (crowdExcitement > 0.72 ? 0.45 : 0);
          bs.leftForeArm.rotation.x = -0.78 - Math.abs(clap);
          bs.rightForeArm.rotation.x = -0.78 - Math.abs(clap);
        }
      }
    });

    // Medical staff dash toward sideline near injury event and kneel/return smoothly
    if (medicalTimer > 0) {
      medicalTimer = Math.max(0, medicalTimer - dt);
    }
    medics.forEach((m, idx) => {
      const destX = medicalTimer > 0 ? medicalTargetX + (idx === 0 ? -0.5 : 0.6) : m.homeX;
      const destZ = medicalTimer > 0 ? medicalTargetZ : m.homeZ;
      const dx = destX - m.root.position.x;
      const dz = destZ - m.root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.25) {
        const spd = Math.min(4.8, dist * 3.0);
        m.root.position.x += (dx / dist) * spd * dt;
        m.root.position.z += (dz / dist) * spd * dt;
        m.root.rotation.y = Math.atan2(dx, dz);
        const jog = Math.sin(elapsed * 11 + m.phase) * 0.48;
        m.leftLeg.rotation.x = jog;
        m.rightLeg.rotation.x = -jog;
        m.leftKnee.rotation.x = Math.max(0, -jog) * 0.55;
        m.rightKnee.rotation.x = Math.max(0, jog) * 0.55;
        m.leftArm.rotation.x = -jog * 0.7;
        m.rightArm.rotation.x = jog * 0.7;
      } else {
        m.root.rotation.y = medicalTimer > 0 ? Math.atan2(focusX - m.root.position.x, focusZ - m.root.position.z) : 0;
        m.leftLeg.rotation.x = 0;
        m.rightLeg.rotation.x = 0;
        m.leftKnee.rotation.x = 0;
        m.rightKnee.rotation.x = 0;
        m.leftArm.rotation.x = medicalTimer > 0 ? -0.45 : 0;
        m.rightArm.rotation.x = medicalTimer > 0 ? -0.45 : 0;
      }
    });

    // Assistant referees (linesmen) patrol touchlines along offside line & raise flag when signaled
    (['north', 'south'] as const).forEach((side) => {
      const lm = linesmen[side];
      const targetX = side === 'north' ? THREE.MathUtils.clamp(focusX, -58, 0) : THREE.MathUtils.clamp(focusX, 0, 58);
      const dx = targetX - lm.root.position.x;
      const moveX = THREE.MathUtils.clamp(dx * 2.2, -5.8, 5.8);
      lm.root.position.x += moveX * dt;
      const spd = Math.abs(moveX);
      const faceRight = moveX >= 0;
      lm.root.rotation.y = spd > 0.35 ? (faceRight ? Math.PI / 2 : -Math.PI / 2) : side === 'north' ? 0 : Math.PI;
      const stride = spd > 0.3 ? Math.sin(elapsed * 8.5) * Math.min(0.45, spd * 0.1) : 0;
      lm.leftLeg.rotation.x = stride;
      lm.rightLeg.rotation.x = -stride;
      lm.leftKnee.rotation.x = Math.max(0, -stride) * 0.45;
      lm.rightKnee.rotation.x = Math.max(0, stride) * 0.45;
      if (lm.flagTimer > 0) {
        lm.flagTimer = Math.max(0, lm.flagTimer - dt);
        lm.rightArm.rotation.x = -Math.PI * 0.85;
        lm.rightForeArm.rotation.x = -0.1;
      } else {
        lm.rightArm.rotation.x = -stride * 0.65;
        lm.rightForeArm.rotation.x = -0.25;
      }
      lm.leftArm.rotation.x = stride * 0.65;
    });

    // 4th Official lifts illuminated LED Sub Board when substitution occurs
    if (subBoardTimer > 0) {
      subBoardTimer = Math.max(0, subBoardTimer - dt);
      subBoardMesh.visible = true;
      subBoardMesh.position.y = 1.65 + Math.sin(elapsed * 4) * 0.04;
      fourthOfficial.leftArm.rotation.x = -1.35;
      fourthOfficial.rightArm.rotation.x = -1.35;
      fourthOfficial.leftForeArm.rotation.x = -0.45;
      fourthOfficial.rightForeArm.rotation.x = -0.45;
    } else {
      subBoardMesh.visible = false;
      fourthOfficial.leftArm.rotation.x = 0;
      fourthOfficial.rightArm.rotation.x = 0;
      fourthOfficial.leftForeArm.rotation.x = -0.15;
      fourthOfficial.rightForeArm.rotation.x = -0.15;
      fourthOfficial.head.rotation.y = THREE.MathUtils.clamp(Math.atan2(focusX, 18) * 0.4, -0.5, 0.5);
    }

    // Spectators walking into exterior stadium gates (light update to save CPU during gameplay)
    if (plazaWalkers.length > 0 && Math.floor(elapsed * 30) % 2 === 0) {
      plazaWalkers.forEach((w) => {
        const march = ((elapsed * 1.6 + w.phase * 2.5) % 16);
        w.root.position.z = w.baseZ + w.dirZ * march;
        const walk = Math.sin(elapsed * 7.2 + w.phase);
        w.leftLeg.rotation.x = walk * 0.35;
        w.rightLeg.rotation.x = -walk * 0.35;
        w.leftKnee.rotation.x = Math.max(0, -walk) * 0.4;
        w.rightKnee.rotation.x = Math.max(0, walk) * 0.4;
        w.leftArm.rotation.x = -walk * 0.3;
        w.rightArm.rotation.x = walk * 0.3;
      });
    }

    if (rainLines && rainPositions) {
      for (let i = 0; i < rainCount; i++) {
        const idx = i * 6;
        rainPositions[idx + 1] -= 28 * dt;
        rainPositions[idx + 4] -= 28 * dt;
        if (rainPositions[idx + 4] < 0) {
          const rx = (Math.random() - 0.5) * 156;
          const ry = 24 + Math.random() * 6;
          const rz = (Math.random() - 0.5) * 110;
          rainPositions[idx] = rx;
          rainPositions[idx + 1] = ry;
          rainPositions[idx + 2] = rz;
          rainPositions[idx + 3] = rx - 0.14;
          rainPositions[idx + 4] = ry - 0.95;
          rainPositions[idx + 5] = rz + 0.08;
        }
      }
      rainLines.geometry.attributes.position.needsUpdate = true;
    }
  };

  return {
    group,
    varDefenderLine,
    varAttackerLine,
    showSubBoard: (inNum: number, outNum: number) => {
      drawSubBoardCanvas(subBoardCanvas, inNum, outNum);
      subBoardTex.needsUpdate = true;
      subBoardTimer = 4.2;
    },
    triggerLinesmanFlag: (side: 'north' | 'south', duration = 2.4) => {
      linesmen[side].flagTimer = duration;
    },
    triggerMedicalStaff: (targetX: number, targetZ: number, duration = 4.0) => {
      medicalTargetX = THREE.MathUtils.clamp(targetX, -PITCH_HALF_X + 6, PITCH_HALF_X - 6);
      medicalTargetZ = targetZ < 0 ? -(PITCH_HALF_Z + 1.2) : -(PITCH_HALF_Z + 1.2);
      medicalTimer = duration;
    },
    triggerGoalCelebration: (
      scoringTeam: 'user' | 'ai',
      targetX: number,
      targetZ: number,
      duration: number,
      isImportant: boolean
    ) => {
      celebScoringTeam = scoringTeam;
      celebTargetX = targetX;
      celebTargetZ = targetZ;
      celebTimer = duration + 0.6;
      celebImportant = isImportant;
    },
    triggerMissReaction: (team: 'user' | 'ai', duration = 2.6) => {
      missTeam = team;
      missTimer = duration;
    },
    clearGoalCelebration: () => {
      celebTimer = 0;
    },
    update,
    dispose: () => {
      scene.remove(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}
