// HVAC Task Hub PRO — GitHub Pages + Supabase (Realtime + Strict RLS)
const cfg = window.HVAC_CONFIG || {};
const isConfigured = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_URL.includes("YOUR_PROJECT_ID");

const sb = isConfigured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
const TODAY = new Date().toISOString().slice(0, 10);

let currentUser = null; // { id, name, email, role }
let state = {
  tasks: [],
  profiles: [],
  directory: [],
  buildings: [],
  projects: [],
  phases: [],
  statuses: ["Not Started", "In Progress", "Completed", "NA"],
};
let currentView = "overview";
let realtimeChannel = null;

const el = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

function showToast(msg) {
  const t = el("toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2600);
}

function getSchedule(t) {
  if (t.status === "Completed") return { code: "completed", label: "DONE" };
  if (t.status === "NA") return { code: "na", label: "NA" };
  if (!t.due_date) return { code: "none", label: "" };
  if (t.due_date < TODAY) return { code: "overdue", label: "OVERDUE" };
  const d = Math.round((new Date(t.due_date) - new Date(TODAY)) / 86400000);
  if (d <= 3) return { code: "soon", label: d === 0 ? "TODAY" : `${d}d LEFT` };
  return { code: "ok", label: `${d}d` };
}

function statusPill(s) {
  const m = { "Completed": "pill-completed", "In Progress": "pill-inprogress", "Not Started": "pill-notstarted", "NA": "pill-na" };
  return `<span class="pill ${m[s] || "pill-notstarted"}">${esc(s)}</span>`;
}

function teamNames() {
  const set = new Set();
  state.profiles.filter((p) => p.role !== "admin").forEach((p) => set.add(p.name));
  state.directory.filter((d) => d.role !== "admin").forEach((d) => set.add(d.name));
  state.tasks.forEach((t) => { if (t.assignee_name) set.add(t.assignee_name); });
  return Array.from(set).sort();
}

function buildNav() {
  const nav = el("sidebar-nav");
  if (currentUser.role === "admin") {
    el("role-sub").textContent = "Admin Console";
    el("btn-new-task").classList.remove("hidden");
    el("btn-export-excel").classList.remove("hidden");
    nav.innerHTML = `
      <button class="nav-item active" data-view="overview">📊 Overview</button>
      <button class="nav-item" data-view="daily">⚡ Daily Tasks <span class="nav-badge" id="badge-daily">0</span></button>
      <button class="nav-item" data-view="kanban">🗂️ Kanban Board</button>
      <button class="nav-item" data-view="table">📋 All Tasks <span class="nav-badge muted" id="badge-all">0</span></button>
      <button class="nav-item" data-view="team">👥 Team View</button>
      <button class="nav-item" data-view="settings">⚙️ Projects &amp; Team</button>`;
    currentView = "overview";
  } else {
    el("role-sub").textContent = "Engineer Portal";
    el("btn-new-task").classList.add("hidden");
    el("btn-export-excel").classList.add("hidden");
    nav.innerHTML = `
      <button class="nav-item active" data-view="my-actions">✅ My Actions <span class="nav-badge" id="badge-my">0</span></button>
      <button class="nav-item" data-view="my-password">🔑 Change Password</button>`;
    currentView = "my-actions";
  }
  nav.querySelectorAll(".nav-item").forEach((b) => {
    b.onclick = () => switchView(b.dataset.view);
  });
}

function switchView(v) {
  currentView = v;
  document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === v));
  render();
}

async function fetchAllData() {
  const reqs = [
    sb.from("tasks").select("*").order("created_at", { ascending: false }),
    sb.from("projects").select("*").order("name"),
    sb.from("buildings").select("*").order("name"),
    sb.from("phases").select("*").order("sort_order"),
    sb.from("profiles").select("*").order("name"),
  ];
  if (currentUser && currentUser.role === "admin") {
    reqs.push(sb.from("team_directory").select("*").order("name"));
  }
  const [tasksRes, projRes, bldRes, phRes, profRes, dirRes] = await Promise.all(reqs);
  if (tasksRes.error) throw tasksRes.error;
  state.tasks = tasksRes.data || [];
  state.projects = (projRes.data || []).map((p) => p.name);
  state.buildings = (bldRes.data || []).map((b) => b.name);
  state.phases = (phRes.data || []).map((p) => p.name);
  state.profiles = profRes.data || [];
  state.directory = (dirRes && dirRes.data) ? dirRes.data : [];
  render();
}

