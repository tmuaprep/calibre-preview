// Calibre Admissions — Flagship Operations Dashboard (vanilla JS, zero dependencies)
// Security contract: all data rendered with textContent via h(); NEVER innerHTML.
"use strict";

const $ = (s, el = document) => el.querySelector(s);
const view = () => $("#view");
const render = (...kids) =>
  view().replaceChildren(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false && k !== ""));

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === "class") el.className = v;
    else if (k === "style") el.style.cssText = v; // CSSOM (allowed under strict CSP)
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "value") el.value = v;
    else if (k === "checked" || k === "disabled" || k === "selected" || k === "hidden") el[k] = Boolean(v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

function svgIcon(paths) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "ico");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  for (const d of paths) {
    const p = document.createElementNS(ns, "path");
    p.setAttribute("d", d);
    svg.appendChild(p);
  }
  return svg;
}

const ICONS = {
  users: ["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2", "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8", "M22 21v-2a4 4 0 0 0-3-3.87", "M16 3.13a4 4 0 0 1 0 7.75"],
  send: ["m22 2-7 20-4-9-9-4Z", "M22 2 11 13"],
  reply: ["M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"],
  inbox: ["M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z", "m22 8-10 6L2 8"],
};

async function api(path, { method = "GET", body } = {}) {
  const opts = { method, headers: { Accept: "application/json" }, credentials: "same-origin" };
  if (method !== "GET") {
    opts.headers["Content-Type"] = "application/json";
    opts.headers["X-Calibre-CSRF"] = "1";
    opts.body = JSON.stringify(body || {});
  }
  const res = await fetch("/api/admin" + path, opts);
  if (res.status === 401 || res.status === 403) {
    const b = await res.json().catch(() => ({}));
    throw new Error(b.error || "Your session has expired. Reload the page to sign in again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

let toastTimer;
function toast(msg, err = false) {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "toast show" + (err ? " err" : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = "toast"), 3800);
}

function modal(...content) {
  const d = $("#modal");
  const body = $("#modal-body");
  body.replaceChildren(...content);
  if (!d.open) d.showModal();
  return { close: () => d.close() };
}
$("#modal")?.addEventListener("click", (e) => {
  if (e.target.id === "modal") e.target.close();
});

// Mobile sidebar drawer
const sidebar = $("#sidebar");
const backdrop = $("#backdrop");
const menuBtn = $("#menu-btn");
function setDrawer(open) {
  sidebar?.classList.toggle("open", open);
  if (backdrop) backdrop.hidden = !open;
  menuBtn?.setAttribute("aria-expanded", String(open));
}
menuBtn?.addEventListener("click", () => setDrawer(!sidebar?.classList.contains("open")));
backdrop?.addEventListener("click", () => setDrawer(false));
$("#nav")?.addEventListener("click", (e) => {
  if (e.target.closest("a")) setDrawer(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && sidebar?.classList.contains("open")) setDrawer(false);
});

function syncChrome(stats) {
  const b = $("#enq-badge");
  if (b) {
    b.textContent = stats.newEnquiries || "";
    b.hidden = !stats.newEnquiries;
  }
  const sp = $("#send-pill");
  const st = $("#send-pill-text");
  if (sp && st) {
    sp.classList.toggle("live", Boolean(stats.sendingEnabled));
    sp.classList.toggle("paused", !stats.sendingEnabled);
    st.textContent = stats.sendingEnabled ? "Auto-sending ON" : "Sending paused";
  }
}

const fmtDate = (iso) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";
const initials = (name, email) => {
  const src = (name || email || "CA").trim();
  const parts = src.split(/\s+/);
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : src.slice(0, 2)).toUpperCase();
};
const STATUS_PILL = {
  active: "green", replied: "blue", unsubscribed: "red", bounced: "red", do_not_contact: "red",
  queued: "", in_sequence: "amber", sending: "blue", needs_review: "red", completed: "", stopped: "", failed: "red",
  draft: "", paused: "amber", archived: "", sent: "green", test: "blue", new: "teal", in_progress: "blue", closed: "",
  family: "blue", school: "amber",
};
const pill = (s) => h("span", { class: `pill ${STATUS_PILL[s] ?? ""}` }, String(s || "").replace(/_/g, " "));
const field = (label, input) => h("label", { class: "f" }, h("span", {}, label), input);
const loading = () => render(h("div", { class: "empty" }, "Loading…"));
const fail = (e) => render(h("div", { class: "banner err" }, e.message));

function progress(pct, cls = "") {
  const fill = h("div", { class: `prog-fill ${cls}` });
  fill.style.width = `${Math.max(0, Math.min(100, Math.round(pct)))}%`;
  return h("div", { class: "prog-track" }, fill);
}

function kpi(label, val, hint, iconKey, { extra = null, teal = false } = {}) {
  return h("div", { class: "card kpi" },
    h("div", { class: "kpi-top" },
      h("div", { class: "label" }, label),
      iconKey && h("span", { class: "kpi-ico" + (teal ? " teal" : "") }, svgIcon(ICONS[iconKey]))),
    h("div", { class: "val" }, val),
    extra,
    h("div", { class: "hint" }, hint));
}

// ---------------------------------------------------------------- Overview
async function overview() {
  const [s, enqRes] = await Promise.all([api("/stats"), api("/enquiries")]);
  syncChrome(s);
  const c = s.contacts, e = s.enrollments;
  const totalContacts = Object.values(c).reduce((a, b) => a + b, 0);
  const replied = e.replied || 0;
  const sentContacts = (e.in_sequence || 0) + (e.completed || 0) + replied + (e.unsubscribed || 0) + (e.bounced || 0);
  const pending = (e.queued || 0) + (e.in_sequence || 0);
  const capPct = s.dailyCap ? (s.sends.today / s.dailyCap) * 100 : 0;

  const gmailBadge = h("span", { class: "pill" }, "Gmail: checking…");
  api("/gmail/status")
    .then((g) => {
      gmailBadge.className = "pill " + (g.connected ? "green" : "amber");
      gmailBadge.textContent = g.connected ? `Gmail connected` : "Gmail not connected";
    })
    .catch(() => { gmailBadge.textContent = "Gmail unavailable"; });

  const toggle = h("input", {
    type: "checkbox",
    checked: s.sendingEnabled,
    onchange: async (ev) => {
      const on = ev.target.checked;
      if (on && !confirm("Turn on automatic sending? Emails will go out from your Gmail account within your sending window.")) {
        ev.target.checked = false;
        return;
      }
      try {
        await api("/settings", { method: "PUT", body: { sending_enabled: on } });
        toast(on ? "Sending is ON" : "Sending paused");
        route();
      } catch (err) {
        toast(err.message, true);
        ev.target.checked = !on;
      }
    },
  });

  const days = [];
  for (let i = 13; i >= 0; i--) days.push(new Date(Date.now() - i * 86400000).toISOString().slice(0, 10));
  const map = Object.fromEntries(s.daily.map((d) => [d.day, d.n]));
  const maxDay = Math.max(1, ...days.map((d) => map[d] || 0));

  const pipeItems = [
    ["Queued", e.queued || 0, ""],
    ["In sequence", e.in_sequence || 0, "amber"],
    ["Replied", e.replied || 0, "teal"],
    ["Completed", e.completed || 0, "green"],
    ["Opted out / bounced", (e.unsubscribed || 0) + (e.bounced || 0) + (e.failed || 0), "red"],
  ];
  const pipeTotal = Math.max(1, pipeItems.reduce((a, [, n]) => a + n, 0));
  const recentEnq = (enqRes.rows || []).slice(0, 4);

  render(
    h("div", { class: "head" },
      h("div", {}, h("h1", {}, "Operations Overview"), h("p", { class: "sub" }, "Oxbridge admissions enquiries, school outreach and live sending status")),
      h("div", { class: "row" },
        gmailBadge,
        h("label", { class: "switch" }, toggle, h("strong", {}, s.sendingEnabled ? "Sending ON" : "Sending paused")),
        h("button", {
          class: "btn",
          onclick: async () => {
            try {
              const r = await api("/run-now", { method: "POST" });
              toast(r.send?.sent ? `Sent to ${r.send.to}` : `No email sent: ${r.send?.reason || r.skipped || "ok"}`);
              route();
            } catch (err) { toast(err.message, true); }
          },
        }, "Run sender now"),
        h("button", { class: "btn primary", onclick: () => editContact() }, "+ Add contact"))),
    !s.gmailConfigured && h("div", { class: "banner warn" }, "Gmail is not connected yet, so automated outreach cannot send. Add Google OAuth secrets via wrangler to enable sending."),
    Boolean(s.lastError) && h("div", { class: "banner err" }, "Sending paused automatically after an error: ", s.lastError),
    s.needsReview > 0 && h("div", { class: "banner err" }, `${s.needsReview} email(s) were sent but not fully recorded. Verify those threads in Gmail before resuming sending.`),
    h("div", { class: "grid g4" },
      kpi("Contacts", totalContacts.toLocaleString("en-GB"), `${c.active || 0} active · ${(c.unsubscribed || 0) + (c.do_not_contact || 0)} opted out`, "users"),
      kpi("Sent today", `${s.sends.today} / ${s.dailyCap}`, `${s.sends.week} this week · ${s.sends.total} all time`, "send", { extra: progress(capPct, capPct >= 90 ? "amber" : "teal") }),
      kpi("Reply rate", sentContacts ? `${Math.round((replied / sentContacts) * 100)}%` : "—", `${replied} replies from ${sentContacts} contacted`, "reply"),
      kpi("New enquiries", s.newEnquiries, h("a", { href: "#/enquiries" }, "Open enquiries inbox →"), "inbox", { teal: s.newEnquiries > 0 })),
    h("div", { class: "grid g2 mt-16" },
      h("div", { class: "card" },
        h("div", { class: "card-head" }, h("h2", {}, "Emails sent, last 14 days"), h("span", { class: "small muted" }, `${s.sends.week} in last 7d`)),
        h("div", { class: "bars" }, days.map((d) => {
          const n = map[d] || 0;
          const fill = h("div", { class: "bar-fill", title: `${d}: ${n}` });
          fill.style.height = `${Math.max(n ? 10 : 3, (n / maxDay) * 100)}%`;
          return h("div", { class: "bar-col" }, h("span", { class: "bar-num" }, n || ""), fill);
        })),
        h("div", { class: "bars-x" }, days.map((d, i) => h("span", {}, i % 2 ? "" : d.slice(8))))),
      h("div", { class: "card" },
        h("div", { class: "card-head" }, h("h2", {}, "Outreach pipeline"), h("a", { class: "small", href: "#/campaigns" }, "View campaigns →")),
        h("div", { class: "pipe-list" }, pipeItems.map(([label, n, cls]) =>
          h("div", { class: "pipe-row" },
            h("div", { class: "pipe-meta" }, h("span", {}, label), h("strong", {}, n)),
            progress((n / pipeTotal) * 100, cls)))))),
    h("div", { class: "grid g2 mt-16" },
      h("div", { class: "card" },
        h("div", { class: "card-head" }, h("h2", {}, `Up next (${pending} waiting)`), h("a", { class: "small", href: "#/activity" }, "Full activity →")),
        s.upcoming.length
          ? h("table", {}, h("tbody", {}, s.upcoming.map((u) => h("tr", {},
              h("td", {}, h("div", {}, h("strong", {}, u.name || u.email)), h("div", { class: "small muted" }, u.school)),
              h("td", { class: "small" }, u.campaign, h("div", { class: "muted" }, `Email ${u.next_step + 1}`)),
              h("td", { class: "small muted" }, fmtDate(u.next_send_at))))))
          : h("p", { class: "muted" }, "Nothing queued. Enrol contacts into an active campaign to populate the queue.")),
      h("div", { class: "card" },
        h("div", { class: "card-head" }, h("h2", {}, "Recent website enquiries"), h("a", { class: "small", href: "#/enquiries" }, `All ${enqRes.rows.length} →`)),
        recentEnq.length
          ? h("div", {}, recentEnq.map((q) => h("div", { class: "enq-preview-item" },
              h("div", { class: "row" }, h("strong", {}, q.name), pill(q.kind), pill(q.status), h("span", { class: "spacer" }), h("span", { class: "small muted" }, fmtDate(q.created_at))),
              h("div", { class: "small muted" }, [q.school, q.course, q.entry_year && `Entry ${q.entry_year}`].filter(Boolean).join(" · ") || q.email),
              h("div", { class: "small" }, q.message.length > 120 ? q.message.slice(0, 120) + "…" : q.message))))
          : h("p", { class: "muted" }, "No website enquiries received yet."))),
    s.sends.failed_week ? h("div", { class: "banner warn mt-16" }, `${s.sends.failed_week} sends failed this week. Review details in Activity.`) : null,
  );
}

// ---------------------------------------------------------------- Enquiries
const enqState = { status: "", kind: "", q: "" };
async function enquiries() {
  const { rows } = await api("/enquiries");
  const counts = rows.reduce((a, r) => ((a[r.status] = (a[r.status] || 0) + 1), a), {});
  const newCount = counts.new || 0;
  const b = $("#enq-badge");
  if (b) { b.textContent = newCount || ""; b.hidden = !newCount; }

  const drawList = () => {
    const q = enqState.q.trim().toLowerCase();
    const filtered = rows.filter((e) => {
      if (enqState.status && e.status !== enqState.status) return false;
      if (enqState.kind && e.kind !== enqState.kind) return false;
      if (q && ![e.name, e.email, e.school, e.role, e.course, e.message].join(" ").toLowerCase().includes(q)) return false;
      return true;
    });
    const host = $("#enq-list");
    if (!host) return;
    host.replaceChildren(
      filtered.length
        ? h("div", { class: "grid" }, filtered.map((e) => {
            const subject = encodeURIComponent(`Re: Calibre Admissions enquiry${e.course ? ` (${e.course})` : ""}`);
            const meta = [
              e.course && `Course: ${e.course}`,
              e.entry_year && `Entry ${e.entry_year}`,
              e.school && `School: ${e.school}`,
              e.role && `Role: ${e.role}`,
              e.phone && `Tel: ${e.phone}`,
            ].filter(Boolean);
            return h("div", { class: `card enq-card ${e.status === "new" ? "is-new" : e.status === "in_progress" ? "is-progress" : ""}` },
              h("div", { class: "row" },
                h("strong", {}, e.name),
                pill(e.kind === "school" ? "school" : "family"),
                pill(e.status),
                h("span", { class: "spacer" }),
                h("span", { class: "small muted" }, fmtDate(e.created_at))),
              h("div", { class: "row small" },
                h("a", { href: `mailto:${e.email}?subject=${subject}` }, e.email),
                meta.length ? h("div", { class: "meta-chips" }, meta.map((m) => h("span", { class: "meta-chip" }, m))) : null),
              h("pre", { class: "preview" }, e.message),
              h("div", { class: "row" },
                h("a", { class: "btn sm primary", href: `mailto:${e.email}?subject=${subject}` }, "Reply via Email"),
                h("button", {
                  class: "btn sm",
                  onclick: () => editContact(null, {
                    email: e.email,
                    name: e.name,
                    greeting_name: (e.name || "").split(/\s+/)[0] || "",
                    school: e.school || "",
                    role: e.role || "",
                    segment: e.kind === "school" ? "uk" : "international",
                    priority: 1,
                    tz: "Europe/London",
                    notes: `Saved from website ${e.kind} enquiry (${e.course || "Oxbridge"}, ${e.entry_year || ""}).`,
                  }),
                }, "Save to Contacts"),
                ["new", "in_progress", "closed"].map((st) =>
                  h("button", {
                    class: "btn sm" + (e.status === st ? " teal" : ""),
                    onclick: async () => { await api(`/enquiries/${e.id}`, { method: "PUT", body: { status: st } }); toast(`Marked ${st.replace("_", " ")}`); route(); },
                  }, st.replace("_", " "))),
                h("span", { class: "spacer" }),
                h("button", {
                  class: "btn sm danger",
                  onclick: async () => { if (!confirm("Delete this enquiry?")) return; await api(`/enquiries/${e.id}`, { method: "DELETE" }); toast("Deleted"); route(); },
                }, "Delete")));
          }))
        : h("div", { class: "card empty" }, rows.length ? "No enquiries match your current filter." : "No enquiries received yet."),
    );
  };

  const chip = (val, label, count) =>
    h("button", {
      type: "button",
      class: "chip" + (enqState.status === val ? " active" : ""),
      onclick: () => { enqState.status = val; enquiries(); },
    }, label, h("b", {}, count));

  render(
    h("div", { class: "head" },
      h("div", {}, h("h1", {}, "Enquiries Inbox"), h("p", { class: "sub" }, `${rows.length} total · ${newCount} new`)),
      h("div", { class: "chip-row" },
        chip("", "All", rows.length),
        chip("new", "New", counts.new || 0),
        chip("in_progress", "In progress", counts.in_progress || 0),
        chip("closed", "Closed", counts.closed || 0))),
    h("div", { class: "row mb-16" },
      h("input", {
        type: "search",
        placeholder: "Search applicant, email, school, course…",
        value: enqState.q,
        oninput: (ev) => { enqState.q = ev.target.value; drawList(); },
      }),
      h("select", { onchange: (ev) => { enqState.kind = ev.target.value; drawList(); } },
        [["", "All audiences"], ["family", "Families & students"], ["school", "Schools & counsellors"]].map(([v, l]) =>
          h("option", { value: v, selected: enqState.kind === v }, l)))),
    h("div", { id: "enq-list" }),
  );
  drawList();
}

// ---------------------------------------------------------------- Contacts
const contactState = { q: "", segment: "", priority: "", status: "", country: "", offset: 0 };
function exportCsv(rows) {
  const cols = ["email", "name", "greeting_name", "role", "school", "country", "region", "segment", "priority", "status", "tz", "notes"];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = h("a", { href: url, download: `calibre-contacts-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function contacts() {
  const p = new URLSearchParams(Object.entries(contactState).filter(([, v]) => v !== "" && v !== 0));
  p.set("limit", "100");
  const data = await api("/contacts?" + p);
  const set = (k) => (ev) => { contactState[k] = ev.target.value; contactState.offset = 0; route(); };
  let qTimer;
  const search = h("input", {
    type: "search",
    placeholder: "Search name, email, school, role…",
    value: contactState.q,
    oninput: (ev) => { clearTimeout(qTimer); qTimer = setTimeout(() => { contactState.q = ev.target.value; contactState.offset = 0; route(); }, 320); },
  });
  const sel = (k, opts) => h("select", { onchange: set(k) }, opts.map(([v, l]) => h("option", { value: v, selected: contactState[k] === v }, l)));

  render(
    h("div", { class: "head" },
      h("div", {}, h("h1", {}, "Contacts"), h("p", { class: "sub" }, `${data.total.toLocaleString("en-GB")} matching school & counsellor records`)),
      h("div", { class: "row" },
        h("button", { class: "btn", disabled: !data.rows.length, onclick: () => exportCsv(data.rows) }, "Export CSV"),
        h("button", { class: "btn", onclick: importDialog }, "Import CSV"),
        h("button", { class: "btn primary", onclick: () => editContact() }, "+ Add contact"))),
    h("div", { class: "row mb-12" },
      search,
      sel("segment", [["", "All segments"], ["uk", "UK schools"], ["international", "International"]]),
      sel("priority", [["", "Any priority"], ["1", "Priority 1"], ["2", "Priority 2"], ["3", "Priority 3"]]),
      sel("status", [["", "Any status"], ["active", "Active"], ["replied", "Replied"], ["unsubscribed", "Unsubscribed"], ["bounced", "Bounced"], ["do_not_contact", "Do not contact"]]),
      sel("country", [["", "All countries"], ...data.countries.map((c) => [c.country, `${c.country || "—"} (${c.n})`])])),
    data.rows.length
      ? h("div", { class: "tbl" }, h("table", {},
          h("thead", {}, h("tr", {}, ["Priority", "Contact", "School", "Role", "Country", "Status"].map((t) => h("th", {}, t)))),
          h("tbody", {}, data.rows.map((r) => {
            let ex = {};
            try { ex = JSON.parse(r.extra || "{}"); } catch {}
            return h("tr", { class: "click", onclick: () => contactDetail(r.id) },
              h("td", {}, h("span", { class: `pill ${r.priority === 1 ? "blue" : ""}` }, `P${r.priority}`)),
              h("td", {}, h("div", { class: "contact-cell" },
                h("span", { class: "avatar", "aria-hidden": "true" }, initials(r.name, r.email)),
                h("div", {}, h("div", {}, h("strong", {}, r.name || "—")), h("div", { class: "small muted" }, r.email)))),
              h("td", {}, h("div", {}, r.school), ex.oxbridge_offers != null && h("div", { class: "small muted" }, `${ex.oxbridge_offers} Oxbridge offers · Rank #${ex.oxbridge_rank}`)),
              h("td", { class: "small" }, r.role),
              h("td", { class: "small" }, r.country),
              h("td", {}, pill(r.status)));
          }))))
      : h("div", { class: "card empty" }, "No contacts match these filters."),
    h("div", { class: "row mt-16" },
      h("button", { class: "btn sm", disabled: contactState.offset === 0, onclick: () => { contactState.offset = Math.max(0, contactState.offset - 100); route(); } }, "← Previous"),
      h("span", { class: "small muted" }, `${data.total ? contactState.offset + 1 : 0}–${Math.min(contactState.offset + 100, data.total)} of ${data.total}`),
      h("button", { class: "btn sm", disabled: contactState.offset + 100 >= data.total, onclick: () => { contactState.offset += 100; route(); } }, "Next →")),
  );
}

