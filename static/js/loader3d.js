/* ==========================================================================
   TOONID — 3D Rotating Crystal Loader (Three.js + CSS fallback)
   Shown while Gemini AI is analysing the uploaded character image.
   ========================================================================== */

(function () {
  "use strict";

  let renderer = null;
  let scene = null;
  let camera = null;
  let crystalGroup = null;
  let ring1 = null;
  let ring2 = null;
  let particles = null;
  let rafId = null;
  let initialized = false;
  let usingFallback = false;

  function setup() {
    if (initialized) return;
    initialized = true;

    const canvas = document.getElementById("loader-canvas");
    const fallback = document.getElementById("loader-css-fallback");
    if (!canvas) return;

    if (typeof window.THREE === "undefined") {
      usingFallback = true;
      canvas.style.display = "none";
      if (fallback) fallback.classList.add("active");
      return;
    }

    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
      });
    } catch (_err) {
      usingFallback = true;
      canvas.style.display = "none";
      if (fallback) fallback.classList.add("active");
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(240, 240);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.z = 5.4;

    const ambient = new THREE.AmbientLight(0xffffff, 0.55);
    scene.add(ambient);

    const p1 = new THREE.PointLight(0x22d3ee, 3.2, 20);
    p1.position.set(3, 3, 4);
    scene.add(p1);

    const p2 = new THREE.PointLight(0xf472b6, 2.8, 20);
    p2.position.set(-3, -2, 3);
    scene.add(p2);

    const p3 = new THREE.PointLight(0xa855f7, 2.4, 20);
    p3.position.set(0, -3, -2);
    scene.add(p3);

    crystalGroup = new THREE.Group();
    scene.add(crystalGroup);

    // Core glowing crystal
    const outerCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.18, 0),
      new THREE.MeshStandardMaterial({
        color: 0xa855f7,
        emissive: 0x4c1d95,
        emissiveIntensity: 0.7,
        metalness: 0.45,
        roughness: 0.14,
        transparent: true,
        opacity: 0.88,
      })
    );
    crystalGroup.add(outerCrystal);

    // Inner bright core orb
    const innerCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.55, 1),
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.3,
        roughness: 0.1,
      })
    );
    crystalGroup.add(innerCore);

    // Wireframe energy cage
    const wire = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.38, 0),
      new THREE.MeshBasicMaterial({
        color: 0xf472b6,
        wireframe: true,
        transparent: true,
        opacity: 0.45,
      })
    );
    crystalGroup.add(wire);

    // Orbiting rings
    ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.82, 0.045, 12, 64),
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.9,
      })
    );
    ring1.rotation.x = Math.PI / 2.6;
    scene.add(ring1);

    ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(2.08, 0.035, 12, 64),
      new THREE.MeshStandardMaterial({
        color: 0xf472b6,
        emissive: 0xf472b6,
        emissiveIntensity: 0.8,
      })
    );
    ring2.rotation.y = Math.PI / 3;
    ring2.rotation.x = -Math.PI / 4;
    scene.add(ring2);

    // Orbiting sparkle particles
    const count = 90;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const radius = 1.6 + Math.random() * 1.1;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      pos[i * 3 + 2] = radius * Math.cos(phi);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0x67e8f9,
      size: 0.08,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
    });
    particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);
  }

  const clock = typeof window.THREE !== "undefined" ? new THREE.Clock() : null;

  function tick() {
    if (!renderer || usingFallback) return;
    rafId = requestAnimationFrame(tick);

    const t = clock ? clock.getElapsedTime() : performance.now() * 0.001;
    crystalGroup.rotation.y = t * 1.25;
    crystalGroup.rotation.x = Math.sin(t * 0.8) * 0.25;
    crystalGroup.position.y = Math.sin(t * 2.0) * 0.1;

    const pulse = 1 + Math.sin(t * 3.2) * 0.06;
    crystalGroup.scale.setScalar(pulse);

    ring1.rotation.z = t * 1.4;
    ring2.rotation.z = -t * 1.1;
    particles.rotation.y = -t * 0.5;
    particles.rotation.x = t * 0.25;

    renderer.render(scene, camera);
  }

  window.ToonLoader3D = {
    start() {
      setup();
      if (usingFallback) return;
      if (rafId === null) {
        tick();
      }
    },
    stop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
  };
})();
