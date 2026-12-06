/* Wallet changes: every wallet add, retire, tier change or change of call role, with a one-line reason. Data: wallet_changes.json
   (built by live_site_notes/wallet_changes_build.py; data branch first, then the copy bundled in ./data/). Public wallets only. */
(async function () {
  const { get, esc } = WSA;
  const host = document.getElementById("chg"); if (!host) return;
  const D = await get("wallet_changes.json", true);
  if (!D || !D.rows) { host.innerHTML = '<p class="note">The wallet log could not be loaded. Try again in a minute.</p>'; return; }
  const KIND = { added: "Added", removed: "Retired", tier: "Tier change", call: "Call role" };
  const F = [["all", "All"], ["added", "Added"], ["removed", "Retired"], ["tier", "Tier change"], ["call", "Call role"]];
  const cnt = (k) => D.rows.filter((r) => k === "all" || r.k === k).length;
  const day = (r) => { const w = r.when; const [y, m, d] = w.slice(0, 10).split("-"); const ds = `${+d} ${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+m - 1]}`; if (r.approx === "batch") return ds + '<span class="muted"> · earliest record</span>'; if (r.approx) return ds; return `${ds}<span class="muted"> · ${esc(w.slice(11))}</span>`; };
  let f = "all";
  const draw = () => {
    const rows = D.rows.filter((r) => f === "all" || r.k === f);
    host.innerHTML = `<div class="wc-filters" role="group" aria-label="Filter">${F.map(([k, t]) => cnt(k) || k === "all" ? `<button type="button" data-f="${k}" aria-pressed="${f === k}">${t} <span class="muted">${cnt(k)}</span></button>` : "").join("")}</div>
      <div class="wc-chg">${rows.map((r) => {
        const w = r.a ? `<a class="w mono" href="https://app.hyperliquid.xyz/explorer/address/${esc(r.a)}" target="_blank" rel="noopener noreferrer">${esc(r.n)}…${esc(r.a.slice(-4))}</a>` : `<span class="w mono">${esc(r.n)}</span>`;
        const arrow = r.from ? `${esc(r.from)}<span class="arrow">→</span><b>${esc(r.to)}</b>` : `<b>${esc(r.to)}</b>`;
        return `<div class="wc-chg-row"><span class="d">${day(r)}</span>${w}<span class="a"><span class="chip">${KIND[r.k] || esc(r.k)}</span>${arrow}</span><span class="why">${esc(r.why)}</span></div>`;
      }).join("")}</div>
      <p class="note">${esc(D.note || (D.n + " dated changes"))}${D.tracked ? " Currently tracking " + D.tracked + " wallets." : ""} Watch-only wallets show in the tables and the compass but never trigger a desk call. Tiers: Core counts 2 votes in the whale lean, Review 1, Demoted 0.5.</p>`;
    host.querySelectorAll(".wc-filters button").forEach((b) => (b.onclick = () => { f = b.dataset.f; draw(); }));
  };
  draw();
})();
