/* One place that turns desk.json into every public number. Every page uses this, so pages cannot disagree.
   v4 (3 Dec 2026): banked vs open split, worst case if every stop hit, bet buckets, Enter/Late/Managing status. */
window.Ledger = function (desk) {
  const COST = 0.0012, WINDOW_H = 12;
  const C = desk.calls, closed = C.filter((c) => c.status === "closed"), open = C.filter((c) => c.status === "open");
  const sum = (a) => a.reduce((s, x) => s + x, 0), r2 = (x) => Math.round(x * 100) / 100;
  const ord = (n) => n + (n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th");
  C.forEach((c) => {
    const d = c.side === "LONG" ? 1 : -1, risk = Math.abs(c.entry - c.stop0);
    c.dir = d; c.risk = risk;
    c.bucket = String(c.coin).startsWith("xyz:") ? "stock" : "crypto";
    c.bucketWord = c.bucket === "stock" ? "stock-perp" : "crypto";
    c.ruleWord = c.rule === "R2" ? "current rules" : "old rules";
    if (c.status === "open") {
      c.Rstop = risk ? d * (c.stopNow - c.entry) / risk - COST * c.entry / risk : null;   // R if the current stop is hit, after costs
      c.stopMoved = Math.abs(c.stopNow - c.stop0) > 1e-9;
      c.atBE = Math.abs(c.stopNow - c.entry) / (risk || 1) < 0.02;
      const ageH = (Date.now() - (c.fillAt || c.postedAt)) / 3.6e6;
      c.ageNowH = ageH;
      c.state = c.takeNow && ageH < WINDOW_H ? "enter" : ageH < WINDOW_H ? "late" : "managing";
    }
  });
  /* stacking: the nth open call on the same bucket + side, in posting order */
  const seen = {};
  open.slice().sort((a, b) => a.postedAt - b.postedAt).forEach((c) => { const k = c.bucket + c.side; seen[k] = (seen[k] || 0) + 1; c.betN = seen[k]; c.betWord = `${ord(seen[k])} ${c.bucketWord} ${c.side.toLowerCase()}`; });
  const closedR = r2(sum(closed.map((c) => c.R))), openR = r2(sum(open.map((c) => c.Rlive || 0)));
  const worstOpen = r2(sum(open.map((c) => c.Rstop || 0)));
  const wins = closed.filter((c) => c.R > 0).length;
  const S = desk.stats;
  const buckets = ["crypto", "stock"].map((b) => {
    const xs = open.filter((c) => c.bucket === b);
    return { b, word: b === "stock" ? "Stock perps" : "Crypto", long: xs.filter((c) => c.dir > 0).length, short: xs.filter((c) => c.dir < 0).length,
      Rnow: r2(sum(xs.map((c) => c.Rlive || 0))), Rstop: r2(sum(xs.map((c) => c.Rstop || 0))), giveBack: r2(sum(xs.map((c) => (c.Rlive || 0) - (c.Rstop || 0)))) };
  });
  const out = { n: C.length, closed: closed.length, open: open.length, wins, closedR, openR, netR: r2(closedR + openR),
    worstOpen, worstTotal: r2(closedR + worstOpen), buckets,
    longs: open.filter((c) => c.dir > 0).length, shorts: open.filter((c) => c.dir < 0).length,
    closedR1: closed.filter((c) => c.rule !== "R2").length, closedR2: closed.filter((c) => c.rule === "R2").length,
    winRate: closed.length ? Math.round(1000 * wins / closed.length) / 10 : null, be: S.breakEvenWinRate, avgWin: S.avgWinR, avgLoss: S.avgLossR,
    maxDD: S.maxDDR, ci: S.ci, avgR: S.avgR, since: S.since, asOf: desk.asOf, rule: desk.ruleVersion, proofN: S.proofN, base: S.baseline };
  out.ok = Math.abs(out.closedR - S.closedR) < 0.011 && Math.abs(out.openR - S.openR) < 0.011 && out.closed === S.closed && out.open === S.open;
  out.pct = (risk) => r2(out.netR * risk);
  out.ord = ord;
  return out;
};
