/* Leaderboard (s5, 3 Dec 2026): FOMO / Nansen style. Podium, summary tiles, rank moves, identicons, sparklines, pills.
   Renders leaderboard.json v2 (leaderboard/build_leaderboard.py). Public data, read-only. */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const usd = (n, dp) => { if (n == null || isNaN(n)) return "–"; const a = Math.abs(n), s = n < 0 ? "−" : "";
    return s + "$" + (a >= 1e9 ? (a / 1e9).toFixed(2) + "B" : a >= 1e6 ? (a / 1e6).toFixed(dp == null ? 2 : dp) + "M" : a >= 1e3 ? (a / 1e3).toFixed(a >= 1e5 ? 0 : 1) + "k" : a.toFixed(0)); };
  const sg = (n, dp) => (n == null ? "–" : (n > 0 ? "+" : "") + usd(n, dp));
  const pc = (n) => (n == null ? "–" : (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toFixed(Math.abs(n) >= 100 ? 0 : 1) + "%");
  const cls = (n) => (n == null || n === 0 ? "mut" : n > 0 ? "up" : "dn");
  const short = (a) => a.slice(0, 6) + "…" + a.slice(-4);
  const day = (ms) => new Date(ms).toLocaleDateString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short" });
  const ukt = (ms) => new Date(ms).toLocaleString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const TF = ["24h", "30d", "90d", "1y"];
  const S = { doc: null, tf: "30d", by: 0, q: "", sort: "rank", dir: 1 };
  try { const s = JSON.parse(localStorage.getItem("wsa.lb") || "{}"); if (TF.includes(s.tf)) S.tf = s.tf; if (s.by === 1) S.by = 1; } catch { /* */ }
  const save = () => { try { localStorage.setItem("wsa.lb", JSON.stringify({ tf: S.tf, by: S.by })); } catch { /* */ } };
  const link = (r) => r.core ? `core.html#/w/${r.addr}` : `https://app.hyperliquid.xyz/explorer/address/${r.addr}`;
  const tgt = (r) => (r.core ? "" : ' target="_blank" rel="noopener noreferrer"');
  /* deterministic identicon: 5x5 mirrored grid in Terminal colours */
  const ICOL = ["#E3B341", "#34D399", "#F0605D", "#E6EDF3", "#8B9AAB"];
  function ident(addr, size) {
    const h = addr.replace(/^0x/, "").toLowerCase(); let cells = "";
    const col = ICOL[parseInt(h.slice(0, 2), 16) % ICOL.length];
    for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) {
      if (parseInt(h[(y * 3 + x + 2) % h.length], 16) % 2) { cells += `<rect x="${x + 1}" y="${y + 1}" width="1" height="1"/>`; if (x < 2) cells += `<rect x="${5 - x}" y="${y + 1}" width="1" height="1"/>`; }
    }
    return `<svg class="lb-id" width="${size}" height="${size}" viewBox="0 0 7 7" aria-hidden="true"><rect width="7" height="7" rx="1.6" fill="#12171E"/><g fill="${col}">${cells}</g></svg>`;
  }
  function spark(pts, w, h, big) {
    if (!pts || pts.length < 2) return `<svg class="lb-sp" width="${w}" height="${h}" aria-hidden="true"></svg>`;
    const mn = Math.min(0, ...pts), mx = Math.max(0, ...pts), rg = mx - mn || 1;
    const X = (i) => (i * (w - 2) / (pts.length - 1) + 1).toFixed(1), Y = (v) => (h - 2 - (v - mn) * (h - 4) / rg).toFixed(1);
    const line = pts.map((v, i) => `${X(i)},${Y(v)}`).join(" "), up = pts[pts.length - 1] >= 0, c = up ? "#34D399" : "#F0605D";
    const gid = "g" + Math.random().toString(36).slice(2, 8);
    return `<svg class="lb-sp" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${big ? `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".28"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><polygon fill="url(#${gid})" points="1,${Y(0)} ${line} ${X(pts.length - 1)},${Y(0)}"/>` : ""}
      <line x1="1" x2="${w - 1}" y1="${Y(0)}" y2="${Y(0)}" stroke="#2A3340" stroke-dasharray="2 3"/><polyline fill="none" stroke="${c}" stroke-width="${big ? 2 : 1.5}" stroke-linejoin="round" points="${line}"/></svg>`;
  }
  const handles = (r) => { const h = r.h || {}; const b = []; if (h.fomo) b.push("FOMO @" + h.fomo); if (h.x) b.push("X @" + h.x); if (r.lbl) b.push(r.lbl); return b.length ? `<small class="lb-hdl">${b.map(esc).join(" · ")}</small>` : ""; };
  const posTxt = (r) => (r.pos && r.pos.length ? r.pos.slice(0, 2).map((p) => `${String(p[0]).replace(/^xyz:/, "")} ${p[1] === "L" ? "long" : "short"} ${usd(p[2], 1)}`).join(" · ") : null);
  const posSz = (r) => (r.pos && r.pos.length ? r.pos[0][2] : null);
  const wrPct = (r) => (r.wr && r.wr[1] >= 20 ? r.wr[0] / r.wr[1] : null);
  const W = (r, tf) => (r.w || {})[tf] || null;
  const v = (r, tf, by) => { const x = W(r, tf); return x ? x[by] : null; };
  /* rank movement vs 24h earlier (window value minus today's PnL), $ or % basis */
  function prevVal(r, tf, by) {
    const x = W(r, tf), d = W(r, "24h"); if (!x || !d || tf === "24h") return null;
    if (by === 0) return x[0] - d[0];
    if (x[1] == null || !x[0]) return null; const base = x[0] / (x[1] / 100); return base ? 100 * (x[0] - d[0]) / base : null;
  }
  function ranked(tf, by, fn) {
    const rows = S.doc.rows.slice(), val = (r) => fn(r, tf, by);
    rows.sort((a, b) => { const x = val(a), y = val(b); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return y - x; });
    return rows;
  }
  const badge = (r) => (r.core ? `<span class="lb-b core">CORE WALLET</span>` : "") + (r.tier && !r.core ? `<span class="lb-b">${esc(r.tier)}</span>` : "");
  const pills = (r) => (r.wr && r.wr[1] >= 20 ? `<span class="lb-pill" title="Winning closes over the last ${r.wr[1]} fetched closes">WR ${Math.round(100 * r.wr[0] / r.wr[1])}%</span>` : "")
    + (r.gm != null ? `<span class="lb-pill" title="Share of active months that finished green">${r.gm}% green mo.</span>` : "");
  function asOf(r, tf) {
    const x = W(r, tf); if (!x) return "";
    const bits = []; if (Date.now() - x[2] > 12 * 3600e3) bits.push(`as of ${day(x[2])}`); if (x[4]) bits.push(`since ${day(x[4])}`);
    return bits.length ? `<small class="lb-asof">${bits.join(" · ")}</small>` : "";
  }
  function skeleton() {
    $("#lbMount").innerHTML = `<div class="lb-skel" aria-busy="true" aria-label="Loading leaderboard"><div class="lb-tiles">${"<div class=\"lb-tile sk\"></div>".repeat(4)}</div>
      <div class="lb-pod">${"<div class=\"lb-pc sk\"></div>".repeat(3)}</div>${"<div class=\"lb-skrow sk\"></div>".repeat(6)}</div>`;
  }
  function render() {
    const d = S.doc; if (!d) return;
    const tf = S.tf, by = S.by, now = ranked(tf, by, v), before = ranked(tf, by, prevVal);
    const prevRank = new Map(before.filter((r) => prevVal(r, tf, by) != null).map((r, i) => [r.addr, i + 1]));
    const withV = now.filter((r) => v(r, tf, 0) != null), tot = withV.reduce((a, r) => a + v(r, tf, 0), 0), prof = withV.filter((r) => v(r, tf, 0) > 0).length;
    const best = withV.slice().sort((a, b) => v(b, tf, 0) - v(a, tf, 0))[0], worst = withV.slice().sort((a, b) => v(a, tf, 0) - v(b, tf, 0))[0];
    const av = d.rows.reduce((a, r) => a + (r.av || 0), 0);
    const tiles = `<div class="lb-tiles">
      <div class="lb-tile"><span class="lb-k">TOTAL TRACKED PNL · ${tf.toUpperCase()}</span><b class="${cls(tot)}">${sg(tot, 1)}</b><small>${withV.length} wallets with figures</small></div>
      <div class="lb-tile"><span class="lb-k">PROFITABLE</span><b>${prof}<em>/${withV.length}</em></b><div class="lb-meter"><i style="width:${withV.length ? (100 * prof / withV.length).toFixed(0) : 0}%"></i></div></div>
      <div class="lb-tile"><span class="lb-k">BEST WALLET · ${tf.toUpperCase()}</span>${best ? `<a href="${link(best)}"${tgt(best)} class="lb-tw">${ident(best.addr, 26)}<span>${esc(best.name)}</span></a><b class="${cls(v(best, tf, 0))}">${sg(v(best, tf, 0), 1)}</b>` : "<b>–</b>"}</div>
      <div class="lb-tile"><span class="lb-k">TRACKED CAPITAL</span><b>${usd(av, 1)}</b><small>worst ${tf}: ${worst ? esc(worst.name) + " " + sg(v(worst, tf, 0), 1) : "–"}</small></div></div>`;
    const ctl = `<div class="lb-ctl"><div class="ds-seg" role="tablist" aria-label="Window">${TF.map((k) => `<button type="button" role="tab" data-tf="${k}" aria-selected="${tf === k}">${k}</button>`).join("")}</div>
      <div class="ds-seg" role="tablist" aria-label="Rank by">${[["$", 0], ["%", 1]].map(([l, b]) => `<button type="button" role="tab" data-by="${b}" aria-selected="${by === b}">${l}</button>`).join("")}</div>
      <label class="lb-search"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20 20l-4-4" stroke="currentColor" stroke-width="2"/></svg><input type="search" placeholder="Search wallet or name" value="${esc(S.q)}" aria-label="Search wallets"></label></div>`;
    const move = (r, i) => { const p = prevRank.get(r.addr); if (!p || tf === "24h") return `<span class="lb-mv mut">–</span>`; const m = p - (i + 1);
      return m > 0 ? `<span class="lb-mv up">▲${m}</span>` : m < 0 ? `<span class="lb-mv dn">▼${-m}</span>` : `<span class="lb-mv mut">=</span>`; };
    const big = (r) => (by === 0 ? sg(v(r, tf, 0)) : pc(v(r, tf, 1)));
    const sub = (r) => (by === 0 ? pc(v(r, tf, 1)) : sg(v(r, tf, 0)));
    const subc = (r) => cls(by === 0 ? v(r, tf, 1) : v(r, tf, 0));
    const top = now.slice(0, 3);
    const pod = S.q || S.sort !== "rank" ? "" : `<div class="lb-pod">${[1, 0, 2].map((k) => { const r = top[k]; if (!r) return ""; return `<a class="lb-pc p${k + 1}" href="${link(r)}"${tgt(r)} data-nocore>
      <div class="lb-pc-h"><span class="lb-medal">${k + 1}</span>${move(r, k)}</div>
      <div class="lb-pc-w">${ident(r.addr, 44)}<div><b>${esc(r.name)}</b><small>${short(r.addr)}${r.core ? "" : " ↗"}</small>${handles(r)}</div></div>
      <div class="lb-pc-b">${badge(r)}</div>
      <div class="lb-pc-n"><span class="lb-k">${tf.toUpperCase()} ${by ? "ROI" : "PNL"}</span><b class="${cls(v(r, tf, by))}">${big(r)}</b><span class="lb-pill ${subc(r)}">${sub(r)}</span></div>
      ${spark((r.spark || {})[tf], 260, 64, true)}<div class="lb-pc-f">${pills(r)}<span class="lb-av">AV ${usd(r.av, 1)}</span></div>${asOf(r, tf)}</a>`; }).join("")}</div>`;
    const q = S.q.trim().toLowerCase();
    const sorted = S.sort !== "rank";
    const hay = (r) => (r.name + " " + ((r.h && (r.h.fomo || "") + " " + (r.h.x || "")) || "") + " " + (r.lbl || "")).toLowerCase();
    let list = now.map((r, i) => [r, i]).filter(([r, i]) => (q ? (hay(r).includes(q) || r.addr.includes(q)) : (sorted || i >= 3)));
    if (sorted) {
      const key = { name: (r) => r.name.toLowerCase(), pnl: (r) => v(r, tf, by), av: (r) => r.av, wr: wrPct, pos: posSz, dd: (r) => r.dd }[S.sort];
      list.sort(([a], [b]) => { const x = key(a), y = key(b); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1;
        return (typeof x === "string" ? x.localeCompare(y) : x - y) * S.dir; });
    }
    const rows = list.map(([r, i]) => `<a class="lb-r" href="${link(r)}"${tgt(r)} data-nocore>
      <span class="lb-rk"><b>${i + 1}</b>${move(r, i)}</span>
      <span class="lb-who">${ident(r.addr, 34)}<span><b>${esc(r.name)}</b><small>${short(r.addr)}${r.core ? "" : " ↗"}</small>${handles(r)}</span></span>
      <span class="lb-bd">${badge(r)}</span>
      <span class="lb-pnl"><b class="${cls(v(r, tf, by))}">${big(r)}</b><small class="${subc(r)}">${sub(r)}</small>${asOf(r, tf)}</span>
      <span class="lb-spc">${spark((r.spark || {})[tf], 120, 32)}</span>
      <span class="lb-pl">${pills(r)}${r.dd != null ? `<span class="lb-pill lb-ddm" title="Max drawdown, last 12 months">DD −${r.dd.toFixed(0)}%</span>` : ""}</span>
      <span class="lb-ddc" title="Worst peak-to-trough fall over the last 12 months, from Hyperliquid's PnL history (deposits and withdrawals excluded)">${r.dd == null ? '<small class="mut">—</small>' : "−" + r.dd.toFixed(1) + "%"}</span>
      <span class="lb-posc">${posTxt(r) ? `<b>${esc(posTxt(r))}</b>` : `<small class="mut" title="Live positions are read for the graded wallets only">not read</small>`}</span>
      <span class="lb-avc">${usd(r.av, 1)}</span>${posTxt(r) ? `<span class="lb-posm">${esc(posTxt(r))}</span>` : ""}</a>`).join("");
    const sb = (k, label, cl) => `<span class="${cl || ""}"><button type="button" class="lb-sort" data-sort="${k}" aria-label="Sort by ${esc(label)}"${S.sort === k ? ` aria-sort="${S.dir > 0 ? "ascending" : "descending"}"` : ""}>${label}${S.sort === k ? (S.dir > 0 ? " ▲" : " ▼") : ""}</button></span>`;
    const head = `<div class="lb-hd">${sb("rank", "Rank")}${sb("name", "Trader")}<span></span>${sb("pnl", tf + " " + (by ? "ROI" : "PnL"))}<span>Trend · ${tf}</span>${sb("wr", "Stats")}${sb("dd", "Max DD")}${sb("pos", "Top position")}${sb("av", "Account value", "r")}</div>`;
    $("#lbMount").innerHTML = `${tiles}<div class="lb-bar"><div class="lb-upd"><span class="ds-live${Date.now() - d.at > 3 * 3600e3 ? " stale" : ""}"><i></i>Updated ${esc(ukt(d.at))} UK</span><span class="lb-k">${d.n} traders · numbers for ${d.coverage ? d.coverage[tf] : "?"}/${d.n} in ${tf}</span></div>${ctl}</div>
      ${pod}<section class="lb-list">${head}${rows || `<div class="lb-none">No wallet matches “${esc(S.q)}”.</div>`}</section>`;
    $("#lbFoot").textContent = (d.excluded && d.excluded.n ? "Individual traders only: " + d.excluded.n + " vault, market-maker and non-trading accounts are left out. " : "Individual traders only: vaults, HLP and market makers are left out. ") + "24h and 30d are Hyperliquid's own day and month PnL; 90d and 1y are read off the all-time PnL history (coarse points, so approximate). “since” = the account's history starts inside the window, so the figure is its whole PnL. % = PnL over account value at the start of the window, so deposits and withdrawals can distort it. Rank arrows compare with the ranking before the last 24h of PnL. WR = winning closes over the closes we fetched; green mo. = share of active months that ended green. Max DD = worst peak-to-trough fall over the last 12 months, chained from Hyperliquid's PnL history so deposits and withdrawals do not count (weekly points, so dips inside a week can be deeper). Each figure carries its own as-of time; rows older than 12h say so. Core wallets open their Core profile; others open the Hyperliquid explorer. Information only, not financial advice.";
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-tf]"); if (t) { S.tf = t.dataset.tf; save(); render(); return; }
    const so = e.target.closest("[data-sort]"); if (so) { const k = so.dataset.sort; if (k === "rank") { S.sort = "rank"; S.dir = 1; } else if (S.sort === k) S.dir = -S.dir; else { S.sort = k; S.dir = k === "name" || k === "dd" ? 1 : -1; } render(); return; }
    const b = e.target.closest("[data-by]"); if (b) { S.by = +b.dataset.by; save(); render(); return; }
    if (e.target.closest("[data-retry]")) { skeleton(); load(); }
  });
  document.addEventListener("input", (e) => { if (!e.target.matches(".lb-search input")) return; S.q = e.target.value; const pos = e.target.selectionStart; render();
    const i = $(".lb-search input"); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch { /* */ } } });
  async function load() {
    let d = null;
    try { d = await (window.TTLData ? TTLData.get("leaderboard.json") : fetch("leaderboard.json", { cache: "no-store" }).then((r) => r.json())); } catch { /* below */ }
    if (d && d.rows && d.v !== 2) {   // an older cached copy: use the bundled file shipped with this page instead
      try { const b = await fetch("leaderboard.json?b=" + Math.floor(Date.now() / 60000), { cache: "no-store" }).then((r) => r.json()); if (b && b.v === 2) d = b; } catch { /* below */ }
      if (d.v !== 2) d = null;
    }
    if (!d || !d.rows) { if (!S.doc) $("#lbMount").innerHTML = '<div class="ds-card lb-err" role="status">The leaderboard is not available right now. <button type="button" class="lb-retry" data-retry>Retry</button></div>'; return; }
    if (!S.doc || d.at !== S.doc.at) { S.doc = d; render(); }
  }
  document.addEventListener("ttl:data", (e) => { if (e.detail && e.detail.name === "leaderboard.json") load(); });
  skeleton(); load(); setInterval(load, 60e3);
})();