function subscribeRealtime() {
  if (realtimeChannel) sb.removeChannel(realtimeChannel);
  realtimeChannel = sb
    .channel("tasks-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, () => {
      fetchAllData();
    })
    .subscribe();
}

function render() {
  const c = el("view-container");
  el("today-label").textContent = "Today: " + TODAY;
  el("user-label").textContent = `${currentUser.name} (${currentUser.role})`;

  if (currentUser.role !== "admin") {
    el("filters-bar").classList.add("hidden");
    const bm = el("badge-my");
    if (bm) bm.textContent = state.tasks.filter((t) => t.status !== "Completed" && t.status !== "NA").length;
    if (currentView === "my-password") {
      el("view-title").textContent = "Change Password";
      return renderPasswordOnly(c);
    }
    el("view-title").textContent = "My Assigned Actions";
    return renderMemberActions(c);
  }

  populateAdminDropdowns();
  const titles = { overview: "Overview", daily: "Daily Tasks", kanban: "Kanban Board", table: "All Tasks", team: "Team View", settings: "Projects & Team" };
  el("view-title").textContent = titles[currentView] || "Overview";
  el("filters-bar").classList.toggle("hidden", currentView === "settings");
  const tasks = getFilteredAdmin();
  if (currentView === "overview") return renderOverview(c, tasks);
  if (currentView === "daily") return renderDaily(c, tasks);
  if (currentView === "kanban") return renderKanban(c, tasks);
  if (currentView === "table") return renderTable(c, tasks);
  if (currentView === "team") return renderTeam(c, tasks);
  if (currentView === "settings") return renderSettings(c);
}