async function contactDetail(id) {
  try {
    const { contact: c, history, enrollments } = await api(`/contacts/${id}`);
    let extra = {};
    try { extra = JSON.parse(c.extra || "{}"); } catch {}
    const m = modal(
      h("div", { class: "head" }, h("div", {}, h("h1", {}, c.name || c.email), h("p", { class: "sub" }, [c.role, c.school].filter(Boolean).join(" · "))), pill(c.status)),
      h("dl", { class: "kv" },
        h("dt", {}, "Email"), h("dd", {}, h("a", { href: `mailto:${c.email}` }, c.email)),
        h("dt", {}, "Greeting"), h("dd", {}, `Dear ${c.greeting_name || "—"},`),
        h("dt", {}, "Country / tz"), h("dd", {}, `${c.country || "—"} · ${c.tz}`),
        h("dt", {}, "Priority / segment"), h("dd", {}, `P${c.priority} · ${c.segment}`),
        extra.oxbridge_offers != null && [h("dt", {}, "Oxbridge record"), h("dd", {}, `${extra.oxbridge_offers} offers from ${extra.oxbridge_applicants} applicants (rank #${extra.oxbridge_rank})`)],
        c.notes && [h("dt", {}, "Notes"), h("dd", {}, c.notes)]),
      h("h2", { class: "mt-20" }, "Campaigns"),
      enrollments.length
        ? h("table", {}, h("tbody", {}, enrollments.map((e) => h("tr", {},
            h("td", {}, e.campaign),
            h("td", {}, pill(e.status)),
            h("td", { class: "small muted" }, `next: ${fmtDate(e.next_send_at)}`),
            h("td", {}, ["queued", "in_sequence"].includes(e.status) && h("button", { class: "btn sm", onclick: async () => { await api(`/enrollments/${e.id}/stop`, { method: "POST" }); toast("Stopped"); contactDetail(id); } }, "Stop"))))))
        : h("p", { class: "muted small" }, "Not enrolled in any campaign."),
      h("h2", { class: "mt-20" }, "Email history"),
      history.length
        ? h("table", {}, h("tbody", {}, history.map((s) => h("tr", {},
            h("td", { class: "small" }, fmtDate(s.sent_at)),
            h("td", {}, s.subject),
            h("td", {}, pill(s.status)),
            h("td", { class: "small muted" }, s.error || "")))))
        : h("p", { class: "muted small" }, "No emails sent yet."),
      h("div", { class: "row mt-20" },
        h("button", { class: "btn", onclick: () => editContact(c) }, "Edit"),
        c.status === "replied" && h("button", {
          class: "btn",
          onclick: async () => {
            if (!confirm("Re-activate this person for automated emails? They have replied before.")) return;
            try { await api(`/contacts/${id}`, { method: "PUT", body: { status: "active", confirm_reactivate: true } }); toast("Re-activated"); m.close(); route(); }
            catch (e) { toast(e.message, true); }
          },
        }, "Re-activate"),
        c.status !== "do_not_contact" && h("button", {
          class: "btn",
          onclick: async () => {
            if (!confirm("Mark as do-not-contact? This permanently suppresses the address.")) return;
            await api(`/contacts/${id}`, { method: "PUT", body: { status: "do_not_contact" } });
            toast("Suppressed"); m.close(); route();
          },
        }, "Do not contact"),
        h("span", { class: "spacer" }),
        h("button", {
          class: "btn danger",
          onclick: async () => {
            if (!confirm(`Delete ${c.email}? (Unsubscribed addresses remain suppressed.)`)) return;
            await api(`/contacts/${id}`, { method: "DELETE" });
            toast("Deleted"); m.close(); route();
          },
        }, "Delete"),
        h("button", { class: "btn", onclick: () => m.close() }, "Close")),
    );
  } catch (e) { toast(e.message, true); }
}

