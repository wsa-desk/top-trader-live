/* Shared public-site helpers. Desk and Grok $200 bot data only.
   Chase gate matches wallet_board/fresh_move_check.py (Renny, 29 Nov 2026):
   market entry only while price is still near the fill (≤ 0.5× the original
   entry-to-stop risk in favour, ≤ 1.0× against). Otherwise the call is skipped — never a
   rest-and-wait limit / "wait for zone". */
(() => {
  const MAX_FAV = 0.5;
  const MAX_ADV = 0.3;   /* round 3 (A7): skip once price is 0.3R against the entry */
  const QUOTE_MAX_MS = 120 * 1000; /* round 3 (A5): Enter now needs a quote under two minutes old */
  let midsAt = 0, quoteFailedAt = 0;

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  const uk = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London", day: "numeric", month: "short",
    hour: "2-digit", minute: "2-digit", hour12: false
  });
  const ukLong = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: false
  });

  const coinName = (c) => String(c || "").replace(/^xyz:/, "");
  const usd = (n) => {
    n = Math.abs(Number(n) || 0);
    if (n >= 1e9) return "$" + (n / 1e9).toFixed(1) + "B";
    if (n >= 1e6) return "$" + (n / 1e6).toFixed(1) + "M";
    if (n >= 1e3) return "$" + (n / 1e3).toFixed(0) + "k";
    return "$" + n.toFixed(0);
  };
  const num = (x) => { const n = Number(x); return Number.isFinite(n) ? n : null; };
  const fmtPx = (p) => {
    p = num(p);
    if (p == null) return "—";
    /* Mobile batch 1 (30 Nov 2026): about 4 significant figures. Whole numbers from 1,000 up. */
    const a = Math.abs(p);
    if (a >= 1000) return Math.round(p).toLocaleString("en-GB");
    const d = a >= 100 ? 1 : a >= 10 ? 2 : a >= 1 ? 3 : null;
    const t = d != null ? p.toFixed(d) : p.toPrecision(4);
    return t.includes(".") ? t.replace(/0+$/, "").replace(/\.$/, "") : t;
  };
  const R = (n, d = 1) => {
    n = Number(n);
    if (!Number.isFinite(n)) return "—";
    return (n > 0 ? "+" : "") + n.toFixed(d) + "R";
  };
  const clsR = (n) => !Number.isFinite(Number(n)) ? "" : Number(n) >= 0 ? "pos" : "neg";
  const ago = (t, now) => {
    const m = Math.max(0, Math.round(((now || Date.now()) - t) / 60000));
    if (m < 1) return "now";
    if (m < 60) return m + "m";
    const h = Math.round(m / 60);
    if (h < 24) return h + "h";
    return Math.round(h / 24) + "d";
  };
  const hoursOld = (t, now) => (Math.max(0, (now || Date.now()) - t) / 3600000);
  const shortPct = (size) => Math.round((1 - (Number(size) || 0)) / 2 * 100);

  function scrub(text) {
    return String(text || "")
      .replace(/\s*You'?re (short|long) [A-Za-z0-9:.]+\.?\s*/gi, " ")
      .replace(/\s*your (book|position|accounts|edge plan|trading)\b/gi, " ")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  /* Live mid only. Stored mark/px on the call is never used for actionability. */
  function midOf(c, mids) {
    if (!c || !mids) return null;
    const keys = [c.coin, coinName(c.coin), String(c.coin || "").replace(/^xyz:/, "")];
    for (const k of keys) { const v = num(mids[k]); if (v != null) return v; }
    return null;
  }

  /* 3 Dec 2026 (site audit P1): when the browser's own Hyperliquid call fails (429 on a shared IP, blocked, offline) the page
     falls back to mids.json, published from the desk's last snapshot. Delayed prices are shown with their time and an R figure,
     but never count as a live quote: Enter now and Skipped stay gated on a real quote under two minutes old. */
  let fbAt = 0, fbMids = null;
  async function loadFallbackMids() {
    try { const o = window.TTLData ? await window.TTLData.get("mids.json") : null; if (o && o.mids) { fbMids = o.mids; fbAt = Number(o.at) || 0; } } catch { /* keep none */ }
  }
  function delayedMid(c) {
    if (quoteFresh() || !fbMids || !fbAt) return null;
    const px = midOf(c, fbMids);
    return px == null ? null : { px, at: fbAt };
  }
  function rOf(c, px) {
    const side = String((c && c.side) || "").toUpperCase(), e = num(c && c.entry), st = num(c && c.stop), p = num(px);
    if (e == null || st == null || p == null || !Math.abs(e - st)) return null;
    return (side === "LONG" ? p - e : e - p) / Math.abs(e - st);
  }
  async function fetchMids(into) {
    const mids = into || {};
    const post = async (body) => {
      for (let i = 0; i < 2; i++) {
        try {
          const r = await fetch("https://api.hyperliquid.xyz/info", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
          });
          if (r.status === 429) { await new Promise((res) => setTimeout(res, 1500 * (i + 1))); continue; }
          if (!r.ok) return false;
          const o = await r.json();
          if (o && typeof o === "object") { for (const k of Object.keys(o)) mids[k] = o[k]; return true; }
          return false;
        } catch { await new Promise((res) => setTimeout(res, 800)); }
      }
      return false;
    };
    const ok = await Promise.all([post({ type: "allMids" }), post({ type: "allMids", dex: "xyz" })]);
    if (ok[0]) { midsAt = Date.now(); try { document.dispatchEvent(new CustomEvent("ttl:quote")); } catch { /* old browser */ } }
    else { quoteFailedAt = Date.now(); if (!midsAt || Date.now() - midsAt > QUOTE_MAX_MS) { for (const k of Object.keys(mids)) delete mids[k]; midsAt = 0; } await loadFallbackMids(); try { document.dispatchEvent(new CustomEvent("ttl:quote")); } catch { /* old browser */ } }
    return mids;
  }
  function markQuote() { midsAt = Date.now(); try { document.dispatchEvent(new CustomEvent("ttl:quote")); } catch { /* old browser */ } }
  function quoteFailed() { return !!quoteFailedAt && (!midsAt || quoteFailedAt > midsAt); }
  function quoteAge() { return midsAt ? Date.now() - midsAt : null; }
  function quoteFresh() { return !!midsAt && Date.now() - midsAt < QUOTE_MAX_MS; }

  const ENTER_MAX_MS = 2 * 3600 * 1000;
  const officialIndex = { byId: new Map(), notCalled: new Map(), ready: false, failed: false, at: null };
  let officialPromise = null;

  function callId(c) {
    if (!c) return "";
    if (c.id) return String(c.id);
    return [c.coin, String(c.side || "").toUpperCase(), c.t].join("|");
  }
  function altIds(c) {
    const id = callId(c);
    const out = id ? [id] : [];
    const coin = c && c.coin, side = String((c && c.side) || "").toUpperCase(), ts = c && c.t;
    if (coin && side && ts) {
      out.push([coin, side, ts].join("|"));
      out.push([coinName(coin), side, ts].join("|"));
      out.push(["OTE", coinName(coin), side, ts].join("|"));
    }
    return out;
  }
  function lookup(map, c) {
    for (const id of altIds(c)) if (map.has(id)) return map.get(id);
    return null;
  }
  function isOfficial(c) {
    if (!c) return false;
    if (c.official === true || c.channelSent === true) return true;
    if (c.official === false) return false;
    return !!lookup(officialIndex.byId, c);
  }
  function isNotCalled(c) {
    if (!c || isOfficial(c)) return false;
    if (c.notCalled === true) return true;
    return !!lookup(officialIndex.notCalled, c);
  }
  function officialSentAt(c) {
    const rec = lookup(officialIndex.byId, c);
    return (rec && (rec.sentAt || rec.t)) || (c && (c.sentAt || c.t)) || null;
  }
  function applyOfficial(d) {
    officialIndex.byId.clear();
    officialIndex.notCalled.clear();
    officialIndex.at = d && d.at;
    for (const r of (d && d.calls) || []) if (r && r.id) officialIndex.byId.set(String(r.id), r);
    for (const r of (d && d.notCalled) || []) if (r && r.id) officialIndex.notCalled.set(String(r.id), r);
  }
  async function loadOfficial() {
    if (officialPromise) return officialPromise;
    officialPromise = (async () => {
      if (window.TTLData) {
        const d = await window.TTLData.get("official.json");
        if (d && (Array.isArray(d.calls) || Array.isArray(d.notCalled))) { applyOfficial(d); officialIndex.ready = true; officialIndex.failed = false; return officialIndex; }
      }
      const bases = [...(window.TTL_DATA || []), new URL("./", location.href).pathname];
      for (const b of bases) {
        try {
          const r = await fetch(b + "official.json?t=" + Date.now(), { cache: "no-store" });
          if (!r.ok) continue;
          const d = await r.json();
          if (d && (Array.isArray(d.calls) || Array.isArray(d.notCalled))) {
            applyOfficial(d);
            officialIndex.ready = true;
            officialIndex.failed = false;
            return officialIndex;
          }
        } catch { /* next host */ }
      }
      officialIndex.ready = true;
      officialIndex.failed = true;
      return officialIndex;
    })();
    return officialPromise;
  }

  function isOpenCall(c) {
    const st = String((c && c.status) || "open").toLowerCase();
    return st === "open" || st === "in_zone" || st === "warn";
  }

  /* Public action status.
     Enter now only for official Trade Desk calls, only with a live quote,
     only while price is still near the fill against the original entry-to-stop risk,
     and only within about two hours of the send. */
  function actionStatus(c, mid, opts) {
    const side = String((c && c.side) || "").toUpperCase();
    const entry = num(c && (c.entry != null ? c.entry : c.fill_px));
    const stop = num(c && c.stop);
    const target = num(c && c.target);
    const fresh = (opts && opts.quoteAt != null) ? (((opts.now) || Date.now()) - opts.quoteAt < QUOTE_MAX_MS) : quoteFresh();
    const live = !!(opts && opts.live) && fresh && mid != null && num(mid) != null;
    const px = live ? num(mid) : null;
    const closed = c && !isOpenCall(c);
    const official = isOfficial(c);
    const sentAt = officialSentAt(c);
    const base = {
      side, entry, stop, target, mid: px,
      favR: null, actionable: false, kind: "pending",
      chip: "UPDATING", cls: "wait", official: official,
      sentAt: sentAt,
      label: "Price updating",
      soWhat: "Entry, stop and target are shown. There is no price quote from the last two minutes, so this is not marked as an entry."
    };
    if (closed) {
      const raw = String(c.status || "closed").toLowerCase();
      const MAP = { hit: "2R reached", target: "2R reached", stopped: "Stopped", stop: "Stopped", expired: "Timed out after 7 days", void: "Not filled" };
      const st = MAP[raw] || raw.replace(/_/g, " ");
      const rTxt = (c.R != null && isFinite(Number(c.R))) ? " · " + (Number(c.R) >= 0 ? "+" : "") + Number(c.R).toFixed(2) + "R" : "";
      return Object.assign(base, {
        kind: "closed", chip: st.toUpperCase(), cls: raw === "hit" || raw === "target" ? "up" : (raw === "stopped" || raw === "stop" ? "down" : "muted"),
        label: st.charAt(0).toUpperCase() + st.slice(1) + rTxt,
        soWhat: "Resolved by the desk scorer on 5-minute candles" + (c.resolvedAt ? " at " + uk.format(new Date(c.resolvedAt)) + " UK" : "") + ".",
        actionable: false
      });
    }
    if (!official) {
      if (isNotCalled(c)) {
        return Object.assign(base, {
          kind: "not_called", chip: "NOT CALLED", cls: "muted",
          label: "Not called",
          soWhat: "This idea was not sent to the Trade Desk channel, so it is not an official entry."
        });
      }
      return Object.assign(base, {
        kind: "tracked", chip: "TRACKED IDEA", cls: "muted",
        label: "Tracked idea",
        soWhat: "This is a tracked idea. It was not posted to the Trade Desk channel."
      });
    }
    if (!live || px == null || entry == null || stop == null) return base;
    const risk = Math.abs(entry - stop);
    if (!risk) {
      return Object.assign(base, {
        kind: "skipped", chip: "SKIPPED", cls: "skipped",
        label: "Skipped: price ran from entry",
        soWhat: "The original stop sits on the fill, so there is no usable risk distance."
      });
    }
    const fav = side === "LONG" ? (px - entry) : (entry - px);
    const favR = fav / risk;
    base.favR = favR;
    const ran = fav > MAX_FAV * risk || -fav > MAX_ADV * risk;
    if (ran) {
      return Object.assign(base, {
        kind: "skipped", chip: "SKIPPED", cls: "skipped",
        label: favR > 0 ? "Skipped: price ran from entry" : "Skipped: price moved against the entry",
        soWhat: favR > 0 ? "Price is more than 0.5R past the entry in our favour. The reward left no longer pays for the risk." : "Price is more than 0.3R against the entry. The call stays open on the desk, but a new entry here takes on more risk than the call was built for."
      });
    }
    if (sentAt && ((opts && opts.now) || Date.now()) - sentAt > ENTER_MAX_MS) {
      return Object.assign(base, {
        kind: "open", chip: "OPEN", cls: "wait",
        label: "Open",
        soWhat: "This official call is still close to the fill. More than two hours have passed since it was sent, so it is no longer marked enter now."
      });
    }
    return Object.assign(base, {
      kind: "enter", chip: "ENTER NOW", cls: "enter",
      label: "Enter now near " + fmtPx(px),
      soWhat: "Price remains close to the fill, so a market entry is still valid.",
      actionable: true
    });
  }

  function pickFeatured(list, mids, live) {
    const open = (list || []).filter((c) => isOpenCall(c) && isOfficial(c));
    if (!open.length) return null;
    const rank = (c) => {
      const a = actionStatus(c, midOf(c, mids), { live: !!live });
      let s = 0;
      if (a.kind === "enter") s += 100;
      if (a.kind === "open") s += 70;
      if (a.kind === "pending") s += 40;
      if (c.major) s += 20;
      if (c.tier === "A+" || c.aPlus) s += 5;
      s += (Number(c.t) || 0) / 1e13;
      return s;
    };
    const ranked = open.slice().sort((a, b) => rank(b) - rank(a));
    for (const c of ranked) {
      const a = actionStatus(c, midOf(c, mids), { live: !!live });
      if (a.kind === "skipped" || a.kind === "closed" || a.kind === "tracked" || a.kind === "not_called") continue;
      return c;
    }
    return null;
  }

  function laneMeaning(status, n, need, r) {
    if (status === "PROVEN") return "Cleared the published bar. Keep it, and do not treat a single week as the last word.";
    if (status === "CUT") return "Sample is large enough and the 95% CI of average net R sits entirely below zero.";
    if (status === "UNTESTED") return "A confluence flag or a lane with no live sample yet. Untested until calls resolve.";
    if (status === "TOO EARLY") return "The public bot's own system. Too early to judge until 30 closed trades.";
    if (n === 1) return "One closed trade is not a record. Keep labelled testing.";
    if (n && n < 30) {
      if (Number(r) < 0) return "The live book is still too small to cut or promote. Paper until the backtest and the live sample agree.";
      return "A valid sample is not live proof. Still " + (need || (30 - n)) + " short of the bar.";
    }
    return "Still testing. A lane is only labelled PROVEN after 30 independent resolved calls and a 95% CI of average net R above zero.";
  }

  function systemLanes(cal, g, calls) {
    const minN = (cal && cal.minN) || 30;
    const proven = (cal && cal.proven) || [];
    const drops = (cal && cal.copyDrops) || [];
    const setup = (cal && cal.live && cal.live.setup) || {};
    const copy = (cal && cal.copy) || {};
    const series = (g && g.score && g.score.series) || {};
    const bot = (g && g.rules && g.rules.bot) || {};

    const fromBucket = (key, label, b, fallbackN, fallbackR, statusHint, meaning) => {
      const n = b && b.n != null ? b.n : (fallbackN || 0);
      const avg = b && b.avgRnet != null ? b.avgRnet : null;
      const tot = (b && b.totR != null) ? b.totR : (avg != null ? avg * n : (fallbackR != null ? fallbackR : null));
      const needN = b && b.need != null ? b.need : Math.max(0, minN - n);
      let status = "UNTESTED";
      if ((b && b.verdict === "PROVEN") || (proven || []).some((p) => (p.key || p) === key)) status = "PROVEN";
      else if ((drops || []).some((d) => (d.key || d) === key)) status = "CUT";
      else if (statusHint) status = statusHint;
      else if (b && b.verdict && b.verdict !== "NO DATA" && n > 0) status = "TESTING";
      else if (n > 0) status = "TESTING";
      const sample = n ? (n + " resolved") : "0 resolved";
      const need = n ? (needN + " more needed") : "No live sample";
      return {
        key, label, status, n, need: needN, needLabel: need, sample,
        r: tot, avg, meaning: meaning || laneMeaning(status, n, needN, tot)
      };
    };

    const edgeN = series.edge && series.edge.n || 0;
    const edgeR = series.edge && series.edge.totR;
    const aN = series.aplus && series.aplus.n || 0;
    const botN = (bot.main && bot.main.n) || 0;
    const botOpen = bot.openN || 0;

    const lanes = [
      fromBucket("wallet_trend4h", "Majority (wallets + 4-hour)", setup.wallet_trend4h, series.majority && series.majority.n, series.majority && series.majority.totR, null,
        "Paper until the backtest shows an edge. Live sample is too small to judge."),
      fromBucket("trend4h_ote", "4-hour trend (OTE)", setup.trend4h_ote, series.trend4h && series.trend4h.n, series.trend4h && series.trend4h.totR, null,
        "A valid backtest is not live proof. Still short of the bar."),
      fromBucket("edge", "Edge engine", null, edgeN, edgeR, edgeN ? "TESTING" : "UNTESTED",
        "The weakest live book so far — still not a large enough sample to cut or promote."),
      fromBucket("copy", "Copy", copy.all, series.copy && series.copy.n, series.copy && series.copy.totR, null,
        "One closed trade is not a record. Keep labelled testing."),
      fromBucket("aplus", "A+ flag", null, aN, series.aplus && series.aplus.totR, aN ? "TESTING" : "UNTESTED",
        "A+ is a confluence flag. Position size stays at the usual risk. The flag stays untested until those calls resolve."),
      {
        key: "grok", label: "Grok $200 bot",
        status: botN >= 30 ? "TESTING" : (botN > 0 || botOpen > 0 ? "TOO EARLY" : "UNTESTED"),
        n: botN, need: Math.max(0, minN - botN),
        needLabel: botN ? (Math.max(0, minN - botN) + " more needed") : "No live sample",
        sample: botN ? (botN + " closed") : (botOpen ? (botOpen + " open · none closed") : "0 closed"),
        r: bot.main && bot.main.totR, avg: bot.main && bot.main.avgR,
        meaning: "The public bot's own 4-hour system. Too early to judge until 30 closed trades."
      }
    ];
    // Don't invent a "weakest" meaning when edge is actually the only positive book.
    if (edgeN && (edgeR == null || edgeR >= 0)) {
      lanes[2].meaning = laneMeaning("TESTING", edgeN, Math.max(0, minN - edgeN), edgeR);
    }
    if ((copy.all && copy.all.n > 1) || (series.copy && series.copy.n > 1)) {
      lanes[3].meaning = laneMeaning("TESTING", lanes[3].n, lanes[3].need, lanes[3].r);
    }
    return { minN, proven, drops, lanes };
  }


  function ukHM(t) {
    if (!t) return "";
    return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(t));
  }

  function resolveWalletStatus(live, snap) {
    const ds = (live && live.dataStatus) || (snap && snap.dataStatus);
    if (ds && ds.status) return ds;
    const h = snap && snap.health;
    if (!h) return null;
    let worst = "ok", last = null;
    for (const k of ["wallet_fills", "hl_wallets"]) {
      const row = h[k];
      if (!row) continue;
      if (row.verified) last = last == null ? row.verified : Math.max(last, row.verified);
      if (row.status === "broken") worst = "broken";
      else if (row.status === "degraded" && worst === "ok") worst = "degraded";
    }
    if (worst === "ok") return { status: "ok", fresh: true, delayed: false, lastOkAt: last, source: "hyperliquid" };
    return { status: "delayed", fresh: false, delayed: true, lastOkAt: last, source: "hyperliquid" };
  }

  function walletPanelMode(st, hasRows) {
    const s = st || {};
    const delayed = s.status === "delayed" || s.status === "broken" || s.fresh === false || s.delayed === true;
    const fallback = s.status === "fallback" || s.source === "hypurrscan" || s.secondary === true;
    if (hasRows && fallback) return "rows-fallback";
    if (hasRows) return "rows";
    if (delayed || fallback || s.status === "broken") return "delayed";
    return "quiet";
  }

  function lastUpdatedPhrase(st) {
    const at = st && (st.lastOkAt || st.lastHlOkAt);
    if (!at) return "Last updated time unknown";
    return "Last updated " + ukHM(at) + " UK";
  }

  function delayedEmptyHtml(kind) {
    const st = arguments.length > 1 ? arguments[1] : null;
    const when = lastUpdatedPhrase(st);
    return `<div class="ttl-empty ttl-delayed"><h3>Data delayed</h3><p>${esc(when)}. Wallet reads did not come back on this refresh, so this is not a quiet book.</p></div>`;
  }

  function delayedNote(st) {
    const s = st || {};
    if (s.status === "fallback" || s.secondary) {
      const hl = s.lastHlOkAt ? (" Last Hyperliquid update " + ukHM(s.lastHlOkAt) + " UK.") : "";
      return "Secondary public source · delayed." + hl;
    }
    if (s.status === "delayed" || s.fresh === false) return lastUpdatedPhrase(s) + ". Wallet data is delayed.";
    return "";
  }

  function countsFromLanes(lanes) {
    const c = { PROVEN: 0, TESTING: 0, UNTESTED: 0, "TOO EARLY": 0, CUT: 0 };
    for (const l of lanes) c[l.status] = (c[l.status] || 0) + 1;
    return { proven: c.PROVEN, testing: c.TESTING + c["TOO EARLY"], untested: c.UNTESTED, cut: c.CUT };
  }

  window.TTL = {
    MAX_FAV, MAX_ADV, esc, uk, ukLong, coinName, usd, num, fmtPx, R, clsR, ago, hoursOld,
    shortPct, scrub, midOf, fetchMids, isOpenCall, isOfficial, isNotCalled,
    officialSentAt, loadOfficial, actionStatus, pickFeatured, ENTER_MAX_MS, QUOTE_MAX_MS, quoteAge, quoteFresh, markQuote, quoteFailed, delayedMid, rOf,
    systemLanes, countsFromLanes, laneMeaning,
    ukHM, resolveWalletStatus, walletPanelMode, lastUpdatedPhrase, delayedEmptyHtml, delayedNote
  };
})();
