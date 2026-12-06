/* Desk: Estimated liquidation exposure ladder (s4, 3 Dec 2026). Spec: site_restyle/liq_design_spec.md.
   Data: liq.json (live_site_notes/liq_build.py, no Hyperliquid calls). Buckets are computed here so Range/Resolution stay local. */
(() => {
  "use strict";
  const root = document.getElementById("liq"); if (!root) return;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const usd = (n) => { if (n == null || !isFinite(n)) return "–"; const a = Math.abs(n); return "$" + (a >= 1e9 ? (a / 1e9).toFixed(2) + "B" : a >= 1e6 ? (a / 1e6).toFixed(1) + "M" : a >= 1e3 ? Math.round(a / 1e3) + "k" : Math.round(a)); };
  const px = (p) => { if (p == null || !isFinite(p)) return "–"; const a = Math.abs(p), d = a >= 1000 ? 0 : a >= 100 ? 1 : a >= 1 ? 3 : a >= 0.01 ? 5 : 7; return p.toLocaleString("en-GB", { minimumFractionDigits: a >= 1000 ? 0 : Math.min(d, 2), maximumFractionDigits: d }); };
  const pct = (x, d = 1) => (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(d) + "%";
  const sym = (c) => (c.includes(":") ? c.split(":")[1] : c);
  const ago = (ms) => { const m = Math.max(0, (Date.now() - ms) / 60000); return m < 1 ? "just now" : m < 90 ? Math.round(m) + "m ago" : m < 2880 ? Math.round(m / 60) + "h ago" : Math.round(m / 1440) + "d ago"; };
  const ukt = (ms) => new Date(ms).toLocaleString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + " UK";
  const MOB = () => window.matchMedia("(max-width:700px)").matches;
  const S = { doc: null, err: false, asset: null, range: 3, fine: false, scope: "tracked", userRange: false, autoNote: "", live: {}, liveAt: 0, hi: true, sep: true, hist: false, more: false, open: null };
  try { const a = localStorage.getItem("wsa.asset"); if (a) S.asset = a; } catch { /* private */ }
  const MAJ = ["BTC", "ETH", "SOL", "HYPE"];

  function skeleton() {
    root.innerHTML = `<div class="lq-card"><div class="lq-head"><h2>Liquidation clusters</h2></div>
      <div class="lq-skel" aria-busy="true" aria-label="Loading liquidation exposure">${Array.from({ length: 13 }, (_, i) => `<span style="width:${30 + ((i * 37) % 55)}%"></span>`).join("")}</div></div>`;
  }
  function errorBox(msg) {
    root.innerHTML = `<div class="lq-card"><div class="lq-head"><h2>Liquidation clusters</h2></div><div class="lq-empty" role="status">${esc(msg)}
      <button type="button" class="lq-btn" data-retry>Retry</button></div></div>`;
  }
  function scopeData() {
    const d = S.doc; if (!d) return null;
    if (S.scope === "market") return d.scopes.market && !d.scopes.market.error ? d.scopes.market : null;
    return S.scope === "sample" || S.hist ? d.scopes.sample : d.scopes.tracked;
  }
  /* freshness: worst of observation age and coverage (tracked scope has an expected roster) */
  function freshness(sc) {
    if (!sc || !sc.at) return { st: "none" };
    if (sc.historical) return { st: "hist", age: Date.now() - (sc.oldest || sc.at) };
    if (sc.cov75 != null) {   // market scan: fresh = 90%+ of account value read within 75 min; delayed = within 3h; else stale
      const fage = Date.now() - sc.at;
      let st = sc.cov75 >= 0.9 && fage <= 20 * 60e3 ? "fresh" : sc.cov180 >= 0.9 && fage <= 3 * 3600e3 ? "delayed" : "stale";
      if (st === "stale" && S.hist) st = "partial";
      return { st, age: fage };
    }
    const age = Date.now() - (sc.oldest || sc.at);
    let st = age <= 15 * 60e3 ? "fresh" : age <= 60 * 60e3 ? "delayed" : "stale";
    if (sc.expected) {
      const c15 = sc.fresh15 / sc.expected, c60 = sc.within60 / sc.expected;
      const cov = c15 >= 0.95 ? "fresh" : c60 >= 0.9 ? "delayed" : "stale";
      if (cov === "stale" || (cov === "delayed" && st === "fresh")) st = cov;
    }
    return { st, age };
  }
  function coinsOf(sc) {
    const cs = Object.entries(sc.coins || {}).map(([k, v]) => [k, v.rows.reduce((a, r) => a + r[2], 0)]);
    cs.sort((a, b) => { const ia = MAJ.indexOf(a[0]), ib = MAJ.indexOf(b[0]); if (ia >= 0 || ib >= 0) return (ia < 0 ? 9 : ia) - (ib < 0 ? 9 : ib); return b[1] - a[1]; });
    return cs.map((c) => c[0]);
  }
  const liveP = (coin) => (S.live[coin] && Date.now() - S.liveAt < 30e3 ? S.live[coin] : null);
  function buckets(sc, coin) {
    const c = sc.coins[coin]; if (!c) return null;
    const P = liveP(coin) || c.mark, n = S.fine ? 12 : 6, dz = S.range / n, W = S.doc.wallets;
    const mk = () => ({ B: 0, acc: new Map(), tr: 0, core: 0, rows: [] });
    const up = Array.from({ length: n }, mk), dn = Array.from({ length: n }, mk);
    let anyIn = 0;
    for (const r of c.rows) {
      if (S.scope === "core" && !(W[r[0]] || {}).core) continue;
      if ((r[1] === "L" && r[3] >= P) || (r[1] === "S" && r[3] <= P)) continue;   // crossed against the current mark
      const d = 100 * (r[3] - P) / P; if (Math.abs(d) > S.range) continue;
      const k = Math.min(n - 1, Math.floor(Math.abs(d) / dz)), b = (d > 0 ? up : dn)[k];
      b.B += r[2]; b.acc.set(r[0], (b.acc.get(r[0]) || 0) + r[2]); b.rows.push({ r, d }); anyIn++;
      const w = W[r[0]] || {}; if (w.tr) b.tr += r[2]; if (w.core) b.core += r[2];
    }
    const fin = (b, k, side) => {
      let M = 0, Mw = null; b.acc.forEach((v, w) => { if (v > M) { M = v; Mw = w; } });
      const C = b.B ? M / b.B : 0, sepd = S.sep && C >= 0.5, D = sepd ? b.B - M : b.B;
      const lo = side > 0 ? P * (1 + k * dz / 100) : P * (1 - (k + 1) * dz / 100), hi = side > 0 ? P * (1 + (k + 1) * dz / 100) : P * (1 - k * dz / 100);
      const wl = sepd ? (S.scope === "tracked" ? b.core - (W[Mw] && W[Mw].core ? M : 0) : b.tr - (W[Mw] && W[Mw].tr ? M : 0)) : (S.scope === "tracked" ? b.core : b.tr);
      return Object.assign(b, { k, side, M, Mw, C, sepd, D, wl: Math.max(0, wl), lo, hi, d0: side * k * dz, d1: side * (k + 1) * dz, n: b.acc.size,
        cls: !b.B ? "" : C >= 1 - 1e-9 ? "Single wallet" : C >= 0.8 ? "Highly concentrated" : C >= 0.5 ? "Concentrated" : "Distributed" });
    };
    up.forEach((b, k) => fin(b, k, 1)); dn.forEach((b, k) => fin(b, k, -1));
    const Smax = Math.max(0, ...up.map((b) => b.D), ...dn.map((b) => b.D));
    return { P, up, dn, Smax, anyIn, c };
  }
  function summary(bk, sc, fr) {
    if (fr.st === "delayed") return `<div class="lq-sum-off">Summaries are paused while the snapshot is delayed.</div>`;
    if (fr.st === "partial") return `<div class="lq-sum-off">Summaries are paused: the scan has not covered enough of the market yet.</div>`;
    const W = S.doc.wallets, q = (b) => b.n - (b.sepd ? 1 : 0) >= 3 && b.D >= 100000;
    const ns = bk.up.find(q), nl = bk.dn.find(q);
    let big = null; [...bk.up, ...bk.dn].forEach((b) => { if (b.M && (!big || b.M > big.M)) big = b; });
    const trSum = [...bk.up, ...bk.dn].reduce((a, b) => a + (S.scope === "tracked" ? b.core : b.tr), 0);
    const trN = new Set([...bk.up, ...bk.dn].flatMap((b) => b.rows.filter((x) => (W[x.r[0]] || {})[S.scope === "tracked" ? "core" : "tr"]).map((x) => x.r[0]))).size;
    const row = (k, v, s) => `<div class="lq-sr"><span>${k}</span><b>${v}</b><small>${s || ""}</small></div>`;
    return row("Nearest distributed short cluster", ns ? usd(ns.D) : "None", ns ? `${pct(ns.d0)} to ${pct(ns.d1)}` : "no bucket with 3+ accounts and $100k+")
      + row("Nearest distributed long cluster", nl ? usd(nl.D) : "None", nl ? `${pct(nl.d0)} to ${pct(nl.d1)}` : "no bucket with 3+ accounts and $100k+")
      + row("Largest single-wallet exposure", big ? usd(big.M) : "–", big ? `${pct(((big.lo + big.hi) / 2 - bk.P) / bk.P * 100, 2)} · ${esc((W[big.Mw] || {}).n || "")}` : "")
      + row(S.scope === "tracked" ? "Core wallet exposure in range" : "Tracked whale exposure in range", usd(trSum), `${trN} wallet${trN === 1 ? "" : "s"}`);
  }
  function rowHtml(b, Smax, side) {
    const w = Smax ? (100 * b.D / Smax) : 0, op = b.D && Smax ? 0.2 + 0.8 * Math.sqrt(b.D / Smax) : 0;
    const wl = S.hi && Smax && b.wl ? Math.min(w, 100 * b.wl / Smax) : 0;
    const dom = b.sepd ? `<i class="lq-dia ${(S.doc.wallets[b.Mw] || {}).tr ? "tr" : ""}" title="Single-wallet exposure — excluded from distributed cluster intensity."></i>` : "";
    const label = side > 0 ? b.hi : b.lo;
    return `<button type="button" class="lq-row ${side > 0 ? "s" : "l"}${b.B ? "" : " z"}${S.open && S.open.side === side && S.open.k === b.k ? " on" : ""}" data-b="${side}:${b.k}" aria-label="${esc(`${px(b.lo)} to ${px(b.hi)}, ${usd(b.B)}`)}">
      <span class="lq-p">${px(label)}</span><span class="lq-d">${pct(b.d1, Math.abs(b.d1 - b.d0) < 0.5 ? 2 : 1)}</span>
      <span class="lq-bar"><i style="width:${w.toFixed(1)}%;opacity:${op.toFixed(2)}"></i>${wl ? `<em style="width:${wl.toFixed(1)}%"></em>` : ""}</span>
      <span class="lq-t">${b.B ? usd(b.B) : ""}</span><span class="lq-m">${dom}</span></button>`;
  }
  function detail(bk, side, k) {
    const b = (side > 0 ? bk.up : bk.dn)[k]; if (!b) return "";
    const W = S.doc.wallets, coin = S.asset;
    const list = b.rows.slice().sort((x, y) => ((W[y.r[0]] || {}).tr - (W[x.r[0]] || {}).tr) || (y.r[2] - x.r[2]));
    const wl = (w) => w.a ? `<a href="${w.core ? "core.html#/w/" + w.a : "https://app.hyperliquid.xyz/explorer/address/" + w.a}"${w.core ? "" : ' target="_blank" rel="noopener noreferrer"'}>${esc(w.n)}</a>` : esc(w.k);
    const rows = list.map(({ r, d }) => { const w = W[r[0]] || {}; return `<tr><td>${wl(w)}</td><td>${esc(w.g || "–")}</td><td class="${r[1] === "L" ? "up" : "dn"}">${r[1] === "L" ? "Long" : "Short"}</td><td class="r">${usd(r[2])}</td><td class="r">${px(r[3])}</td><td class="r">${pct(d, 2)}</td><td class="r">${r[4] ? px(r[4]) : "n/a"}</td><td class="r">${r[5] ? r[5] + "x" + (r[6] ? " " + r[6] : "") : "n/a"}</td></tr>`; }).join("");
    return `<div class="lq-det" role="dialog" aria-label="Bucket details"><div class="lq-det-h"><div><p class="lq-k">${esc(sym(coin))} · ${side > 0 ? "SHORT" : "LONG"} LIQUIDATIONS</p>
      <h3>$${px(b.lo)} – $${px(b.hi)}</h3><p class="lq-mut">${pct(b.d0, 2)} to ${pct(b.d1, 2)} from mark</p></div><button type="button" class="lq-x" data-close aria-label="Close">×</button></div>
      <div class="lq-det-k"><div><span>Total exposure</span><b>${usd(b.B)}</b></div><div><span>Distributed exposure</span><b>${usd(b.D)}</b></div><div><span>Accounts</span><b>${b.n}</b></div>
      <div><span>${S.scope === "tracked" ? "Core wallets" : "Tracked whales"}</span><b>${usd(S.scope === "tracked" ? b.core : b.tr)}</b></div><div><span>Largest wallet share</span><b>${b.B ? Math.round(b.C * 100) + "%" : "–"}</b><small>${esc(b.cls)}</small></div></div>
      ${b.rows.length ? `<div class="lq-det-t"><table><thead><tr><th>Wallet</th><th>Grade</th><th>Side</th><th class="r">Size</th><th class="r">Liq. price</th><th class="r">Distance</th><th class="r">Entry</th><th class="r">Leverage</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="lq-mut">No positions in this bucket.</p>`}</div>`;
  }
  /* nearest level each side (outside the range too), for context when the window is empty */
  function nearest(c) {
    const P = liveP(S.asset) || c.mark, out = [];
    for (const s of [1, -1]) {
      const r = c.rows.filter((x) => (x[3] - P) * s > 0).sort((a, b) => Math.abs(a[3] - P) - Math.abs(b[3] - P));
      if (!r.length) continue;
      const p0 = r[0][3], grp = r.filter((x) => Math.abs(x[3] - p0) / P <= 0.005);
      out.push({ s, p: p0, d: 100 * (p0 - P) / P, N: grp.reduce((a, x) => a + x[2], 0), n: new Set(grp.map((x) => x[0])).size });
    }
    return out;
  }
  function render() {
    const d = S.doc; if (!d) return;
    const sc = scopeData(), fr = freshness(sc);
    const tracked = d.scopes.tracked, sample = d.scopes.sample;
    const coins = sc ? coinsOf(sc) : [];
    if (!S.asset || !sc.coins[S.asset]) S.asset = coins.includes("BTC") ? "BTC" : coins[0] || "BTC";
    const cdat = sc && sc.coins[S.asset];
    const lp = liveP(S.asset), markTxt = cdat ? (lp ? `<small class="lq-ml">Live mark</small>` : `<small class="lq-ml">Last known mark · ${esc(ago(cdat.markAt || sc.at))}</small>`) : "";
    S.autoNote = "";
    if (cdat && !S.userRange && fr.st !== "stale") {   // auto-widen ±3 -> 10 -> 20% when the window is empty
      for (const r of [3, 10, 20]) { S.range = r; if (buckets(sc, S.asset).anyIn) break; }
      if (S.range > 3) S.autoNote = `Widened to ±${S.range}% automatically: nothing within ${S.range === 10 ? "±3%" : "±10%"}.`;
    }
    const head = `<div class="lq-head"><div><h2>Liquidation clusters</h2><p class="lq-metric">Estimated liquidation exposure</p></div>
      <div class="lq-mark"><b>${esc(sym(S.asset))} ${cdat ? "$" + px(lp || cdat.mark) : ""}</b>${markTxt}${fr.st === "fresh" ? `<span class="ds-live"><i></i>Updated ${esc(ago(sc.oldest || sc.at))}</span>`
        : fr.st === "delayed" ? `<span class="lq-warn">Delayed snapshot · ${esc(ago(sc.oldest || sc.at).replace(" ago", ""))} old</span>`
        : fr.st === "hist" ? `<span class="lq-histlab">HISTORICAL SNAPSHOT · ${esc(ukt(sc.at))}</span>`
        : fr.st === "partial" ? `<span class="lq-histlab">PARTIAL SCAN · ${(100 * sc.cov180).toFixed(sc.cov180 < 0.1 ? 1 : 0)}% OF ACCOUNT VALUE</span>` : ""}</div></div>`;
    const mk = d.scopes.market, covTxt = mk && !mk.error ? `${(mk.read75 || 0).toLocaleString("en-GB")} of ${(mk.universe || 0).toLocaleString("en-GB")} accounts read in the last 75 min (${(100 * (mk.cov75 || 0)).toFixed(mk.cov75 < 0.1 ? 1 : 0)}% of account value)` : "scan unavailable";
    const desc = S.scope === "market" ? `${esc(mk && mk.label || "Collected HL accounts")} · ${esc(covTxt)} · tracked whales highlighted`
      : S.hist || S.scope === "sample"
      ? `${esc(sample.label)} · ${sample.accounts} accounts read ${sample.oldest ? esc(ukt(sample.oldest)) + " – " : ""}${esc(ukt(sample.at))} · marks as stored then · tracked whales highlighted`
      : S.scope === "core" ? `Core wallets only · ${tracked.accounts} tracked accounts read, all within ${Math.max(1, Math.ceil((Date.now() - tracked.oldest) / 60000))} min`
      : `${esc(tracked.label)} · ${tracked.fresh15}/${tracked.expected} read in the last 15 min · Core wallets highlighted`;
    const chips = coins.slice(0, 8), rest = coins.slice(8);
    const ctl = `<div class="lq-ctl"><div class="lq-assets" role="tablist" aria-label="Asset">${chips.map((c) => `<button type="button" role="tab" data-asset="${esc(c)}" aria-selected="${c === S.asset}">${esc(sym(c))}</button>`).join("")}
        ${rest.length ? `<select data-assetsel aria-label="Other assets"><option value="">More assets…</option>${rest.map((c) => `<option value="${esc(c)}"${c === S.asset ? " selected" : ""}>${esc(sym(c))}${c.includes(":") ? " (" + esc(c.split(":")[0]) + ")" : ""}</option>`).join("")}</select>` : ""}</div>
      <div class="lq-ctl2"><div class="ds-seg" role="tablist" aria-label="Range">${[1, 3, 5, 10, 20].map((r) => `<button type="button" role="tab" data-range="${r}" aria-selected="${S.range === r}">±${r}%</button>`).join("")}</div>
      <button type="button" class="lq-btn" data-more aria-expanded="${S.more}">More</button></div></div>
      ${S.more ? `<div class="lq-more">
        <label>Scope <select data-opt="scope"><option value="market"${S.scope === "market" ? " selected" : ""}>Collected HL accounts (rolling scan)</option><option value="tracked"${S.scope === "tracked" ? " selected" : ""}>Tracked whales (live)</option><option value="core"${S.scope === "core" ? " selected" : ""}>Core only</option><option value="sample"${S.scope === "sample" ? " selected" : ""}>Wider sample 30 Nov (historical)</option></select></label>
        <label>Resolution <select data-opt="fine"><option value="0">Standard</option><option value="1"${S.fine ? " selected" : ""}>Fine</option></select></label>
        <label>Whale highlights <select data-opt="hi"><option value="1">On</option><option value="0"${S.hi ? "" : " selected"}>Off</option></select></label>
        <label>Separate dominant wallets <select data-opt="sep"><option value="1">On</option><option value="0"${S.sep ? "" : " selected"}>Off</option></select></label>
        <label>Historical snapshot <select data-opt="hist"><option value="0">Latest</option><option value="1"${S.hist ? " selected" : ""}>Wider sample · ${esc(sample.at ? ukt(sample.at) : "none")}</option></select></label></div>` : ""}`;
    let body = "";
    if (!sc || fr.st === "none") body = `<div class="lq-empty">Liquidation data is temporarily unavailable.</div>`;
    else if (fr.st === "stale" && S.scope === "market") body = `<div class="lq-empty"><b class="lq-et">The market scan is still filling in.</b>
        <span>${esc(covTxt)}${mk.readsLastHour ? ` · about ${mk.readsLastHour.toLocaleString("en-GB")} reads in the last hour` : ""}. The ladder shows once 90% of collected account value has been read within 75 minutes (delayed view up to 3 hours).</span>
        <span class="lq-eb"><button type="button" class="lq-btn" data-scope="tracked">View tracked whales (live) ›</button><button type="button" class="lq-btn" data-hist>View partial scan ›</button></span></div>`;
    else if (fr.st === "stale") body = `<div class="lq-empty">Liquidation data is stale. Last valid snapshot: ${esc(ukt(sc.oldest || sc.at))}.${sc.expected && sc.within60 / sc.expected < 0.9 ? " Insufficient collection coverage for a reliable aggregate view." : ""}
        <button type="button" class="lq-btn" data-hist>View historical snapshot ›</button></div>`;
    else if (!cdat) body = `<div class="lq-empty">No liquidation levels for ${esc(sym(S.asset))} in this scope.</div>`;
    else {
      const bk = buckets(sc, S.asset);
      const bars = [...bk.up].reverse().map((b) => rowHtml(b, bk.Smax, 1)).join("")
        + `<div class="lq-markrow"><span>${esc(sym(S.asset))} $${px(bk.P)}</span></div>` + bk.dn.map((b) => rowHtml(b, bk.Smax, -1)).join("");
      const notes = [];
      if (S.autoNote) notes.push(S.autoNote);
      if (fr.st === "partial") notes.push(`Partial scan: only ${(100 * sc.cov180).toFixed(sc.cov180 < 0.1 ? 1 : 0)}% of collected account value has been read in the last 3 hours, so this is not a market-wide view.`);
      if (!bk.anyIn) notes.push(`No liquidation levels within ±${S.range}%.`);
      else if (!bk.Smax) notes.push("No distributed clusters meeting minimum criteria; every bucket here is one wallet or dominated by one.");
      const near = nearest(cdat), nh = near.length ? `<p class="lq-near"><span>Nearest levels</span>${near.map((x) => `<b class="${x.s > 0 ? "s" : "l"}">${x.s > 0 ? "Shorts" : "Longs"} $${px(x.p)} <small>${pct(x.d)} · ${usd(x.N)} · ${x.n} wallet${x.n === 1 ? "" : "s"}</small></b>`).join("")}${S.range < 20 && near.some((x) => Math.abs(x.d) <= 20 && Math.abs(x.d) > S.range) ? `<button type="button" class="lq-btn" data-range="20">Widen to ±20%</button>` : ""}</p>` : "";
      if (cdat.crossed) notes.push(`${cdat.crossed} position(s) with a crossed liquidation price excluded, flagged for refresh.`);
      body = `<div class="lq-grid${fr.st === "delayed" || fr.st === "partial" ? " delayed" : ""}"><div class="lq-lad"><div class="lq-cols"><span>Price</span><span>Dist.</span><span>Exposure <small>0 – ${usd(bk.Smax)}</small></span><span class="r">Total</span><span></span></div>${bars}
        ${notes.length ? `<p class="lq-note">${notes.map(esc).join(" ")}</p>` : ""}${bk.anyIn ? "" : nh}</div>
        <aside class="lq-sum" aria-label="Liquidation exposure"><p class="lq-k">Liquidation exposure</p>${summary(bk, sc, fr)}</aside></div>
        ${S.open && !MOB() ? detail(bk, S.open.side, S.open.k) : ""}`;
      if (S.open && MOB()) body += `<div class="lq-sheet-bg" data-close></div><div class="lq-sheet">${detail(bk, S.open.side, S.open.k)}</div>`;
    }
    const legend = `<div class="lq-leg"><span><i class="l"></i>Long liq.</span><span><i class="s"></i>Short liq.</span><span><i class="w"></i>${S.scope === "tracked" && !S.hist ? "Core wallet" : "Tracked whale"}</span><span><i class="dia"></i>Concentrated (one wallet ≥50%)</span></div>
      <details class="lq-how"><summary>How levels are calculated</summary><p>Each position's own Hyperliquid liquidationPx (never rebuilt from leverage). Distance = (liq − mark) ÷ mark, with the mark taken from the same snapshot. Exposure = size × mark, bucketed in ${S.fine ? 24 : 12} equal % steps across the range. When one wallet holds 50%+ of a bucket it is drawn as a diamond and left out of the bar, so a single large account cannot pass as a crowd. ${esc(d.scopeNote)} Collected-accounts scan: a low-priority rolling read of every collected Hyperliquid account with $1k+ (${mk && mk.universe ? mk.universe.toLocaleString("en-GB") : "?"} accounts), bigger accounts more often; fresh when 90%+ of their account value (each capped at $10M) was read within 75 min, delayed up to 3h, hidden beyond. Distances use the live mark when it is under 30s old. Tracked whales: fresh ≤15 min, delayed to 60 min (${tracked.fresh15}/${tracked.expected} read in the last 15 min).</p></details>`;
    root.innerHTML = `<div class="lq-card">${head}<p class="lq-scope">${desc}. Covers positions we collect, not the full market.</p>${ctl}${body}${legend}</div>`;
    syncCompass();
  }
  /* shared asset with the compass dials */
  function dialCoin(g) { const c = g.querySelector(".c"); return c ? (c.firstChild && c.firstChild.textContent || "").trim() : ""; }
  function keyFor(name) { const sc = scopeData(); if (!sc) return null; if (sc.coins[name]) return name; const k = Object.keys(sc.coins).find((x) => sym(x) === name); return k || null; }
  function syncCompass() { document.querySelectorAll("#compass .ag-g").forEach((g) => { g.classList.toggle("is-sel", dialCoin(g) === sym(S.asset || "")); g.setAttribute("role", "button"); g.tabIndex = 0; g.title = "Show this coin's liquidation ladder"; }); }
  function setAsset(a) { S.asset = a; S.open = null; S.userRange = false; try { localStorage.setItem("wsa.asset", a); } catch { /* */ } render(); }
  document.addEventListener("click", (e) => {
    const g = e.target.closest("#compass .ag-g"); if (g) { const k = keyFor(dialCoin(g)); if (k) setAsset(k); return; }
    if (!root.contains(e.target)) return;
    const t = e.target.closest("[data-asset]"); if (t) return setAsset(t.dataset.asset);
    const r = e.target.closest("[data-range]"); if (r) { S.range = +r.dataset.range; S.userRange = true; S.open = null; return render(); }
    const sp = e.target.closest("[data-scope]"); if (sp) { S.scope = sp.dataset.scope; S.hist = false; S.open = null; return render(); }
    if (e.target.closest("[data-more]")) { S.more = !S.more; return render(); }
    if (e.target.closest("[data-hist]")) { S.hist = true; S.open = null; return render(); }
    if (e.target.closest("[data-retry]")) { skeleton(); return load(true); }
    if (e.target.closest("[data-close]")) { S.open = null; return render(); }
    const b = e.target.closest("[data-b]"); if (b) { const [s, k] = b.dataset.b.split(":").map(Number); S.open = S.open && S.open.side === s && S.open.k === k ? null : { side: s, k }; return render(); }
  });
  document.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("#compass .ag-g")) { e.preventDefault(); e.target.click(); } if (e.key === "Escape" && S.open) { S.open = null; render(); } });
  root.addEventListener("change", (e) => {
    const s = e.target.closest("[data-assetsel]"); if (s && s.value) return setAsset(s.value);
    const o = e.target.closest("[data-opt]"); if (!o) return; const k = o.dataset.opt, v = o.value;
    if (k === "scope") { S.scope = v; S.hist = false; } else if (k === "hist") S.hist = v === "1"; else S[k] = v === "1";
    S.open = null; render();
  });
  const cm = document.getElementById("compass"); if (cm) new MutationObserver(() => syncCompass()).observe(cm, { childList: true });
  async function load(force) {
    let d = null;
    try { d = await (window.TTLData ? TTLData.get("liq.json") : fetch("liq.json", { cache: "no-store" }).then((r) => r.json())); } catch { /* below */ }
    if (d && d.scopes && !d.scopes.market) {   // an older cached copy without the market scan: use the bundled file shipped with the page
      try { const b = await fetch("liq.json?b=" + Math.floor(Date.now() / 60000), { cache: "no-store" }).then((r) => r.json()); if (b && b.scopes && b.scopes.market) d = b; } catch { /* keep d */ }
    }
    if (!d || !d.scopes) { if (!S.doc) errorBox("Liquidation data is temporarily unavailable."); return; }
    if (force || !S.doc || d.at !== S.doc.at) { S.doc = d; render(); }
  }
  document.addEventListener("ttl:data", (e) => { if (e.detail && e.detail.name === "liq.json") load(); });
  let vis = true;
  try { new IntersectionObserver((es) => { vis = es.some((x) => x.isIntersecting); }).observe(root); } catch { /* old browser */ }
  async function pollMark() {
    if (document.hidden || !vis || !S.doc || !S.asset) return;
    try {
      const body = S.asset.includes(":") ? { type: "allMids", dex: S.asset.split(":")[0] } : { type: "allMids" };
      const r = await fetch("https://api.hyperliquid.xyz/info", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) return; const m = await r.json(); const out = {};
      for (const k in m) out[k] = +m[k];
      S.live = Object.assign({}, S.live, out); S.liveAt = Date.now(); if (!S.open) render();
    } catch { /* keep the last known mark */ }
  }
  setInterval(pollMark, 20e3); setTimeout(pollMark, 1500);
  skeleton(); load(); setInterval(load, 60e3); setInterval(() => { if (S.doc) render(); }, 60e3);
  let mq = MOB(); window.addEventListener("resize", () => { if (MOB() !== mq) { mq = MOB(); render(); } });
})();
