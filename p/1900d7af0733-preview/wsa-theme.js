/* WSA light/dark toggle (5 Dec 2026). Sync script in <head>. The inline pre-paint script has already set <html data-theme>.
   - mounts a sun/moon switch into the top bar of every page (re-mounts if the bar is drawn later)
   - saves the choice in localStorage ("wsa-theme": "light"|"dark"); default dark
   - recolours Lightweight Charts (canvas) on the fly: colours written for dark are mapped to the light palette */
(function () {
  "use strict";
  var KEY = "wsa-theme", root = document.documentElement;
  var TABLE = {"s":{"0,229,255":[10,127,160,1],"0,255,156":[10,111,77,1],"7,9,12":[244,245,247,1],"8,51,34":[227,243,235,1],"10,14,26":[244,245,247,1],"18,23,30":[241,243,246,1],"20,26,42":[233,235,240,1],"30,37,46":[220,224,230,1],"30,37,54":[220,224,232,1],"34,165,121":[30,155,110,1],"42,51,64":[198,204,213,1],"51,21,23":[251,232,233,1],"52,211,153":[10,111,77,1],"58,66,80":[180,188,198,1],"88,166,255":[31,95,200,1],"90,98,108":[91,104,119,1],"125,211,252":[11,108,151,1],"138,146,156":[86,99,114,1],"139,148,158":[86,98,113,1],"139,154,171":[86,99,114,1],"142,47,52":[185,43,44,1],"142,230,166":[46,139,87,1],"154,164,178":[79,91,106,1],"174,182,191":[74,86,101,1],"194,73,74":[182,58,60,1],"196,181,253":[91,63,196,1],"197,205,214":[63,75,89,1],"201,211,222":[60,72,86,1],"216,207,140":[138,122,30,1],"227,179,65":[115,80,0,1],"230,232,235":[27,35,45,1],"230,237,243":[27,35,45,1],"240,96,93":[185,43,44,1],"240,243,246":[17,24,32,1],"243,245,248":[236,239,243,1],"245,136,133":[165,42,45,1],"248,251,255":[10,15,22,1],"249,168,212":[176,48,111,1],"255,59,78":[179,32,47,1],"255,106,0":[169,68,0,1],"255,176,102":[176,95,15,1],"255,214,10":[115,80,0,1],"255,255,255":[10,15,22,1]},"a":{"0,229,255":[10,127,160,1],"0,255,156":[10,111,77,1.4],"7,9,12":[244,245,247,1],"8,51,34":[227,243,235,1],"10,14,26":[244,245,247,1],"18,23,30":[241,243,246,1],"20,26,42":[233,235,240,1],"30,37,46":[220,224,230,1],"30,37,54":[220,224,232,1],"34,165,121":[30,155,110,1],"42,51,64":[198,204,213,1],"51,21,23":[251,232,233,1],"52,211,153":[10,111,77,1],"58,66,80":[180,188,198,1],"88,166,255":[31,95,200,1],"90,98,108":[91,104,119,1],"125,211,252":[11,108,151,1],"138,146,156":[86,99,114,1],"139,148,158":[86,98,113,1],"139,154,171":[86,99,114,0.75],"142,47,52":[185,43,44,0.8],"142,230,166":[46,139,87,1],"154,164,178":[79,91,106,1],"174,182,191":[74,86,101,1],"194,73,74":[182,58,60,1],"196,181,253":[91,63,196,1],"197,205,214":[63,75,89,1],"201,211,222":[60,72,86,1],"216,207,140":[138,122,30,1],"227,179,65":[115,80,0,1],"230,232,235":[27,35,45,1],"230,237,243":[10,15,22,0.6],"240,96,93":[185,43,44,1],"240,243,246":[17,24,32,1],"243,245,248":[236,239,243,1],"245,136,133":[165,42,45,1],"248,251,255":[10,15,22,0.65],"249,168,212":[176,48,111,1],"255,59,78":[179,32,47,1],"255,106,0":[169,68,0,1],"255,176,102":[176,95,15,1],"255,214,10":[115,80,0,1.6],"255,255,255":[10,15,22,0.7]}};
  function get() { return root.getAttribute("data-theme") === "light" ? "light" : "dark"; }
  var listeners = [];
  function set(t, save) {
    t = t === "light" ? "light" : "dark";
    root.setAttribute("data-theme", t); root.style.colorScheme = t;
    if (save) { try { localStorage.setItem(KEY, t); } catch (e) {} }
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", t === "light" ? "#F4F5F7" : "#07090C");
    var bs = document.querySelectorAll(".wsa-tt"); for (var i = 0; i < bs.length; i++) bs[i].setAttribute("aria-checked", t === "light" ? "true" : "false");
    listeners.forEach(function (f) { try { f(t); } catch (e) {} });
    try { window.dispatchEvent(new CustomEvent("wsa-theme", { detail: t })); } catch (e) {}
  }
  window.WSA_THEME = { get: get, set: function (t) { set(t, true); }, onChange: function (f) { listeners.push(f); } };
  // ---- colour mapping for canvas charts ------------------------------------
  var HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i, RGBA = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i;
  function mapColour(c) {
    if (typeof c !== "string" || get() !== "light") return c;
    var r, g, b, a = 1, m, al = false;
    if ((m = c.match(HEX))) { var s = m[1]; if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2]; r = parseInt(s.slice(0, 2), 16); g = parseInt(s.slice(2, 4), 16); b = parseInt(s.slice(4, 6), 16); }
    else if ((m = c.match(RGBA))) { r = +m[1]; g = +m[2]; b = +m[3]; if (m[4] != null) { a = +m[4]; al = a < 1; } }
    else return c;
    var t = (al ? TABLE.a : TABLE.s)[r + "," + g + "," + b]; if (!t) return c;
    al = Math.max(0, Math.min(1, a * t[3]));
    return al >= 1 ? "rgb(" + t[0] + "," + t[1] + "," + t[2] + ")" : "rgba(" + t[0] + "," + t[1] + "," + t[2] + "," + al + ")";
  }
  function mapDeep(o) {
    if (typeof o === "string") return mapColour(o);
    if (Array.isArray(o)) return o.map(mapDeep);
    if (o && typeof o === "object" && Object.getPrototypeOf(o) === Object.prototype) { var n = {}; for (var k in o) n[k] = mapDeep(o[k]); return n; }
    return o;
  }
  var tracked = [];
  function wrapChart(chart, rawOpts) {
    var rec = { chart: chart, raw: rawOpts, series: [] }; tracked.push(rec);
    ["addLineSeries", "addAreaSeries", "addCandlestickSeries", "addHistogramSeries", "addBarSeries", "addBaselineSeries"].forEach(function (fn) {
      if (typeof chart[fn] !== "function") return;
      var orig = chart[fn].bind(chart);
      chart[fn] = function (opts) {
        var s = orig(mapDeep(opts || {})), sr = { s: s, raw: opts || {}, lines: [], markers: null };
        rec.series.push(sr);
        var cpl = s.createPriceLine.bind(s);
        s.createPriceLine = function (o) { var l = cpl(mapDeep(o)); sr.lines.push({ l: l, raw: o }); return l; };
        var sm = s.setMarkers.bind(s);
        s.setMarkers = function (m) { sr.markers = m; return sm(mapDeep(m)); };
        return s;
      };
    });
    var rm = chart.remove && chart.remove.bind(chart);
    if (rm) chart.remove = function () { var i = tracked.indexOf(rec); if (i >= 0) tracked.splice(i, 1); return rm(); };
    return chart;
  }
  function wrapLib(lib) {
    if (!lib || typeof lib.createChart !== "function") return lib;
    var cc = lib.createChart, out = {};
    Object.getOwnPropertyNames(lib).forEach(function (k) {
      try { if (k === "createChart") Object.defineProperty(out, k, { enumerable: true, configurable: true, writable: true, value: function (el, opts) { return wrapChart(cc.call(lib, el, mapDeep(opts || {})), opts || {}); } });
            else { var d = Object.getOwnPropertyDescriptor(lib, k); if (d && "value" in d) d.writable = true; Object.defineProperty(out, k, d); } } catch (e) {}
    });
    return out;
  }
  listeners.push(function () {
    tracked.forEach(function (r) {
      try { r.chart.applyOptions(mapDeep(r.raw)); } catch (e) {}
      r.series.forEach(function (sr) {
        try { sr.s.applyOptions(mapDeep(sr.raw)); } catch (e) {}
        sr.lines.forEach(function (x) { try { x.l.applyOptions(mapDeep(x.raw)); } catch (e) {} });
        if (sr.markers) { try { sr.s.setMarkers(mapDeep(sr.markers)); } catch (e) {} }
      });
    });
  });
  if (window.LightweightCharts) wrapLib(window.LightweightCharts);
  else { var _lib; try { Object.defineProperty(window, "LightweightCharts", { configurable: true, get: function () { return _lib; }, set: function (v) { _lib = wrapLib(v); } }); } catch (e) {} }
  // ---- the switch ----------------------------------------------------------
  var SUN = '<svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  var MOON = '<svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>';
  function build() {
    var w = document.createElement("span"); w.className = "wsa-tt-wrap";
    w.innerHTML = '<button type="button" class="wsa-tt" role="switch" aria-checked="' + (get() === "light") + '" aria-label="Light mode" title="Light / dark mode">' + SUN + MOON + '<span class="wsa-tt-knob"></span></button>';
    var b = w.firstChild;
    b.addEventListener("click", function () { window.WSA_THEME.set(get() === "light" ? "dark" : "light"); });
    return w;
  }
  function mount() {
    if (document.querySelector(".wsa-tt")) return true;
    var host = document.querySelector(".v4-ctas, .ctas");
    if (host) { host.appendChild(build()); return true; }
    host = document.querySelector("header.top");
    if (host) { host.appendChild(build()); return true; }
    return false;
  }
  function start() {
    if (mount()) return;
    var mo = new MutationObserver(function () { if (mount()) mo.disconnect(); });
    mo.observe(document.body || root, { childList: true, subtree: true });
    setTimeout(function () { mo.disconnect(); }, 8000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  set(get(), false); // sync meta theme-color
  window.addEventListener("storage", function (e) { if (e.key === KEY && (e.newValue === "light" || e.newValue === "dark")) set(e.newValue, false); });
})();
