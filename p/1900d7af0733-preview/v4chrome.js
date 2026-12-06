/* v4d shared top bar for legacy pages (loaded with defer). Same markup/look as app.js (v4 pages). */
(function () {
  "use strict";
  if (document.querySelector(".v4-top") || document.querySelector("header.top")) return;
  var s = document.currentScript, ROOT = s ? new URL(".", s.src).href : "./";
  var CHANNEL = "https://t.me/+hM_rIPAmBCQzYjQ8", XURL = "https://x.com/WallStreetAlfa";
  var page = document.documentElement.dataset.page || "";
  var alias = { home: "calls", desk: "calls", traders: "core", positions: "core", leaderboard: "leaderboard" };
  var cur = alias[page] || page;
  var tabs = [["index.html", "Calls", "calls"], ["record.html", "Record", "record"], ["t/core.html", "Core", "core"], ["t/leaderboard.html", "Leaders", "leaderboard"], ["whales.html", "Whales", "whales"], ["insights.html", "Insights", "insights"], ["strength.html", "Strength", "strength"], ["war-room.html", "Watchfloor", "war-room"]];
  var links = tabs.map(function (t) { return '<a href="' + ROOT + t[0] + '"' + (t[2] === cur ? ' aria-current="page"' : "") + (t[2] === "war-room" ? ' class="wf-link"' : "") + ">" + (t[2] === "war-room" ? '<span class="wf-dot" aria-hidden="true"></span>' : "") + t[1] + "</a>"; }).join("");
  var tg = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M21.5 4.3 2.9 11.5c-1.3.5-1.2 1.3-.2 1.6l4.8 1.5 1.8 5.6c.2.6.4.8.9.8.4 0 .6-.2.9-.5l2.3-2.2 4.7 3.5c.9.5 1.5.2 1.7-.8l3.1-14.6c.3-1.3-.5-1.8-1.4-1.4ZM8.9 14.1l9.3-5.9c.4-.3.8-.1.5.2l-7.7 7-.3 3.3-1.8-4.6Z"/></svg>';
  var xi = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.3L5.3 21H2.2l7.2-8.3L1.8 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z"/></svg>';
  function mount() {
    document.body.classList.add("v4-legacy");
    document.body.insertAdjacentHTML("afterbegin", '<header class="v4-top"><div class="v4-top-in"><a class="v4-brand" href="' + ROOT + 'index.html"><img class="v4-bm" src="' + ROOT + 'logo-mark.png" alt="" width="28" height="28">Wall Street Alpha <span class="v4-hide-s">· Trading Desk</span></a><nav class="v4-nav" aria-label="Main">' + links + '</nav><div class="v4-ctas"><a class="v4-follow" href="' + CHANNEL + '" rel="noopener">' + tg + '<span>Join<span class="v4-hide-s"> Telegram</span></span></a><a class="v4-follow fx" href="' + XURL + '" rel="noopener" aria-label="Follow @WallStreetAlfa on X">' + xi + '<span class="v4-hide-s">Follow on X</span></a></div></div></header>');
    document.body.insertAdjacentHTML("beforeend", '<nav class="v4-bnav" aria-label="Main">' + links + "</nav>");
  }
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
})();
