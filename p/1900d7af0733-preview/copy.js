/* Copy engine panels (separate module). Reads copy.json (built hourly on the box by copy_engine/copy_build.py) from the free data host,
   then the bundled copy. Renders #copyEngine. Fails closed: stale or missing data shows a flag, never old calls as current. */
(function () {
  "use strict";
  const BASE = new URL("./", location.href).pathname, STALE_H = 3;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uk = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const sym = { pass: "✓", fail: "✗", neutral: "–" };
  const R = (x) => x == null ? "–" : (x > 0 ? "+" : "") + Number(x).toFixed(2) + "R";
  const pct = (x) => x == null ? "–" : (x > 0 ? "+" : "") + Number(x).toFixed(2) + "%";
  const vcls = (v) => !v ? "NA" : v.startsWith("FOLLOW") || v.startsWith("ADDS") || v.startsWith("USE") ? "FOLLOW" : v.startsWith("WATCH") || v.startsWith("WEAK") ? "WATCH" : v.startsWith("NOT") || v.startsWith("NO EFFECT") ? "NA" : "DONT";
  function card(c) {
    const ticks = (c.ticks || []).map((t) => `<span class="cp-t ${esc(t.res)}${t.paused ? " paused" : ""}" title="${esc(t.why)}${t.paused ? " (paused: no edge)" : ""}">${sym[t.res] || "–"} ${esc(t.label)}${t.measured === false ? "*" : ""}</span>`).join("");
    const why = (c.ticks || []).map((t) => `<li><b>${esc(t.label)}</b> ${sym[t.res]} ${esc(t.why)}${t.w !== 1 ? ` <span class="mono">(w ${t.w})</span>` : ""}</li>`).join("");
    const meta = [c.openers ? "Opened by " + c.openers.join(" + ") + (c.opened ? " · " + c.opened : "") : c.lean, c.trend, c.stopKind ? c.stopKind + " stop" : null, c.openR != null ? "paper " + R(c.openR) : null].filter(Boolean).join(" · ");
    return `<div class="cp-card"><div class="cp-top"><span class="cp-coin">${esc(c.coin)}</span><span class="cp-side ${esc(c.side)}">${esc(c.side)}</span>
      ${c.badge ? `<span class="cp-badge ${esc(c.badge)}">${esc(c.badge)}</span>` : ""}${c.highConviction ? `<span class="cp-badge cp-hcb">HIGH CONVICTION</span>` : ""}<span class="cp-score">${c.score != null ? (c.score > 0 ? "+" : "") + c.score + " / " + c.max : ""}</span></div>
      <div class="cp-meta">${esc(meta)}</div>
      ${(c.conviction || []).length ? `<div class="cp-meta">${c.conviction.map((x) => `<span class="${x.high ? "cp-hc" : ""}">${esc(x.text)}</span>`).join(" · ")}</div>` : ""}
      ${(c.coinRecord || []).length ? `<div class="cp-meta">${c.coinRecord.map((x) => esc(x.text)).join("<br>")}</div>` : ""}
      <div class="cp-ticks">${ticks}</div>
      ${why ? `<details class="cp-why"><summary>Why each check</summary><ul>${why}</ul></details>` : ""}
      <div class="cp-act ${esc(c.verb)}">${esc(c.action)}</div>${c.exitPlan ? `<div class="cp-meta" style="margin:4px 0 0">${esc(c.exitPlan)}</div>` : ""}</div>`;
  }
  function cards(sec, title, note) {
    const body = sec && sec.cards && sec.cards.length ? `<div class="cp-cards">${sec.cards.map(card).join("")}</div>` : `<div class="cp-empty"><b>${esc((sec && sec.empty) || "No data yet.")}</b></div>`;
    return `<div class="card"><div class="card-h"><h2>${title}</h2><span class="note">${esc(note)}</span></div>${body}${sec && sec.more ? `<p class="cp-note">+${sec.more} more skip-only coins hidden (split crowd or weekend).</p>` : ""}<p class="cp-note">${esc((sec && sec.rule) || "")}</p></div>`;
  }
  function render(d) {
    const el = { set innerHTML(v) {} };
    const age = (Date.now() - d.at) / 3600e3, stale = age > STALE_H;
    const h = d.health || {};
    const hs = Object.entries(h).map(([k, v]) => `<span class="cp-h ${esc(v.status)}" title="${esc(v.detail)}">${esc(k)} ${esc(v.status)} · ${esc(v.last_verified || "never")}</span>`).join("");
    const q = d.queue || {}, cr = d.crowd || {}, rec = d.record || {}, ex = d.exits || {}, you = d.you || {}, bt = d.backtest || {}, eb = d.exitBacktest || {};
    const recRows = (rec.rows || []).map((r) => `<tr><td>${esc(r.who)} <span class="mono" style="color:var(--muted)">${esc((r.tier || "")[0])}</span></td><td class="r">${r.score == null ? "–" : r.score}</td>
      <td><span class="cp-v ${vcls(r.verdict)}">${esc(r.verdict || "n/a")}</span></td><td class="r hm">${r.n}</td><td class="r hm">${r.ownWin == null ? "–" : r.ownWin + "%"} → ${r.copyWin == null ? "–" : r.copyWin + "%"}</td>
      <td class="r hm">${pct(r.ownAvg)} → ${pct(r.copyAvg)}</td><td class="r hm">${r.capture == null ? "–" : r.capture + "%"}</td><td>${esc(r.action)}</td></tr>`).join("");
    const styles = (d.style && d.style.cards || []).map((s) => `<div class="cp-st"><b>${esc(s.who)}</b> <span class="mono" style="color:var(--muted)">${esc(s.tier)}</span><br>
      Hold ${esc(s.avgHold)} avg · ${esc(s.medHold)} median<br>${(s.coins || []).map((c) => `${esc(c.coin)} ${c.win}% (${c.n})`).join(" · ")}<br>${esc(s.scaleIn)} · ${esc(s.trims)}${s.lev ? "<br>Leverage " + esc(s.lev) : ""}
      <div class="tip">${esc(s.action)}</div></div>`).join("");
    const xs = (ex.rows || []).map((x) => `<li class="${esc(x.level)}"><span class="tm">${esc(x.t)}</span>${esc(x.text)}</li>`).join("");
    const g = you.groups || {};
    const yk = ["with", "against", "none"].map((k) => { const v = g[k] || {}; return `<div class="cp-k"><div class="k">${k === "with" ? "With smart money" : k === "against" ? "Against it" : "No clear lean"}</div><div class="v">${v.n ? R(v.avgR) : "–"}</div><div class="k">${v.w || 0}W / ${v.l || 0}L</div></div>`; }).join("");
    const yc = (you.byCoin || []).map((r) => `<tr><td>${esc(r.coin)}</td><td class="r">${r.w}W/${r.l}L</td><td class="r">${r.with}/${r.against}</td><td class="r">${R(r.R)}</td></tr>`).join("");
    const pc = Object.entries(bt.per_check || {}).map(([k, v]) => `<tr><td>${esc(v.label)}</td><td class="r">${v.pass && v.pass.n ? v.pass.n + " · " + R(v.pass.expR) : "–"}</td><td class="r">${v.fail && v.fail.n ? v.fail.n + " · " + R(v.fail.expR) : "–"}</td>
      <td class="r hm">${v.pass_minus_fail == null ? "–" : R(v.pass_minus_fail)}</td><td><span class="cp-v ${vcls(v.verdict)}">${esc(v.verdict)}</span> ${(() => { const c = ((d.grading || {}).checks || {})[k]; return c ? `<span class="mono" style="color:var(--muted)">w ${c.weight}</span>` : ""; })()}</td></tr>`).join("");
    const ba = Object.entries(bt.by_action || {}).map(([k, v]) => `${esc(k)}: ${v.n ? v.n + " trades " + R(v.expR) + " (" + v.win + "% win)" : "none"}`).join(" · ");
    const er = eb.results || {}; const tfName = { "4h":"4-hour", "4h_majors":"4-hour majors", "memes_4h":"memes 4-hour", "memes_1h":"memes 1-hour", "1h":"1-hour" }; const erow = (tf) => { const r = er[tf] || {}; return ["topping_tail", "rug_pull", "back_side"].map((k) => { const v = r[k] || {}; return `<tr><td>${esc(tfName[tf] || tf)} · ${esc(k.replace("_", " "))}</td><td class="r">${r.n || "–"}</td><td class="r">${R(r.baseline_expR)}</td><td class="r">${R(v.expR)}</td><td class="r hm">${v.triggered == null ? "–" : v.triggered}</td><td><span class="cp-v ${vcls(v.verdict)}">${esc(v.verdict || "–")}</span></td></tr>`; }).join(""); };
    const sig = (d.grading || {}).signals || {};
    const top = $("copyTop");
    if (top) top.innerHTML = `<div class="ch"><h2>Copy queue</h2><span class="note">built ${esc((d.meta || {}).built_uk || "")} · every card is a 7-check score and ends in one action</span></div>
      ${stale ? `<div class="cp-stale">⚠️ Copy data is ${age.toFixed(1)}h old. Don't act on these cards until it refreshes.</div>` : ""}
      <div class="cp-grid">${cards(q, "Copy queue", "2+ CORE traders, same coin + side, within 4 hours")}${cards(cr, "New-coin crowding", "3+ graded traders on a non-major")}</div>`;
    const setH = (id, html) => { const x = $(id); if (x) x.innerHTML = html; };
    setH("copyTrack", `      <div class="card"><div class="card-h"><h2>Exit alerts</h2><span class="note">trader cuts, trims ≥ 25% or flips your coins / copy cards</span></div>
        ${xs ? `<ul class="cp-x">${xs}</ul>` : `<div class="cp-empty"><b>${esc(ex.empty || "No exits yet.")}</b></div>`}
        <p class="cp-note">Kev exit checks (topping tail, rug pull, back side): ${esc(Object.entries((ex.kev_checks || {}).state || {}).map(([k, v]) => k.replace("_", " ") + " " + v).join(" · ") || "not tested yet")}. ${esc((ex.kev_checks || {}).why || "")}</p></div>
      ${(() => { const f = d.fade || {}; const rows = (f.rows || []).map((r) => `<li><b>${esc(r.who)}</b> <span class="mono" style="color:var(--muted)">${esc(r.tier)}</span> · ${esc(r.flags.join(", "))}${r.positions.length ? `<br><span class="cp-note" style="padding:0">Open: ${r.positions.map((p) => esc(p.coin + " " + p.side.toLowerCase() + " → fade " + p.fade.toLowerCase())).join(" · ")}</span>` : ""}<div class="cp-act skip" style="margin-top:4px">${esc(r.action)}</div></li>`).join("");
        return `<div class="card"><div class="card-h"><h2>Fade list <span class="cp-badge">${esc(f.badge || "NOT YET PROVEN")}</span></h2><span class="note">traders on tilt · info only</span></div>${rows ? `<ul class="cp-x">${rows}</ul>` : `<div class="cp-empty"><b>${esc(f.empty || "No data yet.")}</b></div>`}<p class="cp-note">${esc(f.rule || "")}</p></div>`; })()}
        <div class="card"><div class="card-h"><h2>Copy record</h2><span class="note">copying them after a 5 min delay + fees vs their own result</span></div>
          <div class="cp-line">${esc(rec.action || "")}</div>
          <div style="overflow-x:auto"><table class="cp-tb"><thead><tr><th>Trader</th><th class="r">Score</th><th>Verdict</th><th class="r hm">Trades</th><th class="r hm">Win own→copy</th><th class="r hm">Avg own→copy</th><th class="r hm">Capture</th><th>Action</th></tr></thead><tbody>${recRows || `<tr><td colspan="8">No closed trades yet.</td></tr>`}</tbody></table></div>
          <p class="cp-note">${esc(rec.method || "")} ${esc(rec.badge || "")}</p></div>
      <details class="card fold"><summary><h2>Trader style cards</h2><span class="note">hold time, best coins, scale-in, leverage tier · copy-on tip</span></summary><div class="cp-styles">${styles || '<div class="cp-empty">No closed trades yet.</div>'}</div><p class="cp-note">${esc((d.style || {}).note || "")}</p></details>
      <div class="cp-health">${hs}</div>`);
    setH("copyChecks", `      <details class="card fold"><summary><h2>Do the checks pay? (backtest + grading)</h2><span class="note">each check graded monthly; no edge = weight 0 (paused)</span></summary><div class="inner">
        <p class="cp-note">History: ${esc(bt.events || 0)} trader-open events ${bt.span ? esc(bt.span.join(" – ")) : ""} · all events ${bt.baseline ? R(bt.baseline.expR) + " (" + bt.baseline.n + ")" : "–"} · ${ba}</p>
        <p class="cp-note">2+ CORE together: ${bt.core_pair && bt.core_pair.n ? bt.core_pair.n + " events " + R(bt.core_pair.expR) : "none in history"} · new-coin crowd 3+: ${bt.crowd && bt.crowd.n ? bt.crowd.n + " events " + R(bt.crowd.expR) : "none"} · live signals: ${Object.values(sig).map((s) => esc(s.label + " " + s.badge + " (" + (s.n || 0) + " closed)")).join(" · ")}</p>
        <div style="overflow-x:auto"><table class="cp-tb"><thead><tr><th>Check</th><th class="r">Pass n · avg</th><th class="r">Fail n · avg</th><th class="r hm">Pass − fail</th><th>Verdict</th></tr></thead><tbody>${pc || `<tr><td colspan="5">Backtest not run yet.</td></tr>`}</tbody></table></div>
        <div class="card-h sub"><h2>Exit checks vs the 3 ATR trail / trend-flip exit</h2><span class="note">${esc(eb.at || "")}</span></div>
        <div style="overflow-x:auto"><table class="cp-tb"><thead><tr><th>Check</th><th class="r">Trades</th><th class="r">Baseline</th><th class="r">With check</th><th class="r hm">Fired</th><th>Verdict</th></tr></thead><tbody>${erow("memes_4h")}${erow("memes_1h")}${erow("4h")}${erow("4h_majors")}${erow("1h")}</tbody></table></div>
        <p class="cp-note">${esc(eb.verdict || "")}. * = live-only check (no free history), graded forward. Limits: ${esc((bt.limits || []).join("; "))}</p></div></details>
`);
    /* Personal comparison panel is not part of the public build */
  }
  async function load() {
    let r = null, d = null;
    if (window.TTLData) d = await window.TTLData.get("copy.json");
    else for (const b of [...(window.TTL_DATA || []), BASE]) { try { r = await fetch(b + "copy.json?t=" + Date.now(), { cache: "no-store" }); if (r.ok) { d = await r.json(); break; } } catch { r = null; } }
    const el = $("copyTop");
    if (!d) { if (el) el.innerHTML = `<div class="cp-stale">⚠️ Copy panels unavailable (copy.json not reachable). No copy calls until it loads.</div>`; return; }
    try { render(d); } catch (e) { if (el) el.innerHTML = `<div class="cp-stale">⚠️ Copy panels failed to render: ${esc(e.message)}</div>`; }
  }
  async function staleCheck() {
    const b = $("staleBanner"); if (!b) return;
    let l = null;
    if (window.TTLData) l = await window.TTLData.get("live.json");
    else for (const base of [...(window.TTL_DATA || []), BASE]) { try { const r = await fetch(base + "live.json?t=" + Date.now(), { cache: "no-store" }); if (r.ok) { l = await r.json(); break; } } catch { /* next */ } }
    /* Round 4: speak only when the data really is behind. The wallet read normally lands every 30 to 60 minutes (30 Nov)
       (a new build starts once the last read is 30 minutes old), so it is flagged only past 90 minutes; the desk file refreshes every 15 to 30 minutes, flagged past 60. */
    const now = Date.now(), msgs = [];
    const mins = (m) => m >= 90 ? Math.round(m / 60) + " hours" : Math.round(m) + " minutes";
    if (!l) msgs.push("The desk data file could not be reached, so this queue may be out of date.");
    else {
      const la = (now - l.at) / 60e3, sa = l.snapAt ? (now - l.snapAt) / 60e3 : null;
      if (la > 60) msgs.push(`The desk data is ${mins(la)} old, so this queue may be out of date.`);
      else if (sa != null && sa > 90) msgs.push(`The last wallet read is ${mins(sa)} old (it is normally under an hour), so positions here may have moved.`);
    }
    if (msgs.length) { b.hidden = false; b.textContent = msgs.join(" ") + " Trade Desk calls and their status are not affected."; }
    else { b.hidden = true; b.textContent = ""; }
  }
  function start() { staleCheck(); setInterval(staleCheck, 60e3); if (!$("copyTop") && !$("copyTrack")) return; load(); setInterval(load, 5 * 60e3); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
