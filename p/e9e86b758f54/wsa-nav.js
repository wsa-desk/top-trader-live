/* WSA clarity layer r1 · 6 Dec 2026. Presentation only: no data is changed. Header/sub-nav HTML is static (apply_clarity_layer.py);
   this script adds: dropdown + mobile menu behaviour, theme/alert buttons moved into the new header, one headline + one sentence per page,
   plain-English tooltips for jargon, the strength / macro split, and the home "right now" cards. */
(function () {
  "use strict";
  var D = document, H = D.documentElement, page = (H.getAttribute("data-page") || "").toLowerCase();
  var top = D.querySelector(".wn-top"); if (!top) return;
  var ROOT = top.getAttribute("data-wn-root") || "";
  var q = function (s, r) { return (r || D).querySelector(s); }, qa = function (s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); };

  /* ---------- old strength anchors now live on the Macro & bottom page ---------- */
  if (page === "strength" && /^#(summary|v12|v12macro|flows|regime|v12details)$/.test(location.hash)) { location.replace("market.html" + location.hash); return; }

  /* ---------- dropdowns ---------- */
  function closeAll(except) { qa(".wn-dd.open").forEach(function (d) { if (d !== except) { d.classList.remove("open"); q(".wn-b", d).setAttribute("aria-expanded", "false"); } }); }
  qa(".wn-dd").forEach(function (dd) {
    var b = q(".wn-b", dd);
    b.addEventListener("click", function (e) { e.stopPropagation(); var o = !dd.classList.contains("open"); closeAll(dd); dd.classList.toggle("open", o); b.setAttribute("aria-expanded", o ? "true" : "false"); if (o) { var f = q(".wn-it", dd); if (f && e.detail === 0) f.focus(); } });
    dd.addEventListener("focusout", function (e) { if (!dd.contains(e.relatedTarget)) { dd.classList.remove("open"); b.setAttribute("aria-expanded", "false"); } });
  });
  D.addEventListener("click", function (e) { if (!e.target.closest || !e.target.closest(".wn-dd")) closeAll(); });
  var sheet = q("#wn-sheet"), mb = q(".wn-menu");
  if (sheet && sheet.parentNode !== D.body) D.body.appendChild(sheet); // the blurred header would otherwise trap the fixed sheet
  function sheetOpen(o) { if (!sheet) return; sheet.hidden = !o; mb.setAttribute("aria-expanded", o ? "true" : "false"); H.classList.toggle("wn-lock", o); q(".wn-menu-l", mb).textContent = o ? "Close" : "Menu"; }
  if (mb) mb.addEventListener("click", function () { sheetOpen(sheet.hidden); });
  D.addEventListener("keydown", function (e) { if (e.key === "Escape") { closeAll(); if (sheet && !sheet.hidden) sheetOpen(false); } });
  if (sheet) sheet.addEventListener("click", function (e) { if (e.target.closest("a")) sheetOpen(false); });

  /* ---------- theme switch + alert bell live in the new header ---------- */
  var tools = q(".wn-tools");
  function relocate() {
    var t = q(".wsa-tt-wrap"); if (t && !tools.contains(t)) tools.appendChild(t);
    var b = q(".wsa-ping-btn"); if (b && !tools.contains(b)) tools.insertBefore(b, tools.firstChild);
  }

  /* ---------- one headline + one sentence per page ---------- */
  var INTRO = {
    record: ["Track record", "Every call posted to the Telegram channel, scored the way it told you to exit, losses included. Start with the three totals, then open the ledger below for each call."],
    bot: ["Grok bot test fund", "A small public account that trades our calls automatically, shown read-only from Hyperliquid: balance, risk limits, open positions and fills."],
    whales: ["Whale activity", "Live moves by the wallets we track, then which of them have been worth copying. Filter by opens, adds, cuts or closes; tap a wallet for its profile."],
    core: ["Core wallets", "The handful of wallets our calls follow: what they hold, how they did over 30 days and their latest actions. Tap a wallet for its full profile."],
    leaderboard: ["Leaderboard", "Every individual trader we track, ranked by profit. Switch the time window or rank by % return, and tap a name to open their profile."],
    "wallet-changes": ["Wallet changes", "A dated log of every wallet we add, retire or re-grade, and why. Filter by the type of change."],
    insights: ["Positioning: which way big money leans", "How tracked wallets split long vs short on each coin, plus funding and liquidation crowding. Use it as context for a call, not as a signal on its own."],
    learn: ["How it works", "Where calls come from, how each one is managed, which wallets we follow and what we watch. New here? Read this first; the glossary at the bottom explains the jargon."],
    method: ["How the record is scored", "What counts as a call, the exit rules each call is scored under (R1 and R2), when we would stop posting, plus the rule changelog and API."],
    strength: ["Token strength: which coins held up best", null],
    market: ["Is bitcoin near a bottom?", null],
    positions: ["Open positions", "Every open position of the wallets we grade, biggest first. Filter by coin, wallet group and size; tap a wallet for its profile."]
  };
  var SECNAME = top.getAttribute("data-wn-secname") || "";
  function intro() {
    var it = INTRO[page]; if (!it) return;
    var h = qa("main h1, .ttl-page-head h1, .st-head h1").filter(function (x) { return !x.closest(".wn-top"); })[0]; if (!h) return;
    if (h.textContent !== it[0]) h.textContent = it[0];
    var k = h.previousElementSibling;
    if (k && /kicker/.test(k.className) && k.getAttribute("data-wn") !== "1") { k.textContent = SECNAME + (page === "strength" ? " · Token strength" : page === "market" ? " · Macro & bottom" : ""); k.setAttribute("data-wn", "1"); }
    if (!it[1]) return;
    var n = h.nextElementSibling;
    if (n && n.classList.contains("wn-lede")) { if (n.getAttribute("data-wn-t") !== it[1]) { n.innerHTML = it[1]; n.setAttribute("data-wn-t", it[1]); } return; }
    if (n && n.tagName === "P" && /lede|muted/.test(n.className)) { n.classList.add("wn-lede"); n.innerHTML = it[1]; n.setAttribute("data-wn-t", it[1]); return; }
    var p = D.createElement("p"); p.className = "wn-lede"; p.innerHTML = it[1]; p.setAttribute("data-wn-t", it[1]); h.insertAdjacentElement("afterend", p);
  }

  /* ---------- jargon tooltips ---------- */
  var G = {
    "R": "R = profit in units of the risk taken. +1R means you made what you risked to your stop; −1R means the stop was hit.",
    "R now": "Open profit in R units at the latest price: +1R = up by the amount risked to the stop.",
    "Score ↓": "Defensive score 0–100: how well the token held up against BTC since the 6 Oct 2025 top. Higher = held up better.",
    "Score": "Defensive score 0–100: how well the token held up against BTC since the 6 Oct 2025 top. Higher = held up better.",
    "1w": "Change in the score over the last week.", "4w": "Change in the score over the last 4 weeks.",
    "Robust rank (range)": "Rank stability: the token's median rank when the score is re-weighted many ways, with the best–worst range. A narrow range means the rank is reliable.",
    "Return since top": "Price change since BTC's closing top on 6 Oct 2025.",
    "vs BTC (log)": "Return relative to BTC on a log scale. Above 0 = beat BTC.",
    "Down cap.": "Down capture: how much of BTC's falls the token took. 50% = fell half as much as BTC. Lower is better.",
    "Up cap.": "Up capture: how much of BTC's bounces the token caught. 150% = rose 1.5× as much as BTC. Higher is better.",
    "Max DD": "Maximum drawdown: the biggest peak-to-trough fall since the top.",
    "Flags": "Warnings, such as event-driven moves or heavy supply inflation, that make the score less trustworthy.",
    "Bull Readiness": "Who looks set to lead when the market turns: capture asymmetry 35%, 8-week momentum vs BTC 25%, fee growth 15%, supply cleanliness 15%, positioning 10%.",
    "Capture": "Up capture minus down capture: positive = rises more with BTC than it falls with it.",
    "8w mom.": "8-week momentum: return vs BTC over the last 8 weeks.",
    "Fees growth": "Growth in protocol fees: a sign of real usage, not just price.",
    "Supply clean": "Supply cleanliness: low upcoming unlocks and little new supply.",
    "Positioning": "How traders are positioned in its perps (funding and open interest).",
    "Defensive #": "Its rank on the Defensive Strength table.",
    "Cash-flow tag": "Revenue-backed strength vs narrative-only strength.",
    "Scorecard": "How each part of the Bull Readiness score contributes.",
    "30D win rate": "Share of closing orders in the last 30 days that made money after fees.",
    "30D WIN RATE": "Share of closing orders in the last 30 days that made money after fees.",
    "WR": "Win rate: share of closing trades that made money.",
    "AV": "Account value: the wallet's current balance on Hyperliquid.",
    "Liq.": "Liquidation price: where the exchange would force-close the position.",
    "Lev.": "Leverage: position size divided by the margin behind it.",
    "Risk": "Distance from entry to stop, as a share of the account.",
    "Open exposure": "Total size of open positions, long plus short.",
    "Kill rules": "Rules that stop the desk posting calls if results fall below a set line."
  };
  var RENAME = { def_score: "Score", rob_median_rank: "Rank stability", excess: "vs BTC", down_capture: "Falls vs BTC", up_capture: "Rallies vs BTC", drawdown: "Worst drop", ret: "Since top", chg_1w: "1w", chg_4w: "4w" };
  var tipEls = []; var tipbox;
  function tag(el, tip) { if (el.getAttribute("data-wn-tip") === tip) return; el.setAttribute("data-wn-tip", tip); el.classList.add("wn-tip"); if (!el.hasAttribute("tabindex") && el.tagName !== "TH") el.setAttribute("tabindex", "0"); }
  function tips() {
    qa("th[data-k]").forEach(function (th) {
      var k = th.getAttribute("data-k"), raw = th.getAttribute("data-wn-raw");
      var txt = th.textContent, arrow = (txt.match(/[↓↑]/) || [""])[0];
      if (!raw || (RENAME[k] && txt.replace(/\s*[↓↑]\s*$/, "") !== RENAME[k])) { raw = txt.replace(/\s*[↓↑]\s*$/, ""); th.setAttribute("data-wn-raw", raw); }
      if (RENAME[k]) { var want = RENAME[k] + (arrow ? " " + arrow : ""); if (txt !== want) th.textContent = want; }
      var t = G[raw] || G[raw + " ↓"]; if (t) tag(th, t);
    });
    var scope = q("main") || D.body;
    qa("th:not([data-k]), .k, .lbl, .label, .ttl-stat-k, .stat-k, .ttl-k, dt, .mut, .muted.small, .small", scope).forEach(function (el) {
      if (el.childElementCount > 1) return; var t = el.textContent.trim(); if (t.length > 22) return; if (G[t]) tag(el, G[t]);
    });
  }
  function showTip(el) {
    if (!tipbox) { tipbox = D.createElement("div"); tipbox.id = "wn-tipbox"; tipbox.setAttribute("role", "tooltip"); D.body.appendChild(tipbox); }
    tipbox.textContent = el.getAttribute("data-wn-tip"); tipbox.hidden = false;
    var r = el.getBoundingClientRect(), w = Math.min(280, innerWidth - 16); tipbox.style.maxWidth = w + "px";
    var bw = tipbox.offsetWidth, bh = tipbox.offsetHeight, x = Math.max(8, Math.min(innerWidth - bw - 8, r.left + r.width / 2 - bw / 2)), y = r.bottom + 8;
    if (y + bh > innerHeight - 8) y = r.top - bh - 8; tipbox.style.left = x + "px"; tipbox.style.top = y + "px";
  }
  function hideTip() { if (tipbox) tipbox.hidden = true; }
  D.addEventListener("mouseover", function (e) { var el = e.target.closest && e.target.closest("[data-wn-tip]"); if (el) showTip(el); else hideTip(); });
  D.addEventListener("focusin", function (e) { var el = e.target.closest && e.target.closest("[data-wn-tip]"); if (el) showTip(el); });
  D.addEventListener("focusout", hideTip);
  D.addEventListener("touchstart", function (e) { var el = e.target.closest && e.target.closest("[data-wn-tip]"); if (el) showTip(el); else hideTip(); }, { passive: true });
  addEventListener("scroll", hideTip, { passive: true });

  /* ---------- strength + market pages ---------- */
  var MEAN = [
    // [match (start of the tile title, lower case), plain label, what this means, key]
    ["(a) capitulation", "Capitulation (forced selling)", "ON means holders have been selling at heavy losses. That has happened near past bottoms, but it can stay on for months.", "cap"],
    ["(b) 20w reclaim", "Trend repair (20-week average)", "A bottom only counts as confirmed once price closes two weeks above its 20-week average and that average turns up. Not there yet = no confirmed bottom.", "r20"],
    ["(c) alt rotation", "Altcoin rotation", "Whether money is spreading from BTC into altcoins. NONE means BTC still leads. A description, not a buy signal.", "alt"],
    ["(d) price family", "Price far below long-term averages", "ON when price is stretched well below its 200-week average, the Mayer multiple is low and few coins are above their 50-day average: typical of late bear markets.", "pf"],
    ["perp oi", "Leverage in futures (open interest)", "How much is bet with leverage. High and rising means a bigger risk of forced liquidations in either direction.", "oi"],
    ["oi-weighted funding", "Funding rate", "What longs pay shorts every 8 hours. Positive = most traders are long; negative = crowded shorts and squeeze risk.", "fund"],
    ["cme basis", "CME futures premium", "How much more CME futures cost than spot. A low premium means little appetite from institutions for leveraged longs.", "basis"],
    ["cftc leveraged", "Hedge-fund futures positioning (CFTC)", "Net position of leveraged funds on CME bitcoin futures. Very negative = heavy shorting, often the short leg of ETF basis trades.", "cftc"],
    ["deribit dvol", "Expected volatility (DVOL)", "How big a swing the options market expects. High readings mean traders expect large moves; it often spikes in panics.", "dvol"],
    ["25d skew", "Demand for crash protection (skew)", "Positive = puts cost more than calls, so traders are paying up to protect against further falls: a fearful market.", "skew"],
    ["fed funds", "US interest rate", "The Fed's policy rate. Higher rates tighten money and usually weigh on risk assets like crypto.", "ff"],
    ["fed net liquidity", "Fed net liquidity", "Dollars the Fed is effectively leaving in the system. Rising tends to help crypto; falling tends to hurt.", "liq"],
    ["net liquidity", "Fed net liquidity", "Dollars the Fed is effectively leaving in the system. Rising tends to help crypto; falling tends to hurt.", "liq"],
    ["bank reserves", "Bank reserves", "Cash banks hold at the Fed. A fast fall can be an early sign of tightening money.", "res"],
    ["sofr", "Overnight funding stress", "Gap between the market overnight rate and the Fed's rate. +5bp or more signals funding stress.", "sofr"],
    ["standing repo", "Emergency repo use", "Banks borrowing from the Fed's backstop. Near zero = no funding stress.", "srf"],
    ["tga", "Treasury cash account (TGA)", "The US government's cash at the Fed. When it rises it drains liquidity from markets; when it falls it adds some back.", "tga"],
    ["us 2y", "US 2-year yield", "The market's view of where rates are heading. Rising = tighter conditions ahead.", "y2"],
    ["5y breakeven", "Inflation expectations (5 years)", "What markets expect inflation to average over five years. Higher expectations make rate cuts less likely.", "be"],
    ["chicago fed nfci", "Financial conditions (NFCI)", "Below zero = money is looser than average. A rising reading means conditions are tightening.", "nfci"],
    ["broad trade-weighted", "US dollar strength", "A rising dollar usually puts pressure on crypto and other risk assets.", "usd"],
    ["dxy", "US dollar index (DXY)", "A rising dollar usually puts pressure on crypto and other risk assets.", "usd2"],
    ["us m2", "US money supply (M2)", "Slow background context: a growing money supply supports asset prices over long periods.", "m2"],
    ["global m2", "US money supply (M2)", "Slow background context: a growing money supply supports asset prices over long periods.", "m2"],
    ["vix", "Stock market fear (VIX)", "Above about 25 = stressed stock markets. Risk-off moves in stocks often hit crypto too.", "vix"],
    ["us hy oas", "Credit stress (junk-bond spread)", "Extra yield investors demand on risky company debt. Rising = credit stress; low = calm.", "hy"],
    ["us high-yield", "Credit stress (junk-bond spread)", "Extra yield investors demand on risky company debt. Rising = credit stress; low = calm.", "hy"],
    ["stablecoin net", "Stablecoin inflows", "New stablecoins = fresh cash coming into crypto. Negative = money leaving.", "stab"],
    ["miner revenue", "Miner profitability", "Below 1× means miners are losing money and may be forced to sell coins. Historically this shows up near bottoms.", "miner"],
    ["miner stress", "Miner stress", "Hash-ribbon capitulation and a low Puell multiple mean miners are under pressure. Historically this shows up near bottoms.", "miner2"],
    ["spot etf", "Spot ETF flows", "Weekly net money into US bitcoin ETFs. Big outflows = institutions selling (part of it is basis-trade unwinds).", "etf"],
    ["mstr mnav", "Strategy (MSTR) value vs its bitcoin", "Below 1× means the market values Strategy at less than the bitcoin it holds, a sign of stress. The answer depends on which definition you use.", "mnav"],
    ["rates / qt", "Fed balance sheet (QT)", "Whether the Fed is still shrinking its balance sheet. QT ending means less drain on liquidity.", "qt"],
    ["us 10y real", "Real 10-year yield", "Yield after inflation. High real yields make assets that pay no yield, like BTC, less attractive.", "ry"],
    ["us 10y", "US 10-year yield", "Long-term borrowing cost. Rising yields usually weigh on risk assets.", "y10"],
    ["usdjpy", "Yen carry trade (USD/JPY)", "A falling USD/JPY (stronger yen) can force carry-trade unwinds that hit risk assets.", "jpy"],
    ["nasdaq", "Tech stocks (Nasdaq-100)", "Crypto often moves with tech stocks. Below its averages = a risk-off backdrop.", "ndx"],
    ["btc dominance", "BTC dominance", "BTC's share of total crypto value. Falling = money rotating into altcoins.", "dom"],
    ["eth/btc", "ETH vs BTC", "Rising = ETH beating BTC, often an early sign that appetite for altcoins is coming back.", "ethbtc"],
    ["cycle timing", "Time since the cycle top", "Past bear markets bottomed about a year after the top. We are past that window, so timing alone says little now.", "cyc"],
    ["mvrv", "BTC price vs holders' average cost (MVRV)", "Below 1 means the average holder is under water. Past bottoms formed in this zone.", "mvrv"],
    ["btc weekly close", "Below the 200-week average", "Price under its 200-week average has only happened in deep bear markets.", "200w"],
    ["weekly close <", "Below the 200-week average", "Price under its 200-week average has only happened in deep bear markets.", "200w"],
    ["mayer", "Mayer multiple", "Price divided by its 200-day average. Below 0.8 = deeply oversold.", "mayer"],
    ["puell", "Miner income (Puell / hash ribbon)", "Low miner income or falling hash rate means miners are under stress, often near bottoms.", "puell"],
    ["fear & greed", "Extreme fear", "The Fear & Greed index stuck at 15 or below means the crowd is panicking.", "fg"],
    ["7-day mean btc funding", "Negative funding", "Shorts paying longs on average for a week = crowded short positioning.", "nf"],
    ["open interest", "Leverage flushed out", "Open interest 40%+ below its peak means much of the leverage has been wiped out.", "oiflush"],
    ["record spot-etf", "Record ETF outflow", "A record weekly outflow from spot ETFs = maximum institutional selling.", "etfrec"],
    ["< 10% of top-100", "Market breadth", "Fewer than 10% of the top 100 coins above their 50-day average = almost everything is in a downtrend.", "br"],
    ["breadth", "Market breadth", "Fewer than 10% of the top 100 coins above their 50-day average = almost everything is in a downtrend.", "br"],
    ["unlocks, next 30", "Token unlocks in the next 30 days", "New tokens hitting the market. Large unlocks vs market cap can add selling pressure.", "unl"],
    ["macro claims", "Macro facts we checked", "Claims doing the rounds, checked against primary sources.", "claims"],
    ["cost-basis", "Holders' average buy prices", "Prices at which groups of holders bought on average. Price below a line means that group is under water, which is where bottoms have formed before.", "cb"]
  ];
  var PLACEHOLDER = /^\s*(pending|manual slot|see token pages|n\/a\b|tbd\b|coming soon)/i;
  function norm(t) { return t.replace(/^[\s●○◐•]+/, "").trim().toLowerCase(); }
  function lookup(t) { var n = norm(t); for (var i = 0; i < MEAN.length; i++) if (n.indexOf(MEAN[i][0]) === 0) return MEAN[i]; return null; }
  function decorate() {
    if (page !== "market" && page !== "strength") return;
    var seen = {};
    ["#v12Grid", "#v12macro", "#capGrid", "#macroGrid"].forEach(function (gid) {
      var g = q(gid); if (!g) return;
      qa(":scope > .mac, :scope > .sig", g).forEach(function (tile) {
        var t = q(".t", tile); if (!t) return;
        var v = q(".v", tile), vt = v ? v.textContent : "";
        if (PLACEHOLDER.test(vt)) { tile.setAttribute("data-wn-hidden", "placeholder"); return; }
        var orig = tile.getAttribute("data-wn-orig");
        if (!orig) { orig = t.textContent.replace(/\s+(ON|OFF|NOT CONFIRMED|CONFIRMED|NONE|BROAD|NARROW)\s*$/, "").trim(); }
        var m = lookup(orig); if (!m) return;
        if (gid === "#macroGrid" && seen[m[3]]) { tile.setAttribute("data-wn-hidden", "duplicate"); return; }
        seen[m[3]] = 1;
        if (tile.getAttribute("data-wn-orig")) return;
        tile.setAttribute("data-wn-orig", orig);
        var b = q("b", t), mark = (t.textContent.match(/^\s*([●○◐])/) || ["", ""])[1];
        t.innerHTML = (mark ? mark + " " : "") + m[1] + (b ? " " + b.outerHTML : "");
        t.title = orig;
        var mean = D.createElement("div"); mean.className = "wn-mean"; mean.textContent = m[2];
        var anchor = tile.classList.contains("sig") ? (q(".s", tile) || t) : (v || t); anchor.insertAdjacentElement("afterend", mean);
        var tech = D.createElement("span"); tech.className = "wn-tech"; tech.textContent = "Technical name: " + orig;
        var n = q(".n", tile); if (n) n.insertAdjacentElement("afterbegin", tech); else if (tile.classList.contains("mac")) mean.insertAdjacentElement("afterend", tech);
      });
    });
    qa("#v12unlocks, #v12claims, #v12cb").forEach(function (c) { var h = q("b, h4, .t", c); if (h && !c.getAttribute("data-wn-m")) { var m = lookup(h.textContent); if (m) { c.setAttribute("data-wn-m", "1"); var d = D.createElement("div"); d.className = "wn-mean"; d.textContent = m[2]; h.insertAdjacentElement("afterend", d); } } });
  }
  function fold(sec, label, sub, open) {
    var s = q(sec); if (!s || s.getAttribute("data-wn-fold")) return; s.setAttribute("data-wn-fold", "1");
    var d = D.createElement("details"); d.className = "wn-fold"; if (open) d.open = true;
    d.innerHTML = "<summary>" + label + (sub ? " <small>" + sub + "</small>" : "") + "</summary>";
    var kids = Array.prototype.slice.call(s.children); var head = kids[0] && kids[0].classList.contains("st-sec-h") ? kids.shift() : null;
    if (head) head.style.display = "none";
    kids.forEach(function (k) { d.appendChild(k); }); s.appendChild(d);
  }
  function setTxt(sel, html) { var e = q(sel); if (e && e.getAttribute("data-wn") !== "1") { e.innerHTML = html; e.setAttribute("data-wn", "1"); } }
  function splitPages() {
    if (page === "market") {
      setTxt("#summary .st-sec-h h2", "The read right now");
      setTxt("#v12 .st-sec-h h2", "Bottom checks");
      var h3 = qa("#v12 h3")[0]; if (h3 && h3.getAttribute("data-wn") !== "1") { h3.innerHTML = 'Leverage, liquidity and macro backdrop <span class="muted small">(context only, not part of the bottom checks)</span>'; h3.setAttribute("data-wn", "1"); h3.id = "macro"; }
      var g = q("#v12Grid");
      if (g && !q(".wn-srcbtn")) {
        var p = D.createElement("p"); p.className = "small wn-lede"; p.textContent = "Four separate checks. A green dot means the condition is met today. They were tested on only three past bear-market lows, so read them as context, not a timing signal.";
        var btn = D.createElement("button"); btn.type = "button"; btn.className = "wn-srcbtn"; btn.textContent = "Show data sources and technical names";
        btn.addEventListener("click", function () { var on = H.classList.toggle("wn-src"); btn.textContent = on ? "Hide data sources and technical names" : "Show data sources and technical names"; });
        g.insertAdjacentElement("beforebegin", p); g.insertAdjacentElement("beforebegin", btn);
        qa("#v12 > p.small").forEach(function (x) { if (x !== p && !x.id) x.setAttribute("data-wn-hidden", "dup-intro"); });
      }
      qa("#pageSummary > p, #pageSummary > div").forEach(function (x) {
        if (x.getAttribute("data-wn") || !/^\s*What would change this read/.test(x.textContent)) return; x.setAttribute("data-wn", "1");
        var d = D.createElement("details"); d.className = "wn-fold wn-fold-in"; d.innerHTML = "<summary>What would change this read</summary>";
        x.parentNode.insertBefore(d, x); d.appendChild(x); var b = q("b", x); if (b && /What would change/.test(b.textContent)) b.style.display = "none";
      });
      fold("#regime", "Older v1.0 stage model and 9-signal count", "kept for context; superseded by the bottom checks above", false);
      fold("#method", "Method, changelog and downloads", "", false);
    }
    if (page === "strength") {
      setTxt("#defensive .st-sec-h h2", "Strength ranking");
      setTxt("#bull .st-sec-h h2", "Ready to lead a rally <span class=\"muted small\">(Bull Readiness)</span>");
      setTxt("#heat .st-sec-h h2", "Sectors vs BTC");
      fold("#method", "Method, changelog and downloads", "", false);
    }
  }

  /* ---------- home: what matters right now ---------- */
  function homeCards() {
    if (page !== "calls") return; var grid = q(".home-grid"); if (!grid) return;
    var hero = q(".wc-hero"), have = q(".wn-now");
    if (have) { if (hero && hero.nextElementSibling !== have && (hero.compareDocumentPosition(have) & 2)) hero.insertAdjacentElement("afterend", have); return; }
    var s = D.createElement("section"); s.className = "wn-now"; s.setAttribute("aria-labelledby", "wn-now-h");
    var card = function (href, k, t, l, id) { return '<a class="wn-card" href="' + ROOT + href + '"><span class="wn-ck">' + k + '</span><b>' + t + '</b><span class="wn-cl">' + l + '</span><span class="wn-live" id="' + id + '">&nbsp;</span></a>'; };
    s.innerHTML = '<h2 id="wn-now-h">Right now across the desk</h2><p>The latest reading from each section. Tap a card to open it.</p><div class="wn-cards">' +
      card("record.html", "Calls & record", "How our calls have scored", "Every posted call, losses included.", "wn-l-calls") +
      card("whales.html", "Whales", "What tracked wallets are doing", "Live opens, adds and closes by big traders.", "wn-l-whales") +
      card("market.html", "Market", "Is bitcoin near a bottom?", "Bottom checks, big-holder flows and macro.", "wn-l-market") +
      card("strength.html", "Market", "Which tokens held up best", "Every liquid token ranked against BTC.", "wn-l-str") + "</div>";
    if (hero) hero.insertAdjacentElement("afterend", s); else grid.insertAdjacentElement("beforebegin", s);
    var setL = function (id, html) { var e = q("#" + id); if (e) e.innerHTML = html; };
    var rec = function () { var p = q(".wc-stats, .wc-hero .wc-sub, .wc-meta"); var txt = ""; qa(".wc-hero *").forEach(function (e) { if (!txt && e.childElementCount <= 3 && /record\s*[+−-]/.test(e.textContent) && e.textContent.length < 120) txt = e.textContent.trim(); }); if (txt) setL("wn-l-calls", txt.replace(/^.*?record/, "Record")); };
    rec(); setTimeout(rec, 2500);
    setL("wn-l-whales", '<span class="wn-go">Open whale activity →</span>');
    fetch(ROOT + "strength/data/regime_v1_2.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (j) {
      var st = j.statuses || {}, bits = [];
      if (st.capitulation) bits.push("Capitulation " + (st.capitulation.on ? "<b>ON</b>" : "off"));
      if (st.reclaim_20w) bits.push("trend repair " + (st.reclaim_20w.confirmed ? "<b>confirmed</b>" : "not confirmed"));
      if (j.price_family) bits.push("deep-value checks " + (j.price_family.on ? "<b>ON</b>" : "off"));
      setL("wn-l-market", bits.join(" · ") + (j.asof ? ' <span class="wn-cl">(' + j.asof + ")</span>" : ""));
    }).catch(function () { setL("wn-l-market", '<span class="wn-go">Open Macro & bottom →</span>'); });
    fetch(ROOT + "strength/data/strength.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (j) {
      var rows = (j.rows || []).filter(function (x) { return x.board === "main" && x.def_rank; }).sort(function (a, b) { return a.def_rank - b.def_rank; }).slice(0, 3);
      if (rows.length) setL("wn-l-str", "Strongest now: <b>" + rows.map(function (x) { return x.symbol; }).join(", ") + "</b>");
    }).catch(function () { setL("wn-l-str", '<span class="wn-go">Open Token strength →</span>'); });
  }

  /* ---------- run + keep applied through re-renders ---------- */
  var pend = false;
  function all() { pend = false; try { relocate(); intro(); splitPages(); decorate(); tips(); homeCards(); } catch (e) { if (window.console) console.warn("wsa-nav", e); } }
  function soon() { if (!pend) { pend = true; setTimeout(all, 120); } }
  all(); if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", soon); addEventListener("load", soon);
  new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) { var t = ms[i].target; if (t.id === "wn-tipbox" || (t.closest && t.closest("#wn-tipbox"))) continue; soon(); return; } }).observe(D.body, { childList: true, subtree: true });
})();
