/* Desk (Home), round 3 (30 Nov 2026, A9/A11/A12/A13/A14). One question: is there a Trade Desk call to act on?
   Order: status line, one-sentence desk note, the call (or the open calls), what would change our mind,
   the record line, positioning, how this works. Desk and channel data only. No copy actions, no lanes. */
(() => {
  const $ = (id) => document.getElementById(id);
  const T = () => window.TTL || {};
  const esc = (...a) => T().esc(...a);
  const ukF = (t) => T().uk.format(new Date(t));
  const hm = (t) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(t));
  const coinName = (c) => T().coinName(c);
  const fmtPx = (p) => T().fmtPx(p);
  const sR = (v, d = 2) => v == null ? "—" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(Number(v)).toFixed(d) + "R";
  const words = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
  const nWord = (n) => words[n] || String(n);
  let mids = {};

  function sideWord(c) { return String(c.side || "").toLowerCase(); }
  function leftTxt(act) {
    if (!act || !act.sentAt) return "";
    const ms = act.sentAt + T().ENTER_MAX_MS - Date.now();
    if (ms <= 0) return "";
    const m = Math.round(ms / 60000);
    return m >= 60 ? Math.floor(m / 60) + "h" + String(m % 60).padStart(2, "0") + "m left" : m + "m left";
  }

  /* Positioning sentence for the desk note (A12 tone: plain, factual, no adjectives that sell). */
  function bookLine(coins) {
    const pool = (coins || []).filter((c) => c.major);
    if (!pool.length) return "The latest graded-wallet read has not arrived yet.";
    const mean = pool.reduce((a, c) => a + (Number(c.size) || 0), 0) / pool.length;
    const top = pool.slice().sort((a, b) => Math.abs(b.size) - Math.abs(a.size))[0];
    const lean = mean < -0.15 ? "net short the majors" : mean > 0.15 ? "net long the majors" : "split across the majors";
    const tail = top && Math.abs(top.size) > 0.3 ? ", most heavily in " + coinName(top.coin) : "";
    return "Graded wallets are " + lean + tail + ".";
  }

  /* Mobile batch 1 (30 Nov 2026): a two-line headline (what is open, whether to act) and one line on the book.
     Price freshness lives in the header chip, not in the headline. */
  function note(open, featured, act, coins, fresh) {
    const n = open.length;
    if (featured && act && act.kind === "enter") {
      const until = hm(act.sentAt + T().ENTER_MAX_MS);
      return { h: "Enter now: " + coinName(featured.coin) + " " + sideWord(featured) + ".",
        s: "Trade Desk call sent " + hm(act.sentAt) + " UK. Valid until " + until + " UK while price stays near the entry." };
    }
    if (n) {
      return { h: n + " open call" + (n === 1 ? "" : "s") + ". Nothing to enter now.", s: bookLine(coins) };
    }
    return { h: "No open calls.", s: bookLine(coins) + " New Trade Desk calls appear here." };
  }

  function pathHtml(act) {
    const { entry, stop, target, mid } = act;
    if (entry == null || stop == null || target == null) return "";
    const pts = [entry, stop, target].concat(mid != null ? [mid] : []);
    const lo = Math.min(...pts), hi = Math.max(...pts), span = hi - lo || 1;
    const x = (p) => 4 + ((p - lo) / span) * 92;
    return `<div class="dk-path" aria-hidden="true"><div class="ln"></div>
      <span class="tk" style="left:${x(target)}%"></span><span class="lb" style="left:${x(target)}%">Target</span>
      <span class="tk" style="left:${x(entry)}%"></span><span class="lb${Math.abs(x(entry) - x(stop)) < 14 || Math.abs(x(entry) - x(target)) < 14 ? " up" : ""}" style="left:${x(entry)}%">Entry</span>
      <span class="tk" style="left:${x(stop)}%"></span><span class="lb" style="left:${x(stop)}%">Stop</span>
      ${mid != null ? `<span class="now" style="left:${x(mid)}%" title="Now"></span>` : ""}</div>`;
  }

  function callCard(c, fresh) {
    const mid = fresh ? T().midOf(c, mids) : null;
    const act = T().actionStatus(c, mid, { live: mid != null });
    const enter = act.kind === "enter";
    const chip = enter ? "Enter now · " + leftTxt(act) : act.label;
    const riskPct = act.entry && act.stop ? (Math.abs(act.entry - act.stop) / act.entry * 100).toFixed(1) + "%" : "—";
    const side = String(c.side || "").toUpperCase();
    return `<article class="ttl-card dk-call${enter ? " is-enter" : ""}">
      <div class="dk-call-top"><div class="dk-sym">${esc(coinName(c.coin))} <span class="dk-side ${side === "LONG" ? "up" : "down"}">${side === "LONG" ? "▲" : "▼"} ${esc(side)}</span></div>
        <span class="dk-chip${enter ? " enter" : ""}">${esc(chip)}</span></div>
      <div class="dk-lv"><div><span class="k">Entry</span><span class="v">${esc(fmtPx(c.entry))}</span></div><div><span class="k">Stop</span><span class="v">${esc(fmtPx(c.stop))}</span></div><div><span class="k">Target</span><span class="v">${esc(fmtPx(c.target))}</span></div></div>
      ${pathHtml(act)}
      <div class="dk-lv"><div><span class="k">Now</span><span class="v">${mid != null ? esc(fmtPx(mid)) : "—"}</span></div><div><span class="k">Risk to stop</span><span class="v">${esc(riskPct)}</span></div><div><span class="k">Reward : risk</span><span class="v">${c.rr != null ? esc(Number(c.rr).toFixed(1)) + " : 1" : "—"}</span></div></div>
      <p class="dk-meta">Sent to the channel ${esc(ukF(act.sentAt || c.sentAt || c.t))} UK. ${esc(act.soWhat || "")}</p>
    </article>`;
  }

  /* 3 Dec 2026: every open row shows its status and live R. With no live quote the row uses the published delayed price
     (mids.json) and says so; a delayed price never marks a call Enter now or Skipped. */
  let usedDelayed = null;
  function openRow(c, fresh) {
    const mid = fresh ? T().midOf(c, mids) : null;
    const act = T().actionStatus(c, mid, { live: mid != null });
    const dm = mid == null && T().delayedMid ? T().delayedMid(c) : null;
    const px = mid != null ? mid : dm ? dm.px : null;
    const r = px != null && T().rOf ? T().rOf(c, px) : null;
    if (dm && r != null) usedDelayed = dm.at;
    const side = String(c.side || "").toUpperCase();
    const status = act.kind === "enter" ? "Enter now" : act.kind === "skipped" ? act.label : px != null ? "Open" : "Awaiting price";
    const rCell = r == null ? `<span class="r muted">—</span>` : `<span class="r ${r > 0.05 ? "up" : r < -0.05 ? "down" : ""}"${dm ? ` title="Delayed price from ${esc(hm(dm.at))} UK"` : ""}>${sR(r, 1)}${dm ? "<sup>*</sup>" : ""}</span>`;
    const key = window.TTLEvents ? window.TTLEvents.callKey(c) : "";
    return `<li><a class="c rowlink" href="calls.html#call-${esc(key)}"><b>${esc(coinName(c.coin))}</b> <span class="dk-side ${side === "LONG" ? "up" : "down"}">${esc(side)}</span></a>
      <span class="l mono">${esc(fmtPx(c.entry))} → ${esc(fmtPx(c.target))} · stop ${esc(fmtPx(c.stop))}</span>
      <span class="s${act.kind === "enter" ? " enter" : ""}">${esc(status)}</span>${rCell}<span class="t mono">${esc(ukF(act.sentAt || c.sentAt || c.t))}</span></li>`;
  }

  function counterPanel(c) {
    const k = c && c.counter;
    if (!k) return "";
    const side = String(c.side || "").toUpperCase(), opp = side === "LONG" ? "short" : "long";
    const rows = [];
    rows.push([`4-hour close beyond ${fmtPx(c.stop)}`, "Stop"]);
    if (k.of != null) rows.push([k.opp ? `${nWord(k.opp)} graded wallet${k.opp === 1 ? "" : "s"} now ${opp} ${coinName(c.coin)}` : `No graded wallet is ${opp} ${coinName(c.coin)} yet`, `<span class="${k.opp ? (side === "LONG" ? "down" : "up") : "muted"}">${k.opp || 0} of ${k.of}</span>`]);
    else rows.push([`No graded-wallet read on ${coinName(c.coin)}`, "—"]);
    if (k.fundingApr != null) rows.push([k.crowd || (k.fundingApr >= 0 ? "Longs paying funding" : "Shorts paying funding"), `${k.fundingApr > 0 ? "+" : k.fundingApr < 0 ? "−" : ""}${Math.abs(k.fundingApr).toFixed(1)}% APR`]);
    if (k.topShare != null) rows.push([k.topShare >= 50 ? `One wallet holds most of the tracked ${coinName(c.coin)} position` : `Largest single wallet's share of tracked ${coinName(c.coin)}`, `${k.topShare}%${k.posN ? ` of ${k.posN}` : ""}`]);
    if (k.similar && k.similar.n) rows.push([`Live record of ${k.similar.label}`, `${k.similar.n} resolved · ${sR(k.similar.avgR)} avg`]);
    return `<section class="ttl-card dk-counter" aria-label="What would change our mind"><div class="kicker-h">What would change our mind · ${esc(coinName(c.coin))}</div>
      <ul>${rows.map(([a, b]) => `<li><span>${esc(a)}</span><span class="v">${b}</span></li>`).join("")}</ul></section>`;
  }

  function recordLine(rec) {
    if (!rec || !rec.totals) return `<section class="ttl-card dk-rec"><div class="dk-h"><h2>Record</h2><span class="kicker-h">Trade Desk calls only</span></div><p>The record file could not be reached.</p></section>`;
    const t = rec.totals;
    const first = (rec.calls || [])[0];
    const since = first ? new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short" }).format(new Date(first.sentAt)) : "";
    const body = !t.closed
      ? `${t.n} calls posted${since ? " since " + since : ""}. None resolved yet, so there is no win rate to quote.`
      : `${t.n} calls posted${since ? " since " + since : ""}. ${t.closed} resolved, ${t.open} open: ${sR(t.totalR)} in total after costs.`;
    return `<section class="ttl-card dk-rec"><div class="dk-h"><h2>Record</h2><span class="kicker-h">Trade Desk calls only</span></div>
      <p>${esc(body)} ${t.closed < 30 ? esc("We need 30 resolved calls before the record says anything.") : ""} <a class="ttl-link" href="systems.html">Full record ›</a></p></section>`;
  }

  /* Round 4: daily trail of the long-short lean (graded wallets, size-weighted), restored as a sparkline. */
  function trail(c) {
    const t = (c.trail || []).filter((v) => v != null);
    if (t.length < 2) return "";
    const W = 64, H = 20, X = (i) => 2 + i * (W - 4) / (t.length - 1), Y = (v) => 2 + (1 - (Number(v) + 1) / 2) * (H - 4);
    const d = t.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join(" ");
    const last = t[t.length - 1], col = last < 0 ? "#F0605D" : last > 0 ? "#34D399" : "#8B9AAB";
    return `<svg class="dk-spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(coinName(c.coin))} lean over the last ${t.length} days"><line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="#2A3340"/><path d="${d}" fill="none" stroke="${col}" stroke-width="1.5"/><circle cx="${X(t.length - 1)}" cy="${Y(last)}" r="2" fill="${col}"/></svg>`;
  }
  function posRow(c) {
    const tot = (c.ntlL || 0) + (c.ntlS || 0);
    const shortShare = tot ? Math.round(100 * c.ntlS / tot) : 50;
    const lead = shortShare > 50 ? "short" : shortShare < 50 ? "long" : "flat";
    const pct = lead === "short" ? shortShare : 100 - shortShare;
    const sub = `${c.ns || 0} short · ${c.nl || 0} long${c.topShare != null ? ` · largest wallet ${c.topShare}%` : ""}`;
    return `<div class="dk-pos-row"><span class="n">${esc(coinName(c.coin))}</span>
      <span class="bar"><i class="${lead === "short" ? "down" : "up"}" style="width:${Math.max(2, pct)}%"></i></span>
      <span class="p ${lead === "short" ? "down" : "up"}">${pct}% ${lead}</span>${trail(c)}<span class="sub">${esc(sub)}</span></div>`;
  }
  function posGroup(label, list, hint) {
    if (!list.length) return "";
    const hintBit = hint ? `<span>${esc(hint)}</span>` : "";
    return `<div class="dk-pos-group"><div class="dk-pos-lab">${esc(label)}${hintBit}</div>${list.map(posRow).join("")}</div>`;
  }
  function positioning(coins, at) {
    if (!coins || !coins.length) return `<section class="ttl-card dk-pos"><div class="dk-h"><h2>Positioning</h2></div><p>The latest graded-wallet read has not arrived yet.</p></section>`;
    const majors = coins.filter((c) => c.major || c.row === 1);
    const others = coins.filter((c) => !(c.major || c.row === 1));
    const row1 = majors.length ? majors : coins;
    const row2 = majors.length ? others : [];
    return `<section class="ttl-card dk-pos"><div class="dk-h"><h2>Positioning</h2><span class="kicker-h">Graded wallets · share of open notional${at ? " · " + esc(hm(at)) + " UK" : ""}</span></div>
      <div class="dk-pos-list">${posGroup("Row 1 · Majors", row1)}${posGroup("Row 2 · Non-majors", row2, "Top 4 by notional, 5+ wallets")}</div>
      <p class="dk-foot">The small line is the daily lean over the days stored so far (centre line = flat). When one wallet holds most of a coin's notional, the bar is one trader's view, not a crowd.</p></section>`;
  }

  /* Mobile batch 1: the four "How this works" cards live on Method (learn.html); Desk keeps one row. */
  function howItWorks() {
    return `<a class="ttl-card dk-howrow" href="learn.html"><span>How we pick calls</span><span class="chev" aria-hidden="true">›</span></a>`;
  }

  let DATA = null;
  async function render() {
    const get = window.TTLShell && window.TTLShell.getData;
    if (!get) return;
    if (T().loadOfficial) await T().loadOfficial();
    DATA = await Promise.all([get("glance.json", { fresh: true }), get("calls.json", { fresh: true }), get("record.json", { fresh: true })]);
    paint();                       /* paint straight away without prices, then again once a quote arrives */
    await T().fetchMids(mids);
    paint();
  }
  function paint() {
    if (!DATA) return;
    usedDelayed = null;
    const [g, calls, rec] = DATA;
    const fresh = T().quoteFresh();
    const coins = (g && g.compass && g.compass.coins) || [];
    const open = ((calls && calls.calls) || []).filter((c) => T().isOpenCall(c) && T().isOfficial(c))
      .sort((a, b) => (b.sentAt || b.t) - (a.sentAt || a.t));
    const featured = T().pickFeatured(open, mids, fresh);
    const act = featured ? T().actionStatus(featured, fresh ? T().midOf(featured, mids) : null, { live: fresh }) : null;
    const dn = note(open, featured, act, coins, fresh);
    const at = (calls && calls.at) || (g && g.at);
    const kick = $("homeKicker"); if (kick) kick.textContent = "Desk note" + (at ? " · " + hm(at) + " UK" : "");
    const h1 = $("homeHeadline");
    if (h1) { const m = /^(\d+ open calls?\.) (.+)$/.exec(dn.h); h1.innerHTML = m ? esc(m[1]) + ' <span class="dk-hl2">' + esc(m[2]) + "</span>" : esc(dn.h); }
    const lede = $("homeLede"); if (lede) lede.textContent = dn.s;
    /* Mobile batch 3: three desk numbers under the headline, then the one-line desk note. Channel record only
       (record.json): open calls, calls resolved in the last 7 days, and the hit rate with its sample size. */
    const tl = $("homeTiles");
    if (tl) {
      const t = rec && rec.totals;
      const wk = t ? t.closed : 0;   /* all scored Trade Desk calls: the same number Calls > Resolved and Record show */
      const tile = (k, v, sub) => `<div class="dk-tile"><span class="k">${esc(k)}</span><span class="v">${v}</span>${sub ? `<span class="s">${esc(sub)}</span>` : ""}</div>`;
      tl.innerHTML = tile("Open calls", String(open.length), "posted to Telegram")
        + tile("Resolved", rec ? String(wk) : "—", "all Trade Desk calls")
        + tile("Win rate", t && t.closed ? esc(String(t.win)) + "%" : "—", t ? (t.closed ? "of " + t.closed + " resolved" : "none resolved") : "record unavailable");
    }
    const main = $("homeLiveCall");
    if (main) {
      const others = featured ? open.filter((c) => c !== featured) : open;
      const showFeatured = featured && act && act.kind === "enter";
      main.innerHTML = (showFeatured ? callCard(featured, fresh) + counterPanel(featured) : "")
        + (open.length && !showFeatured ? `<section class="ttl-card dk-open"><div class="dk-h"><h2>Open Trade Desk calls · ${open.length}</h2><a class="ttl-link" href="calls.html">All calls ›</a></div><ul>${open.map((c) => openRow(c, fresh)).join("")}</ul><p class="dk-foot">${fresh ? "R is measured from the live price." : usedDelayed ? "No live quote in the last two minutes. *R is measured from the delayed price at " + hm(usedDelayed) + " UK, and nothing is marked enter now." : "No live prices in the last two minutes, so nothing is marked enter now."} Shown until the desk scorer resolves them: +2R, the stop or 7 days. Tap a call for its detail.</p></section>` + counterPanel(open[0])
          : (showFeatured && others.length ? `<section class="ttl-card dk-open"><div class="dk-h"><h2>Also open · ${others.length}</h2></div><ul>${others.map((c) => openRow(c, fresh)).join("")}</ul></section>` : ""))
        + (!open.length ? `<section class="ttl-card dk-open"><div class="dk-h"><h2>No open Trade Desk calls</h2><a class="ttl-link" href="calls.html">Calls ›</a></div><p>Nothing to do right now. Logged ideas that were not posted are on the Calls page under Not posted.</p></section>` : "");
    }
    const sn = $("homeSince"); if (sn && window.TTLEvents && !sn.dataset.busy) { sn.dataset.busy = "1"; window.TTLEvents.renderSince(sn).finally(() => { delete sn.dataset.busy; }); }
    const r = $("homeRecord"); if (r) r.innerHTML = recordLine(rec);
    const p = $("homeRegime"); if (p) p.innerHTML = positioning(coins, g && g.at);
    const h = $("homeHow"); if (h && !h.dataset.done) { h.innerHTML = howItWorks(); h.dataset.done = "1"; }
    const st = $("status"); if (st) { st.textContent = "Desk · Trade Desk calls and graded-wallet data"; st.className = ""; }
  }

  function start() {
    const go = () => render().catch(() => {});
    let dt = null; document.addEventListener("ttl:data", (e) => { if (/^(glance|calls|record|official)\.json$/.test(e.detail && e.detail.name)) { clearTimeout(dt); dt = setTimeout(go, 150); } });
    if (window.TTLShell) go(); else document.addEventListener("DOMContentLoaded", () => setTimeout(go, 0));
    setInterval(go, 60 * 1000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
