// ============================================================================
// HVAC Task Hub PRO v7 — Interactive Dashboards, Chart.js Graphs & Animations
// Includes:
//  1. Interactive Status Donut Chart (click slice to inspect)
//  2. Building Progress Stacked Bar Chart
//  3. S-Curve / Project Trend Line Chart
//  4. Team Hours Stacked Bar (Work / Idle / OT1 / OT2 / Deficit)
//  5. Project Man-Hours Horizontal Bar Chart
//  6. Discipline Clash & Rework Root-Cause Pie Charts
//  7. Semi-Circle Utilization Gauge Meter
//  8. Admin-Only 5-Axis Engineer Performance Radar Chart
//  9. Animated Count-Up KPIs
// 10. Smooth View/Tab Transitions (CSS)
// 11. Live Pulse on Overdue & Running Timers (CSS)
// 12. Progress Bar Fill Animations (CSS)
// 13. Celebration Confetti on Phase Approval / Milestone
// 14. Skeleton Shimmer Loader
// ============================================================================

let v7Charts = [];
let v7SelectedRadarEng = "";

function v7DestroyCharts() {
  v7Charts.forEach((ch) => { try { ch.destroy(); } catch (e) {} });
  v7Charts = [];
}

function v7TextColor() {
  return (document.body.classList.contains("dark") || localStorage.getItem("hvac_dark") === "1") ? "#f1f5f9" : "#334155";
}

function v7GridColor() {
  return (document.body.classList.contains("dark") || localStorage.getItem("hvac_dark") === "1") ? "rgba(226,232,240,0.18)" : "rgba(15,23,42,0.08)";
}

// #13 Zero-dependency Celebration Confetti
window.v7Confetti = function () {
  let canvas = el("v7-confetti-canvas");
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.id = "v7-confetti-canvas";
    document.body.appendChild(canvas);
  }
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const ctx = canvas.getContext("2d");
  const colors = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];
  const pieces = Array.from({ length: 90 }, () => ({
    x: Math.random() * canvas.width,
    y: -15 - Math.random() * 80,
    w: 6 + Math.random() * 6,
    h: 4 + Math.random() * 5,
    color: colors[Math.floor(Math.random() * colors.length)],
    vy: 2.5 + Math.random() * 3.5,
    vx: (Math.random() - 0.5) * 3,
    rot: Math.random() * 360,
    vr: (Math.random() - 0.5) * 8,
  }));
  let frame = 0;
  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach((p) => {
      p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rot * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });
    if (++frame < 130) requestAnimationFrame(tick);
    else { ctx.clearRect(0, 0, canvas.width, canvas.height); canvas.remove(); }
  }
  tick();
};

// #9 Animated Count-Up for KPI numbers
function v7AnimateKpis(container) {
  if (!container) return;
  container.querySelectorAll(".kpi-val").forEach((node) => {
    if (node.dataset.v7Counted) return;
    const raw = node.textContent.trim();
    const m = raw.match(/^([+-]?)(\d+(?:\.\d+)?)(.*)$/);
    if (!m) return;
    const prefix = m[1], target = parseFloat(m[2]), suffix = m[3];
    if (isNaN(target) || target === 0 || target > 100000) return;
    // Skip complex strings with '/' inside suffix (e.g. "6.5 / 8h" -> keep clean)
    if (suffix.includes("/")) return;
    node.dataset.v7Counted = "1";
    const isInt = !m[2].includes(".");
    const start = performance.now();
    const dur = 520;
    function step(now) {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = target * eased;
      node.textContent = `${prefix}${isInt ? Math.round(val) : val.toFixed(1)}${suffix}`;
      if (t < 1) requestAnimationFrame(step);
      else node.textContent = raw;
    }
    requestAnimationFrame(step);
  });
}

// Helper to ensure Chart.js is loaded
function v7HasChart() {
  return typeof window.Chart === "function";
}

