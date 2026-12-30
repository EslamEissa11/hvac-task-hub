// ============================================================================
// HVAC Task Hub PRO v6 — Timesheet, OT1/OT2, Deficit Offset, Leaves & Pro Suite
// Rules:
//  - Work week: Sun-Thu (Fri & Sat = OT2 weekend)
//  - Official Holidays (Admin managed) = OT2
//  - Required hours: 9h normal day | 4.5h Half-Day leave | 0h Full-Day leave / Weekend / Holiday
//  - Leave types: ONLY Annual & Sick (Full 1.0 or Half 0.5)
//  - Entry Types: Project/Task, General, Idle/Unassigned (present in office -> NOT deficit!)
//  - OT1 = hours > required on normal days; Deficit auto-deducted from OT1 first!
//  - Pro Suite: Utilization %, OT Approval, Lock Month, Custom Leave Balance,
//               Daily Drill-down, Idle Alert, Coverage Warning, Retroactive Leave,
//               Project Hour Budgets, Missing Days Radar, Project OT Share, Burnout Alert
// ============================================================================

let v6State = {
  tab: "log", // log | leaves | summary | matrix | holidays
  month: new Date().toISOString().slice(0, 7),
  selectedDate: new Date().toISOString().slice(0, 10),
  entries: [],
  leaves: [],
  holidays: [],
  lockedMonths: new Set(),
  otApprovals: {},
  loaded: false,
};

async function v6LoadData() {
  if (!sb || !currentUser) return;
  try {
    const [eRes, lRes, hRes, lmRes, otaRes] = await Promise.all([
      sb.from("timesheet_entries").select("*").order("log_date", { ascending: false }).order("created_at", { ascending: false }),
      sb.from("leave_requests").select("*").order("leave_date", { ascending: false }).order("created_at", { ascending: false }),
      sb.from("official_holidays").select("*").order("holiday_date", { ascending: true }),
      sb.from("locked_months").select("month_key"),
      sb.from("ot_approvals").select("*"),
    ]);
    v6State.entries = eRes.data || [];
    v6State.leaves = lRes.data || [];
    v6State.holidays = hRes.data || [];
    v6State.lockedMonths = new Set((lmRes.data || []).map((x) => x.month_key));
    v6State.otApprovals = {};
    (otaRes.data || []).forEach((x) => { v6State.otApprovals[`${x.month_key}||${x.engineer_name}`] = x.status; });
    v6State.loaded = true;
  } catch (e) {
    console.warn("v6 load error", e);
  }
}

function v6IsLocked(monthOrDate) {
  return v6State.lockedMonths.has(String(monthOrDate || "").slice(0, 7));
}

function v6IsWeekend(dateStr) {
  const d = new Date(dateStr + "T12:00:00");
  const dow = d.getDay(); // 5 = Fri, 6 = Sat
  return dow === 5 || dow === 6;
}

function v6IsHoliday(dateStr) {
  return v6State.holidays.some((h) => h.holiday_date === dateStr);
}

function v6GetApprovedLeaveForDay(engName, dateStr) {
  return v6State.leaves.filter((l) => l.engineer_name === engName && l.leave_date === dateStr && l.status === "Approved");
}

function v6ComputeDay(engName, dateStr) {
  const dayEntries = v6State.entries.filter((e) => e.engineer_name === engName && e.log_date === dateStr);
  const logged = dayEntries.reduce((s, e) => s + Number(e.hours || 0), 0);
  const idle = dayEntries.filter((e) => e.entry_type === "idle").reduce((s, e) => s + Number(e.hours || 0), 0);

  const weekend = v6IsWeekend(dateStr);
  const holiday = v6IsHoliday(dateStr);
  const leaves = v6GetApprovedLeaveForDay(engName, dateStr);
  const leaveFrac = Math.min(1, leaves.reduce((s, l) => s + Number(l.day_fraction || 1), 0));

  if (weekend || holiday) {
    return { date: dateStr, logged, idle, required: 0, ot1: 0, ot2: logged, deficit: 0, tag: holiday ? "Holiday (OT2)" : "Weekend (OT2)", leaveFrac };
  }
  const required = leaveFrac >= 1 ? 0 : (leaveFrac === 0.5 ? 4.5 : 9);
  const ot1 = Math.max(0, logged - required);
  const deficit = Math.max(0, required - logged);
  const tag = leaveFrac >= 1 ? "Full Leave" : (leaveFrac === 0.5 ? "Half Leave (4.5h)" : "Work Day (9h)");
  return { date: dateStr, logged, idle, required, ot1, ot2: 0, deficit, tag, leaveFrac };
}

function v6MonthDates(monthStr) {
  const [y, m] = monthStr.split("-").map(Number);
  const days = new Date(y, m, 0).getDate();
  const out = [];
  const today = new Date().toISOString().slice(0, 10);
  for (let d = 1; d <= days; d++) {
    const ds = `${monthStr}-${String(d).padStart(2, "0")}`;
    if (ds <= today) out.push(ds);
  }
  return out;
}

