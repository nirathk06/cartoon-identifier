/* ==========================================================================
   TOONID — Main Application Logic & GSAP Animations
   - Smooth page intro & ScrollTrigger reveals
   - Mouse-following glow & cursor ring
   - 3D perspective card tilt & mascot parallax
   - Drag-and-drop image upload with validation & preview
   - Gemini API submission via Flask /api/identify
   - Animated 3D loading overlay & character results rendering
   ========================================================================== */

(function () {
  "use strict";

  const MAX_FILE_BYTES = 10 * 1024 * 1024;
  const ALLOWED_TYPES = new Set([
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/gif",
  ]);
  const CONF_CIRCUMFERENCE = 2 * Math.PI * 50; // r = 50

  let selectedFile = null;
  let selectedDataUrl = null;
  let progressTimer = null;
  let statusTimer = null;

  const STATUS_MESSAGES = [
    "Scanning silhouettes, colors & iconic traits...",
    "Searching animated universes with Gemini AI...",
    "Gathering powers, abilities & team history...",
    "Preparing your 3D character showcase...",
  ];

  // Helper: DOM lookup
  const $ = (id) => document.getElementById(id);

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  /* ----------------------------------------------------------------------
     Page Intro Loader & GSAP Choreography
     ---------------------------------------------------------------------- */
  function initPageLoaderAndIntro() {
    const loader = $("page-loader");
    setTimeout(() => {
      if (loader) loader.classList.add("fade-out");
      runHeroIntro();
    }, 520);
  }

  function runHeroIntro() {
    if (typeof window.gsap === "undefined") return;

    if (typeof window.ScrollTrigger !== "undefined") {
      gsap.registerPlugin(ScrollTrigger);
    }

    gsap.from(".intro-item", {
      y: 34,
      opacity: 0,
      duration: 0.9,
      stagger: 0.12,
      ease: "power3.out",
      clearProps: "transform",
    });

    gsap.utils.toArray(".reveal-up").forEach((el) => {
      gsap.from(el, {
        y: 42,
        opacity: 0,
        duration: 0.85,
        ease: "power2.out",
        clearProps: "transform",
        scrollTrigger: {
          trigger: el,
          start: "top 86%",
          once: true,
        },
      });
    });
  }

  /* ----------------------------------------------------------------------
     Navbar Scroll & Mobile Menu
     ---------------------------------------------------------------------- */
  function initNavbar() {
    const navbar = $("navbar");
    const menuBtn = $("mobile-menu-btn");
    const navLinks = $("nav-links");
    const links = Array.from(document.querySelectorAll(".nav-link"));

    const onScroll = () => {
      if (!navbar) return;
      navbar.classList.toggle("scrolled", window.scrollY > 36);

      // Update active nav link based on scroll position
      const scrollPos = window.scrollY + 180;
      links.forEach((link) => {
        const target = document.querySelector(link.getAttribute("href"));
        if (!target || target.classList.contains("hidden")) return;
        const top = target.offsetTop;
        const bottom = top + target.offsetHeight;
        link.classList.toggle("active", scrollPos >= top && scrollPos < bottom);
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    if (menuBtn && navLinks) {
      menuBtn.addEventListener("click", () => {
        const isOpen = navLinks.classList.toggle("open");
        menuBtn.setAttribute("aria-expanded", String(isOpen));
      });

      links.forEach((link) => {
        link.addEventListener("click", () => {
          navLinks.classList.remove("open");
          menuBtn.setAttribute("aria-expanded", "false");
        });
      });
    }
  }

  /* ----------------------------------------------------------------------
     Mouse-Following Glow & Glowing Cursor Ring
     ---------------------------------------------------------------------- */
  function initCursorEffects() {
    const glow = $("cursor-glow");
    const ring = $("cursor-ring");
    if (!glow || !ring) return;

    const isTouch = window.matchMedia("(hover: none), (pointer: coarse)").matches;
    if (isTouch) return;

    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let glowX = mouseX;
    let glowY = mouseY;
    let ringX = mouseX;
    let ringY = mouseY;
    let visible = false;

    window.addEventListener(
      "pointermove",
      (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        if (!visible) {
          visible = true;
          glow.style.opacity = "1";
          ring.style.opacity = "1";
        }
      },
      { passive: true }
    );

    document.addEventListener("pointerleave", () => {
      visible = false;
      glow.style.opacity = "0";
      ring.style.opacity = "0";
    });

    function animate() {
      glowX += (mouseX - glowX) * 0.08;
      glowY += (mouseY - glowY) * 0.08;
      ringX += (mouseX - ringX) * 0.22;
      ringY += (mouseY - ringY) * 0.22;

      glow.style.left = `${glowX}px`;
      glow.style.top = `${glowY}px`;
      ring.style.left = `${ringX}px`;
      ring.style.top = `${ringY}px`;

      requestAnimationFrame(animate);
    }
    requestAnimationFrame(animate);

    // Enlarge ring over interactive elements
    const hoverSelector = "a, button, .drop-zone, .pill, .chip-list li";
    document.addEventListener("pointerover", (e) => {
      if (e.target.closest(hoverSelector)) {
        ring.classList.add("hovering");
      }
    });
    document.addEventListener("pointerout", (e) => {
      if (e.target.closest(hoverSelector)) {
        ring.classList.remove("hovering");
      }
    });
  }

  /* ----------------------------------------------------------------------
     3D Card Tilt & Hero Mascot Parallax
     ---------------------------------------------------------------------- */
  function initTiltAndMascot() {
    const isTouch = window.matchMedia("(hover: none), (pointer: coarse)").matches;
    if (isTouch) return;

    document.querySelectorAll(".tilt-card").forEach((card) => {
      const maxTilt = Number(card.dataset.tiltMax || 6);

      card.addEventListener("pointermove", (e) => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const rotateY = (px - 0.5) * maxTilt * 2;
        const rotateX = (0.5 - py) * maxTilt * 2;
        card.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateZ(6px)`;
      });

      card.addEventListener("pointerleave", () => {
        card.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0)";
      });
    });

    const mascotStage = $("mascot-stage");
    const mascotImg = $("mascot-img");
    if (mascotStage && mascotImg) {
      mascotStage.addEventListener("pointermove", (e) => {
        const rect = mascotStage.getBoundingClientRect();
        const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -14;
        const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 16;
        mascotImg.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(1.03)`;
      });
      mascotStage.addEventListener("pointerleave", () => {
        mascotImg.style.transform = "";
      });
    }
  }

  /* ----------------------------------------------------------------------
     Upload Handling (Drag & Drop + Preview + Validation)
     ---------------------------------------------------------------------- */
  function showError(message) {
    const banner = $("error-banner");
    const text = $("error-text");
    if (!banner || !text) return;
    text.textContent = message;
    banner.classList.remove("hidden");
  }

  function clearError() {
    const banner = $("error-banner");
    if (banner) banner.classList.add("hidden");
  }

  function resetSelection() {
    selectedFile = null;
    selectedDataUrl = null;
    const input = $("image-input");
    if (input) input.value = "";
    $("drop-empty").classList.remove("hidden");
    $("drop-preview").classList.add("hidden");
    $("identify-btn").disabled = true;
    clearError();
  }

  function handleSelectedFile(file) {
    clearError();
    if (!file) return;

    if (file.type && !ALLOWED_TYPES.has(file.type.toLowerCase())) {
      showError("Unsupported file format. Please upload a JPG, PNG, WEBP, or GIF image.");
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      showError("Image is too large. Please upload a file under 10 MB.");
      return;
    }

    selectedFile = file;
    const reader = new FileReader();
    reader.onload = (evt) => {
      selectedDataUrl = evt.target.result;
      $("preview-img").src = selectedDataUrl;
      $("preview-name").textContent = file.name || "character-image";
      $("preview-size").textContent = formatBytes(file.size);
      $("drop-empty").classList.add("hidden");
      $("drop-preview").classList.remove("hidden");
      $("identify-btn").disabled = false;
    };
    reader.onerror = () => {
      showError("Unable to read that file. Please try another image.");
      resetSelection();
    };
    reader.readAsDataURL(file);
  }

  function initUploader() {
    const dropZone = $("drop-zone");
    const input = $("image-input");
    const changeBtn = $("change-btn");
    const removeBtn = $("remove-btn");
    const form = $("upload-form");
    const scanAnotherBtn = $("scan-another-btn");

    if (!dropZone || !input || !form) return;

    // Click to open file picker when empty
    dropZone.addEventListener("click", (e) => {
      if (e.target.closest("#drop-preview")) return;
      input.click();
    });

    dropZone.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && !selectedFile) {
        e.preventDefault();
        input.click();
      }
    });

    input.addEventListener("change", () => {
      if (input.files && input.files[0]) {
        handleSelectedFile(input.files[0]);
      }
    });

    // Drag & Drop events
    ["dragenter", "dragover"].forEach((evtName) => {
      dropZone.addEventListener(evtName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.add("drag-over");
      });
    });

    ["dragleave", "drop"].forEach((evtName) => {
      dropZone.addEventListener(evtName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.remove("drag-over");
      });
    });

    dropZone.addEventListener("drop", (e) => {
      const files = e.dataTransfer && e.dataTransfer.files;
      if (files && files[0]) {
        handleSelectedFile(files[0]);
      }
    });

    if (changeBtn) {
      changeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        input.click();
      });
    }

    if (removeBtn) {
      removeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        resetSelection();
      });
    }

    if (scanAnotherBtn) {
      scanAnotherBtn.addEventListener("click", () => {
        resetSelection();
        $("identify").scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!selectedFile) {
        showError("Please upload a character image first.");
        return;
      }
      await submitForIdentification(selectedFile);
    });
  }

  /* ----------------------------------------------------------------------
     3D Loading Overlay Controls
     ---------------------------------------------------------------------- */
  function showLoadingOverlay() {
    const overlay = $("loading-overlay");
    const bar = $("loading-progress-bar");
    const status = $("loading-status-text");
    if (!overlay) return;

    overlay.classList.remove("hidden");
    overlay.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    if (window.ToonLoader3D) {
      window.ToonLoader3D.start();
    }

    let progress = 8;
    if (bar) bar.style.width = `${progress}%`;
    let msgIdx = 0;
    if (status) status.textContent = STATUS_MESSAGES[0];

    clearInterval(progressTimer);
    clearInterval(statusTimer);

    progressTimer = setInterval(() => {
      if (progress < 90) {
        progress += Math.max(1.2, (92 - progress) * 0.12);
        if (bar) bar.style.width = `${Math.min(progress, 92).toFixed(1)}%`;
      }
    }, 320);

    statusTimer = setInterval(() => {
      msgIdx = (msgIdx + 1) % STATUS_MESSAGES.length;
      if (status) status.textContent = STATUS_MESSAGES[msgIdx];
    }, 2200);
  }

  function hideLoadingOverlay() {
    const overlay = $("loading-overlay");
    const bar = $("loading-progress-bar");
    clearInterval(progressTimer);
    clearInterval(statusTimer);

    if (bar) bar.style.width = "100%";

    setTimeout(() => {
      if (overlay) {
        overlay.classList.add("hidden");
        overlay.setAttribute("aria-hidden", "true");
      }
      document.body.style.overflow = "";
      if (window.ToonLoader3D) {
        window.ToonLoader3D.stop();
      }
    }, 220);
  }

  /* ----------------------------------------------------------------------
     Real Anime Fight Scene Theater
     ---------------------------------------------------------------------- */
  function initTheaterTabs() {
    const tabReal = $("tab-real-scene");
    const tabVfx = $("tab-power-vfx");
    const panelReal = $("panel-real-scene");
    const panelVfx = $("panel-power-vfx");
    if (!tabReal || !tabVfx || !panelReal || !panelVfx) return;

    const activate = (mode) => {
      const showReal = mode === "real";
      tabReal.classList.toggle("active", showReal);
      tabReal.setAttribute("aria-selected", String(showReal));
      tabVfx.classList.toggle("active", !showReal);
      tabVfx.setAttribute("aria-selected", String(!showReal));
      panelReal.classList.toggle("hidden", !showReal);
      panelVfx.classList.toggle("hidden", showReal);

      if (!showReal && window.ToonBattleArena) {
        setTimeout(() => window.ToonBattleArena.playCombo(), 120);
      }
    };

    tabReal.addEventListener("click", () => activate("real"));
    tabVfx.addEventListener("click", () => activate("vfx"));
  }

  function setActiveFightScene(scene, allCards) {
    const iframe = $("fight-iframe");
    const titleEl = $("fight-active-title");
    const metaEl = $("fight-active-meta");
    const watchLink = $("fight-watch-yt");

    if (iframe) iframe.src = scene.embed_url;
    if (titleEl) titleEl.textContent = scene.title;
    if (metaEl) metaEl.textContent = `${scene.channel} • ${scene.duration}`;
    if (watchLink) watchLink.href = scene.watch_url;

    allCards.forEach((card) => {
      card.classList.toggle("active", card.dataset.vid === scene.video_id);
    });
  }

  async function loadRealFightScenes(characterData) {
    const loadingEl = $("fight-loading");
    const emptyEl = $("fight-empty");
    const wrapEl = $("fight-player-wrap");
    const listEl = $("fight-scene-list");
    const fallbackLink = $("fight-search-fallback");
    const iframe = $("fight-iframe");

    if (!loadingEl || !emptyEl || !wrapEl || !listEl) return;

    loadingEl.classList.remove("hidden");
    emptyEl.classList.add("hidden");
    wrapEl.classList.add("hidden");
    listEl.innerHTML = "";
    if (iframe) iframe.src = "";

    const name = characterData.name || "";
    const series = characterData.series || "";
    const fallbackQuery = encodeURIComponent(`${name} ${series} best fight scene anime`.trim());
    if (fallbackLink) {
      fallbackLink.href = `https://www.youtube.com/results?search_query=${fallbackQuery}`;
    }

    if (!characterData.identified || !name || name.toLowerCase() === "unknown character") {
      loadingEl.classList.add("hidden");
      emptyEl.classList.remove("hidden");
      return;
    }

    try {
      const params = new URLSearchParams({ name, series });
      const res = await fetch(`/api/fight-scenes?${params.toString()}`);
      const payload = await res.json().catch(() => ({ scenes: [] }));
      const scenes = Array.isArray(payload.scenes) ? payload.scenes : [];

      loadingEl.classList.add("hidden");
      if (!scenes.length) {
        emptyEl.classList.remove("hidden");
        return;
      }

      const cards = [];
      scenes.forEach((scene) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "scene-thumb-card";
        card.dataset.vid = scene.video_id;

        const thumbWrap = document.createElement("div");
        thumbWrap.className = "scene-thumb-wrap";
        const img = document.createElement("img");
        img.src = scene.thumbnail;
        img.alt = scene.title;
        img.loading = "lazy";
        const dur = document.createElement("span");
        dur.className = "scene-duration";
        dur.textContent = scene.duration;
        thumbWrap.appendChild(img);
        thumbWrap.appendChild(dur);

        const info = document.createElement("div");
        info.className = "scene-thumb-info";
        const t = document.createElement("p");
        t.className = "scene-thumb-title";
        t.textContent = scene.title;
        info.appendChild(t);

        card.appendChild(thumbWrap);
        card.appendChild(info);
        card.addEventListener("click", () => setActiveFightScene(scene, cards));
        listEl.appendChild(card);
        cards.push(card);
      });

      setActiveFightScene(scenes[0], cards);
      wrapEl.classList.remove("hidden");
    } catch (_err) {
      loadingEl.classList.add("hidden");
      emptyEl.classList.remove("hidden");
    }
  }

  /* ----------------------------------------------------------------------
     API Request & Results Rendering
     ---------------------------------------------------------------------- */
  function populateChipList(listEl, items, fallback) {
    if (!listEl) return;
    listEl.innerHTML = "";
    const values = Array.isArray(items) && items.length ? items : [fallback];
    values.forEach((item) => {
      const li = document.createElement("li");
      li.textContent = String(item);
      listEl.appendChild(li);
    });
  }

  function renderResults(data) {
    const section = $("results");
    if (!section) return;

    const confidence = Math.max(0, Math.min(100, Number(data.confidence || 0)));
    const isIdentified = Boolean(data.identified);

    $("result-kicker").textContent = isIdentified
      ? "CHARACTER IDENTIFIED"
      : "ANALYSIS COMPLETE";
    $("res-name").textContent = data.name || "Unknown Character";
    $("res-series").textContent = data.series || "Not Recognized";
    $("res-first-pill").textContent = `Debut: ${data.first_appearance || "Unknown"}`;

    // Display the user's OWN uploaded image — never invent another character image
    if (selectedDataUrl) {
      $("res-uploaded-img").src = selectedDataUrl;
      $("res-uploaded-img").alt = `Uploaded image identified as ${data.name || "character"}`;
    }

    $("res-confidence-num").textContent = `${confidence}%`;
    $("res-confidence-label").textContent = data.confidence_label || "Match";
    $("res-status-note").textContent = isIdentified
      ? `High-detail profile generated by Gemini AI${data.model_used ? ` (${data.model_used})` : ""}.`
      : "We couldn't confidently match a known cartoon or anime character. Try a clearer, closer frame.";

    $("res-description").textContent =
      data.description || "No description available.";
    $("res-appearance").textContent =
      data.appearance || "No appearance details available.";
    $("res-personality").textContent =
      data.personality || "No personality details available.";
    $("res-first-appearance").textContent =
      data.first_appearance || "Unknown";

    populateChipList($("res-powers"), data.special_powers, "None listed");
    populateChipList($("res-abilities"), data.abilities, "None listed");
    populateChipList($("res-friends"), data.friends_or_team, "None listed");

    section.classList.remove("hidden");

    // Configure the Power VFX stage & load REAL anime fight scenes
    if (window.ToonBattleArena) {
      window.ToonBattleArena.configure(data, selectedDataUrl);
    }
    loadRealFightScenes(data);

    // Animate confidence circle & bar
    const circle = $("conf-circle");
    const bar = $("conf-bar-fill");
    if (circle) {
      circle.style.strokeDasharray = String(CONF_CIRCUMFERENCE);
      circle.style.strokeDashoffset = String(CONF_CIRCUMFERENCE);
      requestAnimationFrame(() => {
        const offset = CONF_CIRCUMFERENCE - (confidence / 100) * CONF_CIRCUMFERENCE;
        circle.style.strokeDashoffset = String(offset);
      });
    }
    if (bar) {
      bar.style.width = "0%";
      requestAnimationFrame(() => {
        bar.style.width = `${confidence}%`;
      });
    }

    // Smooth scroll + GSAP reveal
    setTimeout(() => {
      section.scrollIntoView({ behavior: "smooth", block: "start" });
      if (typeof window.gsap !== "undefined") {
        gsap.fromTo(
          ".result-animate",
          { y: 36, opacity: 0, scale: 0.97 },
          {
            y: 0,
            opacity: 1,
            scale: 1,
            duration: 0.72,
            stagger: 0.08,
            ease: "power3.out",
            clearProps: "transform",
          }
        );
      }
    }, 120);
  }

  async function submitForIdentification(file) {
    clearError();
    const identifyBtn = $("identify-btn");
    identifyBtn.disabled = true;
    showLoadingOverlay();

    try {
      const formData = new FormData();
      formData.append("image", file);

      const response = await fetch("/api/identify", {
        method: "POST",
        body: formData,
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          payload.error || "Could not identify the character. Please try again."
        );
      }

      renderResults(payload);
    } catch (err) {
      showError(
        err && err.message
          ? err.message
          : "Network error while contacting the identification server."
      );
    } finally {
      hideLoadingOverlay();
      identifyBtn.disabled = !selectedFile;
    }
  }

  /* ----------------------------------------------------------------------
     Boot
     ---------------------------------------------------------------------- */
  document.addEventListener("DOMContentLoaded", () => {
    initPageLoaderAndIntro();
    initNavbar();
    initCursorEffects();
    initTiltAndMascot();
    initUploader();
    initTheaterTabs();
  });
})();
