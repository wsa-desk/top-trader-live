/* v4 shared call rows: one slim row per call, tap to expand (levels, whale, stop history, chart). Used by Calls and Record. */
window.CallUI = (function () {
  const { fmt, logo, dirPill, esc, whaleWord, stateWord } = WSA;
  const lastVisit = +(localStorage.getItem("wsa.lastVisit") || 0);
  const isNew = (c) => lastVisit && (c.postedAt > lastVisit || (c.closedAt && c.closedAt > lastVisit));
  function chips(c, ctx) {
    const out = [];
    if (c.status === "open") {
      const s = stateWord[c.state]; out.push(`<span class="chip ${s[1]}" title="${esc(s[2])}">${s[0]}</span>`);
      const w = whaleWord[c.whale] || ["Target/stop rule", "b-grey"]; out.push(`<span class="chip ${w[1]}">${w[0]}</span>`);
      if (c.betN >= 2) out.push(`<span class="chip c-warn" title="Same direction, same market group as other open calls: they tend to win or lose together.">⚠ ${c.betWord}</span>`);
    }
    out.push(`<span class="chip c-rule" title="${c.rule === "R2" ? "Scored with the whale-exit rules in force since 1 Dec 09:00 UK" : "Scored with the old target/stop rules (28 Nov to 1 Dec)"}">${c.rule} · ${c.ruleWord}</span>`);
    (ctx.events || []).filter((e) => e.coin === c.coin && c.status === "open").forEach((e) => out.push(`<span class="chip c-event" title="${esc(e.note || "")}">📅 ${esc(e.label)} ${fmt.uk(e.t, { hour: undefined, minute: undefined })}</span>`));
    const tl = ctx.tilt && c.wallet && ctx.tilt[c.wallet.toLowerCase()];
    if (tl && c.status === "open") out.push(`<span class="chip c-warn" title="${tl.streak} losing closes in a row (${fmt.usd(tl.lost)}), then a bigger new position.">Whale on tilt</span>`);
    if (isNew(c)) out.push(`<span class="chip c-new">${c.status === "closed" && c.closedAt > lastVisit ? "Closed since your last visit" : "New since your last visit"}</span>`);
    return out.join("");
  }
  function excursion(c, charts) {
    const k = charts && charts.charts && (charts.charts[c.id] || {}).k; if (!k || !k.length || !c.risk) return null;
    const end = c.status === "closed" ? c.closedAt : Date.now();
    const bars = k.filter((b) => b[0] * 1000 >= c.postedAt && b[0] * 1000 <= end); if (!bars.length) return null;
    let best = -Infinity, worst = Infinity;
    bars.forEach((b) => { const fav = c.dir > 0 ? b[2] : b[3], adv = c.dir > 0 ? b[3] : b[2]; best = Math.max(best, c.dir * (fav - c.entry) / c.risk); worst = Math.min(worst, c.dir * (adv - c.entry) / c.risk); });
    /* 4h bars can overshoot the exact exit: a stopped call cannot have been worse than its stop, a target exit no better than its target */
    if (c.status === "closed") { worst = Math.max(worst, Math.min(c.R, -1)); if (/target/i.test(c.exitWhy || "")) best = Math.min(best, c.R); }
    else worst = Math.max(worst, -1);
    return { best: Math.max(0, best), worst: Math.min(0, worst), n: bars.length };
  }
  function excBar(c, charts) {
    const e = excursion(c, charts); if (!e) return "";
    const lo = -1.5, hi = 3.5, X = (v) => 100 * (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo), z = X(0), res = c.status === "closed" ? c.R : c.Rlive;
    return `<div class="exc" aria-label="Worst ${fmt.R(e.worst, 1)}, best ${fmt.R(e.best, 1)}"><div class="exc-t"><i class="exc-a" style="left:${X(e.worst)}%;width:${z - X(e.worst)}%"></i><i class="exc-f" style="left:${z}%;width:${X(e.best) - z}%"></i><b style="left:${z}%"></b><em style="left:${X(res)}%"></em></div><div class="exc-l"><span>worst ${fmt.R(e.worst, 1)}</span><span>${c.status === "closed" ? "result" : "now"} ${fmt.R(res, 1)}</span><span>best ${fmt.R(e.best, 1)}</span></div><div class="note">Worst and best move while open, from 4-hour candles (approximate).</div></div>`;
  }
  function exitTxt(c) {
    if (c.rule !== "R2") return "Exit at the posted target or the stop (old rules).";
    return `Exit when ${esc(c.who || "the whale")} closes, flips or cuts below 10% of the position. Stop moves to breakeven at +2R, then trails at 5× the 4-hour ATR. 14-day limit.`;
  }
  function details(c, ctx) {
    const lv = (k, v, cl) => `<div class="lv"><div class="k">${k}</div><div class="v ${cl || ""}">${v}</div></div>`;
    let h = "";
    if (c.status === "open") {
      const be = c.entry + c.dir * 2 * c.risk;
      const stopLbl = c.atBE ? "Stop (moved to breakeven)" : c.stopMoved ? "Stop (trailed)" : "Stop";
      h += `<div class="levels">${lv("Entry", fmt.px(c.entry))}${lv(stopLbl, fmt.px(c.stopNow))}${lv("Price at build", fmt.px(c.mark))}${lv("If the stop is hit", fmt.R(c.Rstop), "lv-n " + fmt.cls(c.Rstop))}</div>`;
      if (!c.stopMoved && c.rule === "R2") h += `<p class="small">Stop moves to breakeven when price reaches <b class="mono">${fmt.px(be)}</b> (+2R).</p>`;
      h += `<p class="small"><b>Exit:</b> ${exitTxt(c)}</p>`;
      h += `<p class="small muted">Why: ${esc(c.who)} ${c.trigger === "OPENED" ? "opened" : "added to"} a ${fmt.usd(c.whaleNtl)} ${c.side.toLowerCase()}${c.whaleNow ? `; holds ${fmt.usd(c.whaleNow)} now` : ""}. Backing: ${esc(c.backing || "–")}. ${c.sizeWords ? "Size: " + esc(c.sizeWords) + "." : ""}</p>`;
      if (c.stopMoves && c.stopMoves.length) { const s = c.stopMoves[c.stopMoves.length - 1]; h += `<p class="small muted">Stop moved ${c.stopMoves.length}× · last ${esc(s.at)} UK to ${fmt.px(s.to)} (${esc(s.why)}).</p>`; }
    } else {
      h += `<div class="levels">${lv("Entry", fmt.px(c.entry))}${lv("Stop", fmt.px(c.stop0))}${lv("Exit", fmt.px(c.exitPx))}${lv("Result", fmt.R(c.R), fmt.cls(c.R))}</div><p class="small muted">${esc(c.exitWhy || "")} · closed ${fmt.uk(c.closedAt)} UK. ${exitTxt(c)}</p>`;
    }
    h += excBar(c, ctx.charts);
    if (ctx.charts && window.LightweightCharts !== undefined) h += `<div class="chart" data-id="${esc(c.id)}"></div><p class="note">4-hour candles. Gold dashed = entry, red = original stop, orange dashed = stop now, white = exit or price now.</p>`;
    else h += `<p class="small"><a href="record.html#call-${c.msg}">Chart and full record →</a></p>`;
    h += `<p class="note">Telegram post #${c.msg} · posted ${fmt.uk(c.postedAt)} UK · <a href="#call-${c.msg}" class="muted">link to this call</a></p>`;
    return h;
  }
  function row(c, ctx) {
    const res = c.status === "closed" ? `<b class="rv ${fmt.cls(c.R)}">${fmt.R(c.R)}</b><span class="rs">banked</span>` : `<b class="rv lv-n ${fmt.cls(c.Rlive)}">${fmt.R(c.Rlive)}</b><span class="rs">open</span>`;
    return `<article class="crow${c.status === "open" ? " is-open" : ""}" id="call-${c.msg}" data-id="${esc(c.id)}">
      <button class="crow-h" aria-expanded="false">${logo(c.coin)}<span class="crow-m"><span class="crow-t"><b>${fmt.coin(c.coin)}</b>${dirPill(c.side)}</span><span class="crow-s">${c.status === "open" ? `Stop ${fmt.px(c.stopNow)} · ${c.atBE ? "at breakeven" : "if hit " + fmt.R(c.Rstop, 1)}` : `${fmt.uk(c.postedAt, { hour: undefined, minute: undefined })} → ${fmt.uk(c.closedAt, { hour: undefined, minute: undefined })} · ${esc(c.exitWhy || "")}`}</span></span><span class="crow-r">${res}</span><span class="chev" aria-hidden="true">›</span></button>
      <div class="chips">${chips(c, ctx)}</div><div class="crow-x" hidden></div></article>`;
  }
  function wire(root, calls, ctx) {
    const byId = Object.fromEntries(calls.map((c) => [c.id, c]));
    const open = (art, on) => {
      const b = art.querySelector(".crow-h"), x = art.querySelector(".crow-x"), c = byId[art.dataset.id];
      on = on == null ? b.getAttribute("aria-expanded") !== "true" : on;
      b.setAttribute("aria-expanded", on); x.hidden = !on; art.classList.toggle("on", on);
      if (on && !x.dataset.done) { x.innerHTML = details(c, ctx); x.dataset.done = 1; const ch = x.querySelector(".chart"); if (ch && ctx.draw) ctx.draw(ch, c); }
    };
    root.querySelectorAll(".crow").forEach((a) => a.querySelector(".crow-h").onclick = () => open(a));
    const deep = () => { const m = location.hash.match(/^#call-(\d+)$/); if (!m) return; const a = root.querySelector("#call-" + m[1]); if (a) { open(a, true); setTimeout(() => a.scrollIntoView({ block: "start" }), 60); } };
    deep(); addEventListener("hashchange", deep);
  }
  return { row, wire, chips, excursion, exitTxt };
})();
