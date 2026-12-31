// HVAC Task Hub PRO v2 — Teams/Lead/Member/Admin + Project/Building Switcher + All 20+20 Features
const cfg = window.HVAC_CONFIG || {};
const isConfigured = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_URL.includes("YOUR_PROJECT_ID");
const sb = isConfigured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
const TODAY = new Date().toISOString().slice(0, 10);

const STATUSES = ["Not Started", "In Progress", "Blocked", "Ready for Review", "Needs Revision", "Approved", "Completed", "NA"];
const MEMBER_STATUSES = ["Not Started", "In Progress", "Blocked", "Ready for Review"];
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
  tasks: [], profiles: [], directory: [], teams: [],
  projects: [], buildings: [], phases: [],
  notifications: [], auditLogs: [], recurring: [], templates: [],
  privateNotes: {}, teamsWebhook: "",
};
let selectedTemplateName = "HVAC Standard";
let lastCheckedIdx = null;

let currentView = "overview";
let activeProject = ""; // Workspace switcher
let activeBuilding = "";
let activeChip = "";
let memberTab = "active";
let memberMode = "cards"; // cards | compact
let memberSort = "due"; // due | priority | building
let memberPrioFilter = "";
let selectedIds = new Set();
let selectedReviewIds = new Set();
let activeCommentsTaskId = null;
let showArchived = false;
let deepLinkTaskId = new URLSearchParams(window.location.search).get("task") || sessionStorage.getItem("hvac_deeplink") || "";
if (deepLinkTaskId) sessionStorage.setItem("hvac_deeplink", deepLinkTaskId);
let lang = localStorage.getItem("hvac_lang") || "en";
let isDark = localStorage.getItem("hvac_dark") === "1";
let calDate = new Date();
let realtimeChannel = null;

const el = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const isAdmin = () => currentUser && currentUser.role === "admin";
const isLead = () => currentUser && currentUser.role === "lead";
const isManager = () => isAdmin() || isLead();
const isDone = (t) => DONE_STATUSES.includes(t.status);

function showToast(msg) {
  const t = el("toast"); t.textContent = msg; t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2600);
}

function addDays(dateStr, days) {
  const d = dateStr ? new Date(dateStr) : new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function applyThemeAndLang() {
  document.body.classList.toggle("dark", isDark);
  el("btn-theme").textContent = isDark ? "☀️" : "🌙";
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.documentElement.lang = lang;
  el("btn-lang").textContent = lang === "ar" ? "EN" : "AR";
}

function pillCls(s) { return "pill-" + String(s || "Not Started").toLowerCase().replace(/[^a-z]/g, ""); }
function statusPill(s) { return `<span class="pill ${pillCls(s)}">${esc(s)}</span>`; }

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

function workspaceTasks() {
  const arch = archivedProjectNames();
  return state.tasks.filter((t) => {
    if (!showArchived && arch.has(t.project)) return false;
    if (activeProject && t.project !== activeProject) return false;
    if (activeBuilding && t.building !== activeBuilding) return false;
    return true;
  });
}

function teamNames() {
  const set = new Set();
  if (isLead()) {
    // Lead sees only their own team members
    state.profiles.filter((p) => p.team_id && p.team_id === currentUser.team_id).forEach((p) => set.add(p.name));
    state.tasks.forEach((t) => { if (t.assignee_name) set.add(t.assignee_name); });
    return Array.from(set).sort();
  }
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

function findTeamsEmailForName(name) {
  const k = String(name || "").toLowerCase();
  const p = state.profiles.find((x) => x.name.toLowerCase() === k);
  if (p) return (p.teams_email && p.teams_email.includes("@")) ? p.teams_email : p.email;
  const d = state.directory.find((x) => x.name.toLowerCase() === k);
  return d ? d.email : "";
}

async function createNotification(recipientName, recipientEmail, title, body, taskId, extraTeams) {
  try {
    await sb.from("notifications").insert({
      recipient_name: recipientName || "", recipient_email: recipientEmail || "",
      title, body: body || "", task_id: taskId || null,
    });
  } catch (e) {}
  // Prefer dedicated Teams Email (e.g. @Hesco.es) over login email
  const teamsTarget = findTeamsEmailForName(recipientName) || recipientEmail;
  if (teamsTarget && teamsTarget.includes("@")) {
    const t = taskId ? state.tasks.find((x) => x.id === taskId) : null;
    pushTeamsEvent({
      recipientEmail: teamsTarget,
      recipientName: recipientName || "",
      event: title,
      title: (extraTeams && extraTeams.title) || t?.title || body || title,
      project: (extraTeams && extraTeams.project) || t?.project || "",
      building: (extraTeams && extraTeams.building) || t?.building || "",
      status: (extraTeams && extraTeams.status) || t?.status || "",
      priority: (extraTeams && extraTeams.priority) || t?.priority || "Medium",
      dueDate: (extraTeams && extraTeams.dueDate) || t?.due_date || "",
      notes: (extraTeams && extraTeams.notes) || body || "",
      actorName: currentUser?.name || "HVAC Task Hub",
      url: taskId
        ? `https://eslameissa11.github.io/hvac-task-hub/?task=${encodeURIComponent(taskId)}`
        : "https://eslameissa11.github.io/hvac-task-hub/",
    });
  }
}

async function pushTeamsEvent(payload) {
  try {
    const { data } = await sb.functions.invoke("notify-teams", { body: payload });
    return data || { sent: false };
  } catch (e) {
    return { sent: false, reason: String(e) };
  }
}

// ================= DATA LOADING =================
async function fetchAllData() {
  const reqs = [
    sb.from("tasks").select("*").order("created_at", { ascending: false }),
    sb.from("projects").select("*").order("name"),
    sb.from("buildings").select("*").order("name"),
    sb.from("phases").select("*").order("sort_order"),
    sb.from("profiles").select("*").order("name"),
    sb.from("teams").select("*").order("name"),
    sb.from("notifications").select("*").order("created_at", { ascending: false }).limit(30),
  ];
  if (isAdmin()) {
    reqs.push(sb.from("team_directory").select("*").order("name"));
    reqs.push(sb.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(80));
    reqs.push(sb.from("recurring_rules").select("*").order("id", { ascending: false }));
    reqs.push(sb.from("app_settings").select("*").eq("key", "teams_webhook").maybeSingle());
    reqs.push(sb.from("task_private_notes").select("*"));
    reqs.push(sb.from("task_templates").select("*").order("template_name").order("sort_order").order("id"));
  }
  const res = await Promise.all(reqs);
  state.tasks = res[0].data || [];
  state.projects = res[1].data || [];
  state.buildings = res[2].data || [];
  state.phases = (res[3].data || []).map((p) => p.name);
  state.profiles = res[4].data || [];
  state.teams = res[5].data || [];
  state.notifications = res[6].data || [];
  if (isAdmin()) {
    state.directory = res[7]?.data || [];
    state.auditLogs = res[8]?.data || [];
    state.recurring = res[9]?.data || [];
    state.teamsWebhook = res[10]?.data?.value || "";
    state.privateNotes = {};
    (res[11]?.data || []).forEach((n) => { state.privateNotes[n.task_id] = n.note; });
    state.templates = res[12]?.data || [];
    const tplNames = Array.from(new Set(state.templates.map((t) => t.template_name)));
    if (tplNames.length && !tplNames.includes(selectedTemplateName)) selectedTemplateName = tplNames[0];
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
    ? state.notifications.map((n) => `<div class="notif-item ${n.is_read ? "" : "unread"}" data-nid="${n.id}" data-ntask="${esc(n.task_id || "")}"><div><strong>${esc(n.title)}</strong></div><div style="color:var(--text-muted)">${esc(n.body)}</div><div class="time">${esc(String(n.created_at || "").slice(0, 16).replace("T", " "))}</div></div>`).join("")
    : `<div class="empty-state" style="padding:18px">No notifications</div>`;
  el("notif-list").querySelectorAll("[data-nid]").forEach((node) => {
    node.onclick = async () => {
      await sb.from("notifications").update({ is_read: true }).eq("id", node.dataset.nid);
      el("notif-dropdown").classList.add("hidden");
      if (node.dataset.ntask && isManager()) openEdit(node.dataset.ntask);
      fetchAllData();
    };
  });
}

function subscribeRealtime() {
  if (realtimeChannel) sb.removeChannel(realtimeChannel);
  realtimeChannel = sb
    .channel("hub-v2-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, () => fetchAllData())
    .on("postgres_changes", { event: "*", schema: "public", table: "teams" }, () => fetchAllData())
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, () => fetchAllData())
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "task_comments" }, (payload) => {
      if (activeCommentsTaskId && payload.new.task_id === activeCommentsTaskId) loadComments(activeCommentsTaskId);
    })
    .subscribe();
}

// ================= PROJECT / BUILDING SWITCHER =================
function renderWorkspaceSwitcher() {
  const sw = el("workspace-switcher");
  if (!isManager() && currentView === "my-password") { sw.classList.add("hidden"); return; }
  sw.classList.remove("hidden");

  const projects = state.projects.filter((p) => showArchived || !p.is_archived).map((p) => p.name);
  const availProjects = isManager() ? projects : Array.from(new Set(state.tasks.map((t) => t.project).filter(Boolean))).sort();

  el("project-pills").innerHTML = `<span class="sw-label">Project:</span>` +
    `<button class="sw-pill ${!activeProject ? "active" : ""}" data-sw-proj="">All</button>` +
    availProjects.map((p) => `<button class="sw-pill ${activeProject === p ? "active" : ""}" data-sw-proj="${esc(p)}">${p === "General" ? "🌐 " : "📁 "}${esc(p)}</button>`).join("");

  const bSet = new Set();
  state.tasks.filter((t) => !activeProject || t.project === activeProject).forEach((t) => { if (t.building) bSet.add(t.building); });
  if (isAdmin()) state.buildings.filter((b) => !activeProject || b.project_name === activeProject).forEach((b) => bSet.add(b.name));
  const bList = Array.from(bSet).sort();

  el("building-pills").innerHTML = `<span class="sw-label">Building:</span>` +
    `<button class="sw-pill ${!activeBuilding ? "b-active" : ""}" data-sw-b="">All</button>` +
    bList.map((b) => `<button class="sw-pill ${activeBuilding === b ? "b-active" : ""}" data-sw-b="${esc(b)}">${b === "GENERAL" ? "🌐 " : "🏢 "}${esc(b)}</button>`).join("");

  el("project-pills").querySelectorAll("[data-sw-proj]").forEach((btn) => (btn.onclick = () => {
    activeProject = btn.dataset.swProj;
    activeBuilding = "";
    render();
  }));
  el("building-pills").querySelectorAll("[data-sw-b]").forEach((btn) => (btn.onclick = () => {
    activeBuilding = btn.dataset.swB;
    render();
  }));
}

// ================= NAVIGATION =================
function buildNav() {
  const nav = el("sidebar-nav");
  if (isAdmin() || isLead()) {
    el("role-sub").textContent = isAdmin() ? "Admin Console" : "Team Lead Console";
    el("btn-new-task").classList.remove("hidden");
    el("btn-export-excel").classList.toggle("hidden", !isAdmin());
    el("btn-print-report").classList.toggle("hidden", !isAdmin());
    nav.innerHTML = `
      <button class="nav-item active" data-view="overview">📊 Overview &amp; Radar</button>
      <button class="nav-item" data-view="queue">🏁 Queue &amp; Timers <span class="nav-badge danger" id="badge-ext">0</span></button>
      <button class="nav-item" data-view="daily">⚡ Daily &amp; General <span class="nav-badge" id="badge-daily">0</span></button>
      <button class="nav-item" data-view="review">👀 Review Queue <span class="nav-badge danger" id="badge-review">0</span></button>
      <button class="nav-item" data-view="matrix">🧩 Phase Matrix</button>
      <button class="nav-item" data-view="kanban">🗂️ Kanban Board</button>
      <button class="nav-item" data-view="table">📋 All Tasks <span class="nav-badge muted" id="badge-all">0</span></button>
      <button class="nav-item" data-view="calendar">📅 Calendar &amp; Gantt</button>
      <button class="nav-item" data-view="deliverables">📦 Deliverables</button>
      <button class="nav-item" data-action="tv">📺 TV Standup Mode</button>
      ${isAdmin() ? `<button class="nav-item" data-view="automation">🔁 Recurring &amp; Audit</button>
      <button class="nav-item" data-view="settings">⚙️ Teams, Projects &amp; Setup</button>` : `<button class="nav-item" data-view="my-actions">✅ My Personal Tasks</button><button class="nav-item" data-view="my-password">🔑 Change Password</button>`}`;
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
  nav.querySelectorAll(".nav-item").forEach((b) => {
    b.onclick = () => {
      if (b.dataset.action === "tv") { if (window.openTvMode) window.openTvMode(); return; }
      switchView(b.dataset.view);
    };
  });
}

function switchView(v) {
  currentView = v;
  document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === v));
  render();
}

