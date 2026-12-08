// Static GitHub Pages preview shim (in-memory only; never deployed to Cloudflare Workers).
(function () {
  "use strict";
  const now = () => new Date().toISOString();
  const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
  const state = {
    settings: {
      sending_enabled: "false",
      daily_cap: "40",
      min_gap_minutes: "10",
      window_start: "09:00",
      window_end: "17:00",
      send_days: "1,2,3,4,5",
      sender_name: "Arham",
      company_line: "Calibre Admissions Ltd · London, UK",
      signature: "Best wishes,\nArham\nCalibre Admissions",
      last_error: "",
    },
    contacts: [
      { id: 1, email: "director@hillcrest-example.org", name: "Dr Alistair Reid", greeting_name: "Dr Reid", role: "Director of University Guidance", school: "Hillcrest Independent Sixth Form", country: "United Kingdom", region: "UK", segment: "uk", priority: 1, tz: "Europe/London", status: "active", notes: "Interested in Year 12 UAT-UK briefing and November mock interviews.", extra: JSON.stringify({ oxbridge_offers: 24, oxbridge_applicants: 68, oxbridge_rank: 19 }) },
      { id: 2, email: "counsellor@riverside-example.ac.th", name: "Daniel Okafor", greeting_name: "Daniel", role: "Head of Careers and Universities", school: "Riverside International School", country: "Thailand", region: "SE Asia", segment: "international", priority: 1, tz: "Asia/Bangkok", status: "replied", notes: "Requested 2027 ESAT/TMUA summary sheet.", extra: "{}" },
      { id: 3, email: "guidance@harbourview-example.sg", name: "Hannah Lindqvist", greeting_name: "Hannah", role: "University and Careers Counsellor", school: "Harbourview College (Singapore)", country: "Singapore", region: "SE Asia", segment: "international", priority: 1, tz: "Asia/Singapore", status: "active", notes: "", extra: "{}" },
      { id: 4, email: "oxbridge@gulfcoast-example.org", name: "Samuel Whitford", greeting_name: "Samuel", role: "Head of College Counseling", school: "Gulf Coast College", country: "UAE", region: "Middle East", segment: "international", priority: 2, tz: "Asia/Qatar", status: "active", notes: "", extra: "{}" },
      { id: 5, email: "careers@northgate-example.co.uk", name: "Mr R. Ellison", greeting_name: "Mr Ellison", role: "Careers Lead", school: "Northgate Grammar School", country: "United Kingdom", region: "UK", segment: "uk", priority: 1, tz: "Europe/London", status: "active", notes: "", extra: JSON.stringify({ oxbridge_offers: 43, oxbridge_applicants: 112, oxbridge_rank: 13 }) },
    ],
    enquiries: [
      { id: 1, kind: "school", name: "Dr Alistair Reid", email: "director@hillcrest-example.org", phone: "", school: "Hillcrest Independent Sixth Form", role: "Director of University Guidance", course: "STEM & PPE cohort", entry_year: "2027", message: "We have 18 Year 12 students preparing Oxbridge applications for 2027 entry. Could we schedule a brief call to discuss a Year 12 UAT-UK briefing and November mock interviews?", status: "new", created_at: daysAgo(0) },
      { id: 2, kind: "family", name: "Claire Henderson", email: "claire.henderson@example.co.uk", phone: "+44 7700 900123", school: "", role: "", course: "Engineering", entry_year: "2027", message: "Our son is in Year 12 studying Maths, Further Maths, Physics and Chemistry. We would like to arrange a consultation regarding ESAT preparation and the full application programme for 2027 entry.", status: "new", created_at: daysAgo(1) },
      { id: 3, kind: "family", name: "Rohan Mehta", email: "rohan.mehta@example.com", phone: "", school: "", role: "", course: "Economics & Management", entry_year: "2027", message: "Looking for structured TARA preparation and mock interviews ahead of the October sitting.", status: "in_progress", created_at: daysAgo(3) },
    ],
    campaigns: [
      { id: 1, name: "UK sixth forms · 2027 UAT-UK intro", status: "active", steps: [{ subject: "Oxbridge preparation for your sixth formers", delay_days: 0, body: "Dear {{greeting_name}},\n\nWe're a team of current Oxford and Cambridge undergraduates supporting sixth-form teams with ESAT, TMUA, TARA, and mock interviews.\n\nBest wishes,\n{{sender_name}}" }, { subject: "", delay_days: 5, body: "Dear {{greeting_name}},\n\nFollowing up in case a one-page 2027 UAT-UK summary would help your Year 12 cohort.\n\nBest wishes,\n{{sender_name}}" }], enrolled: 3, pending: 2, sent: 4, replied: 1 },
      { id: 2, name: "International schools · autumn briefings", status: "draft", steps: [{ subject: "Oxbridge support for {{school}} students", delay_days: 0, body: "Dear {{greeting_name}},\n\nWould a 15-minute call be useful this term to discuss online Oxbridge briefings and November mock interviews?\n\nBest wishes,\n{{sender_name}}" }], enrolled: 0, pending: 0, sent: 0, replied: 0 },
    ],
    enrollments: [
      { id: 1, campaign_id: 1, contact_id: 1, status: "in_sequence", next_step: 1, next_send_at: new Date(Date.now() + 86400000).toISOString(), last_sent_at: daysAgo(2), last_checked_at: daysAgo(0) },
      { id: 2, campaign_id: 1, contact_id: 2, status: "replied", next_step: 1, next_send_at: null, last_sent_at: daysAgo(4), last_checked_at: daysAgo(1) },
      { id: 3, campaign_id: 1, contact_id: 5, status: "queued", next_step: 0, next_send_at: new Date(Date.now() + 3600000 * 6).toISOString(), last_sent_at: null, last_checked_at: null },
    ],
    sends: [
      { id: 1, sent_at: daysAgo(1), to_email: "director@hillcrest-example.org", name: "Dr Alistair Reid", subject: "Oxbridge preparation for your sixth formers", status: "sent", error: "" },
      { id: 2, sent_at: daysAgo(2), to_email: "counsellor@riverside-example.ac.th", name: "Daniel Okafor", subject: "Oxbridge support for Riverside International School students", status: "sent", error: "" },
      { id: 3, sent_at: daysAgo(4), to_email: "guidance@harbourview-example.sg", name: "Hannah Lindqvist", subject: "Oxbridge support for Harbourview College (Singapore) students", status: "sent", error: "" },
    ],
    audit: [
      { id: 1, at: daysAgo(0), actor: "preview@calibreadmissions.com", action: "preview.loaded", detail: "GitHub Pages static preview mode (changes are stored in memory only)" },
      { id: 2, at: daysAgo(1), actor: "arham@calibreadmissions.com", action: "campaign.activated", detail: "UK sixth forms · 2027 UAT-UK intro" },
    ],
  };

  const jsonRes = (data, status = 200) =>
    Promise.resolve(new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } }));

  const origFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const urlStr = typeof input === "string" ? input : input.url;
    const u = new URL(urlStr, location.origin);
    const idx = u.pathname.indexOf("/api/admin");
    if (idx === -1) return origFetch(input, init);
    const sub = u.pathname.slice(idx + "/api/admin".length) || "/";
    const method = (init.method || "GET").toUpperCase();
    const body = init.body ? JSON.parse(init.body) : {};

    if (sub === "/me") return jsonRes({ email: "preview@calibreadmissions.com (GitHub Pages Demo)", mergeFields: ["greeting_name", "first_name", "name", "school", "role", "country", "sender_name"] });
    if (sub === "/gmail/status") return jsonRes({ connected: false, reason: "GitHub Pages preview (connect Gmail on Cloudflare Workers)" });
    if (sub === "/stats") {
      const cMap = {}; state.contacts.forEach((c) => { cMap[c.status] = (cMap[c.status] || 0) + 1; });
      const eMap = {}; state.enrollments.forEach((e) => { eMap[e.status] = (eMap[e.status] || 0) + 1; });
      const daily = [1, 2, 4].map((d) => ({ day: daysAgo(d).slice(0, 10), n: d === 2 ? 2 : 1 }));
      const upcoming = state.enrollments.filter((e) => ["queued", "in_sequence"].includes(e.status)).map((e) => {
        const c = state.contacts.find((x) => x.id === e.contact_id) || {};
        const cp = state.campaigns.find((x) => x.id === e.campaign_id) || {};
        return { id: e.id, next_send_at: e.next_send_at, next_step: e.next_step, name: c.name, school: c.school, email: c.email, campaign: cp.name };
      });
      return jsonRes({
        contacts: cMap,
        enrollments: eMap,
        sends: { total: 14, today: 2, week: 6, failed_week: 0 },
        newEnquiries: state.enquiries.filter((e) => e.status === "new").length,
        needsReview: 0,
        sendingEnabled: state.settings.sending_enabled === "true",
        dailyCap: Number(state.settings.daily_cap),
        lastError: "",
        gmailConfigured: false,
        daily,
        upcoming,
      });
    }
    if (sub === "/enquiries" && method === "GET") return jsonRes({ rows: state.enquiries });
    const enqM = /^\/enquiries\/(\d+)$/.exec(sub);
    if (enqM) {
      const id = Number(enqM[1]);
      if (method === "PUT") { const row = state.enquiries.find((x) => x.id === id); if (row && body.status) row.status = body.status; return jsonRes({ ok: true }); }
      if (method === "DELETE") { state.enquiries = state.enquiries.filter((x) => x.id !== id); return jsonRes({ ok: true }); }
    }
    if (sub === "/contacts" && method === "GET") {
      let rows = [...state.contacts];
      const q = (u.searchParams.get("q") || "").toLowerCase();
      if (q) rows = rows.filter((r) => [r.name, r.email, r.school, r.role].join(" ").toLowerCase().includes(q));
      for (const k of ["segment", "status", "country"]) { const v = u.searchParams.get(k); if (v) rows = rows.filter((r) => r[k] === v); }
      const p = u.searchParams.get("priority"); if (p) rows = rows.filter((r) => String(r.priority) === p);
      const cCounts = {}; state.contacts.forEach((r) => { cCounts[r.country] = (cCounts[r.country] || 0) + 1; });
      return jsonRes({ total: rows.length, rows, countries: Object.entries(cCounts).map(([country, n]) => ({ country, n })) });
    }
    if (sub === "/contacts" && method === "POST") {
      const id = Math.max(0, ...state.contacts.map((x) => x.id)) + 1;
      state.contacts.unshift({ id, status: "active", extra: "{}", ...body, priority: Number(body.priority || 2) });
      return jsonRes({ id }, 201);
    }
    const conM = /^\/contacts\/(\d+)$/.exec(sub);
    if (conM) {
      const id = Number(conM[1]);
      const c = state.contacts.find((x) => x.id === id);
      if (!c) return jsonRes({ error: "Not found" }, 404);
      if (method === "GET") {
        const enrollments = state.enrollments.filter((e) => e.contact_id === id).map((e) => ({ ...e, campaign: (state.campaigns.find((x) => x.id === e.campaign_id) || {}).name }));
        const history = state.sends.filter((s) => s.to_email === c.email);
        return jsonRes({ contact: c, enrollments, history });
      }
      if (method === "PUT") { Object.assign(c, body); return jsonRes({ ok: true }); }
      if (method === "DELETE") { state.contacts = state.contacts.filter((x) => x.id !== id); return jsonRes({ ok: true }); }
    }
    if (sub === "/campaigns" && method === "GET") return jsonRes({ rows: state.campaigns });
    if (sub === "/campaigns" && method === "POST") {
      const id = Math.max(0, ...state.campaigns.map((x) => x.id)) + 1;
      state.campaigns.unshift({ id, status: "draft", enrolled: 0, pending: 0, sent: 0, replied: 0, ...body });
      return jsonRes({ id }, 201);
    }
    const cpM = /^\/campaigns\/(\d+)$/.exec(sub);
    if (cpM) {
      const id = Number(cpM[1]);
      const cp = state.campaigns.find((x) => x.id === id);
      if (!cp) return jsonRes({ error: "Not found" }, 404);
      if (method === "GET") {
        const enrollments = state.enrollments.filter((e) => e.campaign_id === id).map((e) => {
          const c = state.contacts.find((x) => x.id === e.contact_id) || {};
          return { ...e, name: c.name, email: c.email, school: c.school };
        });
        return jsonRes({ campaign: cp, enrollments });
      }
      if (method === "PUT") { Object.assign(cp, body); return jsonRes({ ok: true }); }
      if (method === "DELETE") { state.campaigns = state.campaigns.filter((x) => x.id !== id); return jsonRes({ ok: true }); }
    }
    if (sub === "/sends") {
      const replies = state.enrollments.filter((e) => e.status === "replied").map((e) => {
        const c = state.contacts.find((x) => x.id === e.contact_id) || {};
        const cp = state.campaigns.find((x) => x.id === e.campaign_id) || {};
        return { name: c.name, email: c.email, school: c.school, campaign: cp.name, last_checked_at: e.last_checked_at };
      });
      return jsonRes({ rows: state.sends, replies });
    }
    if (sub === "/settings" && method === "GET") return jsonRes({ settings: state.settings, env: { gmailConfigured: false, senderEmail: "hello@calibreadmissions.com", unsubscribeReady: true, siteUrl: location.origin, turnstile: true, notifyEmail: "hello@calibreadmissions.com" } });
    if (sub === "/settings" && method === "PUT") {
      if ("sending_enabled" in body) state.settings.sending_enabled = String(Boolean(body.sending_enabled));
      Object.entries(body).forEach(([k, v]) => { if (k !== "sending_enabled") state.settings[k] = String(v); });
      state.audit.unshift({ id: state.audit.length + 1, at: now(), actor: "preview@calibreadmissions.com", action: "settings.updated", detail: Object.keys(body).join(", ") });
      return jsonRes({ ok: true });
    }
    if (sub === "/audit") return jsonRes({ rows: state.audit });
    if (sub === "/run-now") return jsonRes({ skipped: "GitHub Pages static preview — connect Cloudflare Workers to send" });
    return jsonRes({ ok: true });
  };
})();
