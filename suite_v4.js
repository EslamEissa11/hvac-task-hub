// ============================================================================
// HVAC Task Hub PRO v4 — Performance Scorecard + My Day (Meetings) + MOMs
// ============================================================================

let v4State = {
  meetings: [],
  moms: [],
  momItems: [],
  perfNotes: [],
  perfYear: String(new Date().getFullYear()),
  perfMonth: "all",
  perfEngineerFilter: "",
  loaded: false,
  perfSort: "score",
  meetingTimerInterval: null,
  remindedMeetingIds: new Set(),
};

function v4Today() {
  return new Date().toISOString().slice(0, 10);
}

function v4IsDone(t) {
  return ["Completed", "Approved"].includes(t.status);
}

function v4FmtMin(mins) {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h > 0 ? `${h}h ${r}m` : `${r}m`;
}

function v4Popup(title, html) {
  const box = el("v3-popup");
  if (!box) return;
  el("v3-popup-title").textContent = title;
  el("v3-popup-body").innerHTML = html;
  box.classList.remove("hidden");
}

async function v4LoadData() {
  if (!sb || !currentUser) return;
  try {
    const reqs = [
      sb.from("my_meetings").select("*").order("meeting_date", { ascending: false }).order("start_time", { ascending: true }),
      sb.from("moms").select("*").order("meeting_date", { ascending: false }).order("created_at", { ascending: false }),
      sb.from("mom_action_items").select("*").order("created_at", { ascending: true }),
    ];
    if (isAdmin()) {
      reqs.push(sb.from("performance_notes").select("*").order("note_date", { ascending: false }).order("created_at", { ascending: false }));
    }
    const res = await Promise.all(reqs);
    v4State.meetings = res[0].data || [];
    v4State.moms = res[1].data || [];
    v4State.momItems = res[2].data || [];
    if (isAdmin()) v4State.perfNotes = res[3]?.data || [];
    v4State.loaded = true;
  } catch (e) {
    console.warn("v4 load error", e);
  }
}

function v4StartMeetingTicker() {
  if (v4State.meetingTimerInterval) clearInterval(v4State.meetingTimerInterval);
  v4State.meetingTimerInterval = setInterval(() => {
    const now = Date.now();
    // Update any running meeting live counters
    document.querySelectorAll("[data-mtg-timer]").forEach((node) => {
      const m = v4State.meetings.find((x) => x.id === node.dataset.mtgTimer);
      if (!m || m.status !== "Running" || !m.started_at) return;
      const elapsedSec = Math.max(0, Math.floor((now - new Date(m.started_at).getTime()) / 1000));
      const mm = Math.floor(elapsedSec / 60);
      const ss = elapsedSec % 60;
      const over = mm >= (m.planned_minutes || 60);
      node.textContent = `● ${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")} / ${m.planned_minutes || 60}m`;
      node.className = "timer-badge " + (over ? "timer-late" : "timer-warn");
    });

    // 10-minute before meeting reminder
    const todayStr = v4Today();
    v4State.meetings.forEach((m) => {
      if (m.status !== "Scheduled" || m.meeting_date !== todayStr || !m.start_time) return;
      if (v4State.remindedMeetingIds.has(m.id)) return;
      const target = new Date(`${m.meeting_date}T${m.start_time}:00`).getTime();
      const diffMin = (target - now) / 60000;
      if (diffMin > 0 && diffMin <= 10) {
        v4State.remindedMeetingIds.add(m.id);
        v4Popup(
          "⏰ Meeting Starting Soon",
          `<div style="font-size:14px;line-height:1.6;">
            <strong>${esc(m.title)}</strong><br/>
            Starts at <strong>${esc(m.start_time)}</strong> (${Math.ceil(diffMin)} min left)<br/>
            Duration: <strong>${m.planned_minutes || 60} min</strong>${m.project_name ? ` · Project: <strong>${esc(m.project_name)}</strong>` : ""}
          </div>
          <div style="margin-top:14px;display:flex;gap:8px;justify-content:flex-end;">
            <button class="btn-primary" id="v4-rem-open">Open My Day</button>
          </div>`
        );
        const btn = el("v4-rem-open");
        if (btn) btn.onclick = () => { el("v3-popup").classList.add("hidden"); switchView("myday"); };
      }
    });
  }, 1000);
}

// ============================================================================
// 1. PERFORMANCE SCORECARD (Admin & Lead)
// ============================================================================
function computeScorecards() {
  const names = teamNames();
  const now = Date.now();
  const d7 = new Date(now - 7 * 86400000).toISOString();
  const d30 = new Date(now - 30 * 86400000).toISOString();

  return names.map((name) => {
    const list = state.tasks.filter((t) => t.assignee_name === name && t.status !== "NA");
    const active = list.filter((t) => !v4IsDone(t));
    const done = list.filter((t) => v4IsDone(t));
    const done7 = done.filter((t) => (t.completed_at || t.updated_at || "") >= d7).length;
    const done30 = done.filter((t) => (t.completed_at || t.updated_at || "") >= d30).length;

    // On-time delivery (uses completed_at vs due_at/due_date; fair to Blocked tasks)
    const dueEvaluated = done.filter((t) => t.due_at || t.due_date);
    const onTimeCount = dueEvaluated.filter((t) => {
      if (!t.completed_at) return true;
      const dueMs = t.due_at ? new Date(t.due_at).getTime() : new Date(t.due_date + "T17:00:00").getTime();
      return new Date(t.completed_at).getTime() <= dueMs;
    }).length;
    const onTimePct = dueEvaluated.length ? Math.round((onTimeCount / dueEvaluated.length) * 100) : 100;

    // First-time approval rate (checks no Needs Revision marker)
    const needsRevNow = list.filter((t) => t.status === "Needs Revision").length;
    const approvedCount = done.filter((t) => t.status === "Approved").length;
    const revisedDone = done.filter((t) => /revise|revision|rework/i.test(t.reviewer_notes || "")).length;
    const qualityDenom = approvedCount + needsRevNow + revisedDone;
    const qualityPct = qualityDenom > 0
      ? Math.round(((approvedCount - Math.min(revisedDone, approvedCount)) / qualityDenom) * 100)
      : (done.length ? 100 : 80);

    // Daily Progress % average across active tasks
    const avgProgress = active.length
      ? Math.round(active.reduce((s, t) => s + (Number(t.progress_pct) || 0), 0) / active.length)
      : 100;

    // Extension requests
    const extCount = list.filter((t) => t.extension_status === "pending" || t.extension_status === "approved").length;
    const extScore = Math.max(0, 100 - extCount * 15);

    // Overdue active
    const overdueActive = active.filter((t) => {
      if (t.status === "Blocked") return false;
      const dueMs = t.due_at ? new Date(t.due_at).getTime() : (t.due_date ? new Date(t.due_date + "T17:00:00").getTime() : null);
      return dueMs && dueMs < now;
    }).length;

    const score = Math.round(onTimePct * 0.4 + qualityPct * 0.35 + avgProgress * 0.15 + extScore * 0.1);
    const grade = score >= 90 ? "A+ Excellent" : score >= 78 ? "B Good" : score >= 65 ? "C Fair" : "Needs Support";
    const gradeCls = score >= 90 ? "grade-a" : score >= 78 ? "grade-b" : score >= 65 ? "grade-c" : "grade-d";

    return {
      name, total: list.length, active: active.length, done: done.length,
      done7, done30, overdueActive, onTimePct, qualityPct, avgProgress, extCount, score, grade, gradeCls,
    };
  });
}

