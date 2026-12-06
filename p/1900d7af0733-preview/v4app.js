/* Shared chrome + data for the site (v4app.js). No libraries. v4: persistent Follow CTA, neutral direction pills, freshness/stale state. */
(function () {
  "use strict";
  const LIVE = ["https://raw.githubusercontent.com/wsa-desk/top-trader-live/data/", "https://cdn.jsdelivr.net/gh/wsa-desk/top-trader-live@data/"];
  const CHANNEL = "https://t.me/+hM_rIPAmBCQzYjQ8";
  const XURL = "https://x.com/WallStreetAlfa";  /* verified 3 Dec 2026: connected account @WallStreetAlfa (id 1460623115382366210) */
  const BOTPAGE = "https://wsa-desk.github.io/top-trader-live/p/1900d7af0733-preview/bot.html";
  const page = document.documentElement.dataset.page;
  const memo = {};
  /* v4 data files rebuilt by the box every 15 min and published to the data branch (same path as glance.json); the bundled copy is the fallback */
  const LIVEFILES = new Set(["desk.json", "charts.json", "backtest.json", "whales.json", "insights.json", "events.json", "audit.json"]);
  /* Bundled files (built for this preview) load from ./data/. Live files try the data branch first, then the bundled copy. */
  async function get(name, live) {
    if (memo[name]) return memo[name];
    live = live || LIVEFILES.has(name);
    const hosts = live ? [...LIVE, "data/"] : ["data/"];
    memo[name] = (async () => {
      for (const h of hosts) {
        try {
          const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), h === "data/" ? 10000 : 5000);
          const r = await fetch(h + name + (h === "data/" ? "" : "?t=" + Math.floor(Date.now() / 60000)), { cache: "no-store", signal: ctl.signal });
          clearTimeout(tm); if (!r.ok) continue; const d = await r.json(); d.__host = h === "data/" ? "bundled" : new URL(h).host; return d;
        } catch (e) { /* next */ }
      }
      return null;
    })();
    return memo[name];
  }
  const fmt = {
    px(v) { if (v == null || !isFinite(v)) return "–"; const a = Math.abs(v); const d = a >= 1000 ? 0 : a >= 100 ? 2 : a >= 1 ? 3 : a >= 0.01 ? 4 : 6; return Number(v).toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d }); },
    R(v, d = 2) { return v == null ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(d) + "R"; },
    pct(v, d = 1) { return v == null ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(d) + "%"; },
    usd(v) { if (v == null) return "–"; const a = Math.abs(v), s = v < 0 ? "−$" : "$"; return a >= 1e9 ? s + (a / 1e9).toFixed(2) + "B" : a >= 999.5e3 ? s + (a / 1e6).toFixed(1) + "M" : a >= 1e3 ? s + (a / 1e3).toFixed(0) + "k" : s + a.toFixed(0); },
    uk(ms, o) { return ms ? new Date(ms).toLocaleString("en-GB", Object.assign({ timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }, o || {})) : "–"; },
    time(ms) { return new Date(ms).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" }); },
    ago(ms) { const m = Math.max(0, Math.round((Date.now() - ms) / 60000)); return m < 1 ? "just now" : m < 60 ? m + "m ago" : m < 2880 ? Math.round(m / 60) + "h ago" : Math.round(m / 1440) + "d ago"; },
    coin(c) { return String(c).split(":").pop(); },
    cls(v) { return v > 0 ? "up" : v < 0 ? "down" : "muted"; }
  };
  function logo(c, sz) {
    const b = String(c).replace(":", "_"), s = fmt.coin(c);
    return `<img class="logo${sz ? " sm" : ""}" alt="" loading="lazy" src="logos/${b}.svg" onerror="if(!this.dataset.t){this.dataset.t=1;this.src='logos/${s}.svg'}else if(this.dataset.t==1){this.dataset.t=2;this.src='logos/${s}.png'}else{this.style.visibility='hidden'}">`;
  }
  /* Direction is neutral (outline + arrow). Green/orange is only for money. */
  const dirPill = (side) => { const L = String(side).toUpperCase() === "LONG"; return `<span class="dir ${L ? "dir-l" : "dir-s"}">${L ? "▲ LONG" : "▼ SHORT"}</span>`; };
  function countUp(el, to, f, ms = 550) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || to == null) { el.textContent = f(to); return; }
    const t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = f(to * e); if (k < 1) requestAnimationFrame(step); else el.textContent = f(to); };
    requestAnimationFrame(step);
  }
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  /* freshness: Live dot pulses only while data is under 90 minutes old; stale greys the live numbers */
  const STALE_MIN = 90;
  function freshness(asOf) {
    const mins = (Date.now() - asOf) / 60000, stale = mins > STALE_MIN;
    document.body.classList.toggle("is-stale", stale);
    return { stale, html: `<span><span class="dot${stale ? " stale" : ""}"></span>${stale ? `Data stale · prices from ${fmt.time(asOf)} UK` : `Live · updated ${fmt.ago(asOf)}`}</span>` };
  }
  /* chrome */
  const tabs = [["index.html", "Calls", "calls"], ["record.html", "Record", "record"], ["t/core.html", "Core", "core"], ["t/leaderboard.html", "Leaders", "leaderboard"], ["whales.html", "Whales", "whales"], ["insights.html", "Insights", "insights"], ["strength.html", "Strength", "strength"], ["war-room.html", "Watchfloor", "war-room"]];
  const links = tabs.map(([h, t, p]) => `<a href="${h}"${p === page ? ' aria-current="page"' : ""}${p === "war-room" ? ' class="wf-link"' : ""}>${p === "war-room" ? '<span class="wf-dot" aria-hidden="true"></span>' : ""}${t}</a>`).join("");
  const tg = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M21.5 4.3 2.9 11.5c-1.3.5-1.2 1.3-.2 1.6l4.8 1.5 1.8 5.6c.2.6.4.8.9.8.4 0 .6-.2.9-.5l2.3-2.2 4.7 3.5c.9.5 1.5.2 1.7-.8l3.1-14.6c.3-1.3-.5-1.8-1.4-1.4ZM8.9 14.1l9.3-5.9c.4-.3.8-.1.5.2l-7.7 7-.3 3.3-1.8-4.6Z"/></svg>`;
  const xi = `<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.3L5.3 21H2.2l7.2-8.3L1.8 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z"/></svg>`;
  document.body.insertAdjacentHTML("afterbegin", `<a class="skip" href="#main">Skip to content</a><header class="top"><div class="top-in"><a class="brand" href="index.html"><img class="bm" src="logo-mark.png" alt="" width="28" height="28">Wall Street Alpha <span class="hide-s">· Trading Desk</span></a><nav class="nav" aria-label="Main">${links}</nav><div class="ctas"><a class="follow" href="${CHANNEL}" rel="noopener" data-cta="top">${tg}<span>Join<span class="hide-s"> Telegram</span></span></a><a class="follow fx" href="${XURL}" rel="noopener" data-cta="x" aria-label="Follow @WallStreetAlfa on X">${xi}<span class="hide-s">Follow on X</span></a></div></div></header>`);
  const m = document.querySelector("main"); if (m && !m.id) m.id = "main";
  document.body.insertAdjacentHTML("beforeend", `<nav class="bnav" aria-label="Main">${links}</nav>`);
  document.body.insertAdjacentHTML("beforeend", `<footer class="foot"><span>Wall Street Alpha Trading Desk · Not financial advice · Public on-chain and exchange data · Times UK</span><a href="method.html">Method</a><a href="method.html#sources">What we track</a><a href="method.html#changelog">Changelog</a><a href="method.html#api">API</a><a href="method.html#status">Status</a><a href="${BOTPAGE}" rel="noopener">Grok test fund</a><a href="${CHANNEL}" rel="noopener">Telegram</a><a href="${XURL}" rel="noopener">X @WallStreetAlfa</a></footer>`);
  /* shared: whale status words */
  const whaleWord = { holding: ["Whale holding", "b-hold"], trimmed: ["Whale trimmed", "b-trim"], closed: ["Whale closed → exit", "b-closed"], unknown: ["Whale status unknown", "b-grey"] };
  const stateWord = { enter: ["Enter", "s-enter", "In its entry window and price is within half a stop of entry."], late: ["Late", "s-late", "Still inside 12h, but price has moved more than half a stop from entry or the whale has cut. Don't chase."], managing: ["Managing", "s-man", "Entry window closed. If you're in, follow the exit rule. Not a new entry."] };
  window.WSA = { get, fmt, logo, dirPill, countUp, esc, whaleWord, stateWord, page, freshness, CHANNEL, XURL, tg, xi };
})();