function editContact(c = null, defaults = null) {
  const v = c || defaults || { segment: "international", priority: 2, tz: "Europe/London", status: "active" };
  const inp = (k, type = "text") => h("input", { type, name: k, value: v[k] ?? "" });
  const form = h("form", {
    class: "form-grid",
    onsubmit: async (ev) => {
      ev.preventDefault();
      const body = Object.fromEntries(new FormData(form).entries());
      try {
        if (c) { delete body.email; await api(`/contacts/${c.id}`, { method: "PUT", body }); }
        else await api("/contacts", { method: "POST", body });
        toast("Contact saved");
        $("#modal").close();
        route();
      } catch (e) { toast(e.message, true); }
    },
  },
    field("Email", c ? h("input", { type: "email", value: c.email, disabled: true }) : inp("email", "email")),
    field("Full name", inp("name")),
    field("Greeting (after 'Dear')", inp("greeting_name")),
    field("Role", inp("role")),
    field("School", inp("school")),
    field("Country", inp("country")),
    field("Segment", h("select", { name: "segment" }, [["international", "International"], ["uk", "UK"]].map(([val, l]) => h("option", { value: val, selected: v.segment === val }, l)))),
    field("Priority", h("select", { name: "priority" }, [1, 2, 3].map((n) => h("option", { value: n, selected: Number(v.priority) === n }, `Priority ${n}`)))),
    field("Time zone (IANA)", inp("tz")),
    field("Region", inp("region")),
    h("div", { class: "full" }, field("Notes", h("textarea", { name: "notes", class: "short" }, v.notes || ""))),
    h("div", { class: "full row mt-16" },
      h("button", { class: "btn primary", type: "submit" }, "Save contact"),
      h("button", { class: "btn", type: "button", onclick: () => $("#modal").close() }, "Cancel")));
  modal(h("h1", { class: "mb-16" }, c ? "Edit contact" : "Add contact"), form);
}

