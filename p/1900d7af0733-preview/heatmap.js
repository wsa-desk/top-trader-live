/* Liquidation heatmap panel (context only: never votes in the lean). Reads heatmap.json (built hourly on the box, published to the data branch).
   Fails closed: missing or stale (> 3h) data says so instead of showing old levels as current. No sizes/PnL/leverage/liq prices/addresses of Renny's are in the file. */
(function () {
  "use strict";
  const BASE = new URL("./", location.href).pathname, STALE_H = 3;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uk = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const px = (p) => p >= 1000 ? Math.round(p).toLocaleString("en-GB") : p >= 1 ? p.toFixed(2) : p.toPrecision(3);
  const usd = (v) => v >= 1e9 ? "$" + (v / 1e9).toFixed(1) + "B" : v >= 1e6 ? "$" + (v / 1e6).toFixed(1) + "M" : "$" + Math.round(v / 1e3) + "k";
  const rg = (k) => px(k.lo) === px(k.hi) ? px(k.lo) : px(k.lo) + "–" + px(k.hi);
  let H = null, err = "";
  function ensure() {
    let el = document.getElementById("hmFold");
    if (el) return el;
    const host = document.getElementById("hmMount") || document.getElementById("panel-summary");
    if (!host) return null;
    el = document.createElement("details"); el.className = "card fold"; el.id = "hmFold";
    const anchor = document.getElementById("flowFold");
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(el, anchor.nextSibling); else host.appendChild(el);
    return el;
  }
  function band(c) {
    const R = c.range || 12, W = 300, mid = W / 2, x = (d) => Math.max(1, Math.min(W - 1, mid + (d / R) * mid));
    const all = [...(c.clusters.L || []), ...(c.clusters.S || [])], mx = Math.max(...all.map((k) => k.usd), 1);
    let s = `<svg class="hm-svg" viewBox="0 0 ${W} 30" preserveAspectRatio="none" role="img" aria-label="liquidation clusters either side of price"><rect x="0" y="14" width="${W}" height="2" fill="var(--line2)"/>`;
    for (const side of ["L", "S"]) for (const k of (c.clusters[side] || [])) {
      const lo = (k.lo / c.mark - 1) * 100, hi = (k.hi / c.mark - 1) * 100, x1 = x(lo), x2 = Math.max(x(hi), x1 + 3), h = 6 + 20 * (k.usd / mx);
      s += `<rect x="${x1.toFixed(1)}" y="${(15 - h / 2).toFixed(1)}" width="${(x2 - x1).toFixed(1)}" height="${h.toFixed(1)}" fill="${side === "L" ? "var(--long)" : "var(--short)"}" opacity="${side === "L" && k === c.clusters.L[0] || side === "S" && k === c.clusters.S[0] ? 0.95 : 0.45}"><title>${side === "L" ? "long" : "short"} liqs ${px(k.lo)}-${px(k.hi)} ${usd(k.usd)} (${k.dist > 0 ? "+" : ""}${k.dist}%)</title></rect>`;
    }
    if (c.walls) for (const w of [c.walls.bid, c.walls.ask]) if (w && Math.abs(w.dist) <= R) s += `<rect x="${(x(w.dist) - 1).toFixed(1)}" y="11" width="2" height="8" fill="var(--sub)"><title>book wall ${usd(w.usd)} at ${px(w.px)}</title></rect>`;
    return s + `<rect x="${mid - 1}" y="2" width="2" height="26" fill="var(--hi)"><title>price ${px(c.mark)}</title></rect></svg>`;
  }
  function rowFor(coin, c) {
    if (!c || c.err || !c.clusters) return `<div class="hm-row"><div class="hm-line"><span class="c">${esc(coin)}</span>: no liquidation data this run${c && c.err ? " (" + esc(c.err) + ")" : ""}.</div></div>`;
    const L = (c.clusters.L || [])[0], S = (c.clusters.S || [])[0], w = c.walls;
    const sub = [];
    if (c.stale) sub.push("last good read, not refreshed this hour");
    sub.push(c.src === "levels" ? "all HL BTC positions" + (c.crossCheck === false ? " · own sample differs" : c.crossCheck ? " · own sample agrees" : "") : `sample of ${c.accounts || "?"} big accounts` + (c.coverPct != null ? ` (≈${c.coverPct}% of OI, so cluster sizes are a floor)` : ""));
    if (w && (w.bid || w.ask)) sub.push("book walls " + [w.bid && `bid ${usd(w.bid.usd)} ${w.bid.dist}%`, w.ask && `ask ${usd(w.ask.usd)} +${w.ask.dist}%`].filter(Boolean).join(" · "));
    if (c.okxLiq6h && c.okxLiq6h.n) sub.push(`OKX liquidated last 6h: longs ${usd(c.okxLiq6h.longUsd)}, shorts ${usd(c.okxLiq6h.shortUsd)}`);
    const flag = (k) => k && k.one ? " (mostly one account)" : "";
    const line = `<span class="c">${esc(coin)}</span>${c.mine ? `<span class="hm-mine">OPEN</span>` : ""}: ` +
      (L ? `big long liqs ${rg(L)} (${L.dist}%, ${usd(L.usd)})${flag(L)}` : "no big long-liq cluster in range") + ", " +
      (S ? `shorts stacked ${rg(S)} (+${S.dist}%, ${usd(S.usd)})${flag(S)}` : "no big short-liq cluster in range") + ".";
    return `<div class="hm-row"><div class="hm-line">${line}<span class="hm-sub">${esc(sub.join(" · "))}</span></div><div>${band(Object.assign({ range: c.src === "levels" ? 12 : 15 }, c))}</div></div>`;
  }
  function render() {
    const el = ensure(); if (!el) return;
    if (!H) { el.className = "card fold"; el.innerHTML = `<summary><h2>Liquidation heatmap</h2><span class="note">where forced orders are stacked · context only</span></summary><div class="hm-body"><p class="hm-note">${esc(err || "Loading…")}</p></div>`; return; }
    const age = (Date.now() - H.at) / 3600e3, stale = age > STALE_H, g = H.grade || {}, st = g.state || "NOT_YET_PROVEN";
    el.className = "card fold" + (st === "DEMOTED" ? " demoted" : "");
    const hs = H.health || {}, hk = Object.keys(hs);
    const chips = hk.map((k) => `<span class="hm-h ${hs[k].status === "broken" ? "broken" : hs[k].status === "degraded" ? "fb" : ""}" title="${esc(hs[k].detail)}">${esc(k)}${hs[k].status === "broken" ? " ✕" : hs[k].status === "degraded" ? " ↺" : ""}</span>`).join("");
    const bad = hk.filter((k) => hs[k].status === "broken").length;
    const rows = (H.order || Object.keys(H.coins || {})).map((c) => rowFor(c, (H.coins || {})[c])).join("");
    const ev = (H.events || []).slice(-5).reverse().map((e) => `${esc(e.coin)} ${e.side === "L" ? "long" : "short"} cluster ${e.outcome === "swing_fail" ? "swing-failed" : e.outcome === "break" ? "broke" : "held"} (${esc(uk.format(e.t))})`).join(" · ");
    const sg = g.setups || {}, rec = Object.keys(sg).map((k) => `${esc(k.split(":")[1].replace("_", " "))}: ${sg[k].n || 0} trades${sg[k].expR != null ? ", " + (sg[k].expR > 0 ? "+" : "") + sg[k].expR + "R" : ""} (${esc(sg[k].status)})`).join(" · ");
    if (location.hash === "#heatmap" && !el.dataset.opened) { el.open = true; el.dataset.opened = "1"; setTimeout(() => el.scrollIntoView(), 50); }
    el.innerHTML = `<summary><h2>Liquidation heatmap</h2><span class="hm-badge ${esc(st)}">${st === "PROVEN" ? "PROVEN" : st === "DEMOTED" ? "DEMOTED · NO EDGE" : "NOT YET PROVEN"}</span><span class="note">nearest big long / short liquidation clusters · context only, no vote in the lean</span></summary>
      <div class="hm-body">
        ${stale ? `<div class="hm-warn">⚠ This data is ${age.toFixed(1)}h old (last verified ${esc(uk.format(H.at))} UK). Treat the levels as out of date.</div>` : ""}
        ${st === "DEMOTED" ? `<div class="hm-warn">Auto-demoted: ${esc(g.badge || "no edge in our own record")}. Shown for reference only.</div>` : ""}
        ${rows || `<p class="hm-note">No coins to show yet.</p>`}
        <p class="hm-note"><b>How to read:</b> green block = longs who get liquidated if price falls there, orange = shorts liquidated if price rises. Height = size, grey tick = biggest resting order-book wall. Price tends to get pulled to thick clusters, then often reverses (a wick through, then a close back) or breaks. Distance is to the middle of the cluster.</p>
        <p class="hm-note"><b>Track record:</b> ${esc(g.badge || "not yet proven")}. ${rec ? "Paper record: " + rec + "." : ""} ${g.tags != null ? `${g.tags} cluster tags logged` + (g.outcomes ? ` (${g.outcomes.swing_fail || 0} swing-fails, ${g.outcomes.break || 0} breaks, ${g.outcomes.held || 0} held)` : "") + "." : ""} Graded monthly like every other setup; no edge = demoted automatically.${ev ? "<br>Recent: " + ev : ""}</p>
        <div class="hm-health" title="source health">${chips}</div>
        <p class="hm-note">${bad ? bad + " source(s) broken: that part says so rather than guessing. " : ""}Last verified ${esc(uk.format(H.at))} UK (${age.toFixed(1)}h ago). ${esc(H.attribution || "")} Free public data only.</p>
      </div>`;
  }
  async function load() {
    try {
      if (window.TTLData) { H = await window.TTLData.get("heatmap.json"); if (!H) throw new Error("unreachable"); err = ""; render(); return; }
      let r = null;
      for (const b of [...(window.TTL_DATA || []), BASE]) { try { r = await fetch(b + "heatmap.json?t=" + Date.now(), { cache: "no-store" }); if (r.ok) break; } catch { r = null; } }
      if (!r || !r.ok) throw new Error(r ? "HTTP " + r.status : "unreachable");
      H = await r.json(); err = "";
    } catch (e) { err = "Heatmap data unavailable (" + e.message + "): not showing old levels."; H = null; }
    render();
  }
  function start() { render(); load(); setInterval(load, 5 * 60e3); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
