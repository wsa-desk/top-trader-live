/* v4b whale compass: one dial component for Home and Insights. Dollars mode = share of tracked notional; Wallets mode = wallet counts. */
(function () {
  const { fmt, logo, esc } = WSA;
  const CAT = { crypto: "Crypto", stock: "Stock", index: "Index", commodity: "Commodity" };
  const name = (c) => ({ XYZ100: "Nasdaq-100", SP500: "S&P 500", GOLD: "Gold", SILVER: "Silver", CL: "WTI oil", BRENTOIL: "Brent oil", ANT: "Anthropic", SKHX: "SK hynix", GOOGL: "Alphabet" }[fmt.coin(c)] || fmt.coin(c));
  function dial(c, mode, opts) {
    const L$ = c.ntlL, S$ = c.ntlS, nw = c.nl + c.ns;
    const lean = mode === "count" ? (c.nl - c.ns) / Math.max(1, nw) : (L$ - S$) / Math.max(1, L$ + S$);
    const ang = Math.max(-80, Math.min(80, lean * 80));
    const short = lean < 0;
    let head, sub;
    if (mode === "count") { head = `${c.ns} short · ${c.nl} long`; sub = `wallets (of ${nw})<br>${Math.round(100 * (short ? c.ns : c.nl) / Math.max(1, nw))}% ${short ? "short" : "long"} by count`; }
    else { const p = Math.round(100 * (short ? S$ : L$) / Math.max(1, L$ + S$)); head = `${p}% ${short ? "short" : "long"}`; sub = `${fmt.usd(S$)} short<br>${fmt.usd(L$)} long`; }
    const d24 = opts && opts.d24 && c.d24 ? `<div class="sub">24h ${c.d24.pts > 0 ? "+" : ""}${c.d24.pts} pts</div>` : "";
    return `<div class="gauge g2c"><div class="gtop">${logo(c.coin, 1)}<b>${esc(name(c.coin))}</b><span class="gcat">${CAT[c.cat] || ""}</span></div><svg viewBox="0 0 200 112" aria-hidden="true"><defs><linearGradient id="gg" x1="0" x2="1"><stop offset="0" stop-color="#F0605D"/><stop offset=".5" stop-color="#2A3340"/><stop offset="1" stop-color="#34D399"/></linearGradient></defs>
      <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="url(#gg)" stroke-width="14" stroke-linecap="round"/>
      <g class="needle" style="transform:rotate(0deg)" data-a="${ang}"><line x1="100" y1="100" x2="100" y2="34" stroke="#F8FBFF" stroke-width="4" stroke-linecap="round"/></g><circle cx="100" cy="100" r="7" fill="#F8FBFF"/></svg>
      <div class="lbl"><span class="${short ? "down" : "up"}">${head}</span></div><div class="sub">${sub}</div>${d24}</div>`;
  }
  function mount(el, data, opts) {
    let mode = (opts && opts.mode) || "size";
    const coins = (data && data.coins) || [];
    const draw = () => {
      el.innerHTML = `<div class="cmp-bar"><div class="seg" role="group" aria-label="Measure"><button data-m="size" aria-pressed="${mode === "size"}">Dollars</button><button data-m="count" aria-pressed="${mode === "count"}">Wallets</button></div><span class="muted small">${mode === "size" ? "needle = share of dollars held" : "needle = number of wallets"}</span></div>
        <div class="dials">${coins.map((c) => dial(c, mode, opts)).join("") || '<p class="muted">Compass data unavailable.</p>'}</div>`;
      el.querySelectorAll(".seg button").forEach((b) => b.onclick = () => { mode = b.dataset.m; draw(); });
      requestAnimationFrame(() => setTimeout(() => el.querySelectorAll(".needle").forEach((n) => n.style.transform = `rotate(${n.dataset.a}deg)`), 60));
    };
    draw();
  }
  window.Compass = { mount, name };
})();