function importDialog() {
  const ta = h("textarea", { placeholder: "email,name,role,school,country,segment,priority\njane@school.org,Jane Smith,Head of Careers,Example School,Singapore,international,1" });
  const file = h("input", { type: "file", accept: ".csv,text/csv", onchange: async (e) => { const f = e.target.files[0]; if (f) ta.value = await f.text(); } });
  modal(
    h("h1", {}, "Import contacts"),
    h("p", { class: "muted small" }, "CSV with header row ('email' required). Optional: name, greeting_name, role, school, country, region, segment (uk or international), priority (1 to 3), tz, notes. Existing emails are skipped and unsubscribed addresses remain suppressed."),
    h("div", { class: "mb-12" }, file),
    ta,
    h("div", { class: "row mt-16" },
      h("button", {
        class: "btn primary",
        onclick: async () => {
          try {
            const r = await api("/contacts/import", { method: "POST", body: { csv: ta.value } });
            toast(`Added ${r.added}, skipped ${r.skipped}`);
            if (r.errors.length) alert(r.errors.join("\n"));
            $("#modal").close();
            route();
          } catch (e) { toast(e.message, true); }
        },
      }, "Import contacts"),
      h("button", { class: "btn", onclick: () => $("#modal").close() }, "Cancel")));
}

