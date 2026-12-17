/* Core wallets tab (FOMO-style): leaderboard + per-wallet profile. Renders core_wallets.json from core_wallets/build_core_wallets.py. Read-only, public data. */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  /* s2: on any page other than core.html the board renders as an embed and each row opens core.html#/w/<addr>. */
  const EMBED = document.documentElement.getAttribute("data-page") !== "core";
  const S = { more: false, doc: null, tf: "1M", tab: "pos", sort: null, open: {}, all: false, hover: null };
  const TFS = [["1D", "24H"], ["1W", "7D"], ["1M", "30D"], ["All", "ALL"]];
  const usd = (n, d) => {
    if (n == null || isNaN(n)) return "–";
    const a = Math.abs(n), s = n < 0 ? "-" : "";
    if (a >= 1e9) return s + "$" + (a / 1e9).toFixed(2) + "B";
    if (a >= 1e6) return s + "$" + (a / 1e6).toFixed(2) + "M";
    if (a >= 1e4) return s + "$" + (a / 1e3).toFixed(1) + "k";
    return s + "$" + a.toLocaleString("en-GB", { maximumFractionDigits: d == null ? 0 : d });
  };
  const sg = (n, d) => (n > 0 ? "+" : "") + usd(n, d);
  const pc = (n) => (n == null || isNaN(n) ? "–" : (n > 0 ? "+" : "") + n.toFixed(Math.abs(n) >= 100 ? 0 : 1) + "%");
  const cls = (n) => (n > 0 ? "up" : n < 0 ? "dn" : "mut");
  const px = (p) => {
    if (p == null || !isFinite(p) || p === 0) return "–";
    const a = Math.abs(p), dec = a >= 1000 ? 1 : a >= 100 ? 2 : a >= 1 ? 3 : a >= 0.1 ? 4 : a >= 0.01 ? 5 : 6;
    return "$" + p.toLocaleString("en-GB", { maximumFractionDigits: dec });
  };
  const qty = (n) => { const a = Math.abs(n); return a >= 1e6 ? (n / 1e6).toFixed(2) + "M" : a >= 1e4 ? (n / 1e3).toFixed(1) + "k" : a >= 100 ? n.toLocaleString("en-GB", { maximumFractionDigits: 0 }) : n.toLocaleString("en-GB", { maximumFractionDigits: 3 }); };
  const ago = (ms) => { const s = Math.max(0, (Date.now() - ms) / 1000); return s < 90 ? "just now" : s < 5400 ? Math.round(s / 60) + "m ago" : s < 172800 ? Math.round(s / 3600) + "h ago" : Math.round(s / 86400) + "d ago"; };
  const dur = (ms) => ago(ms).replace(" ago", "");
  const palette = ["#34D399", "#E3B341", "#F0605D", "#7DD3FC", "#C4B5FD", "#F9A8D4"];
  const hue = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const avColor = (a) => palette[parseInt(a.slice(2, 6), 16) % palette.length];
  const initial = (n) => esc((n || "?").replace(/^0x_?/i, "").charAt(0).toUpperCase() || "0");
  const short = (a) => a.slice(0, 6) + "…" + a.slice(-4);
  const sym = (c) => (c.includes(":") ? c.split(":")[1] : c);
  const dexOf = (c) => (c.includes(":") ? c.split(":")[0] : "");
  const av = (w, big) => `<span class="ds-avatar${big ? " big" : ""}" style="background:${avColor(w.addr)}" aria-hidden="true">${initial(w.name)}</span>`;
  function coin(c, side) {
    const s = sym(c), h = hue(s) % 360, ring = side ? (side === "Long" ? "var(--long)" : "var(--short)") : "var(--line2)";
    /* s3: self-hosted logos (logos/logos.js); dark marks get a light badge so they stay visible on the dark UI */
    const L = window.WSA_LOGOS || {}, hit = L[c] || L[s] || (/^k[A-Z]/.test(s) ? L[s.slice(1)] : null);
    const img = hit ? `<img src="logos/${hit[0]}?v=2" alt="" loading="lazy" onerror="this.remove()">` : "";
    const bg = hit && hit[1] ? "#F3F5F8" : `hsl(${h} 45% 22%)`;
    return `<span class="ds-coin${hit && hit[1] ? " lb" : ""}" style="--ring:${ring};background:${bg}" title="${esc(s)}"><b>${esc(s.slice(0, 3))}</b>${img}</span>`;
  }
  const curve = (w, tf) => ((w.curves || {})[tf] || []);
  const pnlOf = (w, tf) => { const c = curve(w, tf); return c.length ? c[c.length - 1][1] - 0 : null; };
  const retOf = (w, tf) => { const p = pnlOf(w, tf); const base = (w.account_value || 0) - (p || 0); return p == null || base < 1000 ? null : (100 * p) / base; };
  function spark(c, w, h) {
    if (!c || c.length < 2) return "";
    const ys = c.map((p) => p[1]), mn = Math.min(...ys, 0), mx = Math.max(...ys, 0), r = mx - mn || 1;
    const X = (i) => (i / (c.length - 1)) * 100, Y = (v) => h - 2 - ((v - mn) / r) * (h - 4);
    const d = c.map((p, i) => (i ? "L" : "M") + X(i).toFixed(2) + " " + Y(p[1]).toFixed(2)).join("");
    const up = ys[ys.length - 1] >= ys[0];
    return `<svg class="ds-spark" viewBox="0 0 100 ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="${up ? "var(--long)" : "var(--short)"}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
  }
  function bigChart(w, tf) {
    const c = curve(w, tf);
    if (c.length < 2) return '<div class="cw-nochart">No curve for this period yet.</div>';
    const W = 640, H = 220, pad = 6, ys = c.map((p) => p[1]), mn = Math.min(...ys, 0), mx = Math.max(...ys, 0), r = mx - mn || 1;
    const X = (i) => pad + (i / (c.length - 1)) * (W - 2 * pad), Y = (v) => H - 14 - ((v - mn) / r) * (H - 28);
    const pts = c.map((p, i) => [X(i), Y(p[1])]);
    const line = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
    const up = ys[ys.length - 1] >= ys[0], col = up ? "var(--long)" : "var(--short)", z = Y(0);
    return `<div class="cw-chartwrap" data-chart="${w.addr}"><svg class="cw-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="PnL curve">
      <defs><linearGradient id="g${w.addr.slice(2, 8)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${up ? "#34D399" : "#F0605D"}" stop-opacity=".28"/><stop offset="1" stop-color="${up ? "#34D399" : "#F0605D"}" stop-opacity="0"/></linearGradient></defs>
      <line x1="0" x2="${W}" y1="${z.toFixed(1)}" y2="${z.toFixed(1)}" stroke="var(--line2)" stroke-dasharray="4 5" vector-effect="non-scaling-stroke"/>
      <path d="${line}L${pts[pts.length - 1][0]} ${H}L${pts[0][0]} ${H}Z" fill="url(#g${w.addr.slice(2, 8)})"/>
      <path d="${line}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>
      <div class="cw-cross" hidden></div><div class="cw-ctip" hidden></div></div>`;
  }
  const stanceCoins = (w) => (w.positions || []).slice(0, 4).map((p) => coin(p.coin, p.side)).join("");
  const fresh = (d) => { const age = Date.now() - d.at, st = age > 30 * 60e3; return `<span class="ds-live ${st ? "stale" : ""}"><i></i>${st ? "Delayed · " : ""}updated ${ago(d.at)} · ${new Date(d.at).toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" })} UK</span>`; };
  const tfBtns = () => `<div class="ds-seg" role="tablist" aria-label="Timeframe">${TFS.map(([k, l]) => `<button type="button" role="tab" data-tf="${k}" aria-selected="${S.tf === k}">${l}</button>`).join("")}</div>`;

  /* ---------- leaderboard ---------- */
  function board(d) {
    const ws = d.wallets.slice().sort((a, b) => (pnlOf(b, S.tf) ?? -1e12) - (pnlOf(a, S.tf) ?? -1e12));
    const tot = ws.reduce((a, w) => a + (w.account_value || 0), 0), totP = ws.reduce((a, w) => a + (pnlOf(w, S.tf) || 0), 0);
    const L = ws.reduce((a, w) => a + (w.net_long || 0), 0), Sh = ws.reduce((a, w) => a + (w.net_short || 0), 0), lt = L + Sh;
    const wins = ws.reduce((a, w) => a + ((w.stats30 || {}).wins || 0), 0), cl = ws.reduce((a, w) => a + ((w.stats30 || {}).closes || 0), 0);
    const lab = TFS.find((t) => t[0] === S.tf)[1];
    return `<section class="ds-hero enter"><div class="cw-hero-top"><div><span class="ds-label">Core wallets · combined ${lab} PnL</span><div class="cw-big ${cls(totP)}">${sg(totP)}</div></div>${tfBtns()}</div>
      <div class="ds-kpis"><div><span class="ds-label">Combined balance</span><b>${usd(tot)}</b></div><div><span class="ds-label">Open exposure</span><b>${usd(lt)}</b><div class="ds-split">${lt ? `<i class="l" style="width:${(100 * L / lt).toFixed(1)}%"></i><i class="s" style="width:${(100 * Sh / lt).toFixed(1)}%"></i>` : ""}</div><small class="mut">${lt ? Math.round(100 * L / lt) + "% long · " + Math.round(100 * Sh / lt) + "% short" : "flat"}</small></div><div><span class="ds-label">30D win rate (all closes)</span><b>${cl ? Math.round(100 * wins / cl) + "%" : "–"}</b><small class="mut">${wins} of ${cl} closing orders</small></div></div>
      <div class="cw-meta">${fresh(d)}</div></section>
      <section class="cw-list enter enter-2" aria-label="Core wallets leaderboard"><div class="cw-rowh"><span>#</span><span>Wallet</span><span class="hide-s">Holding</span><span class="r hide-s">30D win rate</span><span class="r hide-s">Balance</span><span class="r">${lab} PnL</span><span class="hide-m"></span></div>
      ${ws.map((w, i) => { const p = pnlOf(w, S.tf), r = retOf(w, S.tf), st = w.stats30 || {};
        return `<a class="cw-row" href="${EMBED ? "core.html" : ""}#/w/${w.addr}" aria-label="Open ${esc(w.name)}"><span class="cw-rank">${i + 1}</span>
          <span class="cw-who">${av(w)}<span class="cw-wn"><b class="${w.new ? "cw-nn" : ""}"><span class="cw-nm">${esc(w.name)}</span>${w.new ? '<i class="cw-new" title="Added 3 Dec 2026 from the top-100 research. Display only.">NEW</i>' : ""}</b><small>${short(w.addr)}${w.status !== "ok" ? " · delayed" : ""}</small></span></span>
          <span class="cw-stack hide-s">${(w.positions || []).length ? stanceCoins(w) + ((w.positions || []).length > 4 ? `<em>+${w.positions.length - 4}</em>` : "") : '<em class="mut">flat</em>'}</span>
          <span class="r hide-s cw-wr"><b>${st.win_rate == null ? "–" : st.win_rate + "%"}</b><small>${st.closes ? st.wins + "/" + st.closes : ""}</small></span>
          <span class="r hide-s cw-bal">${usd(w.account_value)}</span>
          <span class="r cw-pnl"><b class="${cls(p)}">${p == null ? "–" : sg(p)}</b><small class="${cls(p)}">${pc(r)}</small></span>
          <span class="hide-m cw-sp">${spark(curve(w, S.tf), w, 28)}</span></a>`; }).join("")}</section>`;
  }

  /* ---------- profile ---------- */
  function actRow(a, withCoin) {
    const pnl = a.pnl != null && Math.abs(a.pnl) >= 1 ? ` · <b class="${cls(a.pnl)}">${sg(a.pnl)}</b>` : "";
    return `<div class="cw-act">${withCoin ? coin(a.coin, a.side) : ""}<div class="cw-act-b"><div class="top"><span class="cw-kind ${esc(a.kind)}">${esc(a.kind)}${a.twap ? " · TWAP" : ""}${withCoin ? " " + esc(sym(a.coin)) + " " + a.side.toLowerCase() : ""}</span><time title="UK time">${esc(a.uk)}</time></div>
      <div class="d">${qty(a.sz)} @ ${px(a.px)} <span>·</span> ${usd(a.usd)}${pnl}</div></div></div>`;
  }
  function posRow(w, p, i) {
    const k = w.addr + p.coin, open = S.open[k] ?? (S.all || i === 0);
    const held = p.opened_t ? "opened " + dur(p.opened_t) + " ago" : "held over 30d";
    const roe = p.roe;
    return `<div class="cw-pos${open ? " open" : ""}">
      <button type="button" class="cw-pos-h" data-pos="${esc(k)}" aria-expanded="${open}">
        <span class="cw-p-l">${coin(p.coin, p.side)}<span class="cw-p-n"><b>${esc(sym(p.coin))}</b><span class="ds-pill ${p.side}">${p.lev ? p.lev + "x " : ""}${p.side}</span>${dexOf(p.coin) ? `<em>${esc(dexOf(p.coin))}</em>` : ""}</span></span>
        <span class="cw-p-c hide-s"><small>Entry</small>${px(p.entry)}</span><span class="cw-p-c hide-s"><small>Mark</small>${px(p.mark)}</span>
        <span class="cw-p-r"><b>${usd(p.notional)}</b><small class="${cls(p.upnl)}">${sg(p.upnl)} · ${pc(roe)}</small></span><span class="cw-chev" aria-hidden="true"></span></button>
      <div class="cw-pos-d" ${open ? "" : "hidden"}>
        <div class="cw-grid"><div><small>Size</small>${qty(p.size)} ${esc(sym(p.coin))}</div><div><small>Entry</small>${px(p.entry)}</div><div><small>Mark</small>${px(p.mark)}</div><div><small>Margin</small>${usd(p.margin)} <em>${p.lev_type === "isolated" ? "isolated" : "cross"}</em></div><div><small>Liquidation</small>${p.liq ? px(p.liq) : "–"}</div><div><small>Funding paid</small><span class="${cls(-p.funding)}">${sg(-p.funding)}</span></div><div><small>Opened</small>${esc(p.opened_uk ? p.opened_uk + " UK" : "over 30d ago")}</div><div><small>Held for</small>${p.opened_t ? dur(p.opened_t) : "over 30 days"}</div></div>
        <div class="cw-sech">Last 3 actions</div><div class="cw-acts">${(p.actions || []).length ? p.actions.map((a) => actRow({ ...a, coin: p.coin }, false)).join("") : '<div class="cw-act none">No fills in recent history: this position was opened before the 30-day window.</div>'}</div></div></div>`;
  }
  /* GB-412 (17 Dec 2026): per-wallet risk & consistency. Data = core_wallets.json wallet.risk (build_core_wallets.py + leaderboard/risk_metrics.py). */
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monLab = (k) => { const m = /^(\d{4})-(\d{2})$/.exec(k || ""); return m ? MON[+m[2] - 1] + " " + m[1] : esc(k); };
  function ddKpi(w) {
    const dd = (w.risk || {}).dd;
    return `<div title="Worst peak-to-trough fall over the last 12 months, from Hyperliquid's PnL history (deposits and withdrawals excluded)"><span class="ds-label">Max drawdown · 1Y</span><b>${dd == null ? "—" : "−" + dd.toFixed(1) + "%"}</b><small class="mut">${dd == null ? "history too short" : "worst peak to trough"}</small></div>`;
  }
  function moStrip(mo) {
    if (!mo || !(mo.m || []).length) return `<div class="cw-rv mut">—</div><small class="mut">history too short</small>`;
    const mx = Math.max(1, ...mo.m.map((x) => Math.abs(x[1] || 0)));
    const bars = mo.m.map(([k, v]) => {
      const t = monLab(k) + (k === mo.partial ? " (so far)" : "") + ": " + (v == null ? "no activity" : sg(v));
      if (v == null) return `<b title="${t}"><i class="z"></i></b>`;
      const h = Math.max(2, Math.round(14 * Math.abs(v) / mx));
      return `<b title="${t}"><i class="${v > 0 ? "u" : "d"}" style="height:${h}px"></i></b>`;
    }).join("");
    const a = mo.active || 0, g = mo.green || 0;
    return `<div class="cw-mo" role="img" aria-label="${g} of ${a} active months green">${bars}</div><small class="mut">${a ? `<span class="${g / a >= 0.5 ? "up" : "dn"}">${g} of ${a}</span> active months green` : "no active months"} · ${monLab(mo.m[0][0]).split(" ")[0]}–${monLab(mo.m[mo.m.length - 1][0]).split(" ")[0]}</small>`;
  }
  function coinTags(c) {
    if (!c || !c.fills || !(c.often || []).length) return `<div class="cw-rv mut">No fills in the last 30 days</div>`;
    const tag = (coin, pnl) => `<i class="cw-tag">${esc(sym(coin))}${pnl == null ? "" : ` <em class="${cls(pnl)}">${sg(pnl)}</em>`}</i>`;
    const often = c.often.map((x) => tag(x.coin, x.pnl)).join("");
    const bw = (c.best ? `<span class="cw-k">Best</span>${tag(c.best.coin, c.best.pnl)}` : "") + (c.worst ? `<span class="cw-k">Worst</span>${tag(c.worst.coin, c.worst.pnl)}` : "");
    return `<div class="cw-tags"><span class="cw-k">Often</span>${often}</div>${bw ? `<div class="cw-tags">${bw}</div>` : ""}`;
  }
  function bookLine(b) {
    if (!b || b.lev == null) return "—";
    if (!b.top) return "Flat · 0.0× account";
    return `${esc(sym(b.top))} ${Math.round(b.share)}% of book · ${b.lev.toFixed(1)}× account`;
  }
  function riskRow(w) {
    const r = w.risk || {}, c = r.coins || {};
    const since = c.since ? new Date(c.since).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
    const cl = c.win === "recent" ? "Coins · latest fills" + (since ? " since " + since : "") : "Coins · 30D";
    return `<div class="ds-kpis cw-risk">
      <div><span class="ds-label">Green months · 12M</span>${moStrip(r.mo)}</div>
      <div><span class="ds-label">${esc(cl)}</span>${coinTags(c)}</div>
      <div title="Largest coin's share of total open notional · total open notional ÷ account value"><span class="ds-label">Book</span><div class="cw-rv">${bookLine(r.book)}</div><small class="mut">${r.book && r.book.top ? (r.book.n > 1 ? r.book.n + " coins open" : "single coin") : "no open positions"}</small></div></div>`;
  }
  function profile(d, addr) {
    const ranked = d.wallets.slice().sort((a, b) => (pnlOf(b, S.tf) ?? -1e12) - (pnlOf(a, S.tf) ?? -1e12));
    const w = ranked.find((x) => x.addr === addr); if (!w) return `<p class="loading">Wallet not found. <a href="#/">Back to core wallets</a></p>`;
    const rk = ranked.indexOf(w) + 1, st = w.stats30 || {}, p = pnlOf(w, S.tf), r = retOf(w, S.tf), pos = w.positions || [];
    const lab = TFS.find((t) => t[0] === S.tf)[1], handle = w.x ? `@${esc(w.x)}` : w.fomo ? `FOMO @${esc(w.fomo)}` : "";
    const tabs = [["pos", `Positions <i>${pos.length}</i>`], ["act", "Activity"], ["closed", "Closed"]];
    let body = "";
    if (S.tab === "pos") body = pos.length ? `<div class="cw-toolbar"><span class="mut">${pos.length} open · biggest first</span><button type="button" class="ds-textbtn" data-expall>${S.all ? "Collapse all" : "Expand all"}</button></div><div class="cw-plist">${pos.slice(0, S.more ? 999 : 12).map((x, i) => posRow(w, x, i)).join("")}</div>${pos.length > 12 ? `<button type="button" class="cw-more" data-more>${S.more ? "Show top 12 only" : "Show all " + pos.length + " holdings"}</button>` : ""}` : `<div class="ds-empty">Flat right now: no open positions on ${esc((w.dexes || ["main"]).join(", "))}.</div>`;
    if (S.tab === "act") body = (w.activity || []).length ? `<div class="cw-acts wide">${w.activity.map((a) => actRow(a, true)).join("")}</div>` : `<div class="ds-empty">No fills in the last 30 days.</div>`;
    if (S.tab === "closed") body = (w.recent_closed || []).length ? `<div class="cw-closed">${w.recent_closed.map((c) => `<div class="cw-cl">${coin(c.coin, c.side)}<span><b>${esc(sym(c.coin))}</b> ${esc(c.side.toLowerCase())} ${esc(c.kind.toLowerCase())}<small>${esc(c.uk)} UK · ${px(c.px)}</small></span><b class="${cls(c.pnl)}">${sg(c.pnl)}</b></div>`).join("")}</div>` : `<div class="ds-empty">No closed trades with realised PnL in 30 days.</div>`;
    return `<a class="cw-back" href="#/">‹ Core wallets</a>
      <section class="ds-hero cw-prof enter">
        <div class="cw-pid">${av(w, true)}<div><h2>${esc(w.name)}${w.new ? ' <i class="cw-new">NEW</i>' : ""} <span class="cw-rankpill">#${rk} · ${lab}</span></h2><p class="mut">${short(w.addr)}${handle ? " · " + handle : ""}${w.tier && !w.new ? " · " + esc(w.tier) : ""}${w.style ? " · " + esc(w.style) : ""}</p>${w.new && w.why ? `<p class="mut cw-why">New to Core (3 Dec): ${esc(w.why)}. From the top-100 research; not yet a desk call source.</p>` : ""}</div></div>
        <div class="ds-chips">${(w.links || []).map((l) => `<a href="${esc(l.u)}" target="_blank" rel="noopener noreferrer">${esc(l.k)}</a>`).join("")}</div>
        <div class="cw-hero-top"><div><span class="ds-label">${lab} PnL</span><div class="cw-big ${cls(p)}">${p == null ? "–" : sg(p)}</div><span class="cw-ret ${cls(r)}">${pc(r)} <small class="mut">on starting balance</small></span></div>${tfBtns()}</div>
        ${bigChart(w, S.tf)}
        <div class="ds-kpis five six"><div><span class="ds-label">Account value</span><b>${usd(w.account_value)}</b></div>${ddKpi(w)}<div><span class="ds-label">30D win rate</span><b>${st.win_rate == null ? "–" : st.win_rate + "%"}</b><small class="mut">${st.closes ? st.wins + " of " + st.closes + " closes" : "no closes"}</small></div><div><span class="ds-label">30D realised</span><b class="${cls(st.realized)}">${st.realized == null ? "–" : sg(st.realized)}</b><small class="mut">after fees ${st.net == null ? "–" : sg(st.net)}</small></div><div><span class="ds-label">Open notional</span><b>${usd(w.total_notional)}</b><small class="mut">${usd(w.net_long)} long · ${usd(w.net_short)} short</small></div><div><span class="ds-label">Unrealised</span><b class="${cls(w.total_upnl)}">${sg(w.total_upnl)}</b><small class="mut">${pos.length} open</small></div></div>
        ${riskRow(w)}
        <div class="cw-meta">${fresh(d)}</div></section>
      <section class="ds-card enter enter-2"><div class="ds-tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${S.tab === k}">${l}</button>`).join("")}</div>${body}</section>`;
  }

  function render() {
    const d = S.doc; if (!d) return;
    const m = EMBED ? null : location.hash.match(/^#\/w\/(0x[0-9a-f]{40})/i);
    $("#cwMount").innerHTML = m ? profile(d, m[1].toLowerCase()) : board(d);
    if (EMBED) return;
    document.title = (m ? ((d.wallets.find((w) => w.addr === m[1].toLowerCase()) || {}).name || "Wallet") : "Core wallets") + " · Wall Street Alpha Trading Desk";
    $("#cwFoot").innerHTML = `Core wallets = FOLLOW verdict in the desk's latest wallet review ${(() => { const m = /(\d{4})-(\d{2})-(\d{2})/.exec(String(d.source || "")); if (!m) return ""; const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12)); return "(reviewed " + dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) + ")"; })()}. ${(d.wallets || []).some((x) => x.new) ? "Wallets marked NEW were added on 3 Dec 2026 from the top-100 research (passed a mirror simulation, six months or more of history, mostly positive months, not vaults). They are shown here only and do not feed any call. " : ""}PnL curves are Hyperliquid's own perp PnL history (include unrealised PnL and funding; % is PnL over the starting balance and ignores deposits). 30D win rate counts closing orders with positive realised PnL after fees; few closes means a noisy figure. Entry, mark and liquidation are the wallet's Hyperliquid state at the update time; actions are the latest fills grouped by order. Public data, information only, not financial advice.`;
  }
  async function load() {
    let doc = null;
    try { doc = await (window.TTLData ? TTLData.get("core_wallets.json") : fetch("core_wallets.json", { cache: "no-store" }).then((r) => r.json())); } catch { /* below */ }
    if (!doc || !doc.wallets) { if (!S.doc) $("#cwMount").innerHTML = '<p class="loading">Core wallets are unavailable right now. Retrying…</p>'; return; }
    if (!S.doc || doc.at !== S.doc.at) { S.doc = doc; render(); }
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-tf]"); if (t) { S.tf = t.dataset.tf; render(); return; }
    const tb = e.target.closest("[data-tab]"); if (tb) { S.tab = tb.dataset.tab; render(); return; }
    const ps = e.target.closest("[data-pos]"); if (ps) { const k = ps.dataset.pos, was = ps.getAttribute("aria-expanded") === "true"; S.open[k] = !was; render(); return; }
    if (e.target.closest("[data-more]")) { S.more = !S.more; render(); return; }
    if (e.target.closest("[data-expall]")) { S.all = !S.all; S.open = {}; render(); }
  });
  /* chart hover / touch */
  function hv(e) {
    const wrap = e.target.closest && e.target.closest(".cw-chartwrap"); if (!wrap || !S.doc) return;
    const w = S.doc.wallets.find((x) => x.addr === wrap.dataset.chart), c = w && curve(w, S.tf); if (!c || c.length < 2) return;
    const rc = wrap.getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - rc.left) / rc.width)), i = Math.round(x * (c.length - 1)), pt = c[i];
    const ys = c.map((q) => q[1]), mn = Math.min(...ys, 0), mx = Math.max(...ys, 0), r = mx - mn || 1;
    const cr = wrap.querySelector(".cw-cross"), tp = wrap.querySelector(".cw-ctip");
    cr.hidden = tp.hidden = false; cr.style.left = (i / (c.length - 1)) * 100 + "%";
    tp.style.left = Math.min(Math.max((i / (c.length - 1)) * 100, 14), 86) + "%";
    tp.innerHTML = `<b class="${cls(pt[1])}">${sg(pt[1])}</b><small>${new Date(pt[0]).toLocaleString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })} UK</small>`;
  }
  document.addEventListener("pointermove", hv);
  document.addEventListener("pointerdown", hv);
  document.addEventListener("pointerleave", (e) => { document.querySelectorAll(".cw-cross,.cw-ctip").forEach((n) => (n.hidden = true)); }, true);
  if (!EMBED) window.addEventListener("hashchange", () => { S.more = false; S.open = {}; S.all = false; S.tab = "pos"; window.scrollTo(0, 0); render(); });
  document.addEventListener("ttl:data", (e) => { if (e.detail && e.detail.name === "core_wallets.json") load(); });
  load(); setInterval(load, 60e3); setInterval(() => { if (S.doc) render(); }, 5 * 60e3);
})();