function v6ComputeMonthlyEngineer(engName, monthStr) {
  const dates = v6MonthDates(monthStr);
  let totalLogged = 0, totalRequired = 0, grossOt1 = 0, totalDeficit = 0, ot2 = 0;
  let annualUsed = 0, sickUsed = 0, idleHours = 0, taskHours = 0, missingDays = 0;

  dates.forEach((ds) => {
    const day = v6ComputeDay(engName, ds);
    totalLogged += day.logged;
    totalRequired += day.required;
    grossOt1 += day.ot1;
    totalDeficit += day.deficit;
    ot2 += day.ot2;
    if (day.required > 0 && day.logged === 0) missingDays++;
  });

  v6State.entries
    .filter((e) => e.engineer_name === engName && String(e.log_date || "").startsWith(monthStr))
    .forEach((e) => {
      if (e.entry_type === "idle") idleHours += Number(e.hours || 0);
      else taskHours += Number(e.hours || 0);
    });

  v6State.leaves
    .filter((l) => l.engineer_name === engName && l.status === "Approved" && String(l.leave_date || "").startsWith(monthStr))
    .forEach((l) => {
      if (l.leave_type === "Annual") annualUsed += Number(l.day_fraction || 1);
      if (l.leave_type === "Sick") sickUsed += Number(l.day_fraction || 1);
    });

  const netOt1 = Math.max(0, grossOt1 - totalDeficit);
  const remainingDeficit = Math.max(0, totalDeficit - grossOt1);
  const utilPct = (taskHours + idleHours) > 0 ? Math.round((taskHours / (taskHours + idleHours)) * 100) : 0;
  const otStatus = v6State.otApprovals[`${monthStr}||${engName}`] || "Pending";

  return {
    name: engName,
    totalLogged: Number(totalLogged.toFixed(2)),
    taskHours: Number(taskHours.toFixed(2)),
    idleHours: Number(idleHours.toFixed(2)),
    utilPct,
    totalRequired: Number(totalRequired.toFixed(2)),
    grossOt1: Number(grossOt1.toFixed(2)),
    totalDeficit: Number(totalDeficit.toFixed(2)),
    netOt1: Number(netOt1.toFixed(2)),
    remainingDeficit: Number(remainingDeficit.toFixed(2)),
    ot2: Number(ot2.toFixed(2)),
    annualUsed,
    sickUsed,
    missingDays,
    otStatus,
    burnoutRisk: (netOt1 + ot2) >= 15,
  };
}

