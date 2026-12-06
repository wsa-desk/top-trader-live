/* s2 (2 Dec 2026): link every core-wallet name on the site to its Core wallets profile (core.html#/w/<addr>).
   Matches (a) links whose href carries a core wallet address and (b) text that is exactly a core wallet's name,
   its short form (58bro, Leo) or its 0x+4 prefix. Public data only (core_wallets.json). Read-only DOM decoration. */
(() => {
  "use strict";
  const onCore = document.documentElement.getAttribute("data-page") === "core";
  let byAlias = null, addrs = [], busy = false, t = null;
  const prof = (a) => (onCore ? "" : "core.html") + "#/w/" + a;
  function build(doc) {
    byAlias = new Map(); addrs = [];
    (doc.wallets || []).forEach((w) => {
      const a = String(w.addr || "").toLowerCase(); if (!/^0x[0-9a-f]{40}$/.test(a)) return;
      addrs.push(a);
      const n = String(w.name || "").trim(), alt = n.replace(/^0x_?(?![0-9a-f]{4}$)/i, "").replace(/^_+|_+$/g, "");
      [n, alt, a.slice(0, 6), a.slice(0, 6) + "…" + a.slice(-4), a].forEach((k) => { if (k && k.length >= 3) byAlias.set(k.toLowerCase(), a); });
    });
  }
  function skip(el) { return !el || el.closest("a,button,script,style,svg,select,option,textarea,.cw-mount,.ttl-top,.ttl-bottom,[data-nocore]"); }
  function decorate(root) {
    if (!byAlias || busy) return; busy = true;
    try {
      root.querySelectorAll("a[href]").forEach((a) => {
        if (a.dataset.core || a.closest(".cw-mount,.ttl-top,.ttl-bottom")) return;
        const h = a.getAttribute("href").toLowerCase();
        if (h.includes("core.html") || h.startsWith("#/w/")) return;
        const hit = addrs.find((x) => h.includes(x)); if (!hit) return;
        const txt = a.textContent.trim().toLowerCase();
        if (!byAlias.has(txt) && !/^0x[0-9a-f]/.test(txt)) return;   // only wallet-name links, not "HL ↗" chips
        a.dataset.core = "1"; a.setAttribute("href", prof(hit)); a.removeAttribute("target"); a.classList.add("core-link"); a.title = "Open in Core wallets";
      });
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => {
        const s = n.nodeValue.trim(); if (s.length < 3 || s.length > 50) return NodeFilter.FILTER_REJECT;
        return byAlias.has(s.toLowerCase()) && !skip(n.parentElement) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; } });
      const hits = []; while (w.nextNode()) hits.push(w.currentNode);
      hits.forEach((n) => {
        const a = document.createElement("a"); a.className = "core-link"; a.dataset.core = "1"; a.title = "Open in Core wallets";
        a.href = prof(byAlias.get(n.nodeValue.trim().toLowerCase())); n.parentNode.insertBefore(a, n); a.appendChild(n);
      });
    } finally { busy = false; }
  }
  function soon() { clearTimeout(t); t = setTimeout(() => decorate(document.getElementById("main") || document.body), 250); }
  async function load() {
    let d = null;
    try { d = await (window.TTLData ? TTLData.get("core_wallets.json") : fetch("core_wallets.json", { cache: "no-store" }).then((r) => r.json())); } catch { /* keep last */ }
    if (d && d.wallets) { build(d); soon(); }
  }
  new MutationObserver(() => { if (!busy) soon(); }).observe(document.body, { childList: true, subtree: true, characterData: true });
  load(); setInterval(load, 10 * 60e3);
})();