// Compact Status Donut + Building Bar strip injected inside Overview
function v7EnhanceOverview(c) {
  if (!v7HasChart() || el("v7-overview-strip")) return;
  const tasks = workspaceTasks().filter((t) => t.status !== "NA");
  if (!tasks.length) return;

  const strip = document.createElement("div");
  strip.id = "v7-overview-strip";
  strip.className = "v7-charts-grid";
  strip.style.marginBottom = "14px";
  strip.innerHTML = `
    <div class="v7-chart-card">
      <h3><span>🍩 Status Distribution</span><button class="link-btn" id="v7-open-full">Open Full Dashboards →</button></h3>
      <div class="v7-chart-box"><canvas id="v7-ov-donut"></canvas></div>
    </div>
    <div class="v7-chart-card">
      <h3><span>🏢 Progress by Building</span><button class="link-btn" id="v7-test-confetti" title="Celebrate!">🎉</button></h3>
      <div class="v7-chart-box"><canvas id="v7-ov-bldg"></canvas></div>
    </div>
  `;
  const kpi = c.querySelector(".kpi-grid");
  if (kpi) kpi.after(strip);
  else c.prepend(strip);

  el("v7-open-full").onclick = () => switchView("dashboards");
  el("v7-test-confetti").onclick = () => window.v7Confetti();

  const statusOrder = ["Approved", "Completed", "In Progress", "Ready for Review", "Needs Revision", "Blocked", "Not Started"];
  const statusColors = ["#10b981", "#22c55e", "#3b82f6", "#f59e0b", "#f97316", "#ef4444", "#94a3b8"];
  const statusCounts = statusOrder.map((s) => tasks.filter((t) => t.status === s).length);
  Chart.defaults.color = v7TextColor();
  Chart.defaults.borderColor = v7GridColor();

  v7Charts.push(new Chart(el("v7-ov-donut"), {
    type: "doughnut",
    data: { labels: statusOrder, datasets: [{ data: statusCounts, backgroundColor: statusColors, borderWidth: 0 }] },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: "62%",
      plugins: { legend: { position: "right", labels: { color: v7TextColor(), boxWidth: 10, font: { size: 11 } } } },
      onClick: (_, els) => {
        if (!els.length) return;
        const st = statusOrder[els[0].index];
        if (st === "Blocked") activeChip = "blocked";
        else if (st === "Ready for Review") activeChip = "review";
        else activeChip = "";
        switchView("table");
        if (el("filter-status")) { el("filter-status").value = st; render(); }
      },
    },
  }));

  const bldgs = Array.from(new Set(tasks.map((t) => t.building || "GENERAL"))).sort().slice(0, 8);
  const doneByB = bldgs.map((b) => tasks.filter((t) => (t.building || "GENERAL") === b && ["Approved", "Completed"].includes(t.status)).length);
  const openByB = bldgs.map((b) => tasks.filter((t) => (t.building || "GENERAL") === b && !["Approved", "Completed"].includes(t.status)).length);

  v7Charts.push(new Chart(el("v7-ov-bldg"), {
    type: "bar",
    data: {
      labels: bldgs,
      datasets: [
        { label: "Done / Approved", data: doneByB, backgroundColor: "#10b981", borderRadius: 4 },
        { label: "Open / Active", data: openByB, backgroundColor: "#3b82f6", borderRadius: 4 },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        x: { stacked: true, ticks: { color: v7TextColor(), font: { size: 11 } }, grid: { display: false } },
        y: { stacked: true, ticks: { color: v7TextColor() }, grid: { color: v7GridColor() } },
      },
      plugins: { legend: { labels: { color: v7TextColor(), boxWidth: 10, font: { size: 11 } } } },
    },
  }));
}

