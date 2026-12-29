import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BALL_RADIUS, createMatchBall } from '../three/ballModel';
import { afterSoftwareDraw, detectSoftwareWebGL } from '../three/rendererSetup';

interface LaunchBallCanvasProps {
  celebrating?: boolean;
  className?: string;
}

export function LaunchBallCanvas({ celebrating = false, className = '' }: LaunchBallCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const celebratingRef = useRef(celebrating);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    celebratingRef.current = celebrating;
  }, [celebrating]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = Math.max(container.clientWidth, 160);
    const height = Math.max(container.clientHeight, 160);
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.9;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 20);
    camera.position.set(0, 0.06, 1.32);
    camera.lookAt(0, 0, 0);

    // Warm golden stadium key light + crisp white rim + subtle midnight sky bounce
    const hemi = new THREE.HemisphereLight(0xfef3c7, 0x0f172a, 0.85);
    scene.add(hemi);

    const goldKey = new THREE.DirectionalLight(0xffdca0, 2.7);
    goldKey.position.set(2.4, 2.2, 2.8);
    scene.add(goldKey);

    const whiteRim = new THREE.DirectionalLight(0xe0f2fe, 1.9);
    whiteRim.position.set(-2.6, 1.2, -1.6);
    scene.add(whiteRim);

    const bottomFill = new THREE.PointLight(0xf59e0b, 1.1, 6);
    bottomFill.position.set(0, -1.4, 1.2);
    scene.add(bottomFill);

    const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const ballRig = createMatchBall(maxAniso);
    // Center sphere cleanly inside container & hide turf contact shadow
    ballRig.shadowMesh.visible = false;
    ballRig.sphere.position.set(0, 0, 0);
    ballRig.group.position.set(0, 0, 0);
    // Slightly scale up so sphere fills the showcase frame elegantly
    ballRig.sphere.scale.setScalar(1.38);
    scene.add(ballRig.group);

    // Subtle golden orbital halo ring rotating around the football
    const haloGeo = new THREE.TorusGeometry(BALL_RADIUS * 1.66, 0.0045, 12, 96);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xfcd34d,
      transparent: true,
      opacity: 0.42,
    });
    const haloRing = new THREE.Mesh(haloGeo, haloMat);
    haloRing.rotation.x = Math.PI * 0.42;
    haloRing.rotation.y = -Math.PI * 0.1;
    scene.add(haloRing);

    const innerHaloGeo = new THREE.TorusGeometry(BALL_RADIUS * 1.54, 0.0028, 8, 80);
    const innerHaloMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.25,
    });
    const innerHaloRing = new THREE.Mesh(innerHaloGeo, innerHaloMat);
    innerHaloRing.rotation.x = Math.PI * 0.54;
    innerHaloRing.rotation.z = Math.PI * 0.16;
    scene.add(innerHaloRing);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let disposed = false;
    let rafId = 0;
    const timers: number[] = [];
    const registerTimer = (id: number) => timers.push(id);

    let lastTime = performance.now();
    let elapsed = 0;

    // Gentle initial tilt so hexagonal gold-trimmed panels catch light nicely
    ballRig.sphere.rotation.set(0.24, 0.5, 0.14);

    const renderTick = (now: number) => {
      if (disposed) return;
      if (document.hidden) {
        lastTime = now;
        rafId = requestAnimationFrame(renderTick);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!prefersReduced) {
        elapsed += dt;
        const speedBoost = celebratingRef.current ? 2.4 : 1.0;
        ballRig.sphere.rotation.y += dt * 0.48 * speedBoost;
        ballRig.sphere.rotation.x = 0.24 + Math.sin(elapsed * 0.65) * 0.12;
        ballRig.group.position.y = Math.sin(elapsed * 1.15) * 0.028;

        haloRing.rotation.z += dt * 0.22 * speedBoost;
        innerHaloRing.rotation.z -= dt * 0.3 * speedBoost;
        haloMat.opacity = celebratingRef.current
          ? 0.72 + Math.sin(elapsed * 8) * 0.18
          : 0.36 + Math.sin(elapsed * 1.8) * 0.1;
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterSoftwareDraw(renderer, () => {
          if (!disposed) renderTick(performance.now());
        }, registerTimer);
      } else {
        rafId = requestAnimationFrame(renderTick);
      }
    };

    renderTick(lastTime);

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 120);
        const h = Math.max(entry.contentRect.height, 120);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      timers.forEach((id) => window.clearTimeout(id));
      resizeObserver.disconnect();
      ballRig.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      innerHaloGeo.dispose();
      innerHaloMat.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglUnavailable) {
    return (
      <div
        className={`flex items-center justify-center rounded-full border border-amber-300/35 bg-gradient-to-br from-slate-100 via-slate-300 to-slate-800 shadow-[0_0_60px_rgba(251,191,36,0.28)] ${className}`}
        aria-hidden="true"
      >
        <span className="material-symbols-outlined text-5xl text-slate-900/90">sports_soccer</span>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`relative select-none ${className}`}
      aria-hidden="true"
    />
  );
}
