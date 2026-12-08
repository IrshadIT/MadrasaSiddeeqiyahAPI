import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { mountThreeScene, prefersReducedMotion } from './webglUtils';

interface CampusGlobe3DProps {
  campusCount: number;
  className?: string;
}

/**
 * Interactive 3D Campus Constellation Globe for the Public Campus Directory.
 */
export const CampusGlobe3D: React.FC<CampusGlobe3DProps> = ({
  campusCount,
  className = 'w-full h-64',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const mounted = mountThreeScene(container, 44);
    if (!mounted) {
      setFallback(true);
      return;
    }

    const { renderer, scene, camera, disposeBase } = mounted;
    camera.position.set(0, 0.2, 6.2);

    const ambient = new THREE.AmbientLight(0xffffff, 0.75);
    const point = new THREE.PointLight(0x38bdf8, 3.0, 20);
    point.position.set(4, 3, 5);
    scene.add(ambient, point);

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    // Wireframe globe
    const sphereGeo = new THREE.SphereGeometry(1.75, 24, 18);
    const sphereMat = new THREE.MeshBasicMaterial({
      color: 0x14b8a6,
      wireframe: true,
      transparent: true,
      opacity: 0.34,
    });
    const globe = new THREE.Mesh(sphereGeo, sphereMat);
    globeGroup.add(globe);

    // Glowing inner core
    const innerGeo = new THREE.SphereGeometry(1.42, 24, 24);
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0x0f766e,
      emissive: 0x064e3b,
      emissiveIntensity: 0.6,
      roughness: 0.4,
      metalness: 0.3,
    });
    globeGroup.add(new THREE.Mesh(innerGeo, innerMat));

    // Orbiting campus beacons
    const beaconTotal = Math.max(3, Math.min(campusCount || 3, 12));
    const beaconGeo = new THREE.SphereGeometry(0.11, 12, 12);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
    });

    for (let i = 0; i < beaconTotal; i++) {
      const angle = (i / beaconTotal) * Math.PI * 2;
      const lat = ((i % 3) - 1) * 0.45;
      const r = 1.82;
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(
        r * Math.cos(lat) * Math.cos(angle),
        r * Math.sin(lat),
        r * Math.cos(lat) * Math.sin(angle)
      );
      globeGroup.add(beacon);
    }

    // Equatorial halo
    const orbitGeo = new THREE.TorusGeometry(2.35, 0.02, 12, 96);
    const orbitMat = new THREE.MeshBasicMaterial({
      color: 0xfcd34d,
      transparent: true,
      opacity: 0.5,
    });
    const orbit = new THREE.Mesh(orbitGeo, orbitMat);
    orbit.rotation.x = Math.PI / 2.3;
    globeGroup.add(orbit);

    const reduced = prefersReducedMotion();
    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const elapsed = clock.getElapsedTime();
      if (!reduced) {
        globeGroup.rotation.y = elapsed * 0.25;
        globeGroup.rotation.x = Math.sin(elapsed * 0.35) * 0.14;
      }
      renderer.render(scene, camera);
      frameId = window.requestAnimationFrame(animate);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(frameId);
      disposeBase();
    };
  }, [campusCount]);

  if (fallback) {
    return (
      <div className={`${className} flex items-center justify-center rounded-3xl bg-teal-950/60`}>
        <div className="h-28 w-28 rounded-full border-2 border-teal-300/60 bg-teal-700/40" />
      </div>
    );
  }

  return <div ref={containerRef} className={className} aria-label="Interactive 3D Campus Constellation Globe" />;
};