// ================= MEMBER VIEW (RLS-ENFORCED) =================
function renderMemberActions(c) {
  const q = el("search-input").value.trim().toLowerCase();
  const list = state.tasks.filter((t) => {
    if (t.status === "NA") return false;
    if (!q) return true;
    return `${t.title} ${t.building} ${t.notes} ${t.phase}`.toLowerCase().includes(q);
  });
  const open = list.filter((t) => t.status !== "Completed");
  const ip = open.filter((t) => t.status === "In Progress").length;
  const done = list.filter((t) => t.status === "Completed").length;
  const late = open.filter((t) => t.due_date && t.due_date < TODAY).length;

  const sorted = [...list].sort((a, b) => {
    if (a.status === "Completed" && b.status !== "Completed") return 1;
    if (a.status !== "Completed" && b.status === "Completed") return -1;
    if (a.type === "daily" && b.type !== "daily") return -1;
    if (a.type !== "daily" && b.type === "daily") return 1;
    return (a.due_date || "9999").localeCompare(b.due_date || "9999");
  });

  const cards = sorted.length ? sorted.map((t) => {
    const sch = getSchedule(t);
    const cls = sch.code === "overdue" ? "overdue" : t.type === "daily" ? "daily" : "";
    return `
      <div class="action-card ${cls}">
        <div class="action-head">
          <div>
            <div class="action-title">${t.type === "daily" ? "⚡ " : ""}${esc(t.title)}</div>
            <div style="font-size:12px;color:var(--text-muted);margin-top:3px;">
              Building: <strong>${esc(t.building)}</strong> · Track: ${esc(t.track)} · Due: <strong>${esc(t.due_date || "No date")}</strong>
            </div>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <span class="pill pill-${(t.priority || "Medium").toLowerCase()}">${esc(t.priority || "Medium")}</span>
            ${sch.code === "overdue" ? `<span class="pill pill-overdue">OVERDUE</span>` : ""}
            ${statusPill(t.status)}
          </div>
        </div>
        <div class="action-controls">
          <select id="m-status-${t.id}">
            <option value="Not Started" ${t.status === "Not Started" ? "selected" : ""}>Not Started</option>
            <option value="In Progress" ${t.status === "In Progress" ? "selected" : ""}>In Progress</option>
            <option value="Completed" ${t.status === "Completed" ? "selected" : ""}>Completed</option>
          </select>
          <textarea id="m-notes-${t.id}" rows="2" placeholder="Write your response / update / comment here...">${esc(t.notes)}</textarea>
          <button class="btn-primary" data-member-save="${t.id}">Save Response</button>
        </div>
      </div>`;
  }).join("") : `<div class="empty-state">No tasks assigned to you right now. 🎉</div>`;

  c.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card info"><div class="kpi-label">My Open Tasks</div><div class="kpi-val">${open.length}</div></div>
      <div class="kpi-card warn"><div class="kpi-label">In Progress</div><div class="kpi-val">${ip}</div></div>
      <div class="kpi-card danger"><div class="kpi-label">Overdue</div><div class="kpi-val">${late}</div></div>
      <div class="kpi-card success"><div class="kpi-label">Completed</div><div class="kpi-val">${done}</div></div>
    </div>
    ${cards}`;

  c.querySelectorAll("[data-member-save]").forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.dataset.memberSave;
      const status = el("m-status-" + id).value;
      const notes = el("m-notes-" + id).value.trim();
      btn.disabled = true; btn.textContent = "Saving...";
      const { error } = await sb.from("tasks").update({ status, notes }).eq("id", id);
      if (error) {
        showToast("⚠️ " + error.message);
      } else {
        const local = state.tasks.find((x) => x.id === id);
        if (local) { local.status = status; local.notes = notes; }
        showToast("✅ Response saved live!");
        render();
      }
    };
  });
}

function renderPasswordOnly(c) {
  c.innerHTML = `
    <div class="panel" style="max-width:440px;">
      <h3>🔑 Change My Password</h3>
      <div class="form-group">
        <label>New Password (min 6 chars)</label>
        <input type="password" id="my-new-pw" placeholder="Enter new password" />
      </div>
      <button class="btn-primary" id="btn-save-my-pw">Update Password</button>
    </div>`;
  el("btn-save-my-pw").onclick = async () => {
    const pw = el("my-new-pw").value;
    if (pw.length < 6) return showToast("⚠️ Min 6 characters");
    const { error } = await sb.auth.updateUser({ password: pw });
    if (error) showToast("⚠️ " + error.message);
    else { el("my-new-pw").value = ""; showToast("✅ Password updated!"); }
  };
}

// ================= ADMIN VIEWS =================
function populateAdminDropdowns() {
  const names = teamNames();
  const prevB = el("filter-building").value;
  el("filter-building").innerHTML = `<option value="">All Buildings</option>` + state.buildings.map((b) => `<option value="${esc(b)}">${esc(b)}</option>`).join("");
  el("filter-building").value = prevB;

  const prevA = el("filter-assignee").value;
  el("filter-assignee").innerHTML = `<option value="">All Team</option>` + names.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("");
  el("filter-assignee").value = prevA;

  el("f-project").innerHTML = (state.projects.length ? state.projects : ["Master HVAC Project"]).map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("");
  el("f-building").innerHTML = state.buildings.map((b) => `<option value="${esc(b)}">${esc(b)}</option>`).join("");
  el("f-assignee").innerHTML = `<option value="">Unassigned</option>` + names.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("");
  el("f-phase").innerHTML = state.phases.map((ph) => `<option value="${esc(ph)}">${esc(ph)}</option>`).join("") + `<option value="Daily / General">Daily / General</option>`;

  const bd = el("badge-daily"), ba = el("badge-all");
  if (bd) bd.textContent = state.tasks.filter((t) => t.type === "daily" && t.status !== "Completed" && t.status !== "NA").length;
  if (ba) ba.textContent = state.tasks.length;
}

function getFilteredAdmin() {
  const q = el("search-input").value.trim().toLowerCase();
  const b = el("filter-building").value;
  const a = el("filter-assignee").value;
  const tr = el("filter-track").value;
  const st = el("filter-status").value;
  const ty = el("filter-type").value;
  return state.tasks.filter((t) => {
    if (b && t.building !== b) return false;
    if (a && t.assignee_name !== a) return false;
    if (tr && t.track !== tr) return false;
    if (st && t.status !== st) return false;
    if (ty && t.type !== ty) return false;
    if (q && !`${t.title} ${t.notes} ${t.building} ${t.assignee_name} ${t.phase}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

function renderOverview(c, tasks) {
  const appl = tasks.filter((t) => t.status !== "NA");
  const comp = appl.filter((t) => t.status === "Completed").length;
  const ip = appl.filter((t) => t.status === "In Progress").length;
  const overdue = appl.filter((t) => t.status !== "Completed" && t.due_date && t.due_date < TODAY).length;
  const dailyOpen = tasks.filter((t) => t.type === "daily" && t.status !== "Completed" && t.status !== "NA").length;
  const pct = appl.length ? Math.round((comp / appl.length) * 100) : 0;

  const bRows = state.buildings.map((b) => {
    const bt = state.tasks.filter((t) => t.building === b && t.status !== "NA");
    const bc = bt.filter((t) => t.status === "Completed").length;
    const bp = bt.length ? Math.round((bc / bt.length) * 100) : 0;
    const bo = bt.filter((t) => t.status !== "Completed" && t.due_date && t.due_date < TODAY).length;
    return `<div class="b-row"><div class="b-name" data-jb="${esc(b)}">${esc(b)}</div><div class="progress-track"><div class="progress-fill" style="width:${bp}%"></div></div><div class="b-stats"><strong>${bp}%</strong> · ${bc}/${bt.length} ${bo ? `<span style="color:var(--danger)">(${bo} late)</span>` : ""}</div></div>`;
  }).join("");

  const tRows = teamNames().map((p) => {
    const pt = state.tasks.filter((t) => t.assignee_name === p && t.status !== "NA");
    const open = pt.filter((t) => t.status !== "Completed").length;
    const late = pt.filter((t) => t.status !== "Completed" && t.due_date && t.due_date < TODAY).length;
    const daily = pt.filter((t) => t.type === "daily" && t.status !== "Completed").length;
    return `<div class="b-row" style="grid-template-columns:130px 1fr 110px;"><div class="b-name" data-ja="${esc(p)}">${esc(p)}</div><div style="font-size:12px;color:var(--text-muted)">${open} open · ${daily} daily</div><div class="b-stats">${late ? `<span class="pill pill-overdue">${late} overdue</span>` : `<span class="pill pill-completed">On track</span>`}</div></div>`;
  }).join("");

  c.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card info"><div class="kpi-label">Overall Completion</div><div class="kpi-val">${pct}%</div><div class="kpi-sub">${comp} of ${appl.length}</div></div>
      <div class="kpi-card warn"><div class="kpi-label">Open Daily Tasks</div><div class="kpi-val">${dailyOpen}</div></div>
      <div class="kpi-card"><div class="kpi-label">In Progress</div><div class="kpi-val">${ip}</div></div>
      <div class="kpi-card danger"><div class="kpi-label">Overdue</div><div class="kpi-val">${overdue}</div></div>
      <div class="kpi-card success"><div class="kpi-label">Completed</div><div class="kpi-val">${comp}</div></div>
    </div>
    <div class="grid-2">
      <div class="panel"><h3>🏢 Progress by Building</h3>${bRows}</div>
      <div class="panel"><h3>👥 Team Workload</h3>${tRows}</div>
    </div>`;
  c.querySelectorAll("[data-jb]").forEach((n) => n.onclick = () => { el("filter-building").value = n.dataset.jb; switchView("table"); });
  c.querySelectorAll("[data-ja]").forEach((n) => n.onclick = () => { el("filter-assignee").value = n.dataset.ja; switchView("kanban"); });
}

function findEmailForName(name) {
  const target = String(name || "").toLowerCase();
  const p = state.profiles.find((x) => x.name.toLowerCase() === target);
  if (p) return p.email;
  const d = state.directory.find((x) => x.name.toLowerCase() === target);
  return d ? d.email : "";
}

function inlineAssignee(t) {
  return `<select data-ia="${t.id}"><option value="">Unassigned</option>${teamNames().map((p) => `<option value="${esc(p)}" ${t.assignee_name === p ? "selected" : ""}>${esc(p)}</option>`).join("")}</select>`;
}
function inlineStatus(t) {
  return `<select data-is="${t.id}">${state.statuses.map((s) => `<option value="${esc(s)}" ${t.status === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>`;
}

function renderDaily(c, tasks) {
  const daily = tasks.filter((t) => t.type === "daily");
  const rows = daily.length ? daily.map((t) => {
    const sch = getSchedule(t);
    return `<tr>
      <td><span class="pill pill-daily">Daily</span></td>
      <td class="task-title-cell" data-edit="${t.id}">${esc(t.title)}${t.notes ? `<div style="font-size:11px;color:var(--text-muted);font-weight:400">${esc(t.notes)}</div>` : ""}</td>
      <td><strong>${esc(t.building)}</strong></td>
      <td>${inlineAssignee(t)}</td>
      <td>${inlineStatus(t)}</td>
      <td><span class="pill pill-${(t.priority || "Medium").toLowerCase()}">${esc(t.priority || "Medium")}</span></td>
      <td><input type="date" value="${esc(t.due_date || "")}" data-id="${t.id}" /> ${sch.code === "overdue" ? `<span class="pill pill-overdue">LATE</span>` : ""}</td>
    </tr>`;
  }).join("") : `<tr><td colspan="7" class="empty-state">No daily tasks yet — add one above! ⚡</td></tr>`;

  c.innerHTML = `
    <form class="quick-bar" id="qa-form">
      <input type="text" id="q-title" required placeholder="⚡ Quick daily task..." />
      <select id="q-b">${state.buildings.map((b) => `<option value="${esc(b)}">${esc(b)}</option>`).join("")}</select>
      <select id="q-a"><option value="">Unassigned</option>${teamNames().map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("")}</select>
      <select id="q-p"><option value="High">High</option><option value="Medium" selected>Medium</option><option value="Low">Low</option></select>
      <input type="date" id="q-d" value="${TODAY}" />
      <button type="submit" class="btn-primary">+ Add</button>
    </form>
    <div class="table-wrap"><table><thead><tr><th>Type</th><th>Task / Response</th><th>Building</th><th>Assigned To</th><th>Status</th><th>Priority</th><th>Due Date</th></tr></thead><tbody>${rows}</tbody></table></div>`;

  el("qa-form").onsubmit = async (e) => {
    e.preventDefault();
    const title = el("q-title").value.trim();
    if (!title) return;
    const assignee = el("q-a").value;
    const { error } = await sb.from("tasks").insert({
      id: "d-" + Date.now(),
      project: state.projects[0] || "Master HVAC Project",
      building: el("q-b").value,
      track: "Production",
      phase: "Daily / General",
      title,
      assignee_name: assignee,
      assignee_email: findEmailForName(assignee),
      status: "Not Started",
      priority: el("q-p").value,
      due_date: el("q-d").value || null,
      notes: "",
      type: "daily",
    });
    if (error) showToast("⚠️ " + error.message);
    else showToast("✅ Daily task saved live!");
  };
  bindInline(c);
}

function renderKanban(c, tasks) {
  const limit = 80;
  c.innerHTML = `<div class="kanban">${["Not Started", "In Progress", "Completed", "NA"].map((st) => {
    const col = tasks.filter((t) => t.status === st);
    const cards = col.slice(0, limit).map((t) => {
      const sch = getSchedule(t);
      return `<div class="k-card ${t.type === "daily" ? "daily-card" : ""}" draggable="true" data-drag="${t.id}" data-edit="${t.id}">
        <div class="k-title">${esc(t.title)}</div>
        <div class="k-meta">${t.type === "daily" ? `<span class="pill pill-daily">Daily</span>` : ""}<span class="pill pill-notstarted">${esc(t.building)}</span>${sch.code === "overdue" ? `<span class="pill pill-overdue">OVERDUE</span>` : ""}</div>
        <div class="k-foot"><span>👤 ${esc(t.assignee_name || "Unassigned")}</span><span>${esc(t.due_date || "")}</span></div>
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
      const newStatus = col.dataset.drop;
      const { error } = await sb.from("tasks").update({ status: newStatus }).eq("id", id);
      if (error) showToast("⚠️ " + error.message);
      else showToast("Moved to " + newStatus);
    });
  });
}