function getFilteredPerfNotes() {
  const allowed = new Set(teamNames());
  return (v4State.perfNotes || []).filter((n) => {
    if (!isAdmin() && !allowed.has(n.engineer_name)) return false;
    const d = String(n.note_date || "");
    if (v4State.perfYear !== "all" && !d.startsWith(v4State.perfYear + "-")) return false;
    if (v4State.perfMonth !== "all" && d.slice(5, 7) !== v4State.perfMonth) return false;
    if (v4State.perfEngineerFilter && n.engineer_name !== v4State.perfEngineerFilter) return false;
    return true;
  });
}

function openAddPerfNotePopup(defaultEngineer, onSaved) {
  const names = teamNames();
  const sel = defaultEngineer || names[0] || "";
  v4Popup(
    "📝 Add Performance Note (Private)",
    `<form id="v4-pnote-form">
      <div class="form-row">
        <div class="form-group"><label>Engineer *</label>
          <select id="pn-eng" required>${names.map((n) => `<option value="${esc(n)}" ${n === sel ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>
        </div>
        <div class="form-group"><label>Date *</label><input type="date" id="pn-date" value="${v4Today()}" required /></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Type *</label>
          <select id="pn-type">
            <option value="positive">👍 Positive (موقف إيجابي)</option>
            <option value="negative">👎 Negative (موقف سلبي)</option>
            <option value="neutral">📝 Neutral (ملاحظة عامة)</option>
          </select>
        </div>
        <div class="form-group"><label>Category</label>
          <select id="pn-cat">
            <option value="Quality">Quality</option>
            <option value="Deadline">Deadline</option>
            <option value="Teamwork">Teamwork</option>
            <option value="Ownership">Ownership</option>
            <option value="Communication">Communication</option>
            <option value="General" selected>General</option>
          </select>
        </div>
      </div>
      <div class="form-group"><label>Note / Situation Details *</label>
        <textarea id="pn-text" rows="3" required placeholder="مثال: خلص حسابات الـ Basement بدري وبدقة ممتازة / تأخر في تسليم تعديل الدكت بدون إخطار..."></textarea>
      </div>
      <div style="font-size:11.5px;color:var(--text-muted);margin-bottom:10px;">
        🔒 Visible only to Admin (hidden from Team Leads &amp; Engineers). Saved permanently for Monthly &amp; Annual reviews.
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <button type="submit" class="btn-primary">Save Note</button>
      </div>
    </form>`
  );
  el("v4-pnote-form").onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await sb.from("performance_notes").insert({
      engineer_name: el("pn-eng").value,
      note_date: el("pn-date").value,
      note_type: el("pn-type").value,
      category: el("pn-cat").value,
      note_text: el("pn-text").value.trim(),
      created_by: currentUser.id,
      created_by_name: currentUser.name,
    });
    if (error) return showToast("Error: " + error.message);
    el("v3-popup").classList.add("hidden");
    showToast("Performance note saved 🔒");
    await v4LoadData();
    if (onSaved) onSaved();
  };
}

function renderPerformanceView(c) {
  let rows = computeScorecards();
  if (v4State.perfSort === "score") rows.sort((a, b) => b.score - a.score);
  else if (v4State.perfSort === "ontime") rows.sort((a, b) => b.onTimePct - a.onTimePct);
  else if (v4State.perfSort === "velocity") rows.sort((a, b) => b.done30 - a.done30);
  else if (v4State.perfSort === "load") rows.sort((a, b) => b.active - a.active);

  const years = Array.from(new Set([String(new Date().getFullYear()), String(new Date().getFullYear() - 1)].concat((v4State.perfNotes || []).map((n) => String(n.note_date || "").slice(0, 4)).filter(Boolean)))).sort().reverse();
  const periodNotes = getFilteredPerfNotes();
  const noteCountMap = {};
  (v4State.perfNotes || []).forEach((n) => {
    const d = String(n.note_date || "");
    if (v4State.perfYear !== "all" && !d.startsWith(v4State.perfYear + "-")) return;
    if (v4State.perfMonth !== "all" && d.slice(5, 7) !== v4State.perfMonth) return;
    if (!noteCountMap[n.engineer_name]) noteCountMap[n.engineer_name] = { pos: 0, neg: 0, neu: 0 };
    if (n.note_type === "positive") noteCountMap[n.engineer_name].pos++;
    else if (n.note_type === "negative") noteCountMap[n.engineer_name].neg++;
    else noteCountMap[n.engineer_name].neu++;
  });
  rows = rows.map((r) => ({ ...r, posNotes: noteCountMap[r.name]?.pos || 0, negNotes: noteCountMap[r.name]?.neg || 0 }));

  const avgScore = rows.length ? Math.round(rows.reduce((s, r) => s + r.score, 0) / rows.length) : 0;
  const avgOnTime = rows.length ? Math.round(rows.reduce((s, r) => s + r.onTimePct, 0) / rows.length) : 0;
  const totalClosed7 = rows.reduce((s, r) => s + r.done7, 0);
  const totalOverdue = rows.reduce((s, r) => s + r.overdueActive, 0);
  const months = [["01","Jan"],["02","Feb"],["03","Mar"],["04","Apr"],["05","May"],["06","Jun"],["07","Jul"],["08","Aug"],["09","Sep"],["10","Oct"],["11","Nov"],["12","Dec"]];
  const teamOpts = teamNames();

  c.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card"><div class="kpi-label">Team Avg Score</div><div class="kpi-val">${avgScore}/100</div></div>
      <div class="kpi-card"><div class="kpi-label">Avg On-Time Delivery</div><div class="kpi-val" style="color:var(--success)">${avgOnTime}%</div></div>
      <div class="kpi-card"><div class="kpi-label">Closed (Last 7 Days)</div><div class="kpi-val">${totalClosed7}</div></div>
      <div class="kpi-card"><div class="kpi-label">Active Overdue</div><div class="kpi-val" style="color:var(--danger)">${totalOverdue}</div></div>
    </div>

    <div class="panel" style="margin-top:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
        <div>
          <h3 style="margin:0;">🏆 Weighted Engineer Performance Scorecard</h3>
          <div style="font-size:12px;color:var(--text-muted);margin-top:3px;">
            Formula: <strong>40%</strong> On-Time Delivery · <strong>35%</strong> Quality (1st-Time Approval) · <strong>15%</strong> Daily Progress % · <strong>10%</strong> Low Extensions
          </div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <button class="btn-primary" id="v4-add-pnote-top">+ Add Note (👍/👎)</button>
          <select id="v4-perf-sort" class="search-input" style="width:auto;">
            <option value="score" ${v4State.perfSort === "score" ? "selected" : ""}>Sort: Overall Score</option>
            <option value="ontime" ${v4State.perfSort === "ontime" ? "selected" : ""}>Sort: On-Time %</option>
            <option value="velocity" ${v4State.perfSort === "velocity" ? "selected" : ""}>Sort: Velocity (30d)</option>
            <option value="load" ${v4State.perfSort === "load" ? "selected" : ""}>Sort: Active Load</option>
          </select>
          <button class="btn-ghost" id="v4-perf-csv">⬇️ Export CSV</button>
        </div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>#</th><th>Engineer</th><th>Score</th><th>On-Time %</th><th>Quality %</th>
              <th>Avg Progress %</th><th>Extensions</th><th>Active / Overdue</th><th>Notes (👍/👎)</th><th>Closed (7d / 30d)</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r, i) => `
              <tr>
                <td><strong>${i + 1}</strong></td>
                <td><strong>${esc(r.name)}</strong></td>
                <td>
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span class="grade-badge ${r.gradeCls}">${r.score}</span>
                    <span style="font-size:11px;color:var(--text-muted);">${r.grade}</span>
                  </div>
                </td>
                <td>
                  <div class="mini-bar-wrap"><div class="mini-bar" style="width:${r.onTimePct}%;background:var(--success)"></div></div>
                  <span style="font-size:12px;">${r.onTimePct}%</span>
                </td>
                <td>
                  <div class="mini-bar-wrap"><div class="mini-bar" style="width:${r.qualityPct}%;background:var(--primary)"></div></div>
                  <span style="font-size:12px;">${r.qualityPct}%</span>
                </td>
                <td>${r.avgProgress}%</td>
                <td>${r.extCount > 0 ? `<span class="timer-badge timer-warn">${r.extCount}</span>` : "0"}</td>
                <td>${r.active} active ${r.overdueActive ? `· <span style="color:var(--danger);font-weight:700">${r.overdueActive} late</span>` : ""}</td>
                <td>
                  <div style="display:flex;gap:5px;align-items:center;">
                    <span class="timer-badge timer-ok" title="Positive notes">👍 ${r.posNotes}</span>
                    <span class="timer-badge ${r.negNotes ? "timer-late" : "timer-paused"}" title="Negative notes">👎 ${r.negNotes}</span>
                    <button class="qact" data-add-pnote="${esc(r.name)}" title="Add note">+</button>
                  </div>
                </td>
                <td><strong>${r.done7}</strong> / ${r.done30}</td>
              </tr>`).join("") || `<tr><td colspan="10" class="empty-state">No engineers found</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>

    <div class="panel" style="margin-top:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
        <div>
          <h3 style="margin:0;">🔒 Evaluation Notes &amp; Incident Log (${periodNotes.length})</h3>
          <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">Admin-only — dated reminders for Monthly &amp; Annual reviews.</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <select id="v4-pn-eng" class="search-input" style="width:auto;">
            <option value="">All Engineers</option>
            ${teamOpts.map((n) => `<option value="${esc(n)}" ${v4State.perfEngineerFilter === n ? "selected" : ""}>${esc(n)}</option>`).join("")}
          </select>
          <select id="v4-pn-year" class="search-input" style="width:auto;">
            <option value="all" ${v4State.perfYear === "all" ? "selected" : ""}>All Years</option>
            ${years.map((y) => `<option value="${y}" ${v4State.perfYear === y ? "selected" : ""}>${y}</option>`).join("")}
          </select>
          <select id="v4-pn-month" class="search-input" style="width:auto;">
            <option value="all" ${v4State.perfMonth === "all" ? "selected" : ""}>All Months</option>
            ${months.map(([num, lbl]) => `<option value="${num}" ${v4State.perfMonth === num ? "selected" : ""}>${lbl}</option>`).join("")}
          </select>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:8px;">
        ${periodNotes.map((n) => {
          const icon = n.note_type === "positive" ? "👍" : n.note_type === "negative" ? "👎" : "📝";
          const cls = n.note_type === "positive" ? "pnote-pos" : n.note_type === "negative" ? "pnote-neg" : "pnote-neu";
          return `<div class="pnote-card ${cls}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong>${icon} ${esc(n.engineer_name)}</strong>
                <span class="queue-pill">${esc(n.note_date)}</span>
                <span class="timer-badge timer-paused">${esc(n.category || "General")}</span>
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="font-size:11px;color:var(--text-muted);">by ${esc(n.created_by_name || "Admin")}</span>
                <button class="qact" style="color:var(--danger)" data-del-pnote="${n.id}" title="Delete note">🗑️</button>
              </div>
            </div>
            <div style="margin-top:6px;font-size:13px;line-height:1.5;">${esc(n.note_text)}</div>
          </div>`;
        }).join("") || `<div class="empty-state">No evaluation notes logged for this period yet. Click <strong>+ Add Note (👍/👎)</strong> to record a good or bad situation with its date.</div>`}
      </div>
    </div>

    <div class="panel" style="margin-top:14px;">
      <h3 style="margin:0 0 12px 0;">📊 Load Balance &amp; Score Comparison</h3>
      <div class="perf-bars">
        ${rows.map((r) => `
          <div class="perf-bar-row">
            <div class="perf-bar-name">${esc(r.name)}</div>
            <div class="perf-bar-track">
              <div class="perf-bar-fill" style="width:${r.score}%;"></div>
            </div>
            <div class="perf-bar-num">${r.score}/100 · ${r.active} active</div>
          </div>`).join("")}
      </div>
    </div>
  `;

  el("v4-add-pnote-top").onclick = () => openAddPerfNotePopup(v4State.perfEngineerFilter || "", () => renderPerformanceView(c));
  c.querySelectorAll("[data-add-pnote]").forEach((b) => (b.onclick = () => openAddPerfNotePopup(b.dataset.addPnote, () => renderPerformanceView(c))));
  c.querySelectorAll("[data-del-pnote]").forEach((b) => (b.onclick = async () => {
    if (!confirm("Delete this performance note?")) return;
    await sb.from("performance_notes").delete().eq("id", b.dataset.delPnote);
    await v4LoadData();
    renderPerformanceView(c);
  }));
  el("v4-pn-eng").onchange = (e) => { v4State.perfEngineerFilter = e.target.value; renderPerformanceView(c); };
  el("v4-pn-year").onchange = (e) => { v4State.perfYear = e.target.value; renderPerformanceView(c); };
  el("v4-pn-month").onchange = (e) => { v4State.perfMonth = e.target.value; renderPerformanceView(c); };

  el("v4-perf-sort").onchange = (e) => { v4State.perfSort = e.target.value; renderPerformanceView(c); };
  el("v4-perf-csv").onclick = () => {
    const header = "Rank,Engineer,Score,Grade,OnTimePct,QualityPct,AvgProgressPct,Extensions,Active,Overdue,PosNotes,NegNotes,Closed7d,Closed30d\n";
    const body = rows.map((r, i) => [i + 1, `"${r.name}"`, r.score, `"${r.grade}"`, r.onTimePct, r.qualityPct, r.avgProgress, r.extCount, r.active, r.overdueActive, r.posNotes, r.negNotes, r.done7, r.done30].join(",")).join("\n");
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `HVAC_Scorecard_${v4Today()}.csv`;
    a.click();
    showToast("Scorecard CSV exported!");
  };
}

// ============================================================================
// 2. MY DAY (Tasks + Meetings + Live Timer + Capacity Bar + EOD Wrap)
// ============================================================================
function renderMyDayView(c) {
  const today = v4Today();
  const weekAgo = addDays(today, -7);

  const myMeetings = v4State.meetings.filter((m) => m.owner_id === currentUser.id);
  const todayMeetings = myMeetings.filter((m) => m.meeting_date === today).sort((a, b) => (a.start_time || "").localeCompare(b.start_time || ""));
  const upcomingMeetings = myMeetings.filter((m) => m.meeting_date > today).sort((a, b) => `${a.meeting_date} ${a.start_time}`.localeCompare(`${b.meeting_date} ${b.start_time}`));
  const weekMeetings = myMeetings.filter((m) => m.meeting_date >= weekAgo && m.meeting_date <= today);

  const myTasks = state.tasks.filter((t) => {
    const matchMe = String(t.assignee_name || "").toLowerCase() === String(currentUser.name || "").toLowerCase();
    return matchMe && t.status !== "NA";
  });
  const todayTasks = myTasks.filter((t) => !v4IsDone(t) && (t.due_date === today || t.is_focus_today || (t.due_at && t.due_at.slice(0, 10) === today)));
  const doneTodayTasks = myTasks.filter((t) => v4IsDone(t) && (t.completed_at || "").slice(0, 10) === today);

  const mtgMinsToday = todayMeetings.reduce((s, m) => s + (m.actual_minutes || m.planned_minutes || 0), 0);
  const taskHoursToday = todayTasks.reduce((s, t) => s + (Number(t.est_hours) || 1), 0);
  const totalPlannedHours = mtgMinsToday / 60 + taskHoursToday;
  const capacityPct = Math.min(120, Math.round((totalPlannedHours / 8) * 100));
  const overHours = totalPlannedHours - 8;

  const weekMtgHours = weekMeetings.reduce((s, m) => s + (m.actual_minutes || m.planned_minutes || 0), 0) / 60;
  const focusRatio = Math.max(0, Math.min(100, Math.round((1 - weekMtgHours / Math.max(40, weekMtgHours + 1)) * 100)));

  const projOpts = Array.from(new Set(state.projects.map((p) => p.name).concat(["General"]))).sort();
  const teamOpts = teamNames();

  c.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card"><div class="kpi-label">Meetings Today</div><div class="kpi-val">${todayMeetings.length} <span style="font-size:13px;color:var(--text-muted)">(${v4FmtMin(mtgMinsToday)})</span></div></div>
      <div class="kpi-card"><div class="kpi-label">Focus Tasks Today</div><div class="kpi-val">${todayTasks.length} <span style="font-size:13px;color:var(--text-muted)">(${taskHoursToday.toFixed(1)}h)</span></div></div>
      <div class="kpi-card"><div class="kpi-label">8h Capacity Load</div><div class="kpi-val" style="color:${overHours > 0 ? "var(--danger)" : "var(--success)"}">${totalPlannedHours.toFixed(1)} / 8h</div></div>
      <div class="kpi-card"><div class="kpi-label">Focus Ratio (Week)</div><div class="kpi-val">${focusRatio}% <span style="font-size:11px;color:var(--text-muted)">Exec vs Mtg</span></div></div>
    </div>

    <div class="panel" style="margin-top:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <strong>📊 Today's 8-Hour Capacity Bar</strong>
        <div style="display:flex;gap:8px;align-items:center;">
          ${overHours > 0 ? `<span class="timer-badge timer-late">⚠️ Overbooked by ${overHours.toFixed(1)}h</span>` : `<span class="timer-badge timer-ok">✅ ${(8 - totalPlannedHours).toFixed(1)}h buffer free</span>`}
          <button class="btn-primary" id="v4-eod-wrap">🌙 End-of-Day Wrap</button>
        </div>
      </div>
      <div class="capacity-track" style="margin-top:10px;">
        <div class="capacity-mtg" style="width:${Math.min(100, (mtgMinsToday / 480) * 100)}%" title="Meetings: ${v4FmtMin(mtgMinsToday)}"></div>
        <div class="capacity-task" style="width:${Math.min(100, (taskHoursToday / 8) * 100)}%" title="Tasks: ${taskHoursToday.toFixed(1)}h"></div>
      </div>
      <div style="display:flex;gap:14px;font-size:11.5px;color:var(--text-muted);margin-top:6px;">
        <span>🟣 Meetings: ${v4FmtMin(mtgMinsToday)}</span>
        <span>🔵 Tasks: ${taskHoursToday.toFixed(1)}h</span>
        <span>🏁 Completed Today: ${doneTodayTasks.length}</span>
      </div>
    </div>

    <div class="v4-grid-2" style="margin-top:14px;">
      <div class="panel">
        <h3 style="margin:0 0 10px 0;">➕ Schedule / Log Meeting</h3>
        <form id="v4-mtg-form">
          <div class="form-group"><label>Meeting Title *</label><input type="text" id="vm-title" required placeholder="e.g., HVAC Coordination — Office Floor 2" /></div>
          <div class="form-row">
            <div class="form-group"><label>Project</label><select id="vm-proj">${projOpts.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("")}</select></div>
            <div class="form-group"><label>Type</label><select id="vm-type"><option>Coordination</option><option>Internal</option><option>Client</option><option>Consultant</option><option>Site</option></select></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>Date</label><input type="date" id="vm-date" value="${today}" required /></div>
            <div class="form-group"><label>Start Time</label><input type="time" id="vm-time" value="10:00" /></div>
            <div class="form-group"><label>Planned (min)</label><select id="vm-dur"><option value="15">15 min</option><option value="30">30 min</option><option value="45">45 min</option><option value="60" selected>60 min</option><option value="90">90 min</option><option value="120">120 min</option></select></div>
          </div>
          <div class="form-group">
            <label>Attendees</label>
            <div class="chip-select" id="vm-attendees">
              ${teamOpts.map((n) => `<label class="chip-opt"><input type="checkbox" value="${esc(n)}" /> ${esc(n)}</label>`).join("")}
            </div>
          </div>
          <div class="form-group"><label>Notes / Agenda</label><textarea id="vm-notes" rows="2" placeholder="Agenda points..."></textarea></div>
          <button type="submit" class="btn-primary">Save Meeting</button>
        </form>
      </div>

      <div class="panel">
        <h3 style="margin:0 0 10px 0;">🗓️ Today's Meetings (${todayMeetings.length})</h3>
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${todayMeetings.map((m) => `
            <div class="mtg-card ${m.status === "Running" ? "running" : ""}">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                <div>
                  <div style="font-weight:700;">${esc(m.start_time || "--:--")} · ${esc(m.title)}</div>
                  <div style="font-size:11.5px;color:var(--text-muted);">${esc(m.meeting_type)}${m.project_name ? ` · ${esc(m.project_name)}` : ""} · Planned ${m.planned_minutes || 60}m ${m.actual_minutes ? `· Actual <strong>${m.actual_minutes}m</strong>` : ""}</div>
                </div>
                ${m.status === "Running" ? `<span class="timer-badge timer-warn" data-mtg-timer="${m.id}">● 00:00</span>` : `<span class="timer-badge ${m.status === "Done" ? "timer-ok" : "timer-paused"}">${m.status}</span>`}
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
                ${m.status === "Scheduled" ? `<button class="btn-primary" style="padding:4px 10px;font-size:12px;" data-mtg-start="${m.id}">▶ Start Timer</button>` : ""}
                ${m.status === "Running" ? `<button class="btn-primary" style="padding:4px 10px;font-size:12px;background:var(--danger)" data-mtg-stop="${m.id}">⏹ Stop &amp; Save</button>` : ""}
                ${isManager() ? `<button class="btn-ghost" style="padding:4px 10px;font-size:12px;" data-mtg-mom="${m.id}">📝 Create MOM</button>` : ""}
                <button class="btn-ghost" style="padding:4px 10px;font-size:12px;" data-mtg-ts="${m.id}">⏱️ → Timesheet</button>
                <button class="btn-ghost" style="padding:4px 10px;font-size:12px;color:var(--danger)" data-mtg-del="${m.id}">🗑️</button>
              </div>
            </div>`).join("") || `<div class="empty-state">No meetings scheduled for today.</div>`}
        </div>

        ${upcomingMeetings.length ? `
          <h4 style="margin:14px 0 6px 0;font-size:13px;color:var(--text-muted);">Upcoming</h4>
          ${upcomingMeetings.slice(0, 5).map((m) => `<div style="font-size:12.5px;padding:6px 0;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;">
            <span><strong>${esc(m.meeting_date)} ${esc(m.start_time || "")}</strong> — ${esc(m.title)}</span>
            <span style="color:var(--text-muted)">${m.planned_minutes || 60}m</span>
          </div>`).join("")}
        ` : ""}
      </div>
    </div>

    <div class="panel" style="margin-top:14px;">
      <h3 style="margin:0 0 10px 0;">⚡ Today's Focus &amp; Due Tasks (${todayTasks.length})</h3>
      ${todayTasks.map((t) => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border);gap:10px;">
          <div><strong>${esc(t.title)}</strong> <span style="font-size:11.5px;color:var(--text-muted);">· ${esc(t.project || "")} / ${esc(t.building || "")}</span></div>
          <div style="display:flex;gap:8px;align-items:center;">
            <span style="font-size:12px;color:var(--text-muted);">${t.est_hours || 1}h</span>
            <span class="pill ${pillCls(t.status)}">${esc(t.status)}</span>
          </div>
        </div>`).join("") || `<div class="empty-state">No focus tasks assigned for today.</div>`}
    </div>
  `;

  el("v4-mtg-form").onsubmit = async (e) => {
    e.preventDefault();
    const attendees = Array.from(document.querySelectorAll("#vm-attendees input:checked")).map((i) => i.value);
    const { error } = await sb.from("my_meetings").insert({
      owner_id: currentUser.id,
      owner_name: currentUser.name,
      title: el("vm-title").value.trim(),
      project_name: el("vm-proj").value,
      meeting_type: el("vm-type").value,
      meeting_date: el("vm-date").value,
      start_time: el("vm-time").value,
      planned_minutes: Number(el("vm-dur").value),
      attendees,
      notes: el("vm-notes").value.trim(),
    });
    if (error) return showToast("Error: " + error.message);
    showToast("Meeting saved!");
    await v4LoadData();
    renderMyDayView(c);
  };

  c.querySelectorAll("[data-mtg-start]").forEach((b) => (b.onclick = async () => {
    await sb.from("my_meetings").update({ status: "Running", started_at: new Date().toISOString() }).eq("id", b.dataset.mtgStart);
    await v4LoadData();
    renderMyDayView(c);
  }));

  c.querySelectorAll("[data-mtg-stop]").forEach((b) => (b.onclick = async () => {
    const m = v4State.meetings.find((x) => x.id === b.dataset.mtgStop);
    const actual = m && m.started_at ? Math.max(1, Math.round((Date.now() - new Date(m.started_at).getTime()) / 60000)) : (m?.planned_minutes || 60);
    await sb.from("my_meetings").update({ status: "Done", ended_at: new Date().toISOString(), actual_minutes: actual }).eq("id", b.dataset.mtgStop);
    showToast(`Meeting stopped — logged ${actual} min`);
    await v4LoadData();
    renderMyDayView(c);
  }));

  c.querySelectorAll("[data-mtg-del]").forEach((b) => (b.onclick = async () => {
    if (!confirm("Delete this meeting?")) return;
    await sb.from("my_meetings").delete().eq("id", b.dataset.mtgDel);
    await v4LoadData();
    renderMyDayView(c);
  }));

  c.querySelectorAll("[data-mtg-mom]").forEach((b) => (b.onclick = () => {
    const m = v4State.meetings.find((x) => x.id === b.dataset.mtgMom);
    window._v4PrefillMeeting = m || null;
    switchView("moms");
  }));

  c.querySelectorAll("[data-mtg-ts]").forEach((b) => (b.onclick = async () => {
    const m = v4State.meetings.find((x) => x.id === b.dataset.mtgTs);
    if (!m) return;
    const hrs = Math.max(0.5, Number(((m.actual_minutes || m.planned_minutes || 60) / 60).toFixed(1)));
    const { error } = await sb.from("timesheet_entries").insert({
      user_id: currentUser.id,
      engineer_name: currentUser.name,
      log_date: m.meeting_date,
      entry_type: "general",
      project_name: m.project_name || "General",
      building_name: m.building_name || "",
      hours: hrs,
      note: `Meeting: ${m.title}`,
    });
    if (error) return showToast("Error: " + error.message);
    showToast(`Logged ${hrs}h meeting → Timesheet ✅`);
    if (window.v6LoadData) v6LoadData();
  }));

  el("v4-eod-wrap").onclick = () => {
    v4Popup(
      "🌙 End-of-Day Wrap Summary",
      `<div style="font-size:14px;line-height:1.8;">
        <div>✅ Tasks completed today: <strong>${doneTodayTasks.length}</strong></div>
        <div>⏳ Open focus/due tasks to roll over: <strong>${todayTasks.length}</strong></div>
        <div>🗓️ Meetings today: <strong>${todayMeetings.length}</strong> (${v4FmtMin(mtgMinsToday)})</div>
        <div>📊 Total time committed: <strong>${totalPlannedHours.toFixed(1)}h / 8h</strong></div>
      </div>
      <div style="margin-top:12px;font-size:12px;color:var(--text-muted);">
        Tip: Use <strong>Create MOM</strong> on any finished meeting to push action items straight to Teams!
      </div>`
    );
  };
}

// ============================================================================
// 3. MOMs (Minutes of Meeting per Project + Read Receipts + Push to Tasks)
// ============================================================================
function renderMomsView(c) {
  const projFilter = activeProject || "";
  const moms = v4State.moms.filter((m) => !projFilter || m.project_name === projFilter);
  const projOpts = Array.from(new Set(state.projects.map((p) => p.name).concat(["General"]))).sort();
  const teamOpts = teamNames();
  const pf = window._v4PrefillMeeting || null;
  window._v4PrefillMeeting = null;

  c.innerHTML = `
    ${isManager() ? `
    <div class="panel" style="margin-bottom:14px;">
      <h3 style="margin:0 0 10px 0;">📝 Create Project MOM (Minutes of Meeting)</h3>
      <form id="v4-mom-form">
        <div class="form-row">
          <div class="form-group" style="flex:2;"><label>MOM Title *</label><input type="text" id="mom-title" required value="${esc(pf?.title || "")}" placeholder="e.g., Weekly HVAC Coordination Meeting #12" /></div>
          <div class="form-group"><label>Project *</label><select id="mom-proj">${projOpts.map((p) => `<option value="${esc(p)}" ${(pf?.project_name || activeProject) === p ? "selected" : ""}>${esc(p)}</option>`).join("")}</select></div>
          <div class="form-group"><label>Building / Zone</label><input type="text" id="mom-bldg" value="${esc(pf?.building_name || activeBuilding || "")}" placeholder="OFFICE / ALL" /></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Date</label><input type="date" id="mom-date" value="${esc(pf?.meeting_date || v4Today())}" /></div>
          <div class="form-group"><label>Duration (min)</label><input type="number" id="mom-dur" min="5" value="${pf?.actual_minutes || pf?.planned_minutes || 60}" /></div>
        </div>
        <div class="form-group">
          <label>Send To (Only selected people see this MOM)</label>
          <div class="chip-select" id="mom-recips">
            ${teamOpts.map((n) => `<label class="chip-opt"><input type="checkbox" value="${esc(n)}" ${(pf?.attendees || []).includes(n) ? "checked" : ""} /> ${esc(n)}</label>`).join("")}
          </div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Discussion Summary</label><textarea id="mom-summary" rows="2">${esc(pf?.notes || "")}</textarea></div>
          <div class="form-group"><label>Key Decisions</label><textarea id="mom-decisions" rows="2" placeholder="1. Approved duct route..."></textarea></div>
        </div>
        <div class="form-group">
          <label>Action Items (can be pushed straight to Tasks &amp; Teams DM)</label>
          <div id="mom-items-builder" style="display:flex;flex-direction:column;gap:6px;"></div>
          <button type="button" class="btn-ghost" id="btn-add-mom-row" style="margin-top:6px;">+ Add Action Item</button>
        </div>
        <button type="submit" class="btn-primary">Save MOM</button>
      </form>
    </div>` : ""}

    <div style="display:flex;flex-direction:column;gap:14px;">
      ${moms.map((m) => {
        const items = v4State.momItems.filter((i) => i.mom_id === m.id);
        const recips = m.recipients || [];
        const acked = m.acknowledged_by || [];
        const iAcked = acked.includes(currentUser.name);
        const pendingPush = items.filter((i) => !i.linked_task_id);
        return `
        <div class="panel mom-card" data-mom-card="${m.id}">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;">
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="queue-pill">${esc(m.mom_code)}</span>
                <h3 style="margin:0;">${esc(m.title)}</h3>
              </div>
              <div style="font-size:12px;color:var(--text-muted);margin-top:4px;">
                📁 <strong>${esc(m.project_name)}</strong>${m.building_name ? ` / ${esc(m.building_name)}` : ""} · 📅 ${esc(m.meeting_date)} · ⏱ ${m.duration_minutes || 60} min · By ${esc(m.organizer_name || "Admin")}
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${!iAcked && recips.includes(currentUser.name) ? `<button class="btn-primary" data-ack-mom="${m.id}">✅ Acknowledge</button>` : ""}
              ${iAcked ? `<span class="timer-badge timer-ok">✅ Read</span>` : ""}
              ${isManager() && pendingPush.length ? `<button class="btn-primary" data-push-all="${m.id}">🚀 Push All (${pendingPush.length})</button>` : ""}
              <button class="btn-ghost" data-print-mom="${m.id}">🖨️ Print / PDF</button>
              ${isAdmin() ? `<button class="btn-ghost" style="color:var(--danger)" data-del-mom="${m.id}">🗑️</button>` : ""}
            </div>
          </div>

          <div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <span style="font-size:11.5px;color:var(--text-muted);font-weight:700;">Recipients (${acked.length}/${recips.length} Read):</span>
            ${recips.map((r) => `<span class="timer-badge ${acked.includes(r) ? "timer-ok" : "timer-paused"}">${acked.includes(r) ? "✅" : "○"} ${esc(r)}</span>`).join("") || `<span style="font-size:12px;color:var(--text-muted);">None selected</span>`}
          </div>

          ${m.summary ? `<div style="margin-top:10px;font-size:13px;"><strong>Summary:</strong> ${esc(m.summary)}</div>` : ""}
          ${m.decisions ? `<div style="margin-top:6px;font-size:13px;"><strong>Decisions:</strong> ${esc(m.decisions)}</div>` : ""}

          ${items.length ? `
          <div class="table-wrap" style="margin-top:12px;">
            <table class="data-table">
              <thead><tr><th>Action Item</th><th>Owner</th><th>Due</th><th>Priority</th><th>Task Status / Action</th></tr></thead>
              <tbody>
                ${items.map((it) => {
                  const lt = it.linked_task_id ? state.tasks.find((x) => x.id === it.linked_task_id) : null;
                  return `<tr>
                    <td>${esc(it.item_text)}</td>
                    <td>${esc(it.assignee_name || "—")}</td>
                    <td>${esc(it.due_date || "—")}</td>
                    <td>${esc(it.priority)}</td>
                    <td>
                      ${lt
                        ? `<span class="pill ${pillCls(lt.status)}">${esc(lt.status)}</span>`
                        : (isManager() ? `<button class="btn-primary" style="padding:3px 9px;font-size:11.5px;" data-push-item="${it.id}">🚀 Push to Tasks &amp; Teams</button>` : `<span style="color:var(--text-muted);font-size:12px;">Pending</span>`)}
                    </td>
                  </tr>`;
                }).join("")}
              </tbody>
            </table>
          </div>` : ""}
        </div>`;
      }).join("") || `<div class="panel empty-state">No MOMs found${projFilter ? ` for project "${esc(projFilter)}"` : ""}.</div>`}
    </div>
  `;

  if (isManager() && el("v4-mom-form")) {
    const builder = el("mom-items-builder");
    const addRow = () => {
      const row = document.createElement("div");
      row.className = "mom-builder-row";
      row.innerHTML = `
        <input type="text" placeholder="Action item description..." class="mi-text" style="flex:2;" />
        <select class="mi-owner">${teamOpts.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join("")}</select>
        <input type="date" class="mi-due" value="${addDays(v4Today(), 2)}" />
        <select class="mi-prio"><option>High</option><option selected>Medium</option><option>Low</option></select>
        <button type="button" class="btn-ghost" onclick="this.parentElement.remove()">✕</button>`;
      builder.appendChild(row);
    };
    addRow();
    el("btn-add-mom-row").onclick = addRow;

    el("v4-mom-form").onsubmit = async (e) => {
      e.preventDefault();
      const recipients = Array.from(document.querySelectorAll("#mom-recips input:checked")).map((i) => i.value);
      const { data: mom, error } = await sb.from("moms").insert({
        title: el("mom-title").value.trim(),
        project_name: el("mom-proj").value,
        building_name: el("mom-bldg").value.trim() || "GENERAL",
        meeting_date: el("mom-date").value,
        duration_minutes: Number(el("mom-dur").value) || 60,
        meeting_id: pf?.id || null,
        organizer_name: currentUser.name,
        summary: el("mom-summary").value.trim(),
        decisions: el("mom-decisions").value.trim(),
        recipients,
        created_by: currentUser.id,
      }).select().single();
      if (error || !mom) return showToast("Error: " + (error?.message || "Failed"));

      const rows = Array.from(builder.querySelectorAll(".mom-builder-row"))
        .map((r) => ({
          mom_id: mom.id,
          item_text: r.querySelector(".mi-text").value.trim(),
          assignee_name: r.querySelector(".mi-owner").value,
          due_date: r.querySelector(".mi-due").value || null,
          priority: r.querySelector(".mi-prio").value,
        }))
        .filter((x) => x.item_text);
      if (rows.length) await sb.from("mom_action_items").insert(rows);

      // Notify recipients
      for (const rName of recipients) {
        await createNotification(rName, "", `📝 New MOM: ${mom.title}`, `${mom.project_name} (${mom.mom_code})`, null);
      }
      showToast("MOM saved & recipients notified!");
      await v4LoadData();
      renderMomsView(c);
    };
  }

  c.querySelectorAll("[data-ack-mom]").forEach((b) => (b.onclick = async () => {
    await sb.rpc("acknowledge_mom", { p_mom_id: b.dataset.ackMom });
    showToast("Marked as Read ✅");
    await v4LoadData();
    renderMomsView(c);
  }));

  c.querySelectorAll("[data-del-mom]").forEach((b) => (b.onclick = async () => {
    if (!confirm("Delete this MOM?")) return;
    await sb.from("moms").delete().eq("id", b.dataset.delMom);
    await v4LoadData();
    renderMomsView(c);
  }));

  async function pushActionItem(item) {
    const mom = v4State.moms.find((x) => x.id === item.mom_id);
    if (!mom || item.linked_task_id) return;
    const newId = "MOM-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
    const prof = state.profiles.find((p) => p.name === item.assignee_name);
    const { error } = await sb.from("tasks").insert({
      id: newId,
      project: mom.project_name,
      building: mom.building_name || "GENERAL",
      track: "General",
      phase: "MOM Action",
      title: item.item_text,
      assignee_name: item.assignee_name || "",
      assignee_email: prof?.email || "",
      status: "Not Started",
      priority: item.priority || "Medium",
      due_date: item.due_date || null,
      due_at: item.due_date ? `${item.due_date}T17:00:00` : null,
      notes: `From ${mom.mom_code}: ${mom.title}`,
      type: "daily",
      queue_order: 1,
    });
    if (error) return showToast("Error pushing task: " + error.message);
    await sb.from("mom_action_items").update({ linked_task_id: newId }).eq("id", item.id);
    await createNotification(item.assignee_name, prof?.email || "", `New Task from ${mom.mom_code}`, item.item_text, newId);
  }

  c.querySelectorAll("[data-push-item]").forEach((b) => (b.onclick = async () => {
    const item = v4State.momItems.find((x) => x.id === b.dataset.pushItem);
    await pushActionItem(item);
    showToast("Task pushed & Teams DM sent!");
    await Promise.all([fetchAllData(), v4LoadData()]);
    renderMomsView(c);
  }));

  c.querySelectorAll("[data-push-all]").forEach((b) => (b.onclick = async () => {
    const items = v4State.momItems.filter((x) => x.mom_id === b.dataset.pushAll && !x.linked_task_id);
    for (const it of items) await pushActionItem(it);
    showToast(`Pushed ${items.length} tasks & sent Teams DMs!`);
    await Promise.all([fetchAllData(), v4LoadData()]);
    renderMomsView(c);
  }));

  c.querySelectorAll("[data-print-mom]").forEach((b) => (b.onclick = () => {
    const m = v4State.moms.find((x) => x.id === b.dataset.printMom);
    const items = v4State.momItems.filter((x) => x.mom_id === m.id);
    const w = window.open("", "_blank");
    w.document.write(`<!DOCTYPE html><html><head><title>${esc(m.mom_code)} - ${esc(m.title)}</title>
      <style>body{font-family:Segoe UI,Arial,sans-serif;padding:30px;color:#0f172a}h1{margin:0;color:#1e3a5f}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left;font-size:13px}th{background:#f1f5f9}</style>
      </head><body>
      <h1>${esc(m.mom_code)} — ${esc(m.title)}</h1>
      <p><strong>Project:</strong> ${esc(m.project_name)} / ${esc(m.building_name || "ALL")} &nbsp;|&nbsp; <strong>Date:</strong> ${esc(m.meeting_date)} &nbsp;|&nbsp; <strong>Duration:</strong> ${m.duration_minutes} min</p>
      <p><strong>Attendees/Recipients:</strong> ${esc((m.recipients || []).join(", "))}</p>
      <p><strong>Read Receipts:</strong> ${esc((m.acknowledged_by || []).join(", ") || "None yet")}</p>
      <h3>Summary</h3><p>${esc(m.summary || "—")}</p>
      <h3>Key Decisions</h3><p>${esc(m.decisions || "—")}</p>
      <h3>Action Items</h3>
      <table><thead><tr><th>#</th><th>Item</th><th>Owner</th><th>Due</th><th>Priority</th></tr></thead>
      <tbody>${items.map((it, i) => `<tr><td>${i + 1}</td><td>${esc(it.item_text)}</td><td>${esc(it.assignee_name)}</td><td>${esc(it.due_date || "—")}</td><td>${esc(it.priority)}</td></tr>`).join("")}</tbody></table>
      <script>window.print();</script></body></html>`);
    w.document.close();
  }));
}

// ============================================================================
// 4. HOOK INTO buildNav() & render()
// ============================================================================
const _origBuildNavV4 = buildNav;
buildNav = function () {
  _origBuildNavV4();
  const nav = el("sidebar-nav");
  if (!nav) return;
  const extra = [];
  if (isAdmin()) {
    extra.push(`<button class="nav-item" data-view="performance">🏆 Performance</button>`);
  }
  extra.push(`<button class="nav-item" data-view="myday">🗓️ My Day</button>`);
  extra.push(`<button class="nav-item" data-view="moms">📝 MOMs</button>`);
  nav.insertAdjacentHTML("beforeend", extra.join(""));
  nav.querySelectorAll("[data-view='performance'],[data-view='myday'],[data-view='moms']").forEach((btn) => {
    btn.onclick = () => switchView(btn.dataset.view);
  });
  v4LoadData().then(() => {
    if (["performance", "myday", "moms"].includes(currentView)) render();
  });
  v4StartMeetingTicker();
};

const _origRenderV4 = render;
render = function () {
  if (["performance", "myday", "moms"].includes(currentView)) {
    el("today-label").textContent = "Today: " + TODAY;
    const teamObj = state.teams.find((tm) => tm.id === currentUser.team_id);
    el("user-label").textContent = `${currentUser.name} (${currentUser.role}${teamObj ? " · " + teamObj.name : ""})`;
    renderWorkspaceSwitcher();
    el("filters-bar").classList.add("hidden");
    const c = el("view-container");
    if (currentView === "performance" && isAdmin()) {
      el("view-title").textContent = "Team Performance Scorecard";
      return renderPerformanceView(c);
    }
    if (currentView === "myday") {
      el("view-title").textContent = "My Day — Tasks & Meetings";
      if (!v4State.loaded) v4LoadData().then(() => renderMyDayView(c));
      return renderMyDayView(c);
    }
    if (currentView === "moms") {
      el("view-title").textContent = "Project MOMs (Minutes of Meeting)";
      if (!v4State.loaded) v4LoadData().then(() => renderMomsView(c));
      return renderMomsView(c);
    }
  }
  return _origRenderV4();
};
