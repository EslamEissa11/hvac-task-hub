// HVAC Task Hub PRO — All 20 Features Live on Supabase + GitHub Pages
const cfg = window.HVAC_CONFIG || {};
const isConfigured = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_URL.includes("YOUR_PROJECT_ID");
const sb = isConfigured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
const TODAY = new Date().toISOString().slice(0, 10);

const STATUSES = ["Not Started", "In Progress", "Blocked", "Ready for Review", "Needs Revision", "Approved", "Completed", "NA"];
const MEMBER_STATUSES = ["Not Started", "In Progress", "Blocked", "Ready for Review", "Completed"];
const DONE_STATUSES = ["Completed", "Approved"];

const HVAC_TEMPLATE_TASKS = [
  ["Production","1. Load Calculations","HAP Thermal Load Calculation"],
  ["Production","1. Load Calculations","Ventilation & Outdoor Air Calculation (ASHRAE 62.1)"],
  ["Production","1. Load Calculations","Air Balance"],
  ["Production","1. Load Calculations","Parking CO/NO2 Ventilation & Smoke Purge Calculation"],
  ["Production","1. Load Calculations","Smoke Purge Calculation"],
  ["Production","1. Load Calculations","Stairwell & Elevator Hoistway Pressurization Calculation"],
  ["Production","1. Load Calculations","Fire pump room calculation"],
  ["Production","1. Load Calculations","Lift station calculation"],
  ["Production","2. Equipment Selection","AHU Selection"],
  ["Production","2. Equipment Selection","CRAC Unit Selection (Server / IT Rooms)"],
  ["Production","2. Equipment Selection","Fans Selection (Supply, Exhaust, Smoke & Jet Fans)"],
  ["Production","2. Equipment Selection","Humidifier Selection"],
  ["Production","2. Equipment Selection","FCU Selection"],
  ["Production","2. Equipment Selection","VRF System Selection (Indoor & Outdoor Units)"],
  ["Production","2. Equipment Selection","Ecology Unit Selection (Kitchen Extract Filtration)"],
  ["Production","2. Equipment Selection","MAHU Selection (Make-Up Air Handling Units)"],
  ["Production","2. Equipment Selection","Blower Unit Selection"],
  ["Production","2. Equipment Selection","Generator Room Equipment Selection & Layout"],
  ["Production","2. Equipment Selection","Boiler Room Equipment Selection & Layout"],
  ["Production","2. Equipment Selection","Chiller / Cooling Plant & Heat Rejection Selection"],
  ["Production","2. Equipment Selection","Hydronic Pump, Expansion Tank & Air Separator Selection"],
  ["Production","2. Equipment Selection","Louvers & Penthouses Selection"],
  ["Production","2. Equipment Selection","Door Louver & Transfer Air Grille Selection"],
  ["Production","2. Equipment Selection","Air Outlets Selection (Diffusers, Grilles, Registers & VAVs)"],
  ["Production","3. Electrical &  ICT","Motorized Dampers (MD) & Fire/Smoke Dampers (MSFD) & (FD) Layout"],
  ["Production","3. Electrical &  ICT","Emergency Power Loads Schedule (Generator-Backed HVAC)"],
  ["Production","3. Electrical &  ICT","Electrical Load Submission"],
  ["Production","4. Duct & Pipe Sizing & Layout","Hydronic & Refrigerant Pipe Sizing & Routing"],
  ["Production","4. Duct & Pipe Sizing & Layout","Hydronic & Refrigerant Pipe Modeling"],
  ["Production","4. Duct & Pipe Sizing & Layout","AHU Supply & Return Duct Sizing & Layout"],
  ["Production","4. Duct & Pipe Sizing & Layout","AHU Supply & Return Duct Modeling"],
  ["Production","4. Duct & Pipe Sizing & Layout","FCU Duct Sizing & Layout"],
  ["Production","4. Duct & Pipe Sizing & Layout","FCU Duct Modeling"],
  ["Production","4. Duct & Pipe Sizing & Layout","Exhaust Fans Duct Sizing & Layout"],
  ["Production","4. Duct & Pipe Sizing & Layout","Exhaust Fans Duct Modeling"],
  ["Production","4. Duct & Pipe Sizing & Layout","Fresh Air (FA) Duct Sizing & Layout"],
  ["Production","4. Duct & Pipe Sizing & Layout","Fresh Air (FA) Duct Modeling"],
  ["Production","4. Duct & Pipe Sizing & Layout","Smoke Fans Duct Sizing & Layout"],
  ["Production","4. Duct & Pipe Sizing & Layout","Smoke Fans Duct Modeling"],
  ["Production","4. Duct & Pipe Sizing & Layout","External Static Pressure (ESP) & Pump Head Loss Calculations"],
  ["Production","4. Duct & Pipe Sizing & Layout","Acoustics, Sound Attenuator & Vibration Isolation Selection"],
  ["Production","5. Annotations","DU Placement"],
  ["Production","5. Annotations","VD Placement"],
  ["Production","5. Annotations","Thermostat & Sensor Locations Layout (T,RC,CO,NO2,…)"],
  ["Production","5. Annotations","Sequence of Operations in schedules"],
  ["Production","5. Annotations","HVAC Equipment Schedules Preparation"],
  ["Production","5. Annotations","Drawing Annotations, Tagging & Dimensioning"],
  ["Production","5. Annotations","Tenant Scope Delineation (Dashed Line Clouding & Provision)"],
  ["Production","6. Risers, Details & Deliverables","Main Supply/Return Duct Riser Diagram"],
  ["Production","6. Risers, Details & Deliverables","Fresh Air (FA) & Exhaust Air (EA) Duct Riser Diagram"],
  ["Production","6. Risers, Details & Deliverables","Chilled / Heating Water & Refrigerant Piping Riser Diagram"],
  ["Production","6. Risers, Details & Deliverables","Mechanical Plantroom Enlarged Plans & Sections (1:50)"],
  ["Production","6. Risers, Details & Deliverables","Standard Installation Details & Legend Sheets"],
  ["Production","6. Risers, Details & Deliverables","BMS Points List, Control Schematics & Sequence of Operations"],
  ["Production","6. Risers, Details & Deliverables","HVAC Design Calculation Report Compilation"],
  ["Production","6. Risers, Details & Deliverables","Technical Specifications, BOQ & Equipment Data Sheets"],
  ["Production","6. Risers, Details & Deliverables","Drawing Bind & PDF Package Generation"],
  ["Review & QC","7. Engineering Design QC","QC Audit: HAP Thermal Load & Psychrometric Parameters"],
  ["Review & QC","7. Engineering Design QC","QC Audit: Air Balance, Pressurization & ASHRAE 62.1/90.1 Compliance"],
  ["Review & QC","7. Engineering Design QC","QC Audit: Major HVAC Equipment Selections & Duty Verification"],
  ["Review & QC","7. Engineering Design QC","QC Audit: Duct & Pipe Sizing, Velocity & ESP/Head Calculations"],
  ["Review & QC","7. Engineering Design QC","QC Audit: Drawings, Schedules, Risers & Annotation Consistency"],
  ["Review & QC","7. Engineering Design QC","QC Audit: HVAC Design Calculation Report Review"],
  ["Review & QC","8. Multi-Disciplinary Coordination","Navisworks 3D Clash Detection & Resolution Report"],
  ["Review & QC","8. Multi-Disciplinary Coordination","Architectural Coordination (Ceiling Heights, Shafts, Louvers & Access)"],
  ["Review & QC","8. Multi-Disciplinary Coordination","Structural Coordination (Slab Penetrations, Beams & Pads)"],
  ["Review & QC","8. Multi-Disciplinary Coordination","Electrical Coordination (MCC Loads, VFD Starters & Isolators)"],
  ["Review & QC","8. Multi-Disciplinary Coordination","Fire Alarm & Life Safety Coordination (MSFD & Smoke Control Matrix)"],
  ["Review & QC","8. Multi-Disciplinary Coordination","Plumbing & Fire Protection Coordination (Drains, Makeup & Sprinklers)"],
  ["Review & QC","9. Submissions","Internal Submission to QC & Document Control (DC)"],
  ["Review & QC","9. Submissions","Final Design Package Submission"],
];

let currentUser = null;
let state = {
  tasks: [],
  profiles: [],
  directory: [],
  projects: [], // objects { id, name, is_archived }
  buildings: [], // objects { id, name, project_name }
  phases: [],
  notifications: [],
  auditLogs: [],
  recurring: [],
  teamsWebhook: "",
};
let currentView = "overview";
let memberTab = "active"; // active | overdue | review | done
let activeChip = "";
let activeCommentsTaskId = null;
let showArchived = false;
let lang = localStorage.getItem("hvac_lang") || "en";
let isDark = localStorage.getItem("hvac_dark") === "1";
let calDate = new Date();
let realtimeChannel = null;

const el = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

function showToast(msg) {
  const t = el("toast"); t.textContent = msg; t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2600);
}

function applyThemeAndLang() {
  document.body.classList.toggle("dark", isDark);
  el("btn-theme").textContent = isDark ? "☀️" : "🌙";
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.documentElement.lang = lang;
  el("btn-lang").textContent = lang === "ar" ? "EN" : "AR";
}

function pillCls(s) {
  return "pill-" + String(s || "Not Started").toLowerCase().replace(/[^a-z]/g, "");
}
function statusPill(s) { return `<span class="pill ${pillCls(s)}">${esc(s)}</span>`; }
function isDone(t) { return DONE_STATUSES.includes(t.status); }

