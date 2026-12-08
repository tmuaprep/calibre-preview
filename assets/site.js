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
  const forms = [...document.querySelectorAll("form[data-enquiry]")];
  if (!forms.length) return;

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
})();
