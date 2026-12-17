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

function createMatchBallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Clean classic match ball white/silver leather base
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle panel seams
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  for (let x = 0; x < 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  // Electric blue & dark navy aerodynamic panels (classic 2011-12 Finale / IK FC look)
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
    ctx.lineWidth = 2.5;
    ctx.stroke();
  };

  const centers = [
    [64, 64],
    [192, 64],
    [320, 64],
    [448, 64],
    [128, 128],
    [256, 128],
    [384, 128],
    [64, 192],
    [192, 192],
    [320, 192],
    [448, 192],
  ];
  centers.forEach(([cx, cy], idx) => {
    drawHexPanel(cx, cy, 24, idx % 2 === 0 ? '#00A3FF' : '#111827');
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createMatchBall(maxAnisotropy = 4): BallRig {
  const group = new THREE.Group();

  const tex = createMatchBallTexture();
  tex.anisotropy = maxAnisotropy;

  const sphereGeo = new THREE.SphereGeometry(BALL_RADIUS, 24, 24);
  const sphereMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.34,
    metalness: 0.08,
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
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 64, 64);

  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  const shadowGeo = new THREE.PlaneGeometry(0.85, 0.85);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.025;
  group.add(shadowMesh);

  return {
    group,
    sphere,
    shadowMesh,
    dispose: () => {
      sphereGeo.dispose();
      sphereMat.dispose();
      tex.dispose();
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
  const heightScale = Math.max(0.4, 1 - y * 0.09);
  rig.shadowMesh.scale.setScalar(heightScale);
  (rig.shadowMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0.18, 0.7 - y * 0.07);

  // Physical rolling rotation
  _velXZ.set(vx, 0, vz);
  const speed = _velXZ.length();
  if (speed > 0.05) {
    _rollAxis.crossVectors(_up, _velXZ).normalize();
    const angle = (speed * dt) / BALL_RADIUS;
    _rotQuat.setFromAxisAngle(_rollAxis, angle);
    rig.sphere.quaternion.premultiply(_rotQuat);
  }
}
