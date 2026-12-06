// v6 (round 4, 30 Nov 2026): one shared data loader for every page.
// Primary: raw.githubusercontent.com (data branch). Fallback: jsDelivr (same branch). Last resort: the copy bundled with this deploy.
// Stale-while-revalidate: a page renders straight from the last copy this browser saw (kept up to 30 min) and refreshes in
// the background; a "ttl:data" event tells the page to re-render when a newer file lands. Nothing stale is ever used for
// Enter now: that also needs a live price quote under two minutes old (core.js).
window.TTL_DATA = [
  "https://raw.githubusercontent.com/wsa-desk/top-trader-live/data/",
  "https://cdn.jsdelivr.net/gh/wsa-desk/top-trader-live@data/"
];
window.TTL_MOVED = "";
(function () {
  "use strict";
  const K = "ttl.d6.", FRESH = 60e3, MAX_STALE = 30 * 60e3, TIMEOUT = 4000;
  const BASE = new URL("./", location.href).pathname;
  const mem = {}, inflight = {};
  function read(name) {
    if (mem[name]) return mem[name];
    try { const s = localStorage.getItem(K + name); if (s) { const o = JSON.parse(s); if (o && o.at) return (mem[name] = { at: o.at, data: o.data, host: o.host, cached: true }); } } catch { /* private mode */ }
    return null;
  }
  function net(name) {
    if (inflight[name]) return inflight[name];
    inflight[name] = (async () => {
      const hosts = [...(window.TTL_DATA || []), BASE];
      for (let i = 0; i < hosts.length; i++) {
        const b = hosts[i], ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), b === BASE ? 8000 : TIMEOUT);
        try {
          const r = await fetch(b + name + "?t=" + Math.floor(Date.now() / 30000), { cache: "no-store", signal: ctl.signal });
          clearTimeout(tm);
          if (!r.ok) continue;
          const data = await r.json();
          const e = { at: Date.now(), data, host: b === BASE ? "bundled" : new URL(b).host };
          mem[name] = e;
          try { localStorage.setItem(K + name, JSON.stringify({ at: e.at, data, host: e.host })); } catch { /* quota: memory only */ }
          return e;
        } catch { clearTimeout(tm); /* next host */ }
      }
      return null;
    })().finally(() => { delete inflight[name]; });
    return inflight[name];
  }
  async function get(name) {
    const c = read(name), age = c ? Date.now() - c.at : Infinity;
    if (c && age < FRESH) return c.data;
    if (c && age < MAX_STALE) {
      net(name).then((e) => { if (e) document.dispatchEvent(new CustomEvent("ttl:data", { detail: { name } })); });
      return c.data;
    }
    const e = await net(name);
    return e ? e.data : (c ? c.data : null);
  }
  function meta(name) { const c = read(name); return c ? { cachedAt: c.at, host: c.host, sourceAt: c.data && c.data.at } : null; }
  window.TTLData = { get, meta, peek: (n) => { const c = read(n); return c ? c.data : null; } };

  /* Start this page's data now, in parallel with the CSS and scripts. */
  const NEED = { home: ["glance.json", "calls.json", "record.json", "official.json", "live.json", "mids.json"],
    calls: ["calls.json", "official.json", "record.json", "live.json", "snapshot.json", "members.json", "mids.json"],
    map: ["liq.json", "glance.json", "live.json"],
    positions: ["glance.json", "snapshot.json", "members.json", "live.json"],
    traders: ["glance.json", "snapshot.json", "members.json", "live.json", "heatmap.json"],
    systems: ["record.json", "calibration.json", "calls.json", "official.json", "live.json"],
    core: ["core_wallets.json", "glance.json", "live.json", "snapshot.json"],
    learn: ["glance.json"], bot: ["bot_monitor.json"], leaderboard: ["leaderboard.json", "core_wallets.json"] };
  const page = document.documentElement.getAttribute("data-page") || "home";
  (NEED[page] || []).forEach((n) => { get(n); });

  /* Make the next tab instant: prerender a page on hover (Chrome), prefetch the rest when idle, warm the small data files. */
  try {
    if (HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules")) {
      const s = document.createElement("script"); s.type = "speculationrules";
      s.textContent = JSON.stringify({ prerender: [{ where: { href_matches: "*.html" }, eagerness: "moderate" }], prefetch: [{ where: { href_matches: "*.html" }, eagerness: "eager" }] });
      document.head.appendChild(s);
    }
  } catch { /* old browser */ }
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
  window.addEventListener("load", () => idle(() => {
    ["../index.html", "../record.html", "core.html", "leaderboard.html"].forEach((h) => {
      if (location.pathname.endsWith(h)) return;
      const l = document.createElement("link"); l.rel = "prefetch"; l.href = h; document.head.appendChild(l);
    });
    ["calls.json", "glance.json", "record.json", "official.json", "live.json", "members.json"].forEach((n) => get(n));
  }));
})();
