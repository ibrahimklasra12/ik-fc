import * as THREE from 'three';
import { ClubConfig } from '../types/game';
import {
  buildRealisticSidelineHuman,
  SidelineCharacterRig,
} from './sidelineCharacterBuilder';

export const ARRIVAL_ORIGIN_Z = 240;
export const DRESSING_ORIGIN_Z = 340;

export interface PresentationStagesHandle {
  arrivalGroup: THREE.Group;
  dressingGroup: THREE.Group;
  coinGroup: THREE.Group;
  postMatchManagersGroup: THREE.Group;
  updateArrival: (stageElapsed: number, simTime: number) => void;
  updateDressingRoom: (stageElapsed: number, simTime: number) => void;
  updateCoinToss: (stageElapsed: number, winnerIsUser: boolean) => void;
  updatePostMatchManagers: (ceremonyElapsed: number, simTime: number, userWon: boolean, isDraw: boolean) => void;
  setVisibleStage: (mode: 'none' | 'arrival' | 'dressing' | 'coin' | 'post_managers') => void;
  dispose: () => void;
}

function createBusLiveryTexture(club: ClubConfig): THREE.CanvasTexture {
  const w = 1024;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base metallic club coach paint
  ctx.fillStyle = club.colors.homePrimary === '#F8FAFC' ? '#F1F5F9' : club.colors.homePrimary;
  ctx.fillRect(0, 0, w, h);

  // Sleek dark lower skirt
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, h - 54, w, 54);

  // Dynamic diagonal accent stripe in club secondary & accent colors
  ctx.fillStyle = club.colors.homeSecondary;
  ctx.beginPath();
  ctx.moveTo(0, h - 54);
  ctx.lineTo(w * 0.62, h - 130);
  ctx.lineTo(w, h - 105);
  ctx.lineTo(w, h - 54);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = club.colors.homeAccent;
  ctx.fillRect(0, h - 58, w, 6);

  // Panoramic tinted passenger windows
  ctx.fillStyle = '#0B1220';
  ctx.fillRect(58, 34, w - 122, 118);
  // Subtle sky reflection sheen across windows
  const wGrad = ctx.createLinearGradient(58, 34, w - 64, 152);
  wGrad.addColorStop(0, 'rgba(255,255,255,0.16)');
  wGrad.addColorStop(0.45, 'rgba(255,255,255,0.03)');
  wGrad.addColorStop(0.75, 'rgba(253,230,138,0.14)');
  wGrad.addColorStop(1, 'rgba(255,255,255,0.06)');
  ctx.fillStyle = wGrad;
  ctx.fillRect(58, 34, w - 122, 118);

  // Window pillars
  ctx.fillStyle = '#1E293B';
  for (let x = 180; x < w - 110; x += 126) {
    ctx.fillRect(x, 34, 8, 118);
  }

  // Bold club identity lettering
  const textColor =
    club.colors.homePrimary === '#F8FAFC' || club.colors.homePrimary === '#FFFFFF'
      ? '#0F172A'
      : '#FFFFFF';
  ctx.fillStyle = textColor;
  ctx.font = 'italic 900 44px Arial, sans-serif';
  ctx.fillText(club.name.toUpperCase(), 76, 218);

  ctx.fillStyle = club.colors.homeAccent;
  ctx.font = '700 20px Arial, sans-serif';
  ctx.fillText(`IKFC 2027 OFFICIAL TEAM COACH • ${club.shortCode}`, 78, 248);

  // Front crest badge box
  ctx.fillStyle = club.colors.homeSecondary;
  ctx.fillRect(w - 148, 174, 88, 72);
  ctx.strokeStyle = club.colors.homeAccent;
  ctx.lineWidth = 4;
  ctx.strokeRect(w - 148, 174, 88, 72);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 26px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(club.shortCode, w - 104, 218);
  ctx.textAlign = 'left';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTacticsBoardTexture(club: ClubConfig): THREE.CanvasTexture {
  const w = 512;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, w, h);

  // Subtle green pitch diagram
  ctx.fillStyle = '#14532D';
  ctx.fillRect(24, 38, w - 48, h - 62);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(36, 48, w - 72, h - 82);
  ctx.beginPath();
  ctx.moveTo(w / 2, 48);
  ctx.lineTo(w / 2, h - 34);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, h / 2 + 7, 36, 0, Math.PI * 2);
  ctx.stroke();

  // Header
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 18px Arial, sans-serif';
  ctx.fillText(`${club.shortCode} MATCH PLAN • ${club.defaultFormation}`, 26, 26);

  // Formation dots & tactical arrows
  const nodes = [
    [66, 168],
    [136, 98], [136, 146], [136, 192], [136, 240],
    [224, 128], [224, 208],
    [310, 92], [310, 168], [310, 244],
    [392, 168],
  ];
  nodes.forEach(([nx, ny], idx) => {
    ctx.fillStyle = idx === 0 ? '#FACC15' : club.colors.homePrimary;
    ctx.beginPath();
    ctx.arc(nx, ny, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // Pressing arrows
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 4]);
  [
    [318, 92, 396, 112],
    [318, 244, 396, 224],
    [398, 168, 456, 168],
  ].forEach(([x1, y1, x2, y2]) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createJerseyLockerTexture(club: ClubConfig, num: number): THREE.CanvasTexture {
  const w = 128;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = club.colors.homePrimary;
  ctx.fillRect(0, 0, w, h);

  if (club.kitPattern === 'vertical_stripes') {
    ctx.fillStyle = club.colors.homeSecondary;
    for (let x = 16; x < w; x += 32) {
      ctx.fillRect(x, 0, 14, h);
    }
  } else if (club.kitPattern === 'center_stripe') {
    ctx.fillStyle = club.colors.homeSecondary;
    ctx.fillRect(46, 0, 36, h);
  } else {
    ctx.fillStyle = club.colors.homeSecondary;
    ctx.fillRect(0, 0, w, 18);
    ctx.fillRect(0, h - 14, w, 14);
  }

  ctx.fillStyle = club.colors.homeText;
  ctx.font = '900 54px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(num), w / 2, 102);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCoinFaceTexture(label: string, accent: string, bg: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 128, 110, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = '900 54px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 120);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 20px Arial, sans-serif';
  ctx.fillText('IKFC 2027', 128, 168);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildTeamCoachMesh(
  club: ClubConfig,
  maxAnisotropy: number,
  disposables: { dispose: () => void }[]
): { group: THREE.Group; wheels: THREE.Mesh[] } {
  const group = new THREE.Group();
  const liveryTex = createBusLiveryTexture(club);
  liveryTex.anisotropy = maxAnisotropy;
  disposables.push(liveryTex);

  const sideMat = new THREE.MeshStandardMaterial({
    map: liveryTex,
    roughness: 0.28,
    metalness: 0.32,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: club.colors.homePrimary,
    roughness: 0.34,
    metalness: 0.22,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0b1220,
    roughness: 0.12,
    metalness: 0.85,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.65,
    metalness: 0.2,
  });
  disposables.push(sideMat, roofMat, glassMat, trimMat);

  const bodyGeo = new THREE.BoxGeometry(10.8, 3.0, 2.55);
  disposables.push(bodyGeo);
  const body = new THREE.Mesh(bodyGeo, [
    glassMat, // +X front windshield
    roofMat,  // -X rear
    roofMat,  // +Y roof
    trimMat,  // -Y under
    sideMat,  // +Z side
    sideMat,  // -Z side
  ]);
  body.position.y = 2.02;
  body.castShadow = true;
  group.add(body);

  // Roof AC pods
  const acGeo = new THREE.BoxGeometry(1.8, 0.28, 1.5);
  disposables.push(acGeo);
  [-2.2, 2.2].forEach((ax) => {
    const ac = new THREE.Mesh(acGeo, trimMat);
    ac.position.set(ax, 3.64, 0);
    group.add(ac);
  });

  // Glowing LED Headlights & Red Taillights
  const headGeo = new THREE.BoxGeometry(0.12, 0.24, 0.48);
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  disposables.push(headGeo, headMat, tailMat);
  [-0.86, 0.86].forEach((zOff) => {
    const hl = new THREE.Mesh(headGeo, headMat);
    hl.position.set(5.42, 1.05, zOff);
    group.add(hl);
    const tl = new THREE.Mesh(headGeo, tailMat);
    tl.position.set(-5.42, 1.12, zOff);
    group.add(tl);
  });

  // 6 Rotating coach wheels
  const wheelGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.34, 18);
  wheelGeo.rotateX(Math.PI / 2);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
  disposables.push(wheelGeo, wheelMat);
  const wheels: THREE.Mesh[] = [];
  [-3.6, -2.3, 3.2].forEach((wx) => {
    [-1.24, 1.24].forEach((wz) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, 0.52, wz);
      group.add(w);
      wheels.push(w);
    });
  });

  return { group, wheels };
}

