/* Edge engine panel. Separate from app.js: reads edge.json (built hourly on the box), renders #edgeEngine at the end of the
   Summary tab and a risk-officer box inside the live call card. Fails closed: missing/stale data shows a flag, never old advice. */
(function () {
  "use strict";
  const BASE = new URL("./", location.href).pathname, STALE_H = 3;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uk = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const ukD = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short" });
  const fmt = (x) => x == null ? "–" : (Math.abs(x) >= 1000 ? x.toFixed(0) : Math.abs(x) >= 10 ? x.toFixed(2) : Math.abs(x) >= 1 ? x.toFixed(3) : x.toPrecision(3));
  const R = (x) => x == null ? "–" : (x > 0 ? "+" : "") + Number(x).toFixed(2) + "R";
  let E = null, errText = "";
  const PRETTY = {
    "wallet_trend4h": "Wallet agreement + 4-hour trend (site call)", "cluster:4h_fresh": "Cluster: 2+ of 16 open same side, one 4-hour bar", "cluster:1h_fresh": "Cluster: 2+ of 16 within 1h",
    "cluster:4h_open_or_add": "Cluster incl. adds (4-hour)", "cluster:1h_open_or_add": "Cluster incl. adds (1h)", "degen:top_decile_long": "Degen meter top decile (long)",
    "mom:vol_breakout_long": "Volume breakout long", "mom:vol_breakout_short": "Volume breakdown short", "mom:range_break_oi_up_long": "4-hour range break + OI up (long)",
    "mom:range_break_oi_up_short": "4-hour range break + OI up (short)", "mom:funding_flip_pos_long": "Funding flips positive → long", "mom:funding_flip_neg_short": "Funding flips negative → short",
    "mom:rs_leader_long": "Relative-strength leader long", "mom:rs_laggard_short": "Relative-strength laggard short", "mom:new_listing_breakout": "New listing breakout",
    "g41:compression_breakout_long": "G41 compressed setup breakout long", "g41:compression_breakout_short": "G41 compressed setup breakdown short",
    "g41:hot12h_exit_before_US_open": "G41 buy 12h strongest, exit before US open", "g41:strength_in_btc_drawdown_long": "G41 strength during BTC drawdown",
    "g41:major_bottom_catch_long": "G41 'catching the bottom' on majors (anti-rule)",
    "news:upbit_listing_fade_short": "Upbit listing notice → fade the pop (short)", "news:binance_listing_fade_short": "Binance listing notice → fade the pop (short)",
    "degen:top_decile_fade_short": "Degen top decile faded (short, exploratory)", "news:hack_exploit_short": "News: hack/exploit headline", "news:etf_regulatory": "News: ETF/regulatory headline",
    "news:partnership_long": "News: partnership headline", "x:social_velocity": "X mention velocity",
    "liqmap:swing_fail": "Liquidation cluster swing-fail (context only)", "liqmap:break": "Liquidation cluster break (context only)",
  };
  const name = (k) => PRETTY[k] || k;
  function st(s) { return `<span class="ee-st ${esc(s)}">${esc(s)}</span>`; }
  function ensure() {
    let el = $("edgeEngine");
    if (!el) { const p = $("panel-summary"); if (!p) return null; el = document.createElement("div"); el.id = "edgeEngine"; el.setAttribute("aria-label", "Edge engine"); p.appendChild(el); }
    return el;
  }
  function healthStrip() {
    const h = E.health || {}; const ks = Object.keys(h);
    const bad = ks.filter((k) => h[k].status === "broken");
    const chips = ks.map((k) => `<span class="ee-h ${h[k].status === "broken" ? "broken" : h[k].status === "degraded" || h[k].fallback ? "fb" : ""}" title="${esc(h[k].detail)}">${esc(k)}${h[k].status === "broken" ? " ✕" : h[k].status === "degraded" || h[k].fallback ? " ↺" : ""}</span>`).join("");
    return `<details class="card fold"><summary><h2>Data health</h2><span class="note">${bad.length ? bad.length + " source(s) stale/broken: those panels say so instead of showing old data" : "all " + ks.length + " sources OK"} · ↺ = fallback in use</span></summary><div class="ee-health">${chips}</div></details>`;
  }
  function riskBlock(r, compact) {
    const items = r.checks.map((c) => `<li><span class="ee-v ${c.v}">${c.v}</span> ${esc(c.check)}: ${esc(c.why)}</li>`).join("");
    return `<details class="ee-ro"${compact ? "" : " open"}><summary><b>Risk officer</b> <span class="ee-v ${r.verdict}">${r.verdict}</span> <span class="note">${esc(r.coin)} ${esc(r.side.toLowerCase())} · ${r.checks.filter((c) => c.v !== "PASS").map((c) => esc(c.check)).join(", ") || "all checks pass"}</span></summary><ul>${items}</ul></details>`;
  }
  function riskCard() {
    const rs = E.risk || [];
    if (!rs.length) return `<div class="card" id="ee-risk"><div class="card-h"><h2>Risk officer</h2><span class="note">vetoes calls before they show as live</span></div><p class="note pad">No open call to check right now.</p></div>`;
    return `<div class="card" id="ee-risk"><div class="card-h"><h2>Risk officer</h2><span class="note">PASS / CAUTION / VETO on every open call</span></div>${rs.map((r) => riskBlock(r, false)).join("")}</div>`;
  }
  function catalystsCard() {
    const ev = (E.catalysts && E.catalysts.events) || []; const n = Date.now();
    const rows = ev.filter((e) => e.t > n - 2 * 3600e3).slice(0, 40).map((e) => {
      const ov = (e.callOverlap && e.callOverlap.length ? `<span class="ee-ov">CALL ${esc(e.callOverlap.join(","))}</span> ` : "") + (e.bookOverlap && e.bookOverlap.length && e.coins[0] !== "ALL" ? `<span class="ee-ov">YOUR ${esc(e.bookOverlap.join(","))}</span>` : "");
      return `<li><span class="mono">${esc(uk.format(new Date(e.t)))}${e.approxTime ? "≈" : ""}</span> <span class="ee-imp ${esc(e.impact)}">${esc(e.impact.toUpperCase())}</span> ${esc(e.title)} ${ov}<span class="w">${esc(e.kind)} · ${esc(e.coins.join(", "))} · ${esc(e.src)}</span></li>`;
    }).join("");
    return `<div class="card" id="ee-cat"><div class="card-h"><h2>Catalysts · next ${E.catalysts ? E.catalysts.days : 14} days</h2><span class="note">macro, unlocks, expiries, votes, listings · UK time</span></div><ul class="ee-list">${rows || '<li class="note">No catalysts found (check data health).</li>'}</ul><p class="note pad">${esc((E.catalysts || {}).uncovered || "")}</p></div>`;
  }
  function degenCard() {
    const d = E.degen || {}; const top = d.top || []; const bt = d.backtest || {};
    const rows = top.map((x) => `<tr><td><b>${esc(x.coin)}</b>${x.new ? ' <span class="badge">NEW</span>' : ""}${x.trending ? ' <span class="badge">TRENDING</span>' : ""}</td><td class="r">${x.score}</td><td><span class="ee-bar"><i style="width:${Math.min(100, x.score)}%"></i></span></td><td class="r hm">${x.r24 > 0 ? "+" : ""}${x.r24}%</td><td class="r hm">${x.r7 > 0 ? "+" : ""}${x.r7}%</td><td class="r">${fmt(x.stop)} <span class="note">(−${x.stopPct}%)</span></td></tr>`).join("");
    const weak = top.length && top[0].score < 50 ? " Nothing scores 50+ right now: no hot setup." : "";
    const lbl = (d.status || "PAPER") !== "LIVE" ? "No tested edge yet: awareness only, not a signal." : "";
    const tb = bt.top_decile ? `Backtest (${bt.days}d, top decile vs rest, long, 1.5 ATR stop): ${R(bt.top_decile.expR)} vs ${R(bt.rest.expR)} per trade, n=${bt.top_decile.n}.` : "Backtest pending.";
    return `<div class="card" id="ee-degen"><div class="card-h"><h2>Degen meter</h2><span class="note">0–100 · TA + momentum + OI + wallets + news</span>${st(d.status || "PAPER")}</div>
      <div class="ee-degen-lbl">HIGH RISK · TINY SIZE ONLY: ${d.rules ? d.rules.risk_pct[0] + "–" + d.rules.risk_pct[1] : "0.1–0.25"}% risk, hard stop, max ${d.rules ? d.rules.max_open : 2} open degen bets</div>
      <div class="tbl-wrap"><table class="ee-t"><thead><tr><th>Coin</th><th class="r">Score</th><th></th><th class="r hm">24h vs BTC</th><th class="r hm">7d vs BTC</th><th class="r">Hard stop</th></tr></thead><tbody>${rows || '<tr><td colspan="6" class="note">No candidates (check data health).</td></tr>'}</tbody></table></div><p class="note pad">${esc(lbl + weak + " " + tb)}</p></div>`;
  }
  function triggersCard() {
    const t = E.triggers || []; const cl = E.clusters || [];
    const tr = t.slice(0, 14).map((x) => `<li>${st(x.status)} <span class="pill ${x.side}">${x.side}</span> <b>${esc(x.coin)}</b> <span class="note">${esc(name(x.key))}</span><span class="w">${esc(x.why)} · mark ${fmt(x.mark)} · stop ${fmt(x.stop)}</span></li>`).join("");
    const cr = cl.slice(0, 6).map((c) => `<li>${st(c.status)} <span class="pill ${c.side}">${c.side}</span> <b>${esc(c.coin)}</b> <span class="note">${c.n} of 16 opened ${c.within1h ? "within 1h" : "in one 4-hour bar"}</span><span class="w">${esc(c.names.join(", "))} · ${esc(uk.format(new Date(c.t)))} UK</span></li>`).join("");
    return `<div class="card" id="ee-trig"><div class="card-h"><h2>Momentum triggers &amp; clusters</h2><span class="note">only LIVE setups are tradeable; PAPER = being tested</span></div>
      <ul class="ee-list">${cr || '<li class="note">No 2+ wallet cluster in the last 8h.</li>'}</ul><div class="card-h sub"><h2>Triggers on the last closed 4-hour bar</h2></div><ul class="ee-list">${tr || '<li class="note">No triggers this bar.</li>'}</ul></div>`;
  }
  function newsCard() {
    const n = E.news || {}; const v = n.velocity || {};
    const vel = Object.entries(v).map(([k, x]) => `<span class="ee-h">${esc(k)} ${x.recent} in 6h (${x.ratio}x)</span>`).join(" ");
    const it = (n.items || []).slice(0, 10).map((x) => `<li>${x.trigger ? `<span class="ee-imp ${x.trigger === "hack/exploit" ? "high" : "medium"}">${esc(x.trigger.toUpperCase())}</span> ` : ""}<a href="${esc(String(x.link || "").replace(/<!\[CDATA\[|\]\]>/g, "").trim())}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a><span class="w">${esc(x.src)} · ${esc(uk.format(new Date(x.t)))} UK${x.tickers && x.tickers.length ? " · " + esc(x.tickers.join(", ")) : ""}</span></li>`).join("");
    const ls = (n.listings || []).slice(0, 6).map((x) => `<li><span class="ee-imp medium">${esc(x.exch.toUpperCase())}</span> ${esc((x.tickers || []).join(", "))}${x.onHL && x.onHL.length ? ' <span class="ee-ov">ON HL</span>' : ""}<span class="w">${esc(ukD.format(new Date(x.t)))} · <a href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">notice</a></span></li>`).join("");
    return `<div class="card" id="ee-news"><div class="card-h"><h2>News &amp; listings</h2><span class="note">label: context only, see edge table</span></div><div class="ee-health">${vel || '<span class="note">No ticker with 2+ mentions in 6h.</span>'}</div>
      <div class="card-h sub"><h2>Exchange listing notices</h2></div><ul class="ee-list">${ls || '<li class="note">None.</li>'}</ul><div class="card-h sub"><h2>Headlines with a trigger or ticker</h2></div><ul class="ee-list">${it || '<li class="note">None.</li>'}</ul></div>`;
  }
  function tableCard() {
    const rows = (E.edge_table || []).slice().sort((a, b) => ({ LIVE: 0, PAUSED: 1, PAPER: 2 }[a.status] - { LIVE: 0, PAUSED: 1, PAPER: 2 }[b.status]) || (b.expR || -9) - (a.expR || -9)).map((x) =>
      `<tr><td>${esc(name(x.key))}</td><td>${st(x.status)}${x.validity && x.validity.badge ? ` <span class="ee-st ${x.validity.badge === "VALID" ? "LIVE" : x.validity.badge === "INVALID" ? "PAUSED" : "PAPER"}" title="${esc((x.validity.why || "") + (x.validity.trials ? " · " + x.validity.trials + " variants tried" : "") + (x.validity.dsr != null ? " · DSR " + x.validity.dsr + " · OOS/IS " + x.validity.decay_ratio + " · kurtosis " + x.validity.excess_kurtosis : ""))}">${esc(x.validity.badge === "NOT YET PROVEN" ? "N/P" : x.validity.badge)}</span>` : ""}</td><td class="mono">${esc(x.verdict || "")}</td><td class="r">${x.n == null ? "–" : x.n}</td><td class="r">${R(x.expR)}</td><td class="r hm">${x.win == null ? "–" : x.win + "%"}</td><td class="r hm">${R(x.last20)}</td><td class="hm note">${esc(x.why)}</td><td class="r hm">${x.last_verified ? esc(ukD.format(new Date(x.last_verified))) : "–"}</td></tr>`).join("");
    const b = E.baseline || {}; const bl = b["baseline:random_long"] || {}, bs = b["baseline:random_short"] || {};
    return `<details class="card fold" id="ee-table" open><summary><h2>Edge table · does each signal make money?</h2><span class="note">${E.window_days || 180}d backtest + forward paper · re-verified weekly · auto-pause on decay</span></summary>
      <div class="inner" style="padding:0"><div class="tbl-wrap"><table class="ee-t"><thead><tr><th>Signal</th><th>Status</th><th>Verdict</th><th class="r">Trades</th><th class="r">Exp.</th><th class="r hm">Win</th><th class="r hm">Last 20</th><th class="hm">Why</th><th class="r hm">Verified</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="note pad">Random-entry baseline (same stop/target rules): long ${R(bl.expR)} (n=${bl.n || 0}), short ${R(bs.expR)} (n=${bs.n || 0}). A signal needs ${20} trades with positive expectancy to go LIVE and pauses when its last 20 or 60 trades average below 0R. Backtests are not guarantees; fees ≈0.03R included, slippage not.</p></div></details>`;
  }
  function render() {
    const el = ensure(); if (!el) return;
    if (!E) { el.innerHTML = `<div class="eh"><h2>Edge engine</h2><span class="note">${esc(errText || "loading…")}</span></div>`; return; }
    const age = (Date.now() - E.at) / 3600e3;
    const warn = age > STALE_H ? `<div class="ee-warn">⚠️ Edge data is ${Math.round(age)}h old (built hourly). Treat every verdict below as stale and re-check live prices.</div>` : "";
    el.innerHTML = `<div class="eh"><h2>Edge engine</h2><span class="note">built ${esc(uk.format(new Date(E.at)))} UK · signals backtested ${E.backtest_at ? esc(ukD.format(new Date(E.backtest_at))) : "–"} · nothing here places orders</span></div>${warn}
      <div class="ee-grid">${riskCard()}${catalystsCard()}</div><div class="ee-grid">${degenCard()}${triggersCard()}</div>${tableCard()}<div class="ee-grid">${newsCard()}${healthStrip()}</div>`;
    injectCallCard();
    if (!scrolled && /^#(edge-engine|ee-[a-z]+)$/.test(location.hash)) { const t = location.hash === "#edge-engine" ? el : document.querySelector(location.hash); if (t) { scrolled = true; setTimeout(() => t.scrollIntoView({ block: "start" }), 50); } }
  }
  let scrolled = false;
  function injectCallCard() {
    const cc = $("callCard"); if (!cc || !E) return;
    const old = cc.querySelector(".ee-ro.inj"); if (old) old.remove();
    const txt = cc.textContent || ""; const rs = E.risk || [];
    const r = rs.find((x) => new RegExp("\\b" + x.coin + "\\b").test(txt) && new RegExp(x.side, "i").test(txt)) || null;
    if (!r) return;
    const box = document.createElement("div"); box.innerHTML = riskBlock(r, true); const d = box.firstElementChild; d.classList.add("inj"); cc.appendChild(d);
  }
  async function load() {
    try {
      if (window.TTLData) { E = await window.TTLData.get("edge.json"); if (!E) throw new Error("unreachable"); errText = ""; render(); return; }
      let r = null; // v5: free data host first (window.TTL_DATA from data-sources.js), bundled copy last
      for (const b of [...(window.TTL_DATA || []), BASE]) { try { r = await fetch(b + "edge.json?t=" + Date.now(), { cache: "no-store" }); if (r.ok) break; } catch { r = null; } }
      if (!r || !r.ok) throw new Error(r ? "HTTP " + r.status : "unreachable");
      E = await r.json(); errText = "";
    } catch (e) { errText = "edge data unavailable (" + e.message + "): panels hidden rather than showing old data"; E = null; }
    render();
  }
  function start() {
    load(); setInterval(load, 10 * 60e3);
    const cc = $("callCard");
    if (cc && window.MutationObserver) { let busy = false; new MutationObserver((ms) => { if (busy) return; const ours = ms.every((m) => [...m.addedNodes, ...m.removedNodes].every((n) => n.classList && n.classList.contains("inj"))); if (ours) return; busy = true; requestAnimationFrame(() => { injectCallCard(); busy = false; }); }).observe(cc, { childList: true }); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
