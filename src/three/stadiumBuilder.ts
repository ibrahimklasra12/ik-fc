import * as THREE from 'three';
import { StadiumProfile } from '../types/game';

export const PITCH_HALF_X = 52;
export const PITCH_HALF_Z = 34;
export const GOAL_HALF_W = 3.66;
export const GOAL_HEIGHT = 2.44;
export const GOAL_DEPTH = 2.25;

export interface StadiumHandle {
  group: THREE.Group;
  varDefenderLine: THREE.Mesh;
  varAttackerLine: THREE.Mesh;
  update: (
    dt: number,
    elapsed: number,
    leftNetRipple: number,
    rightNetRipple: number,
    crowdExcitement: number
  ) => void;
  dispose: () => void;
}

function createPitchTexture(stadium: StadiumProfile): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const w = 2048;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = 512;
  rCanvas.height = 256;
  const rCtx = rCanvas.getContext('2d')!;

  // Primary horizontal mowing bands (18 bands)
  const bands = 18;
  const bandW = w / bands;
  const rBandW = 512 / bands;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? stadium.turfPrimary : stadium.turfStripe;
    ctx.fillRect(i * bandW, 0, bandW + 1, h);

    // Alternate grass lay direction roughness for authentic floodlight mowed-stripe sheen
    const rVal = i % 2 === 0 ? (stadium.weather === 'rain_night' ? 92 : 178) : stadium.weather === 'rain_night' ? 116 : 212;
    rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rCtx.fillRect(i * rBandW, 0, rBandW + 1, 256);
  }

  // Subtle cross-mow pattern
  const crossBands = 10;
  const crossH = h / crossBands;
  for (let j = 0; j < crossBands; j++) {
    ctx.fillStyle = j % 2 === 0 ? 'rgba(255, 255, 255, 0.024)' : 'rgba(0, 0, 0, 0.026)';
    ctx.fillRect(0, j * crossH, w, crossH);
  }

  // Subtle organic turf wear in six-yard boxes & center spot
  const wearLeft = ctx.createRadialGradient(180, h / 2, 10, 180, h / 2, 95);
  wearLeft.addColorStop(0, 'rgba(104, 86, 46, 0.16)');
  wearLeft.addColorStop(1, 'rgba(104, 86, 46, 0)');
  ctx.fillStyle = wearLeft;
  ctx.fillRect(85, h / 2 - 95, 190, 190);

  const wearRight = ctx.createRadialGradient(w - 180, h / 2, 10, w - 180, h / 2, 95);
  wearRight.addColorStop(0, 'rgba(104, 86, 46, 0.16)');
  wearRight.addColorStop(1, 'rgba(104, 86, 46, 0)');
  ctx.fillStyle = wearRight;
  ctx.fillRect(w - 275, h / 2 - 95, 190, 190);

  // Fine grass blade grain
  for (let i = 0; i < 42000; i++) {
    const gx = Math.random() * w;
    const gy = Math.random() * h;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.036)' : 'rgba(0,0,0,0.044)';
    ctx.fillRect(gx, gy, 2, 2);
  }
  for (let i = 0; i < 8000; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 256;
    rCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    rCtx.fillRect(gx, gy, 2, 2);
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

  ctx.strokeStyle = 'rgba(246, 250, 255, 0.95)';
  ctx.lineWidth = 5;

  ctx.strokeRect(padX, padY, pw, ph);

  ctx.beginPath();
  ctx.moveTo(cx, padY);
  ctx.lineTo(cx, padY + ph);
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(cx, cy, 9.15 * mToPxX, 9.15 * mToPxY, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(246, 250, 255, 0.96)';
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

  const albedo = new THREE.CanvasTexture(canvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  const roughness = new THREE.CanvasTexture(rCanvas);
  return { albedo, roughness };
}

function createGoalNetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  ctx.strokeStyle = 'rgba(246, 250, 255, 0.88)';
  ctx.lineWidth = 3.2;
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
  tex.repeat.set(9, 4);
  return tex;
}

function createLedBoardTexture(stadium: StadiumProfile): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070D1C';
  ctx.fillRect(0, 0, 1024, 128);

  ctx.fillStyle = '#00A3FF';
  ctx.fillRect(0, 0, 1024, 8);
  ctx.fillRect(0, 120, 1024, 8);

  ctx.fillStyle = '#DDE2F8';
  ctx.font = '800 40px Archivo, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`IK FC 2026   •   EL CLÁSICO   •   ${stadium.name.toUpperCase()}`, 512, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function buildStadium3D(
  scene: THREE.Scene,
  stadium: StadiumProfile,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): StadiumHandle {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  const skyHex = stadium.weather === 'crisp_evening' ? 0x0a152a : 0x050a15;
  scene.background = new THREE.Color(skyHex);
  scene.fog = new THREE.FogExp2(skyHex, 0.0024);

  // Calibrated 3-point stadium broadcast floodlighting + rim separation light
  const hemi = new THREE.HemisphereLight(0xb8d4ff, 0x0e3d24, 0.94);
  group.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.35);
  keyLight.position.set(28, 60, 36);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.width = isSoftwareGl ? 512 : 2048;
  keyLight.shadow.mapSize.height = isSoftwareGl ? 512 : 2048;
  keyLight.shadow.camera.near = 12;
  keyLight.shadow.camera.far = 148;
  keyLight.shadow.camera.left = -64;
  keyLight.shadow.camera.right = 64;
  keyLight.shadow.camera.top = 46;
  keyLight.shadow.camera.bottom = -46;
  keyLight.shadow.bias = -0.00042;
  keyLight.shadow.normalBias = 0.022;
  group.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x88c4ff, 0.85);
  fillLight.position.set(-40, 36, -34);
  group.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xd8ecff, 0.62);
  rimLight.position.set(0, 26, -54);
  group.add(rimLight);

  // 1. High-Quality Grass Pitch & Technical Perimeter Apron
  const { albedo: pitchTex, roughness: pitchRoughTex } = createPitchTexture(stadium);
  pitchTex.anisotropy = maxAnisotropy;
  pitchRoughTex.anisotropy = maxAnisotropy;
  disposables.push(pitchTex, pitchRoughTex);

  const planeW = 116.5;
  const planeH = 81.2;
  const pitchGeo = new THREE.PlaneGeometry(planeW, planeH);
  const pitchMat = new THREE.MeshStandardMaterial({
    map: pitchTex,
    roughnessMap: pitchRoughTex,
    roughness: 1.0,
    metalness: stadium.weather === 'rain_night' ? 0.14 : 0.02,
  });
  disposables.push(pitchGeo, pitchMat);

  const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.receiveShadow = true;
  group.add(pitchMesh);

  const apronGeo = new THREE.PlaneGeometry(420, 420);
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x131d2f,
    roughness: 0.9,
    metalness: 0.06,
  });
  disposables.push(apronGeo, apronMat);
  const apronMesh = new THREE.Mesh(apronGeo, apronMat);
  apronMesh.rotation.x = -Math.PI / 2;
  apronMesh.position.y = -0.04;
  apronMesh.receiveShadow = true;
  group.add(apronMesh);

  // Far sideline technical dugouts & pitchside photographers
  const dugoutGeo = new THREE.BoxGeometry(9.0, 2.2, 2.2);
  const dugoutMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.48 });
  const glassRoofGeo = new THREE.BoxGeometry(9.1, 0.12, 2.4);
  const glassRoofMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.42,
    roughness: 0.18,
  });
  disposables.push(dugoutGeo, dugoutMat, glassRoofGeo, glassRoofMat);
  [-13, 13].forEach((dx) => {
    const bench = new THREE.Mesh(dugoutGeo, dugoutMat);
    bench.position.set(dx, 1.1, -37.2);
    bench.castShadow = true;
    const canopy = new THREE.Mesh(glassRoofGeo, glassRoofMat);
    canopy.position.set(dx, 2.25, -37.1);
    group.add(bench, canopy);
  });

  // 2. 3D Goals with Tension Stanchions & Detailed Braided Nets
  const postMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.2,
    metalness: 0.52,
  });
  const netTex = createGoalNetTexture();
  const netMat = new THREE.MeshStandardMaterial({
    map: netTex,
    color: 0xf2f7ff,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    roughness: 0.65,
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

    const postGeo = new THREE.CylinderGeometry(0.085, 0.085, GOAL_HEIGHT, 14);
    const barGeo = new THREE.CylinderGeometry(0.085, 0.085, GOAL_HALF_W * 2 + 0.17, 14);
    const sideBaseGeo = new THREE.CylinderGeometry(0.055, 0.055, GOAL_DEPTH, 10);
    const backPostGeo = new THREE.CylinderGeometry(0.055, 0.055, GOAL_HEIGHT, 10);
    const stanchionGeo = new THREE.CylinderGeometry(0.04, 0.04, 3.05, 8);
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

      // Exterior angled tension stanchion behind the goal net
      const stanchion = new THREE.Mesh(stanchionGeo, postMat);
      stanchion.position.set(dir * (GOAL_DEPTH + 0.55), GOAL_HEIGHT / 2, zPos);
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
    const backNetGeo = new THREE.PlaneGeometry(GOAL_HALF_W * 2, GOAL_HEIGHT);
    const sideNetGeo = new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_HEIGHT);
    const topNetGeo = new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_HALF_W * 2);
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
  const flagPoleGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.55, 8);
  const flagClothGeo = new THREE.PlaneGeometry(0.46, 0.3);
  const flagPoleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const flagClothMat = new THREE.MeshStandardMaterial({
    color: 0x00a3ff,
    side: THREE.DoubleSide,
    roughness: 0.6,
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
    pole.position.set(cx, 0.775, cz);
    group.add(pole);
    const cloth = new THREE.Mesh(flagClothGeo, flagClothMat);
    cloth.position.set(cx + (cx < 0 ? 0.23 : -0.23), 1.38, cz);
    flagCloths.push(cloth);
    group.add(cloth);
  });

  // 4. Perimeter LED Advertising Boards
  const ledTex = createLedBoardTexture(stadium);
  ledTex.anisotropy = maxAnisotropy;
  const ledMat = new THREE.MeshStandardMaterial({
    map: ledTex,
    emissiveMap: ledTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.72,
    roughness: 0.28,
  });
  const sideBoardGeo = new THREE.BoxGeometry(108, 1.1, 0.35);
  const endBoardGeo = new THREE.BoxGeometry(0.35, 1.1, 70);
  disposables.push(ledTex, ledMat, sideBoardGeo, endBoardGeo);

  const farBoard = new THREE.Mesh(sideBoardGeo, ledMat);
  farBoard.position.set(0, 0.55, -39.5);
  const nearBoard = new THREE.Mesh(sideBoardGeo, ledMat);
  nearBoard.position.set(0, 0.55, 39.5);
  const leftBoard = new THREE.Mesh(endBoardGeo, ledMat);
  leftBoard.position.set(-57.5, 0.55, 0);
  const rightBoard = new THREE.Mesh(endBoardGeo, ledMat);
  rightBoard.position.set(57.5, 0.55, 0);
  group.add(farBoard, nearBoard, leftBoard, rightBoard);

  // 5. Realistic Stadium Bowl Architecture (Upper Ribbon LED + Roof Trusses + Tunnel + Corner Bowls)
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x1b263b, roughness: 0.85, metalness: 0.14 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x0c1424, roughness: 0.42, metalness: 0.68 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.38, metalness: 0.8 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x00a3ff,
    emissive: 0x00a3ff,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });
  disposables.push(concreteMat, roofMat, steelMat, trimMat);

  // Far Stand Center Players Tunnel
  const tunnelGeo = new THREE.BoxGeometry(5.6, 3.2, 3.6);
  const tunnelMat = new THREE.MeshStandardMaterial({ color: 0x080e1d, emissive: 0x00a3ff, emissiveIntensity: 0.2 });
  disposables.push(tunnelGeo, tunnelMat);
  const tunnel = new THREE.Mesh(tunnelGeo, tunnelMat);
  tunnel.position.set(0, 1.6, -42.5);
  group.add(tunnel);

  const seatPositions: { x: number; y: number; z: number; rotY: number; cheering: boolean }[] = [];

  const buildStandSide = (
    length: number,
    tiers: number,
    startDist: number,
    axis: 'north' | 'south' | 'west' | 'east',
    withRoof: boolean
  ) => {
    const stepDepth = 1.65;
    const stepHeight = 0.84;

    for (let t = 0; t < tiers; t++) {
      const dist = startDist + t * stepDepth;
      const y = 0.8 + t * stepHeight;
      const isNS = axis === 'north' || axis === 'south';
      const w = isNS ? length : stepDepth;
      const d = isNS ? stepDepth : length;
      const geo = new THREE.BoxGeometry(w, stepHeight * 1.4, d);
      disposables.push(geo);
      const stepMesh = new THREE.Mesh(geo, concreteMat);
      stepMesh.receiveShadow = true;

      if (axis === 'north') stepMesh.position.set(0, y, -dist);
      else if (axis === 'south') stepMesh.position.set(0, y, dist);
      else if (axis === 'west') stepMesh.position.set(-dist, y, 0);
      else stepMesh.position.set(dist, y, 0);
      group.add(stepMesh);

      // Mid-bowl glowing LED ribbon facade at tier 7
      if (t === 7 && axis !== 'south') {
        const ribGeo = new THREE.BoxGeometry(isNS ? length : 0.35, 0.55, isNS ? 0.35 : length);
        disposables.push(ribGeo);
        const rib = new THREE.Mesh(ribGeo, ledMat);
        if (axis === 'north') rib.position.set(0, y + 0.65, -dist + 0.8);
        else if (axis === 'west') rib.position.set(-dist + 0.8, y + 0.65, 0);
        else rib.position.set(dist - 0.8, y + 0.65, 0);
        group.add(rib);
      }

      const seatSpacing = 1.36;
      const count = Math.floor((length - 4) / seatSpacing);
      for (let i = 0; i < count; i++) {
        const offset = -length / 2 + 2 + i * seatSpacing + (Math.random() - 0.5) * 0.25;
        if (i % 19 === 0) continue;
        if (axis === 'north' && t < 3 && Math.abs(offset) < 3.4) continue;

        const cheering = Math.random() < 0.24;
        if (axis === 'north') {
          seatPositions.push({ x: offset, y: y + 0.85, z: -dist, rotY: 0, cheering });
        } else if (axis === 'south') {
          seatPositions.push({ x: offset, y: y + 0.85, z: dist, rotY: Math.PI, cheering });
        } else if (axis === 'west') {
          seatPositions.push({ x: -dist, y: y + 0.85, z: offset, rotY: Math.PI / 2, cheering });
        } else {
          seatPositions.push({ x: dist, y: y + 0.85, z: offset, rotY: -Math.PI / 2, cheering });
        }
      }
    }

    if (withRoof) {
      const topY = 0.8 + tiers * stepHeight + 5.2;
      const topDist = startDist + (tiers * stepDepth) / 2;
      const isNS = axis === 'north' || axis === 'south';
      const roofW = isNS ? length + 12 : tiers * stepDepth + 7;
      const roofD = isNS ? tiers * stepDepth + 7 : length + 12;
      const roofGeo = new THREE.BoxGeometry(roofW, 0.9, roofD);
      const fascGeo = new THREE.BoxGeometry(isNS ? length + 12 : 0.45, 0.48, isNS ? 0.45 : length + 12);
      const colGeo = new THREE.CylinderGeometry(0.42, 0.54, topY, 8);
      disposables.push(roofGeo, fascGeo, colGeo);

      const roofMesh = new THREE.Mesh(roofGeo, roofMat);
      const fascMesh = new THREE.Mesh(fascGeo, trimMat);

      if (axis === 'north') {
        roofMesh.position.set(0, topY, -topDist);
        roofMesh.rotation.x = 0.14;
        fascMesh.position.set(0, topY - 0.8, -(startDist - 1.5));
      } else if (axis === 'west') {
        roofMesh.position.set(-topDist, topY, 0);
        roofMesh.rotation.z = -0.14;
        fascMesh.position.set(-(startDist - 1.5), topY - 0.8, 0);
      } else if (axis === 'east') {
        roofMesh.position.set(topDist, topY, 0);
        roofMesh.rotation.z = 0.14;
        fascMesh.position.set(startDist - 1.5, topY - 0.8, 0);
      }
      group.add(roofMesh, fascMesh);

      // Structural steel support columns along outer stand rim
      for (let c = -length / 2 + 8; c <= length / 2 - 8; c += 24) {
        const col = new THREE.Mesh(colGeo, steelMat);
        if (axis === 'north') col.position.set(c, topY / 2, -(startDist + tiers * stepDepth));
        else if (axis === 'west') col.position.set(-(startDist + tiers * stepDepth), topY / 2, c);
        else if (axis === 'east') col.position.set(startDist + tiers * stepDepth, topY / 2, c);
        group.add(col);
      }
    }
  };

  buildStandSide(126, 15, 43, 'north', true);
  buildStandSide(88, 14, 61, 'west', true);
  buildStandSide(88, 14, 61, 'east', true);
  // Keep south stand recessed behind TV broadcast gantry so camera never clips stands
  buildStandSide(126, 6, 56, 'south', false);

  // Corner connecting walls & upper corner seating blocks bridging NW & NE corners seamlessly
  const cornerBlockGeo = new THREE.BoxGeometry(22, 16, 22);
  disposables.push(cornerBlockGeo);
  [
    [-70, 8, -51],
    [70, 8, -51],
  ].forEach(([cx, cy, cz]) => {
    const corner = new THREE.Mesh(cornerBlockGeo, concreteMat);
    corner.position.set(cx, cy, cz);
    corner.rotation.y = Math.PI / 4;
    group.add(corner);
  });

  // 6. Detailed Instanced Spectators (Torsos + Heads + Raised Cheering Arms & Scarves)
  const crowdCount = seatPositions.length;
  const torsoGeo = new THREE.CylinderGeometry(0.24, 0.19, 0.64, 7);
  const headGeo = new THREE.SphereGeometry(0.16, 8, 8);
  const scarfGeo = new THREE.BoxGeometry(0.78, 0.12, 0.08);
  const torsoMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.05 });
  const headMat = new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0.02 });
  const scarfMat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  disposables.push(torsoGeo, headGeo, scarfGeo, torsoMat, headMat, scarfMat);

  const crowdTorsos = new THREE.InstancedMesh(torsoGeo, torsoMat, crowdCount);
  const crowdHeads = new THREE.InstancedMesh(headGeo, headMat, crowdCount);
  const cheeringFans = seatPositions.filter((s) => s.cheering);
  const crowdScarves = new THREE.InstancedMesh(scarfGeo, scarfMat, cheeringFans.length);
  crowdTorsos.frustumCulled = false;
  crowdHeads.frustumCulled = false;
  crowdScarves.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = [
    0xf8fafc,
    0xf8fafc,
    0x00529f,
    0xa50044,
    0x004d98,
    0x1e293b,
    0x334155,
    0xfacc15,
  ];
  const skinTones = [0xf2c29b, 0xe0ac82, 0xc68b59, 0x8d5524];

  let scarfIdx = 0;
  for (let i = 0; i < crowdCount; i++) {
    const s = seatPositions[i];
    const scaleVar = 0.88 + Math.random() * 0.24;
    dummy.position.set(s.x, s.y, s.z);
    dummy.rotation.set(0, s.rotY + (Math.random() - 0.5) * 0.25, 0);
    dummy.scale.set(scaleVar, scaleVar, scaleVar);
    dummy.updateMatrix();
    crowdTorsos.setMatrixAt(i, dummy.matrix);

    dummy.position.set(s.x, s.y + 0.47 * scaleVar, s.z);
    dummy.updateMatrix();
    crowdHeads.setMatrixAt(i, dummy.matrix);

    const shirtHex = palette[Math.floor(Math.random() * palette.length)];
    color.setHex(shirtHex);
    crowdTorsos.setColorAt(i, color);
    color.setHex(skinTones[Math.floor(Math.random() * skinTones.length)]);
    crowdHeads.setColorAt(i, color);

    if (s.cheering && scarfIdx < cheeringFans.length) {
      dummy.position.set(s.x, s.y + 0.74 * scaleVar, s.z);
      dummy.rotation.set(0, s.rotY, (Math.random() - 0.5) * 0.22);
      dummy.updateMatrix();
      crowdScarves.setMatrixAt(scarfIdx, dummy.matrix);
      color.setHex(Math.random() > 0.5 ? 0x00a3ff : 0xfacc15);
      crowdScarves.setColorAt(scarfIdx, color);
      scarfIdx++;
    }
  }
  crowdTorsos.instanceMatrix.needsUpdate = true;
  crowdHeads.instanceMatrix.needsUpdate = true;
  crowdScarves.instanceMatrix.needsUpdate = true;
  if (crowdTorsos.instanceColor) crowdTorsos.instanceColor.needsUpdate = true;
  if (crowdHeads.instanceColor) crowdHeads.instanceColor.needsUpdate = true;
  if (crowdScarves.instanceColor) crowdScarves.instanceColor.needsUpdate = true;
  crowdTorsos.computeBoundingSphere();
  crowdHeads.computeBoundingSphere();
  crowdScarves.computeBoundingSphere();
  group.add(crowdTorsos, crowdHeads, crowdScarves);

  // 7. Four Corner Stadium Floodlight Towers + Soft Light Cones
  const towerGeo = new THREE.CylinderGeometry(0.65, 1.1, 35, 10);
  const headBankGeo = new THREE.BoxGeometry(8.8, 4.2, 1.2);
  const lampPanelGeo = new THREE.PlaneGeometry(7.8, 3.4);
  const coneGeo = new THREE.ConeGeometry(16, 44, 16, 1, true);
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.7 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xf6faff });
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xcce4ff,
    transparent: true,
    opacity: 0.032,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(towerGeo, headBankGeo, lampPanelGeo, coneGeo, towerMat, lampMat, coneMat);

  [
    [-68, -46],
    [68, -46],
    [-68, 56],
    [68, 56],
  ].forEach(([tx, tz]) => {
    const tower = new THREE.Mesh(towerGeo, towerMat);
    tower.position.set(tx, 17.5, tz);
    group.add(tower);

    const bank = new THREE.Mesh(headBankGeo, towerMat);
    bank.position.set(tx, 35, tz);
    bank.lookAt(0, 0, 0);
    group.add(bank);

    const panel = new THREE.Mesh(lampPanelGeo, lampMat);
    panel.position.set(0, 0, 0.65);
    bank.add(panel);

    const beam = new THREE.Mesh(coneGeo, coneMat);
    beam.position.set(0, 0, 22);
    beam.rotation.x = -Math.PI / 2;
    bank.add(beam);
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

  // 9. 3D Rain Particles if Mestalla Rain
  let rainLines: THREE.LineSegments | null = null;
  let rainPositions: Float32Array | null = null;
  const rainCount = 900;
  if (stadium.weather === 'rain_night') {
    const rainGeo = new THREE.BufferGeometry();
    rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 130;
      const ry = Math.random() * 28;
      const rz = (Math.random() - 0.5) * 90;
      rainPositions[i * 6] = rx;
      rainPositions[i * 6 + 1] = ry;
      rainPositions[i * 6 + 2] = rz;
      rainPositions[i * 6 + 3] = rx - 0.12;
      rainPositions[i * 6 + 4] = ry - 0.9;
      rainPositions[i * 6 + 5] = rz + 0.08;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xb9c8de,
      transparent: true,
      opacity: 0.35,
    });
    disposables.push(rainGeo, rainMat);
    rainLines = new THREE.LineSegments(rainGeo, rainMat);
    group.add(rainLines);
  }

  scene.add(group);

  const update = (
    dt: number,
    elapsed: number,
    leftNetRipple: number,
    rightNetRipple: number,
    crowdExcitement: number
  ) => {
    netMeshes.left.scale.x = 1 + leftNetRipple * 0.28 * Math.sin(elapsed * 26);
    netMeshes.right.scale.x = 1 + rightNetRipple * 0.28 * Math.sin(elapsed * 26);

    flagCloths.forEach((cloth, idx) => {
      cloth.rotation.y = Math.sin(elapsed * 4.5 + idx) * 0.22;
    });

    if (crowdExcitement > 0.02) {
      const bounce = Math.abs(Math.sin(elapsed * 9)) * 0.38 * crowdExcitement;
      crowdTorsos.position.y = bounce;
      crowdHeads.position.y = bounce;
      crowdScarves.position.y = bounce * 1.38;
    } else {
      crowdTorsos.position.y = 0;
      crowdHeads.position.y = 0;
      crowdScarves.position.y = 0;
    }

    if (rainLines && rainPositions) {
      for (let i = 0; i < rainCount; i++) {
        const idx = i * 6;
        rainPositions[idx + 1] -= 26 * dt;
        rainPositions[idx + 4] -= 26 * dt;
        if (rainPositions[idx + 4] < 0) {
          const rx = (Math.random() - 0.5) * 130;
          const ry = 24 + Math.random() * 6;
          const rz = (Math.random() - 0.5) * 90;
          rainPositions[idx] = rx;
          rainPositions[idx + 1] = ry;
          rainPositions[idx + 2] = rz;
          rainPositions[idx + 3] = rx - 0.12;
          rainPositions[idx + 4] = ry - 0.9;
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
    update,
    dispose: () => {
      scene.remove(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}
