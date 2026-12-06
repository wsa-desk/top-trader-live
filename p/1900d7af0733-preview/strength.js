(function () {
  "use strict";
  var D = {}, board = "main", sortKey = "def_score", sortDir = -1, showAll = false;
  var $ = function (id) { return document.getElementById(id); };
  function j(u) { return fetch(u + "?v=" + Date.now()).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pct(x, d) { return x == null ? "–" : (x * 100).toFixed(d == null ? 1 : d) + "%"; }
  function spct(x, d) { return x == null ? "–" : (x >= 0 ? "+" : "") + (x * 100).toFixed(d == null ? 1 : d) + "%"; }
  function num(x, d) { return x == null ? "–" : Number(x).toFixed(d == null ? 0 : d); }
  function usd(x) { if (x == null) return "–"; var a = Math.abs(x); return (x < 0 ? "-" : "") + "$" + (a >= 1e9 ? (a / 1e9).toFixed(2) + "B" : a >= 1e6 ? (a / 1e6).toFixed(1) + "M" : a >= 1e3 ? (a / 1e3).toFixed(0) + "k" : a.toFixed(0)); }
  function cls(x) { return x == null ? "" : x >= 0 ? "up" : "down"; }
  function chg(x) { return x == null ? '<span class="muted">–</span>' : x > 0 ? '<span class="up">▲' + x + "</span>" : x < 0 ? '<span class="down">▼' + -x + "</span>" : '<span class="muted">0</span>'; }
  function flags(r) {
    var f = [];
    if (r.provisional) f.push('<span class="st-chip y" title="fewer than 3 BTC down-weeks of data">provisional</span>');
    if (r.flag_event_driven) f.push('<span class="st-chip warn" title="rank drops >30 places without its single best week (' + esc(r.best_week) + ')">event-driven</span>');
    if (r.unstable) f.push('<span class="st-chip warn" title="rank range >100 across anchors/thresholds">unstable</span>');
    if (r.flag_supply_inflation) f.push('<span class="st-chip warn" title="circulating supply +' + pct(r.supply_growth, 0) + ' since the top">supply +</span>');
    if (r.flag_low_float) f.push('<span class="st-chip warn" title="float ' + pct(r.float, 0) + '">low float</span>');
    if (r.flag_supply_jump) f.push('<span class="st-chip" title="CMC circulating-supply series has a >10% one-day jump (reclassification risk)">supply data jump</span>');
    if (r.flag_move80) f.push('<span class="st-chip" title="a single-day move >80% (data check)">>80% day</span>');
    if (r.delisted_flag) f.push('<span class="st-chip warn">stale/delisted</span>');
    if (r.hl_tradeable) f.push('<span class="st-chip ok">HL</span>');
    return f.join("");
  }
  function rows() {
    var q = ($("q").value || "").toLowerCase(), cat = $("catSel").value, hl = $("hlOnly").checked;
    return D.s.rows.filter(function (r) {
      return r.board === board && (!q || (r.symbol + " " + r.name).toLowerCase().indexOf(q) >= 0) && (!cat || r.primary_tag === cat || (r.secondary_tags || "").split("|").indexOf(cat) >= 0) && (!hl || r.hl_tradeable);
    });
  }
  function renderDef() {
    var R = rows().sort(function (a, b) { var x = a[sortKey], y = b[sortKey]; if (x == null) return 1; if (y == null) return -1; return (x < y ? -1 : x > y ? 1 : 0) * sortDir; });
    var lim = showAll ? R.length : 40;
    var H = [["def_rank", "#", "c-keep"], ["symbol", "Token", "c-keep"], ["def_score", "Score", "c-keep"], ["chg_1w", "1w", "c-md"], ["chg_4w", "4w", "c-md"], ["rob_median_rank", "Robust rank (range)", "c-lg"], ["ret", "Return since top", "c-keep"], ["excess", "vs BTC (log)", "c-keep"], ["down_capture", "Down cap.", "c-lg"], ["up_capture", "Up cap.", "c-lg"], ["drawdown", "Max DD", "c-md"], ["primary_tag", "Category", "c-md"], ["flags", "Flags", "c-xl"]];
    var h = "<thead><tr>" + H.map(function (c) { return '<th data-k="' + c[0] + '" class="' + (c[2] || "") + '">' + c[1] + (sortKey === c[0] ? (sortDir < 0 ? " ↓" : " ↑") : "") + "</th>"; }).join("") + "</tr></thead><tbody>";
    R.slice(0, lim).forEach(function (r) {
      h += '<tr data-id="' + r.id + '"><td>' + num(r.def_rank) + '</td><td><span class="tok">' + esc(r.symbol) + "<small>" + esc(r.name) + "</small></span></td>" +
        '<td><span class="bar"><i style="width:' + (r.def_score || 0) + '%"></i></span>' + num(r.def_score, 1) + "</td><td>" + chg(r.chg_1w) + "</td><td>" + chg(r.chg_4w) + "</td>" +
        "<td>" + num(r.rob_median_rank, 1) + ' <span class="muted">(' + num(r.rob_min_rank) + "–" + num(r.rob_max_rank) + ")</span></td>" +
        '<td class="' + cls(r.ret) + '">' + spct(r.ret) + '</td><td class="' + cls(r.excess) + '">' + (r.excess == null ? "–" : (r.excess >= 0 ? "+" : "") + r.excess.toFixed(2)) + "</td>" +
        "<td>" + num(r.down_capture, 2) + "</td><td>" + num(r.up_capture, 2) + '</td><td class="down">' + pct(r.drawdown, 0) + '</td><td style="font-family:var(--sans)">' + esc(r.primary_tag) + "</td><td>" + flags(r) + "</td></tr>";
    });
    $("defTable").innerHTML = h + "</tbody>";
    $("defMore").hidden = R.length <= 40; $("defMore").textContent = showAll ? "Show top 40" : "Show all " + R.length;
    $("defMeta").textContent = R.length + " tokens on this board · as of " + D.s.meta.asof + " close (UTC)";
    renderBR();
  }
  function renderBR() {
    var R = rows().sort(function (a, b) { return (b.br_score || 0) - (a.br_score || 0); }).slice(0, 30);
    var h = "<thead><tr><th>#</th><th>Token</th><th>Bull Readiness</th><th>Capture</th><th>8w mom.</th><th>Fees growth</th><th>Supply clean</th><th>Positioning</th><th>Defensive #</th><th>Cash-flow tag</th><th>Scorecard</th></tr></thead><tbody>";
    R.forEach(function (r, i) {
      h += '<tr data-id="' + r.id + '"><td>' + (i + 1) + '</td><td><span class="tok">' + esc(r.symbol) + "<small>" + esc(r.primary_tag) + "</small></span></td>" +
        '<td><span class="bar"><i style="width:' + (r.br_score || 0) + '%"></i></span>' + num(r.br_score, 1) + "</td><td>" + num(r.p_capture) + "</td><td>" + num(r.p_mom56) + "</td><td>" + (r.fees_growth == null ? '<span class="muted">n/a</span>' : spct(r.fees_growth, 0)) +
        "</td><td>" + num(r.p_supply_clean) + "</td><td>" + (r.hl_funding_7d == null ? '<span class="muted">n/a</span>' : (r.hl_funding_7d * 100).toFixed(4) + "%") + "</td><td>" + num(r.def_rank) + '</td><td style="font-family:var(--sans)">' +
        (r.cashflow_tag === "cash-flow strength" ? '<span class="st-chip ok">cash-flow</span>' : r.cashflow_tag === "narrative strength" ? '<span class="st-chip y">narrative</span>' : '<span class="muted small">no data</span>') + "</td><td>" + (r.scorecard_total == null ? "–" : r.scorecard_total + " " + esc(r.scorecard_letter)) + "</td></tr>";
    });
    $("brTable").innerHTML = h + "</tbody>";
  }
  function spark(series, w, hgt, color) {
    if (!series || series.length < 2) return "";
    var v = series.map(function (x) { return x[1]; }), mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), r = mx - mn || 1;
    var pts = v.map(function (y, i) { return (i / (v.length - 1) * w).toFixed(1) + "," + (hgt - 2 - (y - mn) / r * (hgt - 4)).toFixed(1); }).join(" ");
    return '<svg viewBox="0 0 ' + w + " " + hgt + '" preserveAspectRatio="none"><polyline fill="none" stroke="' + (color || "#8B9AAB") + '" stroke-width="1.5" points="' + pts + '"/></svg>';
  }
  function renderRegime() {
    var b = D.reg.bottom, cap = b.capitulation, st = b.stage;
    var on = st.indexOf("Stage 3") === 0 ? 3 : st.indexOf("Stage 2") === 0 ? 2 : st.indexOf("Stage 1") === 0 ? 1 : 0;
    $("stage").innerHTML = '<div class="muted small">Current read · ' + esc(b.asof) + " close</div><b>" + esc(st) + "</b><div class=\"small muted\">Capitulation signals lit in the last 4 weeks: <b class=\"mono\">" + cap.lit + " of " + cap.available + "</b> available (needs 6). Cycle low so far " + num(b.base.cycle_low_close) + " on " + esc(b.base.cycle_low_date) + ", " + b.base.weeks_since_low + " weeks ago.</div>" +
      '<div class="st-steps"><span class="' + (on >= 1 ? "on" : "") + '">1 · Capitulation</span><span class="' + (on >= 2 ? "on" : "") + '">2 · Base</span><span class="' + (on >= 3 ? "on" : "") + '">3 · Confirmed</span></div>';
    $("approvedChip").textContent = "Signals approved 5 Dec 2026";
    $("capGrid").innerHTML = Object.keys(cap.signals).map(function (k) { var s = cap.signals[k]; return '<div class="sig ' + (s.lit ? "lit" : s.lit == null ? "na" : "") + '"><div class="t">' + (s.lit ? "● " : s.lit == null ? "○ " : "○ ") + esc(s.label) + '</div><div class="v">' + esc(s.value == null ? "unavailable" : s.value) + '</div><div class="s">' + esc(s.source) + (s.asof ? " · " + esc(s.asof) : "") + "</div></div>"; }).join("");
    var im = b.base.improving;
    $("baseBox").innerHTML = "<b>Stage 2 · Base</b> " + (b.base.met ? '<span class="st-chip ok">met</span>' : '<span class="st-chip">not yet</span>') + '<p class="small muted">8 weeks with no new BTC closing low, and at least 3 of 4 improving.</p><p class="small">Weeks since last closing low: <b class="mono">' + b.base.weeks_since_low + "</b> / 8</p>" +
      Object.keys(im).map(function (k) { return '<div class="small">' + (im[k] ? '<span class="up">▲ improving</span>' : im[k] === false ? '<span class="down">▼ not improving</span>' : '<span class="muted">n/a</span>') + " · " + k.replace(/_/g, " ") + "</div>"; }).join("");
    var c = b.confirmed, L = [["weekly_close_above_200w", "Weekly close back above 200-week MA"], ["breadth_thrust_gt60_in_20d", "Breadth thrust: >60% of top-100 above 50d within 20 days"], ["etf_flows_4w_positive", "4-week ETF flows positive"], ["higher_low_and_close_above_21w_ema", "Higher low, then weekly close above 21-week EMA"], ["held_4_weekly_closes", "Held for 4 weekly closes"]];
    $("confBox").innerHTML = "<b>Stage 3 · Confirmed</b> " + (c.met ? '<span class="st-chip ok">met</span>' : '<span class="st-chip">not yet</span>') + '<p class="small muted">All five, after a base. Resets on a weekly close below the cycle low.</p>' + L.map(function (x) { return '<div class="small">' + (c[x[0]] ? '<span class="up">✓</span>' : '<span class="muted">✗</span>') + " " + x[1] + "</div>"; }).join("");
    $("breadthSpark").innerHTML = spark(b.breadth_series, 600, 80, "#E3B341") + '<div class="small muted">Last ' + b.breadth_series.length + " days · now " + pct(b.breadth_series[b.breadth_series.length - 1][1], 0) + "</div>";
    $("macroGrid").innerHTML = D.reg.macro.map(function (m) {
      var tr = m.trend_13w === "rising" ? '<span class="muted">13w ▲</span>' : m.trend_13w === "falling" ? '<span class="muted">13w ▼</span>' : "";
      return '<div class="mac"><div class="t">' + esc(m.label) + '</div><div class="v">' + esc(m.display || (m.value == null ? "pending" : m.value)) + "</div><div class=\"n\">" + tr + (m.asof ? " · " + esc(m.asof) : "") + "</div>" + (m.series ? spark(m.series, 200, 34, "#8B9AAB") : "") + '<div class="n">' + esc(m.note || "") + '</div><div class="n">' + esc(m.source || "") + "</div></div>";
    }).join("");
  }
  function renderScatter() {
    var R = D.s.rows.filter(function (r) { return r.board === "main" && r.up_capture != null && r.down_capture != null; });
    var W = 900, H = 520, pad = 50, xs = R.map(function (r) { return r.down_capture; }), ys = R.map(function (r) { return r.up_capture; });
    var clip = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
    var x0 = -1, x1 = 2.5, y0 = -1, y1 = 5;
    var X = function (v) { return pad + (clip(v, x0, x1) - x0) / (x1 - x0) * (W - 2 * pad); }, Y = function (v) { return H - pad - (clip(v, y0, y1) - y0) / (y1 - y0) * (H - 2 * pad); };
    var s = '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="none"/>';
    s += '<line x1="' + X(1) + '" y1="' + pad + '" x2="' + X(1) + '" y2="' + (H - pad) + '" stroke="#2A3340" stroke-dasharray="4"/><line x1="' + pad + '" y1="' + Y(1) + '" x2="' + (W - pad) + '" y2="' + Y(1) + '" stroke="#2A3340" stroke-dasharray="4"/>';
    s += '<text x="' + (W / 2) + '" y="' + (H - 12) + '" fill="#8B9AAB" font-size="11" text-anchor="middle">Down capture</text>';
    s += '<text x="' + (X(1) + 4) + '" y="' + (pad + 12) + '" fill="#8B9AAB" font-size="11">BTC = 1</text>';
    var top = R.slice().sort(function (a, b) { return b.def_score - a.def_score; }).slice(0, 18).map(function (r) { return r.id; });
    R.forEach(function (r) {
      var c = r.def_score >= 80 ? "#34D399" : r.def_score >= 60 ? "#E3B341" : r.def_score >= 40 ? "#8B9AAB" : "#F0605D";
      s += '<circle cx="' + X(r.down_capture).toFixed(1) + '" cy="' + Y(r.up_capture).toFixed(1) + '" r="' + (top.indexOf(r.id) >= 0 ? 5 : 3.2) + '" fill="' + c + '" fill-opacity=".8" data-id="' + r.id + '" style="cursor:pointer"><title>' + esc(r.symbol) + " · down " + num(r.down_capture, 2) + " · up " + num(r.up_capture, 2) + " · score " + num(r.def_score, 1) + "</title></circle>";
      if (top.indexOf(r.id) >= 0) s += '<text x="' + (X(r.down_capture) + 7).toFixed(1) + '" y="' + (Y(r.up_capture) + 4).toFixed(1) + '" fill="#E6EDF3" font-size="11">' + esc(r.symbol) + "</text>";
    });
    s += '<text x="' + (W - pad) + '" y="' + (pad - 10) + '" fill="#8B9AAB" font-size="11" text-anchor="end">axes clipped at ' + x0 + "…" + x1 + " / " + y0 + "…" + y1 + "</text>";
    $("scatterSvg").innerHTML = s;
  }
  function heatColor(v) { if (v == null) return "transparent"; var a = Math.min(1, Math.abs(v) / 0.3); return v >= 0 ? "rgba(var(--wsa-up-rgb)," + (0.10 + 0.38 * a) + ")" : "rgba(var(--wsa-down-rgb)," + (0.10 + 0.38 * a) + ")"; }
  function renderHeat() {
    var C = D.cat.filter(function (c) { return c.indexed; }).sort(function (a, b) { return b.median_excess_since_top - a.median_excess_since_top; });
    if (!C.length) return;
    var legs = C[0].legs;
    var h = "<thead><tr><th>Category (n)</th><th>Median vs BTC since top</th><th>Breadth beat BTC</th><th>Down legs beat BTC</th>" + legs.map(function (l) { return '<th class="c-leg" title="' + l.start + " → " + l.end + '">' + (l.kind === "down" ? "▼" : "▲") + "<br>" + l.start.slice(2, 7) + (l.confirmed ? "" : "*") + "</th>"; }).join("") + "</tr></thead><tbody>";
    C.forEach(function (c) {
      h += "<tr><td>" + esc(c.category) + ' <span class="muted">(' + c.n_members + ')</span></td><td class="c" style="background:' + heatColor(c.median_excess_since_top / 2) + '">' + (c.median_excess_since_top >= 0 ? "+" : "") + c.median_excess_since_top.toFixed(2) + "</td><td>" + pct(c.breadth_beat_btc_since_top, 0) + "</td><td>" + esc(c.down_legs_beat_btc) + "</td>" +
        c.legs.map(function (l) { return '<td class="c c-leg" style="background:' + heatColor(l.vs_btc) + '" title="EW ' + spct(l.ew) + " vs BTC " + spct(l.btc) + " · breadth " + pct(l.breadth, 0) + " · n=" + l.n + '">' + (l.vs_btc == null ? "" : (l.vs_btc * 100).toFixed(0)) + "</td>"; }).join("") + "</tr>";
    });
    $("heatTable").innerHTML = h + '</tbody><caption class="small muted" style="caption-side:bottom;text-align:left;padding:6px">Cells: category equal-weight return minus BTC return over each leg, in % points. * = open leg. "vs BTC since top" is a log ratio. Only categories with ≥5 liquid main-board members.</caption>';
  }
  function renderNarr() {
    var want = ["Privacy", "AI agents", "AI infra & compute", "Quantum-resistant", "DePIN", "RWA", "Perps & derivatives", "Hyperliquid ecosystem", "Prediction markets", "Payments", "BTCfi & Bitcoin L2", "Stablecoin infra & yield", "Lending", "Memes", "Layer 1"];
    var byName = {}; D.cat.forEach(function (c) { byName[c.category] = c; });
    var main = D.s.rows.filter(function (r) { return r.board === "main"; });
    $("narrGrid").innerHTML = want.map(function (n) {
      var c = byName[n] || { n_members: 0 };
      var mem = main.filter(function (r) { return r.primary_tag === n || (r.secondary_tags || "").split("|").indexOf(n) >= 0; }).sort(function (a, b) { return b.def_score - a.def_score; });
      var nl = D.s.rows.filter(function (r) { return r.board === "new" && (r.primary_tag === n || (r.secondary_tags || "").split("|").indexOf(n) >= 0); }).sort(function (a, b) { return b.def_score - a.def_score; }).slice(0, 2);
      return '<div class="card narr"><h4>' + esc(n) + ' <span class="muted small">' + mem.length + " liquid</span></h4>" + (c.indexed ? '<div class="small muted">Median vs BTC since top <b class="mono ' + cls(c.median_excess_since_top) + '">' + (c.median_excess_since_top >= 0 ? "+" : "") + c.median_excess_since_top.toFixed(2) + "</b> · breadth " + pct(c.breadth_beat_btc_since_top, 0) + " · down legs " + esc(c.down_legs_beat_btc) + "</div>" : '<div class="small muted">Fewer than 5 liquid members: no index</div>') +
        "<ol>" + mem.slice(0, 5).map(function (r) { return '<li data-id="' + r.id + '" style="cursor:pointer"><b>' + esc(r.symbol) + "</b> <span>#" + num(r.def_rank) + " · " + num(r.def_score, 0) + " · " + spct(r.ret, 0) + "</span></li>"; }).join("") + "</ol>" +
        (nl.length ? '<div class="small muted mt">New listings: ' + nl.map(function (r) { return '<span data-id="' + r.id + '" style="cursor:pointer;text-decoration:underline">' + esc(r.symbol) + "</span>"; }).join(", ") + "</div>" : "") + "</div>";
    }).join("");
  }
  function vbox(title, v, note) {
    if (!v || !v.ic) return "";
    var ic = v.ic, td = v.topdecile_net_excess || {}, q = v.q1_minus_q5 || {};
    return '<div class="card val"><b>' + esc(title) + '</b><div class="big">IC ' + (ic.mean == null ? "–" : (ic.mean >= 0 ? "+" : "") + ic.mean.toFixed(3)) + ' <span class="st-chip ' + (v.confidence === "HIGH" ? "ok" : v.confidence === "MEDIUM" ? "y" : "warn") + '">' + v.confidence + " confidence</span></div>" +
      "<p>Top decile net excess (after 0.6% costs): <b class=\"mono " + cls(td.mean) + '">' + spct(td.mean) + "</b> mean, hit " + pct(td.hit, 0) + " · Top vs bottom quintile: <b class=\"mono " + cls(q.mean) + '">' + spct(q.mean) + "</b></p>" +
      '<p class="muted small">' + v.n_dates + " weekly score dates · " + v.n_token_obs + " token-observations · overlap factor " + v.overlap_factor + " → ~" + v.n_effective_independent + " independent periods · overlap-adjusted t " + v.ic_t_overlap_adj + "</p>" + (note ? '<p class="small">' + note + "</p>" : "") + "</div>";
  }
  function renderRecord() {
    var v = D.val.current_cycle, b = D.val.bear_2022;
    $("valGrid").innerHTML = vbox("This cycle · score → next 30 days vs alt index", v.def_score_30d, "Control (12-week momentum only): IC " + num(v.mom84_30d.ic.mean, 3) + " · low-beta: IC " + num(v.neg_beta_30d.ic.mean, 3)) +
      vbox("This cycle · score → next 90 days", v.def_score_90d, "Without ZEC and HYPE: IC " + num(v.def_score_90d_exZECHYPE.ic.mean, 3) + ", top decile " + spct(v.def_score_90d_exZECHYPE.topdecile_net_excess.mean)) +
      vbox("2022 bear replay · scores in the 12 weeks before the Nov 2022 low → next 12 months", b["def_score_365d_bottom_period(12w before low)"], "Universe: CMC top-300 at the Nov 2021 top (" + b.n_members + " tokens after exclusions), median " + b.tokens_scored_median_per_week + " scored per week. Status: " + esc(b.status)) +
      vbox("2022 bear replay · all bear weeks → next 12 months", b.def_score_365d_all_weeks, "Momentum control IC " + num(b.mom84_365d_all_weeks.ic.mean, 3) + " · low-beta control IC " + num(b.neg_beta_365d_all_weeks.ic.mean, 3));
    var L = D.tr.live;
    $("liveTable").innerHTML = "<thead><tr><th>Frozen at close</th><th>Top 10</th><th>Days</th><th>Top 10</th><th>Top decile</th><th>BTC</th></tr></thead><tbody>" + L.map(function (x) { return "<tr><td>" + x.frozen + '</td><td style="font-family:var(--sans);white-space:normal">' + esc(x.top10.join(", ")) + "</td><td>" + x.days + '</td><td class="' + cls(x.top10_ret) + '">' + spct(x.top10_ret) + '</td><td class="' + cls(x.decile_ret) + '">' + spct(x.decile_ret) + '</td><td class="' + cls(x.btc_ret) + '">' + spct(x.btc_ret) + "</td></tr>"; }).join("") + "</tbody>";
    $("btTable").innerHTML = "<thead><tr><th>Week</th><th>Top 10 (PIT universe)</th><th>30d net excess</th><th>90d net excess</th></tr></thead><tbody>" + D.tr.backtest_pit.slice().reverse().map(function (x) { return "<tr><td>" + x.date + '</td><td style="font-family:var(--sans);white-space:normal">' + esc(x.top10.join(", ")) + '</td><td class="' + cls(x.top10_fwd30_net_excess) + '">' + spct(x.top10_fwd30_net_excess) + '</td><td class="' + cls(x.top10_fwd90_net_excess) + '">' + spct(x.top10_fwd90_net_excess) + "</td></tr>"; }).join("") + "</tbody>";
  }
  function renderMethod() {
    var m = D.s.meta;
    $("methodBox").innerHTML = '<p class="small">Method v1 (frozen 5 Dec 2026 before any ranking was looked at; every change is versioned). Cycle top = BTC highest daily close: <b>' + m.A0 + "</b> (" + num(m.A0_close_cmc) + " on CMC). Robustness anchors: ETH top " + m.A1 + " and " + m.A2 + "; BTC legs from an 8% zigzag (" + m.legs8 + " legs), 12% (" + m.legs12 + ") and 15% (" + m.legs15 + ") as checks. Daily UTC closes only. Boards: main = ≥180 days history and ≥$3M 30-day median volume; new listings measured from listing day; exchange tokens separate; stables, wrapped, LST receipts, gold and tokenised stocks excluded. Dead tokens are kept at their last price.</p>" +
      '<p class="small">Defensive Strength = 20% excess vs BTC, 20% capture asymmetry, 15% down-week consistency vs alt index, 15% relative trend, 10% drawdown, 10% information ratio, 10% recovery speed (percentile ranks, shrinkage for few legs). Bull Readiness = 35% capture asymmetry, 25% 8-week momentum, 15% fee growth, 15% supply cleanliness, 10% positioning. Scorecard pillars and cash-flow tags are side data and do not change the scores.</p>' +
      '<p class="small">Downloads: <a href="strength/downloads/strength_scores_latest.csv">scores CSV</a> · <a href="strength/downloads/categories_latest.csv">categories CSV</a> · <a href="strength/downloads/pit_replay_current_cycle.csv">point-in-time replay CSV</a> · <a href="strength/downloads/METHOD.md">METHOD.md</a> · <a href="strength/downloads/METHOD_v1_2.md">METHOD v1.2</a> · <a href="strength/downloads/CHANGELOG.md">CHANGELOG</a></p>' +
      '<p class="small muted">Rank change source: ' + esc(D.s.rank_change_source) + ". Coverage: " + m.n_scored + " tokens scored (" + Object.keys(m.boards).map(function (k) { return k + " " + m.boards[k]; }).join(", ") + ").</p>";
  }
  var charts = [];
  function openToken(id) {
    var r = D.s.rows.filter(function (x) { return x.id === id; })[0]; if (!r) return;
    $("modal").hidden = false; document.body.style.overflow = "hidden";
    var sc = r.scorecard || {}, pills = Object.keys(sc).map(function (k) { var g = sc[k].grade; return '<div class="sc-row"><div>' + esc(k) + '</div><div><span class="pill5">' + [1, 2, 3, 4, 5].map(function (i) { return "<i" + (g && i <= g ? ' class="f"' : "") + "></i>"; }).join("") + "</span>" + (g ? g + "/5" : '<span class="muted">n/a</span>') + '</div><div class="why">' + esc(sc[k].why) + "</div></div>"; }).join("");
    $("mBody").innerHTML = '<p class="kicker">' + esc(r.primary_tag) + (r.secondary_tags ? ' <span class="muted">· ' + esc(r.secondary_tags.split("|").join(" · ")) + "</span>" : "") + '</p><h2 id="mTitle" style="margin:4px 0">' + esc(r.symbol) + ' <span class="muted" style="font-weight:400">' + esc(r.name) + "</span></h2><div>" + flags(r) + "</div>" +
      '<div class="st-grid2 mt"><div class="card"><div class="muted small">Price strength</div><div class="kv mt"><div>Defensive<b>' + num(r.def_score, 1) + " · #" + num(r.def_rank) + "</b>" + esc(r.board) + " board</div><div>Bull Readiness<b>" + num(r.br_score, 1) + " · #" + num(r.br_rank) + "</b></div><div>Robust rank<b>" + num(r.rob_median_rank, 1) + " (" + num(r.rob_min_rank) + "–" + num(r.rob_max_rank) + ")</b></div><div>Since " + esc((r.start || "").slice(0, 10)) + "<b class=\"" + cls(r.ret) + "\">" + spct(r.ret) + "</b>vs BTC " + num(r.excess, 2) + " (log)</div><div>Down / up capture<b>" + num(r.down_capture, 2) + " / " + num(r.up_capture, 2) + "</b></div><div>Max drawdown<b class=\"down\">" + pct(r.drawdown, 0) + "</b>now " + pct(r.dd_now, 0) + " from high</div><div>Down-week consistency<b>" + pct(r.consistency_raw, 0) + "</b>" + num(r.n_down_weeks) + " down weeks</div><div>Without best week<b>#" + num(r.rank_ex_best_week) + "</b>" + esc(r.best_week || "") + "</div></div></div>" +
      '<div class="card"><div class="muted small">Fundamentals scorecard (side data)</div><div class="grade">' + (r.scorecard_total == null ? "–" : r.scorecard_total) + "<small>/100 " + esc(r.scorecard_letter || "") + "</small></div><div class=\"small muted\">" + (r.scorecard_graded || 0) + " of 6 pillars gradable from free data · " + esc(r.cashflow_tag || "") + "</div>" + pills + "</div></div>" +
      '<div class="st-grid2 mt"><div class="card"><b class="small">Token / BTC (1.0 = cycle top)</b><div id="c1" class="chartbox"></div></div><div class="card"><b class="small">Drawdown from high since the top</b><div id="c2" class="chartbox"></div></div></div>' +
      '<div class="card mt"><b class="small">Cash flow and supply</b><div class="kv mt"><div>Revenue 12m<b>' + usd(r.rev365) + "</b>" + esc(r.dl_slug || "no DefiLlama mapping") + "</div><div>Revenue YoY<b>" + spct(r.rev_yoy, 0) + "</b>" + esc(r.rev_yoy_basis || "") + "</div><div>Holder share<b>" + pct(r.holder_share, 0) + "</b>buybacks/burns/distributions</div><div>Ex reserve yield<b class=\"small\">" + esc(r.rev_ex_reserve_yield || "–") + "</b></div><div>Buyback capacity (ann.)<b>" + usd(r.buyback_capacity_ann) + "</b></div><div>Next-12m unlocks<b>" + usd(r.unlock12m_usd) + "</b>" + esc(r.unlock12m_basis || "unavailable") + "</div><div>Unlocks ÷ buybacks<b>" + (r.unlock_vs_buyback == null ? "–" : r.unlock_vs_buyback.toFixed(2) + "x") + "</b></div><div>Costs reported<b>" + esc(r.costs_reported || "–") + "</b></div><div>Supply since top<b>" + spct(r.supply_growth) + "</b>float " + pct(r.float, 0) + "</div><div>HL funding<b>" + (r.hl_funding_7d == null ? "n/a" : (r.hl_funding_7d * 100).toFixed(4) + "%") + "</b>" + esc(r.funding_basis || "") + "</div><div>HL open interest<b>" + usd(r.hl_oi_usd) + "</b></div></div></div>" +
      '<div class="card mt"><b class="small">Every BTC leg since the top</b><div class="st-table-wrap mt"><table class="st-table" id="legT"></table></div></div>';
    j("strength/data/tokens/" + id + ".json").then(function (d) {
      $("legT").innerHTML = "<thead><tr><th>Leg</th><th>Dates</th><th>BTC</th><th>" + esc(r.symbol) + "</th><th>vs BTC</th></tr></thead><tbody>" + d.legs.map(function (l) { return "<tr><td>" + (l.kind === "down" ? '<span class="down">▼ down</span>' : '<span class="up">▲ up</span>') + (l.confirmed ? "" : " (open)") + "</td><td>" + l.start + " → " + l.end + '</td><td class="' + cls(l.btc) + '">' + spct(l.btc) + '</td><td class="' + cls(l.token) + '">' + spct(l.token) + '</td><td class="' + cls(l.vs_btc) + '">' + spct(l.vs_btc) + "</td></tr>"; }).join("") + "</tbody>";
      if (!window.LightweightCharts) return;
      charts.forEach(function (c) { try { c.remove(); } catch (e) {} }); charts = [];
      var opt = { layout: { background: { color: "transparent" }, textColor: "#8B9AAB" }, grid: { vertLines: { color: "#12171E" }, horzLines: { color: "#12171E" } }, rightPriceScale: { borderColor: "#1E252E" }, timeScale: { borderColor: "#1E252E" }, autoSize: true };
      var c1 = LightweightCharts.createChart($("c1"), opt); c1.addLineSeries({ color: "#34D399", lineWidth: 2 }).setData(d.rel_btc.map(function (x) { return { time: x[0], value: x[1] }; })); c1.timeScale().fitContent();
      var c2 = LightweightCharts.createChart($("c2"), opt); c2.addAreaSeries({ lineColor: "#F0605D", topColor: "rgba(240,96,93,.05)", bottomColor: "rgba(240,96,93,.35)", invertFilledArea: true }).setData(d.drawdown.map(function (x) { return { time: x[0], value: x[1] * 100 }; })); c2.timeScale().fitContent();
      charts = [c1, c2];
    }).catch(function () {});
  }
  function close() { $("modal").hidden = true; document.body.style.overflow = ""; }
  function wire() {
    document.addEventListener("click", function (e) {
      var th = e.target.closest("#defTable th"); if (th) { var k = th.dataset.k; if (k && k !== "flags") { if (sortKey === k) sortDir = -sortDir; else { sortKey = k; sortDir = (k === "def_rank" || k === "rob_median_rank" || k === "down_capture" || k === "symbol" || k === "primary_tag") ? 1 : -1; } renderDef(); } return; }
      var t = e.target.closest("[data-id]"); if (t && !e.target.closest("#modal .st-modal-in")) { openToken(t.dataset.id); return; }
      if (e.target.id === "modal" || e.target.id === "mClose") close();
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    $("boardSeg").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; board = b.dataset.b; [].forEach.call(this.children, function (x) { x.setAttribute("aria-pressed", x === b); }); showAll = false; renderDef(); });
    ["q", "catSel", "hlOnly"].forEach(function (id) { $(id).addEventListener("input", renderDef); });
    $("defMore").addEventListener("click", function () { showAll = !showAll; renderDef(); });
  }
  Promise.all([j("strength/data/strength.json"), j("strength/data/regime.json"), j("strength/data/categories_index.json"), j("strength/data/validation_summary.json"), j("strength/data/track_record.json")]).then(function (a) {
    D.s = a[0]; D.reg = a[1]; D.cat = a[2]; D.val = a[3]; D.tr = a[4];
    var m = D.s.meta;
    $("lede").innerHTML = "Every liquid token ranked on how it held up from BTC's closing top on <b>" + m.A0 + "</b>, across every leg down and every bounce since. Data to the <b>" + m.asof + "</b> UTC close · " + m.n_scored + " tokens scored · updated daily, full rescore weekly. Research, not financial advice.";
    var cats = {}; D.s.rows.forEach(function (r) { cats[r.primary_tag] = 1; (r.secondary_tags || "").split("|").forEach(function (t) { if (t) cats[t] = 1; }); });
    $("catSel").innerHTML += Object.keys(cats).sort().map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + "</option>"; }).join("");
    renderRegime(); renderDef(); renderScatter(); renderHeat(); renderNarr(); renderRecord(); renderMethod(); wire();
  }).catch(function (e) { $("lede").textContent = "Could not load data: " + e.message; });
})();

