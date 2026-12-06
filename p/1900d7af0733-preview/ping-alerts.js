/* WSA Trading Desk — shared event alerts (5 Dec 2026).
   On every page: toast + bell + optional sound + browser Notification for meaningful
   events only (desk calls always; whale tape if notional >= MIN_WHALE_USD, and for
   add/trim also >= MIN_ADD_TRIM_FRAC of the existing position when known).
   Does not toast events already seen (localStorage). Never reads or renders
   Renny's private book, P&L or wallets. Does not touch Telegram or call logic. */
(function () {
  "use strict";
  if (window.WSAPings) return;

  var LIVE = [
    "https://raw.githubusercontent.com/wsa-desk/top-trader-live/data/",
    "https://cdn.jsdelivr.net/gh/wsa-desk/top-trader-live@data/"
  ];
  var SCRIPT = document.currentScript;
  var ROOT = SCRIPT ? new URL(".", SCRIPT.src).href : new URL("./", location.href).href;
  var LS = "wsa.ping.v1";
  var ARMED_KEY = "wf_armed";
  var CHIRP_KEY = "wf_lastChirp";
  var POLL = 60000;
  var DISMISS_MS = 20000;
  var INBOX_N = 10;
  var FRESH_MS = 2 * 3600 * 1000;
  var PRIVATE = /renny_private|\brenny\b|personal[_\s-]?wallet/i;
  var TAPE_ACTS = { OPEN: 1, ADD: 1, TRIM: 1, CLOSE: 1, FLIP: 1 };
  /* Toasts, bell badge and OS notifications only. Smaller tape events stay on the Watchfloor / feeds. */
  var MIN_WHALE_USD = 25000;
  var MIN_ADD_TRIM_FRAC = 0.25;
  var DESK_KINDS = { posted: 1, closed: 1, hit: 1, stopped: 1, expired: 1 };
  var USD_MULT = { K: 1e3, M: 1e6, B: 1e9 };
  var ICON = { OPEN: "▲", ADD: "＋", TRIM: "−", CLOSE: "✕", FLIP: "⇄", posted: "📣", closed: "■", hit: "✓", stopped: "✕" };
  var LAB = {
    OPEN: "OPEN", ADD: "WHALE ADD", TRIM: "WHALE TRIM", CLOSE: "CLOSE", FLIP: "FLIP",
    posted: "NEW CALL", closed: "CALL CLOSED", hit: "TARGET", stopped: "STOPPED"
  };
  var RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var ukHM = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hour12: false });

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }
  function cn(c) { return String(c || "").replace(/^xyz:/, ""); }
  function usd(v) {
    var a = Math.abs(v || 0), s = v < 0 ? "−" : "";
    return a >= 1e9 ? s + "$" + (a / 1e9).toFixed(2) + "B"
      : a >= 1e6 ? s + "$" + (a / 1e6).toFixed(a >= 1e7 ? 1 : 2) + "M"
      : a >= 1e3 ? s + "$" + (a / 1e3).toFixed(a >= 1e5 ? 0 : 1) + "K"
      : s + "$" + a.toFixed(0);
  }
  /* Parse a notional from a number, or from text such as "$41 traded", "$1.2M", "$350k", "$60,000".
     Ignores bare clock times like "20:46". */
  function parseUsd(v) {
    if (v == null || v === "") return null;
    if (typeof v === "number") return isFinite(v) ? Math.abs(v) : null;
    var s = String(v).replace(/,/g, "").replace(/−/g, "-").replace(/–/g, "-");
    var traded = s.match(/\$\s*(-?[\d]+(?:\.\d+)?)\s*([KMB])?\s*traded/i);
    if (traded) return Math.abs(parseFloat(traded[1])) * (USD_MULT[(traded[2] || "").toUpperCase()] || 1);
    var best = null, m, re = /\$\s*(-?[\d]+(?:\.\d+)?)\s*([KMB])?\b/gi;
    while ((m = re.exec(s))) {
      var n = Math.abs(parseFloat(m[1])) * (USD_MULT[(m[2] || "").toUpperCase()] || 1);
      if (best == null || n > best) best = n;
    }
    if (best != null) return best;
    m = s.match(/\b(-?[\d]+(?:\.\d+)?)\s*([KMB])\b/i);
    if (m) return Math.abs(parseFloat(m[1])) * (USD_MULT[m[2].toUpperCase()] || 1);
    if (/^\s*-?[\d]+(?:\.\d+)?\s*$/.test(s)) return Math.abs(parseFloat(s));
    return null;
  }
  function eventNotional(ev) {
    if (!ev) return null;
    var n = parseUsd(ev.usd);
    if (n == null) n = parseUsd(ev.ntl);
    if (n == null) n = parseUsd(ev.notional);
    if (n == null) n = parseUsd(ev.summary || ev.text || "");
    return n;
  }
  function positionFrac(e) {
    if (!e) return null;
    var prior = e.pre != null ? e.pre : e.before;
    var after = e.post != null ? e.post : e.after;
    prior = typeof prior === "number" ? prior : parseUsd(prior);
    after = typeof after === "number" ? after : (after == null || after === "" ? null : Number(after));
    if (prior == null || after == null || !isFinite(prior) || !isFinite(after) || Math.abs(prior) === 0) return null;
    return Math.abs(after - prior) / Math.abs(prior);
  }
  function isAlertable(ev) {
    if (!ev) return false;
    if (DESK_KINDS[ev.kind]) return true;
    var ntl = eventNotional(ev);
    if (ntl == null || ntl < MIN_WHALE_USD) return false;
    if (ev.kind === "ADD" || ev.kind === "TRIM") {
      var f = ev.frac;
      if (f == null) f = positionFrac(ev);
      if (f != null && f < MIN_ADD_TRIM_FRAC) return false;
    }
    return ev.kind === "OPEN" || ev.kind === "FLIP" || ev.kind === "CLOSE" || ev.kind === "ADD" || ev.kind === "TRIM";
  }
  function isPrivate(o) {
    if (!o) return true;
    var blob = [o.w, o.wa, o.who, o.wallet, o.label, o.name].join(" ");
    return PRIVATE.test(blob);
  }
  function armed() {
    try { return localStorage.getItem(ARMED_KEY) === "1"; } catch (e) { return false; }
  }
  function setArmed(on) {
    try { localStorage.setItem(ARMED_KEY, on ? "1" : "0"); } catch (e) {}
    syncArmUI();
  }

  function loadStore() {
    try {
      var o = JSON.parse(localStorage.getItem(LS) || "null");
      if (o && typeof o === "object") {
        return {
          inited: !!o.inited,
          seen: Array.isArray(o.seen) ? o.seen.slice(-800) : [],
          inbox: Array.isArray(o.inbox) ? o.inbox.slice(0, INBOX_N) : [],
          unread: Array.isArray(o.unread) ? o.unread.slice(0, INBOX_N) : []
        };
      }
    } catch (e) {}
    return { inited: false, seen: [], inbox: [], unread: [] };
  }
  function saveStore(st) {
    try {
      localStorage.setItem(LS, JSON.stringify({
        inited: st.inited,
        seen: st.seen.slice(-800),
        inbox: st.inbox.slice(0, INBOX_N),
        unread: st.unread.slice(0, INBOX_N)
      }));
    } catch (e) {}
  }

  var state = loadStore();
  var titleBase = document.title;
  var AC = null;
  var stack, panel, bell, badge, pollTimer;

  async function getJson(name) {
    var last;
    for (var i = 0; i < LIVE.length; i++) {
      try {
        var r = await fetch(LIVE[i] + name + "?t=" + Math.floor(Date.now() / 30000), { cache: "no-store" });
        if (r.ok) return await r.json();
        last = r.status;
      } catch (e) { last = e && e.name; }
    }
    try {
      var r2 = await fetch(ROOT + "data/" + name, { cache: "no-store" });
      if (r2.ok) return await r2.json();
    } catch (e2) {}
    throw new Error(name + " " + last);
  }

  function hrefTape(id) { return ROOT + "war-room.html#ev-" + encodeURIComponent(id); }
  function hrefCall(c) {
    var hash = "#call-" + encodeURIComponent(c.msg != null ? c.msg : c.id);
    if (c.status && c.status !== "open") return ROOT + "record.html" + hash;
    return ROOT + "index.html" + hash;
  }

  function tapeEvent(e) {
    if (!e || !e.id || !TAPE_ACTS[e.act] || isPrivate(e)) return null;
    var side = String(e.side || "").toUpperCase();
    var coin = cn(e.coin);
    var label = e.act === "FLIP" ? "FLIP " + (e.from || "") + " → " + side : e.act + " " + side;
    var sum = esc(e.w || "Core wallet") + " · " + esc(coin) + " " + esc(side.toLowerCase());
    if (e.act === "FLIP") sum = esc(e.w || "Core wallet") + " flipped " + esc(coin) + " " + esc((e.from || "") + " → " + side);
    else if (e.act === "OPEN") sum = esc(e.w || "Core wallet") + " opened a " + esc(coin) + " " + esc(side.toLowerCase());
    else if (e.act === "CLOSE") sum = esc(e.w || "Core wallet") + " closed a " + esc(coin) + " " + esc(side.toLowerCase());
    else if (e.act === "ADD") sum = esc(e.w || "Core wallet") + " added to a " + esc(coin) + " " + esc(side.toLowerCase());
    else if (e.act === "TRIM") sum = esc(e.w || "Core wallet") + " trimmed a " + esc(coin) + " " + esc(side.toLowerCase());
    if (e.usd) sum += " · " + usd(e.usd) + " traded";
    var ntl = parseUsd(e.usd != null ? e.usd : e.ntl);
    var frac = positionFrac(e);
    return {
      id: "tape:" + e.id,
      t: e.t1 || e.t0 || 0,
      kind: e.act,
      coin: coin,
      side: side,
      summary: sum,
      href: hrefTape(e.id),
      targetId: "ev-" + e.id,
      icon: ICON[e.act] || "•",
      title: LAB[e.act] || e.act,
      usd: ntl,
      frac: frac,
      pre: e.pre,
      post: e.post
    };
  }

  function callEvent(c, kind) {
    if (!c || !c.id || isPrivate(c)) return null;
    var side = String(c.side || "").toUpperCase();
    var coin = cn(c.coin);
    var t = kind === "posted" ? (c.postedAt || c.sentAt || c.t || 0) : (c.closedAt || c.resolvedAt || c.postedAt || 0);
    var sum;
    if (kind === "posted") sum = "Posted: " + esc(coin) + " " + esc(side.toLowerCase()) + (c.who ? " · " + esc(c.who) : "");
    else {
      var why = String(c.exitWhy || "").replace(/ at [\d.,]+\.?$/, "").replace(/\.$/, "");
      sum = esc(coin) + " " + esc(side.toLowerCase()) + " call closed" + (why ? " · " + esc(why) : "");
    }
    return {
      id: "call:" + c.id + ":" + kind,
      t: t,
      kind: kind,
      coin: coin,
      side: side,
      summary: sum,
      href: hrefCall(c),
      targetId: "call-" + (c.msg != null ? c.msg : c.id),
      icon: ICON[kind] || "📣",
      title: LAB[kind] || kind
    };
  }

  function collect(tape, desk) {
    var out = [];
    var evs = (tape && tape.events) || [];
    for (var i = 0; i < evs.length; i++) {
      var te = tapeEvent(evs[i]);
      if (te) out.push(te);
    }
    var calls = (desk && desk.calls) || [];
    for (var j = 0; j < calls.length; j++) {
      var c = calls[j];
      var p = callEvent(c, "posted");
      if (p) out.push(p);
      if (c.status && c.status !== "open" && (c.closedAt || c.resolvedAt)) {
        var x = callEvent(c, c.status === "hit" || c.status === "stopped" ? c.status : "closed");
        if (x) out.push(x);
      }
    }
    return out;
  }

  function timeUK(t) { return t ? ukHM.format(new Date(t)) + " UK" : ""; }

  function sideHtml(side) {
    if (!side) return "";
    var k = side === "LONG" ? "L" : "S";
    return ' <span class="wsa-ping-side ' + k + '">' + esc(side) + "</span>";
  }

  function toastHtml(ev) {
    return '<div class="row"><div class="wsa-ping-ico" aria-hidden="true">' + esc(ev.icon) + '</div><div>' +
      '<div class="wsa-ping-k">' + esc(ev.title) + sideHtml(ev.side) + "</div>" +
      '<div class="wsa-ping-s">' + ev.summary + "</div>" +
      '<div class="wsa-ping-meta">' + esc(ev.coin || "") + (ev.coin ? " · " : "") + esc(timeUK(ev.t)) + "</div>" +
      '<button type="button" class="wsa-ping-go" data-go="' + esc(ev.id) + '">Go to event</button>' +
      "</div></div>" +
      '<button type="button" class="wsa-ping-x" aria-label="Dismiss">×</button>';
  }

  function itemHtml(ev, unread) {
    return '<li><button type="button" class="wsa-ping-item' + (unread ? " is-unread" : "") + '" data-go="' + esc(ev.id) + '">' +
      '<div class="wsa-ping-ico" aria-hidden="true">' + esc(ev.icon) + "</div>" +
      '<div class="wsa-ping-body"><div class="wsa-ping-k">' + esc(ev.title) + sideHtml(ev.side) + "</div>" +
      '<div class="wsa-ping-s">' + ev.summary + "</div></div>" +
      '<div class="wsa-ping-meta">' + esc(timeUK(ev.t)) + "</div></button></li>";
  }

  function ensureUI() {
    if (!stack) {
      stack = document.createElement("div");
      stack.className = "wsa-ping-stack";
      stack.setAttribute("aria-live", "polite");
      (document.body || document.documentElement).appendChild(stack);
    }
    if (!panel) {
      panel = document.createElement("div");
      panel.className = "wsa-ping-panel";
      panel.hidden = true;
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-label", "Recent events");
      (document.body || document.documentElement).appendChild(panel);
    }
    mountBell();
    if (document.querySelector(".v4-bnav, .bnav")) document.body.classList.add("wsa-ping-has-bnav");
    renderPanel();
    renderBadge();
  }

  function mountBell() {
    if (document.querySelector(".wsa-ping-btn")) {
      bell = document.querySelector(".wsa-ping-btn");
      badge = bell.querySelector(".wsa-ping-badge");
      return true;
    }
    var host = document.querySelector(".v4-ctas, .ctas");
    if (!host) {
      var top = document.querySelector("header.top");
      if (top) host = top;
    }
    if (!host) return false;
    bell = document.createElement("button");
    bell.type = "button";
    bell.className = "wsa-ping-btn";
    bell.setAttribute("aria-label", "Event alerts");
    bell.setAttribute("aria-expanded", "false");
    bell.title = "Event alerts";
    bell.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2c0 .5-.2 1-.6 1.4L4 17h5"/><path d="M9.9 17a2.1 2.1 0 0 0 4.2 0"/></svg><span class="wsa-ping-badge" hidden>0</span>';
    badge = bell.querySelector(".wsa-ping-badge");
    var theme = host.querySelector(".wsa-tt-wrap");
    if (host.matches && host.matches("header.top") && theme) {
      var cluster = document.createElement("span");
      cluster.className = "wsa-ping-cluster";
      theme.replaceWith(cluster);
      cluster.appendChild(bell);
      cluster.appendChild(theme);
    } else if (theme) host.insertBefore(bell, theme);
    else host.appendChild(bell);
    bell.addEventListener("click", function (e) {
      e.stopPropagation();
      togglePanel();
    });
    return true;
  }

  function placePanel() {
    if (!panel || !bell || panel.hidden) return;
    var r = bell.getBoundingClientRect();
    var w = panel.offsetWidth || 360;
    var left = Math.min(Math.max(8, r.right - w), window.innerWidth - w - 8);
    var top = r.bottom + 8;
    if (top + 280 > window.innerHeight && r.top > 280) top = r.top - 8 - Math.min(panel.offsetHeight || 280, window.innerHeight - 16);
    panel.style.left = left + "px";
    panel.style.top = Math.max(8, top) + "px";
  }

  function notifLabel() {
    if (!("Notification" in window)) return null;
    var p = Notification.permission;
    if (p === "granted") return "Alerts on";
    if (p === "denied") return "Alerts blocked";
    return "Enable alerts";
  }

  function renderPanel() {
    if (!panel) return;
    var enable = notifLabel();
    var actions = '<button type="button" class="wsa-ping-mini' + (armed() ? " on" : "") + '" data-act="sound">' + (armed() ? "Sound on" : "Sound off") + "</button>";
    if (enable) actions += '<button type="button" class="wsa-ping-mini' + (enable === "Alerts on" ? " on" : "") + '" data-act="notify">' + enable + "</button>";
    if (state.unread.length) actions += '<button type="button" class="wsa-ping-mini" data-act="clear">Mark read</button>';
    var list = state.inbox.length
      ? '<ul class="wsa-ping-list">' + state.inbox.map(function (ev) {
          return itemHtml(ev, state.unread.indexOf(ev.id) >= 0);
        }).join("") + "</ul>"
      : '<div class="wsa-ping-empty">No recent events. New pings will show up here.</div>';
    panel.innerHTML = '<div class="wsa-ping-ph"><b>Alerts</b><div class="wsa-ping-actions">' + actions + "</div></div>" + list;
  }

  function togglePanel(force) {
    if (!panel) return;
    var open = force == null ? panel.hidden : force;
    panel.hidden = !open;
    if (bell) bell.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) { renderPanel(); placePanel(); }
  }

  function renderBadge() {
    var n = state.unread.length;
    if (badge) {
      badge.hidden = n === 0;
      badge.textContent = n > 9 ? "9+" : String(n);
    }
    if (bell) bell.setAttribute("aria-label", n ? ("Event alerts, " + n + " unread") : "Event alerts");
    document.title = n ? "(" + n + ") " + titleBase : titleBase;
  }

  function syncArmUI() {
    if (!panel || panel.hidden) return;
    renderPanel();
    placePanel();
  }

  function findEv(id) {
    for (var i = 0; i < state.inbox.length; i++) if (state.inbox[i].id === id) return state.inbox[i];
    return null;
  }

  function markRead(id) {
    if (id) state.unread = state.unread.filter(function (x) { return x !== id; });
    else state.unread = [];
    saveStore(state);
    renderBadge();
    renderPanel();
  }

  function focusTarget(targetId) {
    if (!targetId) return false;
    var el = document.getElementById(targetId);
    if (!el && targetId.indexOf("ev-") === 0) {
      try { el = document.querySelector('.ev[data-id="' + CSS.escape(targetId.slice(3)) + '"]'); } catch (e) {}
    }
    if (!el) return false;
    el.classList.add("wsa-ping-hl");
    try { el.scrollIntoView({ block: "center", behavior: RM ? "auto" : "smooth" }); } catch (e2) { el.scrollIntoView(true); }
    setTimeout(function () { el.classList.remove("wsa-ping-hl"); }, 4000);
    return true;
  }

  function focusHash() {
    var h = (location.hash || "").replace(/^#/, "");
    if (!h) return;
    if (focusTarget(h)) return;
    var tries = 0;
    var t = setInterval(function () {
      tries += 1;
      if (focusTarget(h) || tries > 40) clearInterval(t);
    }, 250);
  }

  function go(ev) {
    if (!ev) return;
    markRead(ev.id);
    togglePanel(false);
    var url;
    try { url = new URL(ev.href, location.href); } catch (e) { location.href = ev.href; return; }
    var here = location.pathname.replace(/\/$/, "");
    var there = url.pathname.replace(/\/$/, "");
    if (here === there) {
      if (url.hash && url.hash !== location.hash) history.replaceState(null, "", url.hash);
      focusHash();
    } else {
      location.href = url.href;
    }
  }

  function chirp(kind) {
    if (!armed() || RM) return;
    var last = 0;
    try { last = +localStorage.getItem(CHIRP_KEY) || 0; } catch (e) {}
    if (Date.now() - last < 30000) return;
    try { localStorage.setItem(CHIRP_KEY, String(Date.now())); } catch (e2) {}
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === "suspended") AC.resume().catch(function () {});
      var f = kind === "FLIP" ? [660, 990, 660] : kind === "CLOSE" || kind === "stopped" || kind === "closed" ? [880, 560] : [620, 940];
      f.forEach(function (hz, i) {
        var o = AC.createOscillator(), g = AC.createGain();
        o.type = "sine"; o.frequency.value = hz;
        g.gain.setValueAtTime(0, AC.currentTime + i * 0.11);
        g.gain.linearRampToValueAtTime(0.18, AC.currentTime + i * 0.11 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + i * 0.11 + 0.16);
        o.connect(g).connect(AC.destination);
        o.start(AC.currentTime + i * 0.11);
        o.stop(AC.currentTime + i * 0.11 + 0.18);
      });
    } catch (e3) {}
  }

  function notify(ev) {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    if (document.visibilityState === "visible") return;
    try {
      var n = new Notification(ev.title + (ev.coin ? " · " + ev.coin : "") + (ev.side ? " " + ev.side : ""), {
        body: ev.summary.replace(/<[^>]+>/g, "") + " · " + timeUK(ev.t),
        icon: ROOT + "favicon-192.png",
        tag: ev.id,
        silent: armed() ? false : true
      });
      n.onclick = function () { try { window.focus(); } catch (e) {} go(ev); try { n.close(); } catch (e2) {} };
      setTimeout(function () { try { n.close(); } catch (e3) {} }, DISMISS_MS);
    } catch (e4) {}
  }

  function showToast(ev) {
    ensureUI();
    var t = document.createElement("div");
    t.className = "wsa-ping-toast";
    t.setAttribute("data-id", ev.id);
    t.innerHTML = toastHtml(ev);
    t.querySelector(".wsa-ping-go").addEventListener("click", function () { go(ev); dismissToast(t, true); });
    t.querySelector(".wsa-ping-x").addEventListener("click", function () { dismissToast(t, true); });
    stack.appendChild(t);
    setTimeout(function () { dismissToast(t, false); }, DISMISS_MS);
  }

  function dismissToast(t, immediate) {
    if (!t || t._out) return;
    t._out = true;
    if (immediate || RM) { t.remove(); return; }
    t.classList.add("is-out");
    setTimeout(function () { t.remove(); }, 320);
  }

  function announce(fresh) {
    fresh = (fresh || []).filter(isAlertable);
    if (!fresh.length) return;
    fresh.sort(function (a, b) { return a.t - b.t; });
    for (var i = 0; i < fresh.length; i++) {
      var ev = fresh[i];
      state.inbox = [ev].concat(state.inbox.filter(function (x) { return x.id !== ev.id; })).slice(0, INBOX_N);
      if (state.unread.indexOf(ev.id) < 0) state.unread = [ev.id].concat(state.unread).slice(0, INBOX_N);
      showToast(ev);
      notify(ev);
    }
    chirp(fresh[fresh.length - 1].kind);
    saveStore(state);
    renderBadge();
    if (panel && !panel.hidden) renderPanel();
  }

  function ingest(items, opts) {
    opts = opts || {};
    var now = Date.now();
    var seen = new Set(state.seen);
    var fresh = [];
    for (var i = 0; i < items.length; i++) {
      var ev = items[i];
      if (!ev || !ev.id || seen.has(ev.id)) continue;
      seen.add(ev.id);
      state.seen.push(ev.id);
      if (!state.inited) continue;
      if (!opts.force && ev.t && now - ev.t > FRESH_MS) continue;
      if (isAlertable(ev)) fresh.push(ev);
    }
    if (!state.inited) {
      state.inited = true;
      saveStore(state);
      return [];
    }
    if (fresh.length) saveStore(state);
    if (!opts.silent) announce(fresh);
    return fresh;
  }

  async function scan() {
    var tape = null, desk = null;
    var rs = await Promise.allSettled([getJson("core-tape.json"), getJson("desk.json")]);
    if (rs[0].status === "fulfilled") tape = rs[0].value;
    if (rs[1].status === "fulfilled") desk = rs[1].value;
    if (!tape && !desk) return;
    ingest(collect(tape, desk));
  }

  function schedule() {
    clearTimeout(pollTimer);
    pollTimer = setTimeout(function () {
      scan().catch(function () {}).finally(schedule);
    }, POLL);
  }

  function requestNotify() {
    if (!("Notification" in window)) return;
    if (Notification.permission === "granted" || Notification.permission === "denied") { renderPanel(); return; }
    Notification.requestPermission().then(function () { renderPanel(); placePanel(); }).catch(function () {});
  }

  function onDocClick(e) {
    var goBtn = e.target.closest && e.target.closest("[data-go]");
    if (goBtn && (panel.contains(goBtn) || (stack && stack.contains(goBtn)))) {
      var ev = findEv(goBtn.getAttribute("data-go"));
      if (ev) go(ev);
      return;
    }
    var act = e.target.closest && e.target.closest("[data-act]");
    if (act && panel.contains(act)) {
      var a = act.getAttribute("data-act");
      if (a === "sound") setArmed(!armed());
      else if (a === "notify") requestNotify();
      else if (a === "clear") { markRead(null); placePanel(); }
      return;
    }
    if (panel && !panel.hidden && !panel.contains(e.target) && e.target !== bell && !(bell && bell.contains(e.target))) {
      togglePanel(false);
    }
  }

  function simulate(list) {
    ensureUI();
    if (!state.inited) { state.inited = true; }
    var evs = list && list.length ? list : [demoEvent("OPEN"), demoEvent("posted")];
    evs.forEach(function (ev) {
      state.seen.push(ev.id);
    });
    announce(evs);
    return evs;
  }

  function demoEvent(kind) {
    var t = Date.now();
    if (kind === "posted") {
      return {
        id: "demo:call:" + t,
        t: t,
        kind: "posted",
        coin: "ETH",
        side: "SHORT",
        summary: "Posted: ETH short · demo toast",
        href: ROOT + "index.html#call-demo",
        targetId: "call-demo",
        icon: ICON.posted,
        title: LAB.posted
      };
    }
    return {
      id: "demo:tape:" + t,
      t: t,
      kind: "OPEN",
      coin: "BTC",
      side: "SHORT",
      summary: "0xdemo opened a BTC short · $1.2M traded",
      href: ROOT + "war-room.html#ev-demo-btc-open",
      targetId: "ev-demo-btc-open",
      icon: ICON.OPEN,
      title: LAB.OPEN
    };
  }

  function start() {
    ensureUI();
    if (!bell) {
      var mo = new MutationObserver(function () { if (mountBell()) { mo.disconnect(); renderBadge(); } });
      mo.observe(document.body || document.documentElement, { childList: true, subtree: true });
      setTimeout(function () { mo.disconnect(); }, 8000);
    }
    focusHash();
    var demo = /(?:\?|&)pingdemo=1(?:&|$)/.test(location.search);
    scan().catch(function () {}).finally(function () {
      if (demo) setTimeout(function () { simulate(); }, 400);
      schedule();
    });
  }

  document.addEventListener("click", onDocClick);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) { scan().catch(function () {}); schedule(); }
  });
  window.addEventListener("hashchange", focusHash);
  window.addEventListener("resize", placePanel);
  window.addEventListener("storage", function (e) {
    if (e.key === LS) { state = loadStore(); renderBadge(); if (panel && !panel.hidden) renderPanel(); }
    if (e.key === ARMED_KEY) syncArmUI();
  });

  window.WSAPings = { simulate: simulate, go: go, scan: scan, focusHash: focusHash, isAlertable: isAlertable, parseUsd: parseUsd, MIN_WHALE_USD: MIN_WHALE_USD, MIN_ADD_TRIM_FRAC: MIN_ADD_TRIM_FRAC };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