// ---------------------------------------------------------------- Campaigns
const TEMPLATES = {
  international: {
    name: "International schools · intro",
    steps: [
      { subject: "Oxbridge support for {{school}} students", delay_days: 0, body: `Dear {{greeting_name}},

I'm writing from Calibre Admissions. We're a team of current Oxford and Cambridge undergraduates who help students prepare for Oxford and Cambridge: the admissions tests (ESAT, TMUA and TARA), personal statements and interviews.

As you'll know, Oxford moved to the UAT-UK tests this cycle, so most Oxbridge STEM and social science applicants now sit ESAT, TMUA or TARA in October. Our tutors took these papers recently and scored at the very top. We also run tmua.io, a TMUA practice platform used by more than 7,000 students.

We work with counsellors at international schools, usually through a short online briefing for Year 12 students and parents, followed by mock interviews for shortlisted candidates in November and December.

Would a 15-minute call be useful at some point this term? If someone else at {{school}} looks after Oxbridge applicants, I'd be grateful if you could point me to them.

Best wishes,
{{sender_name}}` },
      { subject: "", delay_days: 5, body: `Dear {{greeting_name}},

I'm following up on my note below in case it got buried. If it would help, I'm happy to send a one-page summary of the 2027 admissions test changes that you can share with students and parents, with no obligation.

Best wishes,
{{sender_name}}` },
      { subject: "", delay_days: 8, body: `Dear {{greeting_name}},

I won't keep filling your inbox, so this is my last note. If Oxbridge support would be useful for your students later in the year, just reply and I'll pick it up then.

With best wishes,
{{sender_name}}` },
    ],
  },
  uk: {
    name: "UK sixth forms · intro",
    steps: [
      { subject: "Oxbridge preparation for your sixth formers", delay_days: 0, body: `Dear {{greeting_name}},

I'm writing from Calibre Admissions. We're a team of current Oxford and Cambridge undergraduates who support Oxbridge applicants with admissions tests, personal statements and interviews.

With Oxford now using ESAT, TMUA and TARA alongside Cambridge, many of {{school}}'s applicants will be preparing for the same October tests. Our tutors sat these papers recently and scored at the very top, and we run tmua.io, a TMUA practice platform with more than 7,000 students.

We work alongside sixth-form teams to add to what you already offer: an Oxbridge briefing for Year 12, in person in London or online, and subject-specific mock interviews for shortlisted students.

Would a short call be useful? If someone else coordinates Oxbridge applications at {{school}}, I'd be grateful for a pointer.

Best wishes,
{{sender_name}}` },
      { subject: "", delay_days: 5, body: `Dear {{greeting_name}},

I'm following up on my note below. If it's useful, I can send a one-page summary of the 2027 admissions test changes for your Year 12 students and parents. You'd be welcome to share it with no strings attached.

Best wishes,
{{sender_name}}` },
      { subject: "", delay_days: 8, body: `Dear {{greeting_name}},

This is my last note, as I don't want to crowd your inbox. If support for your Oxbridge applicants would help later in the year, just reply and I'll be in touch.

With best wishes,
{{sender_name}}` },
    ],
  },
};