/* ===== v1.2 bottom statuses (live 5 Dec 2026) ===== */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function n0(x) { return Number(x).toLocaleString(); }
  function sg(x) { return (x > 0 ? "+" : "") + x; }
  function j(u) { return fetch(u + "?v=" + Date.now()).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }
  function chip(txt, cls) { return '<span class="st-chip ' + (cls || "") + '">' + esc(txt) + "</span>"; }
  if (!$("v12Grid")) return;
  Promise.all([j("strength/data/regime_v1_2.json"), j("strength/data/dispositions.json")]).then(function (a) {
    var R = a[0], DP = a[1], S = R.statuses, Dt = R.details;
    $("v12asof").textContent = (R.asof_note || ("Data to " + R.asof)) + " · BTC " + n0(R.btc_close) + " · updated " + R.generated;
    (function renderSummary() {
      var sm = R.page_summary, box = $("pageSummary"); if (!box || !sm) return;
      box.innerHTML =
        '<p class="st-sum-lead">' + esc(sm.headline) + "</p>" +
        "<p>" + esc(sm.statuses) + "</p>" +
        "<p><b>What would change this read.</b> " + esc(sm.would_change) + "</p>" +
        '<p class="muted small">' + esc(sm.confidence) + (sm.asof ? " · as of " + esc(sm.asof) : "") + "</p>";
    })();
    function vchip(name) { var v = DP[name]; if (!v) return ""; return v.verdict === "KEEP" ? chip("backtest: kept · lit at " + v.hits + "/3 bear lows · " + v.false_alarms + " false alarms", "ok") : chip("failed test · " + v.verdict.toLowerCase(), "warn"); }
    function tile(title, state, lit, sub, body, foot) { return '<div class="sig ' + (lit ? "lit" : "") + '"><div class="t">' + (lit ? "● " : "○ ") + esc(title) + ' <b class="mono">' + esc(state) + '</b></div><div class="s">' + sub + "</div>" + body + '<div class="s">' + foot + "</div></div>"; }
    var c = S.capitulation, rc = S.reclaim_20w, al = S.alt_rotation, pf = R.price_family, ab = Dt.absorption, tr = Dt.trend_repair_old;
    var capBody = c.components.map(function (x) { return '<div class="v small">' + (x.lit ? "● " : "○ ") + esc(x.k + " " + x.label) + '<br><span class="muted">' + esc(x.value) + "</span></div>"; }).join("");
    var h = R.hindsight_20w, hs = Object.keys(h).map(function (k) { return k + " " + sg(h[k].lead_days) + "d"; }).join(" · ");
    var rcBody = '<div class="v small">Last weekly close ' + n0(rc.last_weekly_close) + " (" + esc(rc.last_weekly_close_date) + ") vs 20W SMA " + n0(rc.sma20w_at_last_close) + '<br><span class="muted">' + sg(rc.dist_last_close_pct) + "% from the SMA at that close · price now needs " + sg(rc.dist_price_to_sma_pct) + "% to reach " + n0(rc.sma20w_now) + "</span></div>" +
      '<div class="v small">Drawdown low ' + n0(rc.drawdown_low_close) + " on " + esc(rc.drawdown_low_date) + " (" + rc.drawdown_pct + "% from the " + esc(rc.ath_date) + ' top)<br><span class="muted">first weekly reclaim since that low: ' + esc(rc.first_weekly_reclaim_since_low || "none yet") + " · a new low resets it</span></div>" +
      '<div class="v small">Confirmation: 2 closes above ' + (rc.two_closes_above ? "✓" : "✗") + " · 20W SMA rising " + (rc.sma_sloping_up ? "✓" : "✗") + " (" + sg(rc.sma_wow_pct) + "% w/w)</div>";
    var alBody = '<div class="v small">Beating BTC: 30d ' + al.R1_30 + "% · 90d " + al.R1_90 + "%</div>" + '<div class="v small">Equal-weight ALT/BTC vs 50D: ' + sg(al.R2_vs_sma50_pct) + "% · ex top-3 beating (30d): " + al.R3_ex_top3 + "%</div>" + '<div class="v small muted">BTC dominance ex-stables ' + esc(al.btc_dom_ex_stables) + "% · ETH/BTC " + esc(al.ethbtc) + (al.ethbtc_above50 ? " (above 50D)" : " (below 50D)") + "</div>";
    var pfBody = pf.items.map(function (x) { return '<div class="v small">' + (x.lit ? "● " : "○ ") + esc(x.label) + '<br><span class="muted">' + esc(x.value) + "</span></div>"; }).join("");
    $("v12Grid").innerHTML =
      tile("(a) Capitulation seen", c.on ? "ON" : "OFF", c.on, "since " + esc(c.since) + " · last capitulation day " + esc(c.last_capday), capBody, vchip("(a) Capitulation seen")) +
      tile("(b) 20W reclaim after the low", rc.confirmed ? "CONFIRMED" : "NOT CONFIRMED", rc.confirmed, "distance to reclaim · weekly close above the 20-week SMA after a drawdown low", rcBody, chip(rc.confirmed ? "confirmed: 2 weekly closes above + 20W SMA rising" : "not confirmed: needs 2 weekly closes above the 20W SMA and the SMA rising week over week", rc.confirmed ? "ok" : "warn") + " " + chip("backtest used hindsight on the low (post-low reclaim " + hs + "); the confirmation rule was added after the backtest, so it is judged on new data only", "y")) +
      tile("(c) Alt rotation", al.status, al.status !== "NONE", "BROAD / NARROW / NONE · " + al.universe_n + " alts · a description, not a signal", alBody, chip("BROAD did not predict alt outperformance in 2015–2022", "y")) +
      tile("(d) Price family", pf.on ? "ON" : "OFF", pf.on, "200W, Mayer and breadth count as one vote (2 of 3)", pfBody, vchip("Price family vote"));
    $("v12cb").innerHTML = "<b>Cost-basis lines</b>" + R.cost_basis.map(function (x) { return '<div class="small">' + esc(x.label) + ' <span class="mono">' + n0(x.value) + '</span> <span class="muted">(' + sg(x.pct_vs_price) + "% vs price)</span></div>"; }).join("") + '<p class="small muted">checkonchain public charts · as of ' + esc(R.asof) + "</p>";
    $("v12unlocks").innerHTML = "<b>Unlocks, next 30 days (largest vs market cap)</b>" + R.unlocks_30d.map(function (u) { return '<div class="small">' + esc(u.symbol) + ' <span class="mono">$' + (u.unlock30d_usd / 1e6).toFixed(1) + "m</span>" + (u.pct_mcap != null ? ' <span class="muted">(' + u.pct_mcap.toFixed(2) + "% of mcap)</span>" : "") + "</div>"; }).join("") + '<p class="small muted">DefiLlama emissions (free dataset), mapped tokens only</p>';
    $("v12claims").innerHTML = "<b>Macro claims checked</b>" + R.claims.map(function (x) { return '<div class="small">' + (x.status.indexOf("VERIFIED") === 0 ? '<span class="up">✓</span> ' : '<span class="muted">±</span> ') + esc(x.claim) + ' <span class="muted">· ' + esc(x.status) + " · " + esc(x.source) + "</span></div>"; }).join("");
    var dv = R.derivatives, vo = R.vol;
    var cards = [
      ["Perp OI (BTC terms)", n0(dv.oi_btc_total) + " BTC · " + dv.oi_pct_of_supply + "% of supply", dv.venues.map(function (v) { return v.venue + " " + n0(v.oi_btc); }).join(" · ")],
      ["OI-weighted funding (8h)", dv.funding_oiw_8h_pct + "%", dv.venues.map(function (v) { return v.venue + " " + v.funding_8h_pct + "%"; }).join(" · ") + " (HL hourly ×8)"],
      ["CME basis (approx.)", dv.cme_basis.basis_pct + "% · " + dv.cme_basis.ann_pct + "% ann.", dv.cme_basis.note],
      ["CFTC leveraged funds net", n0(dv.cftc_lev_funds.net) + " contracts · " + dv.cftc_lev_funds.pct_156w + "th pct (3y)", dv.cftc_lev_funds.source + " · " + dv.cftc_lev_funds.asof],
      ["Deribit DVOL", vo.dvol + " · " + vo.dvol_pct_365d + "th pct (1y)", "as of " + vo.dvol_asof],
      ["25d skew (~30d)", vo.skew_25d + " vol pts (puts over calls)", vo.skew_note + " · expiry " + vo.skew_expiry]
    ].concat(R.macro.map(function (m) { return [m.label, m.display, (m.asof ? m.asof + " · " : "") + (m.source || "") + (m.note ? " · " + m.note : "")]; }));
    $("v12macro").innerHTML = cards.map(function (x) { return '<div class="mac"><div class="t">' + esc(x[0]) + '</div><div class="v">' + esc(x[1]) + '</div><div class="n">' + esc(x[2]) + "</div></div>"; }).join("");
    // Details
    var pp = R.paper_v1_2_1;
    $("v12det").innerHTML =
      '<div class="small"><b>Absorption seen</b> ' + chip("failed test", "warn") + " " + (ab.on ? chip("ON", "ok") : chip("OFF")) + '<br><span class="muted">' + esc(ab.rule) + ". SOPR 7d mean " + ab.sopr7 + ", days at or above 1 in a row: " + ab.streak_ge1 + "/7. " + esc(DP["(b) Absorption seen"].verdict.toLowerCase()) + ". It re-arms on bear-market rallies and fires no earlier than the plain 20W check.</span></div>" +
      '<div class="small mt"><b>Trend repair (STH cost basis + support band + 365D)</b> ' + chip("failed test", "warn") + " " + (tr.on ? chip("ON", "ok") : chip("OFF")) + '<br><span class="muted">' + tr.checks.map(function (x) { return (x.lit ? "● " : "○ ") + esc(x.label) + ": " + esc(x.value) + (x.lit ? "" : " (needs +" + x.gap_pct + "%)"); }).join(" · ") + ". " + esc(DP["(c) Trend repair"].verdict.toLowerCase()) + ". Replaced by the 20W reclaim check above.</span></div>" +
      '<div class="small mt"><b>Paper test · v1.2.1 stricter capitulation</b> ' + chip("paper only", "y") + " " + (pp.on ? chip("would be ON", "ok") : chip("would be OFF")) + '<br><span class="muted">' + esc(pp.rule) + ". Logged daily from " + esc(pp.started) + "; judged on new data only (" + pp.log_rows + " day(s) logged). The earlier history was seen before the rule was chosen, so it is not evidence.</span></div>" +
      '<div class="small mt"><b>v1.0 count</b> <span class="muted">' + R.v1_0_count.lit + " of " + R.v1_0_count.available + " lit (" + esc(R.v1_0_count.stage) + "). Kept for comparison; it counted 200W, Mayer and breadth as three separate votes.</span></div>";
    var rows = Object.keys(DP).map(function (k) { var v = DP[k]; return "<tr><td>" + esc(k) + '</td><td class="mono">' + v.hits + "/3</td><td class=\"mono\">" + v.false_alarms + "</td><td>" + (v.verdict === "KEEP" ? '<span class="up">kept</span>' : '<span class="down">' + esc(v.verdict.toLowerCase()) + "</span>") + "</td></tr>"; }).join("");
    $("v12bt").innerHTML = '<div class="st-table-wrap"><table class="st-table"><thead><tr><th>Status / indicator</th><th>Lit at bear lows</th><th>False alarms 2013–26</th><th>Verdict (frozen rule)</th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
      '<p class="small muted">Lows: ' + Object.keys(R.backtest_lows).map(function (k) { return k + " " + R.backtest_lows[k]; }).join(" · ") + ' (2020* = stress case). 3 bear lows is a tiny sample: LOW confidence. "20W reclaim" is the same check as the "BASELINE" row but scored after the low using hindsight on where the low was (+159d, +100d, +68d, +53d for 2015, 2018, 2022, 2020*); live it only knows the lowest close so far.</p>';
  }).catch(function (e) { $("v12asof").textContent = "Could not load v1.2 data: " + e.message; });
})();

