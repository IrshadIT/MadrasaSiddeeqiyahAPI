import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { mountThreeScene, prefersReducedMotion } from './webglUtils';

interface AiNurOrb3DProps {
  thinking?: boolean;
  className?: string;
}

/**
 * Interactive 3D Neural-Islamic Nur Orb for the Free Islamic AI Tutor.
 * Accelerates and brightens gently when the AI is processing a student's question.
 */
export const AiNurOrb3D: React.FC<AiNurOrb3DProps> = ({
  thinking = false,
  className = 'w-full h-56',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const thinkingRef = useRef(thinking);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    thinkingRef.current = thinking;
  }, [thinking]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const mounted = mountThreeScene(container, 42);
    if (!mounted) {
      setFallback(true);
      return;
    }

    const { renderer, scene, camera, disposeBase } = mounted;
    camera.position.set(0, 0, 5.2);

    const ambient = new THREE.AmbientLight(0xffffff, 0.8);
    const keyLight = new THREE.PointLight(0x34d399, 3.5, 16);
    keyLight.position.set(3, 3, 4);
    const goldLight = new THREE.PointLight(0xfbbf24, 2.5, 16);
    goldLight.position.set(-3, -2, 3);
    scene.add(ambient, keyLight, goldLight);

    const orbGroup = new THREE.Group();
    scene.add(orbGroup);

    // Inner glowing crystal
    const crystalGeo = new THREE.DodecahedronGeometry(1.0, 1);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.9,
      metalness: 0.4,
      roughness: 0.15,
      flatShading: true,
    });
    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    orbGroup.add(crystal);

    // Outer neural wireframe shell
    const shellGeo = new THREE.IcosahedronGeometry(1.48, 2);
    const shellMat = new THREE.MeshBasicMaterial({
      color: 0xfcd34d,
      wireframe: true,
      transparent: true,
      opacity: 0.38,
    });
    const shell = new THREE.Mesh(shellGeo, shellMat);
    orbGroup.add(shell);

    // Two orthogonal gyroscopic light rings
    const ringGeo = new THREE.TorusGeometry(1.82, 0.025, 12, 72);
    const ringA = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 })
    );
    const ringB = new THREE.Mesh(
      ringGeo.clone(),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.55 })
    );
    ringA.rotation.x = Math.PI / 3;
    ringB.rotation.y = Math.PI / 3;
    orbGroup.add(ringA, ringB);

    const reduced = prefersReducedMotion();
    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const dt = clock.getDelta();
      const elapsed = clock.elapsedTime;
      const speedMultiplier = thinkingRef.current ? 3.2 : 1.0;

      if (!reduced) {
        crystal.rotation.y += dt * 0.65 * speedMultiplier;
        crystal.rotation.x += dt * 0.3 * speedMultiplier;
        shell.rotation.y -= dt * 0.35 * speedMultiplier;
        ringA.rotation.z += dt * 0.9 * speedMultiplier;
        ringB.rotation.z -= dt * 0.75 * speedMultiplier;
        const pulse = 1 + Math.sin(elapsed * (thinkingRef.current ? 7 : 2.2)) * 0.05;
        crystal.scale.setScalar(pulse);
      }

      crystalMat.emissiveIntensity = thinkingRef.current ? 1.5 : 0.85;
      renderer.render(scene, camera);
      frameId = window.requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.cancelAnimationFrame(frameId);
      disposeBase();
    };
  }, []);

  if (fallback) {
    return (
      <div className={`${className} flex items-center justify-center rounded-2xl bg-emerald-950/70`}>
        <div className={`h-20 w-20 rounded-full bg-gradient-to-tr from-emerald-400 to-amber-300 ${thinking ? 'animate-pulse' : ''}`} />
      </div>
    );
  }

  return <div ref={containerRef} className={className} aria-label="3D AI Nur Knowledge Orb" />;
};
