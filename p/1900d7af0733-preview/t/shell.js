/* Shared chrome: nav, clock, tooltips, count-up, table sort, segmented controls. */
(() => {
  /* 3 Dec 2026 (site audit): nav is Desk, Calls, Core, Leaderboard, Map. About and Record live in the footer. */
  /* v4b preview: same nav as the rest of the preview. These two pages keep the production design unchanged. */
  const PAGES = [
    { id: "calls", href: "../index.html", label: "Calls", icon: "home" },
    { id: "record", href: "../record.html", label: "Record", icon: "calls" },
    { id: "core", href: "core.html", label: "Core", icon: "core", also: ["traders", "positions"] },
    { id: "leaderboard", href: "leaderboard.html", label: "Leaders", short: "Leaders", icon: "leaderboard" },
    { id: "whales", href: "../whales.html", label: "Whales", icon: "map" },
    { id: "insights", href: "../insights.html", label: "Insights", icon: "bot" },
    { id: "war-room", href: "../war-room.html", label: "Watchfloor", short: "Floor", icon: "watch" },
  ];
  /* Set to the public Telegram channel invite or username link when Renny has one (the channel is private today).
     While empty the footer shows no Telegram link rather than a dead one. */
  /* Pages whose engine never writes #status get a plain line instead of a stuck "Starting up…". */
  const STATUS0 = { map: "Liquidation map · estimates from public positions", leaderboard: "Leaderboard · public Hyperliquid PnL history", core: "Core wallets · public Hyperliquid data", bot: "Grok bot · public read-only state of one small account", positions: "Open positions · desk wallet read", systems: "Record · Trade Desk calls", learn: "Method · how the desk works" };
  window.TTL_TG_URL = window.TTL_TG_URL || "https://t.me/+hM_rIPAmBCQzYjQ8";
  const ICONS = {
    leaderboard: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V13h4v7M10 20V8h4v12M16 20v-9h4v9"/><path d="M3 20h18"/></svg>',
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 4l8 7.5"/><path d="M6.5 10.5V20h11V10.5"/></svg>',
    calls: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h14M5 12h10M5 18h7"/><circle cx="18" cy="18" r="3"/></svg>',
    traders: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3"/><circle cx="16.5" cy="9.5" r="2.5"/><path d="M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/><path d="M14 16.2c1.2-.7 2.6-1 4-1 2 0 3.5.8 4.3 2.8"/></svg>',
    core: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 14.6 9l5.9.7-4.4 4 1.2 5.8L12 16.6 6.7 19.5l1.2-5.8-4.4-4L9.4 9 12 3.5z"/></svg>',
    systems: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14.5 8.5 9l3.5 4 3-2.5L20 14.5"/><path d="M4 19h16"/></svg>',
    map: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M4 12h16M4 17h6"/><path d="M16 5v4M19 15v4"/></svg>',
    bot: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="8" width="14" height="10" rx="2.5"/><path d="M12 8V5M9 13h.01M15 13h.01M9.5 16h5"/></svg>',
    learn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5 4 9l8 4 8-4-8-4z"/><path d="M6 11.5v4.2c0 .5 2.7 2.3 6 2.3s6-1.8 6-2.3v-4.2"/></svg>',
    watch: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" fill="currentColor"/><circle cx="12" cy="12" r="7" fill="none"/></svg>',
  };

  const page = document.documentElement.dataset.page || "home";
  const ukFmtS = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  const ukFmtM = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hour12: false });

  function links(which) {
    return PAGES.map((p) => {
      const cur = p.id === page || (p.also && p.also.includes(page)) ? ' aria-current="page"' : "";
      if (which === "bottom") return `<a href="${p.href}"${cur}>${ICONS[p.icon]}<span>${p.short || p.label}</span></a>`;
      return `<a href="${p.href}"${cur}>${p.label}</a>`;
    }).join("");
  }

  function mountChrome() {
    if (document.querySelector(".ttl-top")) return;
    const header = document.createElement("header");
    header.className = "ttl-top";
    header.innerHTML = `<div class="ttl-top-in">
      <a class="ttl-brand" href="../index.html" aria-label="Wall Street Alpha Trading Desk" style="flex-direction:row;align-items:center;gap:8px"><img src="../logo-mark.png" alt="" width="28" height="28" style="border-radius:7px;flex:none"><span style="display:flex;flex-direction:column;gap:1px"><span class="word">Wall Street Alpha</span><span class="live">Trading Desk</span></span></a>
      <nav class="ttl-nav" aria-label="Primary">${links("top")}</nav>
      <div class="ttl-meta">
        <span id="chip" class="chip wait" hidden aria-hidden="true"><span class="dot"></span><span id="chipText">LOADING</span></span>
        <button type="button" id="healthChip" class="ttl-hchip" aria-expanded="false" aria-controls="ttlHealth" title="Data and price status"><span class="dot"></span><span id="healthChipText">Checking</span></button>
        <a class="ttl-cta" href="https://t.me/+hM_rIPAmBCQzYjQ8" rel="noopener">Join Telegram</a><a class="ttl-cta x" href="https://x.com/WallStreetAlfa" rel="noopener" aria-label="Follow @WallStreetAlfa on X">Follow on X</a>
        <span class="ttl-clock"><span id="clock" class="mono">--:--:--</span><span class="lbl">UK</span></span>
      </div>
    </div>
    <div class="ttl-health" id="ttlHealth" hidden>Checking feeds…</div>
    <div class="ttl-status"><span id="status">${STATUS0[page] || "Starting up…"}</span><span id="updated" class="mono"></span></div>`;
    const bot = document.createElement("nav");
    bot.className = "ttl-bottom";
    bot.setAttribute("aria-label", "Primary");
    bot.innerHTML = links("bottom");
    document.body.prepend(header);
    /* Mobile batch 1: the status line sits behind the header chip; tap to read it. */
    const hc = header.querySelector("#healthChip"), hs = header.querySelector("#ttlHealth");
    if (hc && hs) hc.addEventListener("click", () => { const open = hs.hidden; hs.hidden = !open; hc.setAttribute("aria-expanded", String(open)); });
    document.body.appendChild(bot);
    const skip = document.createElement("a");
    skip.href = "#main"; skip.className = "skip"; skip.textContent = "Skip to content";
    document.body.prepend(skip);
    mountFooterLinks();
    if (!document.querySelector('link[rel~="icon"]')) {
      const l = document.createElement("link"); l.rel = "icon"; l.type = "image/svg+xml"; l.href = "favicon.svg"; document.head.appendChild(l);
    }
  }

  /* Footer: About, Record and (when configured) Telegram. Added to the page footer, or a new one where a page has none. */
  function mountFooterLinks() {
    const main = document.getElementById("main"); if (!main || main.querySelector(".ttl-foot-links")) return;
    let foot = main.querySelector(".ttl-foot");
    if (!foot) { foot = document.createElement("footer"); foot.className = "ttl-foot"; foot.innerHTML = "<span>Wall Street Alpha Trading Desk. Not financial advice. Public Hyperliquid data (plus a few Lighter and OKX accounts in the compass). Times are UK.</span>"; main.appendChild(foot); }
    const nav = document.createElement("nav"); nav.className = "ttl-foot-links"; nav.setAttribute("aria-label", "More");
    const tg = window.TTL_TG_URL ? `<a href="${window.TTL_TG_URL}" target="_blank" rel="noopener noreferrer">Telegram channel</a>` : "";
    nav.innerHTML = `<a href="../method.html">Method</a><a href="../method.html#sources">What we track</a><a href="../record.html">Record</a><a href="https://wsa-desk.github.io/top-trader-live/p/1900d7af0733-preview/bot.html" rel="noopener">Grok test fund</a>${tg}<a href="https://x.com/WallStreetAlfa" rel="noopener">X @WallStreetAlfa</a>`;
    foot.insertBefore(nav, foot.firstChild);
  }

  function tickClock() {
    const el = document.getElementById("clock");
    if (el) el.textContent = (window.matchMedia && matchMedia("(max-width:700px)").matches ? ukFmtM : ukFmtS).format(new Date());
  }

  /* ----- tooltips ----- */
  let tipEl = null, tipFor = null;
  function tip() {
    if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "ttl-tip"; tipEl.role = "tooltip"; document.body.appendChild(tipEl); }
    return tipEl;
  }
  function placeTip(t, ev) {
    const pad = 12, w = t.offsetWidth, h = t.offsetHeight;
    let x = ev.clientX + 14, y = ev.clientY + 16;
    if (x + w > innerWidth - pad) x = ev.clientX - w - 12;
    if (y + h > innerHeight - pad) y = ev.clientY - h - 12;
    t.style.left = Math.max(pad, x) + "px";
    t.style.top = Math.max(pad, y) + "px";
  }
  function bindTips() {
    document.addEventListener("pointerover", (e) => {
      const host = e.target.closest("[data-tip],[title]");
      if (!host) return;
      const text = host.getAttribute("data-tip") || host.getAttribute("title");
      if (!text) return;
      if (host.hasAttribute("title")) { host.setAttribute("data-tip", text); host.removeAttribute("title"); }
      const t = tip(); t.textContent = text; t.classList.add("on"); tipFor = host; placeTip(t, e);
    });
    document.addEventListener("pointermove", (e) => { if (tipEl && tipEl.classList.contains("on")) placeTip(tipEl, e); });
    document.addEventListener("pointerout", (e) => {
      if (!tipFor) return;
      if (e.relatedTarget && tipFor.contains(e.relatedTarget)) return;
      tip().classList.remove("on"); tipFor = null;
    });
  }

  /* ----- count-up ----- */
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function countUp(el) {
    const raw = el.getAttribute("data-count");
    if (raw == null || el.dataset.counted) return;
    el.dataset.counted = "1";
    const to = Number(raw), prefix = el.dataset.prefix || "", suffix = el.dataset.suffix || "";
    const decimals = Number(el.dataset.decimals || (Math.abs(to) < 10 && String(raw).includes(".") ? 1 : 0));
    const sign = to > 0 && el.dataset.sign === "1" ? "+" : "";
    const fmt = (n) => prefix + sign + n.toLocaleString("en-GB", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;
    if (reduce || !Number.isFinite(to)) { el.textContent = fmt(Number.isFinite(to) ? to : 0); return; }
    const t0 = performance.now(), dur = 700;
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(to * eased);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  function runCounts(root) { (root || document).querySelectorAll("[data-count]").forEach(countUp); }

  /* ----- segmented controls ----- */
  function bindSeg(root) {
    (root || document).querySelectorAll(".ttl-seg").forEach((seg) => {
      if (seg.dataset.bound) return; seg.dataset.bound = "1";
      seg.querySelectorAll("button").forEach((b) => { b.setAttribute("role", "tab"); if (!b.hasAttribute("aria-selected")) b.setAttribute("aria-selected", "false"); if (b.dataset.panel) b.setAttribute("aria-controls", b.dataset.panel); });
      let thumb = seg.querySelector(".ttl-thumb");
      if (!thumb) { thumb = document.createElement("span"); thumb.className = "ttl-thumb"; thumb.setAttribute("aria-hidden", "true"); seg.prepend(thumb); }
      const move = () => {
        const on = seg.querySelector("button[aria-selected=true], button.is-on") || seg.querySelector("button");
        if (!on) return;
        const r = seg.getBoundingClientRect(), b = on.getBoundingClientRect();
        thumb.style.left = (b.left - r.left) + "px";
        thumb.style.width = b.width + "px";
      };
      seg.addEventListener("click", (e) => {
        const btn = e.target.closest("button"); if (!btn || !seg.contains(btn)) return;
        seg.querySelectorAll("button").forEach((b) => { b.setAttribute("aria-selected", String(b === btn)); b.classList.toggle("is-on", b === btn); });
        move();
        const target = btn.dataset.panel;
        if (target) {
          const scope = seg.closest("[data-seg-scope]") || document;
          scope.querySelectorAll(".ttl-panel").forEach((p) => p.classList.toggle("is-on", p.id === target));
        }
        seg.dispatchEvent(new CustomEvent("ttl:seg", { bubbles: true, detail: { id: btn.dataset.panel || btn.dataset.value, btn } }));
      });
      window.addEventListener("resize", move);
      move(); setTimeout(move, 50);
    });
  }

  /* ----- sortable tables ----- */
  function sortTable(table, col, dir) {
    const tbody = table.tBodies[0]; if (!tbody) return;
    const rows = [...tbody.rows];
    const val = (tr) => {
      const cell = tr.cells[col]; if (!cell) return "";
      const n = cell.getAttribute("data-v"); if (n != null && n !== "") return Number(n);
      const t = cell.textContent.replace(/[£$,%\s]/g, "").replace(/[()]/g, "");
      const num = Number(t); return Number.isFinite(num) && t !== "" ? num : cell.textContent.trim().toLowerCase();
    };
    rows.sort((a, b) => {
      const va = val(a), vb = val(b);
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
      return String(va).localeCompare(String(vb), "en-GB") * dir;
    });
    rows.forEach((r) => tbody.appendChild(r));
  }
  function bindTables(root) {
    (root || document).querySelectorAll("table.t").forEach((table) => {
      if (table.dataset.sortBound) return; table.dataset.sortBound = "1";
      table.querySelectorAll("thead th").forEach((th, i) => {
        th.tabIndex = 0;
        const go = () => {
          const cur = th.getAttribute("data-sort-dir") === "▲" ? -1 : 1;
          table.querySelectorAll("thead th").forEach((x) => x.removeAttribute("data-sort-dir"));
          th.setAttribute("data-sort-dir", cur === 1 ? "▲" : "▼");
          sortTable(table, i, cur);
        };
        th.addEventListener("click", go);
        th.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
      });
    });
  }

  /* ----- data helper used by home and others ----- */
  const BASE = new URL("./", location.href).pathname;
  const HOSTS = [...(window.TTL_DATA || []), BASE];
  const CACHE_TTL = 60 * 1000;
  const cache = new Map();
  async function getData(name, opts) {
    if (window.TTLData) {
      const o = await window.TTLData.get(name);
      const m = window.TTLData.meta(name);
      if (o != null) cache.set(name, { data: o, cachedAt: (m && m.cachedAt) || Date.now(), sourceAt: o && o.at, host: m && m.host, stale: false });
      return o;
    }
    const hit = cache.get(name);
    for (const b of HOSTS) {
      try {
        const r = await fetch(b + name + "?t=" + Date.now(), { cache: "no-store" });
        if (r.ok) { const o = await r.json(); cache.set(name, { data: o, cachedAt: Date.now(), sourceAt: o && o.at, host: b, stale: false }); return o; }
      } catch { /* next */ }
    }
    if (hit) { hit.stale = true; return hit.data; }
    return null;
  }
  function dataMeta(name) { return cache.get(name) || null; }


  function ukHM(t) {
    if (!t) return "";
    return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(t));
  }
  function hoursOld(t, now) { return Math.max(0, ((now || Date.now()) - t) / 3600000); }
  async function fillHealthStrip() {
    const el = document.getElementById("ttlHealth");
    if (!el) return;
    const heavy = page === "traders" || page === "positions"; /* snapshot.json (900 KB) and heatmap.json are only needed on Positions */
    const [live, glance, heat, snap] = await Promise.all([getData("live.json", { fresh: true }), getData("glance.json", { fresh: true }), heavy ? getData("heatmap.json", { fresh: true }) : null, heavy ? getData("snapshot.json", { fresh: true }) : null]);
    const now = Date.now();
    const wst = window.TTL && window.TTL.resolveWalletStatus ? window.TTL.resolveWalletStatus(live, snap) : null;
    const delayed = wst && (wst.status === "delayed" || wst.status === "fallback" || wst.fresh === false);
    const deskAt = (glance && glance.at) || (live && live.at);
    const pollAt = live && live.snapAt;
    const liqAt = heat && heat.at;
    const srcTime = (at) => at ? ukHM(at) + " UK" : "time unknown";
    const ageLabel = (at) => {
      if (!at) return "";
      const h = hoursOld(at, now);
      if (h < 1) return " (less than an hour old)";
      if (h < 24) return " (" + Math.round(h) + " hour" + (Math.round(h) === 1 ? "" : "s") + " old)";
      return " (" + Math.round(h / 24) + " day" + (Math.round(h / 24) === 1 ? "" : "s") + " old)";
    };
    const deskBit = !deskAt ? "Desk snapshot unavailable"
      : "Desk snapshot " + srcTime(deskAt) + ageLabel(deskAt);
    const pollBit = pollAt ? "Wallet poll " + srcTime(pollAt) + ageLabel(pollAt) : "Wallet poll time unknown";
    let liqBit = "Liquidation levels unavailable", liqCls = "";
    if (liqAt) {
      const h = hoursOld(liqAt, now);
      liqBit = "Liquidation levels " + srcTime(liqAt) + ageLabel(liqAt);
      if (h >= 3) liqCls = "stale";
    }
    const T = window.TTL;
    const qa = T && T.quoteAge ? T.quoteAge() : null;
    const ageMin = deskAt ? Math.max(0, Math.round((now - deskAt) / 60000)) : null;
    const dataBit = ageMin == null ? "Desk data time unknown" : ageMin < 1 ? "Desk data under a minute old" : ageMin < 120 ? "Desk data " + ageMin + " min old" : "Desk data " + ageLabel(deskAt).replace(/[()]/g, "").trim();
    const priceBit = qa == null ? (T && T.quoteFailed && T.quoteFailed() ? "prices unavailable, retrying" : "prices loading") : qa < 120000 ? "prices live" : "prices stale";
    const liqLine = page === "traders" || page === "positions" ? ` · <span class="${liqCls}">${liqBit}</span>` : "";
    const staleFetch = [live, glance, heat].some((x, i) => {
      const key = ["live.json", "glance.json", "heatmap.json"][i];
      const m = dataMeta(key);
      return m && m.stale;
    });
    const fail = staleFetch ? " A refresh did not come through, so the times below are from the last successful read." : "";
    const delayBit = delayed ? ` · <span class="stale">${(window.TTL.lastUpdatedPhrase && window.TTL.lastUpdatedPhrase(wst)) || "Wallet data delayed"}</span>` : "";
    el.innerHTML = `<span class="${(ageMin != null && ageMin > 40) || delayed ? "stale" : ""}">${delayed ? "Data delayed" : dataBit}</span> · <span class="${qa != null && qa >= 120000 ? "stale" : ""}">${priceBit}</span>${delayBit}${liqLine}.${fail}`;
    el.title = deskBit + ". " + pollBit + ".";
    /* Mobile batch 1: one short, neutral label in the header. Grey unless data and prices are both live. */
    const chipEl = document.getElementById("healthChip"), chipTx = document.getElementById("healthChipText");
    if (chipEl && chipTx) {
      const dataStale = ageMin == null || ageMin > 40;
      const priceLive = qa != null && qa < 120000;
      const h = deskAt ? hoursOld(deskAt, now) : null;
      const ageShort = ageMin == null ? "time unknown" : ageMin < 120 ? ageMin + " min old" : h < 24 ? Math.round(h) + "h old" : Math.round(h / 24) + "d old";
      chipTx.textContent = delayed ? "Data delayed" : dataStale ? "Data " + ageShort : priceLive ? "Live" : (T && T.quoteFailed && T.quoteFailed() ? "No live prices" : "Prices loading");
      chipEl.classList.toggle("live", !delayed && !dataStale && priceLive);
      chipEl.setAttribute("aria-label", "Status: " + dataBit + ", " + priceBit + ". Tap for details.");
    }
  }


  const GLOSSARY = {
    "lean": "The capital-weighted share of open notional on a coin, long versus short, among graded wallets. This is where the money sits, which can differ from how many of those wallets agree.",
    "agreement": "Grade-weighted votes on the leading side (CORE counts as 2, REVIEW as 1, DEMOTED as 0.5). A desk call usually wants at least 65% of that weight from three or more wallets; 80% or more is flagged as crowded.",
    "4-hour trend": "The 4-hour stack is treated as up when the 9-period EMA is above the 20-period EMA and price is above the 200-period EMA, and down when those conditions are mirrored. A majority call is only logged when this trend agrees with the lean.",
    "a+": "A confluence flag, used when several independent checks line up. Position size stays at the usual risk.",
    "ote": "The 4-hour trend (OTE) lane. OTE is a setup label. An OTE idea is only an official entry if it was actually sent to the Trade Desk channel.",
    "invalid": "The original thesis no longer holds, so the call is no longer treated as an entry.",
    "proof standard": "A lane is labelled PROVEN only after 30 independent resolved calls and a 95% confidence interval of average net R that sits entirely above zero.",
    "enter now": "An official Trade Desk call, still close to the fill against the original entry-to-stop risk, and sent less than about two hours ago. A live price is required.",
    "skipped": "Price has already moved away from the fill of an official call, so the entry is no longer treated as valid.",
    "open": "An official call that is still close to the fill, after the two-hour enter-now window has passed.",
    "tracked idea": "An idea the desk is watching that was not sent to the Trade Desk channel.",
    "not called": "A candidate that was considered and not posted to the Trade Desk channel.",
    "testing": "The live sample is still under the proof standard, so the lane is kept under review.",
    "untested": "There is no live resolved sample yet.",
    "too early": "There are too few closed trades to judge the public experiment book. That book is kept under Experiments until 30 trades have closed.",
    "proven": "The published bar has been cleared: 30 independent resolved calls and a 95% confidence interval of average net R above zero. No lane is there yet.",
    "weekend": "The desk rule flags new Saturday or Sunday entries. The flag is informational; it does not block the log.",
    "paper": "The setup is being logged on paper only.",
    "oi read": "A common heuristic on futures: a rise in open interest with a rise in price is often read as new longs, a rise in open interest with a fall in price as new shorts, a fall in open interest with a rise in price as shorts covering, and a fall in both as longs closing. These are rules of thumb. Open interest and price together cannot prove which participants opened or closed."
  };
  let termPop = null;
  function closeTerm() { if (termPop) { termPop.remove(); termPop = null; } }
  function openTerm(key, ev) {
    const k = String(key || "").toLowerCase().replace(/_/g, " ").trim();
    const text = GLOSSARY[k] || GLOSSARY[k.replace("4h ", "4-hour ")];
    if (!text) return;
    closeTerm();
    const pop = document.createElement("div");
    pop.className = "ttl-term-pop";
    pop.innerHTML = `<span class="k">${k}</span><p style="margin:0 0 8px">${text}</p><a href="../method.html">Open Method</a>`;
    document.body.appendChild(pop);
    termPop = pop;
    const pad = 12, w = pop.offsetWidth, h = pop.offsetHeight;
    let x = ev.clientX + 12, y = ev.clientY + 16;
    if (x + w > innerWidth - pad) x = ev.clientX - w - 12;
    if (y + h > innerHeight - pad) y = ev.clientY - h - 12;
    pop.style.left = Math.max(pad, x) + "px";
    pop.style.top = Math.max(pad, y) + "px";
  }
  function bindTerms() {
    document.addEventListener("click", (e) => {
      const host = e.target.closest("[data-term]");
      if (!host) { if (termPop && !termPop.contains(e.target)) closeTerm(); return; }
      e.preventDefault();
      openTerm(host.getAttribute("data-term") || host.textContent, e);
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeTerm(); });
  }

  function start() {
    mountChrome();
    tickClock(); setInterval(tickClock, 1000);
    bindTips(); bindTerms(); bindSeg(); bindTables(); runCounts(); fillHealthStrip(); setTimeout(fillHealthStrip, 8000); setInterval(fillHealthStrip, 60000); let qT = 0; document.addEventListener("ttl:quote", () => { if (Date.now() - qT > 5000) { qT = Date.now(); fillHealthStrip(); } });
    const mo = new MutationObserver(() => { bindSeg(); bindTables(); runCounts(); });
    mo.observe(document.body, { childList: true, subtree: true });
    const hash = (location.hash || "").replace("#", "");
    const map = { bot: "panelBot", score: "panelScore", status: "panelStatus", rules: "panelRules", edge: "panelEdge", health: "panelHealth",
      today: "panelCallsToday", queue: "panelCallsToday", alerts: "panelAlerts", record: "panelRecord",
      map: "panelMap", positions: "panelPositions", roster: "panelRoster", lean: "panelLean", styles: "panelStyles" };
    const target = map[hash];
    const go = () => {
      const btn = document.querySelector('.ttl-seg button[data-panel="' + target + '"]');
      if (btn) btn.click();
    };
    if (target) { go(); setTimeout(go, 50); }
  }

  window.TTLShell = { getData, dataMeta, bindSeg, bindTables, runCounts, page, fillHealthStrip, GLOSSARY };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