// ============================================================================
// FULL VISUAL DASHBOARDS VIEW (All 8 Chart Types + Gauge + Radar!)
// ============================================================================
async function renderVisualDashboards(c) {
  v7DestroyCharts();
  if (!v7HasChart()) {
    c.innerHTML = `<div class="panel empty-state">Chart.js library could not load. Please check your internet connection and refresh.</div>`;
    return;
  }

  // Ensure v5 snapshots & v6 timesheet are loaded
  if (typeof v5LoadData === "function" && !v5State?.loaded) await v5LoadData();
  if (typeof v6LoadData === "function" && !v6State?.loaded) await v6LoadData();

  const tasks = workspaceTasks().filter((t) => t.status !== "NA");
  const engNames = (typeof teamNames === "function") ? teamNames() : [];
  if (!v7SelectedRadarEng && engNames.length) v7SelectedRadarEng = engNames[0];

  // Compute Team Utilization % for Gauge
  const monthStr = new Date().toISOString().slice(0, 7);
  let totalWork = 0, totalIdle = 0;
  (v6State?.entries || []).filter((e) => String(e.log_date || "").startsWith(monthStr)).forEach((e) => {
    if (e.entry_type === "idle") totalIdle += Number(e.hours || 0);
    else totalWork += Number(e.hours || 0);
  });
  const teamUtil = (totalWork + totalIdle) > 0 ? Math.round((totalWork / (totalWork + totalIdle)) * 100) : 0;

  c.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
      <div style="font-size:13px;color:var(--text-muted);">Live interactive charts powered by Chart.js — auto-follows your Project &amp; Building filter above.</div>
      <button class="btn-primary" id="v7-btn-celebrate">🎉 Celebrate Progress</button>
    </div>

    <div class="v7-charts-grid">
      <div class="v7-chart-card">
        <h3>🍩 Task Status Ring (Click to filter)</h3>
        <div class="v7-chart-box"><canvas id="v7-ch-status"></canvas></div>
      </div>

      <div class="v7-chart-card">
        <h3>⏱️ Team Utilization Gauge (${monthStr})</h3>
        <div class="v7-chart-box">
          <canvas id="v7-ch-gauge"></canvas>
          <div class="v7-gauge-center"><strong>${teamUtil}%</strong><span>${totalWork.toFixed(1)}h work · ${totalIdle.toFixed(1)}h idle</span></div>
        </div>
      </div>

      <div class="v7-chart-card">
        <h3>🏢 Progress by Building</h3>
        <div class="v7-chart-box"><canvas id="v7-ch-bldg"></canvas></div>
      </div>

      <div class="v7-chart-card">
        <h3>📈 S-Curve / Project Trend</h3>
        <div class="v7-chart-box"><canvas id="v7-ch-scurve"></canvas></div>
      </div>

      <div class="v7-chart-card">
        <h3>👷 Team Hours Breakdown (${monthStr})</h3>
        <div class="v7-chart-box tall"><canvas id="v7-ch-hours"></canvas></div>
      </div>

      <div class="v7-chart-card">
        <h3>🏗️ Man-Hours by Project</h3>
        <div class="v7-chart-box tall"><canvas id="v7-ch-projhrs"></canvas></div>
      </div>

      <div class="v7-chart-card">
        <h3>⚔️ Blocker Disciplines</h3>
        <div class="v7-chart-box"><canvas id="v7-ch-disc"></canvas></div>
      </div>

      <div class="v7-chart-card">
        <h3>🔧 Rework Root Causes</h3>
        <div class="v7-chart-box"><canvas id="v7-ch-rework"></canvas></div>
      </div>

      ${isAdmin() && engNames.length ? `
      <div class="v7-chart-card" style="grid-column: span 1;">
        <h3>
          <span>🎯 Engineer Radar (Admin Only)</span>
          <select id="v7-radar-pick" class="search-input" style="width:auto;padding:3px 8px;font-size:12px;">
            ${engNames.map((n) => `<option value="${esc(n)}" ${n === v7SelectedRadarEng ? "selected" : ""}>${esc(n)}</option>`).join("")}
          </select>
        </h3>
        <div class="v7-chart-box tall"><canvas id="v7-ch-radar"></canvas></div>
      </div>` : ""}
    </div>
  `;

  el("v7-btn-celebrate").onclick = () => window.v7Confetti();

  const txt = v7TextColor();
  const grid = v7GridColor();
  Chart.defaults.color = txt;
  Chart.defaults.borderColor = grid;

  // 1. Status Donut
  const stOrder = ["Approved", "Completed", "In Progress", "Ready for Review", "Needs Revision", "Blocked", "Not Started"];
  const stColors = ["#10b981", "#22c55e", "#3b82f6", "#f59e0b", "#f97316", "#ef4444", "#94a3b8"];
  v7Charts.push(new Chart(el("v7-ch-status"), {
    type: "doughnut",
    data: { labels: stOrder, datasets: [{ data: stOrder.map((s) => tasks.filter((t) => t.status === s).length), backgroundColor: stColors, borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: "60%", plugins: { legend: { position: "right", labels: { color: txt, boxWidth: 10, font: { size: 11 } } } } },
  }));

  // 2. Utilization Gauge (semi-circle doughnut)
  const gaugeColor = teamUtil >= 75 ? "#10b981" : teamUtil >= 45 ? "#f59e0b" : "#ef4444";
  v7Charts.push(new Chart(el("v7-ch-gauge"), {
    type: "doughnut",
    data: { labels: ["Utilization", "Idle/Remaining"], datasets: [{ data: [teamUtil, Math.max(0, 100 - teamUtil)], backgroundColor: [gaugeColor, grid], borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, rotation: -90, circumference: 180, cutout: "76%", plugins: { legend: { display: false }, tooltip: { enabled: true } } },
  }));

  // 3. Building Progress Stacked Bar
  const bldgs = Array.from(new Set(tasks.map((t) => t.building || "GENERAL"))).sort().slice(0, 10);
  v7Charts.push(new Chart(el("v7-ch-bldg"), {
    type: "bar",
    data: {
      labels: bldgs,
      datasets: [
        { label: "Done", data: bldgs.map((b) => tasks.filter((t) => (t.building || "GENERAL") === b && ["Approved", "Completed"].includes(t.status)).length), backgroundColor: "#10b981" },
        { label: "In Progress", data: bldgs.map((b) => tasks.filter((t) => (t.building || "GENERAL") === b && t.status === "In Progress").length), backgroundColor: "#3b82f6" },
        { label: "Blocked", data: bldgs.map((b) => tasks.filter((t) => (t.building || "GENERAL") === b && t.status === "Blocked").length), backgroundColor: "#ef4444" },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false, scales: { x: { stacked: true, ticks: { color: txt }, grid: { display: false } }, y: { stacked: true, ticks: { color: txt }, grid: { color: grid } } }, plugins: { legend: { labels: { color: txt, boxWidth: 10 } } } },
  }));

  // 4. S-Curve (from weekly_snapshots or fallback planned vs current)
  const snaps = [...(v5State?.snapshots || [])].reverse();
  const sLabels = snaps.length >= 2 ? snaps.map((s) => s.snapshot_date) : ["W1", "W2", "W3", "W4", "Now"];
  const curPct = tasks.length ? Math.round((tasks.filter((t) => ["Approved", "Completed"].includes(t.status)).length / tasks.length) * 100) : 0;
  const sActual = snaps.length >= 2 ? snaps.map((s) => s.avg_progress) : [Math.round(curPct * 0.2), Math.round(curPct * 0.45), Math.round(curPct * 0.7), Math.round(curPct * 0.88), curPct];
  const sPlan = sLabels.map((_, i) => Math.round(((i + 1) / sLabels.length) * 100));
  v7Charts.push(new Chart(el("v7-ch-scurve"), {
    type: "line",
    data: {
      labels: sLabels,
      datasets: [
        { label: "Planned %", data: sPlan, borderColor: "#94a3b8", borderDash: [5, 5], tension: 0.35, fill: false },
        { label: "Actual %", data: sActual, borderColor: "#3b82f6", backgroundColor: "rgba(59,130,246,.15)", tension: 0.35, fill: true },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false, scales: { x: { ticks: { color: txt }, grid: { display: false } }, y: { min: 0, max: 100, ticks: { color: txt }, grid: { color: grid } } }, plugins: { legend: { labels: { color: txt, boxWidth: 10 } } } },
  }));

  // 5. Team Hours Stacked Bar (Work / Idle / OT1 / OT2 / Deficit)
  const hRows = typeof v6ComputeMonthlyEngineer === "function" ? engNames.map((n) => v6ComputeMonthlyEngineer(n, monthStr)) : [];
  v7Charts.push(new Chart(el("v7-ch-hours"), {
    type: "bar",
    data: {
      labels: hRows.map((r) => r.name),
      datasets: [
        { label: "Work", data: hRows.map((r) => r.taskHours), backgroundColor: "#3b82f6" },
        { label: "Idle", data: hRows.map((r) => r.idleHours), backgroundColor: "#f59e0b" },
        { label: "Net OT1", data: hRows.map((r) => r.netOt1), backgroundColor: "#10b981" },
        { label: "OT2", data: hRows.map((r) => r.ot2), backgroundColor: "#8b5cf6" },
        { label: "Deficit", data: hRows.map((r) => r.remainingDeficit), backgroundColor: "#ef4444" },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false, scales: { x: { stacked: true, ticks: { color: txt }, grid: { display: false } }, y: { stacked: true, ticks: { color: txt }, grid: { color: grid } } }, plugins: { legend: { labels: { color: txt, boxWidth: 10 } } } },
  }));

  // 6. Man-Hours by Project Horizontal Bar
  const pMap = {};
  (v6State?.entries || []).filter((e) => String(e.log_date || "").startsWith(monthStr)).forEach((e) => {
    const p = e.project_name || "General";
    pMap[p] = (pMap[p] || 0) + Number(e.hours || 0);
  });
  const pKeys = Object.keys(pMap).sort((a, b) => pMap[b] - pMap[a]);
  v7Charts.push(new Chart(el("v7-ch-projhrs"), {
    type: "bar",
    data: { labels: pKeys.length ? pKeys : ["No logged hours yet"], datasets: [{ label: "Hours", data: pKeys.length ? pKeys.map((k) => pMap[k]) : [0], backgroundColor: "#6366f1", borderRadius: 6 }] },
    options: { indexAxis: "y", responsive: true, maintainAspectRatio: false, scales: { x: { ticks: { color: txt }, grid: { color: grid } }, y: { ticks: { color: txt }, grid: { display: false } } }, plugins: { legend: { display: false } } },
  }));

  // 7. Blocker Disciplines Pie
  const dList = ["Arch", "Struct", "Elec", "Plumb", "Client", "Internal"];
  const blocked = tasks.filter((t) => t.status === "Blocked");
  const dCounts = dList.map((d) => blocked.filter((t) => (t.blocker_discipline || "Internal") === d).length);
  v7Charts.push(new Chart(el("v7-ch-disc"), {
    type: "pie",
    data: { labels: dList, datasets: [{ data: dCounts, backgroundColor: ["#ef4444", "#f97316", "#eab308", "#06b6d4", "#8b5cf6", "#94a3b8"], borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "right", labels: { color: txt, boxWidth: 10, font: { size: 11 } } } } },
  }));

  // 8. Rework Root Causes Pie
  const rList = ["Sizing", "Standards", "Missing Info", "Clash", "Drafting"];
  const rCounts = rList.map((r) => tasks.filter((t) => t.rework_reason === r).length);
  v7Charts.push(new Chart(el("v7-ch-rework"), {
    type: "pie",
    data: { labels: rList, datasets: [{ data: rCounts, backgroundColor: ["#f59e0b", "#3b82f6", "#ec4899", "#ef4444", "#14b8a6"], borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "right", labels: { color: txt, boxWidth: 10, font: { size: 11 } } } } },
  }));

  // 9. Admin-Only 5-Axis Radar Chart
  if (isAdmin() && el("v7-ch-radar") && typeof computeScorecards === "function") {
    const cards = computeScorecards();
    let radarChart = null;
    const drawRadar = (name) => {
      if (radarChart) radarChart.destroy();
      const sc = cards.find((x) => x.name === name) || { onTimePct: 0, qualityPct: 0, avgProgress: 0, extCount: 0, score: 0 };
      const tm = typeof v6ComputeMonthlyEngineer === "function" ? v6ComputeMonthlyEngineer(name, monthStr) : { utilPct: 0 };
      const extSc = Math.max(0, 100 - (sc.extCount || 0) * 15);
      radarChart = new Chart(el("v7-ch-radar"), {
        type: "radar",
        data: {
          labels: ["On-Time", "Quality", "Progress", "Utilization", "Low Ext"],
          datasets: [{ label: name, data: [sc.onTimePct, sc.qualityPct, sc.avgProgress, tm.utilPct || 0, extSc], backgroundColor: "rgba(59,130,246,.22)", borderColor: "#3b82f6", pointBackgroundColor: "#3b82f6" }],
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          scales: { r: { min: 0, max: 100, ticks: { color: txt, backdropColor: "transparent", stepSize: 25 }, pointLabels: { color: txt, font: { size: 11 } }, grid: { color: grid }, angleLines: { color: grid } } },
          plugins: { legend: { display: false } },
        },
      });
      v7Charts.push(radarChart);
    };
    drawRadar(v7SelectedRadarEng);
    el("v7-radar-pick").onchange = (e) => { v7SelectedRadarEng = e.target.value; drawRadar(v7SelectedRadarEng); };
  }
}

// ============================================================================
// HOOK INTO buildNav() & render()
// ============================================================================
const _origBuildNavV7 = buildNav;
buildNav = function () {
  _origBuildNavV7();
  const nav = el("sidebar-nav");
  if (!nav || !isManager()) return;
  nav.insertAdjacentHTML("afterbegin", `<button class="nav-item" data-view="dashboards">📊 Visual Dashboards</button>`);
  nav.querySelector("[data-view='dashboards']").onclick = () => switchView("dashboards");
};

const _origRenderV7 = render;
render = function () {
  v7DestroyCharts();
  const c = el("view-container");
  if (currentView === "dashboards" && isManager()) {
    el("today-label").textContent = "Today: " + TODAY;
    renderWorkspaceSwitcher();
    el("filters-bar").classList.add("hidden");
    el("view-title").textContent = "Interactive Visual Dashboards";
    renderVisualDashboards(c);
    if (c) { c.classList.remove("v7-anim-in"); void c.offsetWidth; c.classList.add("v7-anim-in"); }
    return;
  }
  const out = _origRenderV7();
  if (c) {
    c.classList.remove("v7-anim-in"); void c.offsetWidth; c.classList.add("v7-anim-in");
    v7AnimateKpis(c);
    if (isManager() && currentView === "overview") v7EnhanceOverview(c);
  }
  return out;
};
