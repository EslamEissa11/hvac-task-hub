// ============================================================================
// HVAC Task Hub PRO v6 — Timesheet, OT1/OT2, Deficit Offset & Leaves Module
// Rules:
//  - Work week: Sun-Thu (Fri & Sat = OT2 weekend)
//  - Official Holidays (Admin managed) = OT2
//  - Required hours: 9h normal day | 4.5h Half-Day leave | 0h Full-Day leave / Weekend / Holiday
//  - Leave types: ONLY Annual & Sick (Full 1.0 or Half 0.5)
//  - OT1 = hours > required on normal days
//  - Deficit = required - logged on normal days (auto-deducted from OT1 first!)
// ============================================================================

let v6State = {
  tab: "log", // log | leaves | summary | matrix | holidays
  month: new Date().toISOString().slice(0, 7), // YYYY-MM
  selectedDate: new Date().toISOString().slice(0, 10),
  entries: [],
  leaves: [],
  holidays: [],
  loaded: false,
};

async function v6LoadData() {
  if (!sb || !currentUser) return;
  try {
    const [eRes, lRes, hRes] = await Promise.all([
      sb.from("timesheet_entries").select("*").order("log_date", { ascending: false }).order("created_at", { ascending: false }),
      sb.from("leave_requests").select("*").order("leave_date", { ascending: false }).order("created_at", { ascending: false }),
      sb.from("official_holidays").select("*").order("holiday_date", { ascending: true }),
    ]);
    v6State.entries = eRes.data || [];
    v6State.leaves = lRes.data || [];
    v6State.holidays = hRes.data || [];
    v6State.loaded = true;
  } catch (e) {
    console.warn("v6 load error", e);
  }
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

// Compute exact day breakdown for an engineer on a given date
function v6ComputeDay(engName, dateStr) {
  const logged = v6State.entries
    .filter((e) => e.engineer_name === engName && e.log_date === dateStr)
    .reduce((s, e) => s + Number(e.hours || 0), 0);

  const weekend = v6IsWeekend(dateStr);
  const holiday = v6IsHoliday(dateStr);
  const leaves = v6GetApprovedLeaveForDay(engName, dateStr);
  const leaveFrac = Math.min(1, leaves.reduce((s, l) => s + Number(l.day_fraction || 1), 0));

  if (weekend || holiday) {
    return { date: dateStr, logged, required: 0, ot1: 0, ot2: logged, deficit: 0, tag: holiday ? "Holiday (OT2)" : "Weekend (OT2)", leaveFrac };
  }
  const required = leaveFrac >= 1 ? 0 : (leaveFrac === 0.5 ? 4.5 : 9);
  const ot1 = Math.max(0, logged - required);
  const deficit = Math.max(0, required - logged);
  const tag = leaveFrac >= 1 ? "Full Leave" : (leaveFrac === 0.5 ? "Half Leave (4.5h)" : "Work Day (9h)");
  return { date: dateStr, logged, required, ot1, ot2: 0, deficit, tag, leaveFrac };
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
  let annualUsed = 0, sickUsed = 0, idleHours = 0, taskHours = 0;

  dates.forEach((ds) => {
    const day = v6ComputeDay(engName, ds);
    totalLogged += day.logged;
    totalRequired += day.required;
    grossOt1 += day.ot1;
    totalDeficit += day.deficit;
    ot2 += day.ot2;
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

  // Offset deficit against OT1 first!
  const netOt1 = Math.max(0, grossOt1 - totalDeficit);
  const remainingDeficit = Math.max(0, totalDeficit - grossOt1);

  return {
    name: engName,
    totalLogged: Number(totalLogged.toFixed(2)),
    taskHours: Number(taskHours.toFixed(2)),
    idleHours: Number(idleHours.toFixed(2)),
    totalRequired: Number(totalRequired.toFixed(2)),
    grossOt1: Number(grossOt1.toFixed(2)),
    totalDeficit: Number(totalDeficit.toFixed(2)),
    netOt1: Number(netOt1.toFixed(2)),
    remainingDeficit: Number(remainingDeficit.toFixed(2)),
    ot2: Number(ot2.toFixed(2)),
    annualUsed,
    sickUsed,
  };
}

function renderTimesheetHub(c) {
  const tabs = [
    ["log", "⏱️ Log Daily Hours"],
    ["leaves", "🏖️ Leaves (Annual / Sick)"],
    ...(isManager() ? [["summary", "📊 Monthly OT1/OT2 & Deficit"], ["matrix", "🏗️ Project Hours Matrix"]] : []),
    ...(isAdmin() ? [["holidays", "🎉 Official Holidays (OT2)"]] : []),
  ];

  c.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
      <div class="v5-tabs">
        ${tabs.map(([k, lbl]) => `<button class="sw-pill ${v6State.tab === k ? "active" : ""}" data-v6-tab="${k}">${lbl}</button>`).join("")}
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <label style="font-size:12px;color:var(--text-muted);font-weight:700;">Month:</label>
        <input type="month" id="v6-month-pick" value="${v6State.month}" class="search-input" style="width:auto;" />
      </div>
    </div>
    <div id="v6-body"></div>
  `;
  c.querySelectorAll("[data-v6-tab]").forEach((b) => (b.onclick = () => { v6State.tab = b.dataset.v6Tab; renderTimesheetHub(c); }));
  el("v6-month-pick").onchange = (e) => { v6State.month = e.target.value; renderTimesheetHub(c); };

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
      <div class="kpi-card"><div class="kpi-label">Month OT2 (Wknd/Hol)</div><div class="kpi-val" style="color:#7c3aed">+${myMonth.ot2}h</div><div style="font-size:11px;color:var(--text-muted)">Fri, Sat &amp; Holidays</div></div>
    </div>

    <div class="v4-grid-2" style="margin-top:14px;">
      <div class="panel">
        <h3 style="margin:0 0 10px 0;">➕ Log Task Hours</h3>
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
          <button type="submit" class="btn-primary">Save Hours</button>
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
              <button class="qact" style="color:var(--danger)" data-del-ts="${e.id}">🗑️</button>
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

// ---- TAB 2: Leaves (Annual & Sick ONLY, Full 1.0 or Half 0.5) ----
function v6RenderLeaves(body) {
  const year = v6State.month.slice(0, 4);
  const myAnnualUsed = v6State.leaves
    .filter((l) => l.engineer_name === currentUser.name && l.leave_type === "Annual" && l.status === "Approved" && String(l.leave_date).startsWith(year))
    .reduce((s, l) => s + Number(l.day_fraction || 1), 0);
  const myBal = Number(currentUser.annual_leave_balance ?? 21);
  const list = isManager() ? v6State.leaves : v6State.leaves.filter((l) => l.engineer_name === currentUser.name);

  body.innerHTML = `
    <div class="v4-grid-2">
      <div class="panel">
        <h3 style="margin:0 0 8px 0;">🏖️ Request Leave (Annual / Sick Only)</h3>
        <div style="font-size:12.5px;color:var(--text-muted);margin-bottom:10px;">
          Annual Balance (${year}): <strong>${(myBal - myAnnualUsed).toFixed(1)}</strong> / ${myBal} days left
        </div>
        <form id="v6-leave-form">
          <div class="form-row">
            <div class="form-group"><label>Type *</label>
              <select id="lv-type"><option value="Annual">Annual (سنوية)</option><option value="Sick">Sick (مرضية)</option></select>
            </div>
            <div class="form-group"><label>Duration *</label>
              <select id="lv-frac"><option value="1">Full Day (0h required)</option><option value="0.5">Half Day (4.5h required)</option></select>
            </div>
          </div>
          <div class="form-group"><label>Date *</label><input type="date" id="lv-date" required value="${v4Today()}" /></div>
          <div class="form-group"><label>Reason (Optional)</label><input type="text" id="lv-reason" placeholder="..." /></div>
          <button type="submit" class="btn-primary">Submit Leave Request</button>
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

  el("v6-leave-form").onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await sb.from("leave_requests").insert({
      user_id: currentUser.id,
      engineer_name: currentUser.name,
      leave_type: el("lv-type").value,
      day_fraction: Number(el("lv-frac").value),
      leave_date: el("lv-date").value,
      reason: el("lv-reason").value.trim(),
    });
    if (error) return showToast("Error: " + error.message);
    showToast("Leave request submitted!");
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

// ---- TAB 3: Monthly OT1 / OT2 / Deficit Offset Summary ----
function v6RenderSummary(body) {
  const names = Array.from(new Set([...teamNames(), ...v6State.entries.map((e) => e.engineer_name)])).filter(Boolean).sort();
  const rows = names.map((n) => v6ComputeMonthlyEngineer(n, v6State.month));

  body.innerHTML = `
    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <div>
          <h3 style="margin:0;">📊 Monthly Hours, OT1 / OT2 &amp; Deficit Offset (${v6State.month})</h3>
          <div style="font-size:12px;color:var(--text-muted);">9h/day (4.5h half-leave) · Shortage auto-deducted from OT1 · Fri/Sat &amp; Holidays = OT2</div>
        </div>
        <button class="btn-ghost" id="v6-sum-csv">⬇️ Export Payroll CSV</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Engineer</th><th>Logged</th><th>Idle Hrs</th><th>Required</th><th>Gross OT1</th><th>Deficit</th>
              <th>Net OT1</th><th>Hours Deficit</th><th>OT2 (Wknd/Hol)</th><th>Annual / Sick</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r) => `<tr>
              <td><strong>${esc(r.name)}</strong></td>
              <td>${r.totalLogged}h</td>
              <td>${r.idleHours > 0 ? `<span class="timer-badge timer-warn">${r.idleHours}h</span>` : "0h"}</td>
              <td>${r.totalRequired}h</td>
              <td>+${r.grossOt1}h</td><td>-${r.totalDeficit}h</td>
              <td><span class="timer-badge timer-ok">+${r.netOt1}h</span></td>
              <td><span class="timer-badge ${r.remainingDeficit > 0 ? "timer-late" : "timer-paused"}">${r.remainingDeficit > 0 ? `-${r.remainingDeficit}h` : "0h"}</span></td>
              <td><span class="timer-badge" style="background:rgba(124,58,237,.15);color:#7c3aed;">+${r.ot2}h</span></td>
              <td>${r.annualUsed}d / ${r.sickUsed}d</td>
            </tr>`).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
  el("v6-sum-csv").onclick = () => {
    const hdr = "Engineer,Month,LoggedHours,WorkHours,IdleHours,RequiredHours,GrossOT1,TotalDeficit,NetOT1,RemainingDeficit,OT2,AnnualDays,SickDays\n";
    const data = rows.map((r) => [`"${r.name}"`, v6State.month, r.totalLogged, r.taskHours, r.idleHours, r.totalRequired, r.grossOt1, r.totalDeficit, r.netOt1, r.remainingDeficit, r.ot2, r.annualUsed, r.sickUsed].join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([hdr + data], { type: "text/csv;charset=utf-8;" }));
    a.download = `HVAC_Timesheet_${v6State.month}.csv`; a.click();
    showToast("Payroll CSV exported!");
  };
}

// ---- TAB 4: Project Hours Matrix (Engineer × Project) ----
function v6RenderMatrix(body) {
  const monthEntries = v6State.entries.filter((e) => String(e.log_date || "").startsWith(v6State.month));
  const projs = Array.from(new Set(monthEntries.map((e) => e.project_name || "General"))).sort();
  const engs = Array.from(new Set(monthEntries.map((e) => e.engineer_name))).sort();
  const map = {};
  monthEntries.forEach((e) => {
    const k = `${e.engineer_name}||${e.project_name || "General"}`;
    map[k] = (map[k] || 0) + Number(e.hours || 0);
  });

  body.innerHTML = `
    <div class="panel">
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
  `;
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
