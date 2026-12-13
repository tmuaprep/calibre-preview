// Calibre Admissions — V4 progressive site behaviour (CSP-friendly, zero inline styles)
(() => {
  // 1. Mobile navigation & mega-dropdowns
  const header = document.querySelector(".site-header");
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("nav");
  const dropdownTriggers = [...document.querySelectorAll("[data-dropdown]")];

  const closeDropdowns = (except = null) => {
    for (const btn of dropdownTriggers) {
      if (btn === except) continue;
      btn.setAttribute("aria-expanded", "false");
      btn.closest(".nav-item")?.classList.remove("open");
    }
  };

  for (const btn of dropdownTriggers) {
    const item = btn.closest(".nav-item");
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const willOpen = btn.getAttribute("aria-expanded") !== "true";
      closeDropdowns(btn);
      btn.setAttribute("aria-expanded", String(willOpen));
      item?.classList.toggle("open", willOpen);
    });
    item?.addEventListener("mouseleave", () => {
      if (window.innerWidth > 1080 && item.classList.contains("open")) {
        btn.setAttribute("aria-expanded", "false");
        item.classList.remove("open");
      }
    });
  }

  if (toggle && nav) {
    const setOpen = (open) => {
      toggle.setAttribute("aria-expanded", String(open));
      nav.classList.toggle("open", open);
      if (!open) closeDropdowns();
    };
    toggle.addEventListener("click", () => {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setOpen(false));
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        const openBtn = dropdownTriggers.find((b) => b.getAttribute("aria-expanded") === "true");
        if (openBtn) {
          closeDropdowns();
          openBtn.focus();
          return;
        }
        if (toggle.getAttribute("aria-expanded") === "true") {
          setOpen(false);
          toggle.focus();
        }
      }
    });
    document.addEventListener("click", (ev) => {
      if (header && !header.contains(ev.target)) {
        closeDropdowns();
        if (toggle.getAttribute("aria-expanded") === "true") setOpen(false);
      }
    });
    const mq = window.matchMedia("(min-width: 1081px)");
    mq.addEventListener("change", (ev) => {
      if (ev.matches) setOpen(false);
    });
  }

  // 2. Interactive Tabbed Subject & 2027 Test Explorer
  document.querySelectorAll(".explorer").forEach((explorer) => {
    const tabs = [...explorer.querySelectorAll('[role="tab"]')];
    const panels = [...explorer.querySelectorAll('[role="tabpanel"]')];
    if (!tabs.length || !panels.length) return;

    const activate = (tab, moveFocus = false) => {
      const targetId = tab.getAttribute("aria-controls");
      for (const t of tabs) {
        const selected = t === tab;
        t.setAttribute("aria-selected", String(selected));
        t.tabIndex = selected ? 0 : -1;
      }
      for (const p of panels) {
        p.hidden = p.id !== targetId;
      }
      if (moveFocus) tab.focus();
    };

    tabs.forEach((tab, idx) => {
      tab.addEventListener("click", () => activate(tab, false));
      tab.addEventListener("keydown", (ev) => {
        if (ev.key === "ArrowRight") {
          ev.preventDefault();
          activate(tabs[(idx + 1) % tabs.length], true);
        } else if (ev.key === "ArrowLeft") {
          ev.preventDefault();
          activate(tabs[(idx - 1 + tabs.length) % tabs.length], true);
        } else if (ev.key === "Home") {
          ev.preventDefault();
          activate(tabs[0], true);
        } else if (ev.key === "End") {
          ev.preventDefault();
          activate(tabs[tabs.length - 1], true);
        }
      });
    });
  });

  // 3. Sticky In-Page Subnav active-section highlight (pure class toggle, zero opacity hiding)
  const subnavLinks = [...document.querySelectorAll('.subnav-links a[href^="#"]')];
  if (subnavLinks.length && "IntersectionObserver" in window) {
    const pairs = subnavLinks
      .map((a) => ({ link: a, el: document.getElementById(a.getAttribute("href").slice(1)) }))
      .filter((p) => p.el);
    if (pairs.length) {
      const setCurrent = (id) => {
        for (const p of pairs) {
          const active = p.el.id === id;
          p.link.classList.toggle("is-active", active);
          if (active) p.link.setAttribute("aria-current", "location");
          else p.link.removeAttribute("aria-current");
        }
      };
      const io = new IntersectionObserver(
        (entries) => {
          const visible = entries.find((e) => e.isIntersecting);
          if (visible) setCurrent(visible.target.id);
        },
        { rootMargin: "-140px 0px -55% 0px", threshold: 0 },
      );
      pairs.forEach((p) => io.observe(p.el));
    }
  }

  // 4. Dynamic copyright year
  document.querySelectorAll("[data-year]").forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });

  // 5. Enquiry forms (supports /contact/, /schools/, and homepage inline advisor capture)
  // (No early return here: the letter portal below must still start on pages without a form.)
  const forms = [...document.querySelectorAll("form[data-enquiry]")];

  let turnstileLoaded = false;
  const preset = new URLSearchParams(location.search).get("type");

  for (const form of forms) {
    const ts = form.querySelector(".cf-turnstile");
    if (ts && ts.dataset.sitekey && !ts.dataset.sitekey.startsWith("REPLACE")) {
      if (!turnstileLoaded) {
        const s = document.createElement("script");
        s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
        s.async = true;
        document.head.appendChild(s);
        turnstileLoaded = true;
      }
    } else if (ts) {
      ts.remove();
    }

    const kindRadios = form.querySelectorAll('input[name="kind"][type="radio"]');
    const schoolOnly = form.querySelectorAll(".school-only");
    const syncKind = () => {
      if (!kindRadios.length) return;
      const radio = form.querySelector('input[name="kind"]:checked');
      if (!radio) return;
      const isSchool = radio.value === "school";
      schoolOnly.forEach((el) => {
        el.hidden = !isSchool;
      });
    };
    if (kindRadios.length) {
      kindRadios.forEach((r) => r.addEventListener("change", syncKind));
      if (preset === "school") {
        const r = form.querySelector('input[name="kind"][value="school"]');
        if (r) r.checked = true;
      }
      syncKind();
    }

    const status = form.querySelector(".form-status");
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const btn = form.querySelector('button[type="submit"]');
      status.className = "form-status";
      status.textContent = "";

      const data = Object.fromEntries(new FormData(form).entries());
      const name = String(data.name || "").trim();
      const email = String(data.email || "").trim();
      const message = String(data.message || "").trim();
      if (name.length < 2) {
        status.className = "form-status err";
        status.textContent = "Please enter your name.";
        form.querySelector('[name="name"]')?.focus();
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        status.className = "form-status err";
        status.textContent = "Please enter a valid email address.";
        form.querySelector('[name="email"]')?.focus();
        return;
      }
      if (message.length < 5) {
        status.className = "form-status err";
        status.textContent = "Please include a short note about what you are looking for.";
        form.querySelector('[name="message"]')?.focus();
        return;
      }

      btn.disabled = true;
      const original = btn.textContent;
      btn.textContent = "Sending…";
      try {
        const res = await fetch(form.action, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(data),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || "Something went wrong. Please email us directly.");
        form.reset();
        syncKind();
        status.className = "form-status ok";
        status.textContent = "Thanks, we have received your enquiry and will reply within one working day.";
        if (window.turnstile) window.turnstile.reset();
      } catch (err) {
        status.className = "form-status err";
        status.textContent = err.message;
        if (window.turnstile) window.turnstile.reset();
      } finally {
        btn.disabled = false;
        btn.textContent = original;
      }
    });
  }
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Key figures: each column rises into place as the row scrolls into view,
  // and the counted figures run up from 0 to their real value.
  const stats = document.querySelector("[data-stats]");
  if (stats && !calm.matches && "IntersectionObserver" in window) {
    const counters = [...stats.querySelectorAll("[data-count]")];
    const fmt = new Intl.NumberFormat("en-GB");
    counters.forEach((el) => { el.textContent = "0"; });
    stats.classList.add("is-armed");
    const run = (el, delay) => {
      const target = Number(el.dataset.count);
      const ms = target > 100 ? 1800 : 1100;
      const t0 = performance.now() + delay;
      const tick = (now) => {
        const t = Math.min(1, Math.max(0, (now - t0) / ms));
        el.textContent = fmt.format(Math.round(target * (1 - Math.pow(1 - t, 3))));
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      stats.classList.add("is-in");
      counters.forEach((el) => {
        const col = [...stats.querySelectorAll(".stats-grid > div")].indexOf(el.closest(".stats-grid > div"));
        run(el, 250 + col * 140);
      });
    }, { threshold: 0.35 });
    seen.observe(stats);
  }

  // Accordions: when a visitor opens a section, its text fades in line by line.
  // Lines are measured at the moment of opening, so they follow the real wrap.
  const lineIn = (p) => {
    if (!p.dataset.text) p.dataset.text = p.textContent.trim().replace(/\s+/g, " ");
    p.textContent = "";
    p.classList.add("is-split");
    const words = p.dataset.text.split(" ").map((w, i) => {
      if (i) p.append(" ");
      const span = document.createElement("span");
      span.className = "line-word"; // inline-block (CSS), so a hyphenated word never splits across lines
      span.textContent = w;
      p.append(span);
      return span;
    });
    let line = -1, top = null;
    words.forEach((w) => {
      if (w.offsetTop !== top) { top = w.offsetTop; line += 1; }
      w.style.animationDelay = `${line * 110}ms`;
    });
    p.classList.remove("is-lining");
    void p.offsetWidth; // restart the animation on every open
    p.classList.add("is-lining");
  };
  document.querySelectorAll(".dp-accordion details, .faq-cards details").forEach((d) => {
    let asked = false; // only animate opens the visitor makes, not ones open on load
    d.querySelector("summary")?.addEventListener("click", () => { asked = true; });
    d.addEventListener("toggle", () => {
      if (!d.open || !asked || calm.matches) return;
      asked = false;
      d.querySelectorAll(":scope > p").forEach(lineIn);
    });
  });

  // Hero film: a slow loop around Oxford behind the homepage hero. It stays a
  // still (its poster) until the visitor is fully through the letter portal,
  // and plays only when motion is welcome (not reduced motion or data saver).
  // Phones get a small file, and it pauses whenever the hero is off screen.
  const film = document.querySelector("[data-hero-video]");
  if (film) {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saver = navigator.connection && navigator.connection.saveData;
    const gate = document.querySelector("[data-portal]");
    const inside = () => !gate || gate.classList.contains("is-entered");
    let onScreen = true;
    const load = () => {
      if (still.matches || saver || film.getAttribute("src")) return;
      film.src = window.innerWidth < 700 ? film.dataset.srcSmall : film.dataset.src;
      film.preload = "auto";
    };
    const sync = () => {
      if (still.matches || saver || !inside()) { film.pause(); return; }
      load();
      if (onScreen) film.play().catch(() => {}); else film.pause();
    };
    // Start fetching as soon as the visitor heads for the doorway, so the film
    // is ready to roll the moment they are through.
    if (!inside()) {
      window.addEventListener("scroll", load, { once: true, passive: true });
      gate.querySelector("[data-portal-enter]")?.addEventListener("click", load);
    }
    document.addEventListener("calibre:portal-entered", sync);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }).observe(film);
    }
    still.addEventListener?.("change", sync);
    sync();
  }

  // Letter portal: zoom through the I of CALIBRE into the site.
  const portal = document.querySelector("[data-portal]");
  if (portal) {
    const pin = portal.querySelector("[data-portal-pin]");
    const veil = portal.querySelector("[data-portal-veil]");
    const zoom = portal.querySelector("[data-portal-zoom]");
    const enter = portal.querySelector("[data-portal-enter]");
    const fades = [...portal.querySelectorAll(".portal-kicker, .portal-cue, .portal-enter")];
    const heroBg = pin.querySelector(".hero-bg");
    const announce = pin.querySelector(".announce");
    const siteHeader = pin.querySelector(".site-header");
    const doorLines = [...portal.querySelectorAll(".portal-door-line")];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Header, announcement bar and hero copy are held back while the doorway is
    // narrow, so the I frames only the photograph; they play in as it opens.
    const held = [...pin.querySelectorAll(".announce, .site-header, .hero-main, .hero-foot")];
    let STEM = 0.497; // I stem width / I width, read from the SVG's data-stem
    let runway = 1, chrome = 0, maxScale = 40, dx = 0, dy = 0, queued = false, lastHeld = -1;
    // Once a visitor is through the doorway the portal is gone for the rest of
    // the visit: the runway collapses, so scrolling up stops at the top of the site.
    const KEY = "calibre-portal-entered";
    let entered = false;
    try { entered = sessionStorage.getItem(KEY) === "1"; } catch (e) { /* storage blocked */ }
    if (entered) portal.classList.add("is-entered");
    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const ease = (t) => t * t * (3 - 2 * t);

    const measure = () => {
      zoom.style.transform = "none";
      runway = Math.max(1, portal.offsetHeight - pin.offsetHeight);
      chrome = announce ? announce.offsetHeight : 0;
      if (siteHeader) portal.style.setProperty("--portal-header-h", `${siteHeader.offsetHeight}px`);
      const word = [...zoom.querySelectorAll(".portal-word")].find((s) => s.getClientRects().length);
      const door = word && word.querySelector(".portal-door-line");
      if (!door) return;
      STEM = parseFloat(word.dataset.stem) || STEM;
      const r = door.getBoundingClientRect();
      const z = zoom.getBoundingClientRect();
      const ox = r.left - z.left + r.width / 2;
      const oy = r.top - z.top + r.height / 2;
      zoom.style.transformOrigin = `${ox}px ${oy}px`;
      dx = z.width / 2 - ox;
      dy = z.height / 2 - oy;
      maxScale = Math.max(z.width / (r.width * STEM), z.height / (r.height * 0.7)) * 1.12;
    };

    const render = () => {
      queued = false;
      const p = entered ? 1 : clamp(window.scrollY / runway);
      const still = reduce.matches;
      const ui = 1 - clamp(p / 0.12);
      fades.forEach((el) => { el.style.opacity = ui; });
      const line = 1 - clamp(p / 0.22);
      doorLines.forEach((el) => { el.style.opacity = line; });
      if (still) {
        zoom.style.transform = "none";
        veil.style.opacity = 1 - clamp(p / 0.85);
        if (heroBg) heroBg.style.transform = "";
      } else {
        const t = ease(clamp(p / 0.92));
        const s = Math.pow(maxScale, t);
        const m = ease(clamp(p / 0.55));
        zoom.style.transform = `translate(${dx * m}px, ${dy * m}px) scale(${s})`;
        veil.style.opacity = 1 - clamp((p - 0.8) / 0.17);
        if (heroBg) heroBg.style.transform = `scale(${1 + 0.2 * (1 - ease(p))})`;
      }
      const c = still ? 1 : ease(clamp((p - 0.55) / 0.35));
      if (c !== lastHeld) {
        // Only touch styles when the value moves, so scrolling the rest of the page stays cheap.
        lastHeld = c;
        pin.style.setProperty("--portal-held", c);
        held.forEach((el) => {
          el.style.opacity = c < 1 ? c : "";
          if (el.classList.contains("hero-main")) el.style.transform = c < 1 ? `translateY(${(1 - c) * 1.5}rem)` : "";
        });
      }
      portal.classList.toggle("is-open", p >= 0.98);
      if (p >= 0.98 && !entered) return enterSite();
      // The header lives in the pinned stage, so once the stage scrolls away it
      // would go with it. Fix it to the top instead, as it is on every other page.
      portal.classList.toggle("is-past", window.scrollY >= runway + chrome);
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };
    // "Enter the site" (or clicking the word) glides through the doorway at a
    // set, unhurried pace instead of the browser's quick smooth scroll, so the
    // zoom reads as a journey. Any wheel, touch or key press hands control back.
    const ENTER_MS = 3200;
    const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    let glide = 0;
    const stopGlide = () => { if (glide) { cancelAnimationFrame(glide); glide = 0; } };
    ["wheel", "touchstart", "keydown", "mousedown"].forEach((t) => window.addEventListener(t, stopGlide, { passive: true }));
    const go = (smooth) => {
      stopGlide();
      // Through the doorway already: "Back to top" just goes to the top.
      if (entered) return window.scrollTo({ top: 0, behavior: smooth && !reduce.matches ? "smooth" : "instant" });
      const from = window.scrollY;
      if (!smooth || reduce.matches) return window.scrollTo({ top: runway, behavior: "instant" });
      // Coming back from further down the page ("Back to top") keeps the normal smooth scroll.
      if (from >= runway) return window.scrollTo({ top: runway, behavior: "smooth" });
      const ms = ENTER_MS * (1 - from / runway);
      const t0 = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - t0) / ms);
        window.scrollTo({ top: from + (runway - from) * easeInOut(t), behavior: "instant" });
        glide = t < 1 ? requestAnimationFrame(step) : 0;
      };
      glide = requestAnimationFrame(step);
    };

    const enterSite = () => {
      entered = true;
      stopGlide();
      try { sessionStorage.setItem(KEY, "1"); } catch (e) { /* storage blocked */ }
      const below = Math.max(0, window.scrollY - runway);
      portal.classList.add("is-entered");
      measure();
      window.scrollTo({ top: below, behavior: "instant" });
      render();
      document.dispatchEvent(new Event("calibre:portal-entered"));
    };

    // measure() clears the zoom to read the layout, so always render in the same
    // task: otherwise a phone's address bar showing or hiding (a resize) paints
    // one frame of the unzoomed word mid-scroll.
    const refresh = () => { measure(); render(); };
    refresh();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", refresh);
    reduce.addEventListener?.("change", refresh);
    document.fonts?.ready.then(refresh);
    veil.addEventListener("click", () => go(true));
    // "Back to top" on the homepage returns to the top of the site, not back out through the portal.
    document.querySelectorAll('a[href="#top"]').forEach((a) => a.addEventListener("click", (ev) => { ev.preventDefault(); go(true); }));
    enter?.addEventListener("click", (ev) => { ev.preventDefault(); go(true); });
    // Tabbing into the header or hero while the veil covers it opens the doorway at once.
    pin.addEventListener("focusin", (ev) => {
      if (ev.target !== enter && !entered && !portal.classList.contains("is-open")) go(false);
    });
  }
})();