function renderTable(c, tasks) {
  const rows = tasks.map((t) => {
    const sch = getSchedule(t);
    return `<tr>
      <td>${t.type === "daily" ? `<span class="pill pill-daily">Daily</span>` : esc(t.task_no || "")}</td>
      <td><strong>${esc(t.building)}</strong></td>
      <td style="font-size:11.5px;color:var(--text-muted)">${esc(t.track)}</td>
      <td class="task-title-cell" data-edit="${t.id}">${esc(t.title)}${t.notes ? `<div style="font-size:11px;color:var(--text-muted);font-weight:400">${esc(t.notes)}</div>` : ""}</td>
      <td>${inlineAssignee(t)}</td>
      <td>${inlineStatus(t)}</td>
      <td><input type="date" value="${esc(t.due_date || "")}" data-id="${t.id}" /></td>
      <td>${sch.label ? `<span class="pill pill-${sch.code === "overdue" ? "overdue" : sch.code === "soon" ? "soon" : sch.code === "completed" ? "completed" : "notstarted"}">${sch.label}</span>` : ""}</td>
    </tr>`;
  }).join("");
  c.innerHTML = `<div style="margin-bottom:8px;font-size:12.5px;color:var(--text-muted)">Showing <strong>${tasks.length}</strong> tasks</div><div class="table-wrap"><table><thead><tr><th>#</th><th>Building</th><th>Track</th><th>Task / Notes</th><th>Assigned To</th><th>Status</th><th>Deadline</th><th>Alert</th></tr></thead><tbody>${rows || `<tr><td colspan="8" class="empty-state">No tasks found</td></tr>`}</tbody></table></div>`;
  bindInline(c);
}