function render() {
  el("today-label").textContent = "Today: " + TODAY;
  const teamObj = state.teams.find((tm) => tm.id === currentUser.team_id);
  el("user-label").textContent = `${currentUser.name} (${currentUser.role}${teamObj ? " · " + teamObj.name : ""})`;
  renderWorkspaceSwitcher();

  const c = el("view-container");
  if (currentView === "my-password") {
    el("filters-bar").classList.add("hidden");
    el("view-title").textContent = "Change Password";
    return renderPasswordOnly(c);
  }
  if (!isManager() || currentView === "my-actions") {
    el("filters-bar").classList.add("hidden");
    const bm = el("badge-my");
    if (bm) bm.textContent = workspaceTasks().filter((t) => !isDone(t) && t.status !== "NA").length;
    el("view-title").textContent = lang === "ar" ? "مهامي المطلوبة" : "My Assigned Actions";
    return renderMemberActions(c);
  }

  populateAdminDropdowns();
  const titles = {
    overview: "Overview & At-Risk Radar",
    queue: "Queue & Timers",
    daily: "Daily & General Tasks",
    review: "QC Review Queue",
    matrix: "Cross-Building Phase Matrix",
    kanban: "Kanban Board",
    table: "All Tasks (Bulk Actions)",
    calendar: "Calendar & Timeline",
    deliverables: "Deliverables & Revisions",
    automation: "Recurring Rules & Audit Log",
    settings: "Teams, Projects & Templates",
  };
  el("view-title").textContent = titles[currentView] || "Overview";
  el("filters-bar").classList.toggle("hidden", ["settings", "automation"].includes(currentView));
  const tasks = getFilteredAdmin();
  if (currentView === "overview") return renderOverview(c, tasks);
  if (currentView === "queue") return window.renderQueueAndTimers ? window.renderQueueAndTimers(c, tasks) : null;
  if (currentView === "daily") return renderDaily(c, tasks);
  if (currentView === "review") return renderReviewQueue(c, tasks);
  if (currentView === "matrix") return renderMatrix(c, tasks);
  if (currentView === "kanban") return renderKanban(c, tasks);
  if (currentView === "table") return renderTable(c, tasks);
  if (currentView === "calendar") return renderCalendarAndTimeline(c, tasks);
  if (currentView === "deliverables") return renderDeliverables(c, tasks);
  if (currentView === "automation") return renderAutomationAndAudit(c);
  if (currentView === "settings") return renderSettings(c);
}

