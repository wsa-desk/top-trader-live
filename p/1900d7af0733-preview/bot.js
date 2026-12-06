/* Grok bot monitor: renders bot_monitor.json (bot_monitor/build_bot_monitor.py). Read-only, public Hyperliquid data. */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const usd = (n, d) => (n == null || isNaN(n) ? "–" : (n < 0 ? "-" : "") + "$" + Math.abs(n).toLocaleString("en-GB", { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }));
  const sg = (n) => (n > 0 ? "+" : n < 0 ? "-" : "") + usd(Math.abs(n));
  const cl = (n) => (n > 0 ? "bm-up" : n < 0 ? "bm-dn" : "");
  const px = (p) => { if (p == null || !isFinite(p)) return "–"; const a = Math.abs(p), d = a >= 1000 ? 1 : a >= 100 ? 2 : a >= 1 ? 3 : 5; return "$" + p.toLocaleString("en-GB", { maximumFractionDigits: d }); };
  const uk = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
  const sym = (c) => String(c || "").replace(/^.*:/, "");
  function bar(used, max) {
    const f = max ? Math.min(100, 100 * used / max) : 0;
    return `<div class="bm-bar"><i class="${f >= 100 ? "max" : f >= 70 ? "hi" : ""}" style="width:${f.toFixed(0)}%"></i></div>`;
  }
  function lim(label, used, max, vtxt) {
    return `<div class="bm-lr"><span class="k">${esc(label)}</span>${bar(used, max)}<span class="v">${esc(vtxt)}</span></div>`;
  }
  function render(d) {
    const m = $("#botMount");
    if (!d || !d.address) { m.innerHTML = `<p class="loading">The bot snapshot could not be reached. Retrying.</p>`; return; }
    const L = d.limits || {}, U = d.use || {};
    const age = Date.now() - d.at, stale = d.stale || age > 45 * 60e3;
    const pos = d.positions || [];
    const posRows = pos.map((p) => `<tr><td><b>${esc(sym(p.coin))}</b> <span class="${p.side === "LONG" ? "long" : "short"}">${p.side}</span></td><td>${p.sz}</td><td>${px(p.entry)}</td>
      <td>${p.stop ? px(p.stop) : '<span class="warn">no stop</span>'}</td><td>${p.riskPct != null ? p.riskPct.toFixed(2) + "%" : "–"}</td><td class="${cl(p.upnl)}">${sg(p.upnl)}</td><td>${p.liq ? px(p.liq) : "–"}</td><td>${p.lev ? p.lev + "x" : "–"}</td></tr>`).join("");
    const fills = (d.fills || []).map((x) => `<tr><td>${esc(uk.format(new Date(x.t)))}</td><td><b>${esc(sym(x.coin))}</b></td><td>${esc(x.dir || "")}</td><td>${x.sz}</td><td>${px(x.px)}</td><td class="${cl(x.pnl)}">${x.pnl ? sg(x.pnl) : "–"}</td></tr>`).join("");
    m.innerHTML = `<section class="ds-hero bm-hero enter">
        <span class="ds-label">Equity · ${esc(uk.format(new Date(d.at)))} UK${stale ? " · delayed" : ""}</span>
        <div class="bm-big">${usd(d.equity)}</div>
        <div class="bm-sub"><span class="${cl(d.vsStart)}">${sg(d.vsStart)} (${d.vsStartPct > 0 ? "+" : ""}${d.vsStartPct}%)</span> since the start balance of ${usd(d.start)}</div>
        <div class="ds-kpis" style="margin-top:14px">
          <div><span class="ds-label">Open P&amp;L</span><b class="${cl(d.upnl)}">${sg(d.upnl)}</b></div>
          <div><span class="ds-label">Realised, 7 days</span><b class="${cl(d.realised7d)}">${d.realised7d == null ? "–" : sg(d.realised7d)}</b></div>
          <div><span class="ds-label">Open positions</span><b>${U.open || 0} of ${L.maxOpen}</b></div>
        </div></section>
      <section class="ds-hero bm-sec enter enter-2"><h2>Risk limits</h2><div class="bm-lim">
        ${lim("Open positions", U.open || 0, L.maxOpen, (U.open || 0) + " / " + L.maxOpen)}
        ${lim("Longs (max on one side: " + L.maxSameSide + ")", U.long || 0, L.maxSameSide, (U.long || 0) + " / " + L.maxSameSide)}
        ${lim("Shorts (max on one side: " + L.maxSameSide + ")", U.short || 0, L.maxSameSide, (U.short || 0) + " / " + L.maxSameSide)}
        ${lim("Total risk to stops", U.riskPct || 0, L.totalRiskPct, (U.riskPct || 0).toFixed(2) + "% / " + L.totalRiskPct + "%")}
        </div><p class="bm-rules">Each trade risks at most ${L.perTradePct}% of equity. A signal is only taken inside a ${L.windowH}-hour window from when it was posted. Risk is entry to stop, as a share of equity${U.noStop ? `; ${U.noStop} open position${U.noStop === 1 ? " has" : "s have"} no stop on the exchange` : ""}.</p></section>
      <section class="ds-hero bm-sec enter enter-3"><h2>Open positions</h2>${pos.length ? `<div class="bm-scroll"><table class="bm-tbl"><thead><tr><th>Position</th><th>Size</th><th>Entry</th><th>Stop</th><th>Risk</th><th>P&amp;L</th><th>Liq.</th><th>Lev.</th></tr></thead><tbody>${posRows}</tbody></table></div>` : `<p class="bm-empty">Flat right now. The bot has no open position.</p>`}</section>
      <section class="ds-hero bm-sec enter enter-3"><h2>Latest fills</h2>${fills ? `<div class="bm-scroll"><table class="bm-tbl"><thead><tr><th>Time (UK)</th><th>Coin</th><th>Action</th><th>Size</th><th>Price</th><th>Closed P&amp;L</th></tr></thead><tbody>${fills}</tbody></table></div>` : `<p class="bm-empty">No fills in the last 7 days, or the fills read is delayed.</p>`}</section>`;
    $("#botFoot").innerHTML = `Wallet <a href="https://app.hyperliquid.xyz/explorer/address/${esc(d.address)}" target="_blank" rel="noopener noreferrer">${esc(d.address.slice(0, 6))}…${esc(d.address.slice(-4))}</a> on Hyperliquid. ${esc(d.note || "")}`;
    const st = $("#status"); if (st) { st.textContent = "Grok bot · public read-only state of one small account"; st.className = ""; }
  }
  async function go() { try { render(await window.TTLData.get("bot_monitor.json")); } catch { render(null); } }
  document.addEventListener("ttl:data", (e) => { if (e.detail && e.detail.name === "bot_monitor.json") go(); });
  const start = () => { go(); setInterval(go, 60 * 1000); };
  if (window.TTLData) start(); else document.addEventListener("DOMContentLoaded", start);
})();