function animateWalkPose(rig: SidelineCharacterRig, phase: number, walking: boolean) {
  const amp = walking ? 0.52 : 0.03;
  rig.leftLeg.rotation.x = Math.sin(phase) * amp;
  rig.rightLeg.rotation.x = -Math.sin(phase) * amp;
  rig.leftKnee.rotation.x = walking ? Math.max(0, -Math.sin(phase)) * 0.42 : 0.02;
  rig.rightKnee.rotation.x = walking ? Math.max(0, Math.sin(phase)) * 0.42 : 0.02;
  rig.leftArm.rotation.x = -Math.sin(phase) * amp * 0.65;
  rig.rightArm.rotation.x = Math.sin(phase) * amp * 0.65;
  rig.leftForeArm.rotation.x = walking ? -0.22 : -0.08;
  rig.rightForeArm.rotation.x = walking ? -0.22 : -0.08;
  rig.torso.rotation.x = walking ? 0.06 : 0;
  rig.hipGroup.position.y = 0.87 + (walking ? Math.abs(Math.cos(phase)) * 0.03 : 0);
}

export function createPresentationStages(
  scene: THREE.Scene,
  userClub: ClubConfig,
  aiClub: ClubConfig,
  maxAnisotropy: number,
  includePreMatchDioramas = false
): PresentationStagesHandle {
  const disposables: { dispose: () => void }[] = [];
  const rigs: SidelineCharacterRig[] = [];

  // Empty lightweight stubs when pre-match exterior/dressing dioramas are skipped
  const arrivalGroup = new THREE.Group();
  arrivalGroup.position.set(0, 0, ARRIVAL_ORIGIN_Z);
  arrivalGroup.visible = false;
  const dressingGroup = new THREE.Group();
  dressingGroup.position.set(0, 0, DRESSING_ORIGIN_Z);
  dressingGroup.visible = false;

  const stewardRigs: SidelineCharacterRig[] = [];
  const arrivalWalkers: { rig: SidelineCharacterRig; team: 'home' | 'away'; idx: number }[] = [];
  const seatedRigs: SidelineCharacterRig[] = [];
  let homeBus: { group: THREE.Group; wheels: THREE.Mesh[] } | null = null;
  let awayBus: { group: THREE.Group; wheels: THREE.Mesh[] } | null = null;
  let drCaptain: SidelineCharacterRig | null = null;

  if (includePreMatchDioramas) {
    scene.add(arrivalGroup);
    scene.add(dressingGroup);

  const roadGeo = new THREE.PlaneGeometry(70, 26);
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x161b26,
    roughness: 0.34,
    metalness: 0.25,
  });
  const road = new THREE.Mesh(roadGeo, roadMat);
  road.rotation.x = -Math.PI / 2;
  road.receiveShadow = true;
  arrivalGroup.add(road);

  const plazaGeo = new THREE.PlaneGeometry(70, 18);
  const plazaMat = new THREE.MeshStandardMaterial({
    color: 0x262e3e,
    roughness: 0.68,
  });
  const plaza = new THREE.Mesh(plazaGeo, plazaMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, 0.02, -14);
  arrivalGroup.add(plaza);

  // Red VIP carpet leading from bus curb into the glowing players' entrance
  const carpetGeo = new THREE.PlaneGeometry(4.4, 15.5);
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.82 });
  const carpet = new THREE.Mesh(carpetGeo, carpetMat);
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.set(0, 0.04, -9.2);
  arrivalGroup.add(carpet);

  // Monumental exterior stadium facade & illuminated entrance canopy
  const facadeGeo = new THREE.BoxGeometry(62, 18, 4);
  const facadeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.35,
    metalness: 0.55,
  });
  const facade = new THREE.Mesh(facadeGeo, facadeMat);
  facade.position.set(0, 9, -22);
  arrivalGroup.add(facade);

  const archGlowGeo = new THREE.BoxGeometry(14, 0.45, 5.5);
  const archGlowMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  const canopy = new THREE.Mesh(archGlowGeo, archGlowMat);
  canopy.position.set(0, 5.2, -18.5);
  arrivalGroup.add(canopy);

  const doorGlowGeo = new THREE.PlaneGeometry(8.5, 4.8);
  const doorGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const doorGlow = new THREE.Mesh(doorGlowGeo, doorGlowMat);
  doorGlow.position.set(0, 2.4, -19.9);
  arrivalGroup.add(doorGlow);

  // Exterior floodlight architectural pillars
  const pillarGeo = new THREE.BoxGeometry(0.9, 17.5, 1.2);
  const pillarLightGeo = new THREE.BoxGeometry(0.28, 16.5, 0.28);
  const pillarLightMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  disposables.push(
    roadGeo, roadMat, plazaGeo, plazaMat, carpetGeo, carpetMat,
    facadeGeo, facadeMat, archGlowGeo, archGlowMat, doorGlowGeo, doorGlowMat,
    pillarGeo, pillarLightGeo, pillarLightMat
  );
  [-24, -16, -8, 8, 16, 24].forEach((px) => {
    const pil = new THREE.Mesh(pillarGeo, facadeMat);
    pil.position.set(px, 8.75, -19.8);
    arrivalGroup.add(pil);
    const strip = new THREE.Mesh(pillarLightGeo, pillarLightMat);
    strip.position.set(px, 8.75, -19.1);
    arrivalGroup.add(strip);
  });

  // Security barrier stanchions flanking the red carpet
  const postGeo = new THREE.CylinderGeometry(0.06, 0.08, 1.0, 8);
  const postMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.25 });
  disposables.push(postGeo, postMat);
  for (let i = 0; i < 5; i++) {
    const pz = -4 - i * 3.1;
    [-2.5, 2.5].forEach((px) => {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(px, 0.5, pz);
      arrivalGroup.add(post);
    });
  }

  // Dedicated exterior lighting
  const arrHemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 1.05);
  const arrKey = new THREE.DirectionalLight(0xffdca0, 2.2);
  arrKey.position.set(14, 18, 22);
  const arrCanopyLight = new THREE.PointLight(0xfde68a, 3.2, 26);
  arrCanopyLight.position.set(0, 4.8, -14);
  arrivalGroup.add(arrHemi, arrKey, arrCanopyLight);

  // Two authentic club team buses
  const builtHomeBus = buildTeamCoachMesh(userClub, maxAnisotropy, disposables);
  const builtAwayBus = buildTeamCoachMesh(aiClub, maxAnisotropy, disposables);
  homeBus = builtHomeBus;
  awayBus = builtAwayBus;
  builtHomeBus.group.position.set(-14, 0, 1.2);
  builtAwayBus.group.position.set(20, 0, 6.2);
  builtAwayBus.group.rotation.y = Math.PI;
  arrivalGroup.add(builtHomeBus.group, builtAwayBus.group);

  // 6 Realistic Security / Steward staff lining the arrival carpet
  const stewardSpots: [number, number, number][] = [
    [-3.6, -4.8, Math.PI * 0.4],
    [3.6, -4.8, -Math.PI * 0.4],
    [-3.6, -10.0, Math.PI * 0.45],
    [3.6, -10.0, -Math.PI * 0.45],
    [-3.6, -15.5, Math.PI * 0.3],
    [3.6, -15.5, -Math.PI * 0.3],
  ];
  stewardSpots.forEach(([sx, sz, syaw], i) => {
    const sRig = buildRealisticSidelineHuman({
      role: 'steward',
      seed: 700 + i * 31,
      shirtPrimary: '#FACC15',
      shirtSecondary: '#0F172A',
      pantsColor: '#111827',
      maxAnisotropy,
    });
    sRig.root.position.set(sx, 0, sz);
    sRig.root.rotation.y = syaw;
    sRig.setExpression('focused');
    arrivalGroup.add(sRig.root);
    stewardRigs.push(sRig);
    rigs.push(sRig);
  });

  // Walking players emerging from both team buses toward the stadium doors
  for (let i = 0; i < 4; i++) {
    const hRig = buildRealisticSidelineHuman({
      role: 'sub_bench',
      seed: 810 + i * 19,
      shirtPrimary: userClub.colors.homePrimary,
      shirtSecondary: userClub.colors.homeSecondary,
      accentColor: userClub.colors.homeAccent,
      pantsColor: userClub.colors.homeShorts,
      clubCode: userClub.shortCode,
      maxAnisotropy,
    });
    hRig.setExpression('focused');
    arrivalGroup.add(hRig.root);
    arrivalWalkers.push({ rig: hRig, team: 'home', idx: i });
    rigs.push(hRig);

    const aRig = buildRealisticSidelineHuman({
      role: 'sub_bench',
      seed: 910 + i * 23,
      shirtPrimary: aiClub.colors.homePrimary,
      shirtSecondary: aiClub.colors.homeSecondary,
      accentColor: aiClub.colors.homeAccent,
      pantsColor: aiClub.colors.homeShorts,
      clubCode: aiClub.shortCode,
      maxAnisotropy,
    });
    aRig.setExpression('focused');
    arrivalGroup.add(aRig.root);
    arrivalWalkers.push({ rig: aRig, team: 'away', idx: i });
    rigs.push(aRig);
  }

  // =========================================================================
  // SCENE 2: DRESSING ROOM INTERIOR (Lockers + Boots + Jerseys + Pep-Talk)
  // =========================================================================

  const drFloorGeo = new THREE.PlaneGeometry(14, 10);
  const drFloorMat = new THREE.MeshStandardMaterial({ color: 0x1f2633, roughness: 0.42, metalness: 0.12 });
  const drFloor = new THREE.Mesh(drFloorGeo, drFloorMat);
  drFloor.rotation.x = -Math.PI / 2;
  dressingGroup.add(drFloor);

  const drWallMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const backWallGeo = new THREE.BoxGeometry(14, 4.4, 0.3);
  const backWall = new THREE.Mesh(backWallGeo, drWallMat);
  backWall.position.set(0, 2.2, -4.8);
  dressingGroup.add(backWall);

  const accentStripGeo = new THREE.BoxGeometry(13.8, 0.28, 0.34);
  const accentStripMat = new THREE.MeshBasicMaterial({ color: userClub.colors.homeSecondary });
  const accentStrip = new THREE.Mesh(accentStripGeo, accentStripMat);
  accentStrip.position.set(0, 3.65, -4.75);
  dressingGroup.add(accentStrip);

  const ceilGeo = new THREE.BoxGeometry(14, 0.2, 10);
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x0b0f1a, roughness: 0.9 });
  const ceiling = new THREE.Mesh(ceilGeo, ceilMat);
  ceiling.position.set(0, 4.4, 0);
  dressingGroup.add(ceiling);

  const ledGeo = new THREE.BoxGeometry(8.5, 0.08, 0.45);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xfff8e7 });
  const led1 = new THREE.Mesh(ledGeo, ledMat);
  led1.position.set(0, 4.26, -1.5);
  const led2 = new THREE.Mesh(ledGeo, ledMat);
  led2.position.set(0, 4.26, 2.0);
  dressingGroup.add(led1, led2);

  // Tactics whiteboard on center wall
  const boardTex = createTacticsBoardTexture(userClub);
  boardTex.anisotropy = maxAnisotropy;
  const boardGeo = new THREE.PlaneGeometry(3.2, 2.0);
  const boardMat = new THREE.MeshBasicMaterial({ map: boardTex });
  const board = new THREE.Mesh(boardGeo, boardMat);
  board.position.set(0, 2.1, -4.6);
  dressingGroup.add(board);

  // Oak lockers & hanging authentic jerseys + boots on bench plinth
  const lockerMat = new THREE.MeshStandardMaterial({ color: 0x2e2620, roughness: 0.65 });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x3f3228, roughness: 0.58 });
  const lockerBackGeo = new THREE.BoxGeometry(1.15, 2.4, 0.55);
  const benchGeo = new THREE.BoxGeometry(1.15, 0.46, 0.65);
  const jerseyPlaneGeo = new THREE.PlaneGeometry(0.68, 0.85);
  const bootGeo = new THREE.BoxGeometry(0.14, 0.09, 0.29);
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35, metalness: 0.2 });

  disposables.push(
    drFloorGeo, drFloorMat, drWallMat, backWallGeo, accentStripGeo, accentStripMat,
    ceilGeo, ceilMat, ledGeo, ledMat, boardTex, boardGeo, boardMat,
    lockerMat, benchMat, lockerBackGeo, benchGeo, jerseyPlaneGeo, bootGeo, bootMat
  );

  const lockerXs = [-5.4, -4.05, -2.7, 2.7, 4.05, 5.4];
  const shirtNums = [1, 4, 7, 8, 9, 10];
  lockerXs.forEach((lx, i) => {
    const lk = new THREE.Mesh(lockerBackGeo, lockerMat);
    lk.position.set(lx, 1.2, -4.35);
    dressingGroup.add(lk);

    const bench = new THREE.Mesh(benchGeo, benchMat);
    bench.position.set(lx, 0.23, -3.78);
    dressingGroup.add(bench);

    const jTex = createJerseyLockerTexture(userClub, shirtNums[i]);
    const jMat = new THREE.MeshStandardMaterial({ map: jTex, roughness: 0.82 });
    disposables.push(jTex, jMat);
    const jMesh = new THREE.Mesh(jerseyPlaneGeo, jMat);
    jMesh.position.set(lx, 1.55, -4.04);
    dressingGroup.add(jMesh);

    // Pair of football boots neatly beneath the locker bench
    const b1 = new THREE.Mesh(bootGeo, bootMat);
    b1.position.set(lx - 0.14, 0.045, -3.32);
    const b2 = new THREE.Mesh(bootGeo, bootMat);
    b2.position.set(lx + 0.14, 0.045, -3.32);
    dressingGroup.add(b1, b2);
  });

  // Central equipment bench + match footballs
  const centerTableGeo = new THREE.BoxGeometry(3.2, 0.56, 1.2);
  const centerTable = new THREE.Mesh(centerTableGeo, benchMat);
  centerTable.position.set(0, 0.28, -0.4);
  const ballGeo = new THREE.SphereGeometry(0.14, 14, 12);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  disposables.push(centerTableGeo, ballGeo, ballMat);
  dressingGroup.add(centerTable);
  [-0.9, 0.0, 0.9].forEach((bx) => {
    const bm = new THREE.Mesh(ballGeo, ballMat);
    bm.position.set(bx, 0.7, -0.4);
    dressingGroup.add(bm);
  });

  // Dedicated warm locker-room lighting
  const drHemi = new THREE.HemisphereLight(0xfef3c7, 0x1e293b, 1.25);
  const drKey = new THREE.PointLight(0xffefc7, 3.6, 18);
  drKey.position.set(0, 3.7, -1.0);
  const drFill = new THREE.PointLight(0x93c5fd, 1.8, 16);
  drFill.position.set(-4.2, 3.1, 2.2);
  dressingGroup.add(drHemi, drKey, drFill);

  // 6 Seated players preparing before kickoff in authentic club jerseys
  lockerXs.forEach((lx, i) => {
    const rig = buildRealisticSidelineHuman({
      role: 'sub_bench',
      seed: 1200 + i * 29,
      shirtPrimary: userClub.colors.homePrimary,
      shirtSecondary: userClub.colors.homeSecondary,
      accentColor: userClub.colors.homeAccent,
      pantsColor: userClub.colors.homeShorts,
      clubCode: userClub.shortCode,
      seated: true,
      seatHeight: 0.46,
      maxAnisotropy,
    });
    rig.root.position.set(lx, 0, -3.72);
    rig.root.rotation.y = lx < 0 ? 0.25 : -0.25;
    rig.setExpression('focused');
    dressingGroup.add(rig.root);
    seatedRigs.push(rig);
    rigs.push(rig);
  });

  // Standing Captain motivating the squad
  const builtDrCaptain = buildRealisticSidelineHuman({
    role: 'sub_bench',
    seed: 1499,
    shirtPrimary: userClub.colors.homePrimary,
    shirtSecondary: userClub.colors.homeSecondary,
    accentColor: '#FACC15',
    pantsColor: userClub.colors.homeShorts,
    clubCode: userClub.shortCode,
    heightScale: 1.06,
    buildScale: 1.04,
    maxAnisotropy,
  });
  drCaptain = builtDrCaptain;
  builtDrCaptain.root.position.set(0, 0, -2.5);
  builtDrCaptain.root.rotation.y = 0;
  builtDrCaptain.setExpression('roar');
  dressingGroup.add(builtDrCaptain.root);
  rigs.push(builtDrCaptain);
  }

  // =========================================================================
  // SCENE 3: ANIMATED 3D TOSS COIN (Center Spot)
  // =========================================================================
  const coinGroup = new THREE.Group();
  coinGroup.visible = false;
  scene.add(coinGroup);

  const coinFaceA = createCoinFaceTexture(userClub.shortCode, '#FACC15', '#0F172A');
  const coinFaceB = createCoinFaceTexture(aiClub.shortCode, '#F8FAFC', '#1E293B');
  const coinEdgeMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.92, roughness: 0.22 });
  const coinMatA = new THREE.MeshStandardMaterial({ map: coinFaceA, metalness: 0.72, roughness: 0.28 });
  const coinMatB = new THREE.MeshStandardMaterial({ map: coinFaceB, metalness: 0.72, roughness: 0.28 });
  const coinGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.025, 28);
  const coinMesh = new THREE.Mesh(coinGeo, [coinEdgeMat, coinMatA, coinMatB]);
  coinMesh.position.set(0, 1.35, 0);
  coinGroup.add(coinMesh);
  disposables.push(coinFaceA, coinFaceB, coinEdgeMat, coinMatA, coinMatB, coinGeo);

  // =========================================================================
  // SCENE 4: POST-MATCH MANAGER HANDSHAKE ACTORS
  // =========================================================================
  const postMatchManagersGroup = new THREE.Group();
  postMatchManagersGroup.visible = false;
  scene.add(postMatchManagersGroup);

  const pmHomeMgr = buildRealisticSidelineHuman({
    role: 'manager',
    seed: 2101,
    shirtPrimary: userClub.colors.coachColor,
    shirtSecondary: userClub.colors.homeSecondary,
    accentColor: userClub.colors.homeAccent,
    clubCode: userClub.shortCode,
    managerName: userClub.manager,
    maxAnisotropy,
  });
  const pmAwayMgr = buildRealisticSidelineHuman({
    role: 'manager',
    seed: 2202,
    shirtPrimary: aiClub.colors.coachColor,
    shirtSecondary: aiClub.colors.homeSecondary,
    accentColor: aiClub.colors.homeAccent,
    clubCode: aiClub.shortCode,
    managerName: aiClub.manager,
    maxAnisotropy,
  });
  postMatchManagersGroup.add(pmHomeMgr.root, pmAwayMgr.root);
  rigs.push(pmHomeMgr, pmAwayMgr);

  const setVisibleStage = (mode: 'none' | 'arrival' | 'dressing' | 'coin' | 'post_managers') => {
    arrivalGroup.visible = mode === 'arrival';
    dressingGroup.visible = mode === 'dressing';
    coinGroup.visible = mode === 'coin';
    postMatchManagersGroup.visible = mode === 'post_managers';
  };

  const updateArrival = (stageElapsed: number, simTime: number) => {
    if (!homeBus || !awayBus) return;
    // Smooth eased roll-in and brake deceleration for both team buses (0 -> 2.4s)
    const busT = Math.min(1, Math.max(0, stageElapsed / 2.4));
    const ease = 1 - Math.pow(1 - busT, 3);
    const homeBusX = -18 + ease * 11.4; // Stops neatly at x = -6.6
    const awayBusX = 22 - ease * 14.2;  // Stops neatly at x = +7.8
    homeBus.group.position.x = homeBusX;
    awayBus.group.position.x = awayBusX;

    const wheelSpin = ease * 9.5;
    homeBus.wheels.forEach((w) => {
      w.rotation.z = -wheelSpin;
    });
    awayBus.wheels.forEach((w) => {
      w.rotation.z = wheelSpin;
    });

    // Subtle security guard posture & hand signals
    stewardRigs.forEach((s, i) => {
      s.head.rotation.y = Math.sin(simTime * 0.9 + i) * 0.25;
      s.rightArm.rotation.x = -0.18 + Math.sin(simTime * 1.4 + i) * 0.12;
      s.leftArm.rotation.x = -0.12;
    });

    // Players walk out from bus curb along red carpet toward stadium doors
    arrivalWalkers.forEach(({ rig, team, idx }) => {
      const startDelay = 1.65 + idx * 0.38;
      const walkProg = Math.min(1, Math.max(0, (stageElapsed - startDelay) / 3.0));
      const walking = walkProg > 0 && walkProg < 1;
      rig.root.visible = stageElapsed > startDelay - 0.1;
      if (team === 'home') {
        rig.root.position.set(-1.1 - walkProg * 0.1 + (idx % 2) * 0.55, 0, -1.6 - walkProg * 15.8);
      } else {
        rig.root.position.set(0.8 + walkProg * 0.1 - (idx % 2) * 0.55, 0, 2.2 - walkProg * 19.6);
      }
      rig.root.rotation.y = Math.PI;
      animateWalkPose(rig, simTime * 6.4 + idx * 1.3, walking);
    });
  };

  const updateDressingRoom = (_stageElapsed: number, simTime: number) => {
    if (!drCaptain) return;
    seatedRigs.forEach((rig, i) => {
      const t = simTime * 1.8 + i * 1.1;
      rig.torso.rotation.x = 0.08 + Math.sin(t) * 0.04;
      rig.head.rotation.y = Math.sin(simTime * 0.7 + i * 1.4) * 0.22;
      rig.head.rotation.x = i % 2 === 0 ? Math.sin(t * 1.3) * 0.06 : 0.12;
      // Natural prep gestures: leaning elbows, rubbing hands, clapping
      if (i % 3 === 0) {
        rig.leftArm.rotation.x = -0.65;
        rig.rightArm.rotation.x = -0.65;
        rig.leftForeArm.rotation.x = -0.55 + Math.sin(t * 2) * 0.1;
        rig.rightForeArm.rotation.x = -0.55 + Math.sin(t * 2) * 0.1;
      } else {
        rig.leftArm.rotation.x = -0.45 + Math.sin(t) * 0.08;
        rig.rightArm.rotation.x = -0.5 + Math.cos(t) * 0.08;
      }
    });

    // Captain pacing lightly & delivering motivational speech with energetic arms
    drCaptain.root.position.x = Math.sin(simTime * 0.9) * 0.75;
    drCaptain.root.rotation.y = Math.sin(simTime * 0.9) * -0.25;
    drCaptain.torso.rotation.x = 0.08 + Math.sin(simTime * 3.1) * 0.04;
    drCaptain.rightArm.rotation.x = -1.25 + Math.sin(simTime * 4.5) * 0.42;
    drCaptain.leftArm.rotation.x = -0.85 + Math.cos(simTime * 3.8) * 0.35;
    drCaptain.rightForeArm.rotation.x = -0.55;
    drCaptain.leftForeArm.rotation.x = -0.45;
    drCaptain.head.rotation.y = Math.sin(simTime * 1.6) * 0.35;
    drCaptain.setExpression(Math.sin(simTime * 1.7) > 0.25 ? 'roar' : 'focused');
  };

  const updateCoinToss = (stageElapsed: number, winnerIsUser: boolean) => {
    const t = Math.max(0, Math.min(2.2, stageElapsed - 0.55));
    if (stageElapsed < 0.55) {
      coinMesh.position.set(0, 1.28, -0.85);
      coinMesh.rotation.set(Math.PI / 2, 0, 0);
    } else if (t < 1.35) {
      const p = t / 1.35;
      const height = Math.sin(p * Math.PI) * 1.95;
      coinMesh.position.set(0, 1.28 + height, -0.85 * (1 - p));
      coinMesh.rotation.x = p * Math.PI * 10;
      coinMesh.rotation.z = p * Math.PI * 3;
    } else {
      coinMesh.position.set(0, 1.36, 0);
      coinMesh.rotation.set(winnerIsUser ? 0 : Math.PI, stageElapsed * 0.8, 0);
    }
  };

  const updatePostMatchManagers = (
    ceremonyElapsed: number,
    simTime: number,
    userWon: boolean,
    isDraw: boolean
  ) => {
    const walkT = Math.min(1, Math.max(0, ceremonyElapsed / 1.8));
    const ease = 1 - Math.pow(1 - walkT, 2);
    const leftX = -3.4 + ease * 2.55;
    const rightX = 3.4 - ease * 2.55;
    pmHomeMgr.root.position.set(leftX, 0, -6.2);
    pmAwayMgr.root.position.set(rightX, 0, -6.2);
    pmHomeMgr.root.rotation.y = Math.PI / 2;
    pmAwayMgr.root.rotation.y = -Math.PI / 2;

    const walking = walkT < 1;
    animateWalkPose(pmHomeMgr, simTime * 5.6, walking);
    animateWalkPose(pmAwayMgr, simTime * 5.6 + 0.6, walking);

    if (!walking) {
      // Warm handshake & respectful nod between managers
      const reach = Math.sin(Math.min(Math.PI, (ceremonyElapsed - 1.8) * 2.0));
      pmHomeMgr.rightArm.rotation.x = -1.05 * Math.max(0.45, reach);
      pmHomeMgr.rightForeArm.rotation.x = -0.35;
      pmAwayMgr.rightArm.rotation.x = -1.05 * Math.max(0.45, reach);
      pmAwayMgr.rightForeArm.rotation.x = -0.35;
      pmHomeMgr.head.rotation.x = Math.sin(simTime * 3.0) * 0.08;
      pmAwayMgr.head.rotation.x = Math.sin(simTime * 3.0 + 0.5) * 0.08;
      pmHomeMgr.setExpression(isDraw ? 'neutral' : userWon ? 'smile' : 'frustrated');
      pmAwayMgr.setExpression(isDraw ? 'neutral' : userWon ? 'frustrated' : 'smile');
    } else {
      pmHomeMgr.setExpression('neutral');
      pmAwayMgr.setExpression('neutral');
    }
  };

  return {
    arrivalGroup,
    dressingGroup,
    coinGroup,
    postMatchManagersGroup,
    updateArrival,
    updateDressingRoom,
    updateCoinToss,
    updatePostMatchManagers,
    setVisibleStage,
    dispose: () => {
      rigs.forEach((r) => r.dispose());
      disposables.forEach((d) => d.dispose());
      scene.remove(arrivalGroup);
      scene.remove(dressingGroup);
      scene.remove(coinGroup);
      scene.remove(postMatchManagersGroup);
    },
  };
}
