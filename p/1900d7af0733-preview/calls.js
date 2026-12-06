/* Calls today (28 Nov 2026). Renders #callsToday above the alerts: every call logged in the current UK day, newest first.
   Reads calls.json (box: live_site_notes/calls_today.py, snapshot schedule) from the free data host, then the bundled copy.
   Each call shows the rule's cached backtest (n, win, avg R, verdict), the live running record, and graded wallets on that side (grade + 30d PnL).
   The three old gates (weekend / PAPER / trend) are flags, not blocks: every logged call is a call.
   Round 3 (30 Nov 2026): status comes from the desk scorer only (calls.json, first passage on 5m candles); the last price never resolves a call.
   Every open Trade Desk call shows until resolved, whatever day it was sent. Enter now needs a quote under two minutes old.
   Shows coin, side, entry (fill), stop, target, status and R of the call only. Never his sizes, $ PnL, leverage, liquidation prices or addresses.
   No-limit rule (29 Nov 2026): if price is still near the fill (chase gate) the status is "Enter now near X"; otherwise "Skipped: price ran from entry". Never "wait for zone".
   Fails closed: unreachable/stale data shows a warning, never old calls as current. Remove = delete calls.js, calls.css and the 3 tags in index.html. */
(function () {
  "use strict";
  const BASE = new URL("./", location.href).pathname, STALE_MIN = 40;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const dayK = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" });
  const tK = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" });
  const wdK = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short" });
  /* Mobile batch 1: one price format across the site (about 4 significant figures, core.js fmtPx). */
  const px = (x) => (x == null ? "–" : window.TTL && window.TTL.fmtPx ? window.TTL.fmtPx(x) : String(Number(Number(x).toPrecision(4))));
  let D = null, mids = {};
  async function getJSON(name) {
    if (window.TTLShell && window.TTLShell.getData) return window.TTLShell.getData(name, { fresh: true });
    for (const b of [...(window.TTL_DATA || []), BASE]) { try { const r = await fetch(b + name + "?t=" + Date.now(), { cache: "no-store" }); if (r.ok) return await r.json(); } catch { /* next */ } }
    return null;
  }
  async function getMids() {
    if (window.TTL && window.TTL.fetchMids) { await window.TTL.fetchMids(mids); return; }
    mids = {};
  }
  const fresh = () => !!(window.TTL && window.TTL.quoteFresh && window.TTL.quoteFresh());
  function midOf(c) {
    if (window.TTL) return window.TTL.midOf(c, mids);
    const keys = [c.coin, String(c.coin || "").replace(/^xyz:/, "")];
    for (const k of keys) { const v = Number(mids[k]); if (Number.isFinite(v)) return v; }
    return null;
  }
  function live(c) {
    if (c.status !== "open") {
      const a = window.TTL ? window.TTL.actionStatus(c, null, {}) : null;
      return { k: a ? a.label : String(c.status), cls: c.status === "hit" ? "ok" : c.status === "stopped" ? "bad" : "mut", r: c.R, act: a };
    }
    const m = fresh() ? midOf(c) : null;
    const d = c.side === "LONG" ? 1 : -1, risk = Math.abs((c.entry || 0) - (c.stop || 0));
    const nowR = m != null && risk ? d * (m - c.entry) / risk : null;
    const act = window.TTL ? window.TTL.actionStatus(c, m, { live: m != null }) : null;
    if (act && act.kind === "enter") return { k: act.label, cls: "ok", r: nowR, act };
    if (act && act.kind === "skipped") return { k: act.label, cls: "mut", r: nowR, act };
    if (act && act.kind === "open") return { k: act.label, cls: "open", r: nowR, act };
    if (act && act.kind === "pending") return { k: "Open", cls: "open", r: nowR, act }; /* batch 1: price status is page-level */
    if (act && act.kind === "not_called") return { k: "Not called", cls: "mut", r: nowR, act };
    if (act && act.kind === "tracked") return { k: "Tracked idea", cls: "mut", r: nowR, act };
    return { k: "Open", cls: "open", r: nowR, act };
  }
  function badgeCls(b) { b = (b || "").toUpperCase(); return b === "VALID" || b === "LIVE" ? "ok" : b === "INVALID" || b === "PAUSED" ? "bad" : "warn"; }
  function btLine(c) {
    const f = c.backtest || (D && D.rule) || {};
    const wr = f.win != null ? f.win + "% win" : "no win rate";
    const ar = f.avgR != null ? (f.avgR > 0 ? "+" : "") + Number(f.avgR).toFixed(2) + " avg R" : "no avg R";
    const badge = f.badge || f.status || "NOT YET PROVEN";
    let s = `Backtest: ${esc((f.label || "wallet agreement + 4-hour trend").replace(/TREND4H/g, "4-hour trend"))} · ${f.n || 0} trades, ${esc(wr)}, ${esc(ar)}`;
    const sl = f.slice;
    if (sl && sl.n) s += ` · ${esc(sl.scope)}: ${sl.n} trades, ${sl.win != null ? sl.win + "% win" : ""}${sl.avgR != null ? ", " + (sl.avgR > 0 ? "+" : "") + Number(sl.avgR).toFixed(2) + " avg R" : ""}`;
    return s + ` <span class="ct-badge ${badgeCls(badge)}">${esc(badge)}</span>${f.status && f.status !== "LIVE" && f.status !== badge ? ` <span class="ct-badge ${badgeCls(f.status)}">${esc(f.status)}</span>` : ""}`;
  }
  function liveLine(c) {
    const L = c.live || {}, r = L.rule || {}, co = L.coin || {};
    const bit = (x, label) => !x || !x.n ? `${label}: no closed trades yet${x && x.open ? " (" + x.open + " open)" : ""}` : `${label}: ${x.n} closed, ${x.win}% win, ${(x.avgR > 0 ? "+" : "") + Number(x.avgR).toFixed(2)} avg R`;
    return esc(bit(r, "Live") + (co && (co.n || co.open) ? " · " + bit(co, "this coin") : ""));
  }
  function walletLine(c) {
    const ws = c.wallets || [];
    if (!ws.length) return "No graded wallet currently on this side.";
    return "On this side: " + ws.map((w) => `<span class="ct-w"><b>${esc(w.who)}</b> <span class="ct-tier ${esc(w.tier)}">${esc(w.tier || "")}</span>${w.pnl30s ? ` <span class="ct-pnl">${esc(w.pnl30s)} 30d</span>` : " <span class=\"muted\">no 30d</span>"}</span>`).join(" · ");
  }

  function macroLine(c) {
    const m = c.macro || {};
    const verd = m.verdict || "";
    const line = m.line || c.macroLine || "";
    if (!line) return "";
    const badge = verd ? ` <span class="ct-verdict ${esc(verd)}" title="Informational only — never blocks the call.">${esc(verd)}</span>` : "";
    const squeeze = m.lean && m.lean.squeeze ? ` <span class="ct-flagchip ct-squeeze" title="80%+ of the graded roster is already on one side.">SQUEEZE RISK</span>` : "";
    return `Sentiment / macro${badge}${squeeze}<div class="ct-macbody">${esc(line)}</div>`;
  }
  function timingLive(c, mid) {
    const act = window.TTL ? window.TTL.actionStatus(c, mid, { live: mid != null }) : null;
    if (!act) return {};
    if (act.kind === "enter") return { verdict: act.label, why: act.soWhat, cls: "GOOD" };
    if (act.kind === "skipped") return { verdict: act.label, why: act.soWhat, cls: "SKIP" };
    return { verdict: act.label, why: act.soWhat, cls: "WAIT" };
  }
  function timingLine(c) {
    if (c.status !== "open") return "";
    const t = timingLive(c, midOf(c));
    if (!t || !t.verdict) return "";
    const cls = t.cls || "WAIT";
    return `Status: <span class="ct-timing ${cls}">${esc(t.verdict)}</span>${t.why ? " — " + esc(t.why) : ""}`;
  }
  const MAJORS = new Set(["BTC", "ETH", "SOL", "HYPE"]);
  function isMajor(c) {
    const n = String(c.coin || "").replace(/^xyz:/, "").toUpperCase();
    return MAJORS.has(n) || !!c.major;
  }
  function bucketOf(c) {
    const s = live(c);
    const k = (s.act && s.act.kind) || "";
    if (c.status && c.status !== "open") return "resolved";
    if (k === "enter") return "act";
    if (k === "open") return "open";
    if (k === "pending") return "pending";
    if (k === "skipped") return "skip";
    if (k === "not_called") return "not_called";
    return "tracked";
  }
  function sortCalls(list) {
    const rank = { act: 0, open: 1, pending: 2, skip: 3, not_called: 4, tracked: 5, resolved: 6 };
    return list.slice().sort((a, b) => {
      const da = rank[bucketOf(a)] - rank[bucketOf(b)];
      if (da) return da;
      const ma = isMajor(b) - isMajor(a);
      if (ma) return ma;
      return b.t - a.t;
    });
  }
  function callFacts(c, act, mid) {
    const official = !!(act && act.official);
    const sent = official ? ((act && act.sentAt) || c.sentAt || c.t) : c.t;
    const bits = [];
    if (sent) {
      const age = window.TTL && window.TTL.ago ? window.TTL.ago(sent) : "";
      bits.push((official ? "Sent to the channel " : "Logged ") + (age && age !== "now" ? age + " ago" : "just now") + " (" + dayTime(sent) + " UK)");
    }
    if (c.entry != null) bits.push("Original entry " + px(c.entry));
    if (c.status === "open" && mid != null) bits.push("Current price " + px(mid));
    if (c.stop != null) bits.push("Invalidation " + px(c.stop));
    return `<p class="ttl-call-meta">${esc(bits.join(". ") + ".")}</p>`;
  }
  function dayTime(ms) {
    const d = new Date(ms);
    return dayK.format(d) === dayK.format(new Date()) ? tK.format(d) : wdK.format(d) + " " + tK.format(d);
  }
  function rrTxt(c) {
    const a = c.rr != null ? Number(c.rr).toFixed(1) : null;
    return a ? a + " to 1" : "—";
  }
  /* Mobile batch 2 (30 Nov 2026): each call is one compact trading row. Coin and side, then entry, target and stop in
     tabular numerals. The whole row is a <details> summary: tap it for the rationale, invalidation and history.
     Enter now (yellow) still only ever comes from actionStatus, which gives it to Trade Desk calls only. */
  const OPEN_IDS = new Set();
  let TAB = (function () { try { return sessionStorage.getItem("ttl.ct.tab") || "open"; } catch { return "open"; } })();
  function shortState(c, s, act) {
    const k = (act && act.kind) || "";
    if (c.status && c.status !== "open") {
      const raw = String(c.status).toLowerCase();
      return { t: ({ hit: "2R reached", target: "2R reached", stopped: "Stopped", stop: "Stopped", expired: "Timed out", void: "Not filled" })[raw] || raw, cls: raw === "hit" || raw === "target" ? "st-up" : raw === "stopped" || raw === "stop" ? "st-skipped" : "st-muted" };
    }
    if (k === "enter") return { t: "Enter now", cls: "st-enter" };
    if (k === "skipped") return { t: "Skipped", cls: "st-muted" };
    if (k === "not_called") return { t: "Not called", cls: "st-muted" };
    if (k === "tracked") return { t: "Tracked", cls: "st-muted" };
    return null; /* batch 3: no pill for a plain open call; the Open tab already says it */
  }
  const sgnR = (v, d) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(d) + "R";
  /* Batch 3: where "now" sits between the stop (left) and the target (right), with an entry tick. Neutral track,
     dot coloured by the sign of R. Nothing is drawn without a fresh quote. */
  function posBar(c, mid, r) {
    const stop = Number(c.stop), tgt = Number(c.target), ent = Number(c.entry);
    if (!isFinite(stop) || !isFinite(tgt) || !isFinite(ent) || stop === tgt) return `<span class="ct-bar is-empty" aria-hidden="true"></span>`;
    const x = (p) => Math.max(0, Math.min(100, (p - stop) / (tgt - stop) * 100));
    const dot = mid != null ? `<i class="dot ${r > 0 ? "pos" : r < 0 ? "neg" : ""}" style="left:${x(mid).toFixed(1)}%"></i>` : "";
    return `<span class="ct-bar" role="img" aria-label="Price between stop ${esc(px(stop))} and target ${esc(px(tgt))}${mid != null ? ", now " + esc(px(mid)) : ""}"><i class="trk"></i><i class="tick" style="left:${x(ent).toFixed(1)}%"></i>${dot}</span>`;
  }
  /* Batch 3: one plain sentence from data the desk already publishes (the stop and the graded-wallet counter read).
     No stop, no sentence. */
  function changeMind(c) {
    if (c.stop == null || !isFinite(Number(c.stop))) return "";
    const side = String(c.side || "").toUpperCase(), opp = side === "LONG" ? "short" : "long";
    const coin = String(c.coin || "").replace(/^xyz:/, "");
    let t = `The call is invalidated at ${px(c.stop)} (−1R)`;
    const k = c.counter;
    if (k && k.of) t += k.opp ? `; ${k.opp} of the ${k.of} graded wallets on ${coin} are already ${opp}` : `; graded wallets turning ${opp} would also weigh against it, and none of the ${k.of} on ${coin} are ${opp} today`;
    return t + ".";
  }
  function sentLine(c, act) {
    const official = !!(act && act.official);
    const sent = official ? ((act && act.sentAt) || c.sentAt || c.t) : c.t;
    if (!sent) return "";
    const age = window.TTL && window.TTL.ago ? window.TTL.ago(sent) : "";
    return (official ? "Sent to the channel " : "Logged ") + (age && age !== "now" ? age + " ago" : "just now") + " (" + dayTime(sent) + " UK).";
  }
  function row(c) {
    const s = live(c), mid = fresh() ? midOf(c) : null;
    const act = window.TTL ? window.TTL.actionStatus(c, mid, { live: mid != null }) : (s.act || null);
    const ap = c.tier === "A+" || c.aPlus;
    const off = !!(act && act.official);
    const resolved = c.status && c.status !== "open";
    const st = shortState(c, s, act);
    const soWhat = (act && act.kind !== "pending" && act.soWhat) || "";
    const badges = [
      c.sizeTier ? `<span class="ct-flag2 ct-tier" data-term="size ${esc(c.sizeTier)}" data-tip="${esc("Size: " + (c.sizeWords || c.sizeTier) + ". Full when the source whale holds $2M+ on the coin, half at $500k-2M; smaller whales are paper only.")}">Size: ${esc((c.sizeWords || c.sizeTier).split(" (")[0])}</span>` : "",
      c.convictionTier ? `<span class="ct-flag2 ct-tier" data-term="${esc(c.convictionTier)}" data-tip="${esc(({"Single wallet": "Copy call: one proven wallet made a fresh entry" + (c.trigger ? " (" + c.trigger + ")" : "") + ". Base conviction.", "Two wallets": "Copy call: two proven wallets went the same way within four hours. Higher conviction.", "Strong consensus": "Copy call: three or more proven wallets went the same way within four hours. Highest conviction."})[c.convictionTier] || "Copy call conviction tier.")}">${esc(c.convictionTier)}</span>` : "",
      ap ? `<span class="st st-testing" data-term="A+" data-tip="${esc(c.aPlusWhy || "Several independent checks lined up. Position size stays at the usual risk.")}">A+</span>` : "",
      c.weekend ? `<span class="ct-flag2" data-term="Weekend" data-tip="The desk rule flags new Saturday or Sunday entries. The flag is informational.">Weekend</span>` : "",
      c.paper ? `<span class="ct-flag2" data-tip="The setup is being logged on paper only.">Paper</span>` : ""
    ].join("");
    const coin = esc((c.coin || "").replace(/^xyz:/, ""));
    const xyz = c.coin && c.coin.includes(":") ? '<span class="ct-xyz">xyz</span>' : "";
    const side = String(c.side || "").toUpperCase();
    const sideHtml = `<span class="ct-side"><i class="${side === "LONG" ? "up" : "down"}" aria-hidden="true">${side === "LONG" ? "▲" : "▼"}</i>${esc(side === "LONG" ? "Long" : side === "SHORT" ? "Short" : side)}</span>`;
    const lastCell = resolved
      ? `<div class="ct-c ct-now"><span class="k">Result</span><span class="v ${c.R > 0 ? "pos" : c.R < 0 ? "neg" : ""}">${c.R != null ? sgnR(Number(c.R), 2) : "—"}</span></div>`
      : `<div class="ct-c ct-now"><span class="k">Now</span><span class="v">${mid != null ? px(mid) : "—"}</span></div>`;
    const rNow = !resolved && s.r != null && mid != null ? `<span class="ct-r ${s.r > 0 ? "pos" : s.r < 0 ? "neg" : ""}">${sgnR(s.r, 1)}</span>` : "";
    const when = esc(dayTime(off && act.sentAt ? act.sentAt : c.t)) + " UK";
    const rid = c.id || (c.coin + "|" + c.side + "|" + c.t);
    const essay = `<div class="ct-meta">${btLine(c)}</div><div class="ct-meta">${liveLine(c)}</div><div class="ct-meta ct-wallets">${walletLine(c)}</div>${macroLine(c) ? `<div class="ct-meta ct-macro">${macroLine(c)}</div>` : ""}`;
    const mind = changeMind(c);
    const key = callKey(c);
    return `<details class="ct-row${st && st.cls === "st-enter" ? " is-enter" : ""}${ap ? " is-aplus" : ""}${LINK_KEY && LINK_KEY === key ? " is-linked" : ""}" id="call-${esc(key)}" data-key="${esc(key)}" data-id="${esc(rid)}"${OPEN_IDS.has(rid) ? " open" : ""}>
      <summary aria-label="${coin} ${esc(side.toLowerCase())}${st ? ", " + esc(st.t) : ""}. Tap for details.">
        <div class="ct-id"><span class="sym">${coin}</span>${xyz}${sideHtml}${badges}</div>
        <div class="ct-c"><span class="k">Entry</span><span class="v">${px(c.entry)}</span></div>
        <div class="ct-c"><span class="k">Target</span><span class="v">${px(c.target)}</span></div>
        <div class="ct-c"><span class="k">Stop</span><span class="v">${px(c.stop)}</span></div>
        ${lastCell}
        <div class="ct-state">${rNow}${st ? `<span class="st ${st.cls}">${esc(st.t)}</span>` : ""}</div>
        <div class="ct-when">${resolved ? "" : posBar(c, mid, s.r)}<span class="ct-wt">${off ? "Trade Desk call" : "Logged idea"} · ${when} · ${esc(rrTxt(c))}</span><span class="ct-chev" aria-hidden="true">›</span></div>
      </summary>
      <div class="ct-body">
        ${act && act.kind === "skipped" ? `<p class="ct-status-line">${esc(s.k)}</p>` : ""}
        ${soWhat ? `<p class="ttl-note">${esc(soWhat)}</p>` : ""}
        ${mind ? `<h4 class="ct-bh">What would change our mind</h4><p class="ct-mind">${esc(mind)}</p>` : ""}
        ${!mind && c.stop != null ? `<p class="ct-mind">Invalidation ${esc(px(c.stop))} (−1R).</p>` : ""}
        ${c.target2 != null ? `<dl class="ct-dl"><div><dt>Second target</dt><dd>${px(c.target2)}</dd></div></dl>` : ""}
        <h4 class="ct-bh">History</h4>
        <p class="ttl-call-meta">${esc(sentLine(c, act))}</p>
        <h4 class="ct-bh">Why this call</h4>
        ${essay}
        <p class="ct-perma"><a href="#call-${esc(key)}" data-perma="${esc(key)}">Link to this call</a></p>
      </div>
    </details>`;
  }
  /* 3 Dec 2026: permalinks. calls.html#call-<coin>-<side>-<time> opens that call, on whichever tab it sits. */
  const callKey = (c) => (window.TTLEvents ? window.TTLEvents.callKey(c) : String(c.id || c.coin + "-" + c.side + "-" + c.t).toLowerCase().replace(/[^a-z0-9]+/g, "-"));
  let LINK_KEY = "", LINK_DONE = "", OFF = null;
  function resolvedRow(r, key) {
    const side = String(r.side || "").toUpperCase(), coin = esc((r.coin || "").replace(/^xyz:/, ""));
    const lab = r.status === "hit" ? "Reached +2R" : r.status === "stopped" ? "Stopped" : r.status === "expired" ? "Timed out" : esc(r.status);
    const cls = r.status === "hit" ? "pos" : r.R < 0 ? "neg" : "";
    return `<li class="ct-resrow${LINK_KEY && LINK_KEY === key ? " is-linked" : ""}" ${key ? `id="call-${esc(key)}" data-key="${esc(key)}"` : ""}>
      <span class="sym">${coin}</span><span class="ct-side"><i class="${side === "LONG" ? "up" : "down"}" aria-hidden="true">${side === "LONG" ? "▲" : "▼"}</i>${side === "LONG" ? "Long" : "Short"}</span>
      <span class="mono ct-rl">${px(r.entry)} → ${px(r.target)} · stop ${px(r.stop)}</span>
      <span class="ct-rr ${cls}">${esc(lab)}${r.R != null ? " · " + sgnR(Number(r.R), 2) : ""}</span>
      <span class="ct-rt mono">${esc(dayTime(r.resolvedAt))} UK</span></li>`;
  }
  /* Resolved = every scored Trade Desk call (record.json), the same set Home and Record count. */
  function resolvedFromRecord() {
    if (!REC || !REC.calls) return null;
    const offBy = new Map(((OFF && OFF.calls) || []).map((o) => [String(o.coin).replace(/^xyz:/, "") + "|" + String(o.side).toUpperCase() + "|" + (o.sentAt || o.t), o]));
    return REC.calls.filter((r) => r.status && r.status !== "open").sort((a, b) => (b.resolvedAt || 0) - (a.resolvedAt || 0)).map((r) => {
      const o = offBy.get(String(r.coin).replace(/^xyz:/, "") + "|" + String(r.side).toUpperCase() + "|" + r.sentAt);
      return { r, key: o ? callKey(o) : "" };
    });
  }
  function openFromHash() {
    const m = /^#call-(.+)$/.exec(location.hash || ""); if (!m) { LINK_KEY = ""; return; }
    LINK_KEY = decodeURIComponent(m[1]); if (LINK_DONE === LINK_KEY) return;
    const root = $("callsToday"); if (!root) return;
    const el = root.querySelector(`[data-key="${CSS.escape(LINK_KEY)}"]`); if (!el) return;
    LINK_DONE = LINK_KEY;
    const pane = el.closest(".ct-pane");
    if (pane && pane.hidden) { const b = root.querySelector(`[data-ct-tab="${pane.getAttribute("data-pane")}"]`); if (b) b.click(); }
    if (el.tagName === "DETAILS") { el.open = true; OPEN_IDS.add(el.getAttribute("data-id")); }
    el.classList.add("is-linked"); setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 60);
  }
  window.addEventListener("hashchange", () => { LINK_DONE = ""; openFromHash(); });
  function rowsList(items) { return items.length ? `${COLHEAD}<div class="ct-list">${items.map(row).join("")}</div>` : ""; }
  const COLHEAD = `<div class="ct-colhead" aria-hidden="true"><span>Call</span><span>Entry</span><span>Target</span><span>Stop</span><span>Now / result</span><span>Status</span><span></span></div>`;

  let REC = null;
  function recBits(x) {
    if (!x || !x.n) return "none yet";
    const wr = x.closed ? `${x.win}% win` : "no closed";
    const ar = x.avgR != null ? `${x.avgR > 0 ? "+" : ""}${Number(x.avgR).toFixed(2)} avg R` : "";
    const tr = x.totalR != null && x.closed ? ` · total ${x.totalR > 0 ? "+" : ""}${Number(x.totalR).toFixed(1)}R` : "";
    return `${x.n} call${x.n===1?"":"s"} · ${x.closed||0} closed / ${x.open||0} open · ${wr}${ar ? ", " + ar : ""}${tr}`;
  }
  /* Round 4: cumulative net R, posted calls against every logged idea. Step lines, zero line, no smoothing. */
  function rCurve(B) {
    const P = (B.posted && B.posted.curve) || [], I = (B.ideas && B.ideas.curve) || [];
    if (!P.length && !I.length) return "";
    const svgs = [[880, 220, "rc-d"], [340, 200, "rc-m"]].map(([W, H, cls]) => rSvg(P, I, W, H, cls)).join("");
    return rFig(P, I, svgs);
  }
  function rSvg(P, I, W, H, cls) {
    const pl = 40, pr = cls === "rc-m" ? 104 : 112, pt = 12, pb = 24;
    const all = P.concat(I);
    const t0 = Math.min(...all.map((x) => x[0])), t1 = Math.max(Date.now(), ...all.map((x) => x[0]));
    let y0 = Math.min(0, ...all.map((x) => x[1])), y1 = Math.max(0, ...all.map((x) => x[1]));
    const pad = Math.max(0.5, (y1 - y0) * 0.12); y0 -= pad; y1 += pad;
    const X = (t) => pl + (t - t0) / ((t1 - t0) || 1) * (W - pl - pr), Y = (v) => pt + (y1 - v) / (y1 - y0) * (H - pt - pb);
    let g = "";
    const step = (y1 - y0) > 16 ? 5 : (y1 - y0) > 6 ? 2 : 1;
    for (let v = Math.ceil(y0 / step) * step; v <= y1; v += step) g += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="${v === 0 ? "#2A3340" : "#1E252E"}"/><text x="${pl - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)}R</text>`;
    const dK = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short" });
    for (let i = 0; i <= 3; i++) { const t = t0 + (t1 - t0) * i / 3; g += `<text x="${X(t).toFixed(1)}" y="${H - 6}" text-anchor="${i === 0 ? "start" : i === 3 ? "end" : "middle"}">${dK.format(new Date(t))}</text>`; }
    const line = (pts, col, w, lab) => {
      if (!pts.length) return "";
      let d = `M${X(pts[0][0]).toFixed(1)} ${Y(0).toFixed(1)}`;
      for (const [t, v] of pts) d += ` H${X(t).toFixed(1)} V${Y(v).toFixed(1)}`;
      const last = pts[pts.length - 1];
      d += ` H${X(t1).toFixed(1)}`;
      const end = last[1] > 0 ? "#34D399" : last[1] < 0 ? "#F0605D" : col;
      return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}"/><circle cx="${X(t1).toFixed(1)}" cy="${Y(last[1]).toFixed(1)}" r="3" fill="${end}"/><text x="${(X(t1) + 6).toFixed(1)}" y="${(Y(last[1]) + 4).toFixed(1)}" class="lab" fill="${col}">${lab} ${last[1] > 0 ? "+" : last[1] < 0 ? "−" : ""}${Math.abs(last[1]).toFixed(1)}R</text>`;
    };
    return `<svg class="rc-svg ${cls}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Cumulative net R: posted Trade Desk calls ${P.length ? (P[P.length - 1][1]).toFixed(1) : 0}R after ${P.length}, all logged ideas ${I.length ? (I[I.length - 1][1]).toFixed(1) : 0}R after ${I.length}">${g}${line(I, "#8B9AAB", 1.5, "Ideas")}${line(P, "#E6EDF3", 2, "Posted")}</svg>`;
  }
  function rFig(P, I, svg) {
    return `<figure class="rc"><figcaption><span class="k">Cumulative R after costs</span><span class="lg"><i style="background:#E6EDF3"></i>Posted Trade Desk calls (${P.length})</span><span class="lg"><i style="background:#8B9AAB"></i>All logged ideas, posted or not (${I.length})</span></figcaption>${svg}
      <p class="ct-foot">One step per resolved call, in the order they resolved. ${P.length < 30 ? "The posted line has " + P.length + " resolved call" + (P.length === 1 ? "" : "s") + ", far too few to read as an edge." : ""} The ideas line is the whole logged book, including ideas we chose not to post.</p></figure>`;
  }
  function recordPanel() {
    const R = REC;
    if (!R || !R.totals) return "";
    const t = R.totals, B = R.bench || {};
    const sR = (v, d = 2) => v == null ? "—" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(Number(v)).toFixed(d);
    const weeks = (R.weeks || []).slice().reverse().map((w) =>
      `<tr><td data-label="Week">${esc(w.week)}</td><td class="r" data-label="Calls">${w.n||0}</td><td class="r" data-label="Resolved">${w.closed||0}</td><td class="r" data-label="Win">${w.closed && w.win != null ? esc(String(w.win))+"%":"—"}</td><td class="r ${w.totalR>0?"pos":w.totalR<0?"neg":""}" data-label="Total R">${w.closed?sR(w.totalR):"—"}</td></tr>`).join("");
    const calls = (R.calls || []).slice().reverse().map((x) => {
      const st = { hit: "2R reached", stopped: "Stopped", expired: "Timed out", void: "Not filled", open: "Open" }[x.status] || x.status;
      return `<tr><td data-label="Sent (UK)">${esc(dayTime(x.sentAt))}</td><td data-label="Call"><b>${esc(x.coin)}</b> <span class="st st-${esc(String(x.side).toLowerCase())}">${esc(x.side)}</span></td><td data-label="Result">${esc(st)}</td><td class="r ${x.R>0?"pos":x.R<0?"neg":""}" data-label="R">${x.R != null ? sR(x.R) + "R" : "—"}</td></tr>`;
    }).join("");
    const bRow = (b, name) => !b ? "" : `<tr><td data-label="Benchmark" class="ct-rowhead">${esc(name || b.label)}</td><td class="r" data-label="Resolved">${b.closed != null ? b.closed : b.n}</td><td class="r" data-label="Avg R">${b.avgR != null ? sR(b.avgR) : "—"}</td><td class="r" data-label="Profit factor">${b.pf != null ? Number(b.pf).toFixed(2) : "—"}</td><td class="r" data-label="Worst drawdown">${b.maxDD != null ? sR(b.maxDD, 1) + "R" : "—"}</td><td class="r" data-label="Losing streak">${b.maxLossStreak != null ? b.maxLossStreak : "—"}</td><td class="r" data-label="Last 10 avg">${b.rolling10 != null ? sR(b.rolling10) : "—"}</td></tr>`;
    const bench = `<div class="tbl-wrap"><table class="t ct-t ct-rec-t ct-stack"><thead><tr><th>Benchmark</th><th class="r">Resolved</th><th class="r">Avg R</th><th class="r">Profit factor</th><th class="r">Worst drawdown</th><th class="r">Losing streak</th><th class="r hide-m">Last 10 avg</th></tr></thead><tbody>
      ${bRow(B.posted, "Posted Trade Desk calls")}${bRow(B.ideas, "All logged ideas (live)")}${bRow(B.baseline, "4-hour trend flips (backtest, " + ((B.baseline && B.baseline.asOf) || "") + ")")}</tbody></table></div>`;
    const at = R.at ? tK.format(new Date(R.at)) + " UK" : "";
    const line = `${t.n} posted call${t.n===1?"":"s"} · ${t.closed} resolved · ${t.open} open${t.closed ? ` · ${t.win}% win · ${sR(t.totalR)}R total` : ""}`;
    return `<div class="ct-card ct-record" id="callRecord"><div class="ct-h"><h2>Channel record</h2><span class="ct-sub">Posted calls only · R after costs${at ? " · updated " + esc(at) : ""}</span></div>
      <p class="ct-rec-tot">${esc(line)}</p>
      ${rCurve(B)}
      ${t.closed < 30 ? `<p class="ttl-note">${30 - t.closed} more resolved calls before this record says anything. Small samples swing hard both ways.</p>` : ""}
      ${calls ? `<div class="tbl-wrap"><table class="t ct-t ct-rec-t ct-stack"><thead><tr><th>Sent (UK)</th><th>Call</th><th>Result</th><th class="r">R</th></tr></thead><tbody>${calls}</tbody></table></div>` : ""}
      ${(R.weeks||[]).length ? `<div class="tbl-wrap"><table class="t ct-t ct-rec-t ct-stack"><thead><tr><th>Week (UK)</th><th class="r">Calls</th><th class="r">Resolved</th><th class="r">Win</th><th class="r">Total R</th></tr></thead><tbody>${weeks}</tbody></table></div>` : ""}
      <h3 class="ct-subh">Against a benchmark</h3>${bench}
      <p class="ct-foot">${esc(R.note || "")} The benchmark is the plain 4-hour trend flip with the same scoring: if the calls cannot beat it after costs, they are not adding anything.</p></div>`;
  }

  let CAL = null;
  function calCell(b) {
    if (!b) return "";
    const f = (v, d = 2) => v == null ? "—" : (v > 0 ? "+" : "") + Number(v).toFixed(d);
    const ci = (b.lo != null && b.hi != null) ? ` <span class="muted xs">(${f(b.lo)} to ${f(b.hi)})</span>` : "";
    const wr = b.n ? `${b.win}%<span class="muted xs"> (${b.winLo}–${b.winHi})</span>` : "—";
    const v = b.verdict || "NO DATA";
    const cls = v === "PROVEN" ? "ok" : v === "PROVEN NEGATIVE" ? "bad" : "warn";
    const need = v === "NOT PROVEN" ? ` · need ${b.need} more` : "";
    return `<td class="r" data-label="Resolved">${b.n}${b.open ? `<span class="muted xs"> +${b.open} open</span>` : ""}</td><td class="r" data-label="Win (95%)">${wr}</td><td class="r mono ${b.avgRnet > 0 ? "pos" : b.avgRnet < 0 ? "neg" : ""}" data-label="Avg R net (95%)">${f(b.avgRnet)}${ci}</td><td data-label="Verdict"><span class="ct-badge ${cls}">${esc(v)}</span><span class="muted xs">${esc(need)}</span></td>`;
  }
  function calibrationPanel() {
    const C = CAL;
    if (!C || !C.live || !C.live.all) return "";
    const L = C.live, Rp = C.replay || {};
    const dims = [["setup", "Setup"], ["grade", "Grade"], ["timing", "Timing at fire"], ["macro", "Macro at fire"], ["side", "Side"], ["class", "Coin class"], ["agreement", "Wallet agreement"], ["btc4h", "BTC 4-hour trend"]];
    const bucketName = (k, v) => {
      if (k !== "timing") return v;
      const map = { "TIMING GOOD": "Near the fill (at fire)", "WAIT FOR PULLBACK": "Left the fill (at fire)", "CHASE": "Ran from the fill (at fire)", "CHASING": "Ran from the fill (at fire)" };
      return map[v] || v;
    };
    const rows = dims.map(([k, lab]) => Object.entries(L[k] || {}).map(([v, b]) => `<tr><td class="muted ct-rowhead" data-label="">${esc(lab)}<span class="only-stack">: ${esc(bucketName(k, v))}</span></td><td class="hide-stack">${esc(bucketName(k, v))}</td>${calCell(b)}</tr>`).join("")).join("");
    const rr = Rp.all && Rp.all.n ? `Historical check of the 90-day wallet-agreement rule, shown for context and not counted as live proof: ${Rp.all.n} resolved, ${Rp.all.win}% win, ${Rp.all.avgRnet > 0 ? "+" : ""}${Number(Rp.all.avgRnet).toFixed(2)} avg R net.` : "";
    const proven = (C.proven || []).length ? `<p class="ct-rec-tot">Proven buckets: ${C.proven.map(esc).join(", ")}</p>` : `<p class="ct-rec-tot">No bucket is proven yet. A bucket needs ${C.minN || 30} resolved live calls, ${C.minN || 30} independent signals, and an average R (after costs) whose 95% range sits above zero.</p>`;
    const at = C.at ? tK.format(new Date(C.at)) + " UK" : "";
    return `<div class="ct-card ct-record" id="callCalibration"><div class="ct-h"><h2>Calibration</h2><span class="ct-sub">R only · scored on free candles · 1R, 2R, stop or 7-day timeout${at ? " · updated " + esc(at) : ""}</span></div>
      ${proven}
      <div class="tbl-wrap"><table class="t ct-t ct-rec-t ct-stack"><thead><tr><th></th><th>Bucket</th><th class="r">Resolved</th><th class="r">Win (95%)</th><th class="r">Avg R net (95%)</th><th>Verdict</th></tr></thead><tbody><tr><td class="muted ct-rowhead" data-label="">All<span class="only-stack">: live calls</span></td><td class="hide-stack">live calls</td>${calCell(L.all)}</tr>${rows}</tbody></table></div>
      <p class="ct-foot">Win = net R above 0 after fees and slippage. Stop = −1R; same-candle tie counts as a stop. Timing, macro and crowding only count when they were frozen at the trigger. ${esc(rr)} ${esc(C.multipleTesting || "")}</p></div>`;
  }
  function bindRows(el) {
    if (el.dataset.ctBound) return; el.dataset.ctBound = "1";
    el.addEventListener("toggle", (e) => { const d = e.target; if (!d.classList || !d.classList.contains("ct-row")) return; const id = d.getAttribute("data-id"); if (d.open) OPEN_IDS.add(id); else OPEN_IDS.delete(id); }, true);
    el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-ct-tab]"); if (!b) return;
      TAB = b.getAttribute("data-ct-tab"); try { sessionStorage.setItem("ttl.ct.tab", TAB); } catch { /* private mode */ }
      el.querySelectorAll("[data-ct-tab]").forEach((x) => { const on = x === b; x.setAttribute("aria-selected", String(on)); x.classList.toggle("is-on", on); });
      el.querySelectorAll(".ct-pane").forEach((p) => { p.hidden = p.getAttribute("data-pane") !== TAB; });
    });
  }
  function render() {
    const el = $("callsToday");
    if (!el) { const rec0 = $("callRecordMount"); if (rec0) rec0.innerHTML = (recordPanel() || "") + (calibrationPanel() || "") || `<div class="ttl-empty"><h3>Record unavailable</h3><p>The record file could not be reached.</p></div>`; return; }
    const now = Date.now(), today = dayK.format(new Date(now));
    if (!D) { el.innerHTML = `<div class="ttl-empty"><h3>Calls today unavailable</h3><p>The calls file could not be reached. Check the Record tab for the last scored book. This is not the same as a quiet day with no calls.</p></div>`; return; }
    const ageMin = (now - D.at) / 60e3;
    const isOff = (c) => !!(window.TTL && window.TTL.isOfficial ? window.TTL.isOfficial(c) : c.official);
    const recent = (c) => c.resolvedAt && now - c.resolvedAt < 48 * 3600e3;
    const list = sortCalls((D.calls || []).filter((c) => dayK.format(new Date(c.t)) === today
      || (isOff(c) && (c.status === "open" || recent(c)))
      || ((c.type === "ote" || c.ote) && c.status === "open")));
    const dataDay = dayK.format(new Date(D.at)), stale = ageMin > STALE_MIN || dataDay !== today;
    const act = list.filter((c) => bucketOf(c) === "act");
    /* batch 1: open calls with and without a live price share one bucket; the price status is the line at the top. */
    const openB = list.filter((c) => bucketOf(c) === "open" || bucketOf(c) === "pending");
    const skip = list.filter((c) => bucketOf(c) === "skip");
    const notCalled = list.filter((c) => bucketOf(c) === "not_called");
    const tracked = list.filter((c) => bucketOf(c) === "tracked");
    const resolvedRec = resolvedFromRecord();
    const resolved = resolvedRec || list.filter((c) => bucketOf(c) === "resolved");
    const asof = D.at ? `As of ${tK.format(new Date(D.at))} UK` : "";
    const warn = stale ? `<div class="ct-flag">The calls file is ${ageMin >= 90 ? Math.round(ageMin / 60) + " hours" : Math.round(ageMin) + " min"} old${dataDay !== today ? " and comes from a previous day" : ""}. Newer calls may be missing.</div>` : "";
    const offOpen = list.filter((c) => isOff(c) && c.status === "open").length;
    const qa = window.TTL && window.TTL.quoteAge ? window.TTL.quoteAge() : null;
    const liveP = qa != null && qa < 120e3;
    /* Desktop keeps the batch 2 line. Mobile (batch 3) splits it: a one-line count, then freshness on its own line. */
    const head = `<div class="ttl-fresh ct-d-only">${esc(asof)}. ${offOpen} open Trade Desk call${offOpen===1?"":"s"}, ${act.length} marked enter now. ${liveP ? "Prices live." : "No live prices in the last two minutes, so nothing is marked enter now."}</div>`;
    const openAll = act.concat(openB, skip), ideas = notCalled.concat(tracked);
    const sum = `<p class="ct-sum ct-m-only"><b>${openAll.length}</b> open call${openAll.length === 1 ? "" : "s"} · <b class="${act.length ? "enter" : ""}">${act.length}</b> to enter now</p>
      <p class="ct-freshline ct-m-only">${esc(asof)} · ${liveP ? "prices live" : "no live price in the last two minutes, so nothing is marked enter now"}</p>`;
    if (!["open", "ideas", "resolved"].includes(TAB)) TAB = "open";
    const tabBtn = (k, label, n) => `<button type="button" data-ct-tab="${k}" role="tab" aria-selected="${TAB === k}"${TAB === k ? ' class="is-on"' : ""}>${label} <span class="ct-n2">${n}</span></button>`;
    const pane = (k, html) => `<div class="ct-pane" data-pane="${k}"${TAB === k ? "" : " hidden"}>${html}</div>`;
    /* Batch 3: the tab count is the number of rows under it. No sub-headers with their own counts. Empty Enter now and
       Skipped groups collapse; a row's own status says Enter now or Skipped. */
    el.innerHTML = `${sum}${head}${warn}
      <div class="ct-tabs" role="tablist" aria-label="Call status">${tabBtn("open", "Open", openAll.length)}${tabBtn("ideas", "Not posted", ideas.length)}${tabBtn("resolved", "Resolved", resolved.length)}</div>
      ${pane("open", openAll.length ? rowsList(openAll) : `<p class="ct-emptyline">No open Trade Desk calls. New calls appear here as soon as they are posted.</p>`)}
      ${pane("ideas", ideas.length ? rowsList(ideas) : `<p class="ct-emptyline">Nothing tracked-but-not-posted today. These are ideas the desk logged that were not sent to the Trade Desk channel, so they are not calls.</p>`)}
      ${pane("resolved", resolved.length ? (resolvedRec ? `<ul class="ct-reslist">${resolvedRec.map((x) => resolvedRow(x.r, x.key)).join("")}</ul><p class="ct-foot">All ${resolvedRec.length} scored Trade Desk calls since the first post, newest first. This is the same set the Record counts.</p>` : rowsList(resolved)) : `<p class="ct-emptyline">No Trade Desk call has resolved yet.</p>`)}
      <p class="ct-foot">Enter now is reserved for Trade Desk calls sent less than two hours ago, with price no more than 0.3R against the entry or 0.5R in its favour, on a quote under two minutes old. The stop is the invalidation (−1R). Each row shows its own reward to risk; the desk scores every call at +2R or the stop.</p>`;
    bindRows(el); openFromHash();
    const rec = $("callRecordMount");
    if (rec) rec.innerHTML = (recordPanel() || "") + (calibrationPanel() || "") || `<div class="ttl-empty"><h3>No record yet</h3><p>The call record will appear here once calls have been scored.</p></div>`;
  }
  async function load() { if (window.TTL && window.TTL.loadOfficial) await window.TTL.loadOfficial(); const [d, r, c, o] = await Promise.all([getJSON("calls.json"), getJSON("record.json"), getJSON("calibration.json"), getJSON("official.json")]); if (o) OFF = o; if (d) D = d; if (r) REC = r; if (c) CAL = c; render(); }
  async function tick() { await getMids(); render(); }
  function start() { if (!$("callsToday") && !$("callRecordMount")) return; let dt = null; document.addEventListener("ttl:data", (e) => { if (/^(calls|record|calibration|official)\.json$/.test(e.detail && e.detail.name)) { clearTimeout(dt); dt = setTimeout(load, 150); } }); load().then(tick); setInterval(load, 120e3); setInterval(tick, 60e3); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