function v6OpenDrillDown(engName) {
  const dates = v6MonthDates(v6State.month);
  const rows = dates.map((ds) => v6ComputeDay(engName, ds));
  v4Popup(
    `📅 Daily Drill-down — ${engName} (${v6State.month})`,
    `<div class="table-wrap" style="max-height:380px;overflow:auto;">
      <table class="data-table">
        <thead><tr><th>Date</th><th>Type</th><th>Logged</th><th>Idle</th><th>Req</th><th>OT1</th><th>OT2</th><th>Deficit</th></tr></thead>
        <tbody>
          ${rows.map((r) => `<tr>
            <td><strong>${r.date}</strong></td>
            <td style="font-size:11px;">${r.tag}</td>
            <td>${r.logged}h</td>
            <td>${r.idle > 0 ? `${r.idle}h` : "—"}</td>
            <td>${r.required}h</td>
            <td style="color:var(--success)">${r.ot1 > 0 ? `+${r.ot1}h` : "—"}</td>
            <td style="color:#7c3aed">${r.ot2 > 0 ? `+${r.ot2}h` : "—"}</td>
            <td style="color:var(--danger)">${r.deficit > 0 ? `-${r.deficit}h` : "—"}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>`
  );
}

function renderTimesheetHub(c) {
  const locked = v6IsLocked(v6State.month);
  const tabs = [
    ["log", "⏱️ Log Daily Hours"],
    ["leaves", "🏖️ Leaves (Annual / Sick)"],
    ...(isManager() ? [["summary", "📊 OT1/OT2, Utilization & Radar"], ["matrix", "🏗️ Project Hours & Budgets"]] : []),
    ...(isAdmin() ? [["holidays", "🎉 Official Holidays (OT2)"]] : []),
  ];

  c.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
      <div class="v5-tabs">
        ${tabs.map(([k, lbl]) => `<button class="sw-pill ${v6State.tab === k ? "active" : ""}" data-v6-tab="${k}">${lbl}</button>`).join("")}
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        ${locked ? `<span class="timer-badge timer-late">🔒 Locked</span>` : ""}
        <label style="font-size:12px;color:var(--text-muted);font-weight:700;">Month:</label>
        <input type="month" id="v6-month-pick" value="${v6State.month}" class="search-input" style="width:auto;" />
        ${isAdmin() ? `<button class="btn-ghost" id="v6-toggle-lock">${locked ? "🔓 Unlock Month" : "🔒 Lock Month"}</button>` : ""}
      </div>
    </div>
    <div id="v6-body"></div>
  `;
  c.querySelectorAll("[data-v6-tab]").forEach((b) => (b.onclick = () => { v6State.tab = b.dataset.v6Tab; renderTimesheetHub(c); }));
  el("v6-month-pick").onchange = (e) => { v6State.month = e.target.value; renderTimesheetHub(c); };
  if (el("v6-toggle-lock")) {
    el("v6-toggle-lock").onclick = async () => {
      if (locked) await sb.from("locked_months").delete().eq("month_key", v6State.month);
      else await sb.from("locked_months").insert({ month_key: v6State.month, locked_by: currentUser.id });
      showToast(locked ? `Unlocked ${v6State.month}` : `🔒 Locked ${v6State.month}`);
      await v6LoadData(); renderTimesheetHub(c);
    };
  }

  const body = el("v6-body");
  if (v6State.tab === "log") return v6RenderLog(body);
  if (v6State.tab === "leaves") return v6RenderLeaves(body);
  if (v6State.tab === "summary" && isManager()) return v6RenderSummary(body);
  if (v6State.tab === "matrix" && isManager()) return v6RenderMatrix(body);
  if (v6State.tab === "holidays" && isAdmin()) return v6RenderHolidays(body);
  v6State.tab = "log";
  return v6RenderLog(body);
}

// ---- TAB 1: Log Daily Hours ----
function v6RenderLog(body) {
  const ds = v6State.selectedDate;
  const locked = v6IsLocked(ds);
  const day = v6ComputeDay(currentUser.name, ds);
  const myEntries = v6State.entries.filter((e) => e.engineer_name === currentUser.name && e.log_date === ds);
  const myMonth = v6ComputeMonthlyEngineer(currentUser.name, v6State.month);
  const myTasks = state.tasks.filter((t) => String(t.assignee_name || "").toLowerCase() === String(currentUser.name || "").toLowerCase() && t.status !== "NA");
  const projOpts = Array.from(new Set(state.projects.map((p) => p.name).concat(["General"]))).sort();

  body.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card"><div class="kpi-label">Logged (${ds})</div><div class="kpi-val">${day.logged.toFixed(1)}h / ${day.required}h</div><div style="font-size:11px;color:var(--text-muted)">${day.tag}</div></div>
      <div class="kpi-card"><div class="kpi-label">Month Net OT1</div><div class="kpi-val" style="color:var(--success)">+${myMonth.netOt1}h</div><div style="font-size:11px;color:var(--text-muted)">Gross ${myMonth.grossOt1}h − Deficit ${myMonth.totalDeficit}h</div></div>
      <div class="kpi-card"><div class="kpi-label">Month Hours Deficit</div><div class="kpi-val" style="color:${myMonth.remainingDeficit > 0 ? "var(--danger)" : "var(--success)"}">${myMonth.remainingDeficit > 0 ? `-${myMonth.remainingDeficit}h` : "0h"}</div><div style="font-size:11px;color:var(--text-muted)">After OT1 offset</div></div>
      <div class="kpi-card"><div class="kpi-label">Utilization %</div><div class="kpi-val">${myMonth.utilPct}%</div><div style="font-size:11px;color:var(--text-muted)">Idle: ${myMonth.idleHours}h · OT2: +${myMonth.ot2}h</div></div>
    </div>

    <div class="v4-grid-2" style="margin-top:14px;">
      <div class="panel">
        <h3 style="margin:0 0 10px 0;">➕ Log Task Hours ${locked ? `<span class="timer-badge timer-late">🔒 Month Locked</span>` : ""}</h3>
        <form id="v6-log-form">
          <div class="form-row">
            <div class="form-group"><label>Date *</label><input type="date" id="vl-date" value="${ds}" required /></div>
            <div class="form-group"><label>Hours *</label><input type="number" id="vl-hrs" step="0.5" min="0.5" max="24" value="2" required /></div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
            ${[0.5, 1, 2, 4.5, 9].map((h) => `<button type="button" class="qchip" data-vh="${h}">${h}h</button>`).join("")}
          </div>
          <div class="form-group"><label>Entry Type *</label>
            <select id="vl-type">
              <option value="task">📌 Project / Task Work</option>
              <option value="general">🏢 General / Internal Work</option>
              <option value="idle">⏳ Idle / Unassigned Time (Present in Office)</option>
            </select>
          </div>
          <div class="form-group" id="vl-task-wrap"><label>Task (auto-selects Project)</label>
            <select id="vl-task">
              <option value="">— General / Non-Task Work —</option>
              ${myTasks.map((t) => `<option value="${esc(t.id)}" data-proj="${esc(t.project || "General")}" data-bldg="${esc(t.building || "")}">${esc(t.project)} / ${esc(t.building)} — ${esc(t.title)}</option>`).join("")}
            </select>
          </div>
          <div class="form-group" id="vl-proj-wrap"><label>Project *</label>
            <select id="vl-proj">${projOpts.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("")}</select>
          </div>
          <div class="form-group"><label>Note (Optional)</label><input type="text" id="vl-note" placeholder="What was completed..." /></div>
          <button type="submit" class="btn-primary" ${locked && !isAdmin() ? "disabled" : ""}>Save Hours</button>
        </form>
      </div>

      <div class="panel">
        <h3 style="margin:0 0 10px 0;">📋 Logged on ${ds} (${myEntries.length})</h3>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${myEntries.map((e) => `
            <div class="mtg-card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div>
                ${e.entry_type === "idle" ? `<span class="timer-badge timer-warn">⏳ IDLE</span> ` : (e.entry_type === "general" ? `<span class="timer-badge timer-paused">🏢 GENERAL</span> ` : "")}<strong>${esc(e.project_name)}</strong>${e.building_name ? ` / ${esc(e.building_name)}` : ""} — <strong>${e.hours}h</strong>
                <div style="font-size:12px;color:var(--text-muted);">${esc(e.task_title || e.note || (e.entry_type === "idle" ? "Present in office (unassigned)" : "General work"))}</div>
              </div>
              ${(!locked || isAdmin()) ? `<button class="qact" style="color:var(--danger)" data-del-ts="${e.id}">🗑️</button>` : ""}
            </div>`).join("") || `<div class="empty-state">No hours logged for ${ds} yet.</div>`}
        </div>
      </div>
    </div>
  `;

  el("vl-date").onchange = () => { v6State.selectedDate = el("vl-date").value; v6RenderLog(body); };
  body.querySelectorAll("[data-vh]").forEach((b) => (b.onclick = () => { el("vl-hrs").value = b.dataset.vh; }));
  el("vl-type").onchange = () => {
    const isIdle = el("vl-type").value === "idle";
    const isGen = el("vl-type").value === "general";
    el("vl-task-wrap").style.display = (isIdle || isGen) ? "none" : "";
    el("vl-proj-wrap").style.display = isIdle ? "none" : "";
    if (isIdle || isGen) el("vl-proj").value = "General";
  };
  el("vl-task").onchange = () => {
    const opt = el("vl-task").selectedOptions[0];
    if (opt && opt.dataset.proj) el("vl-proj").value = opt.dataset.proj;
  };
  el("v6-log-form").onsubmit = async (e) => {
    e.preventDefault();
    if (v6IsLocked(el("vl-date").value) && !isAdmin()) return showToast("This month is locked by Admin.");
    const etype = el("vl-type").value;
    const opt = el("vl-task").selectedOptions[0];
    const { error } = await sb.from("timesheet_entries").insert({
      user_id: currentUser.id,
      engineer_name: currentUser.name,
      log_date: el("vl-date").value,
      entry_type: etype,
      hours: Number(el("vl-hrs").value),
      task_id: (etype === "task" && el("vl-task").value) ? el("vl-task").value : null,
      task_title: (etype === "task" && el("vl-task").value) ? opt.textContent.split("—").slice(1).join("—").trim() : "",
      project_name: etype === "idle" ? "Idle / Unassigned" : el("vl-proj").value,
      building_name: (etype === "task" && opt?.dataset?.bldg) ? opt.dataset.bldg : "",
      note: el("vl-note").value.trim(),
    });
    if (error) return showToast("Error: " + error.message);
    showToast("Hours logged ✅");
    await v6LoadData(); v6RenderLog(body);
  };
  body.querySelectorAll("[data-del-ts]").forEach((b) => (b.onclick = async () => {
    await sb.from("timesheet_entries").delete().eq("id", b.dataset.delTs);
    await v6LoadData(); v6RenderLog(body);
  }));
}

// ---- TAB 2: Leaves (Annual & Sick ONLY + Coverage Warning + Admin Retroactive Leave) ----
function v6RenderLeaves(body) {
  const year = v6State.month.slice(0, 4);
  const myAnnualUsed = v6State.leaves
    .filter((l) => l.engineer_name === currentUser.name && l.leave_type === "Annual" && l.status === "Approved" && String(l.leave_date).startsWith(year))
    .reduce((s, l) => s + Number(l.day_fraction || 1), 0);
  const myBal = Number(currentUser.annual_leave_balance ?? 21);
  const list = isManager() ? v6State.leaves : v6State.leaves.filter((l) => l.engineer_name === currentUser.name);
  const engOpts = teamNames();

  body.innerHTML = `
    <div class="v4-grid-2">
      <div class="panel">
        <h3 style="margin:0 0 8px 0;">🏖️ Request Leave (Annual / Sick Only)</h3>
        <div style="font-size:12.5px;color:var(--text-muted);margin-bottom:10px;">
          Annual Balance (${year}): <strong>${(myBal - myAnnualUsed).toFixed(1)}</strong> / ${myBal} days left
        </div>
        <form id="v6-leave-form">
          ${isAdmin() ? `<div class="form-group"><label>Engineer (Admin can add retroactive leave)</label><select id="lv-eng"><option value="${esc(currentUser.name)}">${esc(currentUser.name)} (Me)</option>${engOpts.filter((n) => n !== currentUser.name).map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join("")}</select></div>` : ""}
          <div class="form-row">
            <div class="form-group"><label>Type *</label>
              <select id="lv-type"><option value="Annual">Annual (سنوية)</option><option value="Sick">Sick (مرضية)</option></select>
            </div>
            <div class="form-group"><label>Duration *</label>
              <select id="lv-frac"><option value="1">Full Day (0h required)</option><option value="0.5">Half Day (4.5h required)</option></select>
            </div>
          </div>
          <div class="form-group"><label>Date *</label><input type="date" id="lv-date" required value="${v4Today()}" /></div>
          <div id="lv-cov-warn" class="queue-warn hidden" style="margin-bottom:8px;"></div>
          <div class="form-group"><label>Reason (Optional)</label><input type="text" id="lv-reason" placeholder="..." /></div>
          <button type="submit" class="btn-primary">${isAdmin() ? "Save & Auto-Approve" : "Submit Leave Request"}</button>
        </form>
      </div>

      <div class="panel">
        <h3 style="margin:0 0 10px 0;">📋 Leave Requests (${list.length})</h3>
        <div style="display:flex;flex-direction:column;gap:8px;max-height:360px;overflow:auto;">
          ${list.map((l) => `
            <div class="mtg-card">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <strong>${esc(l.engineer_name)} — ${esc(l.leave_type)} (${Number(l.day_fraction) === 0.5 ? "Half Day / 4.5h req" : "Full Day"})</strong>
                <span class="timer-badge ${l.status === "Approved" ? "timer-ok" : l.status === "Rejected" ? "timer-late" : "timer-warn"}">${esc(l.status)}</span>
              </div>
              <div style="font-size:12px;color:var(--text-muted);margin-top:3px;">${esc(l.leave_date)} ${l.reason ? `· ${esc(l.reason)}` : ""}</div>
              <div style="display:flex;gap:6px;margin-top:6px;">
                ${isManager() && l.status === "Pending" ? `
                  <button class="qact" style="color:var(--success);font-weight:700;" data-lv-act="Approved" data-lv-id="${l.id}">✅ Approve</button>
                  <button class="qact" style="color:var(--danger);font-weight:700;" data-lv-act="Rejected" data-lv-id="${l.id}">✕ Reject</button>` : ""}
                ${(isAdmin() || l.user_id === currentUser.id) ? `<button class="qact" style="color:var(--danger);" data-lv-del="${l.id}">🗑️</button>` : ""}
              </div>
            </div>`).join("") || `<div class="empty-state">No leave requests yet.</div>`}
        </div>
      </div>
    </div>
  `;

  // Team Coverage Warning (>= 30% of team on leave same day)
  const checkCoverage = () => {
    const dt = el("lv-date").value;
    const onDate = v6State.leaves.filter((l) => l.leave_date === dt && l.status !== "Rejected").length;
    const total = Math.max(1, teamNames().length);
    const pct = Math.round(((onDate + 1) / total) * 100);
    const warn = el("lv-cov-warn");
    if (onDate > 0 && pct >= 30) {
      warn.textContent = `⚠️ Coverage Warning: ${onDate} teammate(s) already requested/approved leave on ${dt} (${pct}% of team).`;
      warn.classList.remove("hidden");
    } else warn.classList.add("hidden");
  };
  el("lv-date").onchange = checkCoverage;
  checkCoverage();

  el("v6-leave-form").onsubmit = async (e) => {
    e.preventDefault();
    const engName = isAdmin() ? el("lv-eng").value : currentUser.name;
    const prof = state.profiles.find((p) => p.name === engName);
    const { error } = await sb.from("leave_requests").insert({
      user_id: prof?.id || currentUser.id,
      engineer_name: engName,
      leave_type: el("lv-type").value,
      day_fraction: Number(el("lv-frac").value),
      leave_date: el("lv-date").value,
      status: isAdmin() ? "Approved" : "Pending",
      reason: el("lv-reason").value.trim(),
    });
    if (error) return showToast("Error: " + error.message);
    showToast(isAdmin() ? "Leave saved & approved (Deficit updated)!" : "Leave request submitted!");
    await v6LoadData(); v6RenderLeaves(body);
  };
  body.querySelectorAll("[data-lv-act]").forEach((b) => (b.onclick = async () => {
    await sb.from("leave_requests").update({ status: b.dataset.lvAct }).eq("id", b.dataset.lvId);
    showToast(`Leave ${b.dataset.lvAct}!`);
    await v6LoadData(); v6RenderLeaves(body);
  }));
  body.querySelectorAll("[data-lv-del]").forEach((b) => (b.onclick = async () => {
    await sb.from("leave_requests").delete().eq("id", b.dataset.lvDel);
    await v6LoadData(); v6RenderLeaves(body);
  }));
}

// ---- TAB 3: Monthly Summary, Utilization %, OT Approval, Idle Alert, Missing Days Radar & Burnout ----
function v6RenderSummary(body) {
  const names = Array.from(new Set([...teamNames(), ...v6State.entries.map((e) => e.engineer_name)])).filter(Boolean).sort();
  const rows = names.map((n) => v6ComputeMonthlyEngineer(n, v6State.month));
  const idleAlerts = rows.filter((r) => r.idleHours > 4);
  const burnoutAlerts = rows.filter((r) => r.burnoutRisk);
  const missingList = rows.filter((r) => r.missingDays > 0);

  body.innerHTML = `
    ${(idleAlerts.length || burnoutAlerts.length) && isAdmin() ? `
    <div class="v4-grid-2" style="margin-bottom:14px;">
      ${idleAlerts.length ? `<div class="panel" style="border-left:4px solid #f59e0b;"><strong>⏳ High Idle Time Alert (&gt; 4h/month):</strong><div style="font-size:12.5px;margin-top:4px;">${idleAlerts.map((r) => `${esc(r.name)} (${r.idleHours}h)`).join(" · ")}</div></div>` : ""}
      ${burnoutAlerts.length ? `<div class="panel" style="border-left:4px solid #ef4444;"><strong>🔥 Burnout Risk Alert (OT ≥ 15h):</strong><div style="font-size:12.5px;margin-top:4px;">${burnoutAlerts.map((r) => `${esc(r.name)} (${(r.netOt1 + r.ot2).toFixed(1)}h OT)`).join(" · ")}</div></div>` : ""}
    </div>` : ""}

    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <div>
          <h3 style="margin:0;">📊 Monthly Hours, OT1/OT2, Utilization &amp; Deficit (${v6State.month})</h3>
          <div style="font-size:12px;color:var(--text-muted);">Click any engineer's name for Daily Drill-down · 9h/day (4.5h half-leave) · Fri/Sat &amp; Holidays = OT2</div>
        </div>
        <button class="btn-ghost" id="v6-sum-csv">⬇️ Export Payroll CSV</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Engineer</th><th>Logged</th><th>Idle Hrs</th><th>Util %</th><th>Req</th>
              <th>Net OT1</th><th>Hours Deficit</th><th>OT2</th><th>OT Status</th><th>Annual / Sick</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r) => `<tr>
              <td><button class="link-btn" style="font-weight:700;" data-drill="${esc(r.name)}">${esc(r.name)}</button></td>
              <td>${r.totalLogged}h</td>
              <td>${r.idleHours > 0 ? `<span class="timer-badge timer-warn">${r.idleHours}h</span>` : "0h"}</td>
              <td><strong>${r.utilPct}%</strong></td>
              <td>${r.totalRequired}h</td>
              <td><span class="timer-badge timer-ok">+${r.netOt1}h</span></td>
              <td><span class="timer-badge ${r.remainingDeficit > 0 ? "timer-late" : "timer-paused"}">${r.remainingDeficit > 0 ? `-${r.remainingDeficit}h` : "0h"}</span></td>
              <td><span class="timer-badge" style="background:rgba(124,58,237,.15);color:#7c3aed;">+${r.ot2}h</span></td>
              <td>${isAdmin() ? `<button class="qact" data-ota="${esc(r.name)}" data-otav="${r.otStatus === "Approved" ? "Pending" : "Approved"}">${r.otStatus === "Approved" ? "✅ Approved" : "⏳ Approve"}</button>` : esc(r.otStatus)}</td>
              <td>${r.annualUsed}d / ${r.sickUsed}d</td>
            </tr>`).join("")}
          </tbody>
        </table>
      </div>
    </div>

    <div class="v4-grid-2" style="margin-top:14px;">
      <div class="panel">
        <h3 style="margin:0 0 8px 0;">📡 Missing Days Radar (${missingList.length})</h3>
        ${missingList.map((r) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--border);font-size:13px;">
          <span><strong>${esc(r.name)}</strong> — ${r.missingDays} unlogged work day(s)</span>
          <button class="qact" data-rem-ts="${esc(r.name)}">📣 Remind</button>
        </div>`).join("") || `<div style="font-size:12.5px;color:var(--text-muted);">Everyone logged all working days 🎉</div>`}
      </div>

      ${isAdmin() ? `
      <div class="panel">
        <h3 style="margin:0 0 8px 0;">🎯 Custom Annual Leave Balance</h3>
        <div style="display:flex;flex-direction:column;gap:6px;max-height:200px;overflow:auto;">
          ${state.profiles.filter((p) => p.role !== "admin").map((p) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13px;">
            <strong>${esc(p.name)}</strong>
            <div style="display:flex;gap:6px;">
              <input type="number" min="0" max="60" value="${p.annual_leave_balance ?? 21}" data-bal-inp="${p.id}" style="width:65px;padding:4px 6px;" />
              <button class="qact" data-bal-save="${p.id}">Save</button>
            </div>
          </div>`).join("")}
        </div>
      </div>` : ""}
    </div>
  `;

  body.querySelectorAll("[data-drill]").forEach((b) => (b.onclick = () => v6OpenDrillDown(b.dataset.drill)));
  body.querySelectorAll("[data-ota]").forEach((b) => (b.onclick = async () => {
    await sb.from("ot_approvals").upsert({ month_key: v6State.month, engineer_name: b.dataset.ota, status: b.dataset.otav, approved_by: currentUser.id });
    showToast(`OT ${b.dataset.otav} for ${b.dataset.ota}`);
    await v6LoadData(); v6RenderSummary(body);
  }));
  body.querySelectorAll("[data-rem-ts]").forEach((b) => (b.onclick = async () => {
    const prof = state.profiles.find((p) => p.name === b.dataset.remTs);
    await createNotification(b.dataset.remTs, prof?.email || "", "⏱️ Timesheet Reminder", `You have unlogged working days in ${v6State.month}. Please log your hours.`, null);
    showToast(`Reminder sent to ${b.dataset.remTs} on Teams!`);
  }));
  body.querySelectorAll("[data-bal-save]").forEach((b) => (b.onclick = async () => {
    const val = Number(body.querySelector(`[data-bal-inp="${b.dataset.balSave}"]`).value);
    await sb.from("profiles").update({ annual_leave_balance: val }).eq("id", b.dataset.balSave);
    showToast("Annual leave balance updated!");
    fetchAllData();
  }));
  el("v6-sum-csv").onclick = () => {
    const hdr = "Engineer,Month,LoggedHours,WorkHours,IdleHours,UtilPct,RequiredHours,GrossOT1,TotalDeficit,NetOT1,RemainingDeficit,OT2,OTStatus,AnnualDays,SickDays\n";
    const data = rows.map((r) => [`"${r.name}"`, v6State.month, r.totalLogged, r.taskHours, r.idleHours, r.utilPct, r.totalRequired, r.grossOt1, r.totalDeficit, r.netOt1, r.remainingDeficit, r.ot2, r.otStatus, r.annualUsed, r.sickUsed].join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([hdr + data], { type: "text/csv;charset=utf-8;" }));
    a.download = `HVAC_Timesheet_${v6State.month}.csv`; a.click();
    showToast("Payroll CSV exported!");
  };
}

// ---- TAB 4: Project Hours Matrix, Hour Budgets & Project OT Share ----
function v6RenderMatrix(body) {
  const monthEntries = v6State.entries.filter((e) => String(e.log_date || "").startsWith(v6State.month));
  const projs = Array.from(new Set([...monthEntries.map((e) => e.project_name || "General"), ...state.projects.map((p) => p.name)])).sort();
  const engs = Array.from(new Set(monthEntries.map((e) => e.engineer_name))).sort();
  const map = {}, projTotAll = {}, projOtShare = {};
  monthEntries.forEach((e) => {
    const p = e.project_name || "General";
    const k = `${e.engineer_name}||${p}`;
    map[k] = (map[k] || 0) + Number(e.hours || 0);
    projTotAll[p] = (projTotAll[p] || 0) + Number(e.hours || 0);
    if (v6IsWeekend(e.log_date) || v6IsHoliday(e.log_date)) {
      projOtShare[p] = (projOtShare[p] || 0) + Number(e.hours || 0);
    }
  });

  body.innerHTML = `
    <div class="panel" style="margin-bottom:14px;">
      <h3 style="margin:0 0 10px 0;">🏗️ Project Man-Hours Matrix (${v6State.month})</h3>
      ${engs.length ? `<div class="table-wrap"><table class="data-table">
        <thead><tr><th>Engineer</th>${projs.map((p) => `<th>${esc(p)}</th>`).join("")}<th>Total</th></tr></thead>
        <tbody>
          ${engs.map((n) => {
            const tot = projs.reduce((s, p) => s + (map[`${n}||${p}`] || 0), 0);
            return `<tr><td><strong>${esc(n)}</strong></td>${projs.map((p) => `<td>${map[`${n}||${p}`] ? `<strong>${map[`${n}||${p}`].toFixed(1)}h</strong>` : "—"}</td>`).join("")}<td><strong>${tot.toFixed(1)}h</strong></td></tr>`;
          }).join("")}
        </tbody>
      </table></div>` : `<div class="empty-state">No hours logged in ${v6State.month} yet.</div>`}
    </div>

    <div class="panel">
      <h3 style="margin:0 0 10px 0;">🎯 Project Hour Budgets &amp; OT2 Share</h3>
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${state.projects.map((p) => {
          const allTimeUsed = v6State.entries.filter((e) => e.project_name === p.name && e.entry_type !== "idle").reduce((s, e) => s + Number(e.hours || 0), 0);
          const budget = Number(p.hour_budget || 0);
          const pct = budget > 0 ? Math.min(100, Math.round((allTimeUsed / budget) * 100)) : 0;
          const ot2h = projOtShare[p.name] || 0;
          return `<div class="mtg-card">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
              <div><strong>${esc(p.name)}</strong> · Consumed: <strong>${allTimeUsed.toFixed(1)}h</strong> ${budget > 0 ? `/ ${budget}h (${pct}%)` : ""} ${ot2h > 0 ? `· <span style="color:#7c3aed">OT2: ${ot2h.toFixed(1)}h</span>` : ""}</div>
              ${isAdmin() ? `<div style="display:flex;gap:6px;align-items:center;"><input type="number" min="0" value="${budget}" data-bdg-inp="${p.id}" style="width:75px;padding:4px;" placeholder="Budget h" /><button class="qact" data-bdg-save="${p.id}">Save Budget</button></div>` : ""}
            </div>
            ${budget > 0 ? `<div class="mini-bar-wrap" style="width:100%;height:8px;margin-top:6px;"><div class="mini-bar" style="width:${pct}%;background:${pct >= 80 ? "#ef4444" : "#10b981"}"></div></div>` : ""}
          </div>`;
        }).join("")}
      </div>
    </div>
  `;

  body.querySelectorAll("[data-bdg-save]").forEach((b) => (b.onclick = async () => {
    const val = Number(body.querySelector(`[data-bdg-inp="${b.dataset.bdgSave}"]`).value || 0);
    await sb.from("projects").update({ hour_budget: val }).eq("id", b.dataset.bdgSave);
    showToast("Project hour budget saved!");
    await fetchAllData(); v6RenderMatrix(body);
  }));
}

// ---- TAB 5: Official Holidays (Admin -> OT2) ----
function v6RenderHolidays(body) {
  body.innerHTML = `
    <div class="panel">
      <h3 style="margin:0 0 10px 0;">🎉 Official Holidays &amp; Eid Dates (Automatically counted as OT2)</h3>
      <form id="v6-hol-form" class="mom-builder-row" style="margin-bottom:12px;">
        <input type="date" id="hl-date" required value="${v4Today()}" />
        <input type="text" id="hl-name" required placeholder="Holiday name (e.g., Eid Al-Fitr)" style="flex:2;" />
        <button type="submit" class="btn-primary">+ Add Holiday</button>
      </form>
      ${v6State.holidays.map((h) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid var(--border);font-size:13px;">
        <span><strong>${esc(h.holiday_date)}</strong> — ${esc(h.name)}</span>
        <button class="qact" style="color:var(--danger)" data-del-hol="${h.id}">🗑️</button>
      </div>`).join("") || `<div class="empty-state">No official holidays added yet. Fridays &amp; Saturdays are already OT2 automatically.</div>`}
    </div>
  `;
  el("v6-hol-form").onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await sb.from("official_holidays").insert({ holiday_date: el("hl-date").value, name: el("hl-name").value.trim() });
    if (error) return showToast("Error: " + error.message);
    showToast("Holiday added (OT2)!");
    await v6LoadData(); v6RenderHolidays(body);
  };
  body.querySelectorAll("[data-del-hol]").forEach((b) => (b.onclick = async () => {
    await sb.from("official_holidays").delete().eq("id", b.dataset.delHol);
    await v6LoadData(); v6RenderHolidays(body);
  }));
}

// ============================================================================
// HOOK INTO buildNav() & render()
// ============================================================================
const _origBuildNavV6 = buildNav;
buildNav = function () {
  _origBuildNavV6();
  const nav = el("sidebar-nav");
  if (!nav) return;
  nav.insertAdjacentHTML("beforeend", `<button class="nav-item" data-view="timesheet">⏱️ Timesheet &amp; Leaves</button>`);
  nav.querySelector("[data-view='timesheet']").onclick = () => switchView("timesheet");
  v6LoadData().then(() => { if (currentView === "timesheet") render(); });
};

const _origRenderV6 = render;
render = function () {
  if (currentView === "timesheet") {
    el("today-label").textContent = "Today: " + TODAY;
    renderWorkspaceSwitcher();
    el("filters-bar").classList.add("hidden");
    el("view-title").textContent = "Timesheet, OT1/OT2 & Leaves";
    const c = el("view-container");
    if (!v6State.loaded) v6LoadData().then(() => renderTimesheetHub(c));
    return renderTimesheetHub(c);
  }
  return _origRenderV6();
};
