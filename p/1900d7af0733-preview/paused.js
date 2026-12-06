/* Paused-module notices (3 Dec 2026). Lab modules whose data job is no longer rebuilding show a clear "paused" state
   instead of old numbers that look live. Reads only the published "at" stamp of each file. */
(function () {
  "use strict";
  const MAX_H = 12;
  const MODS = [
    { file: "edge.json", panel: "panelEdge", name: "The Model tab (edge engine)" },
    { file: "heatmap.json", panel: "panelStyles", name: "Styles & heat (liquidation heatmap)" },
    { file: "copy.json", panel: "panelQueue", name: "Copy queue and exit alerts" },
  ];
  const uk = (ms) => new Date(ms).toLocaleString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  async function run() {
    const get = window.TTLData && window.TTLData.get; if (!get) return;
    for (const m of MODS) {
      const el = document.getElementById(m.panel); if (!el || el.querySelector(".paused-note")) continue;
      let d = null; try { d = await get(m.file); } catch { /* */ }
      const at = d && d.at;
      if (at && Date.now() - at < MAX_H * 3600e3) continue;
      const n = document.createElement("p"); n.className = "paused-note"; n.setAttribute("role", "status");
      n.innerHTML = `<b>Paused.</b> ${m.name} is not being rebuilt right now${at ? `. Last update ${uk(at)} UK` : ""}. What is shown below is old and is not used for any call.`;
      el.insertBefore(n, el.firstChild);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
  setTimeout(run, 4000);
})();
