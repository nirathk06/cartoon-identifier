/* ==========================================================================
   TOONID — Interactive Character Fighting Animation Arena
   Animates the user's OWN uploaded character image with dynamic elemental
   VFX, energy beams, slashes, lightning, fire bursts, ice shards, dash
   trails, shockwaves, and combo choreography based on the character.
   ========================================================================== */

(function () {
  "use strict";

  const EFFECT_COLORS = {
    fire: ["#f97316", "#facc15"],
    lightning: ["#facc15", "#38bdf8"],
    ice: ["#67e8f9", "#a5f3fc"],
    water: ["#0ea5e9", "#22d3ee"],
    shadow: ["#a855f7", "#ec4899"],
    cosmic: ["#c084fc", "#22d3ee"],
    nature: ["#34d399", "#bef264"],
    wind: ["#5eead4", "#e0f2fe"],
    martial: ["#fb7185", "#facc15"],
    tech: ["#22d3ee", "#818cf8"],
    energy: ["#a855f7", "#22d3ee"],
  };

  let canvas = null;
  let ctx = null;
  let fighterWrap = null;
  let fighterImg = null;
  let arenaStage = null;
  let bannerEl = null;
  let rafId = null;
  let particles = [];
  let effects = [];
  let activeTheme = {
    element: "energy",
    primary: "#22d3ee",
    secondary: "#a855f7",
    battleStyle: "Dynamic Fighter",
    moves: [],
  };
  let width = 800;
  let height = 380;
  let dpr = 1;
  let comboTimers = [];
  let screenFlash = 0;

  function hexToRgba(hex, alpha) {
    const clean = (hex || "#22d3ee").replace("#", "");
    const num = parseInt(clean.length === 6 ? clean : "22d3ee", 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function inferEffect(moveName) {
    const t = String(moveName || "").toLowerCase();
    if (/bolt|thunder|lightn|shock|zap|electric|volt/.test(t)) return "lightning";
    if (/fire|flame|inferno|burn|blaze|solar|heat|flare/.test(t)) return "fire";
    if (/ice|frost|freeze|blizzard|crystal|snow/.test(t)) return "ice";
    if (/beam|blast|ray|kame|wave|laser|cannon|pulse/.test(t)) return "beam";
    if (/slash|sword|blade|cut|claw|slice|strike/.test(t)) return "slash";
    if (/dash|speed|rush|flash|teleport|blitz|run/.test(t)) return "dash";
    if (/vortex|spin|tornado|storm|gravity|domain|portal/.test(t)) return "vortex";
    return "burst";
  }

  function resizeCanvas() {
    if (!canvas || !arenaStage) return;
    const rect = arenaStage.getBoundingClientRect();
    width = Math.max(300, Math.round(rect.width));
    height = Math.max(260, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function ensureInit() {
    if (canvas) return true;
    canvas = document.getElementById("battle-canvas");
    arenaStage = document.getElementById("battle-arena-stage");
    fighterWrap = document.getElementById("battle-fighter-wrap");
    fighterImg = document.getElementById("battle-fighter-img");
    bannerEl = document.getElementById("battle-move-banner");
    if (!canvas || !arenaStage) return false;

    ctx = canvas.getContext("2d");
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    startLoop();
    return true;
  }

  function clearComboTimers() {
    comboTimers.forEach((id) => clearTimeout(id));
    comboTimers = [];
  }

  function spawnAmbientAura() {
    if (particles.length > 130) return;
    const cx = width * 0.28;
    const cy = height * 0.56;
    particles.push({
      x: cx + (Math.random() - 0.5) * 140,
      y: cy + 50 + Math.random() * 40,
      vx: (Math.random() - 0.5) * 0.7,
      vy: -(0.8 + Math.random() * 1.9),
      r: 2 + Math.random() * 3.5,
      color: Math.random() > 0.45 ? activeTheme.primary : activeTheme.secondary,
      life: 1,
      decay: 0.012 + Math.random() * 0.014,
      kind: "aura",
    });
  }

  function burstSparks(x, y, count, color, speed = 7) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const mag = (0.25 + Math.random() * 0.95) * speed;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag,
        r: 2 + Math.random() * 4.5,
        color: i % 3 === 0 ? "#ffffff" : color,
        life: 1,
        decay: 0.018 + Math.random() * 0.025,
        kind: "spark",
      });
    }
  }

  function showMoveBanner(moveName) {
    if (!bannerEl) return;
    bannerEl.textContent = moveName.toUpperCase();
    bannerEl.classList.remove("show");
    void bannerEl.offsetWidth; // trigger reflow
    bannerEl.classList.add("show");
  }

  function shakeArena(intensity = 1) {
    if (!arenaStage) return;
    arenaStage.classList.remove("arena-shake");
    void arenaStage.offsetWidth;
    arenaStage.style.setProperty("--shake-amp", `${6 * intensity}px`);
    arenaStage.classList.add("arena-shake");
    setTimeout(() => arenaStage.classList.remove("arena-shake"), 380);
  }

  function animateFighterPose(effect) {
    if (!fighterWrap) return;
    const fxClass = `pose-${effect}`;
    fighterWrap.className = "battle-fighter-wrap";
    void fighterWrap.offsetWidth;
    fighterWrap.classList.add(fxClass);
    setTimeout(() => {
      if (fighterWrap) fighterWrap.classList.remove(fxClass);
    }, 900);
  }

  function triggerMove(moveName, effectType) {
    if (!ensureInit()) return;
    resizeCanvas();

    const effect = effectType || inferEffect(moveName);
    const originX = width * 0.28;
    const originY = height * 0.5;
    const targetX = width * 0.82;
    const targetY = height * 0.48;

    showMoveBanner(moveName);
    animateFighterPose(effect);
    screenFlash = 0.45;
    shakeArena(effect === "beam" || effect === "lightning" ? 1.4 : 1);

    const primary = activeTheme.primary;
    const secondary = activeTheme.secondary;

    if (effect === "beam") {
      effects.push({
        type: "beam",
        x1: originX + 55,
        y1: originY,
        x2: width + 40,
        y2: targetY,
        life: 1,
        decay: 0.022,
        primary,
        secondary,
      });
      burstSparks(originX + 60, originY, 24, primary, 6);
      burstSparks(targetX, targetY, 32, secondary, 9);
    } else if (effect === "lightning") {
      for (let b = 0; b < 3; b++) {
        effects.push({
          type: "lightning",
          x1: originX + 40,
          y1: originY - 20 + b * 20,
          x2: targetX + (Math.random() - 0.5) * 60,
          y2: targetY + (Math.random() - 0.5) * 90,
          life: 1,
          decay: 0.032,
          primary: "#facc15",
          secondary: primary,
        });
      }
      burstSparks(targetX, targetY, 28, "#facc15", 10);
    } else if (effect === "slash") {
      for (let s = 0; s < 3; s++) {
        effects.push({
          type: "slash",
          x: targetX - 50 + (s - 1) * 42,
          y: targetY + (s - 1) * 18,
          angle: -0.65 + s * 0.35,
          radius: 115 + s * 18,
          life: 1,
          decay: 0.032,
          primary,
          secondary: "#ffffff",
        });
      }
      burstSparks(targetX - 30, targetY, 26, primary, 9);
    } else if (effect === "fire") {
      for (let i = 0; i < 42; i++) {
        const vx = 4 + Math.random() * 10;
        const vy = (Math.random() - 0.5) * 5;
        particles.push({
          x: originX + 48,
          y: originY + (Math.random() - 0.5) * 45,
          vx,
          vy,
          r: 8 + Math.random() * 16,
          color: i % 2 === 0 ? "#f97316" : "#facc15",
          life: 1,
          decay: 0.018 + Math.random() * 0.018,
          kind: "fire",
        });
      }
      burstSparks(targetX, targetY, 22, "#facc15", 8);
    } else if (effect === "ice") {
      for (let i = 0; i < 14; i++) {
        effects.push({
          type: "shard",
          x: originX + 60,
          y: originY + (Math.random() - 0.5) * 90,
          vx: 10 + Math.random() * 8,
          vy: (Math.random() - 0.5) * 2.4,
          size: 14 + Math.random() * 16,
          life: 1,
          decay: 0.02,
          primary: "#67e8f9",
          secondary: "#e0f2fe",
        });
      }
      burstSparks(targetX, targetY, 22, "#a5f3fc", 7);
    } else if (effect === "dash") {
      for (let i = 0; i < 24; i++) {
        effects.push({
          type: "speedline",
          x: Math.random() * width * 0.4,
          y: 40 + Math.random() * (height - 80),
          len: 80 + Math.random() * 160,
          vx: 18 + Math.random() * 14,
          life: 1,
          decay: 0.04,
          primary,
          secondary,
        });
      }
      burstSparks(originX, originY, 24, primary, 9);
      burstSparks(targetX, targetY, 24, secondary, 10);
    } else if (effect === "vortex") {
      effects.push({
        type: "ring",
        x: originX + (targetX - originX) * 0.55,
        y: originY,
        r: 22,
        maxR: Math.min(width, height) * 0.62,
        life: 1,
        decay: 0.018,
        primary,
        secondary,
      });
      effects.push({
        type: "ring",
        x: originX + (targetX - originX) * 0.55,
        y: originY,
        r: 8,
        maxR: Math.min(width, height) * 0.45,
        life: 1,
        decay: 0.024,
        primary: secondary,
        secondary: "#ffffff",
      });
      burstSparks(originX + (targetX - originX) * 0.55, originY, 34, primary, 8);
    } else {
      // burst / energy shockwave
      effects.push({
        type: "ring",
        x: originX + 20,
        y: originY,
        r: 20,
        maxR: 260,
        life: 1,
        decay: 0.022,
        primary,
        secondary,
      });
      burstSparks(originX + 20, originY, 36, primary, 10);
      burstSparks(targetX, targetY, 18, secondary, 7);
    }
  }

  function playCombo() {
    clearComboTimers();
    const moves = activeTheme.moves.length
      ? activeTheme.moves
      : [
          { name: "Aura Charge", effect: "vortex" },
          { name: "Energy Strike", effect: "slash" },
          { name: "Ultimate Blast", effect: "beam" },
        ];

    moves.slice(0, 3).forEach((move, idx) => {
      const id = setTimeout(() => {
        triggerMove(move.name, move.effect);
      }, idx * 1350);
      comboTimers.push(id);
    });
  }

  function drawLightningBolt(fx) {
    const segs = 12;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(fx.x1, fx.y1);
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const x = fx.x1 + (fx.x2 - fx.x1) * t + (Math.random() - 0.5) * 32;
      const y = fx.y1 + (fx.y2 - fx.y1) * t + (Math.random() - 0.5) * 44;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(fx.x2, fx.y2);
    ctx.strokeStyle = hexToRgba(fx.primary, fx.life);
    ctx.lineWidth = 4 * fx.life + 1.5;
    ctx.shadowColor = fx.primary;
    ctx.shadowBlur = 22;
    ctx.stroke();

    ctx.strokeStyle = `rgba(255,255,255,${fx.life})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  function renderFrame() {
    rafId = requestAnimationFrame(renderFrame);
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);

    // Subtle energy floor glow
    const floorGrad = ctx.createRadialGradient(
      width * 0.28,
      height * 0.78,
      10,
      width * 0.28,
      height * 0.78,
      190
    );
    floorGrad.addColorStop(0, hexToRgba(activeTheme.primary, 0.34));
    floorGrad.addColorStop(0.5, hexToRgba(activeTheme.secondary, 0.14));
    floorGrad.addColorStop(1, "transparent");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 0, width, height);

    // Target dummy holographic impact zone on right side
    const targetPulse = 0.4 + Math.sin(performance.now() * 0.004) * 0.16;
    ctx.save();
    ctx.strokeStyle = hexToRgba(activeTheme.secondary, targetPulse);
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(width * 0.82, height * 0.48, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    spawnAmbientAura();

    // Update & draw particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      if (p.kind === "fire") {
        const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r);
        g.addColorStop(0, "#fff7ed");
        g.addColorStop(0.4, p.color);
        g.addColorStop(1, "rgba(239,68,68,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1.2 - p.life * 0.3), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = p.kind === "spark" ? 14 : 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Update & draw special VFX
    for (let i = effects.length - 1; i >= 0; i--) {
      const fx = effects[i];
      fx.life -= fx.decay;
      if (fx.life <= 0) {
        effects.splice(i, 1);
        continue;
      }

      if (fx.type === "beam") {
        ctx.save();
        const beamH = 44 * Math.sin(fx.life * Math.PI);
        const grad = ctx.createLinearGradient(fx.x1, fx.y1, fx.x2, fx.y2);
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.25, fx.primary);
        grad.addColorStop(0.75, fx.secondary);
        grad.addColorStop(1, "transparent");
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(4, beamH * 1.45);
        ctx.lineCap = "round";
        ctx.shadowColor = fx.primary;
        ctx.shadowBlur = 32;
        ctx.beginPath();
        ctx.moveTo(fx.x1, fx.y1);
        ctx.lineTo(fx.x2, fx.y2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255,255,255,${fx.life})`;
        ctx.lineWidth = Math.max(2, beamH * 0.45);
        ctx.stroke();
        ctx.restore();
      } else if (fx.type === "lightning") {
        drawLightningBolt(fx);
      } else if (fx.type === "slash") {
        ctx.save();
        ctx.translate(fx.x, fx.y);
        ctx.rotate(fx.angle);
        ctx.strokeStyle = hexToRgba(fx.primary, fx.life);
        ctx.lineWidth = 10 * fx.life;
        ctx.lineCap = "round";
        ctx.shadowColor = fx.primary;
        ctx.shadowBlur = 24;
        ctx.beginPath();
        ctx.arc(0, 0, fx.radius, -0.95, 0.95);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255,255,255,${fx.life})`;
        ctx.lineWidth = 3 * fx.life;
        ctx.stroke();
        ctx.restore();
      } else if (fx.type === "shard") {
        fx.x += fx.vx;
        fx.y += fx.vy;
        ctx.save();
        ctx.translate(fx.x, fx.y);
        ctx.fillStyle = hexToRgba(fx.primary, fx.life);
        ctx.shadowColor = fx.primary;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(fx.size, 0);
        ctx.lineTo(0, -fx.size * 0.32);
        ctx.lineTo(-fx.size * 0.55, 0);
        ctx.lineTo(0, fx.size * 0.32);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (fx.type === "speedline") {
        fx.x += fx.vx;
        ctx.save();
        ctx.strokeStyle = hexToRgba(fx.primary, fx.life * 0.85);
        ctx.lineWidth = 3;
        ctx.shadowColor = fx.primary;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(fx.x, fx.y);
        ctx.lineTo(fx.x + fx.len, fx.y);
        ctx.stroke();
        ctx.restore();
      } else if (fx.type === "ring") {
        const radius = fx.r + (fx.maxR - fx.r) * (1 - fx.life);
        ctx.save();
        ctx.strokeStyle = hexToRgba(fx.primary, fx.life);
        ctx.lineWidth = 8 * fx.life;
        ctx.shadowColor = fx.secondary;
        ctx.shadowBlur = 26;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Impact flash overlay
    if (screenFlash > 0.01) {
      ctx.fillStyle = hexToRgba(activeTheme.primary, screenFlash * 0.25);
      ctx.fillRect(0, 0, width, height);
      screenFlash *= 0.86;
    }
  }

  function startLoop() {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(renderFrame);
  }

  function configure(characterData, uploadedDataUrl) {
    if (!ensureInit()) return;

    const bp = characterData.battle_profile || {};
    const element = (bp.element || "energy").toLowerCase();
    const defaults = EFFECT_COLORS[element] || EFFECT_COLORS.energy;

    activeTheme = {
      element,
      primary: bp.primary_color || defaults[0],
      secondary: bp.secondary_color || defaults[1],
      battleStyle: bp.battle_style || "Dynamic Fighter",
      moves: Array.isArray(bp.signature_moves) && bp.signature_moves.length
        ? bp.signature_moves
        : (characterData.special_powers || ["Power Strike"]).slice(0, 3).map((name) => ({
            name,
            effect: inferEffect(name),
          })),
    };

    if (arenaStage) {
      arenaStage.style.setProperty("--arena-primary", activeTheme.primary);
      arenaStage.style.setProperty("--arena-secondary", activeTheme.secondary);
    }

    if (fighterImg && uploadedDataUrl) {
      fighterImg.src = uploadedDataUrl;
      fighterImg.alt = `${characterData.name || "Character"} fighting animation`;
    }

    const styleBadge = document.getElementById("battle-style-badge");
    if (styleBadge) {
      styleBadge.textContent = `${activeTheme.battleStyle} • ${element.toUpperCase()}`;
    }

    // Populate interactive move buttons
    const controls = document.getElementById("battle-move-controls");
    if (controls) {
      controls.innerHTML = "";
      activeTheme.moves.forEach((move) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "battle-move-btn";
        btn.innerHTML = `<span class="move-spark">⚡</span><span></span>`;
        btn.querySelector("span:last-child").textContent = move.name;
        btn.addEventListener("click", () => triggerMove(move.name, move.effect));
        controls.appendChild(btn);
      });

      const replayBtn = document.createElement("button");
      replayBtn.type = "button";
      replayBtn.className = "battle-move-btn replay";
      replayBtn.textContent = "▶ Replay Combo";
      replayBtn.addEventListener("click", playCombo);
      controls.appendChild(replayBtn);
    }

    resizeCanvas();

    const reduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      clearComboTimers();
      comboTimers.push(setTimeout(playCombo, 480));
    }
  }

  window.ToonBattleArena = {
    configure,
    triggerMove,
    playCombo,
  };
})();
