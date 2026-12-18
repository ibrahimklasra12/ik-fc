import * as THREE from 'three';

export interface BallRig {
  group: THREE.Group;
  sphere: THREE.Mesh;
  shadowMesh: THREE.Mesh;
  dispose: () => void;
}

const _rollAxis = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _velXZ = new THREE.Vector3();
const _rotQuat = new THREE.Quaternion();

export const BALL_RADIUS = 0.24;

function createMatchBallTextures(): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rCtx = rCanvas.getContext('2d')!;

  const nCanvas = document.createElement('canvas');
  nCanvas.width = w;
  nCanvas.height = h;
  const nCtx = nCanvas.getContext('2d')!;

  // Clean classic match ball white/pearl polyurethane base
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, w, h);

  rCtx.fillStyle = 'rgb(88, 88, 88)';
  rCtx.fillRect(0, 0, w, h);

  nCtx.fillStyle = 'rgb(128, 128, 255)';
  nCtx.fillRect(0, 0, w, h);

  // Fine pebbled synthetic leather micro-grain
  for (let i = 0; i < 14000; i++) {
    const px = Math.random() * w;
    const py = Math.random() * h;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.035)';
    ctx.fillRect(px, py, 2, 2);

    const nv = Math.random() > 0.5 ? 142 : 114;
    nCtx.fillStyle = `rgb(${nv},${nv},252)`;
    nCtx.fillRect(px, py, 2, 2);
  }

  // Thermally bonded panel seams
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 4;
  rCtx.strokeStyle = 'rgb(210, 210, 210)';
  rCtx.lineWidth = 6;
  nCtx.strokeStyle = 'rgb(90, 90, 235)';
  nCtx.lineWidth = 6;

  for (let x = 0; x < w; x += 128) {
    [ctx, rCtx, nCtx].forEach((c) => {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, h);
      c.stroke();
    });
  }

  // Electric blue, gold & obsidian star/hex aerodynamic panels
  const drawHexPanel = (cx: number, cy: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Inner gold accent outline
    ctx.strokeStyle = '#CFA63A';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Roughness & normal groove around hex seam
    rCtx.strokeStyle = 'rgb(220, 220, 220)';
    rCtx.lineWidth = 6;
    rCtx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) rCtx.moveTo(px, py);
      else rCtx.lineTo(px, py);
    }
    rCtx.closePath();
    rCtx.stroke();

    nCtx.strokeStyle = 'rgb(80, 80, 225)';
    nCtx.lineWidth = 6;
    nCtx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) nCtx.moveTo(px, py);
      else nCtx.lineTo(px, py);
    }
    nCtx.closePath();
    nCtx.stroke();
  };

  const centers = [
    [128, 128],
    [384, 128],
    [640, 128],
    [896, 128],
    [256, 256],
    [512, 256],
    [768, 256],
    [128, 384],
    [384, 384],
    [640, 384],
    [896, 384],
  ];
  centers.forEach(([cx, cy], idx) => {
    drawHexPanel(cx, cy, 48, idx % 2 === 0 ? '#0088E8' : '#0F172A');
  });

  const albedo = new THREE.CanvasTexture(canvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.ClampToEdgeWrapping;

  const normal = new THREE.CanvasTexture(nCanvas);
  normal.wrapS = THREE.RepeatWrapping;
  normal.wrapT = THREE.ClampToEdgeWrapping;

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.ClampToEdgeWrapping;

  return { albedo, normal, roughness };
}

export function createMatchBall(maxAnisotropy = 4): BallRig {
  const group = new THREE.Group();

  const { albedo, normal, roughness } = createMatchBallTextures();
  albedo.anisotropy = maxAnisotropy;
  normal.anisotropy = maxAnisotropy;
  roughness.anisotropy = maxAnisotropy;

  const sphereGeo = new THREE.SphereGeometry(BALL_RADIUS, 32, 24);
  const sphereMat = new THREE.MeshPhysicalMaterial({
    map: albedo,
    normalMap: normal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: roughness,
    roughness: 1.0,
    metalness: 0.05,
    clearcoat: 0.5,
    clearcoatRoughness: 0.22,
  });
  const sphere = new THREE.Mesh(sphereGeo, sphereMat);
  sphere.castShadow = true;
  sphere.receiveShadow = false;
  sphere.position.y = BALL_RADIUS;
  group.add(sphere);

  // Soft ground contact shadow under ball
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 64;
  shadowCanvas.height = 64;
  const sCtx = shadowCanvas.getContext('2d')!;
  const grad = sCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 64, 64);

  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  const shadowGeo = new THREE.PlaneGeometry(0.92, 0.92);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.024;
  group.add(shadowMesh);

  return {
    group,
    sphere,
    shadowMesh,
    dispose: () => {
      sphereGeo.dispose();
      sphereMat.dispose();
      albedo.dispose();
      normal.dispose();
      roughness.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
    },
  };
}

export function updateBallVisual(
  rig: BallRig,
  x: number,
  y: number,
  z: number,
  vx: number,
  vz: number,
  dt: number
) {
  rig.group.position.set(x, 0, z);
  rig.sphere.position.y = BALL_RADIUS + Math.max(0, y);

  // Contact shadow shrinks & softens when ball is high in air
  const heightScale = Math.max(0.38, 1 - y * 0.085);
  rig.shadowMesh.scale.setScalar(heightScale);
  (rig.shadowMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0.15, 0.72 - y * 0.07);

  // Physical rolling & airborne spin
  _velXZ.set(vx, 0, vz);
  const speed = _velXZ.length();
  if (speed > 0.05) {
    _rollAxis.crossVectors(_up, _velXZ).normalize();
    const spinBoost = y > 0.2 ? 1.15 : 1.0;
    const angle = (speed * dt * spinBoost) / BALL_RADIUS;
    _rotQuat.setFromAxisAngle(_rollAxis, angle);
    rig.sphere.quaternion.premultiply(_rotQuat);
  }
}
