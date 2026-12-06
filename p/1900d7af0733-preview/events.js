/* Channel events (3 Dec 2026, site audit). One source for "what happened on the Trade Desk channel":
   a call was posted, hit +2R, was stopped, or timed out. Built only from official.json (posted to the channel) and
   record.json (scored results of those posted calls). Ideas that were never posted never appear here.
   Used by the Desk "since you last looked" feed and the Calls > Alerts tab. */
(function () {
  "use strict";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const coinName = (c) => String(c || "").replace(/^xyz:/, "");
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
  const hm = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hour12: false });
  const px = (x) => (x == null ? "" : window.TTL && window.TTL.fmtPx ? window.TTL.fmtPx(x) : String(x));
  const sR = (v) => (v == null ? "" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(Number(v)).toFixed(2) + "R");
  /* Permalink key shared by every call row: coin-side-time of the call id, lower case, letters and digits only. */
  function callKey(c) {
    const id = String((c && c.id) || "");
    let coin = c && c.coin, side = c && c.side, t = c && c.t;
    const p = id.split("|");
    if (p.length >= 3 && /^\d+$/.test(p[p.length - 1])) { t = p[p.length - 1]; side = p[p.length - 2]; coin = p[p.length - 3]; }
    return (coinName(coin) + "-" + String(side || "").toLowerCase() + "-" + t).toLowerCase().replace(/[^a-z0-9]+/g, "-");
  }
  function build(official, record) {
    const offs = (official && official.calls) || [], rec = (record && record.calls) || [];
    const bySent = new Map(offs.map((o) => [coinName(o.coin) + "|" + String(o.side).toUpperCase() + "|" + (o.sentAt || o.t), o]));
    const recBy = new Map(rec.map((r) => [coinName(r.coin) + "|" + String(r.side).toUpperCase() + "|" + r.sentAt, r]));
    const ev = [];
    for (const o of offs) {
      const r = recBy.get(coinName(o.coin) + "|" + String(o.side).toUpperCase() + "|" + (o.sentAt || o.t)) || {};
      ev.push({ t: o.sentAt || o.t, kind: "posted", coin: o.coin, side: String(o.side).toUpperCase(), entry: r.entry, stop: r.stop, target: r.target, key: callKey(o) });
    }
    for (const r of rec) {
      if (!r.status || r.status === "open" || !r.resolvedAt) continue;
      const o = bySent.get(coinName(r.coin) + "|" + String(r.side).toUpperCase() + "|" + r.sentAt);
      ev.push({ t: r.resolvedAt, kind: r.status === "hit" ? "hit" : r.status === "stopped" ? "stopped" : r.status, coin: r.coin, side: String(r.side).toUpperCase(), R: r.R, key: o ? callKey(o) : "" });
    }
    return ev.sort((a, b) => b.t - a.t);
  }
  const LAB = { posted: "NEW CALL", hit: "TARGET", stopped: "STOPPED", expired: "TIMED OUT" };
  const CLS = { posted: "info", hit: "info", stopped: "warn", expired: "warn" };
  function text(e) {
    const side = e.side === "LONG" ? "long" : "short", c = esc(coinName(e.coin));
    if (e.kind === "posted") return `Posted to the channel: <b>${c}</b> ${side}${e.entry != null ? ` · entry ${esc(px(e.entry))}, stop ${esc(px(e.stop))}, target ${esc(px(e.target))}` : ""}`;
    if (e.kind === "hit") return `<b>${c}</b> ${side} reached +2R${e.R != null ? " (" + esc(sR(e.R)) + ")" : ""}`;
    if (e.kind === "stopped") return `<b>${c}</b> ${side} hit its stop${e.R != null ? " (" + esc(sR(e.R)) + ")" : ""}`;
    return `<b>${c}</b> ${side} timed out after 7 days${e.R != null ? " (" + esc(sR(e.R)) + ")" : ""}`;
  }
  function item(e, withDay) {
    const when = withDay ? fmt.format(new Date(e.t)) : hm.format(new Date(e.t));
    const link = e.key ? `calls.html#call-${esc(e.key)}` : "calls.html";
    return `<li class="${CLS[e.kind] || "info"}"><span class="ts">${esc(when)}</span><span class="ak ${CLS[e.kind] || "info"}">${LAB[e.kind] || esc(e.kind)}</span><a class="ev-t" href="${link}">${text(e)}</a></li>`;
  }
  let memo = null, memoAt = 0;
  async function load() {
    const get = window.TTLShell && window.TTLShell.getData; if (!get) return [];
    if (memo && Date.now() - memoAt < 30e3) return memo;   /* app.js re-renders often; do not refetch each time */
    const [o, r] = await Promise.all([get("official.json", { fresh: true }), get("record.json", { fresh: true })]);
    memo = o || r ? build(o, r) : null; memoAt = Date.now();
    return memo;
  }
  /* Calls > Alerts */
  async function renderAlerts(el, noteEl) {
    if (!el) return;
    const ev = await load();
    if (ev == null) { el.innerHTML = `<p class="loading">The channel record could not be reached. Try again in a minute.</p>`; return; }
    if (noteEl) noteEl.textContent = "Trade Desk channel posts and results only";
    el.innerHTML = ev.length ? `<ul class="afeed">${ev.slice(0, 25).map((e) => item(e, true)).join("")}</ul><p class="ttl-note">Each line is a call posted to the Trade Desk channel or the scored result of one. Ideas the desk tracked but did not post are on the Ideas tab and never appear here.</p>`
      : `<p class="loading">No Trade Desk calls yet.</p>`;
  }
  /* Desk: events since this browser last looked (stored per browser, never sent anywhere). */
  const LS = "ttl.lastLook";
  async function renderSince(el) {
    if (!el) return;
    const ev = await load(); if (!ev) { el.innerHTML = ""; return; }
    let last = 0; try { last = Number(localStorage.getItem(LS)) || 0; } catch { /* private mode */ }
    const now = Date.now();
    const first = !last;
    const since = first ? now - 24 * 3600e3 : last;
    const list = ev.filter((e) => e.t > since);
    const head = first ? "Call events · last 24 hours" : "Since you last looked · " + fmt.format(new Date(last)) + " UK";
    el.innerHTML = `<section class="ttl-card dk-since" aria-label="Since you last looked"><div class="dk-h"><h2>${esc(head)}</h2><a class="ttl-link" href="calls.html">Calls ›</a></div>
      ${list.length ? `<ul class="afeed dk-feed">${list.slice(0, 8).map((e) => item(e, true)).join("")}</ul>${list.length > 8 ? `<p class="dk-foot">${list.length - 8} more on Calls ›</p>` : ""}`
        : `<p>No new Trade Desk calls or results ${first ? "in the last 24 hours" : "since then"}.</p>`}</section>`;
    /* mark as seen only after the page has been visible for a few seconds, so a reload does not erase the feed */
    if (!renderSince.timer) renderSince.timer = setTimeout(() => { try { localStorage.setItem(LS, String(Date.now())); } catch { /* ignore */ } }, 20000);
  }
  window.TTLEvents = { callKey, build, load, renderAlerts, renderSince };
})();
