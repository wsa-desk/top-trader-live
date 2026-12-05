/* WSA clean layer v1 · 5 Dec 2026. Presentation only: no data is fetched, changed or hidden permanently.
   1 nav: 4 tabs + More (all three chromes)   2 home hero from the existing state card   3 lists collapse to 5 + "All N"
   4 grade chips on leaderboard rows (from the row's own closes and PnL windows).  Removing the script tag restores the old page. */
(function () {
  "use strict";
  var D = document, page = (D.documentElement.dataset.page || "").toLowerCase();
  var q = function (s, r) { return (r || D).querySelector(s); }, qa = function (s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); };
  var busy = false;

  /* ---------- 1 nav ---------- */
  var MAIN = [["index.html", "Calls", ["calls", "home", "desk"]], ["record.html", "Record", ["record", "systems"]], ["t/core.html", "Core", ["core", "traders", "positions"]], ["whales.html", "Whales", ["whales"]], ["war-room.html", "Watchfloor", ["war-room"], "wf"]];
  var MORE = [["t/leaderboard.html", "Leaders"], ["insights.html", "Insights"], ["strength.html", "Strength"], ["bot.html", "Grok bot"], ["wallet-changes.html", "Wallet changes"], ["method.html", "How it works"]];
  function rootOf(nav) {
    var a = q('a[href$="index.html"]', nav);
    if (a) return a.getAttribute("href").replace(/index\.html$/, "");
    var b = q("a[href]", nav); if (!b) return "";
    var h = b.getAttribute("href"); return h.replace(/(t\/)?[a-z\-]+\.html.*$/, "");
  }
  function rebuildNav(nav, bottom) {
    if (nav.getAttribute("data-wc")) return;
    var root = rootOf(nav), inT = /\/t\/[^/]*$/.test(location.pathname) || /\/t\/?$/.test(location.pathname);
    if (/^(\.\.\/)/.test(root) === false && inT && !/^https?:|^\//.test(root)) root = "../" + root.replace(/^(\.\/)?/, "");
    var curMain = null;
    MAIN.forEach(function (m) { if (m[2].indexOf(page) >= 0) curMain = m[0]; });
    var html = MAIN.map(function (m) {
      var wf = m[3] === "wf";
      return '<a href="' + root + m[0] + '"' + (m[0] === curMain ? ' aria-current="page"' : "") + (wf ? ' class="wf-link"' : "") + ">" + (wf ? '<span class="wf-dot" aria-hidden="true"></span>' : "") + m[1] + "</a>";
    }).join("");
    var pop = MORE.map(function (m) {
      var cur = (m[0].replace(/^t\//, "").replace(/\.html$/, "") === page);
      return '<a href="' + root + m[0] + '"' + (cur ? ' aria-current="page"' : "") + ">" + m[1] + "</a>";
    }).join("");
    var moreCur = !curMain;
    html += '<div class="wc-more' + (moreCur ? " cur" : "") + '"><button type="button" aria-haspopup="true" aria-expanded="false">More</button><div class="wc-pop" role="menu">' + pop + "</div></div>";
    nav.innerHTML = html; nav.setAttribute("data-wc", "1");
    var box = q(".wc-more", nav), btn = q("button", box);
    btn.addEventListener("click", function (e) { e.stopPropagation(); var o = box.classList.toggle("open"); btn.setAttribute("aria-expanded", o ? "true" : "false"); });
  }
  D.addEventListener("click", function (e) { qa(".wc-more.open").forEach(function (b) { if (!b.contains(e.target)) { b.classList.remove("open"); var x = q("button", b); if (x) x.setAttribute("aria-expanded", "false"); } }); });
  D.addEventListener("keydown", function (e) { if (e.key === "Escape") qa(".wc-more.open").forEach(function (b) { b.classList.remove("open"); }); });
  function ensureNav() {
    if (q("nav.nav, nav.v4-nav, nav.bnav, nav.v4-bnav")) return;
    var inT = /\/t\/[^/]*$/.test(location.pathname) || /\/t\/?$/.test(location.pathname);
    var root = inT ? "../" : "";
    var brand = root + "index.html";
    if (!q(".v4-top, header.top")) {
      var h = D.createElement("header");
      h.className = "v4-top";
      h.innerHTML = '<div class="v4-top-in"><a class="v4-brand" href="' + brand + '">Wall Street Alpha <span class="v4-hide-s">· Trading Desk</span></a><nav class="v4-nav" aria-label="Main"></nav></div>';
      D.body.insertBefore(h, D.body.firstChild);
    } else if (!q("nav.nav, nav.v4-nav")) {
      var bar = q(".v4-top-in, header.top, .v4-top");
      var n = D.createElement("nav"); n.className = "v4-nav"; n.setAttribute("aria-label", "Main");
      bar.appendChild(n);
    }
    if (!q("nav.bnav, nav.v4-bnav")) {
      var b = D.createElement("nav"); b.className = "v4-bnav"; b.setAttribute("aria-label", "Main");
      D.body.appendChild(b);
    }
  }
  function navs() {
    ensureNav();
    qa("nav.nav,nav.v4-nav,nav.bnav,nav.v4-bnav").forEach(function (n) { rebuildNav(n, /bnav/.test(n.className)); });
  }

  /* ---------- 2 hero (first-visit pitch; numbers from live desk/leaderboard or the page's own pills) ---------- */
  var TG = "https://t.me/+hM_rIPAmBCQzYjQ8";
  function fmtR(v) {
    if (v == null || v === "") return "";
    if (typeof v === "number") {
      var sign = v > 0 ? "+" : "";
      var t = Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2);
      return sign + String(t).replace(/\.?0+$/, "") + "R";
    }
    var s = String(v).trim();
    if (s && !/r$/i.test(s)) s += "R";
    return s;
  }
  function rCls(s) { s = String(s || ""); return /^[-−]/.test(s) ? "down" : "up"; }
  function heroHtml(f) {
    var nW = f.wallets, nPost = f.posted, nOpen = f.openN;
    var lede = (nW ? "We track " + nW + " of the largest public traders. " : "We track the largest public traders on Hyperliquid. ") +
      "When one opens or adds $2M+, we post the entry and stop on Telegram, and score every call in public, losses included." +
      ' <a href="method.html#sources">What we track</a>';
    var live = f.quiet
      ? ("No new call right now" + (nOpen ? " · " + nOpen + " open" : ""))
      : (f.liveLine || "A call is live now" + (nOpen ? " · " + nOpen + " open" : ""));
    var proof = [];
    if (nPost) proof.push("<span>" + nPost + " calls posted since 28 Nov</span>");
    if (nW) proof.push("<span>" + nW + " wallets tracked</span>");
    if (f.closedR && f.openR) proof.push("<span>record <b class=\"" + rCls(f.closedR) + "\">" + esc(f.closedR) + "</b> closed, <b class=\"" + rCls(f.openR) + "\">" + esc(f.openR) + "</b> still open</span>");
    else if (f.closedR) proof.push("<span>record <b class=\"" + rCls(f.closedR) + "\">" + esc(f.closedR) + "</b> closed</span>");
    else if (f.openR) proof.push("<span>open <b class=\"" + rCls(f.openR) + "\">" + esc(f.openR) + "</b></span>");
    return "<h1>Trade alongside the biggest wallets on Hyperliquid.</h1>" +
      '<p class="wc-lede">' + lede + "</p>" +
      '<div class="wc-ctas"><a class="wc-cta" href="' + esc(f.channel || TG) + '" rel="noopener">Join Telegram</a>' +
      '<a class="wc-cta2" href="record.html">See the record</a>' +
      '<a class="wc-cta2 wc-cta-wf" href="war-room.html"><span class="wf-dot" aria-hidden="true"></span>Open the Watchfloor</a></div>' +
      '<p class="wc-live">' + esc(live) + "</p>" +
      (proof.length ? '<p class="wc-proof">' + proof.join(" · ") + "</p>" : "");
  }
  function factsFromDom() {
    var f = { wallets: null, posted: null, openN: null, closedR: "", openR: "", quiet: true, liveLine: "", channel: TG };
    var prim = q("#primary article.state"), pill = q("#pill");
    var chip = prim && q(".state-h .chip", prim), h2 = prim && q("h2", prim);
    if (chip) f.quiet = /s-none/.test(chip.className);
    if (!f.quiet && chip) f.liveLine = chip.textContent.trim() + (h2 ? " · " + h2.textContent.trim() : "");
    if (pill) {
      var cEl = q('[data-k="closedR"]', pill), oEl = q('[data-k="openR"]', pill);
      if (cEl) f.closedR = cEl.textContent.trim();
      if (oEl) f.openR = oEl.textContent.trim();
      var mutes = qa(".muted", pill).map(function (x) { return x.textContent; });
      var nums = mutes.filter(function (t) { return /^\(\d+\)$/.test(t.trim()); }).map(function (t) { return t.replace(/[()]/g, "").trim(); });
      if (nums[1]) f.openN = nums[1];
    }
    if (!f.openN && h2) {
      var m = h2.textContent.match(/(\d+)\s+calls still open/i);
      if (m) f.openN = m[1];
    }
    var bodyTxt = (q("main") || D.body).textContent || "";
    var pm = bodyTxt.match(/(\d+)\s+calls posted since\s+28 Nov/i);
    if (pm) f.posted = pm[1];
    var join = q("a.v4-follow[href*='t.me'], a[href*='t.me/+'], header a[href*='t.me']");
    if (join) f.channel = join.getAttribute("href");
    return f;
  }
  function applyHero(f) {
    var grid = q(".home-grid"); if (!grid || !D.body) return;
    D.body.classList.add("wc-on"); D.body.classList.toggle("wc-quiet", !!f.quiet);
    var h = q(".wc-hero");
    var html = heroHtml(f);
    if (!h) { h = D.createElement("section"); h.className = "wc-hero"; grid.parentNode.insertBefore(h, grid); }
    if (h.getAttribute("data-sig") !== html) { h.innerHTML = html; h.setAttribute("data-sig", html); }
  }
  function hero() {
    if (page && page !== "calls" && page !== "home" && page !== "desk" && page !== "") return;
    if (!q(".home-grid")) return;
    var f = factsFromDom();
    if (hero._facts) {
      ["wallets", "posted", "channel"].forEach(function (k) { if (hero._facts[k] && !f[k]) f[k] = hero._facts[k]; });
    }
    applyHero(f);
    if (hero._got) return;
    hero._got = true;
    var tryFetch = function (url) {
      return fetch(url).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    };
    var live = function (name) {
      return (window.WSA && WSA.get) ? WSA.get(name, true).catch(function () { return null; }) : tryFetch("data/" + name);
    };
    Promise.all([
      tryFetch("data/leaderboard.json").then(function (d) { return d || live("leaderboard.json"); }),
      tryFetch("data/wallet_changes.json"),
      live("desk.json")
    ]).then(function (arr) {
      var lb = arr[0], wc = arr[1], desk = arr[2];
      if (lb && typeof lb.n === "number") f.wallets = String(lb.n);
      else if (wc && typeof wc.tracked === "number") f.wallets = String(wc.tracked);
      if (desk && desk.channel) f.channel = desk.channel;
      if (desk && desk.stats) {
        var s = desk.stats;
        if (s.n != null && !f.posted) f.posted = String(s.n);
        if (s.open != null && !f.openN) f.openN = String(s.open);
        if (!f.closedR && s.closedR != null) f.closedR = fmtR(s.closedR);
        if (!f.openR && s.openR != null) f.openR = fmtR(s.openR);
      }
      hero._facts = { wallets: f.wallets, posted: f.posted, channel: f.channel };
      applyHero(f);
    }).catch(function () {});
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---------- 3 collapsed lists ---------- */
  var LISTS = [["#open .rows", ".crow", 5, "calls"], [".rows", ".crow", 5, "calls"], [".dials", ".gauge", 6, "coins"], [".cw-list", ".cw-row", 5, "wallets"], [".lb-list", ".lb-r", 5, "wallets"],
    [".feed", ".fi", 5, "moves"], [".grid.g1", ".wallet-row", 5, "wallets"], [".wc-chg", ".wc-chg-row", 8, "changes"]];
  var open = {};
  function collapse() {
    var seen = [];
    LISTS.forEach(function (L, li) {
      qa(L[0]).forEach(function (c, ci) {
        if (seen.indexOf(c) >= 0) return; seen.push(c);
        var items = Array.prototype.filter.call(c.children, function (x) { return x.matches(L[1]); });
        var key = L[0] + "#" + ci + "#" + page, n = L[2];
        var btnRow = c.nextElementSibling && c.nextElementSibling.classList.contains("wc-more-row") && c.nextElementSibling.getAttribute("data-key") === key ? c.nextElementSibling : null;
        if (items.length <= n + 1) { if (btnRow) btnRow.remove(); items.forEach(function (x) { x.classList.remove("wc-hide"); }); c.classList.remove("wc-collapsed"); return; }
        var coll = !open[key];
        items.forEach(function (x, i) { var hide = coll && i >= n; if (hide !== x.classList.contains("wc-hide")) x.classList.toggle("wc-hide", hide); });
        if (coll !== c.classList.contains("wc-collapsed")) c.classList.toggle("wc-collapsed", coll);
        var label = coll ? 'All ' + items.length + ' ' + L[3] + '<span class="n">+' + (items.length - n) + "</span>" : "Show top " + n;
        if (!btnRow) {
          btnRow = D.createElement("div"); btnRow.className = "wc-more-row"; btnRow.setAttribute("data-key", key);
          btnRow.innerHTML = '<button type="button" class="wc-more-btn"></button>';
          btnRow.firstChild.addEventListener("click", function () { open[key] = !open[key]; run(); });
          c.parentNode.insertBefore(btnRow, c.nextSibling);
        }
        var b = btnRow.firstChild; if (b.getAttribute("data-l") !== label) { b.innerHTML = label; b.setAttribute("data-l", label); }
        b.setAttribute("aria-expanded", coll ? "false" : "true");
        if (L[0] === ".lb-list") { c.setAttribute("data-wc-key", key); }
      });
    });
  }
  /* leaderboard: searching or sorting must show every row */
  D.addEventListener("input", function (e) { if (e.target && e.target.closest && e.target.closest(".lb-search")) { qa(".lb-list").forEach(function (c) { var k = c.getAttribute("data-wc-key"); if (k && !open[k]) { open[k] = true; run(); } }); } });
  D.addEventListener("click", function (e) { if (e.target && e.target.closest && e.target.closest(".lb-sort")) { qa(".lb-list").forEach(function (c) { var k = c.getAttribute("data-wc-key"); if (k) open[k] = true; }); setTimeout(run, 50); } });

  /* ---------- 4 grade chips on leaderboard rows ---------- */
  var LBROWS = null;
  function grade(r) {
    /* Proven: profitable all time AND over the last 30 days with 20+ closed trades. Thin record: profitable but fewer than 20 closed trades. Down 30d: 30-day PnL below zero. */
    var w = r.w || {}, all = w.all && w.all[0], d30 = w["30d"] && w["30d"][0], closes = r.wr && r.wr[1];
    if (all == null || closes == null) return null;
    if (d30 != null && d30 < 0) return ["Down 30d", ""];
    if (all > 0 && closes >= 20) return ["Proven", "pr"];
    if (all > 0) return ["Thin record", ""];
    return null;
  }
  function chips() {
    if (page !== "leaderboard" || !D.body) return;
    var rows = qa(".lb-list a.lb-r"); if (!rows.length) return;
    if (!LBROWS) {
      if (LBROWS === false) return; LBROWS = false;
      var get = window.TTLData ? window.TTLData.get("leaderboard.json") : fetch("leaderboard.json").then(function (r) { return r.json(); });
      Promise.resolve(get).then(function (d) { LBROWS = {}; ((d && d.rows) || []).forEach(function (r) { LBROWS[(r.addr || "").toLowerCase()] = r; }); run(); }).catch(function () { LBROWS = false; });
      return;
    }
    rows.forEach(function (a) {
      if (a.querySelector(".wc-grade")) return;
      var m = /0x[0-9a-f]{40}/i.exec(a.getAttribute("href") || ""); if (!m) return;
      var r = LBROWS[m[0].toLowerCase()]; var g = r && grade(r); if (!g) return;
      var who = a.querySelector(".lb-who"); if (!who) return;
      var s = D.createElement("span"); s.className = "wc-grade " + g[1]; s.textContent = g[0]; s.title = g[0] === "Proven" ? "Profitable all time and over 30 days, 20+ closed trades" : g[0] === "Thin record" ? "Profitable, but fewer than 20 closed trades" : "Lost money over the last 30 days";
      (who.querySelector(".lb-nm") || who.lastElementChild || who).appendChild(s);
    });
  }

  function wcLink() {
    if (["core", "leaderboard", "whales"].indexOf(page) < 0 || q(".wc-foot")) return;
    var main = q("main") || D.body, f = q("footer", main) || q("footer") || null, a = D.createElement("p");
    a.className = "wc-foot note"; a.innerHTML = '<a href="' + (/\/t\//.test(location.pathname) ? "../" : "") + 'wallet-changes.html">Wallet changes →</a> <span class="muted">every wallet we add, retire or re-grade, and why</span>';
    (f && f.parentNode ? f.parentNode : main).insertBefore(a, f && f.parentNode ? f : null);
  }
  function run() {
    if (busy) return; busy = true;
    try { if (mo) mo.disconnect(); navs(); hero(); collapse(); chips(); wcLink(); } catch (e) { if (window.console) console.warn("wsa-clean", e); }
    busy = false; if (mo && D.body) mo.observe(D.body, { childList: true, subtree: true });
  }
  var t = null, mo = null;
  function later() { clearTimeout(t); t = setTimeout(run, 120); }
  function start() { mo = new MutationObserver(later); run(); setTimeout(run, 400); setTimeout(run, 1500); }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start); else start();
})();