function renderTeam(c, tasks) {
  c.innerHTML = `<div class="team-grid">${teamNames().map((person) => {
    const pt = tasks.filter((t) => t.assignee_name === person && t.status !== "NA");
    const open = pt.filter((t) => t.status !== "Completed");
    const comp = pt.filter((t) => t.status === "Completed").length;
    const late = open.filter((t) => t.due_date && t.due_date < TODAY).length;
    const init = person.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
    const list = open.slice(0, 20).map((t) => `<div class="mini-item"><span class="t" data-edit="${t.id}">${t.type === "daily" ? "⚡ " : ""}${esc(t.title)} <small style="color:var(--text-muted)">(${esc(t.building)})</small></span>${t.due_date && t.due_date < TODAY ? `<span class="pill pill-overdue">Late</span>` : statusPill(t.status)}</div>`).join("");
    return `<div class="team-card"><div class="team-head"><div class="avatar">${esc(init)}</div><div><div class="team-name">${esc(person)}</div><div class="team-sub">${open.length} open · ${comp} done · ${late} overdue</div></div></div><div class="mini-list">${list || `<div class="empty-state" style="padding:14px">All caught up! 🎉</div>`}</div></div>`;
  }).join("")}</div>`;
  c.querySelectorAll("[data-edit]").forEach((n) => n.onclick = () => openEdit(n.dataset.edit));
}

