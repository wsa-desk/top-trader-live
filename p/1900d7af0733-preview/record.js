/* v4b Record: banked first, open muted, risk/account toggle recomputes $ outcomes, evidence tracker (live vs backtest band), one row per call with tap-to-chart. */
(async function () {
  const { get, fmt, esc, freshness } = WSA;
  const [desk, bt, charts, ins, AU] = await Promise.all([get("desk.json"), get("backtest.json"), get("charts.json"), get("insights.json"), get("audit.json")]);
  const L = Ledger(desk); let risk = +(localStorage.getItem("wsa.riskPct") || 1), acct = +(localStorage.getItem("wsa.acct") || 10000); const F = freshness(desk.asOf);
  document.getElementById("status").innerHTML = `${F.html}<span>Calls as of ${fmt.uk(desk.asOf)} UK</span><span>n=${L.n} posted calls</span>`;
  const card = (k, v, s, cls) => `<div class="card stat${cls ? " " + cls : ""}"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;
  const per = () => acct * risk / 100;
  const usd$ = (R) => (R < 0 ? "−$" : R > 0 ? "+$" : "$") + Math.abs(R * per()).toLocaleString("en-GB", { maximumFractionDigits: 0 });
  function stats() {
    document.getElementById("riskOut").innerHTML = `At ${risk}% of a $${acct.toLocaleString("en-GB")} account each call risks <b>$${per().toLocaleString("en-GB", { maximumFractionDigits: 0 })}</b> at its stop. Closed calls: <b class="${fmt.cls(L.closedR)}">${usd$(L.closedR)}</b> · open, not banked: <span class="${fmt.cls(L.openR)}">${usd$(L.openR)}</span> · worst closed drawdown ${usd$(L.maxDD)}. Before funding; 0.12% costs included.`;
    document.querySelectorAll("[data-rr]").forEach((el) => { el.textContent = usd$(+el.dataset.rr); });
    document.getElementById("stats").innerHTML =
      card("Closed calls · banked", `<span class="${fmt.cls(L.closedR)}" data-k="closedR">${fmt.R(L.closedR)}</span>`, `<span data-k="closedN">${L.closed}</span> closed · <b class="${fmt.cls(L.closedR)}">${usd$(L.closedR)}</b> = ${fmt.pct(L.closedR * risk)} at ${risk}% risk`, "s-hero") +
      card("Open calls · not banked", `<span class="lv-n" data-k="openR">${fmt.R(L.openR)}</span>`, `<span data-k="openN">${L.open}</span> open · ${usd$(L.openR)} (${fmt.pct(L.openR * risk)}) at ${risk}% · marked ${fmt.time(desk.asOf)} UK, can change`, "unbanked") +
      card("Win rate", `<span data-k="winRate">${L.winRate == null ? "–" : L.winRate.toFixed(0) + "%"}</span>`, `${L.wins} of ${L.closed} won · ${Math.round(L.be)}% needed to break even · backtest won ${bt ? bt.win.toFixed(0) : "–"}%`);
    document.getElementById("more").innerHTML = `<summary>More stats</summary><div class="grid g4 mt10">${
      card("Net, marked to market", `<span class="${fmt.cls(L.netR)}" data-k="netR">${fmt.R(L.netR)}</span>`, `<span data-k="netPct">${fmt.pct(L.pct(risk))}</span> at ${risk}% risk · closed + open at the build price`)}${
      card("Avg win / avg loss", `<span class="up">${fmt.R(L.avgWin)}</span><span class="muted"> / </span><span class="down">${fmt.R(L.avgLoss)}</span>`, "closed calls, after 0.12% costs")}${
      card("Avg per closed call", `<span data-k="avgR">${fmt.R(L.avgR)}</span>`, `95% range ${fmt.R(L.ci[0])} to ${fmt.R(L.ci[1])}`)}${
      card("Max drawdown", `<span class="down" data-k="maxDD">${fmt.R(L.maxDD)}</span>`, `${fmt.pct(L.maxDD * risk)} · ${usd$(L.maxDD)} at ${risk}% risk · closed calls`)}</div>`;
  }
  document.querySelectorAll("#risk button").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.r === risk));
  document.getElementById("acct").oninput = (e) => { const v = parseFloat(String(e.target.value).replace(/[^\d.]/g, "")); if (v > 0) { acct = v; localStorage.setItem("wsa.acct", v); const o = document.getElementById("more").open; stats(); document.getElementById("more").open = o; } };
  document.getElementById("acct").value = acct;
  document.querySelectorAll("#risk button").forEach((b) => b.onclick = () => { risk = +b.dataset.r; localStorage.setItem("wsa.riskPct", risk); document.querySelectorAll("#risk button").forEach((x) => x.setAttribute("aria-pressed", x === b)); const o = document.getElementById("more").open; stats(); document.getElementById("more").open = o; });
  stats();
  /* ----- evidence tracker ----- */
  function bandSvg() {
    const M = innerWidth < 600, W = M ? 360 : 800, H = M ? 250 : 230, P = M ? 34 : 30, FS = M ? 11 : 13, b = bt.band, lc = bt.liveClosed || [], lv = bt.live, N = b.length;
    const ys = [...b.map((x) => x[1]), ...b.map((x) => x[2]), ...lc.map((x) => x[1]), L.netR, 0];
    const lo = Math.min(...ys) - 0.5, hi = Math.max(...ys) + 0.5;
    const X = (k) => P + (W - 2 * P) * (k - 1) / Math.max(1, N - 1), Y = (v) => H - P - (H - 2 * P) * (v - lo) / (hi - lo || 1);
    const area = b.map((x) => `${X(x[0])},${Y(x[2])}`).join(" ") + " " + b.slice().reverse().map((x) => `${X(x[0])},${Y(x[1])}`).join(" ");
    const pts = [[0, 0], ...lc].map((x) => `${x[0] ? X(x[0]) : X(1) - (W - 2 * P) / Math.max(1, N - 1)},${Y(x[1])}`);
    const lastC = lc[lc.length - 1] || [0, 0];
    const tick = (v) => `<text x="${P - 6}" y="${Y(v) + 4}" fill="#8B9AAB" font-size="${FS}" text-anchor="end">${v > 0 ? "+" : ""}${v}R</text>`;
    const step = (hi - lo) > 16 ? 5 : 2, ticks = []; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Live closed calls against the backtest's expected range">
      <polygon points="${area}" fill="rgba(139,154,171,.16)"/>${ticks.map(tick).join("")}
      <line x1="${P}" x2="${W - P}" y1="${Y(0)}" y2="${Y(0)}" stroke="#2A3340" stroke-dasharray="4 4"/>
      <polyline fill="none" stroke="#F8FBFF" stroke-width="2.5" points="${pts.slice(1).join(" ")}"/>
      ${lc.map((x) => `<circle cx="${X(x[0])}" cy="${Y(x[1])}" r="4" fill="${x[2] === "R2" ? "#E3B341" : "#F8FBFF"}"/>`).join("")}
      <line x1="${X(lastC[0] || 1)}" y1="${Y(lastC[1])}" x2="${X(N)}" y2="${Y(L.netR)}" stroke="#8B9AAB" stroke-width="1.5" stroke-dasharray="3 5"/>
      <circle cx="${X(N)}" cy="${Y(L.netR)}" r="5" fill="none" stroke="#8B9AAB" stroke-width="2"/>
      <text x="${X(N) - 8}" y="${Y(L.netR) - 10}" fill="#8B9AAB" font-size="${FS}" text-anchor="end">${fmt.R(L.netR, 1)} ${M ? "incl. open" : "if open calls closed at build price"}</text>
      <text x="${X(lastC[0] || 1) + 8}" y="${Y(lastC[1]) + 18}" fill="#F8FBFF" font-size="${FS}">${fmt.R(lastC[1], 1)} banked</text>
      <text x="${P}" y="${H - 6}" fill="#8B9AAB" font-size="${FS}">call 1</text><text x="${W - P}" y="${H - 6}" fill="#8B9AAB" font-size="${FS}" text-anchor="end">call ${N}</text></svg>`;
  }
  const E = document.getElementById("evidence");
  if (bt) {
    E.innerHTML = `<div class="sec-h"><div><p class="kicker">Evidence tracker</p><h2>Is it working as the backtest said it would?</h2></div></div>
      ${bandSvg()}
      <p class="note">Grey band = where 90% of results landed when we re-drew ${bt.band.length}-call runs from the ${bt.n} backtest trades (5th–95th percentile). White line = closed calls in the order they closed (gold dot = current rules R2). Hollow dot = including open calls at the build price, not banked.</p>
      <div class="ev">
        <div><div class="k">Closed on current rules (R2)</div><div class="v mono">${L.closedR2}</div><div class="s">${L.closedR1} closed on old rules (R1)</div></div>
        <div><div class="k">Backtest expects</div><div class="v mono">${bt.win.toFixed(0)}% wins</div><div class="s">longest losing run ${bt.loseStreak} in a row · ${fmt.R(bt.avgR)} a trade</div></div>
        <div><div class="k">Trades to tell edge from luck</div><div class="v mono">≈ ${bt.nToSeparate}</div><div class="s">at the backtest's average and spread · we have ${L.closed}</div></div>
        <div><div class="k">Vs random timing <span class="chip c-early">too early</span></div><div class="v mono"><span data-k="basePct">${L.base.percentile}%</span></div><div class="s">of random-entry runs did worse · range ${fmt.R(L.base.p5, 1)} to ${fmt.R(L.base.p95, 1)}</div></div>
      </div>
      <p class="small"><b>What we check at 30 closed calls on R2:</b> whether the line sits inside the band. It is a health check, not proof. Proving an edge this size takes about ${bt.nToSeparate} trades.</p>
      <p class="small"><b>Kill rules (in force):</b> the desk stops posting calls if the last 100 calls average −0.15R or worse, or the record falls 20R from its peak. <span class="muted">Proposed, not yet adopted: pause R2 for review if live closed R is below the band's 5th percentile at 30 closed calls.</span> <a href="method.html#kill">Method →</a></p>`;
  }
  /* ----- exposure ----- */
  document.getElementById("expo").innerHTML = `<div class="sec-h"><div><p class="kicker">Open book</p><h2>${L.shorts} short · ${L.longs} long</h2></div></div><div class="scroll"><table class="tbl"><thead><tr><th>Group</th><th class="r">Short</th><th class="r">Long</th><th class="r">R now</th></tr></thead><tbody>${L.buckets.filter((b) => b.long + b.short).map((b) => `<tr><td>${b.word}</td><td class="r">${b.short}</td><td class="r">${b.long}</td><td class="r lv-n ${fmt.cls(b.Rnow)}">${fmt.R(b.Rnow, 1)}</td></tr>`).join("")}</tbody></table></div><p class="note">Calls in the same group and direction tend to win or lose together: the crypto shorts are effectively one bet on crypto falling.</p>`;
  /* ----- calls tab ----- */
  const open = desk.calls.filter((c) => c.status === "open").sort((a, b) => b.postedAt - a.postedAt);
  const closed = desk.calls.filter((c) => c.status === "closed").sort((a, b) => b.closedAt - a.closedAt);
  const tilt = Object.fromEntries(((ins && ins.tilt) || []).filter((t) => Math.abs(t.lost) >= 100000).map((t) => [t.addr.toLowerCase(), t]));
  const ctx = { charts, tilt, draw: drawChart };
  document.getElementById("live").innerHTML = `<div class="sec-h" id="open"><h2>Open <span class="muted">${open.length}</span></h2><span class="muted small">exit when the whale exits · tap for chart</span></div><div class="rows">${open.map((c) => CallUI.row(c, ctx)).join("")}</div>
    <div class="sec-h mt22"><h2>Closed <span class="muted">${closed.length}</span></h2><span class="muted small">bar = worst and best move while open, in R</span></div><div class="rows">${closed.map((c) => CallUI.row(c, ctx)).join("")}</div>
    <p class="note">n=${L.n} posted calls · as of ${fmt.uk(desk.asOf)} UK · R = profit in units of the original stop distance, after 0.12% round-trip costs. Not counted: ${desk.audit.excluded.map((e) => esc(e.why)).join("; ")}; ${AU ? AU.tgMsgs.resultOnly - 1 : 17} result posts for calls whose opening post never went out (see the Full ledger tab and <a href="method.html#correction">Method</a>). ${L.ok ? "" : "<b class='down'>Totals check failed</b>"}</p>`;
  /* excursion bars inline on closed rows */
  closed.forEach((c) => { const el = document.querySelector(`#call-${c.msg} .chips`); const e = CallUI.excursion(c, charts); if (el && e) el.insertAdjacentHTML("beforeend", `<span class="chip c-exc">worst ${fmt.R(e.worst, 1)} · best ${fmt.R(e.best, 1)}</span>`); });
  CallUI.wire(document.getElementById("live"), desk.calls, ctx);
  function ema(v, n) { const k = 2 / (n + 1); let e = v[0]; return v.map((x) => (e = x * k + e * (1 - k))); }
  function drawChart(el, c) {
    const go = () => {
      const k = (charts && charts.charts[c.id] || {}).k || []; if (!k.length || !window.LightweightCharts) { el.outerHTML = '<p class="muted small">No candles cached for this coin.</p>'; return; }
      const ch = LightweightCharts.createChart(el, { height: 240, layout: { background: { color: "#0A0E1A" }, textColor: "#9AA4B2", fontSize: 12 }, grid: { vertLines: { color: "#141A2A" }, horzLines: { color: "#141A2A" } }, timeScale: { timeVisible: true, borderColor: "#1E2536" }, rightPriceScale: { borderColor: "#1E2536" }, handleScroll: false, handleScale: false });
      const s = ch.addCandlestickSeries({ upColor: "#E3B341", downColor: "#8E2F34", borderUpColor: "#E3B341", borderDownColor: "#8E2F34", wickUpColor: "#E3B341", wickDownColor: "#8E2F34" });
      s.setData(k.map((b) => ({ time: b[0], open: b[1], high: b[2], low: b[3], close: b[4] })));
      const cl = k.map((b) => b[4]);
      [[9, "#00E5FF"], [20, "#FFFFFF"]].forEach(([n, col]) => { const e = ema(cl, n); ch.addLineSeries({ color: col, lineWidth: 1, priceLineVisible: false, lastValueVisible: false }).setData(k.map((b, i) => ({ time: b[0], value: e[i] }))); });
      s.createPriceLine({ price: c.entry, color: "#E3B341", lineStyle: 2, lineWidth: 1, title: "entry", axisLabelVisible: true });
      s.createPriceLine({ price: c.stop0, color: "#8E2F34", lineStyle: 0, lineWidth: 1, title: "", axisLabelVisible: true });
      if (c.status === "open" && Math.abs(c.stopNow - c.stop0) > 1e-9) s.createPriceLine({ price: c.stopNow, color: "#F0605D", lineStyle: 2, lineWidth: 1, title: "stop now", axisLabelVisible: true });
      const ex = c.status === "closed" ? c.exitPx : c.mark; if (ex) s.createPriceLine({ price: ex, color: "#FFFFFF", lineStyle: 1, lineWidth: 1, title: "", axisLabelVisible: true });
      const near = (t) => { let best = k[0][0]; for (const b of k) if (b[0] <= t / 1000) best = b[0]; return best; };
      const m = [{ time: near(c.postedAt), position: c.side === "LONG" ? "belowBar" : "aboveBar", color: "#E3B341", shape: c.side === "LONG" ? "arrowUp" : "arrowDown", text: "posted" }];
      if (c.status === "closed") m.push({ time: near(c.closedAt), position: "aboveBar", color: "#FFFFFF", shape: "circle", text: fmt.R(c.R, 1) });
      s.setMarkers(m.sort((a, b) => a.time - b.time)); ch.timeScale().fitContent();
    };
    if (window.LightweightCharts) go(); else addEventListener("load", go);
  }
  /* ----- backtest tab ----- */
  const B = bt; const g = B.btc2x2;
  const cell = (k) => `<td class="r ${fmt.cls(g[k].avgR)}">${fmt.R(g[k].avgR)}<div class="muted small">n=${g[k].n}</div></td>`;
  const rw = B.randomWallet;
  document.getElementById("bt").innerHTML = `<div class="card"><p class="kicker">${esc(B.version)} · rules box</p><p style="margin:0">${esc(B.rules)}</p><p class="note">Signals ${fmt.uk(B.window[0], { hour: undefined, minute: undefined, year: "numeric" })} to ${fmt.uk(B.window[1], { hour: undefined, minute: undefined, year: "numeric" })}. Same exit as live rule R2. Source file: ${esc(B.source)}.</p></div>
    <div class="grid g4 mt14">${[["Trades", B.n, `${B.independent} independent bets (coin+side+day)`], ["Avg per trade", fmt.R(B.avgR), `95% range ${fmt.R(B.ci[0])} to ${fmt.R(B.ci[1])}`], ["Profit factor", B.pf, `win rate ${B.win}% · longest losing run ${B.loseStreak}`], ["Max drawdown", fmt.R(B.maxDD, 1), `total ${fmt.R(B.totalRw, 1)}`], ["Sharpe (1% risk)", B.sharpe, "daily, annualised"], ["Sortino (1% risk)", B.sortino, "daily, annualised"], ["Without best 5 trades", fmt.R(B.avgExTop5), "edge rests on a few runners"], ["Verdict", "Not proven", "range touches 0"]].map(([k, v, s]) => card(k, v, s)).join("")}</div>
    <div class="grid g2 mt14"><div class="card"><h3>BTC trend split (all $2M+ signals)</h3><div class="scroll"><table class="tbl"><thead><tr><th></th><th class="r">BTC up</th><th class="r">BTC down</th></tr></thead><tbody><tr><td>Long</td>${cell("long|BTC up")}${cell("long|BTC down")}</tr><tr><td>Short</td>${cell("short|BTC up")}${cell("short|BTC down")}</tr></tbody></table></div><p class="note">BTC 4h trend at entry. Not capped to 1 per coin, so n is larger than the portfolio.</p></div>
    <div class="card"><h3>Does picking wallets help?</h3><p style="margin:0"><b>Walk-forward:</b> ${esc(B.walkForward.rule)} Picked wallets ${fmt.R(B.walkForward.selected.avgR)} (n=${B.walkForward.selected.n}) vs every whale ${fmt.R(B.walkForward.all.avgR)} (n=${B.walkForward.all.n}). <b>No improvement.</b></p>${rw ? `<p style="margin:10px 0 0"><b>Random-wallet baseline:</b> today's ${rw.coreWalletsInBacktest} core wallets averaged ${fmt.R(rw.coreAvgR)} over ${rw.coreTrades} copies, better than ${rw.percentile}% of random wallet groups the same size (median ${fmt.R(rw.randomMedian)}). ${esc(rw.note)}</p>` : ""}</div></div>
    <div class="card mt14"><h3>Not tested yet</h3><ul>${B.notTested.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><p class="note">The live-vs-backtest chart is now the Evidence tracker at the top of this page.</p></div>`;
  /* ----- paper tab ----- */
  const ps = desk.paperStats;
  document.getElementById("paper").innerHTML = `<div class="card" style="border-style:dashed"><b style="color:var(--hi)">Paper ideas are never calls.</b> <span class="muted">They were logged but not posted to Telegram, so they are not in the record above and there was nothing to take. Shown only after they resolve.</span><p class="note">${ps.n} resolved · avg ${fmt.R(ps.avgR)} (95% range ${fmt.R(ps.ci[0])} to ${fmt.R(ps.ci[1])}) · win rate ${ps.winRate}%</p></div>
    <div class="card scroll mt14" style="padding:0"><table class="tbl"><thead><tr><th>Idea</th><th>Logged</th><th class="hide-m">Type</th><th>Outcome</th><th class="r">R</th></tr></thead><tbody>${desk.paper.map((p) => `<tr class="paper"><td>${fmt.coin(p.coin)} ${p.side.toLowerCase()}</td><td>${fmt.uk(p.t)}</td><td class="hide-m">${esc(p.kind)}</td><td>${esc(p.status)}</td><td class="r">${fmt.R(p.R)}</td></tr>`).join("")}</tbody></table></div>`;
  document.querySelectorAll(".tabs button").forEach((b) => b.onclick = () => { document.querySelectorAll(".tabs button").forEach((x) => x.setAttribute("aria-selected", x === b)); ["live", "full", "bt", "paper"].forEach((t) => document.getElementById(t).hidden = t !== b.dataset.t); });
  /* ----- v4b full-record audit ----- */
  if (AU) {
    const P = AU.full.posted, Q = AU.full.paper, S = AU.summary, A = AU.alts.posted_R1, ALL = AU.alts.all_R1, X = AU.ctx;
    const altName = { base: "As posted (stop or target)", be1: "Stop to breakeven at +1R", be05: "Stop to breakeven at +0.5R", part1: "Half off at +1R, rest to breakeven", trail1: "Trail 1R behind best after +1R", tp1: "Take all at +1R" };
    const altRow = (t, m) => { const v = t.alts[m]; return `<tr><td>${altName[m]}</td><td class="r mono ${fmt.cls(v.avgR)}">${fmt.R(v.avgR)}</td><td class="r mono">${v.win}%</td><td class="r mono ${fmt.cls(v.diff_avg)}">${m === "base" ? "–" : fmt.R(v.diff_avg)}</td><td class="r mono muted hide-m">${m === "base" ? "" : fmt.R(v.diff_ci[0]) + " to " + fmt.R(v.diff_ci[1])}</td><td class="r mono hide-m">${fmt.R(v.first_half.avgR)} / ${fmt.R(v.second_half.avgR)}</td></tr>`; };
    const altT = (t) => `<div class="scroll"><table class="tbl"><thead><tr><th>Exit rule</th><th class="r">Avg R</th><th class="r">Win</th><th class="r">vs posted</th><th class="r hide-m">95% range of the gain</th><th class="r hide-m">1st / 2nd half</th></tr></thead><tbody>${["base", "be05", "be1", "trail1", "part1", "tp1"].map((m) => altRow(t, m)).join("")}</tbody></table></div><p class="note">n=${t.n} closed trades · split at ${esc(t.split_at)} UK · ${t.losers} losers, of which ${t.losers_hit_1R} were +1R up and ${t.losers_hit_05R} were +0.5R up before the stop.</p>`;
    document.getElementById("auditBox").innerHTML = `<div class="card audit"><p class="kicker">Full record audit · ${esc(AU.asOfUK)} UK</p><h2>Everything we posted, not just the 16 calls</h2>
      <div class="grid g4 mt10">${card("Posted on Telegram · closed", `<span class="${fmt.cls(P.closed_sumR)}">${fmt.R(P.closed_sumR)}</span>`, `${P.closed} closed · win ${P.closed_win}% · avg ${fmt.R(P.closed_avgR)}`, "s-hero")}${card("Posted · still open", `<span class="lv-n ${fmt.cls(P.openR)}">${fmt.R(P.openR)}</span>`, `${P.open} open whale calls · not banked`, "unbanked")}${card("Paper · closed", `<span class="${fmt.cls(Q.closed_sumR)}">${fmt.R(Q.closed_sumR)}</span>`, `${Q.closed_n} resolved · win ${Q.closed_win}% · never posted`)}${card("BTC over the period", `<span class="down">${fmt.pct(X.btcChg)}</span>`, `${fmt.px(X.btcFrom)} → ${fmt.px(X.btcNow)} since ${fmt.uk(X.btcFromAt, { hour: undefined, minute: undefined })}`)}</div>
      <p class="small"><b>Why the main record shows 16 calls and 7 closed:</b> it counts only posts that opened a call (16, plus 1 WLFI call excluded by policy). ${S["results posted, call never posted"].rows} more result posts went out for paper ideas whose opening post never did (lean/consensus calls were paused on 1 Dec but their results kept posting). Those scored ${fmt.R(S["results posted, call never posted"].closed_sumR)}. 2 hand-posted ideas on 28 Nov had levels and scored ${fmt.R(S["posted ideas 28 Nov (pre-system)"].closed_sumR)}; 2 had none. 9 of the 16 calls are still open because the whale-exit rule holds while the whale holds.</p>
      <p class="small"><b>Market context:</b> BTC fell ${fmt.pct(X.btcChg)} over the period (low ${fmt.px(X.btcLow)}). Posted shorts closed ${AU.sides["posted (all)|SHORT"].n}× for ${fmt.R(AU.sides["posted (all)|SHORT"].sumR)} (win ${AU.sides["posted (all)|SHORT"].win}%); posted longs ${AU.sides["posted (all)|LONG"].n}× for ${fmt.R(AU.sides["posted (all)|LONG"].sumR)}. Paper shorts ${AU.sides["paper (all)|SHORT"].n}× ${fmt.R(AU.sides["paper (all)|SHORT"].sumR)}, paper longs ${AU.sides["paper (all)|LONG"].n}× ${fmt.R(AU.sides["paper (all)|LONG"].sumR)}. ${(() => { const ls = AU.rows.filter((r) => r.posted && !r.excluded && r.side === "SHORT" && r.R != null && r.R <= 0); return `Of the ${ls.length} posted shorts that lost, ${ls.filter((r) => r.mfe >= 0.5).length} had been at least +0.5R up first: the direction was often right, the exits gave it back.`; })()}</p>
      <p class="small"><b>Profitable, then stopped:</b> of ${A.losers} losing trades on the target rule that we posted, ${A.losers_hit_1R} were at least +1R up and ${A.losers_hit_05R} at least +0.5R up before the stop. Across posted and paper together: ${ALL.losers_hit_1R} of ${ALL.losers} and ${ALL.losers_hit_05R} of ${ALL.losers}.</p>
      <details class="more mt10"><summary>Exit alternatives, replayed on 1h candles</summary>
      <h3 class="mt10">Posted on Telegram (n=${A.n}: too few for a verdict)</h3>${altT(A)}
      <h3 class="mt14">Posted + paper (n=${ALL.n})</h3>${altT(ALL)}
      <p class="note">Costs: 0.12% round trip plus 0.05% slippage on every stop fill. If a candle touches both the stop and the trigger, we assume the stop came first. Funding not included. The whale-exit calls (R2) are not replayed here: only ${AU.whale.closed.length} has closed. <b>Nothing here changes the live exit rules.</b> It is a candidate for a paper test.</p></details></div>`;
    const rowsT = AU.rows.filter((r) => r.posted && !r.excluded).concat(AU.rows.filter((r) => !r.posted && r.ok && r.R != null));
    const srcW = (r) => r.posted === true ? (r.src === "posted call" ? "Posted call" : "Posted idea") : r.posted === "result-only" ? "Result posted only" : "Paper";
    document.getElementById("full").innerHTML = `<p class="small muted">${rowsT.length} rows: every Telegram-posted call or result, then every resolved paper idea with levels. R after costs. MFE = best move in R before the exit.</p><div class="card scroll" style="padding:0"><table class="tbl full"><thead><tr><th>Call</th><th>Kind</th><th class="hide-m">Rule</th><th class="r hide-m">Entry</th><th class="r hide-m">Stop</th><th>Exit</th><th class="r">R</th><th class="r">MFE</th></tr></thead><tbody>${rowsT.map((r) => `<tr class="${r.posted ? "" : "paper"}"><td><b>${fmt.coin(r.coin)}</b> ${r.side === "LONG" ? "▲" : "▼"} <span class="muted small">${fmt.uk(r.t)}${r.msg ? " · #" + r.msg : ""}</span></td><td class="small">${srcW(r)}</td><td class="hide-m">${r.rule}</td><td class="r mono hide-m">${fmt.px(r.entry)}</td><td class="r mono hide-m">${fmt.px(r.stop)}</td><td class="small">${esc(r.status)}</td><td class="r mono ${fmt.cls(r.R ?? r.Rlive)}">${r.R != null ? fmt.R(r.R) : r.Rlive != null ? fmt.R(r.Rlive) + " open" : "–"}</td><td class="r mono">${r.mfe != null ? fmt.R(r.mfe, 1) : "–"}</td></tr>`).join("")}</tbody></table></div><p class="note">Source: data/audit.json (built by record_audit.py from the Telegram send log, the call ledger and the whale-call ledger). Two 28 Nov edge posts (PEPE, DOT) had no levels and are not scored.</p>`;
  }
  if (location.hash === "#open") setTimeout(() => document.getElementById("open").scrollIntoView(), 50);
  localStorage.setItem("wsa.lastVisit", Date.now());
})();