/* Big holder flows strip (live). ETF + old-coin only; treasury stays in preview. */
(function () {
  var root = document.getElementById("flowsGrid"); if (!root) return;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function cssVar(n, fb) { var v = getComputedStyle(document.documentElement).getPropertyValue(n).trim(); return v && v.indexOf("var(") !== 0 ? v : fb; }
  function m(v, d) { if (v == null) return "–"; var a = Math.abs(v), s = a >= 1000 ? (a / 1000).toFixed(a >= 10000 ? 0 : 1) + "bn" : a.toFixed(d == null ? 0 : d) + "m"; return (v < 0 ? "−" : "+") + "$" + s; }
  function n0(v) { return v == null ? "–" : Math.round(v).toLocaleString("en-GB"); }
  function ddmm(s) { var d = new Date(s + "T00:00:00Z"); return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }); }
  function bars(vals, ext) {
    var up = cssVar("--wsa-up", "#34D399"), dn = cssVar("--wsa-down", "#F0605D"), ac = cssVar("--wsa-accent", "#E3B341");
    var W = 300, H = 64, mx = Math.max.apply(null, vals.map(Math.abs)) || 1, bw = W / vals.length, g = "";
    vals.forEach(function (v, i) { var h = Math.abs(v) / mx * (H / 2 - 2), y = v >= 0 ? H / 2 - h : H / 2; g += '<rect x="' + (i * bw + 0.5).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (bw - 1).toFixed(1) + '" height="' + Math.max(h, 0.8).toFixed(1) + '" rx="1" fill="' + (ext[i] ? ac : v >= 0 ? up : dn) + '" opacity="' + (ext[i] ? 1 : 0.75) + '"/>'; });
    return '<svg class="fl-chart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Daily ETF net flow, last 60 trading days; gold = extreme outflow days"><line x1="0" x2="' + W + '" y1="' + H / 2 + '" y2="' + H / 2 + '" stroke="currentColor" stroke-opacity="0.25" stroke-width="1"/>' + g + "</svg>";
  }
  function etfBlock(t) {
    var cls = t.last_flow < 0 ? "fl-dn" : "fl-upc", set = {};
    (t.extreme_days_90d || []).forEach(function (e) { set[e.date] = 1; });
    return '<div class="fl-sec"><h4>' + esc(t.label) + '</h4><div class="fl-big ' + cls + '">' + m(t.last_flow, 1) + "<small>" + ddmm(t.last_date) + (t.extreme_last ? ' · <b class="fl-warn">extreme outflow day</b>' : "") + "</small></div>" +
      bars(t.series60, t.series60_dates.map(function (d) { return !!set[d]; })) +
      '<div class="fl-row"><span>7-day sum (⚑ = bottom 5%)</span><b class="' + (t.sum7 < 0 ? "fl-dn" : "fl-upc") + '">' + m(t.sum7, 0) + (t.sum7_extreme ? " ⚑" : "") + "</b></div>" +
      '<div class="fl-row"><span>30-day sum</span><b>' + m(t.sum30, 0) + "</b></div>" +
      '<div class="fl-row"><span>Extreme-day cut (bottom 5%, trailing year)</span><b>' + m(t.q05, 0) + "</b></div>" +
      '<div class="fl-row"><span>Extreme days, last 90</span><b>' + t.extreme_days_90d.length + "</b></div>" +
      '<div class="fl-row"><span>Outflow streak</span><b>' + t.streak_down_days + (t.streak_down_days === 1 ? " day" : " days") + "</b></div></div>";
  }
  function tag(c) {
    var map = { likely_sale: ["likely sale", "sale"], exchange_deposit: ["exchange deposit", "dep"], custody_move: ["custody move", "cust"], exchange_route: ["exchange route", "dep"], unclear_custody_or_venue: ["unclear", "unk"] };
    var x = map[c] || [c, "unk"]; return '<span class="fl-tag ' + x[1] + '">' + x[0] + "</span>";
  }
  function evRow(e) {
    var amt = e.usd_m ? esc(e.amount_text) + " (~$" + (e.usd_m >= 1000 ? (e.usd_m / 1000).toFixed(1) + "bn" : Math.round(e.usd_m) + "m") + ")" : esc(e.amount_text);
    var src = e.source ? ' · <a href="' + esc(e.source) + '" target="_blank" rel="noopener">source</a>' : " · " + esc(e.source_label || "Kairos Research");
    return '<div class="fl-ev"><div class="t"><span class="d">' + ddmm(e.date) + "</span><b>" + esc(e.entity) + "</b>" + tag(e["class"]) + "</div><div>" + amt + " → " + esc(e.destination) + '</div><div class="n">' + esc(e.note) + src + "</div></div>";
  }
  function src(s, extra) { return '<div class="fl-src">Source: ' + (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.name) + "</a>" : esc(s.name)) + " · fetched " + esc((s.fetched || "").replace("T", " ").slice(0, 16)) + " UTC" + (extra || "") + ". " + esc(s.note) + "</div>"; }
  function render(d) {
    var b = d.etf.btc, e = d.etf.eth, t = d.etf.test;
    var h = '<div class="fl-tile"><h3>Spot ETF flows</h3><p class="fl-sub">Daily net flow, US spot funds. Gold bars are extreme outflow days (bottom 5% of the trailing year).</p>' + etfBlock(b) + etfBlock(e) +
      '<div class="fl-test"><b>Tested (BTC fund, 7-day horizon):</b> a single extreme day, n=' + t.day_n_indep + " independent events, excess return " + (t.day_excess7 > 0 ? "+" : "") + t.day_excess7 + "% (p=" + t.day_p7 + "): <b>" + esc(t.day_verdict) + "</b>. A 7-day-sum extreme looks like continuation lower (" + t.sum_excess7 + "%, p=" + t.sum_p7 + ") but only n=" + t.sum_n_indep + ": <b>no verdict, paper-logged</b>. Confidence: low (US spot BTC ETFs exist since Jan 2024).</div>" +
      '<div class="fl-gap">Gap: ETH funds only since Jul 2024; Solana and XRP funds are not included.</div>' + src(d.etf.source, " · latest row " + ddmm(b.last_date)) + "</div>";
    var oc = d.oldcoin, days = oc.days.slice(-7), l = oc.days[oc.days.length - 1], part = oc.today_partial;
    var strip = days.map(function (x) { return '<div class="fl-row"><span>' + ddmm(x.date) + "</span><b>" + n0(x.old8) + " BTC" + (x.old15 > 100 ? ' <span class="fl-warn">(' + n0(x.old15) + " from 15y+)</span>" : "") + "</b></div>"; }).join("");
    var todayLine = (part && part.date !== l.date) ? '<div class="fl-row"><span>' + ddmm(part.date) + " (so far today, day not closed)</span><b class=\"fl-warn\">" + n0(part.old8) + " BTC</b></div>" : "";
    var cross = (oc.cross || []).slice(-3).map(function (x) { return "<tr><td>" + ddmm(x.date) + "</td><td>" + n0(x.ours_7y) + "</td><td>" + n0(x.glassnode_5y) + "</td></tr>"; }).join("");
    h += '<div class="fl-tile"><h3>Old-coin moves</h3><p class="fl-sub">Bitcoin last moved 8+ years ago (before 2019) that woke up.</p>' +
      '<div class="fl-big ' + (oc.pct_rank_last >= 99 ? "fl-warn" : "") + '">' + n0(l.old8) + " BTC<small>" + ddmm(l.date) + " · top " + Math.max(1, 100 - oc.pct_rank_last) + "% of days since 2019</small></div>" +
      '<div class="fl-sec"><h4>Last 7 full days, BTC revived (8y+)</h4>' + strip + todayLine + "</div>" +
      '<div class="fl-note"><b>Labels are Kairos Research\'s reading, not ours.</b> ' + esc(oc.labels_note || "Where a move is labelled custody move or exchange route, that reading is Kairos Research's.") + "</div>" +
      '<div class="fl-sec"><h4>Labelled moves (Kairos Research)</h4>' + (oc.events || []).map(evRow).join("") + "</div>" +
      '<details class="fl-d"><summary>Cross-check vs Glassnode free tier</summary><table class="fl-mini"><tr><th>Day</th><th>Ours 7y+</th><th>Glassnode 5y+</th></tr>' + cross + '</table><div class="fl-src">Different age cut-offs, so Glassnode runs higher; same shape. Glassnode free = last 30 days only.</div></details>' +
      '<div class="fl-test"><b>Tested:</b> any day with 1,000+ BTC of 8y+ coins moving (n=' + oc.test.n_indep + " independent days since 2019): 3-day BTC excess " + (oc.test.excess3 > 0 ? "+" : "") + oc.test.excess3 + "% (p=" + oc.test.p3 + "): <b>" + esc(oc.test.verdict) + "</b>. Deposit vs custody split: <b>no verdict</b> (" + esc((oc.test.split_note || "").replace(/^[^;]*; /, "")) + ").</div>" +
      '<div class="fl-gap">Gap: no free destination labels. The amounts are automated; “custody move” vs “exchange route” appear only where Kairos Research posted a reading.</div>' + src(oc.source, "") + "</div>";
    root.innerHTML = h;
    var a = document.getElementById("flowsAsOf"); if (a) a.textContent = "Built " + d.generated;
  }
  fetch("strength/data/flows.json?v=" + Date.now()).then(function (r) {
    if (r.ok) return r.json();
    return fetch("data/flows.json?v=" + Date.now()).then(function (r2) { if (!r2.ok) throw new Error("flows.json"); return r2.json(); });
  }).then(render).catch(function () { root.innerHTML = '<div class="card">Flows data not available.</div>'; });
})();