function renderSettings(c) {
  const profRows = state.profiles.map((p) => `
    <tr>
      <td><input type="text" value="${esc(p.name)}" data-prof-name="${esc(p.id)}" style="padding:5px 8px;border:1px solid var(--border);border-radius:6px;width:100%;min-width:140px;" /></td>
      <td style="font-size:12.5px;color:var(--text-muted);">${esc(p.email)}</td>
      <td>
        <select data-prof-role="${esc(p.id)}">
          <option value="member" ${p.role === "member" ? "selected" : ""}>member</option>
          <option value="admin" ${p.role === "admin" ? "selected" : ""}>admin</option>
        </select>
      </td>
      <td><button class="btn-primary" style="padding:6px 12px;font-size:12px;" data-save-prof="${esc(p.id)}">Save</button></td>
    </tr>`).join("");

  const dirRows = state.directory.map((d) => `
    <tr>
      <td><strong>${esc(d.name)}</strong></td>
      <td>${esc(d.email)}</td>
      <td><span class="pill pill-notstarted">${esc(d.role)}</span></td>
      <td><button class="btn-ghost" style="color:var(--danger);" data-del-dir="${esc(d.email)}">Remove</button></td>
    </tr>`).join("");

  c.innerHTML = `
    <div class="panel">
      <h3>👥 Active Team Accounts (Edit Name &amp; Role)</h3>
      <div style="font-size:12.5px;color:var(--text-muted);margin-bottom:10px;">
        Edit any signed-up engineer's name or role (<code>admin</code> / <code>member</code>) directly here. Changes apply immediately.
      </div>
      <div class="table-wrap" style="box-shadow:none;">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr></thead>
          <tbody>${profRows || `<tr><td colspan="4" class="empty-state">No signed-up profiles yet</td></tr>`}</tbody>
        </table>
      </div>
    </div>

    <div class="panel">
      <h3>➕ Add New Team Member (Pre-approved Directory)</h3>
      <div style="font-size:12.5px;color:var(--text-muted);margin-bottom:10px;">
        1) Add the engineer below so their name, email &amp; role are ready and appear in task dropdowns immediately.<br/>
        2) Create their login password once in
        <a href="https://supabase.com/dashboard/project/hbiegykhbpsfwscbayvb/auth/users" target="_blank" rel="noopener" style="color:var(--primary);font-weight:600;">Supabase → Authentication → Users</a>
        (check <strong>Auto Confirm User</strong>) — their profile links automatically!
      </div>
      <div class="table-wrap" style="box-shadow:none;margin-bottom:12px;">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr></thead>
          <tbody>${dirRows || `<tr><td colspan="4" class="empty-state">No directory entries yet</td></tr>`}</tbody>
        </table>
      </div>
      <div class="inline-add">
        <input type="text" id="new-dir-name" placeholder="Engineer name (e.g., Wael, Esraa)..." />
        <input type="email" id="new-dir-email" placeholder="engineer@company.com" />
        <select id="new-dir-role" style="max-width:130px;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:#fff;">
          <option value="member">member</option>
          <option value="admin">admin</option>
        </select>
        <button class="btn-primary" id="btn-add-dir">+ Add Member</button>
      </div>
    </div>

    <div class="settings-grid">
      <div class="panel">
        <h3>🏢 Buildings / Zones</h3>
        <div class="chip-list">${state.buildings.map((b) => `<span class="chip">${esc(b)}</span>`).join("")}</div>
        <div class="inline-add"><input type="text" id="new-b" placeholder="e.g., TOWER A" /><button class="btn-primary" id="btn-add-b">Add</button></div>
      </div>
      <div class="panel">
        <h3>📁 Projects</h3>
        <div class="chip-list">${state.projects.map((p) => `<span class="chip">${esc(p)}</span>`).join("")}</div>
        <div class="inline-add"><input type="text" id="new-p" placeholder="Project name..." /><button class="btn-primary" id="btn-add-p">Add</button></div>
      </div>
    </div>`;

  c.querySelectorAll("[data-save-prof]").forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.dataset.saveProf;
      const name = c.querySelector(`[data-prof-name="${CSS.escape(id)}"]`).value.trim();
      const role = c.querySelector(`[data-prof-role="${CSS.escape(id)}"]`).value;
      if (!name) return showToast("⚠️ Name cannot be empty");
      const { error } = await sb.from("profiles").update({ name, role }).eq("id", id);
      if (error) return showToast("⚠️ " + error.message);
      const prof = state.profiles.find((x) => x.id === id);
      if (prof && prof.email) {
        await sb.from("team_directory").upsert({ email: prof.email.toLowerCase(), name, role });
      }
      showToast("✅ Member updated!");
      fetchAllData();
    };
  });

  c.querySelectorAll("[data-del-dir]").forEach((btn) => {
    btn.onclick = async () => {
      const email = btn.dataset.delDir;
      const { error } = await sb.from("team_directory").delete().eq("email", email);
      if (error) return showToast("⚠️ " + error.message);
      showToast("Removed " + email);
      fetchAllData();
    };
  });

  el("btn-add-dir").onclick = async () => {
    const name = el("new-dir-name").value.trim();
    const email = el("new-dir-email").value.trim().toLowerCase();
    const role = el("new-dir-role").value;
    if (!name || !email || !email.includes("@")) return showToast("⚠️ Enter valid name and email");
    const { error } = await sb.from("team_directory").upsert({ email, name, role });
    if (error) return showToast("⚠️ " + error.message);
    await sb.from("tasks").update({ assignee_email: email }).eq("assignee_name", name);
    showToast(`✅ Added ${name}! Now create their login in Supabase Auth.`);
    fetchAllData();
  };

  el("btn-add-b").onclick = async () => {
    const val = el("new-b").value.trim().toUpperCase();
    if (!val) return;
    const { error } = await sb.from("buildings").insert({ name: val, project_name: state.projects[0] || "Master HVAC Project" });
    if (error) showToast("⚠️ " + error.message);
    else { showToast("Added " + val); fetchAllData(); }
  };
  el("btn-add-p").onclick = async () => {
    const val = el("new-p").value.trim();
    if (!val) return;
    const { error } = await sb.from("projects").insert({ name: val });
    if (error) showToast("⚠️ " + error.message);
    else { showToast("Added " + val); fetchAllData(); }
  };
}

