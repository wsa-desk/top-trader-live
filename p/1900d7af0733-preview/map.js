/* Positioning + liquidation map. Context only; the liq setup is not proven and never votes in the lean.
   Desk data only. Single-wallet stacks are flagged as noise. */
(() => {
  const T = () => window.TTL || {};
  const esc = (s) => T().esc(s);
  const uk = (t) => T().uk.format(t);
  const ukLong = (t) => T().ukLong.format(t);
  const coinName = (c) => T().coinName(c);
  const usd = (n) => T().usd(n);
  const fmtPx = (p) => T().fmtPx(p);
  const hoursOld = (t, now) => T().hoursOld(t, now);

  const STALE_H = 3;
  let H = null, G = null, err = "", coin = "BTC";

  function coinsFromGlance(g) {
    return ((g && g.compass && g.compass.coins) || []).map((c) => {
      const sp = T().shortPct(c.size);
      const lead = (Number(c.size) || 0) < 0 ? "short" : (Number(c.size) || 0) > 0 ? "long" : "flat";
      const pct = lead === "flat" ? 50 : (lead === "short" ? sp : 100 - sp);
      return {
        coin: c.coin, name: coinName(c.coin), major: !!c.major, pct, lead,
        held: (c.ntlL || 0) + (c.ntlS || 0), nl: c.nl || 0, ns: c.ns || 0,
        ntlL: c.ntlL || 0, ntlS: c.ntlS || 0, shift: c.shift
      };
    });
  }

  let walletStatus = null;

  function posHtml(rows) {
    const mode = T().walletPanelMode ? T().walletPanelMode(walletStatus, !!rows.length) : (rows.length ? "rows" : "quiet");
    if (!rows.length) {
      if (mode === "delayed" && T().delayedEmptyHtml) return T().delayedEmptyHtml("positioning", walletStatus);
      return `<div class="ttl-empty"><h3>No positioning yet</h3><p>Waiting for the latest graded-wallet read.</p></div>`;
    }
    return `<div class="ttl-axis"><span class="l">Long</span><span class="c">Flat</span><span class="r">Short</span></div>` +
      rows.map((r) => {
        const longPct = 100 - r.pct;
        const shortPct = r.pct;
        const shift = (r.shift != null && Math.abs(r.shift) >= 0.03)
          ? ` · about ${Math.abs(Math.round(r.shift * 50))} percentage points more ${r.shift < 0 ? "short" : "long"} notional` + (r.shiftDays != null && r.shiftDays > 1 ? ` over ${r.shiftDays} days` : " over the past day")
          : "";
        const narrow = typeof window !== "undefined" && window.matchMedia && matchMedia("(max-width:700px)").matches;
        const longIn = !narrow && longPct >= 18;
        const shortIn = !narrow && shortPct >= 18;
        const longLabel = longIn ? `<span>${longPct}% long</span>` : "";
        const shortLabel = shortIn ? `<span>${shortPct}% short</span>` : "";
        const sideMeta = narrow ? ` · ${longPct}% long / ${shortPct}% short` : "";
        return `<div class="ttl-pos-row">
          <div class="ttl-pos-meta">
            <span class="name">${esc(r.name)}</span>
            <span class="tag">${r.major ? "Major" : "Active"}</span>
            <span class="sz">${esc(usd(r.held))} · ${r.nl + r.ns} wallet${r.nl + r.ns === 1 ? "" : "s"}${esc(shift)}${sideMeta}</span>
          </div>
          <div class="ttl-divbar">
            <i class="mid"></i>
            ${longPct > 0 ? `<div class="seg long" style="width:${longPct}%">${longLabel}</div>` : ""}
            ${shortPct > 0 ? `<div class="seg short" style="width:${shortPct}%">${shortLabel}</div>` : ""}
          </div>
        </div>`;
      }).join("") +
      `<p class="note-foot">Bar length is share of size. Dollar size and wallet count sit above each bar.</p>`;
  }

  function soWhat(c, ageH, stale) {
    if (!c || !c.clusters) return stale
      ? "Liquidation levels are stale. Do not lean on cluster distances until they have been rebuilt. Positioning from graded wallets is still current."
      : "No big long or short cluster in range for this coin.";
    const realL = (c.clusters.L || []).filter((k) => !k.one);
    const realS = (c.clusters.S || []).filter((k) => !k.one);
    const noise = [...(c.clusters.L || []), ...(c.clusters.S || [])].filter((k) => k.one);
    const bits = [];
    if (realL[0] && realS[0]) {
      bits.push("Nearest real clusters: " + usd(realL[0].usd) + " of longs about " + Math.abs(realL[0].dist).toFixed(1) + "% below and " + usd(realS[0].usd) + " of shorts about " + Math.abs(realS[0].dist).toFixed(1) + "% above.");
    } else if (realL[0]) bits.push("Nearest real long cluster is " + usd(realL[0].usd) + " about " + Math.abs(realL[0].dist).toFixed(1) + "% below the mark.");
    else if (realS[0]) bits.push("Nearest real short cluster is " + usd(realS[0].usd) + " about " + Math.abs(realS[0].dist).toFixed(1) + "% above the mark.");
    else bits.push("No big long or short cluster in range.");
    if (noise[0]) bits.push("The " + usd(noise[0].usd) + " stack at " + fmtPx(noise[0].lo) + " is a single wallet — ignore it.");
    bits.push("This is positioning context.");
    if (stale) bits.push("Levels are " + Math.round(ageH) + " hours old.");
    return bits.join(" ");
  }

  function liqSvg(c, hostW) {
    if (!c || !c.clusters) return "";
    const W = Math.max(280, hostW || 520), Hgt = 280, padL = 64, padR = 16, padT = 12, padB = 16;
    const bands = [];
    for (const k of (c.clusters.L || [])) bands.push(Object.assign({ side: "L" }, k));
    for (const k of (c.clusters.S || [])) bands.push(Object.assign({ side: "S" }, k));
    if (!bands.length) return "";
    const prices = [c.mark, ...bands.map((b) => b.lo), ...bands.map((b) => b.hi)];
    const minP = Math.min(...prices) * 0.995, maxP = Math.max(...prices) * 1.005;
    const y = (p) => padT + (1 - (p - minP) / (maxP - minP)) * (Hgt - padT - padB);
    const maxUsd = Math.max(...bands.map((b) => b.one ? b.usd * 0.4 : b.usd), 1);
    const ticks = [];
    const step = niceStep(maxP - minP);
    const t0 = Math.ceil(minP / step) * step;
    for (let t = t0; t <= maxP; t += step) ticks.push(t);
    let s = `<svg class="ttl-liq-svg" viewBox="0 0 ${W} ${Hgt}" role="img" aria-label="Liquidation clusters around the mark">`;
    for (const t of ticks) {
      const yy = y(t);
      s += `<line x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}" stroke="#1E252E" stroke-width="1"/>`;
      s += `<text x="${padL - 8}" y="${yy + 3}" fill="#8B9AAB" font-size="10" font-family="Inter",system-ui,sans-serif" text-anchor="end">${fmtPx(t)}</text>`;
    }
    const my = y(c.mark);
    s += `<line x1="${padL}" y1="${my}" x2="${W - padR}" y2="${my}" stroke="#F8FBFF" stroke-width="1"/>`;
    s += `<text x="${padL - 8}" y="${my + 3}" fill="#F8FBFF" font-size="10" font-family="Inter",system-ui,sans-serif" font-weight="600" text-anchor="end">${fmtPx(c.mark)}</text>`;
    const cw = W - padL - padR - 8;
    bands.forEach((b, i) => {
      const y1 = y(b.hi), y2 = y(b.lo);
      const top = Math.min(y1, y2), h = Math.max(10, Math.abs(y2 - y1));
      const cap = b.one ? 0.35 : 1;
      const bw = 36 + (Math.min(b.usd, maxUsd) / maxUsd) * cap * (cw * 0.42);
      const fill = b.side === "L" ? "#083322" : "#331517";
      const stroke = b.side === "L" ? "#22A579" : "#C2494A";
      const label = b.one
        ? `${fmtPx(b.lo)}–${fmtPx(b.hi)}    ${usd(b.usd)}    1 wallet    treat as noise`
        : `${fmtPx(b.lo)}–${fmtPx(b.hi)}    ${usd(b.usd)}    ${b.n} accounts`;
      const lfill = b.one ? "#8B9AAB" : (b.side === "L" ? "#34D399" : "#F0605D");
      s += `<g class="band" data-i="${i}" style="cursor:pointer">
        <rect x="${padL + 8}" y="${top}" width="${bw}" height="${h}" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="0.75"/>
        <text class="band-lab" x="${padL + 8 + bw + 10}" y="${top + h / 2 + 3}" fill="${lfill}" font-size="11" font-family="Inter",system-ui,sans-serif">${esc(label)}</text>
      </g>`;
    });
    s += `</svg>`;
    return { svg: s, bands, padL };
  }

  function niceStep(span) {
    if (span > 20000) return 2000;
    if (span > 5000) return 1000;
    if (span > 1000) return 200;
    if (span > 200) return 50;
    if (span > 50) return 10;
    if (span > 5) return 1;
    return 0.2;
  }

  function listHtml(c) {
    const items = [];
    for (const k of (c.clusters.S || [])) items.push({ col: k.one ? "var(--warn)" : "var(--short)", px: fmtPx(k.lo) + "–" + fmtPx(k.hi), d: usd(k.usd) + " shorts · " + (k.one ? "1 wallet · treat as noise" : k.n + " accounts · +" + Math.abs(k.dist).toFixed(1) + "%") });
    for (const k of (c.clusters.L || [])) items.push({ col: k.one ? "var(--warn)" : "var(--cyan)", px: fmtPx(k.lo) + "–" + fmtPx(k.hi), d: usd(k.usd) + " longs · " + (k.one ? "1 wallet · treat as noise" : k.n + " accounts · −" + Math.abs(k.dist).toFixed(1) + "%") });
    if (!items.length) return `<div class="ttl-empty"><h3>No big long or short cluster in range</h3><p>We checked this coin's current liquidation window. The layout stays so the page does not collapse.</p></div>`;
    return `<div class="ttl-liq-list">${items.map((it) => `<div class="ttl-liq-item"><i style="background:${it.col}"></i><div><div class="px">${esc(it.px)}</div><div class="d">${esc(it.d)}</div></div></div>`).join("")}</div>`;
  }

  function renderLiq(host, order) {
    const now = Date.now();
    const ageH = H && H.at ? hoursOld(H.at, now) : 0;
    const stale = !H || ageH > STALE_H;
    const c = H && H.coins && H.coins[coin];
    const tabs = (order || []).map((k) => `<button type="button" data-coin="${esc(k)}" aria-selected="${k === coin}">${esc(k)}</button>`).join("");
    const staleChip = stale && H ? `<span class="st st-wait">Levels ${Math.round(ageH)}h old</span>` : "";
    const grade = (H && H.grade && H.grade.state) || "NOT_YET_PROVEN";
    let body;
    if (!H) {
      body = `<div class="ttl-empty"><h3>${err ? "Levels unavailable" : "Loading levels…"}</h3><p>${esc(err || "Fetching liquidation clusters.")}</p></div>`;
    } else if (!c || c.err) {
      body = `<div class="ttl-empty"><h3>No big long or short cluster in range</h3><p>We checked ${esc(coin)}${c && c.err ? " (" + esc(c.err) + ")" : ""}.</p></div>`;
    } else if (window.matchMedia && matchMedia("(max-width:700px)").matches) {
      body = `<div class="asof">Mark ${esc(fmtPx(c.mark))}</div>` + listHtml(c);
    } else {
      const drawn = liqSvg(c, host.clientWidth || 520);
      body = `<div class="ttl-liq-host">${drawn.svg}</div>
        <div class="ttl-liq-legend"><span><i class="L"></i>Longs liquidated if price falls here</span><span><i class="S"></i>Shorts liquidated if price rises here</span></div>`;
    }
    const so = soWhat(c, ageH, stale);
    host.innerHTML = `<div class="ttl-liq-head">
        <div>
          <h2>Liquidation clusters</h2>
          <div class="mark">${esc(coin)} ${c && c.mark != null ? esc(fmtPx(c.mark)) : ""} ${staleChip}</div>
          <div class="asof" style="margin-top:6px">${H && H.at ? "As of " + ukLong(H.at) + " UK" : ""} · ${c && c.accounts ? Number(c.accounts).toLocaleString("en-GB") + " HL positions" : ""} · context only · ${esc(String(grade).replace(/_/g, " "))}</div>
        </div>
        <div class="ttl-liq-tabs" role="tablist">${tabs}</div>
      </div>
      ${body}
      <p class="ttl-note${stale ? " ttl-stale" : ""}">${esc(so)}</p>`;

    host.querySelectorAll(".ttl-liq-tabs button").forEach((btn) => {
      btn.addEventListener("click", () => { coin = btn.dataset.coin; render(); });
    });
    if (c && !matchMedia("(max-width:700px)").matches) bindTips(host, c);
  }

  function bindTips(host, c) {
    const bands = [];
    for (const k of (c.clusters.L || [])) bands.push(Object.assign({ side: "L" }, k));
    for (const k of (c.clusters.S || [])) bands.push(Object.assign({ side: "S" }, k));
    const svg = host.querySelector("svg");
    if (!svg) return;
    let tip = host.querySelector(".ttl-liq-tip");
    if (!tip) { tip = document.createElement("div"); tip.className = "ttl-liq-tip"; tip.hidden = true; host.querySelector(".ttl-liq-host").appendChild(tip); }
    svg.querySelectorAll(".band").forEach((g) => {
      const b = bands[Number(g.getAttribute("data-i"))];
      if (!b) return;
      const lab = g.querySelector(".band-lab");
      const show = () => {
        if (lab) lab.style.visibility = "hidden";
        tip.hidden = false;
        tip.innerHTML = `<div class="k">${b.side === "L" ? "Long" : "Short"} liquidations</div>
          <div class="px">${esc(fmtPx(b.lo))}  –  ${esc(fmtPx(b.hi))}</div>
          <div class="d">${esc(usd(b.usd))}    ·    ${b.one ? "1 wallet" : b.n + " accounts"}</div>
          <div class="s">${b.dist > 0 ? "+" : ""}${Number(b.dist).toFixed(1)}% from mark    ·    ${b.one ? "treat as noise" : "real cluster"}</div>`;
      };
      const hide = () => { tip.hidden = true; if (lab) lab.style.visibility = ""; };
      g.addEventListener("pointerenter", show);
      g.addEventListener("pointerleave", hide);
      g.addEventListener("pointermove", (ev) => {
        const r = host.querySelector(".ttl-liq-host").getBoundingClientRect();
        let x = ev.clientX - r.left + 12, y = ev.clientY - r.top - 12;
        if (x + 240 > r.width) x = ev.clientX - r.left - 250;
        if (y + 100 > r.height) y -= 90;
        tip.style.left = Math.max(8, x) + "px";
        tip.style.top = Math.max(8, y) + "px";
      });
    });
  }

  function render() {
    const root = document.getElementById("mapMount");
    if (!root) return;
    const rows = coinsFromGlance(G);
    const posAt = G && G.at;
    const ageH = H && H.at ? hoursOld(H.at) : 0;
    const staleNote = (H && ageH > STALE_H) ? ` Liquidation levels as of ${uk(H.at)} UK — ${Math.round(ageH)} hours old.` : (H && H.at ? ` Liquidation levels as of ${uk(H.at)} UK.` : "");
    const lede = `Positioning as of ${posAt ? uk(posAt) + " UK" : "—"}.${staleNote} This is context on where the graded book sits.`;
    const h1 = document.getElementById("tradersHeadline");
    const ld = document.getElementById("tradersLede");
    if (h1 && document.documentElement.dataset.page === "traders") {
      /* keep the page title; the map section has its own */
    }
    const order = (H && H.order && H.order.length) ? H.order.filter((k) => H.coins && H.coins[k]) : Object.keys((H && H.coins) || {});
    if (order.length && order.indexOf(coin) < 0) coin = order[0];

    root.innerHTML = `<header class="ttl-page-head" style="margin-bottom:16px">
        <p class="ttl-kicker"><span class="dot"></span><span class="lead">Positioning</span><span> · Liquidation map · desk data only</span></p>
        <h2 style="margin:0 0 8px;font:600 24px/1.2 var(--sans);color:var(--hi);letter-spacing:-.02em">Where the graded wallets sit, and where forced orders are stacked.</h2>
        <p class="ttl-lede">${esc(lede)}</p>
      </header>
      <div class="ttl-map">
        <article class="ttl-card" id="posCard"></article>
        <article class="ttl-card" id="liqCard"></article>
      </div>`;
    const pos = document.getElementById("posCard");
    const extra = (T().delayedNote && T().walletPanelMode && T().walletPanelMode(walletStatus, !!rows.length) === "rows-fallback")
      ? `<p class="ttl-note ttl-delayed-note">${esc(T().delayedNote(walletStatus))}</p>` : "";
    pos.innerHTML = `<div class="ttl-pos-head"><div><h2>Whale positioning by coin</h2>
      <p class="note" style="margin:6px 0 0">Share of graded-wallet size, long vs short.${posAt ? " As of " + uk(posAt) + " UK." : ""}</p></div></div>` + posHtml(rows) + extra;
    renderLiq(document.getElementById("liqCard"), order);
  }

  async function load() {
    const get = window.TTLShell && window.TTLShell.getData;
    if (!get) return;
    try {
      const [g, h, live, snap] = await Promise.all([get("glance.json"), get("heatmap.json"), get("live.json"), get("snapshot.json")]);
      if (g) G = g;
      if (h) { H = h; err = ""; } else if (!H) err = "Heatmap data unavailable: not showing old levels.";
      if (T().resolveWalletStatus) walletStatus = T().resolveWalletStatus(live, snap);
    } catch (e) {
      err = "Heatmap data unavailable (" + e.message + "): not showing old levels.";
    }
    render();
    const chip = document.getElementById("chip"), ct = document.getElementById("chipText");
    if (chip && G) { chip.className = "chip live"; if (ct) ct.textContent = "LIVE"; }
    const st = document.getElementById("status");
    if (st && st.textContent === "Starting up…") st.textContent = "Traders · public desk and bot data";
  }

  function start() {
    if (!document.getElementById("mapMount")) return;
    load();
    setInterval(load, 5 * 60 * 1000);
    window.addEventListener("resize", () => { if (G || H) render(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();

/* Wallet-to-coin flow, last 8 hours, from live.json alerts and flips. Desk data only. */
(() => {
  const T = () => window.TTL || {};
  const esc = (s) => T().esc ? T().esc(s) : String(s || "");
  const usd = (n) => T().usd ? T().usd(n) : "";
  const coinName = (c) => T().coinName ? T().coinName(c) : String(c || "").replace(/^xyz:/, "");
  const WIN = 8 * 3600 * 1000;

  function classify(a) {
    const k = String(a.kind || ""), tx = String(a.text || "").toLowerCase();
    if (k === "call_new" || k === "call_off") return null;
    if (k === "sizeup" || /added to|size[-\s]?up|opened a new/.test(tx)) return "add";
    if (k === "invalidation" || /trimmed|cut their|covering/.test(tx)) return "trim";
    if (k === "flipped" || k === "flip" || /flipped/.test(tx)) return "flip";
    if (k === "copy_exit" || k === "top5_closed" || /closed their/.test(tx)) return "close";
    return null;
  }

  function collect(live, now) {
    const by = {};
    const add = (coin, kind, t, text, ntl) => {
      if (!coin || now - t > WIN) return;
      const c = by[coin] || (by[coin] = { coin, add: 0, trim: 0, flip: 0, close: 0, n: 0, last: 0, texts: [] });
      c[kind] += 1;
      c.n += 1;
      if (t > c.last) c.last = t;
      if (text && c.texts.length < 3) c.texts.push(text);
    };
    for (const a of (live && live.alerts) || []) {
      const kind = classify(a);
      if (!kind) continue;
      add(a.coin, kind, a.t, a.text, a.ntl || a.usd);
    }
    for (const f of (live && live.flips) || []) {
      const kind = f.kind === "flipped" ? "flip" : f.kind === "closed" ? "close" : (f.kind === "added" || f.kind === "opened") ? "add" : "trim";
      add(f.coin, kind, f.t, (f.who || "Wallet") + " " + (f.kind || "moved") + " " + coinName(f.coin), f.ntl);
    }
    return Object.values(by).sort((a, b) => b.n - a.n || b.last - a.last);
  }

  function soWhat(rows, st) {
    if (!rows.length) {
      const mode = T().walletPanelMode ? T().walletPanelMode(st, false) : "quiet";
      if (mode === "delayed" && T().delayedNote) return T().delayedNote(st) || "Wallet data is delayed.";
      return "No graded-wallet adds, trims, flips or closes in the last 8 hours.";
    }
    const top = rows[0];
    const labs = [
      top.add ? (top.add === 1 ? "1 add" : top.add + " adds") : "",
      top.trim ? (top.trim === 1 ? "1 trim" : top.trim + " trims") : "",
      top.flip ? (top.flip === 1 ? "1 flip" : top.flip + " flips") : "",
      top.close ? (top.close === 1 ? "1 close" : top.close + " closes") : ""
    ].filter(Boolean).join(", ");
    return coinName(top.coin) + " was the most active (" + labs + "). That describes recent flow in the graded book.";
  }

  function render(live, snap) {
    const el = document.getElementById("flowMount");
    if (!el) return;
    const now = Date.now();
    const rows = collect(live, now);
    const st = T().resolveWalletStatus ? T().resolveWalletStatus(live, snap) : null;
    const mode = T().walletPanelMode ? T().walletPanelMode(st, !!rows.length) : (rows.length ? "rows" : "quiet");
    const max = Math.max(1, ...rows.map((r) => r.add + r.trim + r.flip + r.close));
    const body = mode === "delayed" && T().delayedEmptyHtml ? T().delayedEmptyHtml("flow", st)
      : rows.length ? `<div class="ttl-flow-list">${rows.map((r) => {
      const segs = [
        r.add ? `<i class="add" style="width:${(r.add / max) * 100}%" title="Adds"></i>` : "",
        r.trim ? `<i class="trim" style="width:${(r.trim / max) * 100}%" title="Trims"></i>` : "",
        r.flip ? `<i class="flip" style="width:${(r.flip / max) * 100}%" title="Flips"></i>` : "",
        r.close ? `<i class="close" style="width:${(r.close / max) * 100}%" title="Closes"></i>` : ""
      ].join("");
      const labs = [
        r.add ? `${r.add === 1 ? "1 add" : r.add + " adds"}` : "",
        r.trim ? `${r.trim === 1 ? "1 trim" : r.trim + " trims"}` : "",
        r.flip ? `${r.flip === 1 ? "1 flip" : r.flip + " flips"}` : "",
        r.close ? `${r.close === 1 ? "1 close" : r.close + " closes"}` : ""
      ].filter(Boolean).join(" · ");
      return `<div class="ttl-flow-row">
        <div class="name">${esc(coinName(r.coin))}</div>
        <div class="ttl-flowbar">${segs}</div>
        <div class="labs">${esc(labs)}</div>
      </div>`;
    }).join("")}</div>` : `<div class="ttl-empty"><h3>No wallet flow in the last 8 hours</h3><p>Adds, trims, flips and closes will show here by coin.</p></div>`;
    const note = mode === "delayed" ? ""
      : mode === "rows-fallback" && T().delayedNote ? T().delayedNote(st)
      : soWhat(rows, st);
    el.innerHTML = `<article class="ttl-card ttl-flow">
      <div class="ttl-h"><h2>Wallet flow · last 8 hours</h2>
        <span class="ttl-flow-leg"><i class="add"></i> add <i class="trim"></i> trim <i class="flip"></i> flip <i class="close"></i> close</span>
      </div>
      ${body}
      ${note ? `<p class="ttl-note${mode !== "rows" ? " ttl-delayed-note" : ""}">${esc(note)}</p>` : ""}
    </article>`;
  }

  async function load() {
    if (!document.getElementById("flowMount")) return;
    const get = window.TTLShell && window.TTLShell.getData;
    if (!get) return;
    const [live, snap] = await Promise.all([get("live.json"), get("snapshot.json")]);
    render(live, snap);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load); else load();
})();