function getSchedule(t) {
  if (isDone(t)) return { code: "completed", label: t.status === "Approved" ? "APPROVED" : "DONE" };
  if (t.status === "NA") return { code: "na", label: "NA" };
  if (t.status === "Blocked") return { code: "blocked", label: "BLOCKED" };
  if (!t.due_date) return { code: "none", label: "" };
  if (t.due_date < TODAY) return { code: "overdue", label: "OVERDUE" };
  const d = Math.round((new Date(t.due_date) - new Date(TODAY)) / 86400000);
  if (d <= 3) return { code: "soon", label: d === 0 ? "TODAY" : `${d}d LEFT` };
  return { code: "ok", label: `${d}d` };
}

function archivedProjectNames() {
  return new Set(state.projects.filter((p) => p.is_archived).map((p) => p.name));
}

function visibleTasks() {
  if (showArchived) return state.tasks;
  const arch = archivedProjectNames();
  return state.tasks.filter((t) => !arch.has(t.project));
}

function teamNames() {
  const set = new Set();
  state.profiles.filter((p) => p.role !== "admin").forEach((p) => set.add(p.name));
  state.directory.filter((d) => d.role !== "admin").forEach((d) => set.add(d.name));
  state.tasks.forEach((t) => { if (t.assignee_name) set.add(t.assignee_name); });
  return Array.from(set).sort();
}

function findEmailForName(name) {
  const k = String(name || "").toLowerCase();
  const p = state.profiles.find((x) => x.name.toLowerCase() === k);
  if (p) return p.email;
  const d = state.directory.find((x) => x.name.toLowerCase() === k);
  return d ? d.email : "";
}

async function createNotification(recipientName, recipientEmail, title, body, taskId) {
  try {
    await sb.from("notifications").insert({
      recipient_name: recipientName || "",
      recipient_email: recipientEmail || "",
      title, body: body || "", task_id: taskId || null,
    });
  } catch (e) {}
}

// ================= DATA LOADING & REALTIME =================
async function fetchAllData() {
  const reqs = [
    sb.from("tasks").select("*").order("created_at", { ascending: false }),
    sb.from("projects").select("*").order("name"),
    sb.from("buildings").select("*").order("name"),
    sb.from("phases").select("*").order("sort_order"),
    sb.from("profiles").select("*").order("name"),
    sb.from("notifications").select("*").order("created_at", { ascending: false }).limit(30),
  ];
  if (currentUser.role === "admin") {
    reqs.push(sb.from("team_directory").select("*").order("name"));
    reqs.push(sb.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(80));
    reqs.push(sb.from("recurring_rules").select("*").order("id", { ascending: false }));
    reqs.push(sb.from("app_settings").select("*").eq("key", "teams_webhook").maybeSingle());
  }
  const res = await Promise.all(reqs);
  state.tasks = res[0].data || [];
  state.projects = res[1].data || [];
  state.buildings = res[2].data || [];
  state.phases = (res[3].data || []).map((p) => p.name);
  state.profiles = res[4].data || [];
  state.notifications = res[5].data || [];
  if (currentUser.role === "admin") {
    state.directory = res[6]?.data || [];
    state.auditLogs = res[7]?.data || [];
    state.recurring = res[8]?.data || [];
    state.teamsWebhook = res[9]?.data?.value || "";
  }
  updateNotifBadge();
  render();
}

function updateNotifBadge() {
  const unread = state.notifications.filter((n) => !n.is_read).length;
  const badge = el("notif-count");
  badge.textContent = unread;
  badge.classList.toggle("hidden", unread === 0);
  el("notif-list").innerHTML = state.notifications.length
    ? state.notifications.map((n) => `
      <div class="notif-item ${n.is_read ? "" : "unread"}" data-nid="${n.id}" data-ntask="${esc(n.task_id || "")}">
        <div><strong>${esc(n.title)}</strong></div>
        <div style="color:var(--text-muted)">${esc(n.body)}</div>
        <div class="time">${esc(String(n.created_at || "").slice(0, 16).replace("T", " "))}</div>
      </div>`).join("")
    : `<div class="empty-state" style="padding:18px">No notifications</div>`;
  el("notif-list").querySelectorAll("[data-nid]").forEach((node) => {
    node.onclick = async () => {
      await sb.from("notifications").update({ is_read: true }).eq("id", node.dataset.nid);
      el("notif-dropdown").classList.add("hidden");
      if (node.dataset.ntask && currentUser.role === "admin") openEdit(node.dataset.ntask);
      fetchAllData();
    };
  });
}

function subscribeRealtime() {
  if (realtimeChannel) sb.removeChannel(realtimeChannel);
  realtimeChannel = sb
    .channel("hub-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, () => fetchAllData())
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, () => fetchAllData())
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "task_comments" }, (payload) => {
      if (activeCommentsTaskId && payload.new.task_id === activeCommentsTaskId) {
        loadComments(activeCommentsTaskId);
      }
    })
    .subscribe();
}

// ================= NAVIGATION =================
function buildNav() {
  const nav = el("sidebar-nav");
  if (currentUser.role === "admin") {
    el("role-sub").textContent = "Admin Console";
    el("btn-new-task").classList.remove("hidden");
    el("btn-export-excel").classList.remove("hidden");
    el("btn-print-report").classList.remove("hidden");
    nav.innerHTML = `
      <button class="nav-item active" data-view="overview">📊 Overview</button>
      <button class="nav-item" data-view="daily">⚡ Daily &amp; General <span class="nav-badge" id="badge-daily">0</span></button>
      <button class="nav-item" data-view="review">👀 Review Queue <span class="nav-badge danger" id="badge-review">0</span></button>
      <button class="nav-item" data-view="kanban">🗂️ Kanban Board</button>
      <button class="nav-item" data-view="table">📋 All Tasks <span class="nav-badge muted" id="badge-all">0</span></button>
      <button class="nav-item" data-view="calendar">📅 Calendar &amp; Timeline</button>
      <button class="nav-item" data-view="deliverables">📦 Deliverables</button>
      <button class="nav-item" data-view="automation">🔁 Recurring &amp; Audit</button>
      <button class="nav-item" data-view="settings">⚙️ Projects &amp; Team</button>`;
    currentView = "overview";
  } else {
    el("role-sub").textContent = "Engineer Portal";
    el("btn-new-task").classList.add("hidden");
    el("btn-export-excel").classList.add("hidden");
    el("btn-print-report").classList.add("hidden");
    nav.innerHTML = `
      <button class="nav-item active" data-view="my-actions">✅ My Actions <span class="nav-badge" id="badge-my">0</span></button>
      <button class="nav-item" data-view="my-password">🔑 Change Password</button>`;
    currentView = "my-actions";
  }
  nav.querySelectorAll(".nav-item").forEach((b) => (b.onclick = () => switchView(b.dataset.view)));
}

function switchView(v) {
  currentView = v;
  document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === v));
  render();
}

function render() {
  const c = el("view-container");
  el("today-label").textContent = "Today: " + TODAY;
  el("user-label").textContent = `${currentUser.name} (${currentUser.role})`;

  if (currentUser.role !== "admin") {
    el("filters-bar").classList.add("hidden");
    const bm = el("badge-my");
    if (bm) bm.textContent = visibleTasks().filter((t) => !isDone(t) && t.status !== "NA").length;
    if (currentView === "my-password") {
      el("view-title").textContent = lang === "ar" ? "تغيير كلمة المرور" : "Change Password";
      return renderPasswordOnly(c);
    }
    el("view-title").textContent = lang === "ar" ? "مهامي المطلوبة" : "My Assigned Actions";
    return renderMemberActions(c);
  }

  populateAdminDropdowns();
  const titles = {
    overview: lang === "ar" ? "نظرة عامة" : "Executive Overview",
    daily: lang === "ar" ? "المهام اليومية والعامة" : "Daily & General Tasks",
    review: lang === "ar" ? "طابور المراجعة (QC)" : "QC Review Queue",
    kanban: "Kanban Board",
    table: lang === "ar" ? "كل المهام" : "All Tasks",
    calendar: "Calendar & Timeline",
    deliverables: "Deliverables & Revisions",
    automation: "Recurring Rules & Audit Log",
    settings: "Projects, Templates & Team",
  };
  el("view-title").textContent = titles[currentView] || "Overview";
  el("filters-bar").classList.toggle("hidden", ["settings", "automation"].includes(currentView));
  const tasks = getFilteredAdmin();
  if (currentView === "overview") return renderOverview(c, tasks);
  if (currentView === "daily") return renderDaily(c, tasks);
  if (currentView === "review") return renderReviewQueue(c);
  if (currentView === "kanban") return renderKanban(c, tasks);
  if (currentView === "table") return renderTable(c, tasks);
  if (currentView === "calendar") return renderCalendarAndTimeline(c, tasks);
  if (currentView === "deliverables") return renderDeliverables(c, tasks);
  if (currentView === "automation") return renderAutomationAndAudit(c);
  if (currentView === "settings") return renderSettings(c);
}

