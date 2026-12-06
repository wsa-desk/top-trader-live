/* v4 home: state first. One line on what this is, then Take now OR No new call (exposure + worst case), slim open rows, last result, compass. */
(async function () {
  const { get, fmt, logo, dirPill, esc, whaleWord, freshness, CHANNEL, XURL, tg, xi } = WSA;
  const [desk, glance, events, ins] = await Promise.all([get("desk.json"), get("glance.json", true), get("events.json"), get("insights.json")]);
  const P = document.getElementById("primary");
  if (!desk) { P.innerHTML = '<div class="card">Couldn\'t reach desk.json. Try again shortly.</div>'; return; }
  const L = Ledger(desk), F = freshness(desk.asOf);
  const demo = new URLSearchParams(location.search).get("demo") === "take";
  document.getElementById("status").innerHTML = `${F.html}<span>Calls as of ${fmt.uk(desk.asOf)} UK${F.stale ? '<span class="stale-tag">stale</span>' : ""}</span><span>${desk.coreWallets} core wallets</span>`;
  /* first-visit one-liner (hidden once dismissed) */
  if (!localStorage.getItem("wsa.seen")) {
    document.getElementById("intro").innerHTML = `<div class="intro"><p><b>We track large traders' open positions, mostly on Hyperliquid.</b> When a tracked wallet opens or adds $2M+, we post a call with an entry and a stop on Telegram, and every posted call is scored here, losses included. <a href="method.html#sources">What we track</a></p><button class="x" aria-label="Got it">Got it</button></div>`;
    document.querySelector("#intro .x").onclick = () => { localStorage.setItem("wsa.seen", 1); document.getElementById("intro").innerHTML = ""; };
  }
  /* record pill: banked first, open muted */
  document.getElementById("pill").innerHTML = `<span class="pk">Record</span><span>Closed <b class="${fmt.cls(L.closedR)}" data-k="closedR">${fmt.R(L.closedR)}</b> <span class="muted">(${L.closed})</span></span><span class="unb">Open <span class="lv-n" data-k="openR">${fmt.R(L.openR)}</span> not banked <span class="muted">(${L.open})</span></span><span class="muted">→</span>`;
  const open = desk.calls.filter((c) => c.status === "open").sort((a, b) => b.postedAt - a.postedAt);
  const take = open.filter((c) => c.state === "enter");
  const tilt = Object.fromEntries(((ins && ins.tilt) || []).filter((t) => Math.abs(t.lost) >= 100000).map((t) => [t.addr.toLowerCase(), t]));
  const ctx = { events: (events && events.coins) || [], tilt };
  /* take-now card */
  function takeCard(c, isDemo) {
    const be = c.entry + c.dir * 2 * c.risk, zone = [c.entry - 0.5 * c.risk, c.entry + 0.5 * c.risk].sort((a, b) => a - b);
    const left = Math.max(0, 12 * 3.6e6 - (Date.now() - (c.fillAt || c.postedAt)));
    const same = open.filter((o) => o !== c && o.bucket === c.bucket && o.side === c.side).length;
    const w = whaleWord[c.whale] || ["Whale status unknown", "b-grey"];
    const saved = +(localStorage.getItem("wsa.riskAmt") || 100);
    return `<article class="take" id="call-${esc(c.msg)}" data-call="${esc(c.id)}">${isDemo ? `<p class="demo">Layout demo only: this call's entry window has closed. Not a live call.</p>` : ""}
      <div class="take-h"><span class="chip s-enter">Take now</span><span class="muted small">${isDemo ? "window closed" : `${Math.floor(left / 3.6e6)}h ${Math.floor(left / 6e4) % 60}m left in the entry window`}</span></div>
      <div class="call-head">${logo(c.coin)}<div><div class="coin">${fmt.coin(c.coin)} ${dirPill(c.side)}</div><div class="muted small">Posted ${fmt.uk(c.postedAt)} UK · ${esc(c.who)} ${c.trigger === "OPENED" ? "opened" : "added to"} a ${fmt.usd(c.whaleNtl)} ${c.side.toLowerCase()}</div></div></div>
      <div class="levels"><div class="lv"><div class="k">Entry zone</div><div class="v">${fmt.px(zone[0])}–${fmt.px(zone[1])}</div></div><div class="lv"><div class="k">Stop</div><div class="v">${fmt.px(c.stop0)}</div>${c.stopMoved ? `<div class="muted small">moved to ${fmt.px(c.stopNow)}</div>` : ""}</div><div class="lv"><div class="k">Stop to breakeven at</div><div class="v">${fmt.px(be)} <span class="muted small">+2R</span></div></div><div class="lv"><div class="k">Risk to stop</div><div class="v">${c.riskPct}%</div></div></div>
      <div class="chips"><span class="chip ${w[1]}">${w[0]}</span><span class="chip c-rule">${c.rule} · ${c.ruleWord}</span>${same ? `<span class="chip c-warn">⚠ Adds to an open ${c.bucketWord}-${c.side.toLowerCase()} bet (${same + 1} calls)</span>` : ""}</div>
      <div class="calc"><label for="amt">Risk per trade</label><div class="calc-in"><span>$</span><input id="amt" inputmode="decimal" value="${saved}" aria-describedby="calcOut"></div><p id="calcOut" class="mono"></p></div>
      <p class="small"><b>Exit:</b> ${CallUI.exitTxt(c)}</p>
      <div class="take-a"><button class="btn" id="copyLv">Copy levels</button><a class="btn primary" href="${CHANNEL}" rel="noopener">${tg} Get exits on Telegram</a></div>
      <p class="note">Set the stop on the exchange as a reduce-only order. ${c.sizeWords ? "Desk size: " + esc(c.sizeWords) + "." : ""}</p></article>`;
  }
  function wireTake(c) {
    const inp = document.getElementById("amt"), out = document.getElementById("calcOut");
    const run = () => { const a = parseFloat(String(inp.value).replace(/[^\d.]/g, "")); if (!(a > 0)) { out.textContent = "Enter the amount you're willing to lose at the stop."; return; } localStorage.setItem("wsa.riskAmt", a); const dist = Math.abs(c.entry - c.stopNow) || c.risk, units = a / dist; out.innerHTML = `Size ${units >= 100 ? units.toFixed(0) : units.toPrecision(3)} ${fmt.coin(c.coin)} · ≈ ${fmt.usd(units * c.entry)} notional · loses ≈ $${a.toFixed(0)} at the stop, plus costs`; };
    inp.oninput = run; run();
    document.getElementById("copyLv").onclick = (e) => { const t = `${fmt.coin(c.coin)} ${c.side} · entry ${fmt.px(c.entry)} · stop ${fmt.px(c.stopNow)} · WSA Trade Desk #${c.msg}`; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => e.target.textContent = "Copied", () => e.target.textContent = t); };
  }
  if (take.length || demo) {
    const c = take[0] || open[0];
    P.innerHTML = takeCard(c, !take.length) + (take.length > 1 ? `<p class="note">${take.length - 1} more call${take.length > 2 ? "s" : ""} in their entry window below.</p>` : "");
    wireTake(c);
  } else {
    const lastPost = desk.calls.slice().sort((a, b) => b.postedAt - a.postedAt)[0];
    const cr = L.buckets.find((b) => b.b === "crypto"), st = L.buckets.find((b) => b.b === "stock");
    const bucketLine = (b) => b.long + b.short ? `<div class="bk"><span>${b.word}</span><span class="mono">${b.short ? b.short + " short" : ""}${b.short && b.long ? " · " : ""}${b.long ? b.long + " long" : ""}</span><span class="mono lv-n ${fmt.cls(b.Rnow)}">${fmt.R(b.Rnow, 1)} now</span></div>` : "";
    P.innerHTML = `<article class="state"><div class="state-h"><span class="chip s-none">No new call</span><span class="muted small">Last call posted ${fmt.ago(lastPost.postedAt)} · ${fmt.coin(lastPost.coin)} ${lastPost.side.toLowerCase()}</span></div>
      <h2>Nothing to enter right now. ${L.open} call${L.open === 1 ? "" : "s"} still open.</h2>
      <div class="state-g"><div><div class="k">Open book</div><div class="v mono">${L.shorts} short · ${L.longs} long</div></div><div><div class="k">Open R now</div><div class="v mono lv-n ${fmt.cls(L.openR)}">${fmt.R(L.openR)}</div><div class="s">not banked</div></div></div>
      <div class="bks">${bucketLine(cr)}${bucketLine(st)}</div>
      ${cr && cr.short >= 2 ? `<p class="small warnline">⚠ The ${cr.short} crypto shorts are one bet on crypto falling: they tend to win or lose together.</p>` : ""}
      </article>`;
  }
  /* open rows */
  const rows = open.filter((c) => !(take.length && c === take[0]));
  document.getElementById("open").innerHTML = rows.length ? `<div class="sec-h"><h2>Open calls <span class="muted">${rows.length}</span></h2><span class="muted small">tap a row for levels and why</span></div><div class="rows">${rows.map((c) => CallUI.row(c, ctx)).join("")}</div>
    <p class="note"><b>Enter</b> = in the window and near entry · <b>Late</b> = price has run, don't chase · <b>Managing</b> = window closed, follow the exit if you're in. R is at the price when the data was built (${fmt.uk(desk.asOf)} UK).</p>` : "";
  CallUI.wire(document.getElementById("open"), rows, ctx);
  /* last result + next event */
  const last = desk.calls.filter((c) => c.status === "closed").sort((a, b) => b.closedAt - a.closedAt)[0];
  const nextEv = ((events && events.macro) || []).filter((e) => e.t > Date.now()).sort((a, b) => a.t - b.t)[0];
  document.getElementById("lines").innerHTML = (last ? `<a class="line" href="record.html#call-${last.msg}"><span class="k">Last result</span>${logo(last.coin, 1)}<b>${fmt.coin(last.coin)}</b>${dirPill(last.side)}<b class="mono ${fmt.cls(last.R)}">${fmt.R(last.R)}</b><span class="muted">${esc((last.exitWhy || "").replace(/ at [\d.,]+\.?$/, "").replace(/\.$/, ""))} · ${fmt.uk(last.closedAt)}</span><span class="muted">→</span></a>` : "") +
    (nextEv ? `<div class="line"><span class="k">Next event</span><b>📅 ${esc(nextEv.label)}</b><span class="mono">${fmt.uk(nextEv.t, { weekday: "short" })} UK</span><span class="muted">${esc(nextEv.note)}</span></div>` : "");
  /* compass: 2-col grid above the Telegram CTA; BTC and ETH pinned as the first row */
  const cmp = ins && ins.compass;
  const pin = ["BTC", "ETH"];
  const key = (c) => String(c.coin).split(":").pop();
  const mounted = cmp && Array.isArray(cmp.coins) ? {
    ...cmp,
    coins: pin.map((p) => cmp.coins.find((c) => key(c) === p)).filter(Boolean)
      .concat(cmp.coins.filter((c) => !pin.includes(key(c))))
  } : cmp;
  Compass.mount(document.getElementById("compass"), mounted);
  document.getElementById("cnote").textContent = (cmp ? `${cmp.wallets} tracked wallets read in the last 3h · positions of $100k+ · as of ${fmt.uk(cmp.asOf)} UK. ` : "") + "Same wallets the calls come from, so it explains a call; it doesn't confirm it.";
  document.getElementById("cta").innerHTML = `<div class="cta"><div><b>${L.n} calls posted since ${fmt.uk(L.since, { hour: undefined, minute: undefined })}.</b> <span class="muted">Every one scored here, losses included.</span></div><div class="take-a"><a class="btn primary" href="${CHANNEL}" rel="noopener">${tg} Join Telegram</a><a class="btn" href="${XURL}" rel="noopener">${xi} Follow on X</a></div></div>`;
  localStorage.setItem("wsa.lastVisit", Date.now());
})();