async function campaigns() {
  const { rows } = await api("/campaigns");
  render(
    h("div", { class: "head" },
      h("div", {}, h("h1", {}, "Campaigns"), h("p", { class: "sub" }, "Threaded email sequences that pause automatically on reply")),
      h("div", { class: "row" },
        h("button", { class: "btn", onclick: () => campaignEditor(null, TEMPLATES.international) }, "International template"),
        h("button", { class: "btn", onclick: () => campaignEditor(null, TEMPLATES.uk) }, "UK template"),
        h("button", { class: "btn primary", onclick: () => campaignEditor(null, { name: "", steps: [{ subject: "", body: "Dear {{greeting_name}},\n\n\n\nBest wishes,\n{{sender_name}}", delay_days: 0 }] }) }, "+ New blank"))),
    rows.length
      ? h("div", { class: "tbl" }, h("table", {},
          h("thead", {}, h("tr", {}, ["Campaign", "Status", "Steps", "Enrolled", "Waiting", "Sent", "Replies", ""].map((t) => h("th", {}, t)))),
          h("tbody", {}, rows.map((r) => {
            const pct = r.enrolled ? Math.round((r.replied / Math.max(1, r.enrolled - r.pending)) * 100) || 0 : 0;
            return h("tr", { class: "click", onclick: () => (location.hash = `#/campaigns/${r.id}`) },
              h("td", {}, h("strong", {}, r.name)),
              h("td", {}, pill(r.status)),
              h("td", {}, r.steps.length),
              h("td", {}, r.enrolled),
              h("td", {}, r.pending),
              h("td", {}, r.sent),
              h("td", {}, h("span", {}, `${r.replied} (${pct}%)`), h("span", { class: "mini-rate" }, progress(pct, "teal"))),
              h("td", { class: "muted" }, "→"));
          }))))
      : h("div", { class: "card empty" }, "No campaigns yet. Start from the UK or International school counsellor templates above."),
  );
}

async function campaignDetail(id) {
  const { campaign: cp, enrollments } = await api(`/campaigns/${id}`);
  const setStatus = async (status) => {
    if (status === "active" && !confirm(`Activate “${cp.name}”? Queued contacts will begin receiving emails while sending is ON.`)) return;
    try { await api(`/campaigns/${id}`, { method: "PUT", body: { status } }); toast(`Campaign ${status}`); route(); } catch (e) { toast(e.message, true); }
  };
  const counts = enrollments.reduce((a, e) => ((a[e.status] = (a[e.status] || 0) + 1), a), {});
  render(
    h("div", { class: "head" },
      h("div", {}, h("p", { class: "sub" }, h("a", { href: "#/campaigns" }, "← Back to campaigns")), h("h1", {}, cp.name), h("p", { class: "sub" }, pill(cp.status), ` · ${cp.steps.length} emails · ${enrollments.length} contacts`)),
      h("div", { class: "row" },
        h("button", { class: "btn", onclick: () => campaignEditor(cp) }, "Edit emails"),
        h("button", { class: "btn", onclick: () => enrollDialog(cp) }, "Add contacts"),
        cp.status === "active" ? h("button", { class: "btn", onclick: () => setStatus("paused") }, "Pause") : h("button", { class: "btn primary", onclick: () => setStatus("active") }, "Activate"),
        h("button", { class: "btn danger", onclick: async () => { if (!confirm("Delete this campaign? (Campaigns with sent emails are archived.)")) return; await api(`/campaigns/${id}`, { method: "DELETE" }); location.hash = "#/campaigns"; } }, "Delete"))),
    h("div", { class: "grid g4" },
      kpi("Waiting", (counts.queued || 0) + (counts.in_sequence || 0), "queued or mid-sequence", "send"),
      kpi("Completed", counts.completed || 0, "all emails sent, no reply", "users"),
      kpi("Replied", counts.replied || 0, "sequence stopped automatically", "reply", { teal: (counts.replied || 0) > 0 }),
      kpi("Opted out / bounced", (counts.unsubscribed || 0) + (counts.bounced || 0) + (counts.failed || 0), "suppressed addresses", "inbox")),
    h("div", { class: "grid g2 mt-16" },
      cp.steps.map((s, i) => h("div", { class: "card" },
        h("div", { class: "card-head" },
          h("h2", {}, i === 0 ? "Email 1" : `Follow-up ${i} · +${s.delay_days} days`),
          h("div", { class: "row" },
            h("button", { class: "btn sm", onclick: () => previewDialog(cp.id, i) }, "Preview"),
            h("button", { class: "btn sm", onclick: async () => { try { const r = await api(`/campaigns/${id}/test`, { method: "POST", body: { step: i } }); toast(`Test sent to ${r.to}`); } catch (e) { toast(e.message, true); } } }, "Send test"))),
        h("p", { class: "small mb-12" }, h("strong", {}, s.subject || "Re: (same thread)")),
        h("pre", { class: "preview" }, s.body)))),
    h("h2", { class: "mt-20" }, "Enrolled contacts"),
    enrollments.length
      ? h("div", { class: "tbl" }, h("table", {}, h("thead", {}, h("tr", {}, ["Contact", "School", "Status", "Next email", "Last sent", ""].map((t) => h("th", {}, t)))),
          h("tbody", {}, enrollments.map((e) => h("tr", {},
            h("td", {}, h("a", { href: "#", onclick: (ev) => { ev.preventDefault(); contactDetail(e.contact_id); } }, e.name || e.email)),
            h("td", { class: "small" }, e.school),
            h("td", {}, pill(e.status)),
            h("td", { class: "small" }, ["queued", "in_sequence"].includes(e.status) ? `#${e.next_step + 1} · ${fmtDate(e.next_send_at)}` : "—"),
            h("td", { class: "small muted" }, fmtDate(e.last_sent_at)),
            h("td", {}, ["queued", "in_sequence"].includes(e.status) && h("button", { class: "btn sm", onclick: async () => { await api(`/enrollments/${e.id}/stop`, { method: "POST" }); toast("Stopped"); route(); } }, "Stop")))))))
      : h("div", { class: "card empty" }, "No contacts enrolled yet. Use “Add contacts” above."),
  );
}

