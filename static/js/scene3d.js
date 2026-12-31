/* ==========================================================================
   TOONID — Background Three.js 3D Scene
   Floating stars, glowing orbs, slowly rotating 3D cartoon-style objects
   with smooth cursor parallax & graceful WebGL fallback.
   ========================================================================== */

(function () {
  "use strict";

  function initBackgroundScene() {
    const canvas = document.getElementById("bg-canvas");
    const fallback = document.getElementById("webgl-fallback");
    if (!canvas) return;

    const prefersReduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (typeof window.THREE === "undefined" || prefersReduced) {
      if (fallback) fallback.classList.add("active");
      canvas.style.display = "none";
      return;
    }

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch (_err) {
      if (fallback) fallback.classList.add("active");
      canvas.style.display = "none";
      return;
    }

    const isMobile = window.innerWidth < 768;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      58,
      window.innerWidth / window.innerHeight,
      0.1,
      120
    );
    camera.position.z = 22;

    // Dramatic neon lighting
    const ambient = new THREE.AmbientLight(0x6d5acd, 0.85);
    scene.add(ambient);

    const purpleLight = new THREE.PointLight(0xa855f7, 3.2, 65);
    purpleLight.position.set(-14, 10, 14);
    scene.add(purpleLight);

    const cyanLight = new THREE.PointLight(0x22d3ee, 2.8, 65);
    cyanLight.position.set(16, -6, 12);
    scene.add(cyanLight);

    const pinkLight = new THREE.PointLight(0xf472b6, 2.4, 55);
    pinkLight.position.set(0, 12, -4);
    scene.add(pinkLight);

    // Master parallax group
    const world = new THREE.Group();
    scene.add(world);

    // Floating 3D Starfield / Magical Particles
    const particleCount = isMobile ? 260 : 520;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const palette = [
      new THREE.Color(0x22d3ee),
      new THREE.Color(0xa855f7),
      new THREE.Color(0xf472b6),
      new THREE.Color(0xe0e7ff),
    ];

    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      positions[i3] = (Math.random() - 0.5) * 68;
      positions[i3 + 1] = (Math.random() - 0.5) * 44;
      positions[i3 + 2] = (Math.random() - 0.5) * 34 - 4;

      const c = palette[i % palette.length];
      colors[i3] = c.r;
      colors[i3 + 1] = c.g;
      colors[i3 + 2] = c.b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    // Create soft circular glow sprite texture for particles
    const spriteCanvas = document.createElement("canvas");
    spriteCanvas.width = 64;
    spriteCanvas.height = 64;
    const sCtx = spriteCanvas.getContext("2d");
    const grad = sCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.35, "rgba(255,255,255,0.65)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 64, 64);
    const spriteTex = new THREE.CanvasTexture(spriteCanvas);

    const starMat = new THREE.PointsMaterial({
      size: isMobile ? 0.55 : 0.45,
      map: spriteTex,
      transparent: true,
      opacity: 0.9,
      vertexColors: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const stars = new THREE.Points(starGeo, starMat);
    world.add(stars);

    // Stylized floating 3D cartoon objects
    const floaters = [];

    function addFloater(mesh, config) {
      mesh.position.set(config.x, config.y, config.z);
      mesh.userData = {
        baseY: config.y,
        speed: config.speed,
        amp: config.amp,
        rx: config.rx,
        ry: config.ry,
        phase: config.phase,
      };
      world.add(mesh);
      floaters.push(mesh);
    }

    // Iridescent-feeling stylized objects
    const torusKnot = new THREE.Mesh(
      new THREE.TorusKnotGeometry(1.45, 0.42, 72, 12),
      new THREE.MeshStandardMaterial({
        color: 0xa855f7,
        emissive: 0x3b0764,
        emissiveIntensity: 0.55,
        metalness: 0.4,
        roughness: 0.25,
      })
    );
    addFloater(torusKnot, {
      x: -14.5,
      y: 6.2,
      z: -6,
      speed: 0.7,
      amp: 0.9,
      rx: 0.004,
      ry: 0.006,
      phase: 0.2,
    });

    const crystalGeo = new THREE.OctahedronGeometry(1.35, 0);
    const crystal = new THREE.Mesh(
      crystalGeo,
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x0891b2,
        emissiveIntensity: 0.5,
        metalness: 0.3,
        roughness: 0.18,
      })
    );
    addFloater(crystal, {
      x: 15.2,
      y: 7.4,
      z: -8,
      speed: 0.9,
      amp: 0.85,
      rx: 0.005,
      ry: -0.007,
      phase: 1.5,
    });

    const pinkRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.28, 16, 48),
      new THREE.MeshStandardMaterial({
        color: 0xf472b6,
        emissive: 0x9d174d,
        emissiveIntensity: 0.48,
        metalness: 0.35,
        roughness: 0.28,
      })
    );
    addFloater(pinkRing, {
      x: -12.8,
      y: -7.5,
      z: -5,
      speed: 0.55,
      amp: 1.1,
      rx: 0.006,
      ry: 0.003,
      phase: 2.8,
    });

    const icosa = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.5, 0),
      new THREE.MeshStandardMaterial({
        color: 0x818cf8,
        emissive: 0x312e81,
        emissiveIntensity: 0.5,
        wireframe: true,
      })
    );
    addFloater(icosa, {
      x: 13.8,
      y: -6.8,
      z: -4,
      speed: 0.65,
      amp: 0.95,
      rx: -0.004,
      ry: 0.005,
      phase: 4.1,
    });

    // Cute glowing cartoon orbs floating around
    const orbConfigs = [
      { x: -7.5, y: 8.6, z: -10, r: 0.65, c: 0x22d3ee, p: 0.9 },
      { x: 6.2, y: -8.8, z: -9, r: 0.85, c: 0xa855f7, p: 2.2 },
      { x: -18.0, y: -1.5, z: -12, r: 1.1, c: 0xf472b6, p: 3.4 },
      { x: 18.5, y: 1.2, z: -13, r: 0.95, c: 0x60a5fa, p: 5.0 },
      { x: 2.4, y: 10.2, z: -14, r: 0.72, c: 0xf472b6, p: 1.1 },
    ];
    const orbGeo = new THREE.SphereGeometry(1, 24, 24);
    orbConfigs.forEach((cfg) => {
      const orb = new THREE.Mesh(
        orbGeo,
        new THREE.MeshStandardMaterial({
          color: cfg.c,
          emissive: cfg.c,
          emissiveIntensity: 0.75,
          roughness: 0.2,
          metalness: 0.1,
          transparent: true,
          opacity: 0.85,
        })
      );
      orb.scale.setScalar(cfg.r);
      addFloater(orb, {
        x: cfg.x,
        y: cfg.y,
        z: cfg.z,
        speed: 0.8,
        amp: 0.75,
        rx: 0.002,
        ry: 0.002,
        phase: cfg.p,
      });
    });

    // Smooth mouse parallax tracking
    const targetMouse = { x: 0, y: 0 };
    const currentMouse = { x: 0, y: 0 };

    window.addEventListener(
      "pointermove",
      (e) => {
        targetMouse.x = (e.clientX / window.innerWidth - 0.5) * 2;
        targetMouse.y = (e.clientY / window.innerHeight - 0.5) * 2;
      },
      { passive: true }
    );

    window.addEventListener("resize", () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });

    let rafId = null;
    const clock = new THREE.Clock();

    function renderLoop() {
      rafId = requestAnimationFrame(renderLoop);
      const t = clock.getElapsedTime();

      currentMouse.x += (targetMouse.x - currentMouse.x) * 0.04;
      currentMouse.y += (targetMouse.y - currentMouse.y) * 0.04;

      world.rotation.y = currentMouse.x * 0.12 + Math.sin(t * 0.12) * 0.04;
      world.rotation.x = currentMouse.y * 0.07;

      stars.rotation.y = t * 0.018;
      stars.rotation.x = Math.sin(t * 0.08) * 0.03;

      for (let i = 0; i < floaters.length; i++) {
        const mesh = floaters[i];
        const d = mesh.userData;
        mesh.rotation.x += d.rx;
        mesh.rotation.y += d.ry;
        mesh.position.y = d.baseY + Math.sin(t * d.speed + d.phase) * d.amp;
      }

      renderer.render(scene, camera);
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (rafId === null) {
        renderLoop();
      }
    });

    renderLoop();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initBackgroundScene);
  } else {
    initBackgroundScene();
  }
})();