function bindInline(c) {
  c.querySelectorAll("[data-edit]").forEach((n) => n.onclick = () => openEdit(n.dataset.edit));
  c.querySelectorAll("[data-is]").forEach((sel) => sel.onchange = async () => {
    const { error } = await sb.from("tasks").update({ status: sel.value }).eq("id", sel.dataset.is);
    if (error) showToast("⚠️ " + error.message); else showToast("Status updated");
  });
  c.querySelectorAll("[data-ia]").forEach((sel) => sel.onchange = async () => {
    const assignee = sel.value;
    const { error } = await sb.from("tasks").update({ assignee_name: assignee, assignee_email: findEmailForName(assignee) }).eq("id", sel.dataset.ia);
    if (error) showToast("⚠️ " + error.message); else showToast("Assignee updated");
  });
  c.querySelectorAll("input[data-id]").forEach((inp) => inp.onchange = async () => {
    const { error } = await sb.from("tasks").update({ due_date: inp.value || null }).eq("id", inp.dataset.id);
    if (error) showToast("⚠️ " + error.message); else showToast("Deadline updated");
  });
}

function openNew() {
  populateAdminDropdowns();
  el("modal-title").textContent = "Add Daily Task";
  el("f-id").value = ""; el("f-title").value = ""; el("f-due").value = TODAY;
  el("f-status").value = "Not Started"; el("f-priority").value = "Medium";
  el("f-track").value = "Production"; el("f-type").value = "daily";
  el("f-phase").value = "Daily / General"; el("f-notes").value = "";
  el("btn-delete-task").classList.add("hidden");
  el("task-modal").classList.remove("hidden");
}

