import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { mountThreeScene, prefersReducedMotion } from './webglUtils';

interface IslamicGeometricDome3DProps {
  className?: string;
}

/**
 * Real-time 3D WebGL Islamic Geometric Rub-el-Hizb Star & Geodesic Dome
 * with celestial gold rings, emerald core, and interactive pointer parallax.
 */
export const IslamicGeometricDome3D: React.FC<IslamicGeometricDome3DProps> = ({
  className = 'w-full h-full',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const mounted = mountThreeScene(container, 46);
    if (!mounted) {
      setFallback(true);
      return;
    }

    const { renderer, scene, camera, disposeBase } = mounted;
    camera.position.set(0, 0.3, 7.2);

    const group = new THREE.Group();
    scene.add(group);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.7);
    const emeraldLight = new THREE.PointLight(0x10b981, 3.2, 20);
    emeraldLight.position.set(4, 3, 4);
    const goldLight = new THREE.PointLight(0xfbbf24, 2.8, 20);
    goldLight.position.set(-4, -2, 3);
    scene.add(ambient, emeraldLight, goldLight);

    // Outer geodesic Islamic lattice dome
    const domeGeo = new THREE.IcosahedronGeometry(2.15, 2);
    const domeWire = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      wireframe: true,
      transparent: true,
      opacity: 0.35,
    });
    const domeMesh = new THREE.Mesh(domeGeo, domeWire);
    group.add(domeMesh);

    // Inner glowing emerald jewel
    const coreGeo = new THREE.OctahedronGeometry(0.95, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x059669,
      emissive: 0x047857,
      emissiveIntensity: 0.7,
      metalness: 0.55,
      roughness: 0.2,
      flatShading: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    group.add(coreMesh);

    // Rub el Hizb (8-pointed Islamic star formed by two rotated golden square tori)
    const starGroup = new THREE.Group();
    const frameGeo = new THREE.TorusGeometry(1.55, 0.045, 8, 4);
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xb45309,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.18,
    });
    const squareA = new THREE.Mesh(frameGeo, goldMat);
    const squareB = new THREE.Mesh(frameGeo.clone(), goldMat.clone());
    squareB.rotation.z = Math.PI / 4;
    starGroup.add(squareA, squareB);
    group.add(starGroup);

    // Orbiting celestial rings
    const ringGeo = new THREE.TorusGeometry(2.65, 0.02, 16, 100);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.48,
    });
    const ring1 = new THREE.Mesh(ringGeo, ringMat);
    ring1.rotation.x = Math.PI / 2.6;
    const ring2 = new THREE.Mesh(ringGeo.clone(), new THREE.MeshBasicMaterial({
      color: 0xfcd34d,
      transparent: true,
      opacity: 0.42,
    }));
    ring2.rotation.y = Math.PI / 3;
    ring2.rotation.x = -Math.PI / 4;
    group.add(ring1, ring2);

    // Ambient celestial dust particles
    const starCount = 260;
    const positions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 3.2 + (i % 7) * 0.45;
      const theta = i * 2.39996;
      const phi = Math.acos(1 - (2 * (i + 0.5)) / starCount);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0xfef3c7,
      size: 0.055,
      transparent: true,
      opacity: 0.8,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.8;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.8;
    };
    container.addEventListener('pointermove', onPointerMove);

    const reduced = prefersReducedMotion();
    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const elapsed = clock.getElapsedTime();
      if (!reduced) {
        domeMesh.rotation.y = elapsed * 0.16;
        domeMesh.rotation.x = Math.sin(elapsed * 0.3) * 0.12;
        coreMesh.rotation.y = -elapsed * 0.45;
        coreMesh.rotation.z = elapsed * 0.2;
        starGroup.rotation.z = elapsed * 0.22;
        starGroup.rotation.y = Math.sin(elapsed * 0.5) * 0.35;
        ring1.rotation.z = elapsed * 0.25;
        ring2.rotation.z = -elapsed * 0.2;
        particles.rotation.y = elapsed * 0.05;
      }

      group.rotation.y += (pointerX - group.rotation.y) * 0.05;
      group.rotation.x += (pointerY - group.rotation.x) * 0.05;

      renderer.render(scene, camera);
      frameId = window.requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.cancelAnimationFrame(frameId);
      container.removeEventListener('pointermove', onPointerMove);
      disposeBase();
    };
  }, []);

  if (fallback) {
    return (
      <div className={`${className} flex items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-900/80 via-slate-900 to-sky-900/80 p-6`}>
        <div className="h-36 w-36 rotate-45 rounded-3xl border-4 border-amber-400/70 bg-emerald-500/20 shadow-2xl" />
      </div>
    );
  }

  return <div ref={containerRef} className={className} aria-label="Interactive 3D Islamic Geometric Dome" />;
};
