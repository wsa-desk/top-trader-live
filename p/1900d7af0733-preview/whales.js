/* v4b Whales: 24h activity feed (all action types, from the live wallet-actions archive), then graded copy records.
   Profiles and the leaderboard use the production designs on t/core.html and t/leaderboard.html. */
(async function () {
  const { get, fmt, logo, dirPill, esc } = WSA;
  const m = location.hash.match(/^#(0x[0-9a-f]{40})$/i); if (m) { location.replace("t/core.html#/w/" + m[1]); return; }
  const [W, ins] = await Promise.all([get("whales.json"), get("insights.json")]); if (!W) return;
  const prof = (a) => "t/core.html#/w/" + a;
  document.getElementById("jump").innerHTML = `<a class="card jl" href="t/core.html"><b>Core wallets →</b><span class="muted small">combined P&amp;L, balances, holdings and full profiles</span></a><a class="card jl" href="t/leaderboard.html"><b>Leaders →</b><span class="muted small">every tracked trader ranked by profit, 24h to 1y</span></a>`;
  const MIN = 20, K = 20;
  const tilt = Object.fromEntries(((ins && ins.tilt) || []).map((t) => [t.addr.toLowerCase(), t]));
  const tiltChip = (a) => { const t = tilt[a.toLowerCase()]; return t ? `<span class="chip c-warn" title="${t.streak} losing closes in a row (${fmt.usd(t.lost)}), then opened ${fmt.usd(t.lastOpen)} in the last 24h. A warning sign, not a signal.">On tilt · ${t.streak} losses in a row</span>` : ""; };
  /* activity */
  const A = (ins && ins.activity24h) || [], AM = (ins && ins.activityMeta) || {};
  const verb = { opened: "opened", "added to": "added to", cut: "cut", closed: "closed", flipped: "flipped to" };
  const F = [["all", "All"], ["opened", "Opens"], ["added to", "Adds"], ["cut", "Cuts"], ["closed", "Closes"], ["flipped", "Flips"]];
  let f = "all";
  const drawAct = () => {
    const xs = A.filter((a) => f === "all" || a.act === f);
    document.getElementById("act").innerHTML = `<div class="sec-h"><h2>Activity · last 24h <span class="muted">${AM.n || A.length}</span></h2><span class="muted small">${AM.newest ? "newest " + fmt.ago(AM.newest) : ""} · showing the latest ${Math.min(40, A.length)}</span></div>
      <div class="seg wrap" id="af">${F.map(([k, t]) => `<button data-f="${k}" aria-pressed="${f === k}">${t}${k === "all" ? "" : ` <span class="muted">${(AM.counts || {})[k] || 0}</span>`}</button>`).join("")}</div>
      <div class="card feed mt10">${xs.length ? xs.slice(0, 40).map((a) => `<div class="fi">${logo(a.coin, 1)}<div><b>${esc(a.w)}</b> ${verb[a.act] || esc(a.act)} ${a.act === "flipped" ? dirPill(a.side) : `a <b>${fmt.coin(a.coin)}</b> ${dirPill(a.side)}`}${a.act === "flipped" ? ` on <b>${fmt.coin(a.coin)}</b>` : ""} <span class="muted small">${a.usd ? fmt.usd(a.usd) + " · " : ""}${fmt.ago(a.t)}</span></div></div>`).join("") : '<p class="muted">Nothing of this type in the last 24h.</p>'}
      <p class="note">Activity only, not a call: no entry or stop. Moves of tracked wallets as the desk's live feed recorded them (size = position after the move). Built ${fmt.uk(ins.asOf)} UK.</p></div>`;
    document.querySelectorAll("#af button").forEach((b) => b.onclick = () => { f = b.dataset.f; drawAct(); });
  };
  drawAct();
  /* copy records (unique to this page) */
  const enough = (s) => s && s.n >= MIN, shrunk = (s) => s && s.n ? s.avgR * s.n / (s.n + K) : -99;
  const cr = (s) => !s || !s.n ? '<span class="muted">no replay copies yet</span>' : enough(s) ? `<b class="${fmt.cls(s.avgR)}">${fmt.R(s.avgR)}</b> <span class="muted">avg · ${s.n} copies</span>` : `<span class="muted">${fmt.R(s.avgR)} avg · ${s.n} cop${s.n === 1 ? "y" : "ies"}</span>`;
  const hold = (h) => h ? (h >= 48 ? Math.round(h / 24) + "d" : Math.round(h) + "h") : null;
  const rowH = (w, i) => `<a class="wallet-row${enough(w.copyAll) ? "" : " thin"}" href="${prof(w.addr)}"><span class="mono muted rk">${i}</span><div class="wm"><div class="nm">${esc(w.name)} ${w.tier ? `<span class="chip b-grey">${esc(w.tier)}</span>` : ""}${tiltChip(w.addr)}</div><div class="muted small">${esc(w.styleLabel || w.style || "style not profiled")}${hold(w.medianHoldH) ? " · median hold " + hold(w.medianHoldH) : ""} · ${(w.positions || []).length} open</div></div><div class="r"><div>${cr(w.copyAll)}</div>${enough(w.copyAll) ? `<div class="muted small">win ${w.copyAll.win}% · ${w.liveCalls.length} posted call${w.liveCalls.length === 1 ? "" : "s"}</div>` : `<span class="chip c-few">too few copies to judge</span>`}</div></a>`;
  const graded = W.wallets.filter((w) => enough(w.copyAll)).sort((a, b) => shrunk(b.copyAll) - shrunk(a.copyAll));
  const thin = W.wallets.filter((w) => !enough(w.copyAll)).sort((a, b) => (b.copyAll.n || 0) - (a.copyAll.n || 0));
  document.getElementById("list").innerHTML = `<div class="sec-h"><h2>Worth copying? <span class="muted">${graded.length} judged</span></h2><span class="muted small">${MIN}+ replayed copies, ranked by a score that discounts small samples · tap for the full profile</span></div><div class="grid g1">${graded.map((w, i) => rowH(w, i + 1)).join("") || '<p class="muted">None yet.</p>'}</div>
    <div class="sec-h mt22"><h2>Too few copies to judge <span class="muted">${thin.length}</span></h2><span class="muted small">under ${MIN} copies · still tracked, still can trigger calls</span></div><div class="grid g1">${thin.map((w, i) => rowH(w, graded.length + i + 1)).join("")}</div>
    <p class="note">${esc(W.note)} ${W.n} core wallets · as of ${fmt.uk(W.asOf)} UK.</p>`;
})();