function openEdit(id) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) return;
  populateAdminDropdowns();
  el("modal-title").textContent = "Edit Task";
  el("f-id").value = t.id; el("f-title").value = t.title || "";
  el("f-project").value = t.project || state.projects[0] || "";
  el("f-building").value = t.building || "";
  el("f-assignee").value = t.assignee_name || "";
  el("f-due").value = t.due_date || "";
  el("f-track").value = t.track || "Production";
  el("f-status").value = t.status || "Not Started";
  el("f-phase").value = t.phase || "Daily / General";
  el("f-priority").value = t.priority || "Medium";
  el("f-type").value = t.type || "checklist";
  el("f-notes").value = t.notes || "";
  el("btn-delete-task").classList.remove("hidden");
  el("task-modal").classList.remove("hidden");
}

function exportExcel() {
  const rows = state.tasks.map((t) => ({
    ID: t.id, TaskNo: t.task_no, Project: t.project, Building: t.building,
    Track: t.track, Phase: t.phase, Title: t.title, AssignedTo: t.assignee_name,
    Status: t.status, Priority: t.priority, DueDate: t.due_date, Notes: t.notes, Type: t.type,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Tasks");
  XLSX.writeFile(wb, `HVAC_Tasks_${TODAY}.xlsx`);
  showToast("✅ Excel exported!");
}

// ================= BOOT & EVENTS =================
el("btn-new-task").onclick = openNew;
el("btn-close-modal").onclick = () => el("task-modal").classList.add("hidden");
el("btn-cancel-modal").onclick = () => el("task-modal").classList.add("hidden");
el("btn-export-excel").onclick = exportExcel;
["search-input", "filter-building", "filter-assignee", "filter-track", "filter-status", "filter-type"].forEach((id) => {
  el(id).addEventListener("input", render);
  el(id).addEventListener("change", render);
});
el("btn-clear-filters").onclick = () => {
  el("search-input").value = "";
  ["filter-building", "filter-assignee", "filter-track", "filter-status", "filter-type"].forEach((id) => (el(id).value = ""));
  render();
};

el("task-form").onsubmit = async (e) => {
  e.preventDefault();
  const id = el("f-id").value;
  const assignee = el("f-assignee").value;
  const payload = {
    title: el("f-title").value.trim(),
    project: el("f-project").value,
    building: el("f-building").value,
    assignee_name: assignee,
    assignee_email: findEmailForName(assignee),
    due_date: el("f-due").value || null,
    track: el("f-track").value,
    status: el("f-status").value,
    phase: el("f-phase").value,
    priority: el("f-priority").value,
    type: el("f-type").value,
    notes: el("f-notes").value.trim(),
  };
  el("task-modal").classList.add("hidden");
  if (id) {
    const { error } = await sb.from("tasks").update(payload).eq("id", id);
    if (error) showToast("⚠️ " + error.message); else showToast("Task updated");
  } else {
    const { error } = await sb.from("tasks").insert({ id: "d-" + Date.now(), ...payload });
    if (error) showToast("⚠️ " + error.message); else showToast("✅ Task added live!");
  }
};

el("btn-delete-task").onclick = async () => {
  const id = el("f-id").value;
  if (!id) return;
  el("task-modal").classList.add("hidden");
  const { error } = await sb.from("tasks").delete().eq("id", id);
  if (error) showToast("⚠️ " + error.message); else showToast("Task deleted");
};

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
  currentUser = prof || {
    id: user.id,
    email: user.email,
    name: user.user_metadata?.name || user.email.split("@")[0],
    role: "member",
  };
  el("login-screen").classList.add("hidden");
  el("app-shell").classList.remove("hidden");
  buildNav();
  await fetchAllData();
  subscribeRealtime();
}

el("login-form").onsubmit = async (e) => {
  e.preventDefault();
  if (!sb) return;
  el("login-error").classList.add("hidden");
  const btn = el("btn-login-submit");
  btn.disabled = true; btn.textContent = "Signing in...";
  try {
    const { data, error } = await sb.auth.signInWithPassword({
      email: el("login-email").value.trim(),
      password: el("login-password").value,
    });
    if (error) {
      el("login-error").textContent = error.message;
      el("login-error").classList.remove("hidden");
      return;
    }
    await startSession(data.session);
  } finally {
    btn.disabled = false; btn.textContent = "Sign In";
  }
};

(async () => {
  if (!isConfigured) {
    el("config-warn").classList.remove("hidden");
    el("btn-login-submit").disabled = true;
    return;
  }
  const { data } = await sb.auth.getSession();
  if (data && data.session) {
    await startSession(data.session);
  }
})();
