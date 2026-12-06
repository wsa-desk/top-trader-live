/* Systems status board — first screen. No "better" language. Desk and Grok $200 bot only. */
(() => {
  const T = () => window.TTL || {};
  const esc = (s) => T().esc(s);
  const uk = (t) => T().uk.format(t);
  const R = (n, d) => T().R(n, d);

  function chipClass(st) {
    if (st === "TOO EARLY") return "early";
    return String(st || "untested").toLowerCase();
  }

  function render() {
    const el = document.getElementById("systemsBoard");
    if (!el || !el._data) return;
    const { cal, g, calls } = el._data;
    const { minN, proven, drops, lanes } = T().systemLanes(cal, g, calls);
    const counts = T().countsFromLanes(lanes);
    const at = cal && cal.at;
    const narrow = window.matchMedia && matchMedia("(max-width:700px)").matches;
    const countsHtml = `<div class="ttl-sys-counts">
      <article class="ttl-card"><div class="k">Proven</div><div class="n">${counts.proven}</div></article>
      <article class="ttl-card"><div class="k testing">Testing</div><div class="n">${counts.testing}</div></article>
      <article class="ttl-card"><div class="k">Untested</div><div class="n">${counts.untested}</div></article>
      <article class="ttl-card"><div class="k cut">Cut</div><div class="n">${counts.cut}</div></article>
    </div>`;

    let table;
    if (narrow) {
      table = `<div class="ttl-sys-cards">${lanes.map((l) => `
        <article class="ttl-card ttl-sys-card">
          <div class="top"><div class="name">${esc(l.label)}</div><div class="r ${l.r < 0 ? "neg" : l.r > 0 ? "pos" : ""}" style="color:${l.r < 0 ? "var(--short)" : l.r > 0 ? "var(--long)" : "var(--muted)"}">${l.r == null ? "—" : esc(R(l.r, 1))}</div></div>
          <div class="meta"><span class="st st-${chipClass(l.status)}" data-term="${esc(l.status)}">${esc(l.status)}</span>
            <span>${esc(l.sample)}</span><span>·</span><span>${esc(l.needLabel)}</span></div>
          <div class="ttl-bar-proof"><i style="width:${Math.max(l.n ? 4 : 0, Math.min(100, (l.n / minN) * 100))}%"></i></div>
          <p class="meaning" style="margin:10px 0 0;font:400 12px/1.45 var(--sans);color:var(--muted)">${esc(l.meaning)}</p>
        </article>`).join("")}</div>`;
    } else {
      const tablet = window.matchMedia && matchMedia("(max-width:1199px)").matches;
      table = `<article class="ttl-card" style="padding:8px 8px 0;overflow:auto">
        <table class="ttl-systable">
          <thead><tr>
            <th>System</th><th>Status</th><th>Sample</th><th>To proof (n = ${minN})</th>
            <th>Forward net R</th>${tablet ? "" : "<th>What this means</th>"}
          </tr></thead>
          <tbody>${lanes.map((l) => {
            const bar = `<div class="ttl-bar-proof"><i style="width:${Math.max(l.n ? 4 : 0, Math.min(100, (l.n / minN) * 100))}%"></i></div><div class="need">${esc(l.needLabel)}</div>`;
            return `<tr>
              <td><div class="name">${esc(l.label)}</div>${tablet ? `<div class="under">${esc(l.meaning)}</div>` : ""}</td>
              <td><span class="st st-${chipClass(l.status)}" data-term="${esc(l.status)}">${esc(l.status)}</span></td>
              <td class="num">${esc(l.sample)}</td>
              <td>${bar}</td>
              <td class="num ${l.r < 0 ? "neg" : l.r > 0 ? "pos" : ""}" style="color:${l.r < 0 ? "var(--short)" : l.r > 0 ? "var(--long)" : "var(--muted)"};font:500 16px/1.4 var(--mono)">${l.r == null ? "—" : esc(R(l.r, 1))}</td>
              ${tablet ? "" : `<td class="meaning">${esc(l.meaning)}</td>`}
            </tr>`;
          }).join("")}</tbody>
        </table>
      </article>`;
    }

    /* Round 3: the page header belongs to the Record page; lane status stays inside the Lanes tab. */
    el.innerHTML = countsHtml + table;
  }

  async function load() {
    const el = document.getElementById("systemsBoard");
    if (!el) return;
    const get = window.TTLShell && window.TTLShell.getData;
    if (!get) return;
    const [cal, g, calls] = await Promise.all([get("calibration.json"), get("glance.json"), get("calls.json")]);
    el._data = { cal, g, calls };
    render();
    const chip = document.getElementById("chip"), ct = document.getElementById("chipText");
    if (chip && (cal || g)) { chip.className = "chip live"; if (ct) ct.textContent = "LIVE"; }
    const st = document.getElementById("status");
    if (st && st.textContent === "Starting up…") st.textContent = "Systems · desk and Grok $200 bot only · samples under 30 are not proof";
  }

  function start() {
    if (!document.getElementById("systemsBoard")) return;
    load();
    window.addEventListener("resize", render);
    setInterval(load, 5 * 60 * 1000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