function campaignEditor(cp, tpl) {
  const src = cp || tpl;
  const steps = src.steps.map((s) => ({ ...s }));
  const name = h("input", { type: "text", value: src.name, placeholder: "Campaign name", class: "full-input" });
  const list = h("div", { class: "grid" });
  const draw = () => list.replaceChildren(...steps.map((s, i) => h("div", { class: "step-card" },
    h("div", { class: "row" }, h("strong", {}, i === 0 ? "Email 1" : `Follow-up ${i}`), h("span", { class: "spacer" }),
      i > 0 && h("button", { class: "btn sm danger", type: "button", onclick: () => { steps.splice(i, 1); draw(); } }, "Remove")),
    h("div", { class: "row" },
      field(i === 0 ? "Subject" : "Subject (leave blank to reply in thread)", h("input", { type: "text", value: s.subject, oninput: (e) => (s.subject = e.target.value) })),
      i > 0 && field("Days after previous", h("input", { type: "number", min: 1, max: 60, value: s.delay_days, class: "num-input", oninput: (e) => (s.delay_days = Number(e.target.value)) }))),
    field("Body", h("textarea", { oninput: (e) => (s.body = e.target.value) }, s.body)))));
  draw();
  modal(
    h("h1", { class: "mb-12" }, cp ? "Edit campaign" : "New campaign"),
    h("p", { class: "muted small mb-12" }, "Merge fields: {{greeting_name}} {{first_name}} {{name}} {{school}} {{role}} {{country}} {{sender_name}}. An opt-out line and company footer are appended automatically."),
    h("div", { class: "mb-12" }, field("Campaign name", name)),
    list,
    h("div", { class: "row mt-16" },
      steps.length < 5 && h("button", { class: "btn", type: "button", onclick: () => { steps.push({ subject: "", body: "Dear {{greeting_name}},\n\n\n\nBest wishes,\n{{sender_name}}", delay_days: 5 }); draw(); } }, "+ Add follow-up"),
      h("span", { class: "spacer" }),
      h("button", { class: "btn", onclick: () => $("#modal").close() }, "Cancel"),
      h("button", {
        class: "btn primary",
        onclick: async () => {
          try {
            if (cp) { await api(`/campaigns/${cp.id}`, { method: "PUT", body: { name: name.value, steps } }); toast("Campaign saved"); $("#modal").close(); route(); }
            else { const r = await api("/campaigns", { method: "POST", body: { name: name.value, steps } }); toast("Campaign created as draft"); $("#modal").close(); location.hash = `#/campaigns/${r.id}`; }
          } catch (e) { toast(e.message, true); }
        },
      }, "Save campaign")),
  );
}

async function previewDialog(id, step) {
  try {
    const r = await api(`/campaigns/${id}/preview`, { method: "POST", body: { step } });
    modal(
      h("h1", {}, "Email preview"),
      h("p", { class: "muted small" }, `Rendered for ${r.to}.`),
      h("p", {}, h("strong", {}, "Subject: "), r.subject),
      h("pre", { class: "preview" }, r.body),
      h("div", { class: "row mt-16" }, h("button", { class: "btn", onclick: () => $("#modal").close() }, "Close")));
  } catch (e) { toast(e.message, true); }
}

async function enrollDialog(cp) {
  const segment = h("select", {}, [["", "All segments"], ["uk", "UK schools"], ["international", "International"]].map(([v, l]) => h("option", { value: v }, l)));
  const pri = h("select", {}, [["1", "Priority 1 only"], ["2", "Priority 1–2"], ["3", "All priorities"]].map(([v, l]) => h("option", { value: v }, l)));
  const excl = h("input", { type: "checkbox", checked: true });
  const out = h("p", { class: "muted small mt-16" }, "");
  const body = () => ({ segment: segment.value || undefined, max_priority: Number(pri.value), exclude_contacted: excl.checked });
  const count = async () => {
    try { const r = await api(`/campaigns/${cp.id}/enroll`, { method: "POST", body: { ...body(), dry_run: true } }); out.textContent = `${r.count} eligible contacts will be enrolled.`; }
    catch (e) { out.textContent = e.message; }
  };
  [segment, pri, excl].forEach((el) => el.addEventListener("change", count));
  modal(
    h("h1", {}, "Add contacts to campaign"),
    h("p", { class: "muted small mb-12" }, "Only active, non-suppressed contacts are added. Emails dispatch within each recipient's local business hours, highest priority first."),
    h("div", { class: "form-grid" },
      field("Segment", segment),
      field("Priority", pri),
      h("label", { class: "full row small" }, excl, " Skip anyone already enrolled in another campaign")),
    out,
    h("div", { class: "row mt-16" },
      h("button", {
        class: "btn primary",
        onclick: async () => {
          try { const r = await api(`/campaigns/${cp.id}/enroll`, { method: "POST", body: body() }); toast(`${r.count} contacts enrolled`); $("#modal").close(); route(); }
          catch (e) { toast(e.message, true); }
        },
      }, "Enroll contacts"),
      h("button", { class: "btn", onclick: () => $("#modal").close() }, "Cancel")));
  count();
}

// ---------------------------------------------------------------- Activity
let sendFilter = "";
async function activity() {
  const { rows, replies } = await api("/sends");
  const drawSends = () => {
    const filtered = sendFilter ? rows.filter((r) => r.status === sendFilter) : rows;
    const host = $("#sends-host");
    if (!host) return;
    host.replaceChildren(
      filtered.length
        ? h("div", { class: "tbl" }, h("table", {}, h("tbody", {}, filtered.map((s) => h("tr", {},
            h("td", { class: "small muted" }, fmtDate(s.sent_at)),
            h("td", {}, h("div", {}, h("strong", {}, s.name || s.to_email)), h("div", { class: "small muted" }, s.subject)),
            h("td", {}, pill(s.status), s.error && h("div", { class: "small muted" }, s.error)))))))
        : h("div", { class: "card empty" }, "No sends match this status."),
    );
  };
  const chip = (val, label) => h("button", {
    type: "button",
    class: "chip" + (sendFilter === val ? " active" : ""),
    onclick: () => { sendFilter = val; activity(); },
  }, label);

  render(
    h("div", { class: "head" }, h("div", {}, h("h1", {}, "Activity"), h("p", { class: "sub" }, "Outbound emails sent and replies automatically detected"))),
    h("div", { class: "grid g2" },
      h("div", {},
        h("div", { class: "card-head" }, h("h2", {}, `Replies (${replies.length})`)),
        replies.length
          ? h("div", { class: "tbl" }, h("table", {}, h("tbody", {}, replies.map((r) => h("tr", {},
              h("td", {}, h("div", {}, h("strong", {}, r.name || r.email)), h("div", { class: "small muted" }, r.school)),
              h("td", { class: "small" }, r.campaign),
              h("td", { class: "small muted" }, fmtDate(r.last_checked_at)))))))
          : h("div", { class: "card empty" }, "No replies yet. Replies land in your Gmail inbox and automatically stop follow-ups.")),
      h("div", {},
        h("div", { class: "card-head" },
          h("h2", {}, `Recent sends (${rows.length})`),
          h("div", { class: "chip-row" }, chip("", "All"), chip("sent", "Sent"), chip("test", "Test"), chip("failed", "Failed"))),
        h("div", { id: "sends-host" }))),
  );
  drawSends();
}

