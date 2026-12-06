/* Wall Street Alpha Trading Desk — public Hyperliquid data only, read in the browser. No keys, no orders. */
(() => {
  "use strict";
  // Fallback roster (last resort). The live roster is members.json, written by the box from rescan/core_wallets.json (tier + weight per trader).
  const MEMBERS0 = [
    ["0x888e","0x888e000c78b8f1aada5b3c99f880794907b76d77","hyperliquid","CORE",2,false],
    ["0xecc8","0xecc846a664e910103c179827dd23fea82cfcd8ce","hyperliquid","CORE",2,false],
    ["0x7a6d","0x7a6d5fc57f6906f337c48fe2763c3a501304f79c","hyperliquid","CORE",2,false],
    ["0x7dac","0x7dacca323e44f168494c779bb5e7483c468ef410","hyperliquid","CORE",2,false],
    ["0xbe19","0xbe19541903f64af97bcf8436f4d15bf3a56b8bd1","hyperliquid","CORE",2,false],
    ["0xfb94","0xfb941d2344b72ea9101400392b818173772d0ddf","hyperliquid","CORE",2,false],
    ["0x7737","0x77375a8c9d13bf79afb2a87f1b0ac1dfd5f5bf66","hyperliquid","CORE",2,false],
    ["0xd1dd","0xd1dd6d99c5fb5d31ff52eacce5046c7158859e85","hyperliquid","CORE",2,false],
    ["0x668c","0x668cec05549105e5b05bcc779a43186735d7ea2e","hyperliquid","CORE",2,false],
    ["0xd901","0xd9012a0c82242b04ee09e45e98b24903f982d975","hyperliquid","CORE",2,false],
    ["0x484b","0x484bc1608211d0604bf70bae72792a56884562f8","hyperliquid","CORE",2,false],
    ["0xcdc0…c191","0xcdc0d0ef3bb314abd0c0d1cab9634d8e1c7ec191","lighter","CORE",2,false],
    ["0x9221…3002","0x9221a960277fe388b899f58117aa9bd298463002","lighter","CORE",2,false],
    ["0xc7f9…05a2","0xc7f94fb3b3ba614b9b2bf80697ab5a31917005a2","lighter","CORE",2,false],
    ["0xd487…4982","0xd487e26c62ed8c28ce3cc70b5791e501c2934982","lighter","CORE",2,false],
    ["0xe4de…a173","0xe4de274ace642216d3a0bade90b5592779fba173","lighter","CORE",2,false],
    ["0xfce0","0xfce053a5e461683454bf37ad66d20344c0e3f4c0","hyperliquid","REVIEW",1,false],
    ["0x10e1","0x10e14ba2d77263543be1bdb2851b0933ddf4f4bd","hyperliquid","REVIEW",1,false],
    ["0x8e09","0x8e096995c3e4a3f0bc5b3ea1cba94de2aa4d70c9","hyperliquid","REVIEW",1,false],
    ["Shallow-Pair-Frog","","okx","REVIEW",1,true],
    ["Solace","0x06a745f3ad5a71bd3ad65b4103c0ac210b581c75","hyperliquid","DEMOTED",0.5,false],
    ["0xb695","0xb695651daa495f59dd2725c6fe98322d8b51a92d","hyperliquid","DEMOTED",0.5,false],
    ["0xfc27","0xfc27136e42af1732ddc9ce2605ea9bff1b959d9d","hyperliquid","DEMOTED",0.5,false],
    ["Leo","0xeb0f432beecf10dcc828fc1e36a3386caf634637","hyperliquid","DEMOTED",0.5,false],
    ["0xca49","0xca4903c207a0df58bf37d4bc8bbc5210726f53c8","hyperliquid","DEMOTED",0.5,false],
    ["0xf818","0xf818fa41af44a1b42ba7433f4ec472be40a2c268","hyperliquid","DEMOTED",0.5,false],
    ["0x4ba3","0x4ba3979955f52158c0e4e3378b18985475182ce2","hyperliquid","DEMOTED",0.5,false]
  ];
  const WALLETS = [];  // Hyperliquid members only (positions are polled from the browser); filled by setMembers()
  const TW = { CORE: 2, REVIEW: 1, DEMOTED: 0.5 };
  const normT = (g) => (g === "top5" ? "CORE" : g === "whale" ? "REVIEW" : g);
  const wOf = (g) => TW[normT(g)] ?? 1;
  const tierBadge = (g) => { g = normT(g); return g === "CORE" ? `<span class="badge">CORE</span>` : g === "REVIEW" ? `<span class="badge dim">REVIEW</span>` : g === "DEMOTED" ? `<span class="badge dim">DEMOTED</span>` : ""; };
  const VEN = { hyperliquid: "Hyperliquid", lighter: "Lighter", okx: "OKX", binance: "Binance", bitget: "Bitget", aster: "Aster" };
  const VSH = { hyperliquid: "HL", lighter: "Lighter", okx: "OKX", binance: "Binance", bitget: "Bitget", aster: "Aster" };
  const normCoin = (c) => { try { let s = String(c || "").trim(); if (s.includes(":")) s = s.split(":")[1]; s = s.split("-")[0].split("/")[0]; for (const suf of ["USDT", "USDC", "PERP"]) if (s.toUpperCase().endsWith(suf) && s.length > suf.length) s = s.slice(0, -suf.length); s = s.replace(/^(?:k|1000|1M)(?=[A-Z])/, ""); return s.toUpperCase() || "?"; } catch { return "?"; } };
  const MIN_VOTE_NTL = 5000;
  const BOT = { address: "0xd500a77122fe898bdd61cefee28fab89bfe93956", start: 194.8 };
  const HOSTS = ["https://api.hyperliquid.xyz/info", "https://api-ui.hyperliquid.xyz/info"];
  const MAJORS = ["BTC", "ETH", "SOL", "HYPE", "ZEC"];
  const REFRESH_MS = 60_000, CALL_MS = 30 * 60_000, H4 = 4 * 3600_000;
  const BASE = new URL("./", location.href).pathname; const QS0 = location.search;
  // v5: live data lives outside the static deploy. Sources tried in order; the bundled copy is the last resort.
  const DATA = (window.TTL_DATA && window.TTL_DATA.length ? window.TTL_DATA : []).concat([BASE]);
  async function getData(name) {
    if (window.TTLData) { const o = await window.TTLData.get(name); const m = window.TTLData.meta(name); S.dataSrc[name] = o ? ((m && m.host) || "data host") : "unreachable"; return o; }
    for (const base of DATA) {
      try {
        const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 9000);
        const r = await fetch(base + name + (base.includes("?") ? "&" : "?") + "t=" + Math.floor(Date.now() / 60000), { cache: "no-store", signal: ctl.signal }); clearTimeout(tm);
        if (r.ok) { const o = await r.json(); S.dataSrc[name] = base === BASE ? "bundled" : new URL(base, location.href).host; return o; }
      } catch { /* next source */ }
    }
    S.dataSrc[name] = "unreachable"; return null;
  }
  const LS = "ttl.v5";

  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const scrubPersonal = (s) => String(s || "").replace(/\s*You'?re (short|long) [A-Za-z0-9:.]+\.?\s*/gi, " ").replace(/\s{2,}/g, " ").trim();

  // ---------- state ----------
  const S = { dataSrc: {}, snapAt: 0, sizeup: null, plan: null, health: null, fundingDiv: null, activity: [], mids: {}, states: {}, candles: {}, bot: {}, at: 0, source: "", call: null, callAt: 0, changes: [], prevPos: null, ctx: null, oiHist: [], liq: null, opts: null, book: null, track: null, scorecard: null, ctxLive: null, ctxLiveAt: 0, predLive: null, backtest: null, wcoins: [], candlesX: {}, binance: null, flips: [], flow: null, alerts: [], anchor: null, liveAt: 0 };
  let hostIdx = 0, live = false, lastErr = "";

  // ---------- formatting ----------
  const ukFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hour12: false });
  const ukFmtS = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  const ukDay = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short" });
  const ukT = (t) => ukFmt.format(new Date(t));
  function px(n) {
    n = Number(n); if (!Number.isFinite(n) || n === 0) return "—";
    const a = Math.abs(n); const d = a >= 10000 ? 0 : a >= 1000 ? 1 : a >= 10 ? 2 : a >= 1 ? 3 : 5;
    return n.toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function usd(n, cents) {
    n = Number(n); if (!Number.isFinite(n)) return "—";
    const s = n < 0 ? "−" : "", a = Math.abs(n);
    if (cents) return `${s}$${a.toFixed(2)}`;
    if (a >= 1e9) return `${s}$${(a / 1e9).toFixed(2)}B`;
    if (a >= 1e6) return `${s}$${(a / 1e6).toFixed(1)}M`;
    if (a >= 1e3) return `${s}$${(a / 1e3).toFixed(0)}k`;
    return `${s}$${a.toFixed(0)}`;
  }
  const pct = (n) => (Number.isFinite(n) ? `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)}%` : "—");
  const cls = (n) => (n > 0 ? "pos" : n < 0 ? "neg" : "muted");
  const pill = (side, big) => `<span class="pill ${side}${big ? " big" : ""}">${side}</span>`;
  const coinName = (c) => (c && c.includes(":") ? c.split(":")[1] : c);

  // ---------- network: fallback host, short backoff, low concurrency ----------
  let active = 0; const queue = [];
  function post(body, prio = 5) {
    return new Promise((resolve, reject) => { queue.push({ body, prio, resolve, reject }); queue.sort((a, b) => a.prio - b.prio); pump(); });
  }
  function pump() {
    while (active < 2 && queue.length) {
      const job = queue.shift(); active++;
      doPost(job.body).then(job.resolve, job.reject).finally(() => { active--; setTimeout(pump, 150); });
    }
  }
  async function doPost(body) {
    let err;
    for (let attempt = 0; attempt < 5; attempt++) {
      const url = HOSTS[hostIdx % HOSTS.length];
      const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), 12000);
      try {
        const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctrl.signal });
        clearTimeout(to);
        if (r.ok) { const j = await r.json(); if (j !== null || body.type !== "clearinghouseState") return j; }
        err = new Error(`HTTP ${r.status}`);
        if (r.status !== 429 && r.status < 500) throw err;
      } catch (e) { clearTimeout(to); err = e; }
      hostIdx++; // switch host on 429 / network error
      if (attempt) setStatus(`Hyperliquid busy, retrying (${attempt})…`, "warn");
      await sleep(attempt === 0 ? 300 : Math.min(8000, 800 * 2 ** attempt) + Math.random() * 400);
    }
    throw err || new Error("request failed");
  }

  // ---------- parsing ----------
  function parsePositions(state, w) {
    const out = [];
    for (const ap of (state && state.assetPositions) || []) {
      const p = ap.position || {}; const szi = Number(p.szi || 0); if (!szi) continue;
      out.push({ who: w.name, address: w.address, group: w.group, coin: p.coin, side: szi < 0 ? "SHORT" : "LONG", sz: Math.abs(szi),
        ntl: Math.abs(Number(p.positionValue || 0)), entry: Number(p.entryPx || 0), upnl: Number(p.unrealizedPnl || 0),
        roe: Number(p.returnOnEquity || 0) * 100, lev: p.leverage ? Number(p.leverage.value) : null, levType: p.leverage ? p.leverage.type : "" });
    }
    return out;
  }
  function walletPositions(w) {
    const st = S.states[w.address] || {};
    return [...parsePositions(st.main, w), ...parsePositions(st.xyz, w)];
  }
  const liveOK = () => loadedCount() >= Math.ceil(WALLETS.length * 0.75);
  const allPositions = () => WALLETS.flatMap(walletPositions);
  const loadedCount = () => WALLETS.filter((w) => S.states[w.address] && S.states[w.address].main).length;

  // ---------- indicators ----------
  function ema(vals, n) { const k = 2 / (n + 1); let e = vals[0]; const out = [e]; for (let i = 1; i < vals.length; i++) { e = vals[i] * k + e * (1 - k); out.push(e); } return out; }
  function indicators(coin) {
    const c = S.candles[coin] || (S.candlesX || {})[coin]; if (!c || c.length < 60) return null;
    const closed = c.filter((k) => Number(k.T) < Date.now()); const cl = closed.map((k) => Number(k.c));
    const e9 = ema(cl, 9), e20 = ema(cl, 20), e200 = ema(cl, Math.min(200, cl.length));
    const tr = closed.map((k, i) => { const h = +k.h, l = +k.l, pc = i ? +closed[i - 1].c : +k.o; return Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)); });
    const atr = ema(tr, 27).at(-1); const last = cl.length - 1;
    const up = e9[last] > e20[last] && cl[last] > e200[last], down = e9[last] < e20[last] && cl[last] < e200[last];
    return { atr, trend: up ? "LONG" : down ? "SHORT" : "FLAT", close: cl[last] };
  }

  // ---------- lean & call ----------
  // other venues' graded members (Lighter / OKX / Binance...): positions come from the box via members.json / snapshot (the browser cannot poll them)
  function xVotes(coin) {
    const nc = normCoin(coin), seen = new Set(), out = [];
    for (const r of S.xpos || []) { if (r.coin !== nc) continue; const k = r.who + "|" + r.side; if (seen.has(k)) continue; seen.add(k); out.push({ who: r.who, venue: r.venue, side: r.side, w: Number(r.weight) || wOf(r.tier) }); }
    return out;
  }
  function lean(coin) {
    let L = 0, Sh = 0, nl = 0, ns = 0; const names = { LONG: [], SHORT: [] };
    for (const p of allPositions()) {
      if (p.coin !== coin) continue;
      const wgt = wOf(p.group);
      if (p.side === "LONG") { L += wgt; nl++; } else { Sh += wgt; ns++; }
      names[p.side].push(p.who);
    }
    for (const v of xVotes(coin)) { if (v.side === "LONG") { L += v.w; nl++; } else { Sh += v.w; ns++; } names[v.side].push(`${v.who} (${VSH[v.venue] || v.venue})`); }
    const tot = L + Sh; const side = !tot ? "FLAT" : L > Sh ? "LONG" : Sh > L ? "SHORT" : "FLAT";
    return { side, share: tot ? Math.max(L, Sh) / tot : 0, nl, ns, n: nl + ns, names, wl: L, ws: Sh };
  }
  function proofFactor(coin) { const b = S.backtest && S.backtest.coins && S.backtest.coins[coin]; return b && b.n >= 5 ? Math.max(0.5, Math.min(1.5, 1 + b.avgR)) : 1; }
  function buildCall() {
    // Edge = the single best qualifying setup across every wallet coin: agreement x backtest proof (tie-break: wallet count)
    let best = null; const cands = [];
    for (const coin of MAJORS) {
      const l = lean(coin), ind = indicators(coin), mark = Number(S.mids[coin]);
      if (!ind || !mark || l.side === "FLAT" || l.n < 3 || l.share < 0.65) continue;
      if (ind.trend !== l.side) continue;
      const a = ind.atr, d = l.side === "LONG" ? 1 : -1;
      cands.push({ coin, side: l.side, mark, l, zoneLo: l.side === "LONG" ? mark - 0.3 * a : mark, zoneHi: l.side === "LONG" ? mark : mark + 0.3 * a, stop: mark - d * 1.5 * a, target: mark + d * 3 * a, atr: a });
    }
    for (const r of S.wcoins || []) {
      if (!r.call || !r.callLv || MAJORS.includes(r.coin)) continue; const lv = r.callLv; const side = r.side;
      cands.push({ coin: r.coin, side, mark: Number(S.mids[r.coin]) || r.mark, l: { side, share: r.share, nl: r.nl, ns: r.ns, n: r.n, names: { LONG: [], SHORT: [] } }, zoneLo: lv.zoneLo ?? lv.entry, zoneHi: lv.zoneHi ?? lv.entry, stop: lv.stop, target: lv.target, atr: r.atr });
    }
    for (const c of cands) { c.score = c.l.share * proofFactor(c.coin) + c.l.n * 0.001; if (!best || c.score > best.score) best = c; }
    if (!best) return { none: true, at: Date.now() };
    const names = best.l.names && best.l.names[best.side] && best.l.names[best.side].length ? best.l.names : (lean(best.coin).names || { LONG: [], SHORT: [] });
    return { ...best, l: { ...best.l, names }, at: Date.now(), crowded: best.l.share >= 0.8, alts: cands.length - 1 };
  }
  function maybeCall(force) {
    const ready = MAJORS.every((c) => S.candles[c]) && liveOK();
    if (!ready) return;
    if (force || !S.call || Date.now() - S.callAt > CALL_MS) { S.call = buildCall(); S.callAt = Date.now(); save(); }
  }

  // ---------- changes ----------
  function diff() {
    const now = {}; for (const p of allPositions()) now[`${p.who}|${p.coin}`] = p;
    if (loadedCount() < WALLETS.length) return;
    if (S.prevPos) {
      const ev = []; const t = Date.now();
      const mk = (p, act, extra = {}) => ({ t, who: p.who, group: p.group, coin: p.coin, side: p.side, act, ntl: p.ntl || 0, px: p.entry || 0, live: true, ...extra });
      for (const [k, p] of Object.entries(now)) {
        const o = S.prevPos[k];
        if (!o) ev.push(mk(p, "opened"));
        else if (o.side !== p.side) ev.push(mk(p, "flipped"));
        else if (o.sz && Math.abs(p.sz - o.sz) / o.sz > 0.1) ev.push(mk(p, p.sz > o.sz ? "added to" : "cut", { ntl: Math.abs(p.sz - o.sz) * (p.ntl / p.sz) }));
      }
      for (const [k, o] of Object.entries(S.prevPos)) if (!now[k]) ev.push(mk(o, "closed", { ntl: o.ntl || 0, px: 0 }));
      if (ev.length) S.changes = [...ev, ...S.changes].slice(0, 60);
    }
    S.prevPos = Object.fromEntries(Object.entries(now).map(([k, p]) => [k, { who: p.who, group: p.group, coin: p.coin, side: p.side, sz: p.sz, ntl: p.ntl }]));
  }

  // ---------- persistence ----------
  function save() { try { localStorage.setItem(LS, JSON.stringify({ mids: S.mids, states: S.states, candles: S.candles, bot: S.bot, at: S.at, call: S.call, callAt: S.callAt, changes: S.changes, prevPos: S.prevPos, activity: S.activity, ctx: S.ctx, oiHist: S.oiHist, liq: S.liq, opts: S.opts, track: S.track, scorecard: S.scorecard })); } catch { /* quota */ } }
  function loadLocal() { try { const o = JSON.parse(localStorage.getItem(LS) || "null"); if (o && o.at) { Object.assign(S, o); S.book = null; S.plan = null; S.changes = (S.changes || []).filter((c) => c && c.who); S.source = "saved"; return true; } } catch { /* */ } return false; }
  async function loadSnapshot() {
    try {
      const o = await getData("snapshot.json"); if (!o) return false; S.snapAt = o.at; if (o.dataStatus) S.dataStatus = o.dataStatus; if (o.health) S.health = o.health;
      if (o && Array.isArray(o.activity)) S.activity = o.activity;
      applyMembers(o);
      if (o) for (const k of ["ctx", "oiHist", "liq", "opts", "track", "scorecard", "backtest", "wcoins", "candlesX", "binance", "sizeup", "plan", "health", "fundingDiv"]) if (o[k]) S[k] = o[k];
      if (o) for (const k of ["book", "flips", "flow", "alerts"]) if (o[k] && (!S.liveAt || o.at > S.liveAt)) S[k] = o[k];
      if (!o || !o.at || (S.at && S.at >= o.at)) return false;
      Object.assign(S, { mids: o.mids || {}, states: o.states || {}, candles: o.candles || {}, bot: o.bot || {}, activity: o.activity || [], at: o.at, source: "snapshot" });
      return true;
    } catch { return false; }
  }

  // ---------- rendering ----------
  let statusKind = "ok";
  function setStatus(text, kind = "ok") { statusKind = kind; const el = $("status"); if (el) { el.textContent = text; el.className = kind === "ok" ? "" : kind; } renderChip(); }
  function renderChip() {
    const chip = $("chip"), t = $("chipText");
    if (live && S.source === "live") { chip.className = "chip live"; t.textContent = "LIVE"; }
    else if (S.at) { chip.className = "chip saved"; t.textContent = "SAVED " + ukT(S.at); }
    else if (statusKind === "err") { chip.className = "chip off"; t.textContent = "OFFLINE"; }
    else { chip.className = "chip wait"; t.textContent = "LOADING"; }
  }
  function renderClock() {
    const _clk = $("clock"); if (_clk) _clk.textContent = ukFmtS.format(new Date()); renderSession();
    const _upd = $("updated"); if (_upd) _upd.textContent = S.at ? `${S.source === "live" ? "Live data" : "Saved copy"} · updated ${ukT(S.at)} UK` : "";
    renderChip();
  }
  const distPct = (a, b) => (b ? ((a - b) / b) * 100 : NaN);
  function renderCall() {
    const ae = document.activeElement; if (ae && ae.closest && ae.closest("#calcBox") && S.call && !S.call.none) { calcUpdate(anchored(S.call)); return; }
    const el = $("callCard"); if (!el) return; const c = anchored(S.call);
    if (!c) { el.innerHTML = `<div class="eyebrow"><span>Model idea · not a channel call</span></div>${lastErr && !S.at ? `<p class="error">Couldn't reach Hyperliquid (${esc(lastErr)}). Retrying every minute.</p>` : `<p class="loading">Reading the graded wallets and the 4-hour charts… ${loadedCount()}/${WALLETS.length} wallets</p>`}`; return; }
    const eyebrow = `<div class="eyebrow"><span>Model idea · not a channel call · NFA</span><span>${c.anchoredAt && c.anchoredAt !== c.at ? `Levels fixed ${ukDay.format(new Date(c.anchoredAt))} ${ukT(c.anchoredAt)} UK · rechecked ${ukT(c.at)}` : `Set ${ukT(c.at)} UK · rechecked every 30 min`}</span></div>`;
    if (c.none) {
      el.innerHTML = `${eyebrow}<div class="call-head"><span class="coin">NO TRADE</span><span class="side FLAT">WAIT</span></div>
        <p class="why">The wallets and the 4-hour trend don't agree strongly on any big coin right now. Waiting is a position.</p>${(() => { const ev = macroText(nextEvent()); return ev ? `<p class="nfa">Next macro event: ${esc(ev.label)} (${ev.when}).</p>` : ""; })()}<p class="nfa">Not financial advice.</p>`;
      return;
    }
    const mark = Number(S.mids[c.coin]) || c.mark || (c.zoneLo + c.zoneHi) / 2, mid = (c.zoneLo + c.zoneHi) / 2;
    const rr = Math.abs(c.target - mid) / Math.abs(mid - c.stop);
    const agree = Math.round(c.l.share * 100), n = c.side === "LONG" ? c.l.nl : c.l.ns;
    const names = c.l.names[c.side].slice(0, 6).join(", ");
    el.innerHTML = `${eyebrow}
      <div class="call-head"><span class="coin">${esc(c.coin)}</span><span class="side ${c.side}">${c.side}</span>
        <div class="mark"><span class="k">Mark</span><span class="fig" style="font-size:16px;color:#F0F3F6">${px(mark)}</span></div></div>
      <div class="levels">
        <div class="level"><div class="k">Entry</div><div class="v zone">${px(c.entry != null ? c.entry : mid)}</div><div class="d">${pct(distPct(c.entry != null ? c.entry : mid, mark))} from mark</div></div>
        <div class="level"><div class="k">Stop</div><div class="v neg">${px(c.stop)}</div><div class="d">${pct(distPct(c.stop, mid))} · 1.5 ATR</div></div>
        <div class="level"><div class="k">Target</div><div class="v pos">${px(c.target)}</div><div class="d">${pct(distPct(c.target, mid))} · 3 ATR</div></div>
        <div class="level"><div class="k">Reward : risk</div><div class="v">${rr.toFixed(1)}R</div><div class="d">from the fill</div></div>
      </div>
      ${(() => { const st = entryStatus(c); return st ? `<div class="estat ${st.cls}"><span class="estat-k">${st.k}</span><span>${esc(st.d)}</span></div>` : ""; })()}
      <div class="chartwrap">${miniChart(c)}</div>
      <div class="conf">
        <div><div class="k">Wallet agreement</div><div class="meter"><i class="${c.side}" style="width:${agree}%"></i><b title="65% threshold"></b></div></div>
        <div><div class="k">Agree</div><div class="fig">${agree}% · ${n}/${c.l.n}</div></div>
        <div><div class="k">4-hour trend</div><div class="fig ${c.side === "LONG" ? "pos" : "neg"}">${c.side === "LONG" ? "UP" : "DOWN"}</div></div>
      </div>
      <p class="why">${n} of ${c.l.n} quality wallets holding ${esc(c.coin)} are ${c.side.toLowerCase()} (${esc(names)}), and the 4-hour trend agrees.</p>
      ${(() => { const ev = macroText(nextEvent()); if (!ev) return ""; return ev.soon ? `<div class="warnbox">⚠️ ${esc(ev.label)} (${ev.when}). Expect a volatility spike: size down or wait until after the print.</div>` : `<p class="nfa">Next macro event: ${esc(ev.label)} (${ev.when}).</p>`; })()}
      ${c.crowded ? `<div class="warnbox">⚠️ ${agree}% of the weight is on one side. Crowded trades can squeeze, so size small.</div>` : ""}
      ${checklist(c)}
      ${calcHtml(c)}
      <p class="nfa">Not financial advice. Use a resting reduce-only stop-market order.</p>`;
    bindCalc(c);
  }
  let wcAll = false;
  function wcRows() {
    // live lean from browser states when loaded; trend: live for majors, snapshot for the rest
    const base = S.wcoins && S.wcoins.length ? S.wcoins : MAJORS.map((c) => ({ coin: c }));
    const live = liveOK(); const ntl = {};
    if (live) for (const p of allPositions()) ntl[p.coin] = (ntl[p.coin] || 0) + p.ntl;
    const rows = base.map((r) => { const l = live ? lean(r.coin) : { side: r.side, share: r.share, nl: r.nl, ns: r.ns, n: r.n }; const ind = MAJORS.includes(r.coin) ? indicators(r.coin) : null;
      return { ...r, l, ntl: live ? ntl[r.coin] || 0 : r.ntl, trend: ind ? ind.trend : r.trend, mark: Number(S.mids[r.coin]) || r.mark }; });
    if (live) for (const c of Object.keys(ntl)) if (!rows.find((r) => r.coin === c)) rows.push({ coin: c, l: lean(c), ntl: ntl[c], trend: null, mark: Number(S.mids[c]) || 0 });
    return rows.filter((r) => r.l.n).sort((a, b) => b.ntl - a.ntl);
  }
  const ZS = { "ENTER NOW": "ok", "SKIPPED": "mut", "UPDATING": "warn" };
  function liveZone(r) {
    const lv = r && r.callLv; if (!lv) return r && r.status;
    const st = entryStatus({ coin: r.coin, side: r.side || (r.l && r.l.side), entry: lv.entry, stop: lv.stop, target: lv.target, mark: r.mark, status: "open" });
    if (!st) return r.status;
    if (/^Enter now/i.test(st.k)) return "ENTER NOW";
    if (/^Skipped/i.test(st.k)) return "SKIPPED";
    return "UPDATING";
  }
  function renderGlance() {
    const el = $("glance"); if (!el) return;
    const all = wcRows(); const show = wcAll ? all : all.slice(0, 12); const callCoin = S.call && !S.call.none ? S.call.coin : "";
    const rows = show.map((r) => { const l = r.l, tot = l.nl + l.ns; const q = l.side !== "FLAT" && l.n >= 3 && l.share >= 0.65; const aligned = q && r.trend === l.side;
      const zst = r.call ? liveZone(r) : null; const zone = zst ? `<span class="zs ${ZS[zst] || ""}">${zst}</span>` : aligned ? `<span class="zs ok">SETUP</span>` : q ? `<span class="muted">trend ✗</span>` : `<span class="muted">—</span>`;
      const bar = tot ? `<div class="leanbar"><i class="l" style="width:${(l.nl / tot) * 100}%"></i><i class="s" style="width:${(l.ns / tot) * 100}%"></i></div>` : "";
      return `<tr${r.coin === callCoin ? ` class="hl-row"` : ""}><td class="tk">${esc(coinName(r.coin))}${r.coin.includes(":") ? `<span class="muted xs">xyz</span>` : ""}${r.coin === callCoin ? `<span class="badge">EDGE</span>` : ""}</td><td class="r hide-m">${px(r.mark)}</td><td>${pill(l.side)}${bar}</td><td class="r">${tot ? `<span class="pos">${l.nl}L</span>/<span class="neg">${l.ns}S</span> <span class="muted xs">${Math.round(l.share * 100)}%</span>` : "—"}</td><td class="r hide-m">${usd(r.ntl)}</td><td class="r hide-m">${r.trend ? pill(r.trend) : `<span class="muted">…</span>`}</td><td class="r">${zone}</td></tr>`; }).join("");
    const L = allPositions().filter((p) => p.side === "LONG").reduce((s, p) => s + p.ntl, 0), Sh = allPositions().filter((p) => p.side === "SHORT").reduce((s, p) => s + p.ntl, 0);
    el.innerHTML = `<div class="tbl-wrap"><table class="t"><thead><tr><th>Coin</th><th class="r hide-m">Price</th><th>Lean</th><th class="r">Wallets</th><th class="r hide-m">Quality $</th><th class="r hide-m">4-hour trend</th><th class="r">Status</th></tr></thead><tbody>${rows || `<tr><td colspan="7" class="muted">Loading…</td></tr>`}</tbody></table></div>
      ${all.length > 12 ? `<button type="button" class="more" id="wcMore">${wcAll ? "Show top 12" : `Show all ${all.length} coins`}</button>` : ""}
      <div class="subh"><span class="k">What would flip each into a call</span></div><ul class="fliplist">${all.slice(0, 6).map((r) => `<li><span class="tk mono">${esc(coinName(r.coin))}</span><span>${flipLine(r.coin, r)}</span></li>`).join("")}</ul>
      ${L + Sh ? `<div class="card-f"><div><div class="k">All longs</div><div class="fig pos">${usd(L)}</div></div><div><div class="k">All shorts</div><div class="fig neg">${usd(Sh)}</div></div><div><div class="k">Open calls</div><div class="fig">${(S.wcoins || []).filter((r) => r.call).length}</div></div></div>` : ""}`;
    const mb = $("wcMore"); if (mb) mb.onclick = () => { wcAll = !wcAll; renderGlance(); };
  }
  const opp = (x) => (x === "LONG" ? "short" : "long");
  function sentence(e) {
    const c = `<b>${esc(coinName(e.coin))}</b>`, sd = (e.side || "").toLowerCase(), amt = e.ntl ? `, ${usd(e.ntl)}` : "", at = e.px ? ` at <span class="mono">${px(e.px)}</span>` : "";
    switch (e.act) {
      case "opened": return `opened a new ${c} ${sd}${amt}${at}`;
      case "added to": return `added to their ${c} ${sd}${amt}${at}`;
      case "cut": return `cut their ${c} ${sd}${amt}${at}`;
      case "closed": return `closed their ${c} ${sd}${amt}${at}`;
      case "flipped": return `flipped ${c} ${opp(e.side)}→${sd}${amt}${at}`;
      default: return `${esc(e.act)} ${c} ${sd}${amt}`;
    }
  }
  function renderChanges() { if (!$("changes")) return;
    const seen = new Set(); const list = [];
    for (const e of [...S.changes, ...(S.activity || [])]) { const k = `${e.who}|${e.coin}|${e.act}|${Math.round(e.t / 600000)}`; if (!seen.has(k)) { seen.add(k); list.push(e); } }
    list.sort((a, b) => b.t - a.t);
    const n = $("changesNote"); if (n) n.innerHTML = S.source === "live" && S.at ? `<span class="livedot"></span>Updated ${ukT(S.at)} UK · live · wallets re-read every 60s · trades ≥ $250k, last 12h` : `Saved copy from ${S.at ? ukT(S.at) + " UK" : "—"} · reconnecting…`;
    if ($("changes")) $("changes").innerHTML = list.length ? `<ul class="feed sent">${list.slice(0, feedAll ? 20 : 8).map((e) => `<li><span class="ts">${ukT(e.t)}</span><span class="txt"><b class="who"${whoTip(e.who)}>${esc(e.who)}</b>${tierBadge(e.group)}${e.live ? `<span class="new">NEW</span>` : ""} ${sentence(e)}</span></li>`).join("")}</ul>`
      : `<p class="loading">No trades of $250k+ by the graded wallets in the last 12 hours.</p>`;
    if (list.length > 8) { $("changes").insertAdjacentHTML("beforeend", `<button type="button" class="more" id="feedMore">${feedAll ? "Show fewer" : `Show all ${Math.min(20, list.length)}`}</button>`); $("feedMore").onclick = () => { feedAll = !feedAll; renderChanges(); }; }
  }
  let feedAll = false;
  /* 30 Nov: 24-hour change on the Positions stat cards. The reference is a stored complete board read from 23 to 26 hours ago
     (glance.json posBase, built on the box from saved snapshots, no extra Hyperliquid calls). No reference, no number. */
  let G24 = null;
  function loadG24() { if (!window.TTLData) return; const pk = window.TTLData.peek && window.TTLData.peek("glance.json"); if (pk) G24 = pk; window.TTLData.get("glance.json").then((g) => { if (g) { G24 = g; renderPositions(); } }).catch(() => {}); }
  function d24Html(now, then, kind) {
    if (then == null || !Number.isFinite(then)) return "";
    const diff = now - then; let pct = then ? diff / Math.abs(then) * 100 : null;
    if (kind === "pnl" && (then === 0 || Math.sign(now) !== Math.sign(then) || Math.abs(then) < 1e6)) pct = null;
    const flat = pct != null ? Math.abs(pct) < 0.05 : Math.abs(diff) < (kind === "n" ? 0.5 : 5e4);
    const c = flat ? "flat" : diff > 0 ? "up" : "down", ar = flat ? "→" : diff > 0 ? "▲" : "▼";
    const txt = pct != null ? `${pct > 0 ? "+" : pct < 0 ? "−" : ""}${Math.abs(pct).toFixed(1)}%` : (kind === "n" ? `${diff > 0 ? "+" : diff < 0 ? "−" : ""}${Math.abs(diff)}` : `${diff > 0 ? "+" : diff < 0 ? "−" : ""}${usd(Math.abs(diff))}`);
    return `<div class="d24 ${c}">${ar} ${txt} <span>24h</span></div>`;
  }
  function d24Base(key) {
    const g = G24; if (!g) return { msg: "" };
    const b = g.posBase;
    if (!b || !b.agg || b.roster !== WALLETS.length) return { msg: `<div class="d24 wait">24h · building history</div>` };
    if (loadedCount() < WALLETS.length) return { msg: `<div class="d24 wait">24h · waiting for a full read</div>` };
    return { row: b.agg[key] || [0, 0, 0, 0] };
  }
  function renderPositions() {
    const coinSel = $("coinFilter"), grpEl = $("groupFilter"), minEl = $("minFilter"); if (!coinSel && !$("positions")) return; const grp = grpEl ? grpEl.value : "", cf = coinSel ? coinSel.value : "", minN = Number((minEl && minEl.value) || 0);
    const all = allPositions();
    const coins = [...new Set(all.map((p) => coinName(p.coin)))].sort();
    if (coinSel && coinSel.options.length - 1 !== coins.length) coinSel.innerHTML = `<option value="">All</option>` + coins.map((c) => `<option${c === cf ? " selected" : ""}>${esc(c)}</option>`).join("");
    const list = all.filter((p) => (!cf || coinName(p.coin) === cf) && (!grp || p.group === grp) && (cf || p.ntl >= minN)).sort((a, b) => b.ntl - a.ntl);
    const loaded = loadedCount();
    const L = list.filter((p) => p.side === "LONG").reduce((s, p) => s + p.ntl, 0), Sh = list.filter((p) => p.side === "SHORT").reduce((s, p) => s + p.ntl, 0);
    const up = list.reduce((s, p) => s + p.upnl, 0);
    const B24 = d24Base(cf ? `c:${cf}|${grp}` : `${grp}|${minN}`), r24 = B24.row;
    const dd = (now, i, kind) => r24 ? d24Html(now, r24[i], kind) : B24.msg;
    if ($("posStats")) $("posStats").innerHTML = `<div class="kpi"><div class="k">Positions shown</div><div class="v">${list.length}</div>${dd(list.length, 0, "n")}<div class="d">of ${all.length} open positions in total (every coin, every graded Hyperliquid wallet) · ${loaded}/${WALLETS.length} wallets loaded</div></div>
      <div class="kpi"><div class="k">Long</div><div class="v pos">${usd(L)}</div>${dd(L, 1, "usd")}<div class="d">${list.filter((p) => p.side === "LONG").length} positions</div></div>
      <div class="kpi"><div class="k">Short</div><div class="v neg">${usd(Sh)}</div>${dd(Sh, 2, "usd")}<div class="d">${list.filter((p) => p.side === "SHORT").length} positions</div></div>
      <div class="kpi"><div class="k">Open PnL</div><div class="v ${cls(up)}">${usd(up)}</div>${dd(up, 3, "pnl")}<div class="d">net ${L >= Sh ? "long" : "short"} ${usd(Math.abs(L - Sh))}</div></div>`;
    if (!S.at && !loaded) { if ($("positions")) $("positions").innerHTML = lastErr ? `<p class="error">Couldn't reach Hyperliquid (${esc(lastErr)}). Retrying every minute.</p>` : `<p class="loading">Loading positions… 0/${WALLETS.length} wallets</p>`; return; }
    const rows = list.map((p) => `<tr><td class="w"><span${whoTip(p.who)}>${esc(p.who)}</span>${tierBadge(p.group)}</td>
      <td class="tk">${esc(coinName(p.coin))}</td><td>${pill(p.side)}</td><td class="r">${usd(p.ntl)}</td><td class="r">${px(p.entry)}</td>
      <td class="r hide-m">${px(S.mids[p.coin] || (p.sz ? p.ntl / p.sz : 0))}</td><td class="r ${cls(p.upnl)}">${usd(p.upnl)}</td><td class="r hide-m ${cls(p.roe)}">${pct(p.roe)}</td><td class="r hide-m muted">${p.lev ? p.lev + "x" : ""}</td></tr>`).join("");
    if ($("positions")) $("positions").innerHTML = `<div class="tbl-wrap"><table class="t"><thead><tr><th>Wallet</th><th>Coin</th><th>Side</th><th class="r">Size</th><th class="r">Entry</th><th class="r hide-m">Mark</th><th class="r">PnL</th><th class="r hide-m">PnL %</th><th class="r hide-m">Lev</th></tr></thead><tbody>${rows || `<tr><td colspan="9" class="muted">No positions match.</td></tr>`}</tbody></table></div>`;
  }
  function nextBar() { const t = Date.now(); return Math.ceil((t + 1) / H4) * H4; }
  function renderBot() {
    const b = S.bot; const _addr = $("botAddr"); if (_addr) { _addr.textContent = BOT.address.slice(0, 6) + "…" + BOT.address.slice(-4); _addr.href = "https://app.hyperliquid.xyz/explorer/address/" + BOT.address; }
    if (!$("botKpis") && !$("botOpen") && !$("botClosed")) return;
    if (!b || !b.perp) { if ($("botKpis")) $("botKpis").innerHTML = `<p class="loading">Loading the bot's account…</p>`; renderBotClosed(); return; }
    const pos = parsePositions(b.perp, { name: "bot", address: BOT.address, group: "bot" });
    const spotUsdc = ((b.spot && b.spot.balances) || []).filter((x) => x.coin === "USDC").reduce((s, x) => s + Number(x.total || 0), 0);
    const perpAv = Number((b.perp.marginSummary || {}).accountValue || 0);
    const upnl = pos.reduce((s, p) => s + p.upnl, 0);
    const eq = spotUsdc ? spotUsdc + upnl : perpAv, ch = eq - BOT.start;
    const fillsAll = Array.isArray(b.fills) ? b.fills : [];
    const realised = fillsAll.reduce((s, f) => s + Number(f.closedPnl || 0) - Number(f.fee || 0), 0);
    if ($("botKpis")) $("botKpis").innerHTML = `<div class="kpi"><div class="k">Equity · ${ukT(b.at || S.at)} UK</div><div class="v big">${usd(eq, true)}</div><div class="d">start $${BOT.start.toFixed(2)}</div></div>
      <div class="kpi"><div class="k">Vs start</div><div class="v ${cls(ch)}">${ch >= 0 ? "+" : "−"}$${Math.abs(ch).toFixed(2)}</div><div class="d">${pct((ch / BOT.start) * 100)} · realised ${usd(realised, true)}</div></div>
      <div class="kpi"><div class="k">Open trades</div><div class="v">${pos.length} / 2</div><div class="d">open PnL ${usd(upnl, true)}</div></div>
      <div class="kpi"><div class="k">Next 4-hour check</div><div class="v">${ukT(nextBar())}</div><div class="d">kill switch ${usd(BOT.start * 0.75, true)}</div></div>`;
    const orders = Array.isArray(b.orders) ? b.orders : [];
    const stopFor = (coin) => orders.filter((o) => o.coin === coin && (o.isTrigger || o.triggerPx) && o.reduceOnly).map((o) => px(o.triggerPx)).join(", ");
    if ($("botOpen")) $("botOpen").innerHTML = pos.length ? `<div class="tbl-wrap"><table class="t"><thead><tr><th>Coin</th><th>Side</th><th class="r">Size</th><th class="r">Entry</th><th class="r">PnL</th><th class="r">Stop</th></tr></thead><tbody>${pos.map((p) => {
      const st = stopFor(p.coin); return `<tr><td class="tk">${esc(p.coin)}</td><td>${pill(p.side)}</td><td class="r">${p.sz} <span class="muted hide-m">${usd(p.ntl, true)}</span></td><td class="r">${px(p.entry)}</td><td class="r ${cls(p.upnl)}">${usd(p.upnl, true)}</td><td class="r">${st || `<span class="neg">⚠️ none</span>`}</td></tr>`; }).join("")}</tbody></table></div>`
      : `<p class="loading">No open trades. The bot only enters on 4-hour closes (next at ${ukT(nextBar())} UK) when the trend and the graded wallets agree.</p>`;
    const fills = fillsAll.slice().sort((x, y) => y.time - x.time).slice(0, 20);
    if ($("botFills")) $("botFills").innerHTML = fills.length ? `<div class="tbl-wrap"><table class="t"><thead><tr><th>Time</th><th>Coin</th><th>Action</th><th class="r">Size</th><th class="r">Price</th><th class="r">Closed PnL</th></tr></thead><tbody>${fills.map((f) => `<tr><td class="mono">${ukDay.format(new Date(f.time))} ${ukT(f.time)}</td><td class="tk">${esc(f.coin)}</td><td>${esc(f.dir || (f.side === "B" ? "Buy" : "Sell"))}</td><td class="r">${esc(f.sz)}</td><td class="r">${px(f.px)}</td><td class="r ${cls(Number(f.closedPnl))}">${Number(f.closedPnl) ? usd(Number(f.closedPnl), true) : "—"}</td></tr>`).join("")}</tbody></table></div>`
      : `<p class="loading">No fills yet. The first trade will show here with its stop.</p>`;
    renderBotClosed();
  }
  function holdTxt(ms) {
    const s = Math.max(0, Math.round(Number(ms) / 1000));
    if (s < 90) return s + "s";
    const m = Math.round(s / 60);
    if (m < 90) return m + "m";
    const h = Math.floor(m / 60), rm = m % 60;
    if (h < 48) return rm ? `${h}h ${rm}m` : `${h}h`;
    const d = Math.floor(h / 24), rh = h % 24;
    return rh ? `${d}d ${rh}h` : `${d}d`;
  }
  function rTxt(n) {
    n = Number(n); if (!Number.isFinite(n)) return "—";
    const s = n > 0 ? "+" : n < 0 ? "−" : "";
    return s + Math.abs(n).toFixed(2) + "R";
  }
  function equityChart(curve, start) {
    if (!curve || curve.length < 2) return `<p class="loading pad">Equity curve appears once the bot has a few snapshots.</p>`;
    const W = 720, H = 140, L = 44, R = 44, T = 10, B = 22;
    const xs = curve.map((p) => p.t), ys = curve.map((p) => p.eq);
    const rS = curve.map((p) => p.r).filter((v) => Number.isFinite(v));
    const minE = Math.min(start, ...ys), maxE = Math.max(start, ...ys);
    const pad = Math.max(0.5, (maxE - minE) * 0.12) || 1;
    const y0 = minE - pad, y1 = maxE + pad;
    const t0 = xs[0], t1 = xs[xs.length - 1] || t0 + 1;
    const X = (t) => L + ((t - t0) / (t1 - t0 || 1)) * (W - L - R);
    const Y = (e) => T + (1 - (e - y0) / (y1 - y0 || 1)) * (H - T - B);
    const line = (key, fmt) => curve.map((p, i) => `${i ? "L" : "M"}${X(p.t).toFixed(1)},${fmt(p).toFixed(1)}`).join(" ");
    const eqPath = line("eq", (p) => Y(p.eq));
    const last = curve[curve.length - 1];
    const hasR = rS.length > 1 && rS.some((v) => v !== rS[0]);
    let rPath = "";
    if (hasR) {
      const rMin = Math.min(0, ...rS), rMax = Math.max(0, ...rS);
      const rPad = Math.max(0.2, (rMax - rMin) * 0.12);
      const ry0 = rMin - rPad, ry1 = rMax + rPad;
      const YR = (r) => T + (1 - (r - ry0) / (ry1 - ry0 || 1)) * (H - T - B);
      rPath = `<path d="${line("r", (p) => YR(p.r))}" fill="none" stroke="#E6EDF3" stroke-width="1.2" stroke-dasharray="3 3"/>
        <text class="cl" x="${W - 4}" y="${YR(last.r) - 4}" text-anchor="end">${rTxt(last.r)}</text>`;
    }
    const yStart = Y(start);
    const ticks = [y1, (y0 + y1) / 2, y0];
    const midT = t0 + (t1 - t0) / 2;
    return `<svg class="bot-eqchart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Bot equity over time">
      <line class="ax" x1="${L}" y1="${yStart}" x2="${W - R}" y2="${yStart}" stroke-dasharray="2 3"/>
      ${ticks.map((v) => `<text class="cl" x="${L - 4}" y="${Y(v) + 3}" text-anchor="end">$${v.toFixed(0)}</text>`).join("")}
      <path d="${eqPath}" fill="none" stroke="${last.eq >= start ? "#34D399" : "#F0605D"}" stroke-width="1.8"/>
      ${rPath}
      <circle cx="${X(last.t).toFixed(1)}" cy="${Y(last.eq).toFixed(1)}" r="2.5" fill="${last.eq >= start ? "#34D399" : "#F0605D"}"/>
      <text class="cl" x="${L}" y="${H - 6}">${ukDay.format(new Date(t0))}</text>
      <text class="cl" x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle">${ukDay.format(new Date(midT))}</text>
      <text class="cl" x="${W - R}" y="${H - 6}" text-anchor="end">${ukDay.format(new Date(t1))}</text>
    </svg><div class="legend"><span><i style="background:${last.eq >= start ? "#34D399" : "#F0605D"}"></i>equity</span>
      ${hasR ? `<span><i style="background:#E6EDF3"></i>cumulative R</span>` : ""}
      <span class="muted">start $${Number(start).toFixed(2)} · marks include open PnL</span></div>`;
  }
  function renderBotClosed() {
    const kpis = $("botClosedKpis"), chart = $("botClosedChart"), brk = $("botClosedBreak"), tbl = $("botClosed"), note = $("botClosedNote");
    if (!kpis || !tbl) return;
    const c = (S.bot && S.bot.closed) || null;
    if (!c) { kpis.innerHTML = `<p class="loading">Closed trades load with the snapshot (fills + funding, net of fees).</p>`; if (chart) chart.innerHTML = ""; if (brk) brk.innerHTML = ""; tbl.innerHTML = ""; return; }
    if (!c.ok && !(c.trades || []).length && !(c.curve || []).length) {
      kpis.innerHTML = `<p class="error">Couldn't load the bot's fill history${c.error ? " (" + esc(c.error) + ")" : ""}. It will retry with the next snapshot.</p>`;
      return;
    }
    const s = c.summary || {}, start = Number(c.start != null ? c.start : BOT.start);
    if (note) note.textContent = `from ${ukDay.format(new Date((c.curve && c.curve[0] && c.curve[0].t) || S.at || Date.now()))} · net of fees and funding · public Hyperliquid data`;
    const wr = s.winRate != null ? `${s.winRate}%` : "—";
    const avg = (s.avgWin != null || s.avgLoss != null)
      ? `${s.avgWin != null ? usd(s.avgWin, true) : "—"} / ${s.avgLoss != null ? usd(s.avgLoss, true) : "—"}`
      : "—";
    kpis.innerHTML = `<div class="kpi"><div class="k">Closed</div><div class="v">${s.n || 0}</div><div class="d">${s.n ? `${s.wins} wins · ${s.losses} losses` : (s.openN ? s.openN + " still open" : "none yet")}</div></div>
      <div class="kpi"><div class="k">Win rate</div><div class="v">${s.n ? wr : "—"}</div><div class="d">${s.n ? `${s.wins}W ${s.losses}L` : "waits on first close"}</div></div>
      <div class="kpi"><div class="k">Total R</div><div class="v ${cls(s.totalR || 0)}">${s.n ? rTxt(s.totalR || 0) : "—"}</div><div class="d">${s.rKnown && s.rKnown < s.n ? `R on ${s.rKnown} of ${s.n}` : "from the bot's logged risk"}</div></div>
      <div class="kpi"><div class="k">Closed PnL</div><div class="v ${cls(s.pnl || 0)}">${usd(s.pnl || 0, true)}</div><div class="d">fees ${usd(s.fees || 0, true)} · funding ${usd(s.funding || 0, true)}</div></div>
      <div class="kpi"><div class="k">Avg win / loss</div><div class="v" style="font-size:18px">${avg}</div><div class="d">${s.avgWinR != null || s.avgLossR != null ? `${s.avgWinR != null ? rTxt(s.avgWinR) : "—"} / ${s.avgLossR != null ? rTxt(s.avgLossR) : "—"}` : "in $ and R once trades close"}</div></div>
      <div class="kpi"><div class="k">Max drawdown</div><div class="v ${cls(-(s.maxDD || 0))}">${s.maxDD ? usd(-s.maxDD, true) : usd(0, true)}</div><div class="d">${s.maxDDPct ? s.maxDDPct.toFixed(1) + "% of peak equity" : "from the equity curve"}</div></div>
      <div class="kpi"><div class="k">Equity vs start</div><div class="v ${cls(s.vsStart || 0)}">${usd(s.vsStart || 0, true)}</div><div class="d">${usd(s.equity || 0, true)} vs ${usd(start, true)} start · incl. open</div></div>`;
    if (chart) chart.innerHTML = equityChart(c.curve, start);
    const laneRows = Object.entries(c.byLane || {});
    const coinRows = Object.entries(c.byCoin || {});
    const aggTable = (rows, label) => rows.length
      ? `<div class="tbl-wrap"><table class="t"><thead><tr><th>${label}</th><th class="r">N</th><th class="r">W/L</th><th class="r">R</th><th class="r">PnL</th></tr></thead><tbody>${rows.map(([k, a]) => `<tr><td class="tk">${esc(k)}</td><td class="r">${a.n}</td><td class="r">${a.wins} / ${a.losses}</td><td class="r ${cls(a.R || 0)}">${rTxt(a.R)}</td><td class="r ${cls(a.pnl || 0)}">${usd(a.pnl, true)}</td></tr>`).join("")}</tbody></table></div>`
      : `<p class="loading">No closed trades to split yet.</p>`;
    if (brk) brk.innerHTML = `<div class="card"><div class="card-h"><h2>By lane</h2><span class="note">trend4h vs channel</span></div>${aggTable(laneRows, "Lane")}</div>
      <div class="card"><div class="card-h"><h2>By coin</h2><span class="note">closed only</span></div>${aggTable(coinRows, "Coin")}</div>`;
    const rows = c.trades || [];
    if (!rows.length) {
      tbl.innerHTML = `<p class="loading pad">No closed trades yet. ${s.openN ? s.openN + " open trade" + (s.openN === 1 ? "" : "s") + " will show here when they close, with R, net PnL and the exit reason." : "The first close will show here with R, net PnL and the exit reason."}</p>`;
      return;
    }
    tbl.innerHTML = `<div class="tbl-wrap"><table class="t"><thead><tr><th>Coin</th><th>Side</th><th>Lane</th><th>Entry UK</th><th>Exit UK</th><th class="r">Entry</th><th class="r">Exit</th><th class="r hide-m">Size</th><th class="r">R</th><th class="r">PnL</th><th class="r hide-m">Fees</th><th>Reason</th><th class="r">Hold</th></tr></thead><tbody>${rows.map((t) => `<tr>
      <td class="tk">${esc(t.coin)}</td><td>${pill(t.side)}</td><td>${esc(t.lane || "—")}</td>
      <td class="mono">${ukDay.format(new Date(t.entry_t))} ${ukT(t.entry_t)}</td>
      <td class="mono">${ukDay.format(new Date(t.exit_t))} ${ukT(t.exit_t)}</td>
      <td class="r">${px(t.entry)}</td><td class="r">${px(t.exit)}</td>
      <td class="r hide-m">${esc(t.sz)}</td>
      <td class="r ${cls(t.R || 0)}">${rTxt(t.R)}</td>
      <td class="r ${cls(t.pnl)}">${usd(t.pnl, true)}</td>
      <td class="r hide-m muted">${usd(t.fees, true)}</td>
      <td>${esc(t.reason || "—")}</td>
      <td class="r mono">${holdTxt(t.hold_ms)}</td>
    </tr>`).join("")}</tbody></table></div>
    <p class="note pad">PnL is closed PnL minus fees plus funding while the trade was open. Reason is stop, TP, BE (stop moved to entry) or manual (including a trend-flip exit). Partial closes are separate rows; a flip closes the first side and opens the other.</p>`;
  }
  let rafPending = false;
  function render() { if (rafPending) return; rafPending = true; requestAnimationFrame(() => { rafPending = false; try { renderClock(); renderCall(); renderGlance(); renderLeanBoard(); renderChanges(); renderPositions(); renderBot(); renderV3(); renderV4(); } catch (e) { console.warn(e); } }); }

  // ================= v3: edge, book, scorecard, funding/OI, liquidations, options, macro =================
  // Macro calendar (UTC). Sources: federalreserve.gov FOMC calendar (decision 14:00 ET, day 2), bls.gov CPI + Employment Situation schedules (08:30 ET).
  const EVENTS = [
    ["NFP", "2026-12-04T13:30Z"], ["FOMC", "2026-12-09T19:00Z"], ["CPI", "2026-12-10T13:30Z"],
    ["NFP", "2027-01-08T13:30Z"], ["CPI", "2027-01-13T13:30Z"], ["FOMC", "2027-01-27T19:00Z"],
    ["NFP", "2027-02-05T13:30Z"], ["CPI", "2027-02-11T13:30Z"], ["NFP", "2027-03-05T13:30Z"], ["CPI", "2027-03-10T13:30Z"],
    ["FOMC", "2027-03-17T18:00Z"], ["NFP", "2027-04-02T12:30Z"], ["CPI", "2027-04-13T12:30Z"], ["FOMC", "2027-04-28T18:00Z"],
    ["NFP", "2027-05-07T12:30Z"], ["CPI", "2027-05-12T12:30Z"], ["NFP", "2027-06-04T12:30Z"], ["FOMC", "2027-06-09T18:00Z"],
    ["CPI", "2027-06-10T12:30Z"], ["NFP", "2027-07-02T12:30Z"], ["CPI", "2027-07-14T12:30Z"], ["FOMC", "2027-07-28T18:00Z"],
    ["NFP", "2027-08-06T12:30Z"], ["CPI", "2027-08-11T12:30Z"], ["NFP", "2027-09-03T12:30Z"], ["CPI", "2027-09-14T12:30Z"],
    ["FOMC", "2027-09-15T18:00Z"], ["NFP", "2027-10-08T12:30Z"], ["CPI", "2027-10-14T12:30Z"], ["FOMC", "2027-10-27T18:00Z"],
    ["NFP", "2027-11-05T12:30Z"], ["CPI", "2027-11-10T13:30Z"], ["FOMC", "2027-11-17T19:00Z"],
  ].map(([k, t]) => ({ k, t: Date.parse(t) }));
  const ukWk = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", day: "numeric", month: "short" });
  function nextEvent() { const n = Date.now(); return EVENTS.find((e) => e.t > n - 30 * 60_000) || null; }
  function macroText(e) { if (!e) return ""; const h = (e.t - Date.now()) / 3600_000; const when = h < 0 ? "now" : h < 48 ? `in ${h < 1 ? Math.max(1, Math.round(h * 60)) + "m" : Math.round(h) + "h"}` : `${Math.round(h / 24)}d`; return { label: `${e.k} ${ukWk.format(new Date(e.t))} ${ukT(e.t)} UK`, when, soon: h < 48 }; }

  // Wallet track record (30d, from snapshot.track)
  function trackOf(addrOrName) {
    const w = (S.track && S.track.w) || {}; const a = addrOrName && addrOrName.startsWith("0x") && addrOrName.length === 42 ? addrOrName : (WALLETS.find((x) => x.name === addrOrName) || {}).address;
    return a ? w[a] : null;
  }
  function tipFor(nameOrAddr) {
    const t = trackOf(nameOrAddr); if (!t) return "";
    const parts = []; if (t.win != null) parts.push(`Won ${t.win}% of ${t.closes} round trip${t.closes > 1 ? "s" : ""}`); if (t.pnl30 != null) parts.push(`30d PnL ${t.pnl30 >= 0 ? "+" : "−"}${usd(Math.abs(t.pnl30))}`);
    return parts.join(" · ");
  }
  const whoTip = (name) => { const t = tipFor(name); return t ? ` data-tip="${esc(t)}" tabindex="0"` : ""; };

  // Lean for any coin (incl. xyz), used by the book panel
  function leanAny(coin) {
    let L = 0, Sh = 0, nl = 0, ns = 0;
    for (const p of allPositions()) { if (p.coin !== coin) continue; const w = wOf(p.group); if (p.side === "LONG") { L += w; nl++; } else { Sh += w; ns++; } }
    for (const v of xVotes(coin)) { if (v.side === "LONG") { L += v.w; nl++; } else { Sh += v.w; ns++; } }
    const tot = L + Sh; return { side: !tot ? "FLAT" : L > Sh ? "LONG" : Sh > L ? "SHORT" : "FLAT", share: tot ? Math.max(L, Sh) / tot : 0, nl, ns, n: nl + ns };
  }
  function bookRows() { return null; } // public site: never render personal book


  // Funding / OI
  const apr = (rate, ih) => (Number.isFinite(rate) ? (rate / (ih || 1)) * 24 * 365 * 100 : NaN);
  const aprTxt = (v) => (Number.isFinite(v) ? `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0)}%` : "—");
  function histAt(coin, t) {
    let best = null; for (const h of S.oiHist || []) { const v = h.c && h.c[coin]; if (!v) continue; if (!best || Math.abs(h.t - t) < Math.abs(best.t - t)) best = { t: h.t, oi: v[0], mark: v[1] }; }
    return best && Math.abs(best.t - t) < 50 * 60_000 ? best : null;
  }
  function flowRead(oiChg, pxChg) {
    if (!Number.isFinite(oiChg) || !Number.isFinite(pxChg)) return { k: "—", cls: "muted", tip: "" };
    if (Math.abs(oiChg) < 0.5 || Math.abs(pxChg) < 0.2) return { k: "Quiet", cls: "muted", tip: "OI or price barely moved in 4 hours" };
    if (oiChg > 0 && pxChg > 0) return { k: "OI up, price up", cls: "pos", tip: "A common heuristic reads this as new longs. Open interest and price together cannot prove which participants opened or closed." };
    if (oiChg > 0 && pxChg < 0) return { k: "OI up, price down", cls: "neg", tip: "A common heuristic reads this as new shorts. Open interest and price together cannot prove which participants opened or closed." };
    if (oiChg < 0 && pxChg > 0) return { k: "OI down, price up", cls: "acc", tip: "A common heuristic reads this as shorts covering. It is a rule of thumb, not proof of who traded." };
    return { k: "OI down, price down", cls: "acc", tip: "A common heuristic reads this as longs closing. It is a rule of thumb, not proof of who traded." };
  }
  function ctxRow(coin) {
    const c = S.ctx || {}, hlS = (c.hl || {})[coin], live = (S.ctxLive || {})[coin], hl = live || hlS; if (!hl) return null;
    const v = { ...((c.venues || {})[coin] || {}), ...(((S.predLive || {})[coin]) || {}) };
    const okx = (c.okx || {})[coin] || {};
    const now = live ? S.ctxLiveAt : c.at; const past = histAt(coin, now - H4);
    let oiChg = NaN, src = "HL", pxChg = NaN;
    if (past && hl.oi) { oiChg = (hl.oi / past.oi - 1) * 100; pxChg = (hl.mark / past.mark - 1) * 100; }
    else { oiChg = okx.oiChg4h; src = "OKX"; }
    if (!Number.isFinite(pxChg)) pxChg = (c.px4h || {})[coin];
    const hlNow = apr(hl.funding, 1), hlNext = v.HlPerp ? apr(v.HlPerp.rate, v.HlPerp.ih) : NaN;
    const cex = ["BinPerp", "BybitPerp"].filter((k) => v[k]).map((k) => apr(v[k].rate, v[k].ih)); if (Number.isFinite(okx.rate)) cex.push(apr(okx.rate, okx.ih));
    const cexAvg = cex.length ? cex.reduce((a, b) => a + b, 0) / cex.length : NaN;
    const flags = [];
    const hf = Number.isFinite(hlNext) ? hlNext : hlNow;
    if (Number.isFinite(cexAvg) && Math.sign(hf) !== Math.sign(cexAvg) && Math.abs(hf - cexAvg) > 5) flags.push(`Funding: HL ${aprTxt(hf)} vs CEX ${aprTxt(cexAvg)}`);
    if (src === "HL" && Number.isFinite(okx.oiChg4h) && Math.abs(oiChg) > 0.5 && Math.abs(okx.oiChg4h) > 0.5 && Math.sign(oiChg) !== Math.sign(okx.oiChg4h)) flags.push(`OI: HL ${pct(oiChg)} vs OKX ${pct(okx.oiChg4h)}`);
    return { coin, hlNow, hlNext, bin: v.BinPerp ? apr(v.BinPerp.rate, v.BinPerp.ih) : NaN, byb: v.BybitPerp ? apr(v.BybitPerp.rate, v.BybitPerp.ih) : NaN,
      okxF: Number.isFinite(okx.rate) ? apr(okx.rate, okx.ih) : NaN, oiUsd: hl.oi * hl.mark, oiChg, src, pxChg, okxOi: okx.oiChg4h, read: flowRead(oiChg, pxChg), flags };
  }
  function renderFunding() {
    const el = $("funding"); if (!el) return;
    const coins = [...MAJORS]; const rows = coins.map(ctxRow).filter(Boolean);
    if (!rows.length) { el.innerHTML = `<p class="loading">Loading funding and open interest…</p>`; return; }
    const callCoin = S.call && !S.call.none ? S.call.coin : "";
    el.innerHTML = `<div class="tbl-wrap"><table class="t"><thead><tr><th>Coin</th><th class="r">Funding APR</th><th class="r hide-m">Next (HL)</th><th class="r hide-m">Binance</th><th class="r hide-m">Bybit</th><th class="r hide-m">OKX</th><th class="r hide-m">OI</th><th class="r">OI 4-hour</th><th class="r">Price 4-hour</th><th>Read</th><th class="hide-m">Cross-venue</th></tr></thead><tbody>${rows.map((r) => `<tr${r.coin === callCoin ? ` class="hl-row"` : ""}>
      <td class="tk">${r.coin}${r.coin === callCoin ? `<span class="badge">CALL</span>` : ""}</td><td class="r ${cls(r.hlNow)}">${aprTxt(r.hlNow)}</td><td class="r hide-m ${cls(r.hlNext)}">${aprTxt(r.hlNext)}</td>
      <td class="r hide-m muted">${aprTxt(r.bin)}</td><td class="r hide-m muted">${aprTxt(r.byb)}</td><td class="r hide-m muted">${aprTxt(r.okxF)}</td><td class="r hide-m">${usd(r.oiUsd)}</td>
      <td class="r ${cls(r.oiChg)}">${pct(r.oiChg)}${r.src === "OKX" ? `<sup class="muted" title="HL 4-hour history still building, OKX shown">okx</sup>` : ""}</td><td class="r ${cls(r.pxChg)}">${pct(r.pxChg)}</td>
      <td><span class="read ${r.read.cls}" title="${esc(r.read.tip)}">${r.read.k}</span></td>
      <td class="hide-m">${r.flags.length ? r.flags.map((f) => `<span class="flag">⚠ ${esc(f)}</span>`).join(" ") : `<span class="muted">in line</span>`}</td></tr>`).join("")}</tbody></table></div>`;
    const anyOkx = rows.some((r) => r.src === "OKX");
    if ($("fundingNote")) $("fundingNote").textContent = `Hyperliquid live · Binance/Bybit via HL predicted funding · OKX OI ${S.ctx && S.ctx.at ? "as of " + ukT(S.ctx.at) : ""}${anyOkx ? " · HL 4-hour OI history still building" : ""}`;
  }

  // Liquidations near price (tracked accounts)
  let liqCoin = "";
  function renderLiq() {
    const el = $("liq"); if (!el) return; const L = S.liq; if (!L || !L.coins) { el.innerHTML = `<p class="loading">Liquidation levels load with the hourly snapshot.</p>`; return; }
    const callCoin = S.call && !S.call.none ? S.call.coin : "BTC"; const coin = liqCoin || callCoin; const d = L.coins[coin] || { above: [], below: [] };
    const mark = Number(S.mids[coin]) || 0; const all = [...d.above, ...d.below]; const mx = Math.max(1, ...all.map((r) => r[2]));
    const row = (r) => `<li><span class="mono lv">${px(mark * (1 + r[0] / 100))}</span><span class="mono d ${r[0] > 0 ? "neg" : "pos"}">${r[0] > 0 ? "+" : ""}${r[0]}%</span><span class="lb"><i class="${r[1] === "S" ? "s" : "l"}" style="width:${Math.max(3, (r[2] / mx) * 100)}%"></i></span><span class="mono amt">${usd(r[2])}</span><span class="muted n">${r[3]} acct${r[3] > 1 ? "s" : ""}</span></li>`;
    const tabs = MAJORS.map((c) => `<button type="button" class="seg${c === coin ? " on" : ""}" data-liq="${c}">${c}</button>`).join("");
    el.innerHTML = `<div class="segs">${tabs}</div>
      <div class="ladder"><div class="lh"><span class="k">Above: shorts get liquidated (squeeze fuel)</span></div><ul>${d.above.slice().reverse().map(row).join("") || `<li class="muted empty">None within +60%</li>`}</ul>
      <div class="markline"><span class="k">Mark</span><span class="mono">${px(mark)}</span></div>
      <ul>${d.below.map(row).join("") || `<li class="muted empty">None within −60%</li>`}</ul><div class="lh"><span class="k">Below: longs get liquidated (flush fuel)</span></div></div>
      <p class="note pad">${L.accounts} tracked accounts (graded wallets + top leaderboard), 2% buckets, as of ${ukT(L.at)} UK. Big accounts run low leverage, so their levels sit far from price. A paid Coinglass heatmap would add the retail high-leverage clusters near price.</p>`;
    el.querySelectorAll("[data-liq]").forEach((b) => b.addEventListener("click", () => { liqCoin = b.dataset.liq; renderLiq(); }));
  }
  function liqNearest(coin) { const d = S.liq && S.liq.coins && S.liq.coins[coin]; if (!d) return null; return { up: d.above[0], dn: d.below[0] }; }

  // Options skew / basis (Deribit)
  function optRead(o) { if (!o) return { k: "—", cls: "muted" }; if (o.skew > 5) return { k: "Hedged: puts bid", cls: "acc" }; if (o.skew > 2) return { k: "Mild hedging", cls: "muted" }; if (o.skew < -2) return { k: "Calls bid: chasing upside", cls: "pos" }; return { k: "Neutral", cls: "muted" }; }
  function renderOpts() {
    const el = $("opts"); if (!el) return; const O = S.opts; if (!O || !Object.keys(O).length) { el.innerHTML = `<p class="loading">Options data loads with the hourly snapshot.</p>`; return; }
    el.innerHTML = `<table class="t"><thead><tr><th>Coin</th><th class="r">25Δ skew</th><th class="r">Put/call OI</th><th class="r">Basis APR</th><th>Read</th></tr></thead><tbody>${["BTC", "ETH"].filter((c) => O[c]).map((c) => { const o = O[c], r = optRead(o);
      return `<tr><td class="tk">${c}</td><td class="r" title="${o.days}d expiry: put IV ${o.putIv} vs call IV ${o.callIv}">${o.skew > 0 ? "+" : ""}${o.skew.toFixed(1)} vol</td><td class="r">${o.pcOi ?? "—"}</td><td class="r ${cls(o.basisApr)}">${o.basisApr != null ? aprTxt(o.basisApr) : "—"}</td><td><span class="read ${r.cls}">${r.k}</span></td></tr>`; }).join("")}</tbody></table>
      <p class="note pad">Deribit, ~30-day expiry. Skew = 25-delta put IV minus call IV: positive means traders pay up for downside protection. Basis = nearest future vs index, annualised.</p>`;
  }

  // Book vs wallets
  function renderBook() { /* personal panel: not part of the public build */ }

  // Scorecard
  const ST = { target: ["TARGET", "pos"], stopped: ["STOPPED", "neg"], open: ["OPEN", "acc"], expired: ["EXPIRED", "muted"] };
  let scAll = false;
  function renderScore() {
    const el = $("score"); if (!el) return; const sc = S.scorecard; if (!sc) { el.innerHTML = `<p class="loading">Scorecard loads with the hourly snapshot.</p>`; return; }
    const st = sc.stats || {}; const done = (st.target || 0) + (st.stopped || 0);
    if ($("scoreNote")) $("scoreNote").textContent = `every qualifying wallet coin · since ${ukDay.format(new Date(st.since))} ${ukT(st.since)} UK · target 2R, stop −1R`;
    const zs = Object.fromEntries((S.wcoins || []).filter((r) => r.call).map((r) => [r.coin, liveZone({ ...r, mark: Number(S.mids[r.coin]) || r.mark })]));
    const calls = (sc.calls || []).slice(0, scAll ? 30 : 10).map((c) => { const [k, cl] = ST[c.status] || [c.status, "muted"]; const r = c.R != null ? `${c.R > 0 ? "+" : c.R < 0 ? "−" : ""}${Math.abs(c.R).toFixed(1)}R` : "";
      const flag = [c.btLine, c.liveLine, c.walletLine, c.macroLine, c.timingLine].filter(Boolean).map((x) => `<div class="note">${esc(x)}</div>`).join("");
      return `<tr><td class="mono"><span class="hide-m">${ukDay.format(new Date(c.t))} </span>${ukT(c.t)}</td><td class="tk">${esc(c.coin)}${(c.tier==="A+"||c.aPlus)?`<span class="ct-flagchip ct-aplus">A+</span>`:""}${c.weekend ? `<span class="ct-flagchip">WEEKEND</span>` : ""}</td><td>${pill(c.side)}</td><td class="r hide-m">${px(c.entry)}</td><td><span class="stc ${cl}">${k}</span>${c.status === "open" && zs[c.coin] ? ` <span class="zs ${ZS[zs[c.coin]] || ""} xs">${zs[c.coin]}</span>` : ""}</td><td class="r ${cls(c.R || 0)}">${r}</td></tr>` + (flag ? `<tr><td colspan="6" style="padding-top:0">${flag}</td></tr>` : ""); }).join("");
    const bt = (sc.botTrades || []).map((t) => `<tr><td class="mono">${esc((t.ts_uk || "").slice(5))}</td><td class="tk">${esc(t.coin)}</td><td>${esc(t.action)} ${esc(t.side || "")}</td><td class="r">${px(t.price)}</td><td class="r muted">${t.stop ? "stop " + px(t.stop) : ""}</td></tr>`).join("");
    el.innerHTML = `<div class="minikpis"><div><span class="k">Calls</span><b class="mono">${st.n || 0}</b></div><div><span class="k">Hit target</span><b class="mono pos">${st.target || 0}</b></div><div><span class="k">Stopped</span><b class="mono neg">${st.stopped || 0}</b></div><div><span class="k">Net R (closed)</span><b class="mono ${cls(st.netR || 0)}">${(st.netR || 0) > 0 ? "+" : ""}${(st.netR || 0).toFixed(1)}R</b></div></div>
      <div class="tbl-wrap"><table class="t"><thead><tr><th>Called</th><th>Coin</th><th>Side</th><th class="r hide-m">Entry</th><th>Result</th><th class="r">R</th></tr></thead><tbody>${calls || `<tr><td colspan="6" class="muted">No calls logged yet.</td></tr>`}</tbody></table></div>
      ${(sc.calls || []).length > 10 ? `<button type="button" class="more" id="scMore">${scAll ? "Show fewer" : "Show all calls"}</button>` : ""}
      ${sc.byCoin ? `<div class="subh"><span class="k">By coin (live log)</span></div><div class="bycoin">${Object.entries(sc.byCoin).sort((a, b) => b[1].n - a[1].n).map(([c, b]) => `<span class="bc"><b>${esc(coinName(c))}</b> ${b.n} · <span class="pos">${b.target}T</span>/<span class="neg">${b.stopped}S</span>${b.open ? `/<span class="acc">${b.open}o</span>` : ""} · <span class="${cls(b.R)}">${b.R > 0 ? "+" : ""}${b.R}R</span></span>`).join("")}</div>` : ""}
      ${done < 10 ? `<p class="note pad">Small sample: ${done} closed so far. Judge the edge after 20+.</p>` : ""}
      <div class="subh"><span class="k">$200 bot trades</span></div>
      ${bt ? `<div class="tbl-wrap"><table class="t"><tbody>${bt}</tbody></table></div>` : `<p class="note pad">No bot trades yet. It acts only on 4-hour closes (next ${ukT(nextBar())} UK).</p>`}`;
    const sm = $("scMore"); if (sm) sm.onclick = () => { scAll = !scAll; renderScore(); };
  }

  // Today's edge strip
  function nearestCandidate() {
    let best = null; for (const coin of MAJORS) { const l = lean(coin), ind = indicators(coin); if (!ind || l.side === "FLAT" || l.n < 3) continue; if (!best || l.share > best.l.share) best = { coin, l, ind }; }
    return best;
  }
  function renderEdge() {
    const el = $("edge"); if (!el) return; const c = S.call; const ev = macroText(nextEvent());
    const evHtml = ev && ev.soon ? `<span class="flag">⚠ ${esc(ev.label)} (${ev.when})</span>` : "";
    if (!c) { el.innerHTML = `<div class="edge-cell main"><span class="k">Model idea · not a channel call</span><div class="edge-trade muted">Loading…</div></div>`; return; }
    const brows = bookRows() || [];
    const bookSum = () => { const ag = brows.filter((r) => r.agree === "against"), ns = brows.filter((r) => !r.stop);
      return `${ag.length ? `<span class="neg">${ag.length} against the wallets</span> (${ag.map((r) => esc(coinName(r.coin))).join(", ")})` : `<span class="pos">none against the wallets</span>`}${ns.length ? ` · <span class="neg">${ns.length} without a stop</span>` : ""}`; };
    if (c.none) {
      const n = nearestCandidate();
      el.innerHTML = `<div class="edge-cell main"><span class="k">Model idea · not a channel call</span><div class="edge-trade">NO TRADE</div><div class="d">Waiting is a position</div><div class="d">${proofLine()}</div></div>
        <div class="edge-cell"><span class="k">Why</span><p>No big coin has 65%+ wallet agreement with a matching 4-hour trend.${n ? ` Closest: <b>${n.coin} ${n.l.side.toLowerCase()}</b>, ${Math.round(n.l.share * 100)}% agree, trend ${n.ind.trend === "FLAT" ? "flat" : n.ind.trend === "LONG" ? "up" : "down"}.` : ""}</p></div>
        <div class="edge-cell"><span class="k">What changes it</span><p>A 4-hour trend that lines up with the wallet lean.${evHtml ? "<br>" + evHtml : ""}</p></div>
        <div class="edge-cell"><span class="k">Remember</span><p>Always use a stop. Size it so one loss is a small, known amount.</p></div>`;
      return;
    }
    const ac = anchored(c); const agree = Math.round(c.l.share * 100), n = c.side === "LONG" ? c.l.nl : c.l.ns; const fr = ctxRow(c.coin); const fl = (S.flow || {})[c.coin];
    const fund = fr ? `funding ${aprTxt(Number.isFinite(fr.hlNext) ? fr.hlNext : fr.hlNow)} APR` : "";
    const flow = fr && fr.read.k !== "—" ? `OI read: <span class="${fr.read.cls}">${fr.read.k.toLowerCase()}</span>` : "";
    const flowOk = fr && ((c.side === "LONG" && fr.read.k === "OI up, price up") || (c.side === "SHORT" && fr.read.k === "OI up, price down"));
    const flowBad = fr && ((c.side === "LONG" && fr.read.k === "OI up, price down") || (c.side === "SHORT" && fr.read.k === "OI up, price up"));
    const crowdFund = fr && ((c.side === "LONG" && fr.hlNow > 30) || (c.side === "SHORT" && fr.hlNow < -30));
    const lq = liqNearest(c.coin); const mark = Number(S.mids[c.coin]) || c.mark;
    const lqTxt = lq && (c.side === "SHORT" ? lq.up : lq.dn) ? (() => { const r = c.side === "SHORT" ? lq.up : lq.dn; return `Nearest tracked ${c.side === "SHORT" ? "short" : "long"} liquidations ${r[0] > 0 ? "+" : ""}${r[0]}% (${usd(r[2])}) at ~${px(mark * (1 + r[0] / 100))}`; })() : "";
    el.innerHTML = `<div class="edge-cell main"><span class="k">Model idea · not a channel call</span><div class="edge-trade"><span>${esc(c.coin)}</span> <span class="side ${c.side}">${c.side}</span></div><div class="d mono">entry ${px(ac.entry != null ? ac.entry : (ac.zoneLo + ac.zoneHi) / 2)}</div>${(() => { const st = entryStatus(ac); return st ? `<div class="estat-mini ${st.cls}">${st.k}</div>` : ""; })()}<div class="d">${proofLine()}</div></div>
      <div class="edge-cell"><span class="k">Why</span><p><b>${agree}%</b> wallet agreement (${n}/${c.l.n}) · 4-hour trend <b class="${c.side === "LONG" ? "pos" : "neg"}">${c.side === "LONG" ? "up" : "down"}</b>${flow ? " · " + flow : ""}${fund ? " · " + fund : ""}${flowOk ? ` <span class="pos">✓ flow confirms</span>` : flowBad ? ` <span class="neg">⚠ flow disagrees</span>` : ""}${crowdFund ? ` <span class="acc">⚠ funding crowded</span>` : ""}${fl ? ` · flow: <span class="${FR[fl.read] || "muted"}">${fl.read.toLowerCase()}</span>` : ""}</p></div>
      <div class="edge-cell"><span class="k">What kills it</span><p>4-hour close ${c.side === "LONG" ? "below" : "above"} <b class="mono">${px(ac.stop)}</b>, or agreement under 65%.${lqTxt ? `<br><span class="muted">${lqTxt}</span>` : ""}${evHtml ? "<br>" + evHtml : ""}</p></div>
      <div class="edge-cell"><span class="k">Remember</span><p>Always use a stop. Size it so one loss is a small, known amount.</p></div>`;
  }

  function renderRoster() {
    const el = $("roster"); if (!el) return; const w = (S.track && S.track.w) || {};
    const ms = (S.members && S.members.length ? S.members : MEMBERS0.map(([name, id, venue, tier, weight, unverified]) => ({ name, id, venue, tier, weight, unverified })));
    const order = { CORE: 0, REVIEW: 1, DEMOTED: 2 };
    const sorted = [...ms].sort((a, b) => (order[a.tier] ?? 9) - (order[b.tier] ?? 9));
    const tw = ms.reduce((s2, m) => s2 + Number(m.weight || 0), 0);
    const row = (x) => { const t = (x.venue === "hyperliquid" && w[x.id]) || {}; const hl = x.venue === "hyperliquid" && x.id;
      const nm = hl ? `<a href="https://app.hyperliquid.xyz/explorer/address/${x.id}" target="_blank" rel="noopener noreferrer">${esc(x.name)}</a>` : esc(x.name);
      return `<tr><td class="w">${nm}${tierBadge(x.tier)}${x.unverified ? `<span class="badge dim" data-tip="Self-reported by the exchange. Counts as a vote but is unverified until we hold 28 days of our own history." tabindex="0">UNVERIFIED</span>` : ""}</td><td>${esc(VEN[x.venue] || x.venue)}</td><td class="r">${Number(x.weight)}</td><td class="r ${cls(t.pnl30)}">${t.pnl30 != null ? (t.pnl30 >= 0 ? "+" : "−") + usd(Math.abs(t.pnl30)) : "—"}</td><td class="r hide-m">${t.win != null ? t.win + "%" + (t.partial ? "*" : "") : "—"}</td><td class="r hide-m muted">${t.closes ?? "—"}</td></tr>`; };
    el.innerHTML = `<div class="tbl-wrap"><table class="t"><thead><tr><th>Trader</th><th>Venue</th><th class="r">Vote weight</th><th class="r">30d PnL</th><th class="r hide-m">Win rate</th><th class="r hide-m">Round trips</th></tr></thead><tbody>${sorted.map(row).join("")}</tbody></table></div>
      <p class="note pad">${ms.length} graded traders, ${tw % 1 ? tw.toFixed(1) : tw} weighted votes in total. CORE counts 2, REVIEW 1, DEMOTED 0.5: nobody is removed, a weaker grade just votes less. Grades are re-checked every Sunday. Tracked traders are public on-chain accounts or public exchange leaderboards. Off-Hyperliquid positions are read hourly. 30d record is for Hyperliquid traders: win rate = share of round trips that made money, "—" = no full exit in 30 days. * = Hyperliquid serves only the last 10k fills.</p>`;
  }
  // ---- graded roster: members.json (box) -> WALLETS (HL, polled live) + S.xpos (other venues) ----
  function setMembers(ms) {
    const hl = ms.filter((m) => m.venue === "hyperliquid" && /^0x[0-9a-fA-F]{40}$/.test(m.id || ""));
    if (hl.length < 5) return false;  // never accept a truncated roster
    WALLETS.length = 0; for (const m of hl) WALLETS.push({ name: m.name, address: m.id.toLowerCase(), group: m.tier, weight: Number(m.weight) });
    S.members = ms; return true;
  }
  function applyMembers(o) {
    try {
      if (o && Array.isArray(o.members) && o.members.length) setMembers(o.members);
      if (o && Array.isArray(o.xpos)) S.xpos = o.xpos;
      if (o && Array.isArray(o.leanAll)) S.leanAll = o.leanAll;
    } catch { /* keep the embedded roster */ }
  }
  async function loadMembers() { try { applyMembers(await getData("members.json")); } catch { /* */ } }
  // One weighted lean per coin across every venue/dex: majors always, other coins when 3+ graded traders share a side or a big new $ move happened.
  function computeLeanAll() {
    const live = liveOK();
    if (!live) return (S.leanAll || []).map((r) => ({ ...r }));
    const by = {}; const add = (coin, side, who, venue, w, ntl) => { const c = by[coin] || (by[coin] = { LONG: {}, SHORT: {}, v: new Set() }); const k = venue + "|" + who; if (!c[side][k]) c[side][k] = { w, ntl: 0 }; c[side][k].ntl += ntl || 0; c.v.add(venue); };
    for (const p of allPositions()) if (p.ntl >= MIN_VOTE_NTL) add(normCoin(p.coin), p.side, p.who, "hyperliquid", wOf(p.group), p.ntl);
    for (const r of S.xpos || []) add(r.coin, r.side, r.who, r.venue, Number(r.weight) || wOf(r.tier), r.ntl);
    const mine = new Set(((bookRows && bookRows()) || []).map((r) => normCoin(r.coin)));
    const big = new Set((S.activity || []).filter((e) => e.ntl >= 1e6 && Date.now() - e.t < 12 * 3600_000).map((e) => normCoin(e.coin)));
    const rows = [];
    for (const c of new Set([...Object.keys(by), ...MAJORS])) {
      const e = by[c] || { LONG: {}, SHORT: {}, v: new Set() }; const wl = Object.values(e.LONG).reduce((a, x) => a + x.w, 0), ws = Object.values(e.SHORT).reduce((a, x) => a + x.w, 0);
      const nl = Object.keys(e.LONG).length, ns = Object.keys(e.SHORT).length, tot = wl + ws; const side = wl > ws ? "LONG" : ws > wl ? "SHORT" : "FLAT";
      const why = MAJORS.includes(c) ? "major" : Math.max(nl, ns) >= 3 ? "crowded" : big.has(c) ? "big move" : "";
      if (!why) continue;
      rows.push({ coin: c, side, wl, ws, tot, nl, ns, n: nl + ns, venues: [...e.v].sort(), why, share: tot ? Math.max(wl, ws) / tot : 0 });
    }
    return rows;
  }
  const fw = (x) => (Math.abs(x - Math.round(x)) < 1e-9 ? String(Math.round(x)) : x.toFixed(1));
  function leanLine(r) {
    if (!r.tot) return "no graded trader holds it";
    const long = r.side === "LONG", flat = r.side === "FLAT"; const w = long ? r.wl : flat ? Math.max(r.wl, r.ws) : r.ws, n = long ? r.nl : flat ? Math.max(r.nl, r.ns) : r.ns;
    return `${fw(w)} of ${fw(r.tot)} weighted votes ${flat ? "split" : long ? "long" : "short"} (${n} of ${r.n} traders, ${(r.venues || []).map((v) => VSH[v] || v).join("+")})`;
  }
  function renderLeanAll() {
    const el = $("leanAll"); if (!el) return; const rows = computeLeanAll();
    if (!rows.length) { el.innerHTML = `<p class="loading">Loading…</p>`; return; }
    const rank = { major: 0, "big move": 1, crowded: 2 };
    rows.sort((a, b) => (rank[a.why] ?? 9) - (rank[b.why] ?? 9) || (b.tot - a.tot));
    const note = $("leanAllNote"); if (note) note.textContent = `${rows.length} coins · weighted votes across all venues`;
    el.innerHTML = `<ul class="leanall">${rows.map((r) => `<li><b class="tk">${esc(coinName(r.coin))}</b> <span class="${r.side === "LONG" ? "pos" : r.side === "SHORT" ? "neg" : "muted"}">${esc(leanLine(r))}</span>${r.why === "major" ? "" : ` <span class="why">${esc(r.why)}</span>`}</li>`).join("")}</ul>`;
  }

  let leanAllOpen = false;
  function renderLeanBoard() {
    const el = $("leanBoard"); if (!el) return;
    const wc = wcRows();
    const all = computeLeanAll();
    const byAll = Object.fromEntries(all.map((r) => [normCoin(r.coin), r]));
    const coins = [];
    const seen = new Set();
    for (const r of wc) {
      const k = normCoin(r.coin); seen.add(k);
      const a = byAll[k];
      coins.push({ coin: r.coin, l: r.l, ntl: r.ntl, trend: r.trend, mark: r.mark, call: r.call, callLv: r.callLv, share: r.l && r.l.tot ? r.l.share : (a && a.share), why: a && a.why });
    }
    for (const a of all) {
      const k = normCoin(a.coin);
      if (seen.has(k)) continue;
      coins.push({ coin: a.coin, l: { side: a.side, nl: a.nl, ns: a.ns, n: a.n, share: a.share }, ntl: 0, trend: null, mark: Number(S.mids[a.coin]) || 0, call: false, share: a.share, why: a.why });
    }
    const rank = { major: 0, "big move": 1, crowded: 2 };
    coins.sort((a, b) => (b.ntl || 0) - (a.ntl || 0) || (rank[a.why] ?? 9) - (rank[b.why] ?? 9));
    const note = $("leanAllNote");
    if (note) note.textContent = coins.length + " coins · lean, dollars, 4-hour trend, and call status in one board.";
    const shown = leanAllOpen ? coins : coins.slice(0, 20);
    const row = (r) => {
      const l = r.l || {}, tot = (l.nl || 0) + (l.ns || 0);
      const side = l.side || "FLAT";
      const sp = side === "SHORT" ? Math.round((l.share || 0) * 100) : side === "LONG" ? Math.round((1 - (l.share || 0)) * 100) : 50;
      const shortPct = side === "SHORT" ? Math.round((l.share || 0) * 100) : side === "LONG" ? 100 - Math.round((l.share || 0) * 100) : 50;
      const longPct = 100 - shortPct;
      const zst = r.call ? liveZone(r) : null;
      const st = zst ? `<span class="st ${zst === "ENTER NOW" ? "st-enter" : zst === "SKIPPED" ? "st-skipped" : "st-wait"}">${zst === "ENTER NOW" ? "Enter now" : zst === "SKIPPED" ? "Skipped" : "Updating"}</span>` : `<span class="muted">—</span>`;
      const bar = tot ? `<div class="ttl-divbar" style="height:8px"><i class="mid"></i><div class="seg long" style="width:${longPct}%"></div><div class="seg short" style="width:${shortPct}%"></div></div>` : "";
      const leanLab = side === "FLAT" ? "Flat" : (side === "SHORT" ? shortPct + "% short" : longPct + "% long");
      const tr = r.trend ? `<span class="st ${r.trend === "LONG" ? "st-long" : r.trend === "SHORT" ? "st-short" : "st-muted"}" data-term="4-hour trend">${r.trend === "LONG" ? "4-hour up" : r.trend === "SHORT" ? "4-hour down" : "Flat"}</span>` : `<span class="muted">…</span>`;
      return `<div class="ttl-lean-row">
        <div class="tk">${esc(coinName(r.coin))}${r.coin && String(r.coin).includes(":") ? '<span class="muted xs"> xyz</span>' : ""}</div>
        <div class="bar">${bar}<div class="muted xs">${esc(leanLab)}${tot ? " · " + l.nl + "L/" + l.ns + "S" : ""}</div></div>
        <div class="sz">${r.ntl ? usd(r.ntl) : "—"}</div>
        <div class="tr">${tr}</div>
        <div class="st">${st}</div>
      </div>`;
    };
    const wst = (window.TTL && window.TTL.resolveWalletStatus) ? window.TTL.resolveWalletStatus({ dataStatus: S.dataStatus }, { dataStatus: S.dataStatus, health: S.health }) : null;
    const mode = (window.TTL && window.TTL.walletPanelMode) ? window.TTL.walletPanelMode(wst, !!coins.length) : (coins.length ? "rows" : "quiet");
    const fallbackNote = mode === "rows-fallback" && window.TTL.delayedNote ? `<p class="note pad ttl-delayed-note">${esc(window.TTL.delayedNote(wst))}</p>` : "";
    el.innerHTML = mode === "delayed" && window.TTL && window.TTL.delayedEmptyHtml
      ? window.TTL.delayedEmptyHtml("lean", wst)
      : coins.length
      ? `<div class="ttl-lean-grid">${shown.map(row).join("")}</div>
         ${coins.length > 20 ? `<button type="button" class="more" id="leanMore">${leanAllOpen ? "Show top 20" : "Show all " + coins.length + " coins"}</button>` : ""}
         <p class="note pad">Enter now is shown only for an official Trade Desk channel call that is still close to the fill. Dollars are Hyperliquid quality size; trend is the 4-hour EMA stack.</p>${fallbackNote}`
      : `<div class="ttl-empty"><h3>No lean yet</h3><p>Waiting for the latest graded-wallet read.</p></div>`;
    const mb = $("leanMore"); if (mb) mb.onclick = () => { leanAllOpen = !leanAllOpen; renderLeanBoard(); };
  }
  function renderV3() { renderEdge(); renderBook(); renderScore(); renderFunding(); renderLiq(); renderOpts(); renderRoster(); renderLeanAll(); renderLeanBoard(); }
  let ctxBusy = false;
  async function refreshCtx() {
    if (ctxBusy) return; ctxBusy = true;
    try {
      const mac = await post({ type: "metaAndAssetCtxs" }, 3);
      if (Array.isArray(mac) && mac[0]) { const o = {}; mac[0].universe.forEach((u, i) => { if (MAJORS.includes(u.name)) { const c = mac[1][i]; o[u.name] = { funding: Number(c.funding), oi: Number(c.openInterest), mark: Number(c.markPx) }; } }); S.ctxLive = o; S.ctxLiveAt = Date.now(); }
      const pf = await post({ type: "predictedFundings" }, 4);
      if (Array.isArray(pf)) { const o = {}; for (const [coin, vs] of pf) if (MAJORS.includes(coin)) { o[coin] = {}; for (const [v, x] of vs) if (x) o[coin][v] = { rate: Number(x.fundingRate), ih: x.fundingIntervalHours || 8 }; } S.predLive = o; }
    } catch { /* keep snapshot values */ }
    ctxBusy = false; render();
  }

  // ================= v4: proof, alerts, live book, entry timing, flips, order flow, utilities =================
  const RULE_MAJORS = ["BTC", "ETH", "SOL", "HYPE", "ZEC", "XRP", "BNB", "DOGE", "ADA", "AVAX", "LINK", "LTC", "DOT", "BCH", "TRX"]; // quant100k rules_config.json
  const fmtDur = (ms) => { ms = Math.max(0, ms); const h = Math.floor(ms / 3600_000), m = Math.floor((ms % 3600_000) / 60_000), s = Math.floor((ms % 60_000) / 1000); return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`; };
  const ukHM = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false });
  function session() {
    const parts = Object.fromEntries(ukHM.formatToParts(new Date()).map((p) => [p.type, p.value])); const m = Number(parts.hour) * 60 + Number(parts.minute); const wk = parts.weekday === "Sat" || parts.weekday === "Sun";
    let s = m < 480 ? "Asia" : m < 810 ? "London" : m < 990 ? "London/NY overlap" : m < 1260 ? "New York" : "Late US";
    return { name: s, note: wk ? "weekend: thin liquidity" : s === "London/NY overlap" ? "most liquid hours" : s === "Asia" || s === "Late US" ? "thinner liquidity" : "" };
  }
  function renderSession() { const el = $("sess"); if (!el) return; const s = session(); el.innerHTML = `<span class="sname">${s.name}</span> <span class="lbl">4-hour close in</span> <span class="mono">${fmtDur(nextBar() - Date.now())}</span>`; el.title = s.note ? `${s.name}: ${s.note}` : s.name; }

  // ----- live layer (box-side every 5 min) -----
  async function fetchLive() {
    try {
      const o = await getData("live.json"); if (!o) return;
      if (!o || !o.at || (S.liveAt && o.at <= S.liveAt)) return;
      S.liveAt = o.at; for (const k of ["book", "flips", "flow", "alerts", "anchor", "callKey", "dataStatus"]) if (k in o) S[k] = o[k]; render();
    } catch { /* keep last */ }
  }

  // ----- anchored call levels (fixed at first log, so "chasing" means something) -----
  function anchored(c) {
    if (!c || c.none) return c; const cands = [S.anchor, ...((S.scorecard && S.scorecard.calls) || [])].filter(Boolean);
    const a = cands.find((x) => x.status === "open" && x.coin === c.coin && x.side === c.side); if (!a) return { ...c, anchoredAt: c.at };
    const atr = Math.abs(a.entry - a.stop) / 1.5; const zl = a.zoneLo ?? (c.side === "LONG" ? a.entry - 0.15 * atr : a.entry - 0.15 * atr), zh = a.zoneHi ?? a.entry + 0.15 * atr;
    return { ...c, zoneLo: zl, zoneHi: zh, stop: a.stop, target: a.target, atr, anchoredAt: a.t };
  }
  function entryStatus(c) {
    if (!c || c.none) return null;
    const m = Number(S.mids[c.coin]) || c.mark;
    const entry = c.entry != null ? c.entry : (c.zoneLo != null && c.zoneHi != null ? (c.zoneLo + c.zoneHi) / 2 : null);
    if (window.TTL) {
      const act = window.TTL.actionStatus({ coin: c.coin, side: c.side, entry, stop: c.stop, target: c.target, status: "open", id: c.id, official: c.official, t: c.t || c.at }, m, { live: m != null });
      const cls = act.kind === "enter" ? "ok" : act.kind === "skipped" ? "mut" : "warn";
      return { k: act.label, cls, d: act.soWhat };
    }
    return { k: "Price updating…", cls: "warn", d: "Entry, stop and target are already shown." };
  }

  // ----- key levels -----
  function keyLevels(coin) {
    const k = S.candles[coin] || (S.candlesX || {})[coin]; if (!k || k.length < 40) return [];
    const now = Date.now(), day = Math.floor(now / 86400_000) * 86400_000; const out = [];
    const prev = k.filter((x) => x.t >= day - 86400_000 && x.t < day); if (prev.length) { out.push({ k: "PDH", v: Math.max(...prev.map((x) => +x.h)) }, { k: "PDL", v: Math.min(...prev.map((x) => +x.l)) }); }
    const dow = (new Date(day).getUTCDay() + 6) % 7, wk = day - dow * 86400_000; const w0 = k.find((x) => x.t >= wk); if (w0) out.push({ k: "W.OPEN", v: +w0.o });
    const closed = k.filter((x) => Number(x.T) < now).slice(-31, -1); if (closed.length) { out.push({ k: "SWING H", v: Math.max(...closed.map((x) => +x.h)) }, { k: "SWING L", v: Math.min(...closed.map((x) => +x.l)) }); }
    const m = Number(S.mids[coin]) || +k.at(-1).c; const step = Math.pow(10, Math.floor(Math.log10(m))) / 2; out.push({ k: "ROUND", v: Math.floor(m / step) * step }, { k: "ROUND", v: Math.ceil(m / step) * step });
    return out.filter((x, i, a) => a.findIndex((y) => Math.abs(y.v - x.v) / m < 0.0005) === i);
  }

  // ----- mini chart (SVG, no libraries) -----
  function miniChart(c) {
    const all = S.candles[c.coin] || (S.candlesX || {})[c.coin]; if (!all || all.length < 60) return `<p class="loading">Chart loads with the 4-hour candles…</p>`;
    const cl = all.map((x) => +x.c); const e9 = ema(cl, 9), e20 = ema(cl, 20), e200 = ema(cl, Math.min(200, cl.length));
    const N = 60, k = all.slice(-N), off = all.length - N; const lv = keyLevels(c.coin); const mark = Number(S.mids[c.coin]) || +k.at(-1).c;
    let lo = Math.min(...k.map((x) => +x.l)), hi = Math.max(...k.map((x) => +x.h)); lo = Math.min(lo, c.stop, c.target, c.zoneLo); hi = Math.max(hi, c.stop, c.target, c.zoneHi);
    const e2v = e200.slice(off); const e2lo = Math.min(...e2v), e2hi = Math.max(...e2v), rng = hi - lo; if (e2hi < hi + rng * 0.25 && e2lo > lo - rng * 0.25) { lo = Math.min(lo, e2lo); hi = Math.max(hi, e2hi); }
    const pad = (hi - lo) * 0.06; lo -= pad; hi += pad; const cw = ($("callCard") && $("callCard").clientWidth) || 640; const W = Math.max(300, cw - (cw < 500 ? 52 : 66)), Hh = W < 480 ? 180 : 220, R = 88, plotW = W - R;
    const y = (v) => ((hi - v) / (hi - lo)) * Hh, x = (i) => (i + 0.5) * (plotW / N), bw = Math.max(2, plotW / N * 0.6);
    const line = (arr, col, wd) => `<polyline fill="none" stroke="${col}" stroke-width="${wd}" points="${arr.slice(off).map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}"/>`;
    const hl = (v, col, dash, lab, strong) => (v < lo || v > hi) ? "" : `<line x1="0" x2="${plotW}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="${col}" stroke-width="${strong ? 1.5 : 1}" ${dash ? `stroke-dasharray="${dash}"` : ""}/><text x="${plotW + 4}" y="${(y(v) + 3).toFixed(1)}" fill="${col}" class="cl">${lab} ${px(v)}</text>`;
    const candles = k.map((b, i) => { const o = +b.o, cc = +b.c, up = cc >= o, col = up ? "#34D399" : "#F0605D"; return `<line x1="${x(i)}" x2="${x(i)}" y1="${y(+b.h)}" y2="${y(+b.l)}" stroke="${col}" stroke-width="1" opacity=".7"/><rect x="${(x(i) - bw / 2).toFixed(1)}" y="${y(Math.max(o, cc)).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, Math.abs(y(o) - y(cc))).toFixed(1)}" fill="${col}" opacity="${up ? .85 : .85}"/>`; }).join("");
    // label collision: keep key-level labels only if they don't overlap the trade labels
    const tradeY = [c.stop, c.target, mark].map(y); const kl = lv.filter((l) => l.v > lo && l.v < hi && tradeY.every((ty) => Math.abs(ty - y(l.v)) > 11));
    const seen = []; const klines = kl.filter((l) => { const yy = y(l.v); if (seen.some((s) => Math.abs(s - yy) < 11)) return false; seen.push(yy); return true; }).map((l) => hl(l.v, "#8B9AAB", "2 3", l.k)).join("");
    return `<svg class="mchart" viewBox="0 0 ${W} ${Hh}" width="${W}" height="${Hh}" role="img" aria-label="${esc(c.coin)} 4-hour chart with EMA 9/20/200, entry, stop and target">
      ${(() => { const en = c.entry != null ? c.entry : (c.zoneLo + c.zoneHi) / 2; return hl(en, "#E6EDF3", "4 3", "ENTRY", true); })()}
      ${klines}${candles}<clipPath id="pclip"><rect x="0" y="0" width="${plotW}" height="${Hh}"/></clipPath><g clip-path="url(#pclip)">${line(e200, "#8B949E", 1.2)}${line(e20, "#58A6FF", 1.2)}${line(e9, "#E6EDF3", 1.2)}</g>
      ${hl(c.stop, "#F0605D", "5 3", "STOP", true)}${hl(c.target, "#34D399", "5 3", "TGT", true)}${hl(mark, "#F0F3F6", "", "MARK", false)}
    </svg><div class="legend"><span><i style="background:#E6EDF3"></i>EMA 9</span><span><i style="background:#58A6FF"></i>EMA 20</span><span><i style="background:#8B949E"></i>EMA 200</span><span><i class="zone"></i>entry</span><span class="muted">grey = key levels · 4-hour bars, last 10 days</span></div>`;
  }

  // ----- checklist -----
  let stopTick = false;
  function checklist(c) {
    const ind = indicators(c.coin), agree = Math.round(c.l.share * 100), st = entryStatus(c), ev = nextEvent(), fr = ctxRow(c.coin), fl = (S.flow || {})[c.coin];
    const mine = (bookRows() || []).find((r) => coinName(r.coin) === c.coin && r.side === c.side);
    const evH = ev ? (ev.t - Date.now()) / 3600_000 : 999; const fund = fr ? (Number.isFinite(fr.hlNext) ? fr.hlNext : fr.hlNow) : NaN;
    const extreme = Number.isFinite(fund) && ((c.side === "LONG" && fund > 30) || (c.side === "SHORT" && fund < -30));
    const flowAgainst = fl && fl.read === "Momentum" && ((c.side === "LONG" && fl.imb1 < 0) || (c.side === "SHORT" && fl.imb1 > 0));
    const items = [
      [ind && ind.trend === c.side, "4-hour trend agrees", ind ? `trend ${ind.trend === "FLAT" ? "flat" : ind.trend === "LONG" ? "up" : "down"}` : "…"],
      [agree >= 70, "Wallet agreement ≥ 70%", `${agree}%`],
      [st && /^Enter now/i.test(st.k || ""), "Near the fill", st ? st.k : ""],
      [true, "Stop", c.stop != null ? px(c.stop) : "—"],
      [evH > 24, "No macro event in 24h", ev ? `${ev.k} in ${evH < 48 ? Math.round(evH) + "h" : Math.round(evH / 24) + "d"}` : "none"],
      [!extreme, "Funding not extreme", Number.isFinite(fund) ? `${aprTxt(fund)} APR` : "—"],
      [!flowAgainst, "Order flow not against", fl ? fl.read.toLowerCase() : "—"],
    ];
    const ok = items.filter((i) => i[0]).length;
    return `<div class="chk"><div class="chk-h"><span class="k">Before entry</span><span class="mono ${ok === items.length ? "pos" : ok >= items.length - 1 ? "acc" : "neg"}">${ok}/${items.length} ${ok === items.length ? "· GO" : ok >= items.length - 1 ? "· CHECK" : "· HOLD"}</span></div><ul>${items.map(([v, t, d, manual]) => `<li class="${v ? "ok" : "no"}">${manual ? `<button type="button" class="tick" id="stopTick" aria-pressed="${v}">${v ? "✓" : "☐"}</button>` : `<span class="tick">${v ? "✓" : "✗"}</span>`}<span>${t}</span><span class="muted mono">${esc(d)}</span></li>`).join("")}</ul></div>`;
  }

  // ----- size calculator (local only: nothing stored or sent) -----
  const calc = { acct: "", risk: "auto", entry: "", stop: "" };
  function calcHtml(c) {
    return `<details class="calc" id="calcBox"${calc.open ? " open" : ""}><summary><span class="k">Position size · Road to $100k rules</span></summary>
      <div class="calc-g"><label>Account $<input id="cAcct" inputmode="decimal" placeholder="e.g. 25000" value="${esc(calc.acct)}"></label>
      <label>Risk<select id="cRisk"><option value="auto"${calc.risk === "auto" ? " selected" : ""}>Rule</option><option value="0.25"${calc.risk === "0.25" ? " selected" : ""}>0.25%</option><option value="0.5"${calc.risk === "0.5" ? " selected" : ""}>0.5%</option><option value="1"${calc.risk === "1" ? " selected" : ""}>1%</option></select></label>
      <label>Entry<input id="cEntry" inputmode="decimal" value="${esc(calc.entry || +(c.entry != null ? c.entry : ((c.zoneLo + c.zoneHi) / 2)).toPrecision(6))}"></label>
      <label>Stop<input id="cStop" inputmode="decimal" value="${esc(calc.stop || +c.stop.toPrecision(6))}"></label></div>
      <div id="cOut" class="calc-out"></div><p class="note">Majors 1%, non-majors 0.25%, shorts at half. Typed values stay in this tab only: nothing is saved or sent.</p></details>`;
  }
  function calcUpdate(c) {
    const o = $("cOut"); if (!o) return; const A = parseFloat(calc.acct), E = parseFloat(calc.entry || (c.zoneLo + c.zoneHi) / 2), Sx = parseFloat(calc.stop || c.stop);
    const major = RULE_MAJORS.includes(c.coin); let r = calc.risk === "auto" ? (major ? 1 : 0.25) : parseFloat(calc.risk); if (c.side === "SHORT") r /= 2;
    if (!(A > 0) || !(E > 0) || !(Sx > 0) || E === Sx) { o.innerHTML = `<span class="muted">Enter your account size to size the trade. Risk used: ${r}%${c.side === "SHORT" ? " (short = half)" : ""}${major ? "" : " (non-major)"}.</span>`; return; }
    const riskUsd = A * r / 100, sz = riskUsd / Math.abs(E - Sx), ntl = sz * E, rr = Math.abs(c.target - E) / Math.abs(E - Sx);
    o.innerHTML = `<div><span class="k">Risk</span><b class="mono">$${riskUsd.toFixed(2)}</b><span class="muted">${r}%</span></div><div><span class="k">Size</span><b class="mono">${sz.toPrecision(4)} ${esc(c.coin)}</b><span class="muted">≈ $${ntl.toFixed(0)}</span></div><div><span class="k">To target</span><b class="mono">${rr.toFixed(1)}R</b><span class="muted">+$${(riskUsd * rr).toFixed(0)}</span></div><div><span class="k">Lev needed</span><b class="mono">${(ntl / A).toFixed(1)}x</b><span class="muted">of account</span></div>`;
  }
  function bindCalc(c) {
    const box = $("calcBox"); if (!box) return; box.ontoggle = () => { calc.open = box.open; };
    [["cAcct", "acct"], ["cEntry", "entry"], ["cStop", "stop"]].forEach(([id, k]) => { $(id).oninput = (e) => { calc[k] = e.target.value; calcUpdate(c); }; });
    $("cRisk").onchange = (e) => { calc.risk = e.target.value; calcUpdate(c); }; calcUpdate(c);
    const t = $("stopTick"); if (t) t.onclick = () => { stopTick = !stopTick; renderCall(); };
  }

  // ----- what would flip the call, per coin -----
  function flipLine(coin, rec) {
    const k = S.candles[coin] || (S.candlesX || {})[coin]; const l = liveOK() ? lean(coin) : (rec && rec.l) || lean(coin); let e9, e20, e200, last, ind;
    if (k && k.length >= 60) { const closed = k.filter((x) => Number(x.T) < Date.now()), cl = closed.map((x) => +x.c); e9 = ema(cl, 9).at(-1); e20 = ema(cl, 20).at(-1); e200 = ema(cl, Math.min(200, cl.length)).at(-1); last = cl.at(-1); ind = indicators(coin); }
    else if (rec && rec.e9 != null) { e9 = rec.e9; e20 = rec.e20; e200 = rec.e200; last = rec.close; ind = { trend: rec.trend }; }
    else return `<span class="muted">not enough 4-hour history</span>`;
    const a9 = 0.2, a20 = 2 / 21, X = ((1 - a20) * e20 - (1 - a9) * e9) / (a9 - a20);
    if (S.call && !S.call.none && S.call.coin === coin) return `<span class="pos">This is the edge call.</span>`;
    if (rec && rec.call) return `<span class="pos">Open call (${esc(rec.status || "logged")}).</span>`;
    const need = [];
    if (l.side === "FLAT" || !l.n) return `No lean (${l.nl}L/${l.ns}S). Needs one side to 65%+ with 3+ wallets.`;
    if (l.n < 3) need.push(`3+ wallets holding (now ${l.n})`);
    if (l.share < 0.65) need.push(`65%+ agreement (now ${Math.round(l.share * 100)}% ${l.side.toLowerCase()})`);
    if (ind && ind.trend !== l.side) {
      const lvls = []; if (l.side === "SHORT") { if (e9 >= e20) lvls.push(X); if (last >= e200) lvls.push(e200); } else { if (e9 <= e20) lvls.push(X); if (last <= e200) lvls.push(e200); }
      if (lvls.length) { const v = l.side === "SHORT" ? Math.min(...lvls) : Math.max(...lvls); need.push(`a 4-hour close ${l.side === "SHORT" ? "below" : "above"} ~${px(v)}${lvls.length > 1 ? " (EMA cross + 200 EMA)" : e9 >= e20 === (l.side === "SHORT") ? " (EMA 9/20 cross)" : " (200 EMA)"}`); }
      else need.push("the 4-hour trend to confirm on the next close");
    }
    if (!need.length) return `<span class="acc">Qualifies ${l.side.toLowerCase()}; ranked behind the current call.</span>`;
    return `${l.side === "LONG" ? `<span class="pos">Long</span>` : `<span class="neg">Short</span>`} call needs ${need.join(" and ")}.`;
  }

  // ----- flip banner -----
  function renderFlipBanner() {
    const el = $("flipBanner"); if (!el) return; const t = Date.now(); const book = new Set((bookRows() || []).map((r) => r.coin)); const callCoin = S.call && !S.call.none ? S.call.coin : "";
    const fl = (S.flips || []).filter((f) => t - f.t < 12 * 3600_000 && callCoin && f.coin === callCoin);
    if (!fl.length) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false;
    el.innerHTML = `<span class="fb-k">⚠️ Core ${fl.length > 1 ? fl.length + " moves" : "move"} on the call coin</span><ul>${fl.slice(0, 4).map((f) => { const mine = (bookRows() || []).find((r) => r.coin === f.coin);
      return `<li><b${whoTip(f.who)}>${esc(f.who)}</b> ${f.kind === "flipped" ? `flipped <b>${esc(coinName(f.coin))}</b> to ${pill(f.side)}` : `fully closed their <b>${esc(coinName(f.coin))}</b> ${f.side.toLowerCase()}`} at <span class="mono">${px(f.px)}</span> · ${ukT(f.t)} UK${f.coin === callCoin ? ` · <span class="acc">call coin</span>` : ""}</li>`; }).join("")}</ul>`;
  }

  // ----- alerts feed -----
  const AK = { call_new: "NEW CALL", call_off: "CALL OFF", invalidation: "CALL OFF", target: "TARGET", top5_flipped: "CORE FLIP", top5_closed: "CORE EXIT", book_against: "AGAINST", book_nostop: "NO STOP" };
  function renderAlerts() {
    const el = $("alerts"); if (!el) return;
    /* 3 Dec 2026: Alerts shows only Trade Desk channel posts and their results (events.js). The older idea alerts are not shown. */
    if (window.TTLEvents) { window.TTLEvents.renderAlerts(el, $("alertsNote")); return; } const a = (S.alerts || []).filter((x) => !String(x.kind || "").startsWith("book_"));
    if ($("alertsNote")) $("alertsNote").textContent = S.liveAt ? `box check every 5 min · last ${ukT(S.liveAt)} UK` : "box check every 5 min";
    el.innerHTML = a.length ? `<ul class="afeed">${a.slice(0, 12).map((x) => `<li class="${x.level}"><span class="ts">${ukDay.format(new Date(x.t))} ${ukT(x.t)}</span><span class="ak ${x.level}">${AK[x.kind] || esc(x.kind)}</span><span>${esc(scrubPersonal(x.text))}</span></li>`).join("")}</ul>`
      : `<p class="loading">No alerts yet. New calls, stop breaks and core-wallet flips on the call coin will appear here.</p>`;
  }

  // ----- order flow -----
  function spark(arr) { if (!arr || !arr.length) return ""; const mx = Math.max(1, ...arr.map(Math.abs)), w = 96, h = 20, bw = w / arr.length;
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${arr.map((v, i) => `<rect x="${(i * bw).toFixed(2)}" width="${Math.max(0.6, bw - 0.4).toFixed(2)}" y="${v >= 0 ? (h / 2 - (v / mx) * h / 2).toFixed(2) : h / 2}" height="${Math.max(0.5, Math.abs(v / mx) * h / 2).toFixed(2)}" fill="${v >= 0 ? "#34D399" : "#F0605D"}"/>`).join("")}</svg>`; }
  const FR = { Momentum: "pos", Absorption: "acc", Exhaustion: "acc", Balanced: "muted" };
  function renderFlow() {
    const el = $("flow"); if (!el) return; const F = S.flow || {}; const coins = MAJORS.filter((c) => F[c]); const callCoin = S.call && !S.call.none ? S.call.coin : "";
    if (!coins.length) { el.innerHTML = `<p class="loading">Order flow loads from the box every 5 minutes.</p>`; return; }
    el.innerHTML = `<div class="tbl-wrap"><table class="t"><thead><tr><th>Coin</th><th class="r">CVD 1h</th><th class="r hide-m">CVD 4-hour</th><th class="r">Aggr. 1h</th><th class="r hide-m">Price 1h</th><th class="hide-m">4-hour, 5-minute bars</th><th>Read</th></tr></thead><tbody>${coins.map((c) => { const f = F[c];
      return `<tr${c === callCoin ? ` class="hl-row"` : ""}><td class="tk">${c}${c === callCoin ? `<span class="badge">CALL</span>` : ""}</td><td class="r ${cls(f.cvd1)}">${f.cvd1 >= 0 ? "+" : "−"}${usd(Math.abs(f.cvd1))}</td><td class="r hide-m ${cls(f.cvd4)}">${f.cvd4 >= 0 ? "+" : "−"}${usd(Math.abs(f.cvd4))}</td><td class="r ${cls(f.imb1)}">${pct(f.imb1 * 100)}</td><td class="r hide-m ${cls(f.px1)}">${pct(f.px1)}</td><td class="hide-m">${spark(f.spark)}</td><td><span class="read ${FR[f.read] || "muted"}" data-tip="${esc(f.why)}" tabindex="0">${f.read}</span></td></tr>`; }).join("")}</tbody></table></div>
      <p class="note pad">Taker buy minus sell volume on OKX USDT perps (Hyperliquid doesn't publish trade history). Momentum = aggression and price moving together. Absorption = heavy aggression, price stuck. Exhaustion = big 4-hour move, aggression fading.</p>`;
  }

  // ----- backtest proof -----
  function proofLine() {
    const b = S.backtest; if (!b || !b.b70) return ""; const s = b.b70;
    if (!s.n) return `<span class="muted">Backtest: no 70%+ setups in ${b.days}d</span>`;
    return `<span class="proof ${s.n < 20 ? "small" : s.avgR > 0 ? "good" : "bad"}" data-tip="${esc(`Replay of this logic on ${b.days} days of the Hyperliquid graded wallets' fills. Target 2R, stop -1R, 72h max hold. ${s.target} targets, ${s.stopped} stops, ${s.expired} expired.`)}" tabindex="0">70%+ setups: ${s.win}% win, ${r2(s.avgR)} avg, ${b.days}d (n=${s.n})${s.n < 20 ? " · small sample" : ""}</span>`;
  }
  const r2 = (x) => `${(x || 0) > 0 ? "+" : (x || 0) < 0 ? "−" : ""}${Math.abs(x || 0).toFixed(2)}R`;
  const sRow = (lab, s) => !s || !s.n ? `<tr><td class="tk">${lab}</td><td class="r">0</td><td class="r muted" colspan="5">no closed setups${s && s.open ? ` (${s.open} open)` : ""}</td></tr>`
    : `<tr><td class="tk">${lab}</td><td class="r">${s.n}${s.open ? `<span class="muted">+${s.open}</span>` : ""}</td><td class="r">${s.win}%</td><td class="r ${cls(s.avgR)}">${r2(s.avgR)}</td><td class="r hide-m ${cls(s.totalR)}">${s.totalR > 0 ? "+" : ""}${s.totalR}R</td><td class="r hide-m neg">${s.maxDD}R</td><td class="r hide-m muted">${s.target}/${s.stopped}/${s.expired}</td></tr>`;
  const sHead = (first) => `<thead><tr><th>${first}</th><th class="r">Closed</th><th class="r">Win</th><th class="r">Avg R</th><th class="r hide-m">Total</th><th class="r hide-m">Max DD</th><th class="r hide-m">T/S/E</th></tr></thead>`;
  function renderBacktest() {
    const el = $("backtest"); if (!el) return; const b = S.backtest; if (!b || !b.all) { el.innerHTML = `<p class="loading">Backtest runs daily on the box; results appear here after the first run.</p>`; return; }
    const a = b.all; const cov = Object.entries(b.coverage || {}).filter(([, v]) => v.from > b.at - b.days * 86400_000 + 2 * 86400_000);
    if ($("btNote")) $("btNote").textContent = `${b.days}d replay · run ${ukDay.format(new Date(b.at))} ${ukT(b.at)} UK`;
    const tp = b.calls || {};
    const plain = `${a.win}% win but ${r2(a.avgR)} per trade: wins average +${(a.avgWin || 0).toFixed(2)}R, losses ${(a.avgLoss || 0).toFixed(2)}R, so it ${Math.abs(a.avgR || 0) < 0.1 ? "roughly breaks even" : a.avgR > 0 ? "makes a little" : "loses a little"}. Not a proven edge yet${tp.n ? `; top pick only is ${r2(tp.avgR)} over ${tp.n} trades, ${tp.n < 30 ? "too small to trust" : "worth watching"}` : ""}. Break-even win rate at +2R/−1R is about 33%.`;
    el.innerHTML = `<p class="plain">${plain}</p><div class="minikpis k5"><div><span class="k">Setups (closed)</span><b class="mono">${a.n || 0}</b></div><div><span class="k">Win rate</span><b class="mono">${a.win ?? "—"}%</b></div><div><span class="k">Expectancy</span><b class="mono ${cls(a.avgR || 0)}">${r2(a.avgR)}</b></div><div><span class="k">Avg win / loss</span><b class="mono">${a.avgWin ?? 0} / ${a.avgLoss ?? 0}</b></div><div><span class="k">Max drawdown</span><b class="mono neg">${a.maxDD ?? 0}R</b></div></div>
      <div class="grid-2 even inner0"><div><div class="subh"><span class="k">By agreement</span></div><div class="tbl-wrap"><table class="t">${sHead("Agree")}<tbody>${["65-69", "70-79", "80+"].map((k) => sRow(k + "%", b.buckets[k])).join("")}${sRow("Top pick only", b.calls)}</tbody></table></div></div>
      <div><div class="subh"><span class="k">By coin</span></div><div class="tbl-wrap"><table class="t">${sHead("Coin")}<tbody>${Object.keys(b.coins).sort((x, y) => (b.coins[y].n || 0) - (b.coins[x].n || 0)).map((c) => sRow(esc(coinName(c)), b.coins[c])).join("")}</tbody></table></div></div></div>
      <p class="note pad">How: every closed 4-hour bar in the last ${b.days} days, each of ${b.universe || 5} wallet coins is checked with the live rule (65%+ weighted agreement from 3+ graded wallets, 4-hour trend agrees). Entry at the bar close, stop 1.5 ATR (−1R), target 3 ATR (+2R), 72h max hold, one open setup per coin. T/S/E = target/stopped/expired.
      ${(a.n || 0) < 30 ? `<b class="acc">Sample is small (${a.n} closed): treat as indicative, not proof.</b> ` : ""}Bias warning: the wallets were picked for being profitable now, which flatters the past. ${cov.length ? `Hyperliquid only serves each wallet's last 10k fills, so ${cov.map(([n, v]) => `${esc(n)} (from ${ukDay.format(new Date(v.from))})`).join(", ")} count only from those dates.` : ""}</p>`;
  }

  // ----- weekly edge report -----
  let repDays = "7";
  function renderReport() {
    const el = $("report"); if (!el) return; const b = S.backtest; const r = b && b.report && b.report[repDays]; if (!r) { el.innerHTML = `<p class="loading">Report builds with the daily backtest.</p>`; return; }
    const ws = Object.entries(r.wallets).sort((x, y) => y[1].pnl - x[1].pnl); const mx = Math.max(1, ...ws.map(([, v]) => Math.abs(v.pnl)));
    const cs = Object.entries(r.coins); const cmx = Math.max(1, ...cs.map(([, v]) => Math.abs(v)));
    el.innerHTML = `<div class="segs">${["7", "30"].map((d) => `<button type="button" class="seg${d === repDays ? " on" : ""}" data-rep="${d}">${d} days</button>`).join("")}</div>
      <div class="grid-3">
        <div><div class="subh"><span class="k">Which wallets paid (realised, after fees)</span></div><ul class="bars">${ws.map(([n, v]) => `<li><span class="w"${whoTip(n)}>${esc(n)}${tierBadge(v.group)}</span><span class="lb"><i class="${v.pnl >= 0 ? "l" : "s"}" style="width:${Math.max(2, Math.abs(v.pnl) / mx * 100)}%"></i></span><span class="mono ${cls(v.pnl)}">${v.pnl >= 0 ? "+" : "−"}${usd(Math.abs(v.pnl))}${v.partial ? "*" : ""}</span></li>`).join("")}</ul></div>
        <div><div class="subh"><span class="k">Which coins paid (graded Hyperliquid wallets, realised)</span></div><ul class="bars">${cs.map(([c, v]) => `<li><span class="w">${esc(coinName(c))}</span><span class="lb"><i class="${v >= 0 ? "l" : "s"}" style="width:${Math.max(2, Math.abs(v) / cmx * 100)}%"></i></span><span class="mono ${cls(v)}">${v >= 0 ? "+" : "−"}${usd(Math.abs(v))}</span></li>`).join("")}</ul></div>
        <div><div class="subh"><span class="k">Which agreement levels paid (setups opened)</span></div><div class="tbl-wrap"><table class="t">${sHead("Agree")}<tbody>${["65-69", "70-79", "80+"].map((k) => sRow(k + "%", r.buckets[k])).join("")}</tbody></table></div></div>
      </div><p class="note pad">Realised PnL = closed trades minus fees from each wallet's fills. * = fill history shorter than the window (10k-fill cap).</p>`;
    el.querySelectorAll("[data-rep]").forEach((x) => x.addEventListener("click", () => { repDays = x.dataset.rep; renderReport(); }));
  }
  function renderBinance() {
    const el = $("binance"); if (!el) return; const B = S.binance; if (!B || !B.leaders) { el.innerHTML = `<p class="loading">Loads with the hourly snapshot.</p>`; return; }
    const hd = (B.hist && B.hist.days) || 0, verified = hd >= 28; const L = B.leaders;
    const cand = L.filter((t) => t.tier === "CANDIDATE" || t.tier === "VERIFIED"), candVis = cand.filter((t) => t.show);
    const tierChip = (t) => `<span class="zs ${t.tier === "VERIFIED" ? "ok" : t.tier === "CANDIDATE" ? "warn" : ""} xs">${t.tier}</span>`;
    const chk = (t) => `<span class="mono xs ${t.w === 4 ? "pos" : "muted"}" title="PnL positive in ${t.w} of 4 windows (7/30/90/180 days)">${t.w}/4</span>`;
    const posTxt = (t) => t.pos && t.pos.length ? t.pos.slice(0, 4).map((q) => `<span class="${q.side === "LONG" ? "pos" : "neg"} mono xs">${esc(q.coin)}${q.side === "LONG" ? "↑" : "↓"}</span>`).join(" ") : t.show ? `<span class="muted xs">flat</span>` : `<span class="muted xs">hidden</span>`;
    const combo = B.combo || [];
    if (!verified) { const b = document.querySelector("#bnFold .beta"); if (b) b.textContent = "BETA · UNVERIFIED"; }
    el.innerHTML = `<p class="plain"><b>Edge lesson:</b> use this as a cross-check, not a signal, until it's scored. When both venues' proven winners agree on a coin, that's the setup to watch; when they conflict, size down or wait.</p>
      ${verified ? "" : `<p class="warnbox">BETA · UNVERIFIED. Our own history started ${ukDay.format(new Date(B.hist.since))} (${hd.toFixed(1)} of 28 days needed). Binance figures are self-reported (no on-chain proof) and only ${B.visible} of the top ${B.scanned} leaders (${Math.round(B.visible / Math.max(1, B.scanned) * 100)}%) show positions, so leans can flip when someone hides theirs.</p>`}
      <div class="minikpis"><div><span class="k">Leaders scanned</span><b class="mono">${B.scanned}</b></div><div><span class="k">Constant-winner candidates</span><b class="mono acc">${cand.length}</b></div><div><span class="k">…showing positions</span><b class="mono">${candVis.length}</b></div><div><span class="k">History</span><b class="mono">${hd.toFixed(1)}d</b></div></div>
      <div class="subh"><span class="k">HL quality wallets vs Binance consistent leaders, by coin</span></div>
      <div class="tbl-wrap"><table class="t"><thead><tr><th>Coin</th><th>HL graded wallets</th><th class="r">HL agree</th><th>Binance leaders</th><th class="r">Count</th><th class="r">Verdict</th></tr></thead><tbody>${combo.map((r) => `<tr${r.flag === "AGREE" ? ` class="hl-row"` : ""}><td class="tk">${esc(coinName(r.coin))}</td><td>${r.hl.side ? pill(r.hl.side) : `<span class="muted">—</span>`}</td><td class="r mono">${r.hl.n ? `${Math.round(r.hl.share * 100)}% · ${r.hl.n}w` : "—"}</td><td>${pill(r.bn.side)}${r.bn.consistent ? "" : ` <span class="muted xs" title="No candidate holds this coin; lean from every visible leader">all</span>`}</td><td class="r mono"><span class="pos">${r.bn.nl}L</span>/<span class="neg">${r.bn.ns}S</span></td><td class="r">${r.flag === "AGREE" ? `<span class="zs ok">AGREE</span>` : r.flag === "CONFLICT" ? `<span class="zs bad">CONFLICT</span>` : r.flag ? `<span class="muted xs" title="Fewer than 2 Binance traders or 3 HL wallets">${esc(r.flag)}</span>` : `<span class="muted">—</span>`}</td></tr>`).join("") || `<tr><td colspan="6" class="muted">No overlapping coins right now.</td></tr>`}</tbody></table></div>
      <div class="subh"><span class="k">Lead traders, most consistent first</span></div>
      <div class="tbl-wrap"><table class="t"><thead><tr><th>Trader</th><th>Tier</th><th class="r">Windows +</th><th class="r hide-m">90d win · trades</th><th class="r hide-m">90d DD</th><th class="r">30d ROI</th><th>Positions</th></tr></thead><tbody>${L.slice(0, bnAll ? 60 : 12).map((t) => `<tr><td class="w"><a href="https://www.binance.com/en/copy-trading/lead-details/${esc(t.pid)}" target="_blank" rel="noopener noreferrer">${esc(String(t.name || "").slice(0, 18))}</a></td><td>${tierChip(t)}</td><td class="r">${chk(t)}</td><td class="r hide-m mono">${t.o90 ? `${Math.round(t.w90)}% · ${t.o90}` : "—"}</td><td class="r hide-m mono ${t.mdd90 > 50 ? "neg" : ""}">${t.mdd90 < 999 ? Math.round(t.mdd90) + "%" : "—"}</td><td class="r ${cls(t.roi30)}">${t.roi30}%</td><td>${posTxt(t)}</td></tr>`).join("")}</tbody></table></div>
      <button type="button" class="more" id="bnMore">${bnAll ? "Show top 12" : `Show all ${L.length}`}</button>
      <p class="note pad">CANDIDATE constant winner = profit in all 4 windows (7/30/90/180 days), 20+ trades and a 45%+ win rate over 90 days (not one lucky trade), 90-day drawdown ≤ 50%, account 90+ days old. VERIFIED also needs 28+ days of our own daily snapshots with 30-day PnL positive on 80%+ of days. History is saved every hourly run on the box. Updated ${ukT(B.t)} UK.</p>`;
    const bn = $("bnMore"); if (bn) bn.onclick = () => { bnAll = !bnAll; renderBinance(); };
  }
  let bnAll = false;

  // ---------- v5: Edge Plan panels (aggregates only: counts and R) ----------
  const zc = (n) => `<span class="zc ${n ? "bad" : "ok"}">${n ?? "—"}</span>`;
  function renderPlan() { /* personal panel: not part of the public build */ }
  function renderSizeup() {
    const el = $("sizeup"); if (!el) return; const Z = S.sizeup; if (!Z) { el.innerHTML = `<p class="loading">Builds with the hourly snapshot.</p>`; return; }
    const s24 = Z.stats.r24, s72 = Z.stats.r72; const sg = (x) => (x == null ? "—" : `${x > 0 ? "+" : ""}${x.toFixed(2)}%`);
    if ($("sizeupNote")) $("sizeupNote").textContent = `logged since ${ukDay.format(new Date(Z.since))} · hourly`;
    el.innerHTML = `<div class="minikpis"><div><span class="k">Live 24h (n)</span><b class="mono ${cls(s24.mean || 0)}">${sg(s24.mean)}</b><span class="muted xs">${s24.n} scored${s24.n ? ` · ${s24.hit}% hit` : ""}</span></div><div><span class="k">Live 72h (n)</span><b class="mono ${cls(s72.mean || 0)}">${sg(s72.mean)}</b><span class="muted xs">${s72.n} scored</span></div><div><span class="k">Backtest 24h</span><b class="mono pos">+${Z.bt.r24}%</b><span class="muted xs">n ${Z.bt.n} · ${Z.bt.hit24}% hit</span></div></div>
      <ul class="feed sent">${Z.feed.slice(0, 10).map((e) => `<li><span class="ts">${ukDay.format(new Date(e.bar))} ${ukT(e.bar)}</span><span class="txt"><b class="who"${whoTip(e.who)}>${esc(e.who)}</b>${e.top5 ? `<span class="badge">CORE</span>` : ""} added ${usd(e.usd)} ${pill(e.side)} <b>${esc(coinName(e.coin))}</b> · ${e.r24 != null ? `24h <span class="${cls(e.r24)}">${sg(e.r24)}</span>` : e.entry ? `now <span class="${cls(e.now || 0)}">${sg(e.now)}</span>` : `<span class="muted">entry at next 4-hour open</span>`}</span></li>`).join("") || `<li class="muted">No $100k+ adds in the last 12h.</li>`}</ul>
      <p class="note pad">One quality wallet opening or adding $100k+ on a coin within a 4-hour bar. Scored like the Edge Plan backtest: entry at the next 4-hour open, result in the trade's direction at +24h and +72h. ${Z.bt.note}. Small live sample until 30+ are scored.</p>`;
  }
  function filters() {
    const out = []; const div = S.fundingDiv || {};
    for (const c of ["BTC", "ETH", "SOL", "HYPE", "ZEC"]) {
      const r = (() => { try { return ctxRow(c); } catch { return null; } })(); const d = div["div_" + c];
      if (!r || !d || !Number.isFinite(r.hlNow) || !Number.isFinite(r.okxF)) continue;
      const spread = r.hlNow - r.okxF, thr = d.mean_spread_apr + d.abs_spread_apr;
      if (spread > thr) out.push({ k: "warn", t: `Longs off ${c}: HL funding hot vs OKX (${aprTxt(r.hlNow)} vs ${aprTxt(r.okxF)} APR)`, tip: `Edge Plan: when HL funding is 1 sd richer than OKX, ${c} averaged ${d.hl_rich_next24}% over the next 24h (n ${d.n_hi}, t ${d.t_hi}).` });
    }
    const n = Date.now(); const ev = EVENTS.find((e) => ["FOMC", "CPI", "NFP"].includes(e.k) && e.t > n - 2 * 3600_000 && e.t < n + 24 * 3600_000);
    if (ev) out.push({ k: "warn", t: `Half size: ${ev.k} window (${ukWk.format(new Date(ev.t))} ${ukT(ev.t)} UK)`, tip: "From 24h before to 2h after FOMC, CPI and NFP." });
    return out;
  }
  function renderFilters() {
    const el = $("filters"); if (!el) return; const f = filters();
    el.innerHTML = f.length ? f.map((x) => `<span class="fbadge ${x.k}" title="${esc(x.tip)}" tabindex="0">⚠ ${esc(x.t)}</span>`).join("") : ""; el.hidden = !f.length;
  }
  const HN = { hl_wallets: "Hyperliquid wallets", hl_mids: "Hyperliquid prices", hl_candles: "Hyperliquid candles", okx: "OKX OI / funding / flow", deribit: "Deribit options", liq: "Liquidation levels", opts: "Options calc", track: "Wallet track record", binance: "Binance lead traders", wallet_fills: "Wallet fills (size-ups)", backtest: "Backtest" };
  function renderHealth() {
    const el = $("health"); if (!el) return; const h = S.health || {}; const ks = Object.keys(h);
    const bad = ks.filter((k) => h[k].status !== "ok"); const snapAge = S.snapAt ? (Date.now() - S.snapAt) / 3600_000 : null;
    if ($("healthNote")) $("healthNote").innerHTML = ks.length ? `${bad.length ? `<span class="neg">${bad.length} degraded</span>` : `<span class="pos">all ${ks.length} OK</span>`} · data from ${esc(S.dataSrc["snapshot.json"] || "—")}${snapAge != null && snapAge > 2 ? ` · <span class="neg">snapshot ${snapAge.toFixed(1)}h old</span>` : ""}` : "";
    el.innerHTML = ks.length ? `<div class="tbl-wrap"><table class="t"><thead><tr><th>Source</th><th>Status</th><th class="hide-m">Detail</th><th class="r">Last verified</th></tr></thead><tbody>${ks.map((k) => `<tr><td>${esc(HN[k] || k)}</td><td><span class="zs ${h[k].status === "ok" ? "ok" : h[k].status === "degraded" ? "warn" : "bad"} xs">${h[k].status.toUpperCase()}</span></td><td class="hide-m muted">${esc(h[k].detail)}</td><td class="r mono">${h[k].verified ? `${ukDay.format(new Date(h[k].verified))} ${ukT(h[k].verified)}` : "never"}</td></tr>`).join("")}</tbody></table></div>
      <p class="note pad">Each source fails on its own: a broken one is flagged here and its panel says so, the rest keep working. Snapshot ${S.snapAt ? `${ukT(S.snapAt)} UK` : "—"} (${esc(S.dataSrc["snapshot.json"] || "—")}) · live book ${S.liveAt ? `${ukT(S.liveAt)} UK` : "—"} (${esc(S.dataSrc["live.json"] || "—")}). Prices are read live from Hyperliquid in your browser every 60s; wallet positions come from the snapshot.</p>` : `<p class="loading">Health appears with the next hourly snapshot.</p>`;
  }
  function renderV4() { renderPlan(); renderSizeup(); renderFilters(); renderHealth(); renderBinance(); renderSession(); renderFlipBanner(); renderAlerts(); renderFlow(); renderBacktest(); renderReport(); }

  // ---------- refresh cycle ----------
  let refreshing = false;
  async function refresh() {
    if (refreshing) return; refreshing = true; setStatus(S.at ? "Refreshing live data…" : "Loading live data…", "ok");
    let ok = 0, fail = 0; const now = Date.now();
    const track = (p, fn) => p.then((v) => { ok++; fn(v); render(); }, (e) => { fail++; lastErr = String(e.message || e); });
    const jobs = [];
    jobs.push(track(post({ type: "allMids" }, 0), (m) => { if (m) { Object.assign(S.mids, m); if (window.TTL && window.TTL.markQuote) window.TTL.markQuote(); } }));
    const bot = { at: now };
    /* Round 3 (A8): wallet positions come from the desk snapshot; the browser reads prices (allMids) and,
       only on the Record page's experiment panel, the public experiment account. No per-wallet fan-out. */
    if ($("botKpis")) {
      jobs.push(track(post({ type: "clearinghouseState", user: BOT.address }, 1), (v) => { bot.perp = v; }));
      jobs.push(track(post({ type: "spotClearinghouseState", user: BOT.address }, 1), (v) => { bot.spot = v; }));
      jobs.push(track(post({ type: "frontendOpenOrders", user: BOT.address }, 1), (v) => { bot.orders = v; }));
      jobs.push(track(post({ type: "userFillsByTime", user: BOT.address, startTime: now - 14 * 86400_000 }, 1), (v) => { bot.fills = v; }));
    }
    const needCandles = !S.candlesAt || now - S.candlesAt > 15 * 60_000;
    if (needCandles) for (const c of MAJORS) jobs.push(track(post({ type: "candleSnapshot", req: { coin: c, interval: "4h", startTime: now - 300 * H4, endTime: now } }, 3), (v) => { if (Array.isArray(v) && v.length) { S.candles[c] = v.map((k) => ({ t: k.t, T: k.T, o: k.o, h: k.h, l: k.l, c: k.c })); S.candlesAt = now; } }));
    // Mark live after the first batch arrives so the page fills in progressively.
    await Promise.allSettled(jobs.slice(0, 5));
    if (bot.perp) S.bot = { ...S.bot, ...bot };
    await Promise.allSettled(jobs);
    if (bot.perp) S.bot = { ...S.bot, ...bot };
    if (ok) { S.at = now; S.source = "live"; live = true; lastErr = fail ? lastErr : ""; diff(); maybeCall(!S.call || !!S.call.none || !S.callLive); S.callLive = true; save(); }
    if (!ok) { live = false; setStatus(S.at ? `Live refresh failed (${lastErr}). Showing the copy from ${ukT(S.at)}. Retrying in 60s.` : `Couldn't reach Hyperliquid (${lastErr}). Retrying in 60s.`, "err"); }
    else if (fail) setStatus(`Live · ${fail} request${fail > 1 ? "s" : ""} failed, kept the last good data · next refresh in 60s`, "warn");
    else setStatus(`Prices live · ${allPositions().length} wallet positions from the desk snapshot${S.snapAt ? " (" + ukT(S.snapAt) + " UK)" : ""} · prices refresh every 60s`, "ok");
    render(); refreshing = false;
  }

  function bindTabs() {
    ["coinFilter", "groupFilter", "minFilter"].forEach((id) => { const el = $(id); if (el) el.addEventListener("change", renderPositions); });
  }

  async function start() {
    setMembers(MEMBERS0.map(([name, id, venue, tier, weight, unverified]) => ({ name, id, venue, tier, weight, unverified }))); bindTabs(); loadLocal(); render();
    try { const m = window.TTL_MOVED; const el = $("movedNote"); if (m && el && !location.href.startsWith(m)) { el.hidden = false; el.innerHTML = `This page has moved to <a href="${esc(m)}">${esc(m)}</a>. This copy may stop updating.`; } } catch { /* */ }
    try { if (matchMedia("(min-width: 1001px)").matches) $("btFold").open = true; } catch { /* */ }
    try { if (/[?&]open=all/.test(QS0)) document.querySelectorAll("details.fold").forEach((d) => { d.open = true; }); } catch { /* */ }
    setInterval(renderClock, 1000);
    await Promise.race([loadMembers(), new Promise((r) => setTimeout(r, 2500))]);
    if (await loadSnapshot()) { maybeCall(!S.call); render(); }
    if (S.at) maybeCall(false);
    refresh(); setTimeout(refreshCtx, 4000);
    setInterval(refresh, REFRESH_MS); setInterval(refreshCtx, 5 * 60_000); fetchLive(); setInterval(fetchLive, 2 * 60_000);
    setInterval(async () => { if (await loadSnapshot()) maybeCall(false); render(); }, 5 * 60_000);
    loadG24();
    document.addEventListener("ttl:data", async (e) => { const n = e.detail && e.detail.name; if (n === "glance.json" && window.TTLData) { G24 = window.TTLData.peek("glance.json") || G24; renderPositions(); } if (n === "snapshot.json") { if (await loadSnapshot()) maybeCall(false); render(); } else if (n === "live.json") fetchLive(); });
    setInterval(() => { maybeCall(true); render(); }, CALL_MS);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refresh(); });
  }
  window.addEventListener("error", (e) => { try { setStatus("Page error: " + e.message, "err"); } catch { /* */ } });
  window.addEventListener("unhandledrejection", (e) => { try { setStatus("Page error: " + ((e.reason && e.reason.message) || e.reason), "err"); console.error(e.reason); } catch { /* */ } });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
