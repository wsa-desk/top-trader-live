/* v4 Insights: compass dials (dollars + wallet counts together), crowding extremes only, lessons with n/date/source. Fun blocks dropped (flips moved to Whales). */
(async function () {
  const { get, fmt, logo, esc } = WSA;
  const [ins, LT] = await Promise.all([get("insights.json"), get("live_tests.json")]);
  function hero() {
    const H = document.getElementById("hero"), cmp = ins && ins.compass;
    H.innerHTML = `<div class="hero-h"><div><p class="kicker" style="margin:0">Whale compass</p><b class="hero-t">Where tracked wallets lean right now</b></div></div><div id="dialsI"></div>
      <p class="small warnline">These are the same wallets our calls come from, so the compass explains a call; it doesn't confirm it.</p>
      <p class="note">${cmp ? esc(cmp.note) + " " + cmp.wallets + " wallets read · as of " + fmt.uk(cmp.asOf) + " UK." : "Compass data unavailable."} Pts = 24h change in lean on a −100 (all short) to +100 (all long) scale, where the desk's graded-wallet history has it.</p>`;
    Compass.mount(document.getElementById("dialsI"), cmp, { d24: true });
  }
  hero();
  if (!ins) return;
  /* crowding v4b: the same three bars for every coin, each with one plain line */
  const BASE = 10.95, isBase = (a) => a != null && Math.abs(a - BASE) < 1.5, extreme = (a) => a != null && Math.abs(a - BASE) >= 20;
  const bar = (inner, cap) => `<div class="cbar">${inner}</div><div class="cap">${cap}</div>`;
  document.getElementById("crowd").innerHTML = `<div class="sec-h"><h2>Crowding</h2><span class="muted small">three checks per coin, same scale every time</span></div><div class="grid g2">${ins.crowding.map((c) => {
    const L$ = c.ntlL || 0, S$ = c.ntlS || 0, pS = Math.round(100 * S$ / Math.max(1, L$ + S$));
    const lean = bar(`<i class="cb-l" style="width:${100 - pS}%"></i><i class="cb-s" style="width:${pS}%"></i>`, `<b>Lean:</b> tracked wallets hold ${fmt.usd(S$)} short and ${fmt.usd(L$)} long (${pS >= 50 ? pS + "% short" : 100 - pS + "% long"}).`);
    const fa = c.fundingApr, FX = (v) => Math.max(0, Math.min(100, 50 + v)); /* scale −50%..+50% a year */
    const fund = bar(`<span class="cb-mid" style="left:${FX(BASE)}%" title="normal"></span><span class="cb-dot${extreme(fa) ? " hot" : ""}" style="left:${FX(fa || 0)}%"></span>`, fa == null ? "<b>Funding:</b> not available in this build." : `<b>Funding:</b> ${fmt.pct(fa)} a year, ${fa >= 0 ? "longs pay shorts" : "shorts pay longs"}. ${isBase(fa) ? "That is Hyperliquid's normal default rate: no sign of crowding." : extreme(fa) ? "Far from normal (+11%): one side is crowded." : "Slightly off normal (+11%)."}`);
    const lo = c.mark * 0.8, hi = c.mark * 1.2, X = (p) => Math.max(0, Math.min(100, 100 * (p - lo) / (hi - lo)));
    const liqT = c.liq.reduce((s, l) => s + l.ntl, 0), mx = Math.max(1, ...c.liq.map((l) => l.ntl));
    const near = c.liq.slice().sort((a, b) => Math.abs(a.px - c.mark) - Math.abs(b.px - c.mark))[0];
    const liq = bar(`<span class="cb-now" style="left:50%"></span>${c.liq.map((l) => `<i class="cb-q" title="${esc(l.w)} ${l.side} ${fmt.usd(l.ntl)} liq ${fmt.px(l.px)}" style="left:${X(l.px)}%;height:${6 + 14 * l.ntl / mx}px;background:${l.side === "long" ? "var(--up)" : "var(--down)"}"></i>`).join("")}`, c.liq.length ? `<b>Liquidations:</b> ${fmt.usd(liqT)} of tracked positions would be force-closed within 20% of price; nearest ${esc(near.w)} ${near.side} ${fmt.usd(near.ntl)} at ${fmt.px(near.px)} (${fmt.pct(100 * (near.px / c.mark - 1))}).` : "<b>Liquidations:</b> no tracked position would be force-closed within 20% of price.");
    return `<div class="card crow${extreme(fa) ? " hl-card" : ""}"><div class="cmp-h">${logo(c.coin, 1)}<b>${c.coin}</b><span class="mono muted">${fmt.px(c.mark)}</span></div>${lean}${fund}${liq}<div class="axl note"><span>−20%</span><span>price now</span><span>+20%</span></div></div>`;
  }).join("")}</div><p class="note">Lean bar: green = long dollars, orange = short dollars. Funding bar: −50% to +50% a year, tick = Hyperliquid's normal +11%. Liquidation bar: −20% to +20% around the price; marks are tracked wallets' estimated liquidation prices (Hyperliquid's own estimate), not the whole market.</p>`;
  /* lessons with provenance */
  const date = fmt.uk(ins.asOf, { hour: undefined, minute: undefined });
  document.getElementById("lessons").innerHTML = `<div class="sec-h"><h2>What the data says</h2><span class="muted small">each with its sample size and source</span></div><div class="card">${ins.lessons.map((l) => `<div class="lesson${l.early ? " early" : ""}"><b>${esc(l.t)}</b>${l.early ? ' <span class="chip c-early">too early</span>' : ""}<div class="muted">${esc(l.x)}</div><div class="prov mono">n=${l.n} · ${esc(l.basis || "")} · ${date} · <a href="data/${esc(l.src)}">data</a></div></div>`).join("")}<p class="note">Rebuilt from the record and the frozen backtest each time the site data is built. Lessons on fewer than 30 trades are dropped, except the live record, which is labelled too early.</p></div>`;
  /* live tests (paper scoreboard). Reads data/live_tests.json; until that file exists, shows an empty example layout with no numbers. */
  const LTel = document.getElementById("livetests");
  const ex = !LT || !Array.isArray(LT.lanes);
  const lanes = ex ? [...Array.from({ length: 10 }, (_, i) => ({ name: `System ${i + 1}` })), { name: "Random-entry control", control: true }] : LT.lanes;
  const cell = (v, f) => v == null ? '<span class="muted">–</span>' : f(v);
  LTel.innerHTML = `<div class="sec-h"><div><p class="kicker">Live tests</p><h2>Paper scoreboard</h2></div>${ex ? '<span class="chip c-early">example layout · live soon</span>' : `<span class="muted small">started ${fmt.uk(LT.start, { hour: undefined, minute: undefined })} · updated ${fmt.ago(LT.asOf)}</span>`}</div>
    <div class="card scroll" style="padding:0"><table class="tbl lt"><thead><tr><th>Lane</th><th class="r">Trades</th><th class="r">Mean R</th><th class="r hide-m">95% range</th><th class="r">Win</th><th class="r hide-m">Max DD</th><th class="hide-m">Since</th></tr></thead><tbody>${lanes.map((l) => `<tr class="${l.control ? "ctl" : ""}"><td><b>${esc(l.name)}</b>${l.control ? ' <span class="chip b-grey">control</span>' : ""}${l.n != null && l.n < 30 ? ' <span class="chip c-few">no verdict under 30</span>' : ""}${l.desc ? `<div class="muted small">${esc(l.desc)}</div>` : ""}</td><td class="r mono">${cell(l.n, (v) => v)}</td><td class="r mono">${cell(l.meanR, (v) => `<span class="${fmt.cls(v)}">${fmt.R(v)}</span>`)}</td><td class="r mono hide-m">${l.ci && l.ci[0] != null ? fmt.R(l.ci[0]) + " to " + fmt.R(l.ci[1]) : '<span class="muted">–</span>'}</td><td class="r mono">${cell(l.win, (v) => v.toFixed(0) + "%")}</td><td class="r mono hide-m">${cell(l.maxDD, (v) => `<span class="down">${fmt.R(v, 1)}</span>`)}</td><td class="hide-m small">${l.start ? fmt.uk(l.start, { hour: undefined, minute: undefined }) : '<span class="muted">–</span>'}</td></tr>`).join("")}</tbody></table></div>
    <p class="note">${ex ? "Example layout only: no lanes have reported yet, so there are no numbers. It fills in from data/live_tests.json when the paper-test job starts writing it." : esc(LT.note || "")} Every lane is paper: nothing here is posted to Telegram. No lane gets a verdict before 30 closed trades; the random-entry control shows what luck alone looks like over the same period.</p>`;
})();