// ---------------------------------------------------------------- Settings
async function settings() {
  const { settings: s, env } = await api("/settings");
  const gmail = h("span", { class: "muted" }, "Checking…");
  api("/gmail/status")
    .then((g) => gmail.replaceChildren(
      g.connected
        ? h("span", { class: "pill green" }, `Connected as ${g.email}${g.matches ? "" : " (mismatch with SENDER_EMAIL)"}`)
        : h("span", { class: "pill red" }, g.reason || "Not connected"),
    ))
    .catch((e) => gmail.replaceChildren(e.message));
  const days = String(s.send_days).split(",");
  const dayBoxes = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) =>
    h("label", { class: "row small" }, h("input", { type: "checkbox", name: "day", value: i + 1, checked: days.includes(String(i + 1)) }), d));
  const form = h("form", {
    class: "form-grid",
    onsubmit: async (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      const body = Object.fromEntries([...fd.entries()].filter(([k]) => k !== "day"));
      body.send_days = fd.getAll("day").join(",");
      try { await api("/settings", { method: "PUT", body }); toast("Settings saved"); route(); } catch (e) { toast(e.message, true); }
    },
  },
    field("Emails per day (max 200)", h("input", { type: "number", name: "daily_cap", min: 0, max: 200, value: s.daily_cap })),
    field("Minimum minutes between emails", h("input", { type: "number", name: "min_gap_minutes", min: 2, max: 240, value: s.min_gap_minutes })),
    field("Send from (recipient local time)", h("input", { type: "time", name: "window_start", value: s.window_start })),
    field("Send until (recipient local time)", h("input", { type: "time", name: "window_end", value: s.window_end })),
    h("div", { class: "full" }, field("Sending days", h("div", { class: "row" }, dayBoxes))),
    field("Sender name", h("input", { type: "text", name: "sender_name", value: s.sender_name })),
    field("Company line (email footer)", h("input", { type: "text", name: "company_line", value: s.company_line })),
    h("div", { class: "full" }, field("Signature (appended after email body)", h("textarea", { name: "signature", class: "short" }, s.signature))),
    h("div", { class: "full" }, h("button", { class: "btn primary", type: "submit" }, "Save settings")));

  const check = (ok, label) => h("li", {}, h("span", { class: `pill ${ok ? "green" : "red"}` }, ok ? "OK" : "Missing"), h("span", {}, label));
  render(
    h("div", { class: "head" }, h("div", {}, h("h1", {}, "Settings"), h("p", { class: "sub" }, "Sending limits, schedule window and environment health"))),
    h("div", { class: "grid g2" },
      h("div", { class: "card" },
        h("h2", {}, "Sending schedule & footer"),
        h("p", { class: "small muted mb-16" }, "Start new Google Workspace mailboxes at 20 to 30 emails per day and warm up gradually to preserve inbox deliverability."),
        form),
      h("div", { class: "card" },
        h("h2", {}, "Environment & integrations"),
        h("p", { class: "small" }, "Gmail connection: ", gmail),
        h("ul", { class: "health-list" },
          check(env.gmailConfigured, `Google OAuth secrets (sender: ${env.senderEmail || "not set"})`),
          check(env.unsubscribeReady, "Unsubscribe HMAC secret (32+ characters)"),
          check(Boolean(env.siteUrl), `Site URL: ${env.siteUrl || "not set"}`),
          check(env.turnstile, "Cloudflare Turnstile protection on public forms"),
          check(Boolean(env.notifyEmail), `Enquiry alerts to: ${env.notifyEmail || "not set"}`)),
        h("p", { class: "small muted" }, "Secrets are managed via `npx wrangler secret put NAME` and never exposed in the UI."))),
  );
}

// ---------------------------------------------------------------- Audit
let auditQ = "";
async function auditView() {
  const { rows } = await api("/audit");
  const drawAudit = () => {
    const q = auditQ.trim().toLowerCase();
    const filtered = q ? rows.filter((r) => [r.actor, r.action, r.detail].join(" ").toLowerCase().includes(q)) : rows;
    const host = $("#audit-host");
    if (!host) return;
    host.replaceChildren(
      filtered.length
        ? h("div", { class: "tbl" }, h("table", {},
            h("thead", {}, h("tr", {}, ["When", "Actor", "Action", "Detail"].map((t) => h("th", {}, t)))),
            h("tbody", {}, filtered.map((r) => h("tr", {},
              h("td", { class: "small muted" }, fmtDate(r.at)),
              h("td", { class: "small" }, r.actor),
              h("td", {}, h("span", { class: "pill blue" }, r.action)),
              h("td", { class: "small muted" }, r.detail))))))
        : h("div", { class: "card empty" }, "No audit events match your search."),
    );
  };
  render(
    h("div", { class: "head" },
      h("div", {}, h("h1", {}, "Audit log"), h("p", { class: "sub" }, `${rows.length} recorded administrative and system events`)),
      h("input", { type: "search", placeholder: "Search actor, action, detail…", value: auditQ, oninput: (ev) => { auditQ = ev.target.value; drawAudit(); } })),
    h("div", { id: "audit-host" }),
  );
  drawAudit();
}

// ---------------------------------------------------------------- Router
const ROUTES = { overview, contacts, campaigns, activity, enquiries, settings, audit: auditView };
async function route() {
  const [, name = "overview", id] = location.hash.split("/");
  document.querySelectorAll("#nav a").forEach((a) => a.classList.toggle("active", a.dataset.route === name));
  loading();
  try {
    if (name === "campaigns" && id && /^\d+$/.test(id)) await campaignDetail(Number(id));
    else await (ROUTES[name] || overview)();
  } catch (e) { fail(e); }
}

window.addEventListener("hashchange", route);
(async () => {
  try {
    const [me, s] = await Promise.all([api("/me"), api("/stats")]);
    $("#me").textContent = me.email;
    const av = $("#me-avatar");
    if (av) av.textContent = initials("", me.email);
    syncChrome(s);
  } catch (e) { fail(e); return; }
  route();
})();