// ================= MEMBER VIEW (PROJECT -> BUILDING ACCORDIONS + FOCUS + TABS) =================
function renderMemberActions(c) {
  const q = el("search-input").value.trim().toLowerCase();
  const all = visibleTasks().filter((t) => {
    if (t.status === "NA") return false;
    if (!q) return true;
    return `${t.title} ${t.project} ${t.building} ${t.notes} ${t.phase}`.toLowerCase().includes(q);
  });

  const active = all.filter((t) => !isDone(t) && t.status !== "Ready for Review");
  const overdue = all.filter((t) => !isDone(t) && t.due_date && t.due_date < TODAY);
  const review = all.filter((t) => t.status === "Ready for Review");
  const done = all.filter((t) => isDone(t));
  const focusList = all.filter((t) => t.is_focus_today && !isDone(t));

  const tabMap = { active, overdue, review, done };
  const shown = tabMap[memberTab] || active;

  // Group by Project -> Building
  const byProj = {};
  shown.forEach((t) => {
    const p = t.project || "General";
    const b = t.building || "GENERAL";
    byProj[p] = byProj[p] || {};
    byProj[p][b] = byProj[p][b] || [];
    byProj[p][b].push(t);
  });

  const renderCard = (t) => {
    const sch = getSchedule(t);
    const cls = sch.code === "overdue" ? "overdue" : t.status === "Blocked" ? "blocked" : (t.type === "daily" || t.type === "general") ? "daily" : "";
    return `
      <div class="action-card ${cls}">
        <div class="action-head">
          <div style="display:flex;align-items:flex-start;gap:6px;">
            <button class="star-btn" data-toggle-focus="${t.id}" title="Pin to Focus Today (max 3)">${t.is_focus_today ? "⭐" : "☆"}</button>
            <div>
              <div class="action-title">${t.type === "daily" ? "⚡ " : t.type === "general" ? "🌐 " : ""}${esc(t.title)} ${t.revision ? `<span class="pill pill-notstarted">${esc(t.revision)}</span>` : ""}</div>
              <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">
                ${esc(t.phase || t.track)} · Due: <strong>${esc(t.due_date || "—")}</strong>
                ${t.attachment_url ? ` · <a href="${esc(t.attachment_url)}" target="_blank" rel="noopener" style="color:var(--primary);font-weight:600;">📎 Open Link</a>` : ""}
              </div>
              ${t.reviewer_notes ? `<div style="margin-top:4px;font-size:11.5px;color:var(--warning);background:var(--warning-bg);padding:4px 8px;border-radius:6px;"><strong>Admin Feedback:</strong> ${esc(t.reviewer_notes)}</div>` : ""}
            </div>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
            <span class="pill pill-${(t.priority || "Medium").toLowerCase()}">${esc(t.priority || "Medium")}</span>
            ${sch.code === "overdue" ? `<span class="pill pill-overdue">LATE</span>` : ""}
            ${statusPill(t.status)}
            <button class="btn-ghost" style="padding:3px 7px;font-size:11px;" data-comments="${t.id}">💬</button>
          </div>
        </div>
        <div class="action-controls">
          <div>
            <select id="m-status-${t.id}" style="width:100%;">
              ${MEMBER_STATUSES.map((s) => `<option value="${s}" ${t.status === s ? "selected" : ""}>${s}</option>`).join("")}
            </select>
            <input type="text" id="m-blocked-${t.id}" value="${esc(t.blocked_reason || "")}" placeholder="Blocked reason (if blocked)..." style="width:100%;margin-top:5px;" />
          </div>
          <textarea id="m-notes-${t.id}" rows="2" placeholder="Write your response / update here...">${esc(t.notes)}</textarea>
          <button class="btn-primary" data-member-save="${t.id}">Save</button>
        </div>
      </div>`;
  };

  const projGroups = Object.keys(byProj).sort().map((projName, idx) => {
    const bMap = byProj[projName];
    const pCount = Object.values(bMap).reduce((a, arr) => a + arr.length, 0);
    const pLate = Object.values(bMap).flat().filter((t) => !isDone(t) && t.due_date && t.due_date < TODAY).length;
    const subHtml = Object.keys(bMap).sort().map((bName) => `
      <div class="sub-group">
        <div class="sub-group-title">🏢 ${esc(bName)} (${bMap[bName].length})</div>
        ${bMap[bName].map(renderCard).join("")}
      </div>`).join("");
    return `
      <details class="group-box" ${idx === 0 || Object.keys(byProj).length <= 2 ? "open" : ""}>
        <summary>
          <span>${projName === "General" ? "🌐" : "📁"} ${esc(projName)}</span>
          <span class="sum-meta">
            <span class="pill pill-inprogress">${pCount} tasks</span>
            ${pLate ? `<span class="pill pill-overdue">${pLate} late</span>` : ""}
          </span>
        </summary>
        <div class="group-inner">${subHtml}</div>
      </details>`;
  }).join("");

  c.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card info"><div class="kpi-label">Active / Open</div><div class="kpi-val">${active.length}</div></div>
      <div class="kpi-card danger"><div class="kpi-label">Overdue</div><div class="kpi-val">${overdue.length}</div></div>
      <div class="kpi-card warn"><div class="kpi-label">Waiting Review</div><div class="kpi-val">${review.length}</div></div>
      <div class="kpi-card success"><div class="kpi-label">Completed</div><div class="kpi-val">${done.length}</div></div>
    </div>

    ${focusList.length ? `
    <div class="panel" style="border-color:#f59e0b;">
      <h3>⭐ My Focus Today (${focusList.length}/3)</h3>
      ${focusList.map((t) => `<div style="padding:5px 0;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--border);"><span><strong>${esc(t.title)}</strong> <small style="color:var(--text-muted)">(${esc(t.project)} / ${esc(t.building)})</small></span>${statusPill(t.status)}</div>`).join("")}
    </div>` : ""}

    <div class="tabs">
      <button class="tab-btn ${memberTab === "active" ? "active" : ""}" data-mtab="active">Active (${active.length})</button>
      <button class="tab-btn ${memberTab === "overdue" ? "active" : ""}" data-mtab="overdue">Overdue (${overdue.length})</button>
      <button class="tab-btn ${memberTab === "review" ? "active" : ""}" data-mtab="review">Waiting Review (${review.length})</button>
      <button class="tab-btn ${memberTab === "done" ? "active" : ""}" data-mtab="done">Completed (${done.length})</button>
    </div>

    ${projGroups || `<div class="empty-state">No tasks in this tab 🎉</div>`}`;

  c.querySelectorAll("[data-mtab]").forEach((b) => (b.onclick = () => { memberTab = b.dataset.mtab; render(); }));
  c.querySelectorAll("[data-comments]").forEach((b) => (b.onclick = () => openComments(b.dataset.comments)));
  c.querySelectorAll("[data-toggle-focus]").forEach((b) => (b.onclick = async () => {
    const id = b.dataset.toggleFocus;
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    if (!t.is_focus_today && focusList.length >= 3) return showToast("⚠️ Max 3 Focus tasks per day!");
    const { error } = await sb.from("tasks").update({ is_focus_today: !t.is_focus_today }).eq("id", id);
    if (error) showToast("⚠️ " + error.message);
    else showToast(t.is_focus_today ? "Removed from Focus Today" : "⭐ Pinned to Focus Today!");
  }));
  c.querySelectorAll("[data-member-save]").forEach((btn) => (btn.onclick = async () => {
    const id = btn.dataset.memberSave;
    const status = el("m-status-" + id).value;
    const notes = el("m-notes-" + id).value.trim();
    const blocked_reason = el("m-blocked-" + id).value.trim();
    const { error } = await sb.from("tasks").update({ status, notes, blocked_reason }).eq("id", id);
    if (error) return showToast("⚠️ " + error.message);
    const t = state.tasks.find((x) => x.id === id);
    if (t) {
      await createNotification("Eslam Eissa", "engeslamessa11@gmail.com", `${currentUser.name}: ${status}`, `${t.title} (${t.building})`, id);
    }
    showToast("✅ Response saved & admin notified!");
  }));
}

function renderPasswordOnly(c) {
  c.innerHTML = `<div class="panel" style="max-width:440px;"><h3>🔑 Change My Password</h3><div class="form-group"><label>New Password (min 6 chars)</label><input type="password" id="my-new-pw" placeholder="Enter new password" /></div><button class="btn-primary" id="btn-save-my-pw">Update Password</button></div>`;
  el("btn-save-my-pw").onclick = async () => {
    const pw = el("my-new-pw").value;
    if (pw.length < 6) return showToast("⚠️ Min 6 characters");
    const { error } = await sb.auth.updateUser({ password: pw });
    if (error) showToast("⚠️ " + error.message); else { el("my-new-pw").value = ""; showToast("✅ Password updated!"); }
  };
}

// ================= ADMIN HELPERS & FILTERS =================
function populateAdminDropdowns() {
  const names = teamNames();
  const activeProjects = state.projects.filter((p) => showArchived || !p.is_archived).map((p) => p.name);
  const allProjects = state.projects.map((p) => p.name);

  const prevP = el("filter-project").value;
  el("filter-project").innerHTML = `<option value="">All Projects</option>` + activeProjects.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("");
  el("filter-project").value = prevP;

  const prevB = el("filter-building").value;
  el("filter-building").innerHTML = `<option value="">All Buildings</option>` + state.buildings.map((b) => `<option value="${esc(b.name)}">${esc(b.name)}</option>`).join("");
  el("filter-building").value = prevB;

  const prevA = el("filter-assignee").value;
  el("filter-assignee").innerHTML = `<option value="">All Team</option>` + names.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("");
  el("filter-assignee").value = prevA;

  el("f-project").innerHTML = (allProjects.length ? allProjects : ["Master HVAC Project", "General"]).map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("");
  el("f-building").innerHTML = state.buildings.map((b) => `<option value="${esc(b.name)}">${esc(b.name)}</option>`).join("");
  el("f-assignee").innerHTML = `<option value="">Unassigned</option>` + names.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("");
  el("f-phase").innerHTML = state.phases.map((ph) => `<option value="${esc(ph)}">${esc(ph)}</option>`).join("") + `<option value="Daily / General">Daily / General</option>`;

  const vt = visibleTasks();
  if (el("badge-daily")) el("badge-daily").textContent = vt.filter((t) => (t.type === "daily" || t.type === "general") && !isDone(t) && t.status !== "NA").length;
  if (el("badge-review")) el("badge-review").textContent = vt.filter((t) => t.status === "Ready for Review").length;
  if (el("badge-all")) el("badge-all").textContent = vt.length;
}

function getFilteredAdmin() {
  const q = el("search-input").value.trim().toLowerCase();
  const pr = el("filter-project").value;
  const b = el("filter-building").value;
  const a = el("filter-assignee").value;
  const st = el("filter-status").value;
  const ty = el("filter-type").value;
  return visibleTasks().filter((t) => {
    if (pr && t.project !== pr) return false;
    if (b && t.building !== b) return false;
    if (a && t.assignee_name !== a) return false;
    if (st && t.status !== st) return false;
    if (ty && t.type !== ty) return false;
    if (activeChip === "overdue" && !(t.due_date && t.due_date < TODAY && !isDone(t) && t.status !== "NA")) return false;
    if (activeChip === "high" && t.priority !== "High") return false;
    if (activeChip === "daily" && t.type !== "daily") return false;
    if (activeChip === "general" && t.type !== "general") return false;
    if (activeChip === "review" && t.status !== "Ready for Review") return false;
    if (activeChip === "blocked" && t.status !== "Blocked") return false;
    if (activeChip === "focus" && !t.is_focus_today) return false;
    if (q && !`${t.title} ${t.notes} ${t.building} ${t.project} ${t.assignee_name} ${t.phase} ${t.revision}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

// ================= ADMIN: OVERVIEW (KPIs + ON-TIME % + CAPACITY + STANDUP) =================
function renderOverview(c, tasks) {
  const appl = tasks.filter((t) => t.status !== "NA");
  const comp = appl.filter((t) => isDone(t));
  const onTime = comp.filter((t) => !t.due_date || !t.completed_at || t.completed_at.slice(0, 10) <= t.due_date).length;
  const onTimePct = comp.length ? Math.round((onTime / comp.length) * 100) : 100;
  const overdue = appl.filter((t) => !isDone(t) && t.due_date && t.due_date < TODAY).length;
  const review = appl.filter((t) => t.status === "Ready for Review").length;
  const blocked = appl.filter((t) => t.status === "Blocked").length;
  const generalOpen = appl.filter((t) => t.type === "general" && !isDone(t)).length;
  const pct = appl.length ? Math.round((comp.length / appl.length) * 100) : 0;

  const bRows = state.buildings.map((bObj) => {
    const b = bObj.name;
    const bt = visibleTasks().filter((t) => t.building === b && t.status !== "NA");
    if (!bt.length) return "";
    const bc = bt.filter((t) => isDone(t)).length;
    const bp = Math.round((bc / bt.length) * 100);
    const bo = bt.filter((t) => !isDone(t) && t.due_date && t.due_date < TODAY).length;
    return `<div class="b-row"><div class="b-name" data-jb="${esc(b)}">${esc(b)}</div><div class="progress-track"><div class="progress-fill" style="width:${bp}%"></div></div><div class="b-stats"><strong>${bp}%</strong> · ${bc}/${bt.length} ${bo ? `<span style="color:var(--danger)">(${bo} late)</span>` : ""}</div></div>`;
  }).join("");

  const capRows = teamNames().map((p) => {
    const pt = visibleTasks().filter((t) => t.assignee_name === p && t.status !== "NA");
    const open = pt.filter((t) => !isDone(t));
    const hrs = open.reduce((s, t) => s + Number(t.est_hours || 0), 0);
    const loadPct = Math.min(100, Math.round((hrs / 40) * 100));
    const pDone = pt.filter((t) => isDone(t));
    const pOt = pDone.filter((t) => !t.due_date || !t.completed_at || t.completed_at.slice(0, 10) <= t.due_date).length;
    const otRate = pDone.length ? Math.round((pOt / pDone.length) * 100) + "%" : "—";
    return `<div class="b-row"><div class="b-name" data-ja="${esc(p)}">${esc(p)}</div><div class="progress-track"><div class="progress-fill ${hrs > 40 ? "hot" : ""}" style="width:${loadPct}%"></div></div><div class="b-stats"><strong>${hrs}h</strong> / 40h · OT ${otRate}</div></div>`;
  }).join("");

  const focusTasks = visibleTasks().filter((t) => t.is_focus_today && !isDone(t));
  const focusHtml = focusTasks.length
    ? focusTasks.map((t) => `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border);font-size:12.5px;"><span>⭐ <strong>${esc(t.assignee_name || "—")}</strong>: ${esc(t.title)} <small style="color:var(--text-muted)">(${esc(t.building)})</small></span>${statusPill(t.status)}</div>`).join("")
    : `<div class="empty-state" style="padding:14px">No engineers pinned Focus tasks yet today.</div>`;

  c.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card info"><div class="kpi-label">Completion</div><div class="kpi-val">${pct}%</div><div class="kpi-sub">${comp.length}/${appl.length} tasks</div></div>
      <div class="kpi-card success"><div class="kpi-label">On-Time Rate</div><div class="kpi-val">${onTimePct}%</div><div class="kpi-sub">${onTime}/${comp.length} on time</div></div>
      <div class="kpi-card danger"><div class="kpi-label">Overdue</div><div class="kpi-val">${overdue}</div></div>
      <div class="kpi-card warn"><div class="kpi-label">Waiting Review</div><div class="kpi-val">${review}</div></div>
      <div class="kpi-card danger"><div class="kpi-label">Blocked</div><div class="kpi-val">${blocked}</div></div>
      <div class="kpi-card purple"><div class="kpi-label">General Open</div><div class="kpi-val">${generalOpen}</div></div>
    </div>
    <div class="grid-2">
      <div class="panel"><h3>🏢 Building Progress</h3>${bRows || `<div class="empty-state">No data</div>`}</div>
      <div class="panel"><h3>🔥 Team Capacity (Est. Hours / 40h Week)</h3>${capRows || `<div class="empty-state">No team</div>`}</div>
    </div>
    <div class="panel"><h3>⭐ Daily Standup — Engineer Focus Today</h3>${focusHtml}</div>`;

  c.querySelectorAll("[data-jb]").forEach((n) => (n.onclick = () => { el("filter-building").value = n.dataset.jb; switchView("table"); }));
  c.querySelectorAll("[data-ja]").forEach((n) => (n.onclick = () => { el("filter-assignee").value = n.dataset.ja; switchView("table"); }));
}

// ================= ADMIN: DAILY & GENERAL =================
function renderDaily(c, tasks) {
  const list = tasks.filter((t) => t.type === "daily" || t.type === "general");
  const rows = list.length ? list.map((t) => {
    const sch = getSchedule(t);
    return `<tr>
      <td><span class="pill pill-${t.type}">${t.type === "general" ? "General" : "Daily"}</span></td>
      <td class="task-title-cell" data-edit="${t.id}">${esc(t.title)}${t.notes ? `<div style="font-size:11px;color:var(--text-muted);font-weight:400">${esc(t.notes)}</div>` : ""}</td>
      <td>${esc(t.project)} / <strong>${esc(t.building)}</strong></td>
      <td>${inlineAssignee(t)}</td>
      <td>${inlineStatus(t)}</td>
      <td>${esc(t.est_hours || 0)}h</td>
      <td><input type="date" value="${esc(t.due_date || "")}" data-id="${t.id}" /> ${sch.code === "overdue" ? `<span class="pill pill-overdue">LATE</span>` : ""}</td>
      <td><button class="btn-ghost" style="padding:3px 7px;" data-comments="${t.id}">💬</button></td>
    </tr>`;
  }).join("") : `<tr><td colspan="8" class="empty-state">No daily or general tasks yet — add one above!</td></tr>`;

  c.innerHTML = `
    <form class="quick-bar" id="qa-form">
      <input type="text" id="q-title" required placeholder="⚡ Quick task (Daily or General non-project)..." />
      <select id="q-type"><option value="daily">⚡ Daily (Project)</option><option value="general">🌐 General</option></select>
      <select id="q-b">${state.buildings.map((b) => `<option value="${esc(b.name)}">${esc(b.name)}</option>`).join("")}</select>
      <select id="q-a"><option value="">Unassigned</option>${teamNames().map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("")}</select>
      <input type="number" id="q-hrs" value="2" min="0" step="0.5" title="Est. Hours" />
      <input type="date" id="q-d" value="${TODAY}" />
      <button type="submit" class="btn-primary">+ Add</button>
    </form>
    <div class="table-wrap"><table><thead><tr><th>Type</th><th>Task</th><th>Project / Zone</th><th>Assigned</th><th>Status</th><th>Hours</th><th>Due</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;

  el("qa-form").onsubmit = async (e) => {
    e.preventDefault();
    const type = el("q-type").value;
    const isGen = type === "general";
    const building = isGen ? "GENERAL" : el("q-b").value;
    const bObj = state.buildings.find((b) => b.name === building);
    const project = isGen ? "General" : (bObj?.project_name || state.projects[0]?.name || "Master HVAC Project");
    const assignee = el("q-a").value;
    const email = findEmailForName(assignee);
    const id = "d-" + Date.now();
    const title = el("q-title").value.trim();
    const { error } = await sb.from("tasks").insert({
      id, project, building, track: isGen ? "General" : "Production", phase: "Daily / General",
      title, assignee_name: assignee, assignee_email: email, status: "Not Started",
      priority: "Medium", due_date: el("q-d").value || null, est_hours: Number(el("q-hrs").value || 2), type,
    });
    if (error) return showToast("⚠️ " + error.message);
    if (assignee) await createNotification(assignee, email, "New Task Assigned", `${title} (${building})`, id);
    showToast("✅ Task added live!");
  };
  bindInline(c);
}

// ================= ADMIN: QC REVIEW QUEUE =================
function renderReviewQueue(c) {
  const queue = visibleTasks().filter((t) => t.status === "Ready for Review" || t.status === "Needs Revision");
  if (!queue.length) {
    c.innerHTML = `<div class="panel"><div class="empty-state">🎉 Review Queue is empty! No tasks waiting for QC approval.</div></div>`;
    return;
  }
  c.innerHTML = queue.map((t) => `
    <div class="action-card ${t.status === "Needs Revision" ? "overdue" : ""}">
      <div class="action-head">
        <div>
          <div class="action-title">${esc(t.title)}</div>
          <div style="font-size:12px;color:var(--text-muted)">${esc(t.project)} / <strong>${esc(t.building)}</strong> · Engineer: <strong>${esc(t.assignee_name || "—")}</strong> · Due: ${esc(t.due_date || "—")}</div>
          ${t.notes ? `<div style="margin-top:6px;font-size:12.5px;"><strong>Engineer Response:</strong> ${esc(t.notes)}</div>` : ""}
        </div>
        ${statusPill(t.status)}
      </div>
      <div class="inline-add" style="margin-top:10px;">
        <input type="text" id="rev-note-${t.id}" value="${esc(t.reviewer_notes || "")}" placeholder="Reviewer feedback / revision comments..." />
        <button class="btn-success" data-approve="${t.id}">✅ Approve</button>
        <button class="btn-warn" data-revise="${t.id}">↩️ Request Revision</button>
      </div>
    </div>`).join("");

  c.querySelectorAll("[data-approve]").forEach((btn) => (btn.onclick = async () => {
    const id = btn.dataset.approve;
    const note = el("rev-note-" + id).value.trim();
    await sb.from("tasks").update({ status: "Approved", reviewer_notes: note }).eq("id", id);
    const t = state.tasks.find((x) => x.id === id);
    if (t?.assignee_name) await createNotification(t.assignee_name, t.assignee_email, "Task Approved ✅", t.title, id);
    showToast("✅ Approved!");
  }));
  c.querySelectorAll("[data-revise]").forEach((btn) => (btn.onclick = async () => {
    const id = btn.dataset.revise;
    const note = el("rev-note-" + id).value.trim();
    await sb.from("tasks").update({ status: "Needs Revision", reviewer_notes: note }).eq("id", id);
    const t = state.tasks.find((x) => x.id === id);
    if (t?.assignee_name) await createNotification(t.assignee_name, t.assignee_email, "Revision Requested ↩️", `${t.title}: ${note}`, id);
    showToast("Returned for revision");
  }));
}

// ================= ADMIN: KANBAN =================
function renderKanban(c, tasks) {
  const cols = ["Not Started", "In Progress", "Blocked", "Ready for Review", "Needs Revision", "Completed"];
  c.innerHTML = `<div class="kanban">${cols.map((st) => {
    const col = tasks.filter((t) => t.status === st || (st === "Completed" && t.status === "Approved"));
    const cards = col.slice(0, 50).map((t) => {
      const sch = getSchedule(t);
      return `<div class="k-card ${t.type !== "checklist" ? "daily-card" : ""}" draggable="true" data-drag="${t.id}" data-edit="${t.id}">
        <div class="k-title">${esc(t.title)}</div>
        <div class="k-meta"><span class="pill pill-notstarted">${esc(t.building)}</span>${t.revision ? `<span class="pill pill-daily">${esc(t.revision)}</span>` : ""}${sch.code === "overdue" ? `<span class="pill pill-overdue">LATE</span>` : ""}</div>
        <div class="k-foot"><span>👤 ${esc(t.assignee_name || "—")}</span><span>${esc(t.due_date || "")}</span></div>
      </div>`;
    }).join("");
    return `<div class="kanban-col" data-drop="${st}"><div class="kanban-header"><span>${st}</span><span class="pill pill-notstarted">${col.length}</span></div>${cards}</div>`;
  }).join("")}</div>`;

  let dragId = null;
  c.querySelectorAll(".k-card").forEach((card) => {
    card.addEventListener("dragstart", (e) => { dragId = card.dataset.drag; e.dataTransfer.setData("text/plain", dragId); });
    card.addEventListener("click", () => openEdit(card.dataset.edit));
  });
  c.querySelectorAll(".kanban-col").forEach((col) => {
    col.addEventListener("dragover", (e) => { e.preventDefault(); col.classList.add("drag-over"); });
    col.addEventListener("dragleave", () => col.classList.remove("drag-over"));
    col.addEventListener("drop", async (e) => {
      e.preventDefault(); col.classList.remove("drag-over");
      const id = e.dataTransfer.getData("text/plain") || dragId;
      await sb.from("tasks").update({ status: col.dataset.drop }).eq("id", id);
      showToast("Moved to " + col.dataset.drop);
    });
  });
}

// ================= ADMIN: TABLE =================
function inlineAssignee(t) {
  return `<select data-ia="${t.id}"><option value="">Unassigned</option>${teamNames().map((p) => `<option value="${esc(p)}" ${t.assignee_name === p ? "selected" : ""}>${esc(p)}</option>`).join("")}</select>`;
}
function inlineStatus(t) {
  return `<select data-is="${t.id}">${STATUSES.map((s) => `<option value="${esc(s)}" ${t.status === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>`;
}

function renderTable(c, tasks) {
  const rows = tasks.map((t) => {
    const sch = getSchedule(t);
    return `<tr>
      <td>${t.type === "daily" ? `<span class="pill pill-daily">Daily</span>` : t.type === "general" ? `<span class="pill pill-general">General</span>` : esc(t.task_no || "")}</td>
      <td><strong>${esc(t.building)}</strong><div style="font-size:10.5px;color:var(--text-muted)">${esc(t.project)}</div></td>
      <td class="task-title-cell" data-edit="${t.id}">${esc(t.title)} ${t.revision ? `<span class="pill pill-notstarted">${esc(t.revision)}</span>` : ""} ${t.attachment_url ? `<a href="${esc(t.attachment_url)}" target="_blank" rel="noopener">📎</a>` : ""}${t.blocked_reason ? `<div style="font-size:11px;color:var(--danger)">⛔ ${esc(t.blocked_reason)}</div>` : ""}</td>
      <td>${inlineAssignee(t)}</td>
      <td>${inlineStatus(t)}</td>
      <td>${esc(t.est_hours || 0)}h</td>
      <td><input type="date" value="${esc(t.due_date || "")}" data-id="${t.id}" /></td>
      <td>${sch.label ? `<span class="pill pill-${sch.code === "overdue" ? "overdue" : sch.code === "soon" ? "soon" : sch.code === "completed" ? "completed" : sch.code === "blocked" ? "blocked" : "notstarted"}">${sch.label}</span>` : ""}</td>
      <td><button class="btn-ghost" style="padding:3px 7px;" data-comments="${t.id}">💬</button></td>
    </tr>`;
  }).join("");
  c.innerHTML = `<div style="margin-bottom:8px;font-size:12px;color:var(--text-muted)">Showing <strong>${tasks.length}</strong> tasks</div><div class="table-wrap"><table><thead><tr><th>#</th><th>Zone / Project</th><th>Task</th><th>Assigned</th><th>Status</th><th>Hrs</th><th>Due</th><th>Alert</th><th></th></tr></thead><tbody>${rows || `<tr><td colspan="9" class="empty-state">No matching tasks</td></tr>`}</tbody></table></div>`;
  bindInline(c);
}

// ================= ADMIN: CALENDAR & GANTT TIMELINE =================
function renderCalendarAndTimeline(c, tasks) {
  const y = calDate.getFullYear(), m = calDate.getMonth();
  const firstDay = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const monthLabel = calDate.toLocaleString("en-US", { month: "long", year: "numeric" });

  let cells = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((d) => `<div class="cal-head">${d}</div>`).join("");
  for (let i = 0; i < firstDay; i++) cells += `<div class="cal-cell" style="opacity:0.3"></div>`;
  for (let day = 1; day <= daysInMonth; day++) {
    const ds = `${y}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const dayTasks = tasks.filter((t) => t.due_date === ds && t.status !== "NA");
    const pills = dayTasks.slice(0, 3).map((t) => `<span class="cal-pill ${!isDone(t) && ds < TODAY ? "late" : ""}" data-edit="${t.id}" title="${esc(t.title)}">${esc(t.building)}: ${esc(t.title)}</span>`).join("");
    const more = dayTasks.length > 3 ? `<span style="font-size:10px;color:var(--text-muted)">+${dayTasks.length - 3} more</span>` : "";
    cells += `<div class="cal-cell ${ds === TODAY ? "today" : ""}"><div class="cal-day">${day}</div>${pills}${more}</div>`;
  }

  // Phase Gantt timeline
  const dated = tasks.filter((t) => t.due_date && t.status !== "NA");
  const minTs = dated.length ? Math.min(...dated.map((t) => new Date(t.due_date).getTime())) : Date.now();
  const maxTs = dated.length ? Math.max(...dated.map((t) => new Date(t.due_date).getTime())) : Date.now() + 86400000 * 30;
  const span = Math.max(86400000, maxTs - minTs);

  const ganttRows = state.phases.map((ph) => {
    const pt = dated.filter((t) => t.phase === ph);
    if (!pt.length) return "";
    const pMin = Math.min(...pt.map((t) => new Date(t.due_date).getTime()));
    const pMax = Math.max(...pt.map((t) => new Date(t.due_date).getTime()));
    const left = Math.max(0, Math.round(((pMin - minTs) / span) * 100));
    const width = Math.max(6, Math.round(((pMax - pMin) / span) * 100));
    const doneCount = pt.filter((t) => isDone(t)).length;
    const cls = doneCount === pt.length ? "done" : pt.some((t) => !isDone(t) && t.due_date < TODAY) ? "late" : "";
    return `<div class="gantt-row"><div style="font-size:12px;font-weight:600;">${esc(ph)} <small style="color:var(--text-muted)">(${doneCount}/${pt.length})</small></div><div class="gantt-track"><div class="gantt-bar ${cls}" style="left:${left}%;width:${Math.min(100 - left, width)}%;"></div></div></div>`;
  }).join("");

  c.innerHTML = `
    <div class="panel">
      <h3>
        <span>📅 Deadlines Calendar — ${monthLabel}</span>
        <span>
          <button class="btn-ghost" id="cal-prev">◀</button>
          <button class="btn-ghost" id="cal-today">Today</button>
          <button class="btn-ghost" id="cal-next">▶</button>
        </span>
      </h3>
      <div class="cal-grid">${cells}</div>
    </div>
    <div class="panel">
      <h3>📊 Phase Timeline (Gantt)</h3>
      ${ganttRows || `<div class="empty-state">No dated tasks</div>`}
    </div>`;

  el("cal-prev").onclick = () => { calDate.setMonth(calDate.getMonth() - 1); render(); };
  el("cal-next").onclick = () => { calDate.setMonth(calDate.getMonth() + 1); render(); };
  el("cal-today").onclick = () => { calDate = new Date(); render(); };
  c.querySelectorAll("[data-edit]").forEach((n) => (n.onclick = () => openEdit(n.dataset.edit)));
}

// ================= ADMIN: DELIVERABLES & REVISIONS =================
function renderDeliverables(c, tasks) {
  const list = tasks.filter((t) => t.revision || t.attachment_url || (t.phase || "").includes("Submissions"));
  const rows = list.map((t) => `<tr>
    <td><strong>${esc(t.building)}</strong></td>
    <td class="task-title-cell" data-edit="${t.id}">${esc(t.title)}</td>
    <td><input type="text" value="${esc(t.revision || "")}" placeholder="Rev 00" data-rev="${t.id}" style="width:90px;" /></td>
    <td>${statusPill(t.status)}</td>
    <td>${esc(t.due_date || "—")}</td>
    <td>${t.attachment_url ? `<a href="${esc(t.attachment_url)}" target="_blank" rel="noopener" style="color:var(--primary);font-weight:600;">📎 Open Deliverable</a>` : `<span style="color:var(--text-muted)">No link</span>`}</td>
  </tr>`).join("");

  c.innerHTML = `<div class="panel"><h3>📦 Deliverables &amp; Revision Tracker</h3><div class="table-wrap" style="box-shadow:none;"><table><thead><tr><th>Building</th><th>Deliverable / Submission</th><th>Revision</th><th>Status</th><th>Date</th><th>Link</th></tr></thead><tbody>${rows || `<tr><td colspan="6" class="empty-state">Add revision numbers (Rev 00, IFC) or links to any task to track them here.</td></tr>`}</tbody></table></div></div>`;
  c.querySelectorAll("[data-edit]").forEach((n) => (n.onclick = () => openEdit(n.dataset.edit)));
  c.querySelectorAll("[data-rev]").forEach((inp) => (inp.onchange = async () => {
    await sb.from("tasks").update({ revision: inp.value.trim() }).eq("id", inp.dataset.rev);
    showToast("Revision saved");
  }));
}

// ================= ADMIN: RECURRING RULES & AUDIT LOG =================
function renderAutomationAndAudit(c) {
  const recRows = state.recurring.map((r) => `<tr>
    <td><strong>${esc(r.title)}</strong></td>
    <td>${esc(r.project)} / ${esc(r.building)}</td>
    <td>${esc(r.assignee_name || "—")}</td>
    <td><span class="pill pill-daily">${esc(r.frequency)}</span></td>
    <td>${esc(r.last_generated_at || "Never")}</td>
    <td><button class="btn-ghost" style="color:var(--danger)" data-del-rec="${r.id}">Delete</button></td>
  </tr>`).join("");

  const logRows = state.auditLogs.map((l) => `<tr>
    <td style="font-size:11px;color:var(--text-muted);white-space:nowrap;">${esc(String(l.created_at || "").slice(0, 16).replace("T", " "))}</td>
    <td><strong>${esc(l.actor_name)}</strong></td>
    <td><span class="pill pill-notstarted">${esc(l.action)}</span></td>
    <td>${esc(l.task_title || "")}</td>
    <td style="font-size:11.5px;color:var(--text-muted)">${l.old_value ? `${esc(l.old_value)} → ` : ""}${esc(l.new_value || "")}</td>
  </tr>`).join("");

  c.innerHTML = `
    <div class="panel">
      <h3>
        <span>🔁 Recurring Tasks</span>
        <button class="btn-primary" id="btn-gen-recurring">⚡ Generate Due Tasks Now</button>
      </h3>
      <div class="table-wrap" style="box-shadow:none;margin-bottom:10px;">
        <table><thead><tr><th>Title</th><th>Zone</th><th>Assigned</th><th>Frequency</th><th>Last Generated</th><th></th></tr></thead><tbody>${recRows || `<tr><td colspan="6" class="empty-state">No recurring rules yet</td></tr>`}</tbody></table>
      </div>
      <div class="inline-add">
        <input type="text" id="rec-title" placeholder="e.g., Weekly Navisworks Clash Review" />
        <select id="rec-freq" style="max-width:120px;"><option value="daily">daily</option><option value="weekly" selected>weekly</option><option value="monthly">monthly</option></select>
        <select id="rec-assignee"><option value="">Unassigned</option>${teamNames().map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("")}</select>
        <button class="btn-primary" id="btn-add-rec">+ Add Rule</button>
      </div>
    </div>
    <div class="panel">
      <h3>📜 Audit Log (Who Changed What &amp; When)</h3>
      <div class="table-wrap" style="box-shadow:none;max-height:380px;">
        <table><thead><tr><th>Time</th><th>User</th><th>Action</th><th>Task</th><th>Change</th></tr></thead><tbody>${logRows || `<tr><td colspan="5" class="empty-state">No changes logged yet</td></tr>`}</tbody></table>
      </div>
    </div>`;

  el("btn-add-rec").onclick = async () => {
    const title = el("rec-title").value.trim();
    if (!title) return;
    const assignee = el("rec-assignee").value;
    await sb.from("recurring_rules").insert({
      title, frequency: el("rec-freq").value, assignee_name: assignee,
      assignee_email: findEmailForName(assignee), project: "General", building: "GENERAL",
    });
    showToast("✅ Recurring rule added");
    fetchAllData();
  };
  c.querySelectorAll("[data-del-rec]").forEach((b) => (b.onclick = async () => {
    await sb.from("recurring_rules").delete().eq("id", b.dataset.delRec);
    showToast("Rule deleted"); fetchAllData();
  }));
  el("btn-gen-recurring").onclick = async () => {
    let created = 0;
    for (const r of state.recurring.filter((x) => x.is_active)) {
      if (r.last_generated_at === TODAY) continue;
      const daysSince = r.last_generated_at ? (new Date(TODAY) - new Date(r.last_generated_at)) / 86400000 : 999;
      const need = r.frequency === "daily" ? daysSince >= 1 : r.frequency === "weekly" ? daysSince >= 7 : daysSince >= 28;
      if (need) {
        await sb.from("tasks").insert({
          id: "rec-" + r.id + "-" + Date.now(), project: r.project, building: r.building,
          track: "General", phase: "Daily / General", title: r.title, assignee_name: r.assignee_name,
          assignee_email: r.assignee_email, status: "Not Started", priority: r.priority,
          due_date: TODAY, est_hours: r.est_hours || 2, type: "general",
        });
        await sb.from("recurring_rules").update({ last_generated_at: TODAY }).eq("id", r.id);
        created++;
      }
    }
    showToast(created ? `✅ Generated ${created} recurring task(s)!` : "All recurring tasks are up to date");
    fetchAllData();
  };
}

// ================= ADMIN: SETTINGS (TEAM, TEMPLATES, ARCHIVE, TEAMS WEBHOOK) =================
function renderSettings(c) {
  const profRows = state.profiles.map((p) => `<tr>
    <td><input type="text" value="${esc(p.name)}" data-prof-name="${esc(p.id)}" style="width:100%;min-width:130px;" /></td>
    <td style="font-size:12px;color:var(--text-muted)">${esc(p.email)}</td>
    <td><select data-prof-role="${esc(p.id)}"><option value="member" ${p.role === "member" ? "selected" : ""}>member</option><option value="admin" ${p.role === "admin" ? "selected" : ""}>admin</option></select></td>
    <td><button class="btn-primary" style="padding:5px 10px;font-size:12px;" data-save-prof="${esc(p.id)}">Save</button></td>
  </tr>`).join("");

  const dirRows = state.directory.map((d) => `<tr>
    <td><strong>${esc(d.name)}</strong></td><td>${esc(d.email)}</td>
    <td><span class="pill pill-notstarted">${esc(d.role)}</span></td>
    <td><button class="btn-ghost" style="color:var(--danger)" data-del-dir="${esc(d.email)}">Remove</button></td>
  </tr>`).join("");

  const projRows = state.projects.map((p) => `<tr>
    <td><strong>${esc(p.name)}</strong></td>
    <td>${p.is_archived ? `<span class="pill pill-na">Archived</span>` : `<span class="pill pill-completed">Active</span>`}</td>
    <td><button class="btn-ghost" data-toggle-arch="${p.id}" data-arch-val="${!p.is_archived}">${p.is_archived ? "Restore" : "Archive"}</button></td>
  </tr>`).join("");

  c.innerHTML = `
    <div class="panel">
      <h3>
        <span>🏗️ Generate New Building from 71-Task HVAC Template</span>
        <label style="font-size:12px;font-weight:500;display:flex;align-items:center;gap:6px;">
          <input type="checkbox" id="chk-show-arch" ${showArchived ? "checked" : ""} /> Show Archived Projects
        </label>
      </h3>
      <div class="inline-add">
        <select id="tpl-project">${state.projects.filter((p) => !p.is_archived).map((p) => `<option value="${esc(p.name)}">${esc(p.name)}</option>`).join("")}</select>
        <input type="text" id="tpl-building" placeholder="New Building Name (e.g., TOWER A, VILLA 5)" />
        <button class="btn-primary" id="btn-gen-template">⚡ Create 71 Tasks</button>
      </div>
    </div>

    <div class="panel">
      <h3>💬 Microsoft Teams Webhook URL (Saved in Supabase)</h3>
      <div class="inline-add">
        <input type="text" id="set-webhook" value="${esc(state.teamsWebhook)}" placeholder="https://prod-xx.logic.azure.com/workflows/..." />
        <button class="btn-primary" id="btn-save-webhook">Save Webhook</button>
      </div>
    </div>

    <div class="panel">
      <h3>👥 Active Team Accounts</h3>
      <div class="table-wrap" style="box-shadow:none;"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr></thead><tbody>${profRows}</tbody></table></div>
    </div>

    <div class="panel">
      <h3>➕ Add New Team Member (Directory)</h3>
      <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px;">
        Add here, then create their password once in <a href="https://supabase.com/dashboard/project/hbiegykhbpsfwscbayvb/auth/users" target="_blank" rel="noopener" style="color:var(--primary);font-weight:600;">Supabase → Auth → Users</a> (check <strong>Auto Confirm User</strong>).
      </div>
      <div class="table-wrap" style="box-shadow:none;margin-bottom:10px;"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr></thead><tbody>${dirRows}</tbody></table></div>
      <div class="inline-add">
        <input type="text" id="new-dir-name" placeholder="Engineer name..." />
        <input type="email" id="new-dir-email" placeholder="email@company.com" />
        <select id="new-dir-role" style="max-width:120px;"><option value="member">member</option><option value="admin">admin</option></select>
        <button class="btn-primary" id="btn-add-dir">+ Add</button>
      </div>
    </div>

    <div class="settings-grid">
      <div class="panel">
        <h3>📁 Projects &amp; Archive</h3>
        <div class="table-wrap" style="box-shadow:none;margin-bottom:10px;"><table><thead><tr><th>Project</th><th>State</th><th></th></tr></thead><tbody>${projRows}</tbody></table></div>
        <div class="inline-add"><input type="text" id="new-p" placeholder="New project name..." /><button class="btn-primary" id="btn-add-p">Add</button></div>
      </div>
      <div class="panel">
        <h3>🏢 Buildings / Zones</h3>
        <div class="chip-list">${state.buildings.map((b) => `<span class="chip">${esc(b.name)}</span>`).join("")}</div>
        <div class="inline-add"><input type="text" id="new-b" placeholder="e.g., TOWER A" /><button class="btn-primary" id="btn-add-b">Add</button></div>
      </div>
    </div>`;

  el("chk-show-arch").onchange = (e) => { showArchived = e.target.checked; render(); };

  el("btn-gen-template").onclick = async () => {
    const project = el("tpl-project").value;
    const building = el("tpl-building").value.trim().toUpperCase();
    if (!building) return showToast("⚠️ Enter building name");
    const { error: be } = await sb.from("buildings").upsert({ name: building, project_name: project }, { onConflict: "name" });
    if (be) return showToast("⚠️ " + be.message);
    const stamp = Date.now();
    const rows = HVAC_TEMPLATE_TASKS.map((item, idx) => ({
      id: `tpl-${building.replace(/\W+/g, "")}-${stamp}-${idx + 1}`,
      task_no: idx + 1, project, building, track: item[0], phase: item[1], title: item[2],
      assignee_name: "", assignee_email: "", status: "Not Started", priority: "Medium",
      est_hours: 4, type: "checklist",
    }));
    const { error } = await sb.from("tasks").insert(rows);
    if (error) showToast("⚠️ " + error.message);
    else { showToast(`✅ Created 71 HVAC tasks for ${building}!`); fetchAllData(); }
  };

  el("btn-save-webhook").onclick = async () => {
    const val = el("set-webhook").value.trim();
    await sb.from("app_settings").upsert({ key: "teams_webhook", value: val });
    state.teamsWebhook = val; showToast("✅ Teams webhook saved");
  };

  c.querySelectorAll("[data-save-prof]").forEach((btn) => (btn.onclick = async () => {
    const id = btn.dataset.saveProf;
    const name = c.querySelector(`[data-prof-name="${CSS.escape(id)}"]`).value.trim();
    const role = c.querySelector(`[data-prof-role="${CSS.escape(id)}"]`).value;
    await sb.from("profiles").update({ name, role }).eq("id", id);
    showToast("✅ Updated!"); fetchAllData();
  }));
  c.querySelectorAll("[data-del-dir]").forEach((btn) => (btn.onclick = async () => {
    await sb.from("team_directory").delete().eq("email", btn.dataset.delDir);
    showToast("Removed"); fetchAllData();
  }));
  el("btn-add-dir").onclick = async () => {
    const name = el("new-dir-name").value.trim();
    const email = el("new-dir-email").value.trim().toLowerCase();
    const role = el("new-dir-role").value;
    if (!name || !email.includes("@")) return showToast("⚠️ Valid name & email required");
    await sb.from("team_directory").upsert({ email, name, role });
    await sb.from("tasks").update({ assignee_email: email }).eq("assignee_name", name);
    showToast(`✅ Added ${name}!`); fetchAllData();
  };
  c.querySelectorAll("[data-toggle-arch]").forEach((btn) => (btn.onclick = async () => {
    await sb.from("projects").update({ is_archived: btn.dataset.archVal === "true" }).eq("id", btn.dataset.toggleArch);
    showToast("Project updated"); fetchAllData();
  }));
  el("btn-add-p").onclick = async () => {
    const val = el("new-p").value.trim(); if (!val) return;
    await sb.from("projects").insert({ name: val, is_archived: false });
    showToast("Added " + val); fetchAllData();
  };
  el("btn-add-b").onclick = async () => {
    const val = el("new-b").value.trim().toUpperCase(); if (!val) return;
    await sb.from("buildings").insert({ name: val, project_name: state.projects[0]?.name || "Master HVAC Project" });
    showToast("Added " + val); fetchAllData();
  };
}

// ================= COMMENTS THREAD =================
async function openComments(taskId) {
  activeCommentsTaskId = taskId;
  const t = state.tasks.find((x) => x.id === taskId);
  el("comments-title").textContent = `💬 ${t ? t.title : "Comments"}`;
  el("comments-modal").classList.remove("hidden");
  await loadComments(taskId);
}

async function loadComments(taskId) {
  const { data } = await sb.from("task_comments").select("*").eq("task_id", taskId).order("created_at", { ascending: true });
  const list = el("comments-list");
  list.innerHTML = (data && data.length)
    ? data.map((cm) => `<div class="comment-item"><div class="comment-meta"><strong>${esc(cm.author_name)}</strong><span>${esc(String(cm.created_at || "").slice(0, 16).replace("T", " "))}</span></div><div>${esc(cm.body)}</div></div>`).join("")
    : `<div class="empty-state" style="padding:18px">No comments yet — start the discussion!</div>`;
  list.scrollTop = list.scrollHeight;
}

el("comment-form").onsubmit = async (e) => {
  e.preventDefault();
  const body = el("comment-input").value.trim();
  if (!body || !activeCommentsTaskId) return;
  el("comment-input").value = "";
  await sb.from("task_comments").insert({
    task_id: activeCommentsTaskId, author_id: currentUser.id, author_name: currentUser.name, body,
  });
  const t = state.tasks.find((x) => x.id === activeCommentsTaskId);
  if (t) {
    if (currentUser.role === "admin" && t.assignee_name) {
      await createNotification(t.assignee_name, t.assignee_email, `Comment from ${currentUser.name}`, body.slice(0, 80), t.id);
    } else if (currentUser.role !== "admin") {
      await createNotification("Eslam Eissa", "engeslamessa11@gmail.com", `Comment from ${currentUser.name}`, body.slice(0, 80), t.id);
    }
  }
  await loadComments(activeCommentsTaskId);
};
el("btn-close-comments").onclick = () => { activeCommentsTaskId = null; el("comments-modal").classList.add("hidden"); };

// ================= INLINE EDIT & MODAL =================
function bindInline(c) {
  c.querySelectorAll("[data-edit]").forEach((n) => (n.onclick = () => openEdit(n.dataset.edit)));
  c.querySelectorAll("[data-comments]").forEach((n) => (n.onclick = () => openComments(n.dataset.comments)));
  c.querySelectorAll("[data-is]").forEach((sel) => (sel.onchange = async () => {
    await sb.from("tasks").update({ status: sel.value }).eq("id", sel.dataset.is);
    showToast("Status updated");
  }));
  c.querySelectorAll("[data-ia]").forEach((sel) => (sel.onchange = async () => {
    const assignee = sel.value, email = findEmailForName(assignee);
    await sb.from("tasks").update({ assignee_name: assignee, assignee_email: email }).eq("id", sel.dataset.ia);
    if (assignee) {
      const t = state.tasks.find((x) => x.id === sel.dataset.ia);
      await createNotification(assignee, email, "Task Assigned to You", t ? t.title : "", sel.dataset.ia);
    }
    showToast("Assignee updated");
  }));
  c.querySelectorAll("input[data-id]").forEach((inp) => (inp.onchange = async () => {
    await sb.from("tasks").update({ due_date: inp.value || null }).eq("id", inp.dataset.id);
    showToast("Deadline updated");
  }));
}

function openNew() {
  populateAdminDropdowns();
  el("modal-title").textContent = "Add Task";
  el("f-id").value = ""; el("f-title").value = ""; el("f-due").value = TODAY;
  el("f-status").value = "Not Started"; el("f-priority").value = "Medium";
  el("f-track").value = "Production"; el("f-type").value = "daily";
  el("f-phase").value = "Daily / General"; el("f-hours").value = 2;
  el("f-rev").value = ""; el("f-url").value = ""; el("f-blocked").value = "";
  el("f-notes").value = ""; el("f-review-notes").value = "";
  el("btn-delete-task").classList.add("hidden");
  el("btn-open-comments").classList.add("hidden");
  el("task-modal").classList.remove("hidden");
}

function openEdit(id) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) return;
  populateAdminDropdowns();
  el("modal-title").textContent = "Edit Task";
  el("f-id").value = t.id; el("f-title").value = t.title || "";
  el("f-project").value = t.project || "";
  el("f-building").value = t.building || "";
  el("f-assignee").value = t.assignee_name || "";
  el("f-due").value = t.due_date || "";
  el("f-track").value = t.track || "Production";
  el("f-status").value = t.status || "Not Started";
  el("f-phase").value = t.phase || "Daily / General";
  el("f-priority").value = t.priority || "Medium";
  el("f-type").value = t.type || "checklist";
  el("f-hours").value = t.est_hours ?? 4;
  el("f-rev").value = t.revision || "";
  el("f-url").value = t.attachment_url || "";
  el("f-blocked").value = t.blocked_reason || "";
  el("f-notes").value = t.notes || "";
  el("f-review-notes").value = t.reviewer_notes || "";
  el("btn-delete-task").classList.remove("hidden");
  el("btn-open-comments").classList.remove("hidden");
  el("btn-open-comments").onclick = () => openComments(id);
  el("task-modal").classList.remove("hidden");
}

el("task-form").onsubmit = async (e) => {
  e.preventDefault();
  const id = el("f-id").value;
  const assignee = el("f-assignee").value;
  const email = findEmailForName(assignee);
  const type = el("f-type").value;
  const payload = {
    title: el("f-title").value.trim(),
    project: type === "general" ? "General" : el("f-project").value,
    building: type === "general" ? "GENERAL" : el("f-building").value,
    assignee_name: assignee, assignee_email: email,
    due_date: el("f-due").value || null,
    track: el("f-track").value, status: el("f-status").value,
    phase: el("f-phase").value, priority: el("f-priority").value, type,
    est_hours: Number(el("f-hours").value || 0),
    revision: el("f-rev").value.trim(),
    attachment_url: el("f-url").value.trim(),
    blocked_reason: el("f-blocked").value.trim(),
    notes: el("f-notes").value.trim(),
    reviewer_notes: el("f-review-notes").value.trim(),
  };
  el("task-modal").classList.add("hidden");
  if (id) {
    const { error } = await sb.from("tasks").update(payload).eq("id", id);
    if (error) showToast("⚠️ " + error.message); else showToast("✅ Task updated");
  } else {
    const newId = "d-" + Date.now();
    const { error } = await sb.from("tasks").insert({ id: newId, ...payload });
    if (error) showToast("⚠️ " + error.message);
    else {
      if (assignee) await createNotification(assignee, email, "New Task Assigned", payload.title, newId);
      showToast("✅ Task created live!");
    }
  }
};

el("btn-delete-task").onclick = async () => {
  const id = el("f-id").value; if (!id) return;
  el("task-modal").classList.add("hidden");
  await sb.from("tasks").delete().eq("id", id);
  showToast("Task deleted");
};

function exportExcel() {
  const rows = state.tasks.map((t) => ({
    ID: t.id, Project: t.project, Building: t.building, Track: t.track, Phase: t.phase,
    Title: t.title, AssignedTo: t.assignee_name, Status: t.status, Priority: t.priority,
    EstHours: t.est_hours, Revision: t.revision, DueDate: t.due_date, CompletedAt: t.completed_at,
    BlockedReason: t.blocked_reason, Notes: t.notes, ReviewerNotes: t.reviewer_notes, Type: t.type,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Tasks");
  XLSX.writeFile(wb, `HVAC_Tasks_${TODAY}.xlsx`);
  showToast("✅ Excel exported!");
}

// ================= TOPBAR & AUTH EVENTS =================
el("btn-new-task").onclick = openNew;
el("btn-close-modal").onclick = () => el("task-modal").classList.add("hidden");
el("btn-cancel-modal").onclick = () => el("task-modal").classList.add("hidden");
el("btn-export-excel").onclick = exportExcel;
el("btn-print-report").onclick = () => { switchView("overview"); setTimeout(() => window.print(), 200); };
el("btn-theme").onclick = () => { isDark = !isDark; localStorage.setItem("hvac_dark", isDark ? "1" : "0"); applyThemeAndLang(); };
el("btn-lang").onclick = () => { lang = lang === "ar" ? "en" : "ar"; localStorage.setItem("hvac_lang", lang); applyThemeAndLang(); render(); };
el("btn-notif").onclick = () => el("notif-dropdown").classList.toggle("hidden");
el("btn-notif-read-all").onclick = async () => {
  const ids = state.notifications.filter((n) => !n.is_read).map((n) => n.id);
  if (ids.length) await sb.from("notifications").update({ is_read: true }).in("id", ids);
  fetchAllData();
};

["search-input","filter-project","filter-building","filter-assignee","filter-status","filter-type"].forEach((id) => {
  el(id).addEventListener("input", render);
  el(id).addEventListener("change", render);
});
el("btn-clear-filters").onclick = () => {
  el("search-input").value = ""; activeChip = "";
  document.querySelectorAll(".qchip").forEach((b) => b.classList.remove("active"));
  ["filter-project","filter-building","filter-assignee","filter-status","filter-type"].forEach((id) => (el(id).value = ""));
  render();
};
document.querySelectorAll(".qchip").forEach((chip) => (chip.onclick = () => {
  const v = chip.dataset.chip;
  activeChip = activeChip === v ? "" : v;
  document.querySelectorAll(".qchip").forEach((b) => b.classList.toggle("active", b.dataset.chip === activeChip));
  render();
}));

el("btn-logout").onclick = async () => {
  if (realtimeChannel) sb.removeChannel(realtimeChannel);
  await sb.auth.signOut();
  currentUser = null;
  el("app-shell").classList.add("hidden");
  el("login-screen").classList.remove("hidden");
};

async function startSession(session) {
  const user = session.user;
  const { data: prof } = await sb.from("profiles").select("*").eq("id", user.id).maybeSingle();
  currentUser = prof || { id: user.id, email: user.email, name: user.user_metadata?.name || user.email.split("@")[0], role: "member" };
  el("login-screen").classList.add("hidden");
  el("app-shell").classList.remove("hidden");
  buildNav();
  await fetchAllData();
  subscribeRealtime();
}

el("login-form").onsubmit = async (e) => {
  e.preventDefault(); if (!sb) return;
  el("login-error").classList.add("hidden");
  const btn = el("btn-login-submit"); btn.disabled = true; btn.textContent = "Signing in...";
  try {
    const { data, error } = await sb.auth.signInWithPassword({
      email: el("login-email").value.trim(),
      password: el("login-password").value,
    });
    if (error) { el("login-error").textContent = error.message; el("login-error").classList.remove("hidden"); return; }
    await startSession(data.session);
  } finally { btn.disabled = false; btn.textContent = "Sign In"; }
};

applyThemeAndLang();
(async () => {
  if (!isConfigured) {
    el("config-warn").classList.remove("hidden");
    el("btn-login-submit").disabled = true;
    return;
  }
  const { data } = await sb.auth.getSession();
  if (data && data.session) await startSession(data.session);
})();
