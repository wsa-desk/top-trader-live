/* "At a glance" strip (separate module). Reads glance.json (built on the box from public data in the 5-min / hourly pipeline)
   and renders #atGlance at the top of Summary: smart-money compass, desk scorecard, whale style map, rules vs R, lessons, heatmap.
   Desk and Grok $200 bot data only: nothing about any personal account is in glance.json. Inline SVG, no libraries. */
(function () {
  "use strict";
  const BASE = new URL("./", location.href).pathname;
  const DATA = (window.TTL_DATA && window.TTL_DATA.length ? window.TTL_DATA : []).concat([BASE]);
  const GOLD = "#E6EDF3", UP = "#34D399", BUR = "#F0605D", BUR2 = "#F58885", CY = "#8B9AAB", IVORY = "#E6EDF3", GREY = "#8B9AAB", LINE = "#1E252E";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uk = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const ukD = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short" });
  const R = (x, d = 2) => x == null ? "–" : (x > 0 ? "+" : "") + Number(x).toFixed(d) + "R";
  const cls = (x) => x == null || Math.abs(x) < 1e-9 ? "N" : x > 0 ? "L" : "S";
  const usd = (x) => { const a = Math.abs(x); return (x < 0 ? "-" : "") + "$" + (a >= 1e9 ? (a / 1e9).toFixed(1) + "B" : a >= 1e6 ? (a / 1e6).toFixed(1) + "M" : a >= 1e3 ? Math.round(a / 1e3) + "k" : Math.round(a)); };
  const coinName = (c) => String(c || "").replace(/^xyz:/, "");
  let G = null, walletStatus = null;

  async function getData(name) {
    if (window.TTLData) return window.TTLData.get(name);
    for (const base of DATA) {
      try {
        const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 9000);
        const r = await fetch(base + name + "?t=" + Math.floor(Date.now() / 60000), { cache: "no-store", signal: ctl.signal }); clearTimeout(tm);
        if (r.ok) return await r.json();
      } catch { /* next */ }
    }
    return null;
  }
  function mounts() {
    const found = [...document.querySelectorAll("#atGlance, [data-glance]")];
    const uniq = [];
    found.forEach((el) => { if (!uniq.includes(el)) uniq.push(el); });
    return uniq;
  }
  function wanted(el) {
    const raw = (el.getAttribute("data-glance") || "").trim();
    if (!raw) return null; // all sections
    return raw.split(",").map((s) => s.trim()).filter(Boolean);
  }
  const box = (id, title, note, body, foot) => `<div class="ag-box" id="${id}"><div class="ag-h"><h3>${title}</h3>${note ? `<span class="note">${note}</span>` : ""}</div><div class="ag-body">${body}</div>${foot ? `<div class="ag-foot">${foot}</div>` : ""}</div>`;

  /* ---------- 1. compass ---------- */
  /* 2 Dec (s1): dial in the daily-compass style. 0 = crowded long (left, green) .. 100 = crowded short (right, orange).
     Five colour bands, yellow needle = share of open notional, grey tick = grade-weighted vote. */
  const BANDS = ["#34D399", "#8EE6A6", "#D8CF8C", "#FFB066", "#F0605D"];
  function shortPct(v) { return v == null ? null : Math.round((1 - v) / 2 * 100); }
  function dial(score, tick, big) {
    const W = 160, H = 92, cx = 80, cy = 82, r = big ? 62 : 60, sw = big ? 16 : 14;
    const pt = (sc, rr) => { const a = Math.PI * (1 - sc / 100); return [cx + rr * Math.cos(a), cy - rr * Math.sin(a)]; };
    let s = "";
    BANDS.forEach((col, i) => { const g = 1.2, [x0, y0] = pt(i * 20 + (i ? g : 0), r), [x1, y1] = pt((i + 1) * 20 - (i < 4 ? g : 0), r);
      s += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="${col}" stroke-width="${sw}" fill="none" stroke-linecap="butt"/>`; });
    if (tick != null) { const [a, b] = pt(tick, r - sw / 2 - 3), [x, y] = pt(tick, r + sw / 2 + 3); s += `<line x1="${a.toFixed(1)}" y1="${b.toFixed(1)}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#C9D3DE" stroke-width="2.5"><title>grade-weighted vote ${tick} short</title></line>`; }
    if (score != null) { const [x, y] = pt(score, r - 4); s += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#E3B341" stroke-width="3" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="6" fill="#E3B341"/>`; }
    return s;
  }
  function gauge(c) {
    const s = dial(shortPct(c.size), c.count == null ? null : shortPct(c.count), false);
    return `<svg viewBox="0 0 160 92" role="img" aria-label="${esc(coinName(c.coin))} lean dial">${s}</svg>`;
  }
  function compass() {
    const C = (G.compass || {}).coins || [];
    if (!C.length) {
      const st = (typeof window !== "undefined" && window.TTL && window.TTL.walletPanelMode) ? window.TTL.walletPanelMode(walletStatus, false) : "quiet";
      const empty = (st === "delayed" && window.TTL.delayedEmptyHtml) ? window.TTL.delayedEmptyHtml("compass", walletStatus) : `<div class="ag-ph">No graded positions read yet.</div>`;
      return box("agCompass", "Positioning compass", "", empty);
    }
    const card = (c) => {
      const v = c.size, side = v == null ? "N" : v > 0.02 ? "L" : v < -0.02 ? "S" : "N";
      const pct = v == null ? "–" : Math.round(((1 + Math.abs(v)) / 2) * 100) + "% " + (side === "L" ? "LONG" : side === "S" ? "SHORT" : "FLAT");
      const tot = c.ntlL + c.ntlS;
      /* 30 Nov: 24-hour change from stored reads (a board read 23-26h old, or the per-build log): lean in points, held notional in %. */
      let d24 = `<div class="sh N d24c">24h: building history</div>`;
      if (c.d24) {
        const p = c.d24.pts, k = Math.abs(p) < 0.5 ? "N" : p > 0 ? "L" : "S", n = c.d24.ntl;
        const lean = k === "N" ? "lean unchanged" : `${k === "L" ? "▲" : "▼"} ${Math.abs(p) < 9.5 ? Math.abs(p).toFixed(1) : Math.round(Math.abs(p))} pts toward ${k === "L" ? "long" : "short"}`;
        const held = n == null ? "" : ` · held <span class="${Math.abs(n) < 0.05 ? "" : n > 0 ? "up" : "down"}">${Math.abs(n) < 0.05 ? "flat" : (n > 0 ? "▲ +" : "▼ −") + Math.abs(n).toFixed(1) + "%"}</span>`;
        d24 = `<div class="sh ${k} d24c" title="change vs the stored read of ${esc(uk.format(new Date(c.d24.from)))} UK">24h: ${lean}${held}</div>`;
      }
      let sh = `<div class="sh N">7-day shift: building history</div>`;
      if (c.shift != null && c.shiftFrom) {
        const d = c.shift, k = Math.abs(d) < 0.02 ? "N" : d > 0 ? "L" : "S", arrow = k === "N" ? "→" : d > 0 ? "▲" : "▼";
        const span = c.shiftDays >= 7 ? "7d" : `since ${ukD.format(new Date(c.shiftFrom + "T12:00:00Z"))}`;
        sh = `<div class="sh ${k}" title="change in size lean vs ${esc(c.shiftFrom)}">${span === "7d" ? "7d" : span.replace(/^since/, "Since")}: ${arrow} ${k === "N" ? "unchanged" : Math.round(Math.abs(d) * 50) + " pts " + (d > 0 ? "toward long" : "toward short")}</div>`;
      }
      const tag = (c.major || c.row === 1) ? "major" : "non-major";
      const sc = shortPct(v);
      let pp = `<div class="pp N">24h: new</div>`;
      if (c.d24) { const d = -Math.round(c.d24.pts); pp = `<div class="pp ${d === 0 ? "N" : d > 0 ? "S" : "L"}" title="change in short share over 24h">${d === 0 ? "unch 0pp" : (d > 0 ? "▲" : "▼") + Math.abs(d) + "pp"} <small>24h</small></div>`; }
      return `<div class="ag-g"><div class="c">${esc(coinName(c.coin))}<small>${tag}</small></div>${gauge(c)}
        <div class="sc">${sc == null ? "–" : sc}</div>${pp}
        <div class="v ${side}">${pct}</div><div class="s">by size · ${usd(tot)} held</div>
        <div class="s"><span style="color:${CY}">┃</span> ${c.nl} long / ${c.ns} short wallets${c.topShare != null ? " · largest " + c.topShare + "%" : ""}</div>${d24}${sh}</div>`;
    };
    const row1 = C.filter((c) => c.major || c.row === 1);
    const row2 = C.filter((c) => !(c.major || c.row === 1));
    const group = (label, list, hint) => !list.length ? "" : `<div class="ag-compass-group"><div class="ag-compass-lab">${esc(label)}${hint ? `<span>${esc(hint)}</span>` : ""}</div><div class="ag-compass-row">${list.map(card).join("")}</div></div>`;
    const tL = C.reduce((a, c) => a + (c.ntlL || 0), 0), tS = C.reduce((a, c) => a + (c.ntlS || 0), 0);
    const hs = tL + tS > 0 ? Math.round(tS / (tL + tS) * 100) : null;
    const hero = hs == null ? "" : `<div class="ag-hero"><svg viewBox="0 0 160 92" role="img" aria-label="Whale compass dial">${dial(hs, null, true)}<text x="18" y="91" font-size="9" fill="#34D399" font-family="Inter",system-ui,sans-serif">LONG</text><text x="142" y="91" font-size="9" fill="#F0605D" text-anchor="end" font-family="Inter",system-ui,sans-serif">SHORT</text></svg>
      <div class="ag-hero-t"><div class="ag-hero-k">Whale compass</div><div class="ag-hero-v"><b>${hs}</b><span>${hs >= 50 ? "short" : "long"}</span></div>
      <div class="ag-hero-s">${hs}% short · ${100 - hs}% long by size · ${usd(tL + tS)} held across the ${C.length} coins below</div></div></div>`;
    const body = hero + `<div class="ag-compass">${group("Row 1 · Majors", row1.length ? row1 : C)}${group("Row 2 · Non-majors", row1.length ? row2 : [], "Top 4 by notional, 5+ wallets")}</div>`;
    return box("agCompass", "Positioning compass", "0 = crowded long · 100 = crowded short · needle = share of open notional · grey tick = grade-weighted vote", body, "Positioning, not a signal: it shows where the graded book sits, and one large wallet can move a needle on its own (largest single share shown on Desk).");
  }

  /* ---------- 2. scorecard chart ---------- */
  const SCOL = { majority: "#E6EDF3", trend4h: "#8B9AAB", edge: "#8B9AAB", copy: "#AEB6BF", aplus: "#C5CDD6", replay: "#8B9AAB" };
  function lineChart(el, series, w) {
    const all = series.flatMap((s) => s.pts);
    if (!all.length) return `<div class="ag-ph">No resolved calls yet.</div>`;
    const H = 210, pl = 36, pr = 10, pt = 10, pb = 22;
    let t0 = Math.min(...all.map((p) => p[0])), t1 = Math.max(...all.map((p) => p[0]), Date.now());
    if (t1 - t0 < 864e5) t0 = t1 - 864e5;
    let y0 = Math.min(0, ...all.map((p) => p[1])), y1 = Math.max(0, ...all.map((p) => p[1])); const pad = Math.max(0.5, (y1 - y0) * 0.1); y0 -= pad; y1 += pad;
    const X = (t) => pl + (t - t0) / (t1 - t0) * (w - pl - pr), Y = (v) => pt + (y1 - v) / (y1 - y0) * (H - pt - pb);
    let s = "";
    const step = (y1 - y0) > 20 ? 10 : (y1 - y0) > 8 ? 4 : (y1 - y0) > 4 ? 2 : 1;
    for (let v = Math.ceil(y0 / step) * step; v <= y1; v += step) s += `<line x1="${pl}" x2="${w - pr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="${v === 0 ? "#3a4250" : LINE}" stroke-width="1"/><text x="${pl - 4}" y="${(Y(v) + 3).toFixed(1)}" text-anchor="end">${v > 0 ? "+" : ""}${v}R</text>`;
    const days = (t1 - t0) / 864e5, nt = Math.min(6, Math.max(2, Math.floor(w / 110)));
    for (let i = 0; i <= nt; i++) { const t = t0 + (t1 - t0) * i / nt; s += `<text x="${X(t).toFixed(1)}" y="${H - 6}" text-anchor="${i === 0 ? "start" : i === nt ? "end" : "middle"}">${days > 2 ? ukD.format(new Date(t)) : uk.format(new Date(t)).replace(/^\d+ \w+,? /, "")}</text>`; }
    for (const se of series) {
      if (!se.pts.length) continue;
      const pts = [[se.pts[0][0], 0], ...se.pts]; let d = `M${X(pts[0][0]).toFixed(1)} ${Y(0).toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) d += ` H${X(pts[i][0]).toFixed(1)} V${Y(pts[i][1]).toFixed(1)}`;
      d += ` H${X(t1).toFixed(1)}`;
      s += `<path d="${d}" fill="none" stroke="${se.col}" stroke-width="1.2" ${se.replay ? 'stroke-dasharray="4 4" opacity=".7"' : ""}/>`;
      const last = se.pts[se.pts.length - 1]; const endCol = last[1] > 0 ? UP : last[1] < 0 ? BUR : se.col; s += `<circle cx="${X(last[0]).toFixed(1)}" cy="${Y(last[1]).toFixed(1)}" r="2.5" fill="${endCol}"><title>${esc(se.label)}: ${R(last[1], 1)} after ${se.pts.length}</title></circle>`;
    }
    return `<svg class="ag-chart" viewBox="0 0 ${w} ${H}" width="${w}" height="${H}">${s}</svg>`;
  }
  function scorecard(w) {
    const S = (G.score || {}).series || {}; const order = ["majority", "trend4h", "edge", "copy", "aplus", "replay"];
    const ser = order.filter((k) => S[k]).map((k) => ({ key: k, ...S[k], col: SCOL[k] }));
    const live = ser.filter((s) => !s.replay), rep = ser.find((s) => s.replay);
    const leg = live.map((s) => `<span class="${s.n ? "" : "muted"}"><i style="background:${s.col}"></i>${esc(s.label)} · ${s.n ? `${R(s.totR, 1)} (${s.n})` : "none resolved yet"}</span>`).join("");
    const repTxt = rep && rep.n ? ` For scale: the 90-day replay of the majority rule made ${R(rep.totR, 1)} over ${rep.n} calls (not drawn).` : "";
    return `<div class="ag-box" id="agScore">
      <div class="ag-style-head">
        <p class="ag-eye">Desk record · live calls</p>
        <h3>Cumulative net R</h3>
        <p class="ag-subline">Each series is net of a flat 0.12% cost, with a +2R target, a −1R stop and a seven-day timeout. Open calls are not counted.</p>
      </div>
      <div class="ag-chart-frame">${lineChart(null, live, w)}</div>
      <div class="ag-leg">${leg}</div>
      <p class="ag-foot">Samples under 30 resolved calls are not a basis for promotion or a cut.${esc(repTxt)}</p>
    </div>`;
  }

  /* ---------- 3. style map (grouped table, Apollo rhythm) ---------- */
  const STYLE_ORDER = [
    { key: "position", eye: "Position", hold: "Median hold longer than seven days" },
    { key: "swing", eye: "Swing", hold: "Median hold of one to seven days" },
    { key: "mixed", eye: "Mixed", hold: "A book that sits in more than one holding habit" },
    { key: "scalper", eye: "Scalper", hold: "Median hold under 24 hours" },
    { key: "daily-flow", eye: "Daily flow", hold: "Intraday to daily flow" }
  ];
  function styleName(raw) {
    const s = String(raw || "");
    if (!s || /^whale_?0x/i.test(s) || /^0x[0-9a-f]/i.test(s)) {
      const short = s.replace(/^whale_/, "").slice(0, 6);
      return short ? "Wallet " + short : "Wallet";
    }
    return s;
  }
  function holdLabel(h) {
    h = Number(h);
    if (!Number.isFinite(h)) return "—";
    if (h >= 48) return (h / 24).toFixed(1).replace(/\.0$/, "") + "d";
    return h.toFixed(1).replace(/\.0$/, "") + "h";
  }
  function styleMap(w) {
    const st = G.styles || {};
    const generated = st.generated || "";
    if (!st.ready || !(st.pts || []).length) {
      return `<div class="ag-box ag-style-box" id="agStyle">
        <div class="ag-style-head">
          <p class="ag-eye">Graded wallets</p>
          <h3>How they typically hold</h3>
          <p class="ag-subline">Profiles appear here once a 90-day sample of public fills is ready.</p>
        </div>
        <div class="ag-ph">${st.ready ? "No profiles to show yet." : esc(st.note || "Wallet profiling is still running.")}</div>
      </div>`;
    }
    const P = st.pts;
    const scatter = styleScatter(P);
    const groups = {};
    for (const row of P) {
      const k = String(row.style || row.styleRaw || "mixed").toLowerCase();
      (groups[k] || (groups[k] = [])).push(row);
    }
    const used = STYLE_ORDER.filter((g) => (groups[g.key] || []).length);
    for (const k of Object.keys(groups)) if (!used.some((g) => g.key === k)) used.push({ key: k, eye: k, hold: "" });
    let body = "";
    let n = 0;
    for (const gdef of used) {
      n += 1;
      const rows = (groups[gdef.key] || []).slice().sort((a, b) => Math.abs(b.pnl) - Math.abs(a.pnl));
      const tr = rows.map((p) => {
        const cls = p.pnl > 0 ? "pos" : p.pnl < 0 ? "neg" : "";
        const tip = styleName(p.w) + (p.tier ? " · " + p.tier : "") + " · median hold " + holdLabel(p.holdH) + " · win " + p.win + "% · 90-day PnL " + usd(p.pnl) + (p.closes != null ? " · " + p.closes + " closes" : "");
        return `<tr title="${esc(tip)}">
          <td class="name">${esc(styleName(p.w))}${p.tier ? `<span class="tier">${esc(p.tier)}</span>` : ""}</td>
          <td class="num">${esc(holdLabel(p.holdH))}</td>
          <td class="num">${esc(String(p.win)) + "%"}</td>
          <td class="num ${cls}">${esc(usd(p.pnl))}</td>
          <td class="num hide-m">${p.closes != null ? esc(String(p.closes)) : "—"}</td>
        </tr>`;
      }).join("");
      body += `<section class="ag-style-group">
        <p class="ag-eye">${String(n).padStart(2, "0")} · ${esc(gdef.eye)} · ${rows.length} wallet${rows.length === 1 ? "" : "s"}${gdef.hold ? " · " + esc(gdef.hold) : ""}</p>
        <div class="tbl-wrap"><table class="ag-style-t">
          <thead><tr><th>Wallet</th><th class="num">Hold</th><th class="num">Win rate</th><th class="num">90-day PnL</th><th class="num hide-m">Closes</th></tr></thead>
          <tbody>${tr}</tbody>
        </table></div>
      </section>`;
    }
    const pair = `<div class="ag-pair">
      <div><p class="ag-eye">What this shows</p><p>Each wallet is grouped by the median hold time of its closed trades over up to 90 days of public Hyperliquid fills. Win rate and 90-day PnL describe that sample, including books that lost money in the period.</p></div>
      <div><p class="ag-eye">How to read it</p><p>Use the groups to see whether a book typically scales in and out within a day, swings for a few days, or holds for weeks. The figures are a recent sample of closed trades, and they do not say what to copy or how large to trade.</p></div>
    </div>`;
    const asof = generated ? "Profiled " + esc(generated) + " UK" : "";
    return `<div class="ag-box ag-style-box" id="agStyle">
      <div class="ag-style-head">
        <p class="ag-eye">Graded wallets · ${P.length} books${asof ? " · " + asof : ""}</p>
        <h3>How they typically hold</h3>
        <p class="ag-subline">Grouped by typical hold time. Win rate and 90-day PnL sit beside each name so the recent sample is easy to scan.</p>
      </div>
      ${scatter}${body}${pair}
    </div>`;
  }
  /* Round 4: hold time against win rate, restored from the first site. Filled green = 90-day profit, hollow orange = 90-day loss,
     bubble area = size of the 90-day result. A description of a recent sample, not a ranking or a signal. */
  function scatterSvg(P, w, H, cls) {
    const pl = 40, pr = 12, pt = 12, pb = 28;
    const lx0 = Math.log10(0.5), lx1 = Math.log10(3000);
    const X = (h) => pl + (Math.log10(Math.max(0.5, Math.min(3000, h || 0.5))) - lx0) / (lx1 - lx0) * (w - pl - pr);
    const Y = (v) => pt + (100 - v) / 100 * (H - pt - pb);
    const mx = Math.max(...P.map((p) => Math.abs(p.pnl || 0)), 1), rad = (p) => 4 + 12 * Math.sqrt(Math.abs(p.pnl || 0) / mx);
    let s = "";
    for (const v of [25, 50, 75, 100]) s += `<line x1="${pl}" x2="${w - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v === 50 ? "#2A3340" : LINE}"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${v}%</text>`;
    for (const [h, l] of [[1, "1h"], [24, "1d"], [168, "1w"], [720, "1mo"]]) s += `<line x1="${X(h)}" x2="${X(h)}" y1="${pt}" y2="${H - pb}" stroke="${LINE}" stroke-dasharray="2 4"/><text x="${X(h)}" y="${H - 8}" text-anchor="middle">${l}</text>`;
    for (const p of [...P].sort((a, b) => Math.abs(b.pnl || 0) - Math.abs(a.pnl || 0))) {
      const win = p.pnl > 0, x = X(p.holdH), y = Y(p.win), r = rad(p);
      const tip = styleName(p.w) + (p.tier ? " (" + p.tier + ")" : "") + " · median hold " + holdLabel(p.holdH) + " · win " + p.win + "% · 90-day result " + usd(p.pnl);
      s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${win ? UP : "none"}" fill-opacity="${win ? ".22" : "0"}" stroke="${win ? UP : BUR}" stroke-width="1.5"><title>${esc(tip)}</title></circle>`;
    }
    return `<svg class="ag-chart ${cls}" viewBox="0 0 ${w} ${H}" width="${w}" height="${H}" style="max-width:100%;height:auto" role="img" aria-label="Scatter of ${P.length} graded wallets by median hold time and win rate">${s}</svg>`;
  }
  function styleScatter(P) {
    return `<figure class="ag-scatter"><figcaption><span class="ag-eye">Hold time against win rate · ${P.length} wallets</span>
      <span class="lg"><i class="dot" style="background:rgba(52,211,153,.4);border:1.5px solid ${UP}"></i>90-day profit</span><span class="lg"><i class="dot" style="border:1.5px solid ${BUR}"></i>90-day loss</span><span class="lg">bubble size = size of the 90-day result</span></figcaption>
      ${scatterSvg(P, 880, 260, "sc-d")}${scatterSvg(P, 300, 280, "sc-m")}
      <p class="ag-subline">Win rate alone says little: some of the largest 90-day results here come from win rates under 30%. This describes a recent sample; it is not a ranking or a list to copy.</p></figure>`;
  }

  /* ---------- 4. rules vs R ---------- */
  function bar(v, scale) {
    if (v == null) return `<div class="bar"><span class="z"></span></div>`;
    const f = Math.min(1, Math.abs(v) / scale) * 50;
    return `<div class="bar"><span class="z"></span><b style="${v >= 0 ? `left:50%;width:${f}%;background:${UP}` : `right:50%;width:${f}%;background:${BUR}`}"></b></div>`;
  }
  function rules() {
    const Rr = G.rules || {}, d = Rr.desk || {}, b = Rr.bot || {}, bk = Rr.buckets || {};
    const vals = [d.followed, d.broken, b.main, b.copy, ...Object.values(d.byRule || {}).flatMap((x) => [x.kept, x.broke]), ...Object.values(bk)].map((x) => x && x.avgR).filter((x) => x != null);
    const sc = Math.max(0.5, ...vals.map(Math.abs));
    const row = (k, s) => `<span class="k">${k}</span>${bar(s && s.n ? s.avgR : null, sc)}<span class="r ${cls(s && s.n ? s.avgR : null)}">${s && s.n ? `${R(s.avgR)} avg · n=${s.n}` : "n=0"}</span>`;
    let h = `<div class="ag-sub">Desk calls (live)${(d.followed?.n || 0) + (d.broken?.n || 0) < 30 ? '<span class="ag-warn">SMALL SAMPLE</span>' : ""}</div>
      <div class="ag-bars">${row("All rules kept", d.followed)}${row("1+ rule broken", d.broken)}</div>`;
    if (!(d.followed && d.followed.n)) h += `<div class="ag-foot" style="padding:4px 0 0">No resolved live call has kept all four rules yet, so here is each rule on its own:</div>`;
    const br = Object.entries(d.byRule || {});
    if (br.length) h += `<table class="ag-tbl"><thead><tr><th>Rule</th><th>Kept</th><th>Broken</th></tr></thead><tbody>${br.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="${cls(v.kept.n ? v.kept.avgR : null)}">${v.kept.n ? R(v.kept.avgR) + " · " + v.kept.n : "–"}</td><td class="${cls(v.broke.n ? v.broke.avgR : null)}">${v.broke.n ? R(v.broke.avgR) + " · " + v.broke.n : "–"}</td></tr>`).join("")}</tbody></table>`;
    h += `<div class="ag-sub">Grok $200 bot (closed trades)${((b.main?.n || 0) + (b.copy?.n || 0)) < 30 ? '<span class="ag-warn">TOO EARLY</span>' : ""}</div><div class="ag-bars">${row("Own 4-hour system", b.main)}${row("Copy-channel", b.copy)}</div>`;
    const bks = Object.entries(bk);
    if (bks.length) h += `<div class="ag-sub">Call quality: wallet agreement (90d replay)</div><div class="ag-bars">${bks.map(([k, v]) => row(k + "% agree", v)).join("")}</div>`;
    return box("agRules", "Rules vs R", "desk and Grok bot only · avg net R per call", h, esc(d.rulesText || "") + " " + esc(b.rulesText || "") + " " + esc(Rr.bucketsNote || ""));
  }

  /* ---------- 5. lessons ---------- */
  function lessons() {
    const L = (G.lessons || {}).cards || [];
    const body = L.length ? `<div class="ag-lessons">${L.map((c) => `<div class="ag-lesson"><h4>${esc(c.t)}</h4><p>${esc(c.x)}</p><span class="src">${esc(c.src)}</span></div>`).join("")}</div>` : `<div class="ag-ph">Lessons appear once enough calls have resolved.</div>`;
    return box("agLessons", "This week's lessons", `refreshed weekly · ${esc((G.lessons || {}).week || "")}`, body, "Generated from the scorecard and backtests. Numbers come straight from the data; nothing is advice.");
  }

  /* ---------- 6. heatmap ---------- */
  function heat() {
    const Hm = G.heat || {}, W = Hm.wallets || [], rows = Hm.rows || [];
    if (!rows.length) return box("agHeat", "Who holds what", "", `<div class="ag-ph">No positions read yet.</div>`);
    const mx = Math.max(...rows.flatMap((r) => r.v.map(Math.abs)), 1), lmx = Math.log10(mx), lmn = 4; // $10k floor
    const cell = (v) => { if (!v) return `<td></td>`; const a = Math.max(0.18, Math.min(1, (Math.log10(Math.abs(v)) - lmn) / (lmx - lmn))); const c = v > 0 ? `rgba(var(--wsa-heat-up-rgb),${a.toFixed(2)})` : `rgba(var(--wsa-heat-down-rgb),${a.toFixed(2)})`; return `<td style="background:${c}" title="${v > 0 ? "LONG" : "SHORT"} ${usd(Math.abs(v))}"></td>`; };
    const head = `<tr><th></th>${W.map((w) => `<th title="${esc(w.w)} (${esc(w.tier)})"><span>${esc(w.w.length > 8 ? w.w.slice(0, 6) : w.w)}</span></th>`).join("")}<th></th></tr>`;
    const body = rows.map((r) => { const n = r.nl + r.ns, f = n ? r.nl / n : 0.5, k = r.nl > r.ns ? "L" : r.ns > r.nl ? "S" : ""; return `<tr><th>${esc(coinName(r.coin))}</th>${r.v.map(cell).join("")}<td class="cons"><span class="m"><b style="width:${(f * 100).toFixed(0)}%"></b></span><span class="${k}">${r.nl}L/${r.ns}S</span></td></tr>`; }).join("");
    return box("agHeat", "Who holds what", "coins × graded wallets · green long · orange short · brighter = bigger · labelled long/short", `<div class="ag-heat-wrap"><table class="ag-heat"><thead>${head}</thead><tbody>${body}</tbody></table></div>`, esc(Hm.note || ""));
  }

  function width(id, fallback) { const el = $(id); const w = el ? el.clientWidth - 32 : 0; return Math.max(280, Math.round(w || fallback)); }
  function renderInto(el) {
    if (!el || !G) return;
    const want = wanted(el);
    const show = (name) => !want || want.includes(name);
    const wide = Math.min(1440, (el.clientWidth || window.innerWidth));
    const one = window.innerWidth <= 900, half = one ? wide - 32 : Math.round(wide * 7 / 12) - 40;
    const parts = [];
    if (!want) parts.push(`<div class="ag-head"><h2>At a <b>glance</b></h2><span class="note">updated ${uk.format(new Date(G.at))} UK · graded wallets, desk calls and the Grok bot only</span></div>`);
    if (show("compass")) parts.push(compass());
    if (show("score") || show("rules")) {
      const s = show("score") ? scorecard(half) : "";
      const r = show("rules") ? rules() : "";
      parts.push((s && r) ? `<div class="ag-row">${s}${r}</div>` : (s || r));
    }
    if (show("styles") || show("lessons")) {
      const s = show("styles") ? styleMap(half) : "";
      const r = show("lessons") ? lessons() : "";
      parts.push((s && r) ? `<div class="ag-row">${s}${r}</div>` : (s || r));
    }
    if (show("heat")) parts.push(heat());
    el.innerHTML = parts.join("");
    const box = el.querySelector("#agScore, #agStyle");
    if (box) {
      const w2 = width("agScore", half), w3 = width("agStyle", half);
      const sc = el.querySelector("#agScore"), st = el.querySelector("#agStyle");
      if (sc && Math.abs(w2 - half) > 8) sc.outerHTML = scorecard(w2);
      if (st && Math.abs(w3 - half) > 8) st.outerHTML = styleMap(w3);
    }
  }
  function render() { mounts().forEach(renderInto); }
  async function load() { const [g, live, snap] = await Promise.all([getData("glance.json"), getData("live.json"), getData("snapshot.json")]); if (window.TTL && window.TTL.resolveWalletStatus) walletStatus = window.TTL.resolveWalletStatus(live, snap); if (g && g.v) { G = g; render(); const chip=$("chip"), ct=$("chipText"); if (chip && ct && chip.classList.contains("wait")) { chip.className="chip live"; ct.textContent="LIVE"; } const st=$("status"); if (st && st.textContent==="Starting up…") st.textContent="Public desk and bot data"; } else if (!G) { mounts().forEach((el) => { el.innerHTML = ""; }); } }
  let rt = null; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(render, 250); });
  function start() { if (!mounts().length) return; document.addEventListener("ttl:data", (e) => { if (e.detail && e.detail.name === "glance.json") load(); }); load(); setInterval(load, 5 * 60_000); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