// ================= MEMBER PORTAL (ALL 10 IDEAS!) =================
function renderMemberActions(c) {
  const q = el("search-input").value.trim().toLowerCase();
  const myAll = workspaceTasks().filter((t) => {
    if (isManager()) return String(t.assignee_name || "").toLowerCase() === currentUser.name.toLowerCase();
    return true;
  }).filter((t) => t.status !== "NA");

  const filtered = myAll.filter((t) => {
    if (memberPrioFilter && t.priority !== memberPrioFilter) return false;
    if (q && !`${t.title} ${t.project} ${t.building} ${t.notes} ${t.phase}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const active = filtered.filter((t) => !isDone(t) && t.status !== "Ready for Review");
  const overdue = filtered.filter((t) => !isDone(t) && t.due_date && t.due_date < TODAY);
  const dueToday = filtered.filter((t) => !isDone(t) && t.due_date === TODAY);
  const needsRev = filtered.filter((t) => t.status === "Needs Revision");
  const review = filtered.filter((t) => t.status === "Ready for Review");
  const done = filtered.filter((t) => isDone(t));
  const focusList = myAll.filter((t) => t.is_focus_today && !isDone(t));

  // Weekly Score
  const weekAgo = addDays(TODAY, -7);
  const doneThisWeek = myAll.filter((t) => isDone(t) && (t.completed_at || "").slice(0, 10) >= weekAgo).length;
  const otDone = done.filter((t) => !t.due_date || !t.completed_at || t.completed_at.slice(0, 10) <= t.due_date).length;
  const onTimePct = done.length ? Math.round((otDone / done.length) * 100) : 100;

  const prioRank = { High: 1, Medium: 2, Low: 3 };
  const sorter = (a, b) => {
    if (memberSort === "priority") return (prioRank[a.priority] || 2) - (prioRank[b.priority] || 2);
    if (memberSort === "building") return (a.building || "").localeCompare(b.building || "");
    return (a.due_date || "9999").localeCompare(b.due_date || "9999");
  };

  const tabMap = { active, overdue, review, done };
  const shown = [...(tabMap[memberTab] || active)].sort(sorter);

  // Compact Table Mode for heavy workloads (e.g. 144 tasks!)
  const renderCompact = () => `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Zone</th><th>Task</th><th>Priority</th><th>Due</th><th>Status</th><th>Actual Hrs</th><th>Quick</th></tr></thead>
        <tbody>${shown.map((t) => {
          const sch = getSchedule(t);
          return `<tr>
            <td><strong>${esc(t.building)}</strong><div style="font-size:10px;color:var(--text-muted)">${esc(t.project)}</div></td>
            <td><strong>${esc(t.title)}</strong>${t.reviewer_notes ? `<div style="font-size:11px;color:var(--danger)">↩️ ${esc(t.reviewer_notes)}</div>` : ""}</td>
            <td><span class="pill pill-${(t.priority || "Medium").toLowerCase()}">${esc(t.priority || "Medium")}</span></td>
            <td>${esc(t.due_date || "—")} ${sch.code === "overdue" ? `<span class="pill pill-overdue">LATE</span>` : ""}</td>
            <td>${statusPill(t.status)}</td>
            <td><input type="number" step="0.5" min="0" value="${esc(t.actual_hours || 0)}" data-m-hrs="${t.id}" style="width:60px;" /></td>
            <td style="white-space:nowrap;">
              <button class="qact primary" data-qstat="In Progress" data-qid="${t.id}" title="Start">▶️</button>
              <button class="qact ok" data-qstat="Ready for Review" data-qid="${t.id}" title="Mark Done (Send for Grant)">📤</button>
              <button class="qact" data-comments="${t.id}">💬</button>
            </td>
          </tr>`;
        }).join("")}</tbody>
      </table>
    </div>`;

  // Grouped Cards Mode with Progress Bars + Subtasks + Time Spent + Deliverable Link
  const renderCard = (t) => {
    const sch = getSchedule(t);
    const cls = sch.code === "overdue" ? "overdue" : t.status === "Blocked" ? "blocked" : (t.type === "daily" || t.type === "general") ? "daily" : "";
    const subs = Array.isArray(t.subtasks) ? t.subtasks : [];
    return `
      <div class="action-card ${cls}" id="task-card-${esc(t.id)}">
        <div class="action-head">
          <div style="display:flex;align-items:flex-start;gap:6px;">
            <button class="star-btn" data-toggle-focus="${t.id}" title="Focus Today (max 3)">${t.is_focus_today ? "⭐" : "☆"}</button>
            <div>
              <div class="action-title">${t.type === "daily" ? "⚡ " : t.type === "general" ? "🌐 " : ""}${esc(t.title)} ${t.revision ? `<span class="pill pill-notstarted">${esc(t.revision)}</span>` : ""}</div>
              <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">
                ${esc(t.phase || t.track)} · Due: <strong>${esc(t.due_date || "—")}</strong> · Est: ${esc(t.est_hours || 0)}h
              </div>
              ${t.reviewer_notes ? `<div style="margin-top:4px;font-size:11.5px;color:var(--danger);background:var(--danger-bg);padding:4px 8px;border-radius:6px;"><strong>↩️ Feedback:</strong> ${esc(t.reviewer_notes)}</div>` : ""}
            </div>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">
            <span class="pill pill-${(t.priority || "Medium").toLowerCase()}">${esc(t.priority || "Medium")}</span>
            ${sch.code === "overdue" ? `<span class="pill pill-overdue">LATE</span>` : ""}
            ${statusPill(t.status)}
            <button class="btn-ghost" style="padding:3px 7px;font-size:11px;" data-comments="${t.id}">💬</button>
          </div>
        </div>

        <div class="quick-btns">
          <button class="qact primary" data-qstat="In Progress" data-qid="${t.id}">▶️ Start</button>
          <button class="qact ok" data-qstat="Ready for Review" data-qid="${t.id}">📤 Done — Request Grant</button>
          <button class="qact" data-qstat="Blocked" data-qid="${t.id}">⛔ Blocked</button>
        </div>

        <div class="action-controls">
          <div>
            <select id="m-status-${t.id}" style="width:100%;">
              ${MEMBER_STATUSES.map((s) => `<option value="${s}" ${t.status === s ? "selected" : ""}>${s}</option>`).join("")}
            </select>
            <input type="number" step="0.5" min="0" id="m-hrs-${t.id}" value="${esc(t.actual_hours || 0)}" placeholder="Actual hrs" title="Actual hours spent" style="width:100%;margin-top:5px;" />
          </div>
          <div>
            <textarea id="m-notes-${t.id}" rows="2" style="width:100%;" placeholder="Response / update...">${esc(t.notes)}</textarea>
            <div style="display:flex;gap:5px;margin-top:5px;flex-wrap:wrap;">
              <input type="url" id="m-url-${t.id}" value="${esc(t.attachment_url || "")}" placeholder="Deliverable link (PDF / CAD / Drive)..." style="flex:1;" />
              <input type="text" id="m-blocked-${t.id}" value="${esc(t.blocked_reason || "")}" placeholder="Blocked reason..." style="flex:1;" />
            </div>
          </div>
          <button class="btn-primary" data-member-save="${t.id}">Save</button>
        </div>

        <div class="subtasks-box">
          ${subs.map((st, idx) => `
            <div class="subtask-row ${st.done ? "done" : ""}">
              <input type="checkbox" ${st.done ? "checked" : ""} data-sub-toggle="${t.id}" data-sub-idx="${idx}" />
              <span style="flex:1;">${esc(st.text)}</span>
              <button class="link-btn" style="color:var(--danger);" data-sub-del="${t.id}" data-sub-idx="${idx}">✕</button>
            </div>`).join("")}
          <div style="display:flex;gap:5px;margin-top:5px;">
            <input type="text" id="sub-add-${t.id}" placeholder="+ Add checklist subtask..." style="flex:1;padding:4px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface-2);color:var(--text);font-size:11.5px;" />
            <button class="btn-ghost" style="padding:3px 9px;font-size:11.5px;" data-sub-add="${t.id}">Add</button>
          </div>
        </div>
      </div>`;
  };

  const byProj = {};
  shown.forEach((t) => {
    const p = t.project || "General";
    const b = t.building || "GENERAL";
    byProj[p] = byProj[p] || {};
    byProj[p][b] = byProj[p][b] || [];
    byProj[p][b].push(t);
  });

  const groupedHtml = Object.keys(byProj).sort().map((projName, idx) => {
    const pAll = myAll.filter((t) => (t.project || "General") === projName);
    const pDone = pAll.filter((t) => isDone(t)).length;
    const pPct = pAll.length ? Math.round((pDone / pAll.length) * 100) : 0;
    const bMap = byProj[projName];
    const pLate = Object.values(bMap).flat().filter((t) => !isDone(t) && t.due_date && t.due_date < TODAY).length;
    const subHtml = Object.keys(bMap).sort().map((bName) => `
      <div class="sub-group">
        <div class="sub-group-title">🏢 ${esc(bName)} (${bMap[bName].length})</div>
        ${bMap[bName].map(renderCard).join("")}
      </div>`).join("");
    return `
      <details class="group-box" ${idx === 0 || Object.keys(byProj).length <= 2 || (deepLinkTaskId && Object.values(bMap).flat().some((x) => x.id === deepLinkTaskId)) ? "open" : ""}>
        <summary>
          <span>${projName === "General" ? "🌐" : "📁"} ${esc(projName)}</span>
          <span class="sum-meta">
            <span style="width:90px;" class="progress-track"><span class="progress-fill" style="display:block;width:${pPct}%"></span></span>
            <span>${pDone}/${pAll.length} (${pPct}%)</span>
            ${pLate ? `<span class="pill pill-overdue">${pLate} late</span>` : ""}
          </span>
        </summary>
        <div class="group-inner">${subHtml}</div>
      </details>`;
  }).join("");

  c.innerHTML = `
    <div class="brief-banner">
      <div>
        <strong style="font-size:15px;">Good day, ${esc(currentUser.name)}! 👋</strong>
        <div style="font-size:12.5px;opacity:0.92;margin-top:2px;">
          You have <strong>${overdue.length}</strong> overdue · <strong>${dueToday.length}</strong> due today · <strong>${needsRev.length}</strong> needs revision.
        </div>
      </div>
      <div style="text-align:end;font-size:12px;">
        <strong>Weekly Score:</strong> ${doneThisWeek} done · ${onTimePct}% On-Time
      </div>
    </div>

    ${needsRev.length ? `<div class="rev-banner"><strong>↩️ Action Required — ${needsRev.length} task(s) returned for revision:</strong> ${needsRev.slice(0, 3).map((t) => esc(t.title)).join(" · ")}</div>` : ""}

    <div class="kpi-grid">
      <div class="kpi-card info"><div class="kpi-label">Active</div><div class="kpi-val">${active.length}</div></div>
      <div class="kpi-card danger"><div class="kpi-label">Overdue</div><div class="kpi-val">${overdue.length}</div></div>
      <div class="kpi-card warn"><div class="kpi-label">Waiting Review</div><div class="kpi-val">${review.length}</div></div>
      <div class="kpi-card success"><div class="kpi-label">Done (On-Time)</div><div class="kpi-val">${onTimePct}%</div><div class="kpi-sub">${done.length} completed</div></div>
    </div>

    ${focusList.length ? `<div class="panel" style="border-color:#f59e0b;"><h3>⭐ My Focus Today (${focusList.length}/3)</h3>${focusList.map((t) => `<div style="display:flex;justify-content:space-between;padding:4px 0;font-size:12.5px;"><span><strong>${esc(t.title)}</strong> <small style="color:var(--text-muted)">(${esc(t.building)})</small></span>${statusPill(t.status)}</div>`).join("")}</div>` : ""}

    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
      <div class="tabs" style="margin:0;">
        <button class="tab-btn ${memberTab === "active" ? "active" : ""}" data-mtab="active">Active (${active.length})</button>
        <button class="tab-btn ${memberTab === "overdue" ? "active" : ""}" data-mtab="overdue">Overdue (${overdue.length})</button>
        <button class="tab-btn ${memberTab === "review" ? "active" : ""}" data-mtab="review">Review (${review.length})</button>
        <button class="tab-btn ${memberTab === "done" ? "active" : ""}" data-mtab="done">Completed (${done.length})</button>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <select id="m-prio-flt" style="padding:6px 9px;border:1px solid var(--border);border-radius:7px;background:var(--surface);color:var(--text);font-size:12px;">
          <option value="">All Priorities</option>
          <option value="High" ${memberPrioFilter === "High" ? "selected" : ""}>High</option>
          <option value="Medium" ${memberPrioFilter === "Medium" ? "selected" : ""}>Medium</option>
          <option value="Low" ${memberPrioFilter === "Low" ? "selected" : ""}>Low</option>
        </select>
        <select id="m-sort" style="padding:6px 9px;border:1px solid var(--border);border-radius:7px;background:var(--surface);color:var(--text);font-size:12px;">
          <option value="due" ${memberSort === "due" ? "selected" : ""}>Sort: Due Date</option>
          <option value="priority" ${memberSort === "priority" ? "selected" : ""}>Sort: Priority</option>
          <option value="building" ${memberSort === "building" ? "selected" : ""}>Sort: Building</option>
        </select>
        <button class="btn-ghost" id="btn-m-mode">${memberMode === "cards" ? "📋 Compact Table" : "🗂️ Cards View"}</button>
      </div>
    </div>

    ${shown.length ? (memberMode === "compact" ? renderCompact() : groupedHtml) : `<div class="empty-state">No tasks here 🎉</div>`}`;

  c.querySelectorAll("[data-mtab]").forEach((b) => (b.onclick = () => { memberTab = b.dataset.mtab; render(); }));
  el("m-prio-flt").onchange = (e) => { memberPrioFilter = e.target.value; render(); };
  el("m-sort").onchange = (e) => { memberSort = e.target.value; render(); };
  el("btn-m-mode").onclick = () => { memberMode = memberMode === "cards" ? "compact" : "cards"; render(); };
  c.querySelectorAll("[data-comments]").forEach((b) => (b.onclick = () => openComments(b.dataset.comments)));

  c.querySelectorAll("[data-qstat]").forEach((btn) => (btn.onclick = async () => {
    const id = btn.dataset.qid, status = btn.dataset.qstat;
    const { error } = await sb.from("tasks").update({ status }).eq("id", id);
    if (error) return showToast("⚠️ " + error.message);
    const t = state.tasks.find((x) => x.id === id);
    if (t) await createNotification("Eslam Eissa", "engeslamessa11@gmail.com", `${currentUser.name}: ${status}`, t.title, id);
    showToast(`✅ Marked ${status}`);
  }));

  c.querySelectorAll("[data-m-hrs]").forEach((inp) => (inp.onchange = async () => {
    await sb.from("tasks").update({ actual_hours: Number(inp.value || 0) }).eq("id", inp.dataset.mHrs);
    showToast("Hours saved");
  }));

  c.querySelectorAll("[data-toggle-focus]").forEach((b) => (b.onclick = async () => {
    const id = b.dataset.toggleFocus, t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    if (!t.is_focus_today && focusList.length >= 3) return showToast("⚠️ Max 3 Focus tasks!");
    await sb.from("tasks").update({ is_focus_today: !t.is_focus_today }).eq("id", id);
    showToast(t.is_focus_today ? "Unpinned" : "⭐ Pinned to Focus Today!");
  }));

  c.querySelectorAll("[data-member-save]").forEach((btn) => (btn.onclick = async () => {
    const id = btn.dataset.memberSave;
    const status = el("m-status-" + id).value;
    const notes = el("m-notes-" + id).value.trim();
    const blocked_reason = el("m-blocked-" + id).value.trim();
    const actual_hours = Number(el("m-hrs-" + id).value || 0);
    const attachment_url = el("m-url-" + id).value.trim();
    const { error } = await sb.from("tasks").update({ status, notes, blocked_reason, actual_hours, attachment_url }).eq("id", id);
    if (error) return showToast("⚠️ " + error.message);
    const t = state.tasks.find((x) => x.id === id);
    if (t) await createNotification("Eslam Eissa", "engeslamessa11@gmail.com", `${currentUser.name} updated: ${status}`, `${t.title}`, id);
    showToast("✅ Response saved!");
  }));

  c.querySelectorAll("[data-sub-add]").forEach((btn) => (btn.onclick = async () => {
    const id = btn.dataset.subAdd, txt = el("sub-add-" + id).value.trim();
    if (!txt) return;
    const t = state.tasks.find((x) => x.id === id);
    const subs = Array.isArray(t.subtasks) ? [...t.subtasks] : [];
    subs.push({ text: txt, done: false });
    await sb.from("tasks").update({ subtasks: subs }).eq("id", id);
    showToast("Subtask added");
  }));
  c.querySelectorAll("[data-sub-toggle]").forEach((chk) => (chk.onchange = async () => {
    const id = chk.dataset.subToggle, idx = Number(chk.dataset.subIdx);
    const t = state.tasks.find((x) => x.id === id);
    const subs = Array.isArray(t.subtasks) ? [...t.subtasks] : [];
    if (subs[idx]) subs[idx].done = chk.checked;
    await sb.from("tasks").update({ subtasks: subs }).eq("id", id);
  }));
  c.querySelectorAll("[data-sub-del]").forEach((btn) => (btn.onclick = async () => {
    const id = btn.dataset.subDel, idx = Number(btn.dataset.subIdx);
    const t = state.tasks.find((x) => x.id === id);
    const subs = (Array.isArray(t.subtasks) ? [...t.subtasks] : []).filter((_, i) => i !== idx);
    await sb.from("tasks").update({ subtasks: subs }).eq("id", id);
  }));

  // Deep-link auto-focus & highlight for ?task=<id>
  if (deepLinkTaskId) {
    const targetCard = document.getElementById("task-card-" + deepLinkTaskId);
    if (targetCard) {
      setTimeout(() => {
        targetCard.scrollIntoView({ behavior: "smooth", block: "center" });
        targetCard.style.outline = "3px solid #2563eb";
        targetCard.style.boxShadow = "0 0 0 6px rgba(37,99,235,0.18)";
        setTimeout(() => {
          targetCard.style.outline = "";
          targetCard.style.boxShadow = "";
        }, 4500);
      }, 150);
      deepLinkTaskId = "";
      sessionStorage.removeItem("hvac_deeplink");
    }
  }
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

// ================= ADMIN FILTERS =================
function populateAdminDropdowns() {
  const names = teamNames();
  const allProjects = state.projects.map((p) => p.name);
  const prevP = el("filter-project").value;
  el("filter-project").innerHTML = `<option value="">All Projects</option>` + allProjects.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("");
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

  const vt = workspaceTasks();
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
  return workspaceTasks().filter((t) => {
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

// ================= ADMIN: OVERVIEW + AT-RISK RADAR + CHARTS + COPY SUMMARY =================
function renderOverview(c, tasks) {
  const appl = tasks.filter((t) => t.status !== "NA");
  const comp = appl.filter((t) => isDone(t));
  const onTime = comp.filter((t) => !t.due_date || !t.completed_at || t.completed_at.slice(0, 10) <= t.due_date).length;
  const onTimePct = comp.length ? Math.round((onTime / comp.length) * 100) : 100;
  const overdue = appl.filter((t) => !isDone(t) && t.due_date && t.due_date < TODAY);
  const review = appl.filter((t) => t.status === "Ready for Review").length;
  const blocked = appl.filter((t) => t.status === "Blocked");
  const generalOpen = appl.filter((t) => t.type === "general" && !isDone(t)).length;
  const pct = appl.length ? Math.round((comp.length / appl.length) * 100) : 0;

  // At-Risk Radar: due <= 48h & Not Started, Blocked, Overloaded engineers > 40h
  const in2d = addDays(TODAY, 2);
  const atRisk48 = appl.filter((t) => t.status === "Not Started" && t.due_date && t.due_date >= TODAY && t.due_date <= in2d);
  const overloaded = teamNames().filter((p) => {
    const h = appl.filter((t) => t.assignee_name === p && !isDone(t)).reduce((s, t) => s + Number(t.est_hours || 0), 0);
    return h > 40;
  });

  // Visual stacked chart: Completed vs Overdue vs Open per Engineer
  const chartRows = teamNames().map((p) => {
    const pt = appl.filter((t) => t.assignee_name === p);
    if (!pt.length) return "";
    const pDone = pt.filter((t) => isDone(t)).length;
    const pLate = pt.filter((t) => !isDone(t) && t.due_date && t.due_date < TODAY).length;
    const pOpen = pt.length - pDone - pLate;
    return `<div class="chart-row">
      <div class="b-name" data-ja="${esc(p)}">${esc(p)}</div>
      <div class="chart-stack" title="Done: ${pDone} | Late: ${pLate} | Open: ${pOpen}">
        <div class="seg-done" style="width:${(pDone / pt.length) * 100}%"></div>
        <div class="seg-late" style="width:${(pLate / pt.length) * 100}%"></div>
        <div class="seg-open" style="width:${(pOpen / pt.length) * 100}%"></div>
      </div>
      <div class="b-stats"><strong>${pDone}</strong>/${pt.length} ${pLate ? `<span style="color:var(--danger)">(${pLate} late)</span>` : ""}</div>
    </div>`;
  }).join("");

  const bRows = Array.from(new Set(appl.map((t) => t.building))).sort().map((b) => {
    const bt = appl.filter((t) => t.building === b);
    const bc = bt.filter((t) => isDone(t)).length;
    const bp = bt.length ? Math.round((bc / bt.length) * 100) : 0;
    const bo = bt.filter((t) => !isDone(t) && t.due_date && t.due_date < TODAY).length;
    return `<div class="b-row"><div class="b-name" data-jb="${esc(b)}">${esc(b)}</div><div class="progress-track"><div class="progress-fill" style="width:${bp}%"></div></div><div class="b-stats"><strong>${bp}%</strong> · ${bc}/${bt.length} ${bo ? `<span style="color:var(--danger)">(${bo} late)</span>` : ""}</div></div>`;
  }).join("");

  c.innerHTML = `
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
      <button class="btn-ghost" id="btn-copy-summary">📋 Copy Daily Summary (Teams / WhatsApp)</button>
    </div>

    ${(atRisk48.length || blocked.length || overloaded.length) ? `
    <div class="radar-box">
      <h4>🚨 At-Risk Radar</h4>
      <div style="font-size:12.5px;display:flex;flex-wrap:wrap;gap:14px;">
        <span>⏰ Due ≤48h &amp; Not Started: <strong>${atRisk48.length}</strong></span>
        <span>⛔ Blocked: <strong>${blocked.length}</strong></span>
        <span>🔥 Overloaded (&gt;40h): <strong>${overloaded.join(", ") || "None"}</strong></span>
      </div>
    </div>` : ""}

    <div class="kpi-grid">
      <div class="kpi-card info"><div class="kpi-label">Completion</div><div class="kpi-val">${pct}%</div><div class="kpi-sub">${comp.length}/${appl.length} tasks</div></div>
      <div class="kpi-card success"><div class="kpi-label">On-Time Rate</div><div class="kpi-val">${onTimePct}%</div></div>
      <div class="kpi-card danger"><div class="kpi-label">Overdue</div><div class="kpi-val">${overdue.length}</div></div>
      <div class="kpi-card warn"><div class="kpi-label">Waiting Review</div><div class="kpi-val">${review}</div></div>
      <div class="kpi-card danger"><div class="kpi-label">Blocked</div><div class="kpi-val">${blocked.length}</div></div>
      <div class="kpi-card purple"><div class="kpi-label">General Open</div><div class="kpi-val">${generalOpen}</div></div>
    </div>

    <div class="grid-2">
      <div class="panel"><h3>🏢 Building Progress</h3>${bRows || `<div class="empty-state">No data</div>`}</div>
      <div class="panel"><h3>📊 Engineer Performance (Done · Late · Open)</h3>${chartRows || `<div class="empty-state">No team data</div>`}</div>
    </div>`;

  el("btn-copy-summary").onclick = () => {
    const scope = `${activeProject || "All Projects"} / ${activeBuilding || "All Buildings"}`;
    const msg = `📋 HVAC Task Hub Summary (${TODAY})\nScope: ${scope}\n✅ Completion: ${pct}% (${comp.length}/${appl.length})\n🔴 Overdue: ${overdue.length}\n👀 Waiting Review: ${review}\n⛔ Blocked: ${blocked.length}\n🔥 Overloaded: ${overloaded.join(", ") || "None"}`;
    navigator.clipboard.writeText(msg).then(() => showToast("📋 Summary copied for Teams / WhatsApp!"));
  };
  c.querySelectorAll("[data-jb]").forEach((n) => (n.onclick = () => { activeBuilding = n.dataset.jb; switchView("table"); }));
  c.querySelectorAll("[data-ja]").forEach((n) => (n.onclick = () => { el("filter-assignee").value = n.dataset.ja; switchView("table"); }));
}

// ================= ADMIN: CROSS-BUILDING MATRIX =================
function renderMatrix(c, tasks) {
  const buildings = Array.from(new Set(tasks.map((t) => t.building).filter((b) => b && b !== "GENERAL"))).sort();
  if (!buildings.length) { c.innerHTML = `<div class="panel"><div class="empty-state">No buildings in current filter.</div></div>`; return; }

  const header = `<tr><th>Lifecycle Phase</th>${buildings.map((b) => `<th style="text-align:center;">${esc(b)}</th>`).join("")}</tr>`;
  const rows = state.phases.map((ph) => {
    const tds = buildings.map((b) => {
      const bt = tasks.filter((t) => t.building === b && t.phase === ph);
      const appl = bt.filter((t) => t.status !== "NA");
      if (!appl.length) return `<td class="matrix-cell mx-na">NA</td>`;
      const done = appl.filter((t) => isDone(t)).length;
      const pct = Math.round((done / appl.length) * 100);
      const hasLate = appl.some((t) => !isDone(t) && t.due_date && t.due_date < TODAY);
      const cls = pct === 100 ? "mx-done" : hasLate ? "mx-late" : "mx-prog";
      return `<td class="matrix-cell ${cls}">${pct}% (${done}/${appl.length})</td>`;
    }).join("");
    return `<tr><td><strong>${esc(ph)}</strong></td>${tds}</tr>`;
  }).join("");

  c.innerHTML = `<div class="panel"><h3>🧩 Cross-Building Phase Matrix</h3><div class="table-wrap" style="box-shadow:none;"><table><thead>${header}</thead><tbody>${rows}</tbody></table></div></div>`;
}

// ================= ADMIN: DAILY & GENERAL + QUICK MACROS =================
function renderDaily(c, tasks) {
  const list = tasks.filter((t) => t.type === "daily" || t.type === "general");
  const rows = list.length ? list.map((t) => {
    const sch = getSchedule(t);
    return `<tr>
      <td><span class="pill pill-${t.type}">${t.type === "general" ? "General" : "Daily"}</span></td>
      <td class="task-title-cell" data-edit="${t.id}">${esc(t.title)}</td>
      <td>${esc(t.project)} / <strong>${esc(t.building)}</strong></td>
      <td>${inlineAssignee(t)}</td>
      <td>${inlineStatus(t)}</td>
      <td><input type="date" value="${esc(t.due_date || "")}" data-id="${t.id}" /> ${sch.code === "overdue" ? `<span class="pill pill-overdue">LATE</span>` : ""}</td>
      <td><button class="btn-ghost" style="padding:3px 7px;" data-comments="${t.id}">💬</button></td>
    </tr>`;
  }).join("") : `<tr><td colspan="7" class="empty-state">No daily or general tasks yet</td></tr>`;

  c.innerHTML = `
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
      <button class="qchip" data-macro="Client Comment">⚡ + Client Comment</button>
      <button class="qchip" data-macro="Navisworks Clash">⚡ + Navisworks Clash</button>
      <button class="qchip" data-macro="QC Rework">⚡ + QC Rework</button>
      <button class="qchip" data-macro="Arch Coordination">⚡ + Arch Coord</button>
    </div>
    <form class="quick-bar" id="qa-form">
      <input type="text" id="q-title" required placeholder="⚡ Quick daily or general task..." />
      <select id="q-type"><option value="daily">⚡ Daily (Project)</option><option value="general">🌐 General</option></select>
      <select id="q-b">${state.buildings.map((b) => `<option value="${esc(b.name)}" ${activeBuilding === b.name ? "selected" : ""}>${esc(b.name)}</option>`).join("")}</select>
      <select id="q-a"><option value="">Unassigned</option>${teamNames().map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("")}</select>
      <input type="number" id="q-hrs" value="2" min="0" step="0.5" />
      <input type="date" id="q-d" value="${TODAY}" />
      <button type="submit" class="btn-primary">+ Add</button>
    </form>
    <div class="table-wrap"><table><thead><tr><th>Type</th><th>Task</th><th>Zone</th><th>Assigned</th><th>Status</th><th>Due</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;

  c.querySelectorAll("[data-macro]").forEach((btn) => (btn.onclick = () => {
    el("q-title").value = `${btn.dataset.macro}: `;
    el("q-title").focus();
  }));
  el("qa-form").onsubmit = async (e) => {
    e.preventDefault();
    const type = el("q-type").value, isGen = type === "general";
    const building = isGen ? "GENERAL" : el("q-b").value;
    const project = isGen ? "General" : (activeProject || state.buildings.find((b) => b.name === building)?.project_name || "Master HVAC Project");
    const assignee = el("q-a").value, email = findEmailForName(assignee);
    const id = "d-" + Date.now(), title = el("q-title").value.trim();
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

// ================= ADMIN: REVIEW QUEUE + BULK APPROVE =================
function renderReviewQueue(c, tasks) {
  const queue = tasks.filter((t) => t.status === "Ready for Review" || t.status === "Needs Revision");
  if (!queue.length) { c.innerHTML = `<div class="panel"><div class="empty-state">🎉 Review Queue is empty! No tasks waiting for Grant.</div></div>`; return; }

  c.innerHTML = `
    <div style="margin-bottom:10px;display:flex;gap:8px;align-items:center;">
      <button class="btn-success" id="btn-bulk-approve">✅ Grant / Close All Ready (${queue.filter((t) => t.status === "Ready for Review").length})</button>
    </div>
    ${queue.map((t) => `
      <div class="action-card ${t.status === "Needs Revision" ? "overdue" : ""}">
        <div class="action-head">
          <div>
            <div class="action-title">${esc(t.title)}</div>
            <div style="font-size:12px;color:var(--text-muted)">${esc(t.project)} / <strong>${esc(t.building)}</strong> · Engineer: <strong>${esc(t.assignee_name || "—")}</strong>
              ${t.attachment_url ? ` · <a href="${esc(t.attachment_url)}" target="_blank" rel="noopener" style="color:var(--primary);font-weight:600;">📎 Deliverable</a>` : ""}
            </div>
            ${t.notes ? `<div style="margin-top:5px;font-size:12px;"><strong>Response:</strong> ${esc(t.notes)}</div>` : ""}
          </div>
          ${statusPill(t.status)}
        </div>
        <div class="inline-add">
          <input type="text" id="rev-note-${t.id}" value="${esc(t.reviewer_notes || "")}" placeholder="Reviewer feedback..." />
          <button class="btn-success" data-approve="${t.id}">✅ Grant / Close</button>
          <button class="btn-warn" data-revise="${t.id}">↩️ Request Revision</button>
        </div>
      </div>`).join("")}`;

  el("btn-bulk-approve").onclick = async () => {
    const ready = queue.filter((t) => t.status === "Ready for Review");
    const ids = ready.map((t) => t.id);
    if (!ids.length) return;
    await sb.from("tasks").update({ status: "Approved" }).in("id", ids);
    for (const t of ready) {
      if (t.assignee_name) await createNotification(t.assignee_name, t.assignee_email, "Task Approved ✅", t.title, t.id, { ...t, status: "Approved" });
    }
    showToast(`✅ Approved ${ids.length} tasks!`);
  };
  c.querySelectorAll("[data-approve]").forEach((btn) => (btn.onclick = async () => {
    const id = btn.dataset.approve, note = el("rev-note-" + id).value.trim();
    await sb.from("tasks").update({ status: "Approved", reviewer_notes: note }).eq("id", id);
    const t = state.tasks.find((x) => x.id === id);
    if (t?.assignee_name) await createNotification(t.assignee_name, t.assignee_email, "Task Approved ✅", `${t.title}${note ? " — " + note : ""}`, id, { ...t, status: "Approved", notes: note });
    showToast("✅ Approved!");
  }));
  c.querySelectorAll("[data-revise]").forEach((btn) => (btn.onclick = async () => {
    const id = btn.dataset.revise, note = el("rev-note-" + id).value.trim();
    await sb.from("tasks").update({ status: "Needs Revision", reviewer_notes: note }).eq("id", id);
    const t = state.tasks.find((x) => x.id === id);
    if (t?.assignee_name) await createNotification(t.assignee_name, t.assignee_email, "Revision Requested ↩️", `${t.title}${note ? " — " + note : ""}`, id, { ...t, status: "Needs Revision", notes: note });
    showToast("Returned for revision");
  }));
}

// ================= ADMIN: TABLE WITH BULK ACTIONS + RESCHEDULE =================
function inlineAssignee(t) {
  return `<select data-ia="${t.id}"><option value="">Unassigned</option>${teamNames().map((p) => `<option value="${esc(p)}" ${t.assignee_name === p ? "selected" : ""}>${esc(p)}</option>`).join("")}</select>`;
}
function inlineStatus(t) {
  return `<select data-is="${t.id}">${STATUSES.map((s) => `<option value="${esc(s)}" ${t.status === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>`;
}

function renderTable(c, tasks) {
  const rows = tasks.map((t, idx) => {
    const sch = getSchedule(t);
    return `<tr>
      <td><input type="checkbox" class="bulk-chk" data-idx="${idx}" value="${t.id}" ${selectedIds.has(t.id) ? "checked" : ""} /></td>
      <td><strong>${esc(t.building)}</strong><div style="font-size:10px;color:var(--text-muted)">${esc(t.project)}</div></td>
      <td class="task-title-cell" data-edit="${t.id}">${esc(t.title)} ${t.revision ? `<span class="pill pill-notstarted">${esc(t.revision)}</span>` : ""} ${t.attachment_url ? `<a href="${esc(t.attachment_url)}" target="_blank">📎</a>` : ""}${t.blocked_reason ? `<div style="font-size:11px;color:var(--danger)">⛔ ${esc(t.blocked_reason)}</div>` : ""}</td>
      <td>${inlineAssignee(t)}</td>
      <td>${inlineStatus(t)}</td>
      <td><input type="date" value="${esc(t.due_date || "")}" data-id="${t.id}" /></td>
      <td>${sch.label ? `<span class="pill pill-${sch.code === "overdue" ? "overdue" : sch.code === "soon" ? "soon" : sch.code === "completed" ? "completed" : sch.code === "blocked" ? "blocked" : "notstarted"}">${sch.label}</span>` : ""}</td>
      <td><button class="btn-ghost" style="padding:3px 7px;" data-comments="${t.id}">💬</button></td>
    </tr>`;
  }).join("");

  c.innerHTML = `
    <div class="bulk-bar ${selectedIds.size ? "" : "hidden"}" id="bulk-bar">
      <strong>${selectedIds.size} selected:</strong>
      <select id="bulk-assignee"><option value="">Reassign to...</option>${teamNames().map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("")}</select>
      <select id="bulk-status"><option value="">Change status...</option>${STATUSES.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join("")}</select>
      <input type="date" id="bulk-due" title="Set Due Date for all selected" />
      <button class="btn-primary" id="btn-bulk-apply">Apply</button>
      <button class="btn-ghost" id="btn-bulk-3d">📅 +3 Days</button>
      <button class="btn-ghost" id="btn-bulk-7d">📅 +1 Week</button>
      <button class="btn-ghost" id="btn-bulk-clear">Clear</button>
    </div>
    <div class="table-wrap"><table><thead><tr><th><input type="checkbox" id="chk-all" /></th><th>Zone / Project</th><th>Task</th><th>Assigned</th><th>Status</th><th>Due</th><th>Alert</th><th></th></tr></thead><tbody>${rows || `<tr><td colspan="8" class="empty-state">No matching tasks</td></tr>`}</tbody></table></div>`;

  el("chk-all").onchange = (e) => {
    if (e.target.checked) tasks.forEach((t) => selectedIds.add(t.id)); else selectedIds.clear();
    render();
  };
  c.querySelectorAll(".bulk-chk").forEach((chk) => (chk.onclick = (e) => {
    const idx = Number(chk.dataset.idx);
    const shouldCheck = chk.checked;
    if (e.shiftKey && lastCheckedIdx !== null && lastCheckedIdx !== idx) {
      const start = Math.min(lastCheckedIdx, idx);
      const end = Math.max(lastCheckedIdx, idx);
      for (let i = start; i <= end; i++) {
        if (tasks[i]) {
          if (shouldCheck) selectedIds.add(tasks[i].id);
          else selectedIds.delete(tasks[i].id);
        }
      }
    } else {
      if (shouldCheck) selectedIds.add(chk.value);
      else selectedIds.delete(chk.value);
    }
    lastCheckedIdx = idx;
    render();
  }));
  el("btn-bulk-clear").onclick = () => { selectedIds.clear(); render(); };
  el("btn-bulk-apply").onclick = async () => {
    const ids = Array.from(selectedIds); if (!ids.length) return;
    const upd = {};
    const a = el("bulk-assignee").value, s = el("bulk-status").value, d = el("bulk-due")?.value || "";
    if (a) { upd.assignee_name = a; upd.assignee_email = findEmailForName(a); }
    if (s) upd.status = s;
    if (d) { upd.due_date = d; upd.due_at = d + "T17:00:00"; }
    if (!Object.keys(upd).length) return;
    const { error } = await sb.from("tasks").update(upd).in("id", ids);
    if (error) showToast("⚠️ " + error.message);
    else {
      if (a) {
        const firstT = state.tasks.find((x) => x.id === ids[0]);
        await createNotification(a, upd.assignee_email, `${ids.length} Tasks Assigned to You`, ids.length === 1 ? (firstT?.title || "") : `Assigned ${ids.length} tasks (starting with ${firstT?.title || ""})`, ids[0]);
      }
      selectedIds.clear();
      showToast(`✅ Updated ${ids.length} tasks!`);
      await fetchAllData();
    }
  };
  const shiftDates = async (days) => {
    const ids = Array.from(selectedIds);
    for (const id of ids) {
      const t = state.tasks.find((x) => x.id === id);
      if (t) await sb.from("tasks").update({ due_date: addDays(t.due_date || TODAY, days) }).eq("id", id);
    }
    selectedIds.clear(); showToast(`📅 Rescheduled ${ids.length} tasks (+${days}d)!`);
  };
  el("btn-bulk-3d").onclick = () => shiftDates(3);
  el("btn-bulk-7d").onclick = () => shiftDates(7);
  bindInline(c);
}

// ================= KANBAN, CALENDAR, DELIVERABLES, AUTOMATION =================
function renderKanban(c, tasks) {
  const cols = ["Not Started", "In Progress", "Blocked", "Ready for Review", "Needs Revision", "Completed"];
  c.innerHTML = `<div class="kanban">${cols.map((st) => {
    const col = tasks.filter((t) => t.status === st || (st === "Completed" && t.status === "Approved"));
    const cards = col.slice(0, 45).map((t) => `<div class="k-card ${t.type !== "checklist" ? "daily-card" : ""}" draggable="true" data-drag="${t.id}" data-edit="${t.id}"><div class="k-title">${esc(t.title)}</div><div class="k-meta"><span class="pill pill-notstarted">${esc(t.building)}</span></div><div class="k-foot"><span>👤 ${esc(t.assignee_name || "—")}</span><span>${esc(t.due_date || "")}</span></div></div>`).join("");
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

function renderCalendarAndTimeline(c, tasks) {
  const y = calDate.getFullYear(), m = calDate.getMonth();
  const firstDay = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const monthLabel = calDate.toLocaleString("en-US", { month: "long", year: "numeric" });
  let cells = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((d) => `<div class="cal-head">${d}</div>`).join("");
  for (let i = 0; i < firstDay; i++) cells += `<div class="cal-cell" style="opacity:0.3"></div>`;
  for (let day = 1; day <= daysInMonth; day++) {
    const ds = `${y}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const dt = tasks.filter((t) => t.due_date === ds && t.status !== "NA");
    cells += `<div class="cal-cell ${ds === TODAY ? "today" : ""}"><div class="cal-day">${day}</div>${dt.slice(0, 3).map((t) => `<span class="cal-pill ${!isDone(t) && ds < TODAY ? "late" : ""}" data-edit="${t.id}">${esc(t.building)}: ${esc(t.title)}</span>`).join("")}</div>`;
  }
  const dated = tasks.filter((t) => t.due_date && t.status !== "NA");
  const minTs = dated.length ? Math.min(...dated.map((t) => new Date(t.due_date).getTime())) : Date.now();
  const maxTs = dated.length ? Math.max(...dated.map((t) => new Date(t.due_date).getTime())) : Date.now() + 86400000 * 30;
  const span = Math.max(86400000, maxTs - minTs);
  const ganttRows = state.phases.map((ph) => {
    const pt = dated.filter((t) => t.phase === ph); if (!pt.length) return "";
    const pMin = Math.min(...pt.map((t) => new Date(t.due_date).getTime()));
    const pMax = Math.max(...pt.map((t) => new Date(t.due_date).getTime()));
    const left = Math.max(0, Math.round(((pMin - minTs) / span) * 100));
    const width = Math.max(6, Math.round(((pMax - pMin) / span) * 100));
    const dc = pt.filter((t) => isDone(t)).length;
    return `<div class="gantt-row"><div style="font-size:12px;font-weight:600;">${esc(ph)}</div><div class="gantt-track"><div class="gantt-bar ${dc === pt.length ? "done" : pt.some((t) => !isDone(t) && t.due_date < TODAY) ? "late" : ""}" style="left:${left}%;width:${Math.min(100 - left, width)}%;"></div></div></div>`;
  }).join("");
  c.innerHTML = `<div class="panel"><h3><span>📅 ${monthLabel}</span><span><button class="btn-ghost" id="cal-prev">◀</button><button class="btn-ghost" id="cal-today">Today</button><button class="btn-ghost" id="cal-next">▶</button></span></h3><div class="cal-grid">${cells}</div></div><div class="panel"><h3>📊 Phase Timeline (Gantt)</h3>${ganttRows || `<div class="empty-state">No dated tasks</div>`}</div>`;
  el("cal-prev").onclick = () => { calDate.setMonth(calDate.getMonth() - 1); render(); };
  el("cal-next").onclick = () => { calDate.setMonth(calDate.getMonth() + 1); render(); };
  el("cal-today").onclick = () => { calDate = new Date(); render(); };
  c.querySelectorAll("[data-edit]").forEach((n) => (n.onclick = () => openEdit(n.dataset.edit)));
}

function renderDeliverables(c, tasks) {
  const list = tasks.filter((t) => t.revision || t.attachment_url || (t.phase || "").includes("Submissions"));
  c.innerHTML = `<div class="panel"><h3>📦 Deliverables &amp; Revision Tracker</h3><div class="table-wrap" style="box-shadow:none;"><table><thead><tr><th>Building</th><th>Deliverable</th><th>Revision</th><th>Status</th><th>Date</th><th>Link</th></tr></thead><tbody>${list.map((t) => `<tr><td><strong>${esc(t.building)}</strong></td><td class="task-title-cell" data-edit="${t.id}">${esc(t.title)}</td><td><input type="text" value="${esc(t.revision || "")}" data-rev="${t.id}" style="width:90px;" /></td><td>${statusPill(t.status)}</td><td>${esc(t.due_date || "—")}</td><td>${t.attachment_url ? `<a href="${esc(t.attachment_url)}" target="_blank">📎 Open</a>` : "—"}</td></tr>`).join("") || `<tr><td colspan="6" class="empty-state">No deliverables yet</td></tr>`}</tbody></table></div></div>`;
  c.querySelectorAll("[data-edit]").forEach((n) => (n.onclick = () => openEdit(n.dataset.edit)));
  c.querySelectorAll("[data-rev]").forEach((inp) => (inp.onchange = async () => { await sb.from("tasks").update({ revision: inp.value.trim() }).eq("id", inp.dataset.rev); showToast("Revision saved"); }));
}

function renderAutomationAndAudit(c) {
  c.innerHTML = `
    <div class="panel"><h3><span>🔁 Recurring Tasks</span><button class="btn-primary" id="btn-gen-rec">⚡ Generate Due Now</button></h3>
      <div class="table-wrap" style="box-shadow:none;margin-bottom:10px;"><table><thead><tr><th>Title</th><th>Assigned</th><th>Freq</th><th>Last</th><th></th></tr></thead><tbody>${state.recurring.map((r) => `<tr><td><strong>${esc(r.title)}</strong></td><td>${esc(r.assignee_name || "—")}</td><td>${esc(r.frequency)}</td><td>${esc(r.last_generated_at || "Never")}</td><td><button class="btn-ghost" data-del-rec="${r.id}">Del</button></td></tr>`).join("") || `<tr><td colspan="5" class="empty-state">No rules</td></tr>`}</tbody></table></div>
      <div class="inline-add"><input id="rec-t" placeholder="Task title..." /><select id="rec-f" style="max-width:120px;"><option value="daily">daily</option><option value="weekly" selected>weekly</option><option value="monthly">monthly</option></select><select id="rec-a"><option value="">Unassigned</option>${teamNames().map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("")}</select><button class="btn-primary" id="btn-add-rec">+ Add</button></div>
    </div>
    <div class="panel"><h3>📜 Audit Log</h3><div class="table-wrap" style="box-shadow:none;max-height:380px;"><table><thead><tr><th>Time</th><th>User</th><th>Action</th><th>Task</th><th>Change</th></tr></thead><tbody>${state.auditLogs.map((l) => `<tr><td style="font-size:11px;">${esc(String(l.created_at || "").slice(0, 16).replace("T", " "))}</td><td><strong>${esc(l.actor_name)}</strong></td><td>${esc(l.action)}</td><td>${esc(l.task_title || "")}</td><td style="font-size:11px;">${l.old_value ? esc(l.old_value) + " → " : ""}${esc(l.new_value || "")}</td></tr>`).join("")}</tbody></table></div></div>`;
  el("btn-add-rec").onclick = async () => {
    const title = el("rec-t").value.trim(); if (!title) return;
    const assignee = el("rec-a").value;
    await sb.from("recurring_rules").insert({ title, frequency: el("rec-f").value, assignee_name: assignee, assignee_email: findEmailForName(assignee), project: "General", building: "GENERAL" });
    fetchAllData();
  };
  c.querySelectorAll("[data-del-rec]").forEach((b) => (b.onclick = async () => { await sb.from("recurring_rules").delete().eq("id", b.dataset.delRec); fetchAllData(); }));
  el("btn-gen-rec").onclick = async () => {
    let n = 0;
    for (const r of state.recurring.filter((x) => x.is_active)) {
      if (r.last_generated_at === TODAY) continue;
      await sb.from("tasks").insert({ id: "rec-" + r.id + "-" + Date.now(), project: r.project, building: r.building, track: "General", phase: "Daily / General", title: r.title, assignee_name: r.assignee_name, assignee_email: r.assignee_email, status: "Not Started", priority: r.priority, due_date: TODAY, est_hours: r.est_hours || 2, type: "general" });
      await sb.from("recurring_rules").update({ last_generated_at: TODAY }).eq("id", r.id);
      n++;
    }
    showToast(n ? `Generated ${n} task(s)` : "All up to date"); fetchAllData();
  };
}

// ================= ADMIN: SETTINGS (TEAMS + LEAD + PROFILES + TEMPLATE + ARCHIVE) =================
function renderSettings(c) {
  const teamOpts = (selId) => `<option value="">No Team</option>` + state.teams.map((tm) => `<option value="${tm.id}" ${Number(selId) === Number(tm.id) ? "selected" : ""}>${esc(tm.name)}</option>`).join("");

  c.innerHTML = `
    <div class="panel">
      <h3>👥 Teams &amp; Team Leads</h3>
      <div class="table-wrap" style="box-shadow:none;margin-bottom:10px;">
        <table><thead><tr><th>Team Name</th><th>Lead</th><th></th></tr></thead>
        <tbody>${state.teams.map((tm) => `<tr><td><strong>${esc(tm.name)}</strong></td><td>${esc(tm.lead_name || "Unassigned")}</td><td><button class="btn-ghost" style="color:var(--danger)" data-del-team="${tm.id}">Delete</button></td></tr>`).join("")}</tbody></table>
      </div>
      <div class="inline-add">
        <input id="new-team-name" placeholder="New Team Name (e.g., Electrical Coord Team)" />
        <button class="btn-primary" id="btn-add-team">+ Add Team</button>
      </div>
    </div>

    <div class="panel">
      <h3>🧑‍💼 Active Team Accounts (Name, Role &amp; Team)</h3>
      <div class="table-wrap" style="box-shadow:none;">
        <table><thead><tr><th>Name</th><th>Login Email</th><th>Teams Email (@Hesco.es)</th><th>Role</th><th>Team</th><th></th></tr></thead>
        <tbody>${state.profiles.map((p) => `<tr>
          <td><input type="text" value="${esc(p.name)}" data-prof-name="${p.id}" style="min-width:120px;" /></td>
          <td style="font-size:11px;color:var(--text-muted)">${esc(p.email)}</td>
          <td><input type="email" value="${esc(p.teams_email || "")}" data-prof-teams="${p.id}" placeholder="name@Hesco.es" style="min-width:165px;" /></td>
          <td><select data-prof-role="${p.id}"><option value="member" ${p.role === "member" ? "selected" : ""}>member</option><option value="lead" ${p.role === "lead" ? "selected" : ""}>lead</option><option value="admin" ${p.role === "admin" ? "selected" : ""}>admin</option></select></td>
          <td><select data-prof-team="${p.id}">${teamOpts(p.team_id)}</select></td>
          <td><button class="btn-primary" style="padding:5px 10px;font-size:12px;" data-save-prof="${p.id}">Save</button></td>
        </tr>`).join("")}</tbody></table>
      </div>
    </div>

    <div class="panel">
      <h3>➕ Pre-approved Directory (Add New Member)</h3>
      <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px;">Then create their password once in <a href="https://supabase.com/dashboard/project/hbiegykhbpsfwscbayvb/auth/users" target="_blank" style="color:var(--primary);font-weight:600;">Supabase → Auth → Users</a> (check Auto Confirm User).</div>
      <div class="table-wrap" style="box-shadow:none;margin-bottom:10px;"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr></thead><tbody>${state.directory.map((d) => `<tr><td><strong>${esc(d.name)}</strong></td><td>${esc(d.email)}</td><td><span class="pill pill-notstarted">${esc(d.role)}</span></td><td><button class="btn-ghost" data-del-dir="${esc(d.email)}">Remove</button></td></tr>`).join("")}</tbody></table></div>
      <div class="inline-add"><input id="new-dir-name" placeholder="Engineer name..." /><input id="new-dir-email" type="email" placeholder="email@company.com" /><select id="new-dir-role" style="max-width:120px;"><option value="member">member</option><option value="lead">lead</option><option value="admin">admin</option></select><button class="btn-primary" id="btn-add-dir">+ Add</button></div>
    </div>

    <div class="panel">
      <h3>
        <span>🏗️ Templates Manager &amp; Generate Building</span>
        <label style="font-size:12px;font-weight:500;"><input type="checkbox" id="chk-arch" ${showArchived ? "checked" : ""} /> Show Archived</label>
      </h3>
      <div class="inline-add" style="margin-bottom:10px;">
        <select id="tpl-select" style="max-width:220px;">
          ${Array.from(new Set(state.templates.map((t) => t.template_name))).map((tn) => `<option value="${esc(tn)}" ${tn === selectedTemplateName ? "selected" : ""}>${esc(tn)} (${state.templates.filter((x) => x.template_name === tn).length})</option>`).join("") || `<option value="HVAC Standard">HVAC Standard (0)</option>`}
        </select>
        <input id="new-tpl-name" placeholder="New template name (e.g., Plumbing)..." />
        <button class="btn-ghost" id="btn-create-tpl">+ New Template</button>
      </div>
      <div class="inline-add" style="margin-bottom:10px;">
        <select id="tpl-proj">${state.projects.filter((p) => !p.is_archived).map((p) => `<option value="${esc(p.name)}">${esc(p.name)}</option>`).join("")}</select>
        <input id="tpl-bld" placeholder="New Building Name (e.g., TOWER A)..." />
        <button class="btn-primary" id="btn-gen-tpl">⚡ Generate from Template</button>
      </div>
      <details style="margin-top:8px;">
        <summary style="cursor:pointer;font-weight:700;font-size:12.5px;color:var(--primary);">✏️ Edit items inside "${esc(selectedTemplateName)}" (${state.templates.filter((x) => x.template_name === selectedTemplateName).length} tasks)</summary>
        <div class="table-wrap" style="box-shadow:none;max-height:260px;margin-top:8px;">
          <table>
            <thead><tr><th>#</th><th>Track</th><th>Phase</th><th>Task Title</th><th>Hrs</th><th></th></tr></thead>
            <tbody>${state.templates.filter((x) => x.template_name === selectedTemplateName).map((it, idx) => `
              <tr>
                <td>${idx + 1}</td>
                <td style="font-size:11px;">${esc(it.track)}</td>
                <td style="font-size:11px;">${esc(it.phase)}</td>
                <td>${esc(it.title)}</td>
                <td>${esc(it.est_hours || 4)}h</td>
                <td><button class="link-btn" style="color:var(--danger);" data-del-tpl="${it.id}">✕</button></td>
              </tr>`).join("") || `<tr><td colspan="6" class="empty-state">No tasks in this template yet.</td></tr>`}
            </tbody>
          </table>
        </div>
        <div class="inline-add" style="margin-top:8px;">
          <input id="tpl-item-title" placeholder="New task title..." style="flex:2;" />
          <select id="tpl-item-track" style="max-width:130px;"><option value="Production">Production</option><option value="Review & QC">Review &amp; QC</option></select>
          <select id="tpl-item-phase" style="max-width:200px;">${state.phases.map((ph) => `<option value="${esc(ph)}">${esc(ph)}</option>`).join("")}<option value="Daily / General">Daily / General</option></select>
          <input id="tpl-item-hrs" type="number" min="0" step="0.5" value="4" style="max-width:75px;" />
          <button class="btn-primary" id="btn-add-tpl-item">+ Add</button>
        </div>
      </details>
    </div>

    <div class="settings-grid">
      <div class="panel"><h3>📁 Projects &amp; Archive</h3><div class="table-wrap" style="box-shadow:none;margin-bottom:8px;"><table><tbody>${state.projects.map((p) => `<tr><td><strong>${esc(p.name)}</strong>${p.is_archived ? ` <span class="pill pill-na" style="font-size:10px;">Archived</span>` : ""}</td><td style="display:flex;gap:6px;justify-content:flex-end;"><button class="btn-ghost" data-ren-proj="${p.id}" data-ren-pname="${esc(p.name)}" title="Rename Project">✏️ Rename</button><button class="btn-ghost" data-arch="${p.id}" data-av="${!p.is_archived}">${p.is_archived ? "Restore" : "Archive"}</button>${p.is_archived ? `<button class="btn-ghost" style="color:var(--danger);border-color:rgba(239,68,68,.35);" data-del-proj="${p.id}" data-del-pname="${esc(p.name)}">🗑️ Delete</button>` : ""}</td></tr>`).join("")}</tbody></table></div><div class="inline-add"><input id="new-p" placeholder="Project name..." /><button class="btn-primary" id="btn-add-p">Add</button></div></div>
      <div class="panel"><h3>💬 Microsoft Teams Personal DM Webhook (Power Automate)</h3><div class="inline-add"><input id="set-wh" value="${esc(state.teamsWebhook)}" placeholder="https://prod-xx.logic.azure.com/workflows/..." /><button class="btn-primary" id="btn-save-wh">Save</button><button class="btn-ghost" id="btn-test-wh">🧪 Send Test to Me</button></div></div>
    </div>`;

  el("btn-add-team").onclick = async () => {
    const name = el("new-team-name").value.trim(); if (!name) return;
    await sb.from("teams").insert({ name }); showToast("Team added!"); fetchAllData();
  };
  c.querySelectorAll("[data-del-team]").forEach((b) => (b.onclick = async () => { await sb.from("teams").delete().eq("id", b.dataset.delTeam); fetchAllData(); }));

  c.querySelectorAll("[data-save-prof]").forEach((btn) => (btn.onclick = async () => {
    const id = btn.dataset.saveProf;
    const name = c.querySelector(`[data-prof-name="${id}"]`).value.trim();
    const teams_email = c.querySelector(`[data-prof-teams="${id}"]`).value.trim();
    const role = c.querySelector(`[data-prof-role="${id}"]`).value;
    const team_id = c.querySelector(`[data-prof-team="${id}"]`).value || null;
    await sb.from("profiles").update({ name, teams_email, role, team_id }).eq("id", id);
    if (currentUser.id === id) currentUser.teams_email = teams_email;
    if (role === "lead" && team_id) {
      const p = state.profiles.find((x) => x.id === id);
      await sb.from("teams").update({ lead_name: name, lead_email: p?.email || "" }).eq("id", team_id);
    }
    showToast("✅ Account updated!"); fetchAllData();
  }));

  el("btn-add-dir").onclick = async () => {
    const name = el("new-dir-name").value.trim(), email = el("new-dir-email").value.trim().toLowerCase(), role = el("new-dir-role").value;
    if (!name || !email.includes("@")) return;
    await sb.from("team_directory").upsert({ email, name, role });
    await sb.from("tasks").update({ assignee_email: email }).eq("assignee_name", name);
    showToast("✅ Added " + name); fetchAllData();
  };
  c.querySelectorAll("[data-del-dir]").forEach((b) => (b.onclick = async () => { await sb.from("team_directory").delete().eq("email", b.dataset.delDir); fetchAllData(); }));
  el("chk-arch").onchange = (e) => { showArchived = e.target.checked; render(); };
  el("tpl-select").onchange = (e) => { selectedTemplateName = e.target.value; render(); };
  el("btn-create-tpl").onclick = async () => {
    const tn = el("new-tpl-name").value.trim();
    if (!tn) return showToast("⚠️ Enter template name");
    await sb.from("task_templates").insert({ template_name: tn, sort_order: 1, track: "Production", phase: "Daily / General", title: "Kickoff Meeting & Scope Review", est_hours: 2 });
    selectedTemplateName = tn;
    showToast(`✅ Created template "${tn}"!`);
    fetchAllData();
  };
  el("btn-add-tpl-item").onclick = async () => {
    const title = el("tpl-item-title").value.trim();
    if (!title) return;
    const currentCount = state.templates.filter((x) => x.template_name === selectedTemplateName).length;
    await sb.from("task_templates").insert({
      template_name: selectedTemplateName, sort_order: currentCount + 1,
      track: el("tpl-item-track").value, phase: el("tpl-item-phase").value,
      title, est_hours: Number(el("tpl-item-hrs").value || 4),
    });
    showToast("✅ Added to template!");
    fetchAllData();
  };
  c.querySelectorAll("[data-del-tpl]").forEach((b) => (b.onclick = async () => {
    await sb.from("task_templates").delete().eq("id", b.dataset.delTpl);
    showToast("Removed from template");
    fetchAllData();
  }));
  el("btn-gen-tpl").onclick = async () => {
    const project = el("tpl-proj").value, building = el("tpl-bld").value.trim().toUpperCase(); if (!building) return showToast("⚠️ Enter building name");
    const items = state.templates.filter((x) => x.template_name === selectedTemplateName);
    const source = items.length ? items.map((x) => [x.track, x.phase, x.title, x.est_hours || 4]) : HVAC_TEMPLATE_TASKS.map((x) => [x[0], x[1], x[2], 4]);
    await sb.from("buildings").upsert({ name: building, project_name: project }, { onConflict: "name" });
    const stamp = Date.now();
    await sb.from("tasks").insert(source.map((it, i) => ({ id: `tpl-${building.replace(/\W+/g, "")}-${stamp}-${i + 1}`, task_no: i + 1, project, building, track: it[0], phase: it[1], title: it[2], status: "Not Started", priority: "Medium", est_hours: Number(it[3] || 4), type: "checklist" })));
    showToast(`✅ Created ${source.length} tasks for ${building}!`); fetchAllData();
  };
  c.querySelectorAll("[data-arch]").forEach((b) => (b.onclick = async () => { await sb.from("projects").update({ is_archived: b.dataset.av === "true" }).eq("id", b.dataset.arch); fetchAllData(); }));
  c.querySelectorAll("[data-ren-proj]").forEach((b) => (b.onclick = async () => {
    const pid = b.dataset.renProj;
    const oldName = b.dataset.renPname;
    const newName = (prompt(`Enter new name for project "${oldName}":`, oldName) || "").trim();
    if (!newName || newName === oldName) return;
    if (state.projects.some((p) => p.name.toLowerCase() === newName.toLowerCase())) {
      return showToast("⚠️ A project with this name already exists.");
    }
    const { error } = await sb.from("projects").update({ name: newName }).eq("id", pid);
    if (error) return showToast("Error: " + error.message);
    await Promise.all([
      sb.from("buildings").update({ project_name: newName }).eq("project_name", oldName),
      sb.from("tasks").update({ project: newName }).eq("project", oldName),
      sb.from("moms").update({ project_name: newName }).eq("project_name", oldName),
      sb.from("my_meetings").update({ project_name: newName }).eq("project_name", oldName),
      sb.from("timesheet_entries").update({ project_name: newName }).eq("project_name", oldName),
      sb.from("drawing_register").update({ project_name: newName }).eq("project_name", oldName),
      sb.from("submission_milestones").update({ project_name: newName }).eq("project_name", oldName),
      sb.from("weekly_snapshots").update({ project_name: newName }).eq("project_name", oldName),
    ].map((p) => p.then(() => {}).catch(() => {})));
    if (activeProject === oldName) activeProject = newName;
    showToast(`Renamed "${oldName}" → "${newName}" ✅`);
    fetchAllData();
  }));
  c.querySelectorAll("[data-del-proj]").forEach((b) => (b.onclick = async () => {
    const pid = b.dataset.delProj;
    const pname = b.dataset.delPname;
    const tCount = state.tasks.filter((t) => t.project === pname).length;
    const bCount = state.buildings.filter((x) => x.project_name === pname).length;
    if (!confirm(`Delete archived project "${pname}" permanently?`)) return;
    let delAll = false;
    if (tCount > 0 || bCount > 0) {
      delAll = confirm(`This project has ${tCount} task(s) and ${bCount} building(s).\n\nOK = Delete project + ALL its tasks, buildings & MOMs.\nCancel = Delete project name only (keep existing records).`);
    }
    if (delAll) {
      await sb.from("tasks").delete().eq("project", pname);
      await sb.from("buildings").delete().eq("project_name", pname);
      try { await sb.from("moms").delete().eq("project_name", pname); } catch (e) {}
    }
    const { error } = await sb.from("projects").delete().eq("id", pid);
    if (error) return showToast("Error: " + error.message);
    if (activeProject === pname) { activeProject = ""; activeBuilding = ""; }
    showToast(delAll ? `Deleted "${pname}" & all its data!` : `Deleted project "${pname}"!`);
    fetchAllData();
  }));
  el("btn-add-p").onclick = async () => { const v = el("new-p").value.trim(); if (!v) return; await sb.from("projects").insert({ name: v }); fetchAllData(); };
  el("btn-save-wh").onclick = async () => {
    const val = el("set-wh").value.trim();
    await sb.from("app_settings").upsert({ key: "teams_webhook", value: val });
    state.teamsWebhook = val;
    showToast("✅ Webhook saved!");
  };
  el("btn-test-wh").onclick = async () => {
    const val = el("set-wh").value.trim();
    if (!val) return showToast("⚠️ Paste the Power Automate URL first!");
    await sb.from("app_settings").upsert({ key: "teams_webhook", value: val });
    state.teamsWebhook = val;
    const res = await pushTeamsEvent({
      recipientEmail: (currentUser.teams_email && currentUser.teams_email.includes("@")) ? currentUser.teams_email : currentUser.email,
      recipientName: currentUser.name,
      event: "Test Connection ✅",
      title: "HVAC Task Hub is connected to your Microsoft Teams!",
      project: "General",
      building: "TEST",
      status: "Connected",
      priority: "Low",
      dueDate: TODAY,
      notes: "Personal Teams DM notifications are working.",
      actorName: currentUser.name,
      url: "https://eslameissa11.github.io/hvac-task-hub/",
    });
    showToast(res.sent ? "✅ Test sent to your Teams!" : `⚠️ Failed: ${res.reason || res.status}`);
  };
}

// ================= COMMENTS & MODALS =================
async function openComments(taskId) {
  activeCommentsTaskId = taskId;
  const t = state.tasks.find((x) => x.id === taskId);
  el("comments-title").textContent = `💬 ${t ? t.title : "Comments"}`;
  el("comments-modal").classList.remove("hidden");
  await loadComments(taskId);
}
async function loadComments(taskId) {
  const { data } = await sb.from("task_comments").select("*").eq("task_id", taskId).order("created_at", { ascending: true });
  el("comments-list").innerHTML = (data && data.length)
    ? data.map((cm) => `<div class="comment-item"><div class="comment-meta"><strong>${esc(cm.author_name)}</strong><span>${esc(String(cm.created_at || "").slice(0, 16).replace("T", " "))}</span></div><div>${esc(cm.body)}</div></div>`).join("")
    : `<div class="empty-state" style="padding:18px">No comments yet.</div>`;
}
el("comment-form").onsubmit = async (e) => {
  e.preventDefault(); const body = el("comment-input").value.trim(); if (!body || !activeCommentsTaskId) return;
  el("comment-input").value = "";
  await sb.from("task_comments").insert({ task_id: activeCommentsTaskId, author_id: currentUser.id, author_name: currentUser.name, body });
  await loadComments(activeCommentsTaskId);
};
el("btn-close-comments").onclick = () => { activeCommentsTaskId = null; el("comments-modal").classList.add("hidden"); };

function bindInline(c) {
  c.querySelectorAll("[data-edit]").forEach((n) => (n.onclick = () => openEdit(n.dataset.edit)));
  c.querySelectorAll("[data-comments]").forEach((n) => (n.onclick = () => openComments(n.dataset.comments)));
  const getTargetIds = (id) => (selectedIds.has(id) && selectedIds.size > 1) ? Array.from(selectedIds) : [id];

  c.querySelectorAll("[data-is]").forEach((s) => (s.onchange = async () => {
    const ids = getTargetIds(s.dataset.is);
    const { error } = await sb.from("tasks").update({ status: s.value }).in("id", ids);
    if (error) return showToast("⚠️ " + error.message);
    ids.forEach((id) => { const t = state.tasks.find((x) => x.id === id); if (t) t.status = s.value; });
    showToast(ids.length > 1 ? `✅ Status updated for ${ids.length} selected tasks!` : "Status updated");
    if (ids.length > 1) render();
  }));

  c.querySelectorAll("[data-ia]").forEach((s) => (s.onchange = async () => {
    const ids = getTargetIds(s.dataset.ia);
    const assignee = s.value, email = findEmailForName(assignee);
    const { error } = await sb.from("tasks").update({ assignee_name: assignee, assignee_email: email }).in("id", ids);
    if (error) return showToast("⚠️ " + error.message);
    ids.forEach((id) => {
      const t = state.tasks.find((x) => x.id === id);
      if (t) { t.assignee_name = assignee; t.assignee_email = email; }
    });
    if (assignee) {
      const firstT = state.tasks.find((x) => x.id === ids[0]);
      const title = ids.length > 1 ? `${ids.length} Tasks Assigned to You` : "Task Assigned to You";
      const body = ids.length > 1 ? `Assigned ${ids.length} tasks (e.g. ${firstT?.title || ""})` : (firstT ? firstT.title : "");
      await createNotification(assignee, email, title, body, ids[0], { ...(firstT || {}), assignee_name: assignee });
    }
    showToast(ids.length > 1 ? `✅ Assigned ${ids.length} selected tasks → ${assignee || "Unassigned"}!` : "Assignee updated & notified!");
    if (ids.length > 1) render();
  }));

  c.querySelectorAll("input[data-id]").forEach((i) => (i.onchange = async () => {
    const ids = getTargetIds(i.dataset.id);
    const due_date = i.value || null;
    const due_at = i.value ? i.value + "T17:00:00" : null;
    const { error } = await sb.from("tasks").update({ due_date, due_at }).in("id", ids);
    if (error) return showToast("⚠️ " + error.message);
    ids.forEach((id) => { const t = state.tasks.find((x) => x.id === id); if (t) { t.due_date = due_date; t.due_at = due_at; } });
    showToast(ids.length > 1 ? `✅ Deadline updated for ${ids.length} selected tasks!` : "Deadline updated");
    if (ids.length > 1) render();
  }));
}

function openNew() {
  populateAdminDropdowns();
  el("modal-title").textContent = "Add Task";
  el("f-id").value = ""; el("f-title").value = "";
  const dt = new Date(); dt.setHours(17, 0, 0, 0);
  if (el("f-due-at")) el("f-due-at").value = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  if (el("f-queue-order")) el("f-queue-order").value = 1;
  if (el("f-depends-on")) {
    el("f-depends-on").innerHTML = `<option value="">None (Ready Immediately)</option>` +
      state.tasks.filter((x) => !isDone(x) && x.status !== "NA").slice(0, 120).map((x) => `<option value="${esc(x.id)}">${esc(x.building)}: ${esc(x.title)}</option>`).join("");
    el("f-depends-on").value = "";
  }
  el("f-status").value = "Not Started"; el("f-priority").value = "Medium";
  el("f-track").value = "Production"; el("f-type").value = "daily";
  el("f-phase").value = "Daily / General"; el("f-hours").value = 2;
  el("f-rev").value = ""; el("f-url").value = ""; el("f-blocked").value = "";
  if (el("f-blocker-disc")) el("f-blocker-disc").value = "";
  if (el("f-rework-reason")) el("f-rework-reason").value = "";
  el("f-notes").value = ""; el("f-review-notes").value = ""; el("f-private-note").value = "";
  if (activeProject) el("f-project").value = activeProject;
  if (activeBuilding) el("f-building").value = activeBuilding;
  if (el("queue-impact-warn")) el("queue-impact-warn").classList.add("hidden");
  el("wrap-private-note").classList.toggle("hidden", !isAdmin());
  el("btn-delete-task").classList.add("hidden");
  el("btn-open-comments").classList.add("hidden");
  el("task-modal").classList.remove("hidden");
}

function openEdit(id) {
  const t = state.tasks.find((x) => x.id === id); if (!t) return;
  populateAdminDropdowns();
  el("modal-title").textContent = "Edit Task";
  el("f-id").value = t.id; el("f-title").value = t.title || "";
  el("f-project").value = t.project || ""; el("f-building").value = t.building || "";
  el("f-assignee").value = t.assignee_name || "";
  if (el("f-due-at")) {
    if (t.due_at) {
      const d = new Date(t.due_at);
      el("f-due-at").value = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    } else if (t.due_date) {
      el("f-due-at").value = `${t.due_date}T17:00`;
    } else {
      el("f-due-at").value = "";
    }
  }
  if (el("f-queue-order")) el("f-queue-order").value = t.queue_order && t.queue_order < 999 ? t.queue_order : 1;
  if (el("f-depends-on")) {
    el("f-depends-on").innerHTML = `<option value="">None (Ready Immediately)</option>` +
      state.tasks.filter((x) => x.id !== id && x.status !== "NA").slice(0, 150).map((x) => `<option value="${esc(x.id)}">${esc(x.building)}: ${esc(x.title)}</option>`).join("");
    el("f-depends-on").value = t.depends_on || "";
  }
  el("f-track").value = t.track || "Production"; el("f-status").value = t.status || "Not Started";
  el("f-phase").value = t.phase || "Daily / General"; el("f-priority").value = t.priority || "Medium";
  el("f-type").value = t.type || "checklist"; el("f-hours").value = t.est_hours ?? 4;
  el("f-rev").value = t.revision || ""; el("f-url").value = t.attachment_url || "";
  el("f-blocked").value = t.blocked_reason || ""; el("f-notes").value = t.notes || "";
  if (el("f-blocker-disc")) el("f-blocker-disc").value = t.blocker_discipline || "";
  if (el("f-rework-reason")) el("f-rework-reason").value = t.rework_reason || "";
  el("f-review-notes").value = t.reviewer_notes || "";
  el("f-private-note").value = state.privateNotes[id] || "";
  if (el("queue-impact-warn")) el("queue-impact-warn").classList.add("hidden");
  el("wrap-private-note").classList.toggle("hidden", !isAdmin());
  el("btn-delete-task").classList.toggle("hidden", !isAdmin());
  el("btn-open-comments").classList.remove("hidden");
  el("btn-open-comments").onclick = () => openComments(id);
  el("task-modal").classList.remove("hidden");
}

el("task-form").onsubmit = async (e) => {
  e.preventDefault();
  const id = el("f-id").value, assignee = el("f-assignee").value, email = findEmailForName(assignee), type = el("f-type").value;
  const dueAtRaw = el("f-due-at")?.value || "";
  const due_at = dueAtRaw ? new Date(dueAtRaw).toISOString() : null;
  const due_date = dueAtRaw ? dueAtRaw.slice(0, 10) : null;
  const queue_order = Number(el("f-queue-order")?.value || 999);
  const depends_on = el("f-depends-on")?.value || null;
  const payload = {
    title: el("f-title").value.trim(),
    project: type === "general" ? "General" : el("f-project").value,
    building: type === "general" ? "GENERAL" : el("f-building").value,
    assignee_name: assignee, assignee_email: email, due_date, due_at,
    queue_order, depends_on,
    track: el("f-track").value, status: el("f-status").value, phase: el("f-phase").value,
    priority: el("f-priority").value, type, est_hours: Number(el("f-hours").value || 0),
    revision: el("f-rev").value.trim(), attachment_url: el("f-url").value.trim(),
    blocked_reason: el("f-blocked").value.trim(), notes: el("f-notes").value.trim(),
    blocker_discipline: el("f-blocker-disc")?.value || "",
    rework_reason: el("f-rework-reason")?.value || "",
    reviewer_notes: el("f-review-notes").value.trim(),
  };
  el("task-modal").classList.add("hidden");
  let taskId = id;
  if (id) {
    const prev = state.tasks.find((x) => x.id === id);
    const { error } = await sb.from("tasks").update(payload).eq("id", id);
    if (error) return showToast("⚠️ " + error.message);
    if (assignee && (!prev || prev.assignee_name !== assignee)) {
      await createNotification(assignee, email, "Task Assigned to You", `${payload.title} (${payload.building})`, taskId, { ...payload, dueDate: payload.due_date || "" });
    }
  } else {
    taskId = "d-" + Date.now();
    const { error } = await sb.from("tasks").insert({ id: taskId, ...payload });
    if (error) return showToast("⚠️ " + error.message);
    if (assignee) {
      await createNotification(assignee, email, "New Task Assigned", `${payload.title} (${payload.building})`, taskId, { ...payload, dueDate: payload.due_date || "" });
    }
  }
  if (isAdmin()) {
    const pnote = el("f-private-note").value.trim();
    if (pnote || state.privateNotes[taskId]) {
      await sb.from("task_private_notes").upsert({ task_id: taskId, note: pnote });
      state.privateNotes[taskId] = pnote;
    }
  }
  showToast("✅ Saved!");
};

el("btn-delete-task").onclick = async () => {
  const id = el("f-id").value; if (!id) return;
  el("task-modal").classList.add("hidden");
  await sb.from("tasks").delete().eq("id", id);
  showToast("Deleted");
};

function exportExcel() {
  const rows = workspaceTasks().map((t) => ({
    ID: t.id, Project: t.project, Building: t.building, Phase: t.phase, Title: t.title,
    AssignedTo: t.assignee_name, Status: t.status, Priority: t.priority,
    EstHours: t.est_hours, ActualHours: t.actual_hours, Revision: t.revision,
    DueDate: t.due_date, CompletedAt: t.completed_at, Notes: t.notes, Type: t.type,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Tasks");
  XLSX.writeFile(wb, `HVAC_Tasks_${TODAY}.xlsx`);
  showToast("✅ Excel exported!");
}

// ================= EVENTS & AUTH =================
el("btn-new-task").onclick = openNew;
el("btn-close-modal").onclick = () => el("task-modal").classList.add("hidden");
el("btn-cancel-modal").onclick = () => el("task-modal").classList.add("hidden");
el("btn-export-excel").onclick = exportExcel;
el("btn-print-report").onclick = () => { switchView("overview"); setTimeout(() => window.print(), 200); };
el("btn-theme").onclick = () => { isDark = !isDark; localStorage.setItem("hvac_dark", isDark ? "1" : "0"); applyThemeAndLang(); render(); };
el("btn-lang").onclick = () => { lang = lang === "ar" ? "en" : "ar"; localStorage.setItem("hvac_lang", lang); applyThemeAndLang(); render(); };
el("btn-notif").onclick = () => el("notif-dropdown").classList.toggle("hidden");
el("btn-notif-read-all").onclick = async () => {
  const ids = state.notifications.filter((n) => !n.is_read).map((n) => n.id);
  if (ids.length) await sb.from("notifications").update({ is_read: true }).in("id", ids);
  fetchAllData();
};
["search-input","filter-project","filter-building","filter-assignee","filter-status","filter-type"].forEach((id) => {
  el(id).addEventListener("input", render); el(id).addEventListener("change", render);
});
el("btn-clear-filters").onclick = () => {
  el("search-input").value = ""; activeChip = ""; activeProject = ""; activeBuilding = "";
  document.querySelectorAll(".qchip").forEach((b) => b.classList.remove("active"));
  ["filter-project","filter-building","filter-assignee","filter-status","filter-type"].forEach((id) => (el(id).value = ""));
  render();
};
document.querySelectorAll(".qchip").forEach((chip) => (chip.onclick = () => {
  activeChip = activeChip === chip.dataset.chip ? "" : chip.dataset.chip;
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
  currentUser = prof || { id: user.id, email: user.email, name: user.user_metadata?.name || user.email.split("@")[0], role: "member", team_id: null };
  el("login-screen").classList.add("hidden");
  el("app-shell").classList.remove("hidden");
  buildNav();
  await fetchAllData();
  subscribeRealtime();
  // Jump directly to deep-linked task from Teams notification (?task=<id>)
  if (deepLinkTaskId) {
    const target = state.tasks.find((x) => x.id === deepLinkTaskId);
    if (target) {
      if (isManager()) {
        openEdit(target.id);
        deepLinkTaskId = "";
        sessionStorage.removeItem("hvac_deeplink");
      } else {
        if (target.status === "Ready for Review") memberTab = "review";
        else if (isDone(target)) memberTab = "done";
        else memberTab = "active";
        render();
      }
    }
  }
}

el("login-form").onsubmit = async (e) => {
  e.preventDefault(); if (!sb) return;
  el("login-error").classList.add("hidden");
  const btn = el("btn-login-submit"); btn.disabled = true; btn.textContent = "Signing in...";
  try {
    const { data, error } = await sb.auth.signInWithPassword({ email: el("login-email").value.trim(), password: el("login-password").value });
    if (error) { el("login-error").textContent = error.message; el("login-error").classList.remove("hidden"); return; }
    await startSession(data.session);
  } finally { btn.disabled = false; btn.textContent = "Sign In"; }
};

applyThemeAndLang();
(async () => {
  if (!isConfigured) { el("config-warn").classList.remove("hidden"); el("btn-login-submit").disabled = true; return; }
  const { data } = await sb.auth.getSession();
  if (data && data.session) await startSession(data.session);
})();
