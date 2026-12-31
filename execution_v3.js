// ============================================================================
// HVAC Task Hub PRO v3 — Execution Engine
// Sequencing (#1,#2,#3), Depends On, Live Countdown Timers, SLA Pause on Blocked,
// Morning Brief Popup, Sticky Active Bar, Next Task Handoff Popup,
// Daily Check-in & Progress % Slider, Request Extension, Bottleneck Alert,
// Baton/Handoff Chain, Idle Warning, Auto-Escalation, Smart Priority Sort,
// Next Up Focus Mode, Queue Impact Warning, 1h Reminder Popup, TV Standup Mode
// ============================================================================

let morningBriefShown = false;
let remindedTaskIds = new Set();
let v3TimerInterval = null;
let tvInterval = null;
let nextUpOnly = false;

function getTaskDueMs(t) {
  if (t.due_at) return new Date(t.due_at).getTime();
  if (t.due_date) return new Date(t.due_date + "T17:00:00").getTime();
  return null;
}

function formatCountdown(t) {
  if (isDone(t)) return { text: t.status === "Approved" ? "APPROVED" : "DONE", cls: "timer-ok" };
  if (t.status === "NA") return { text: "NA", cls: "timer-paused" };
  if (t.status === "Blocked") return { text: "⏸ SLA PAUSED", cls: "timer-paused" };
  const dueMs = getTaskDueMs(t);
  if (!dueMs) return { text: "No timer", cls: "timer-paused" };
  const diff = dueMs - Date.now();
  const abs = Math.abs(diff);
  const d = Math.floor(abs / 86400000);
  const h = Math.floor((abs % 86400000) / 3600000);
  const m = Math.floor((abs % 3600000) / 60000);
  const s = Math.floor((abs % 60000) / 1000);
  const pad = (n) => String(n).padStart(2, "0");
  const core = d > 0 ? `${d}d ${pad(h)}h ${pad(m)}m` : `${pad(h)}h ${pad(m)}m ${pad(s)}s`;
  if (diff < 0) return { text: `OVERDUE +${core}`, cls: "timer-late" };
  if (diff < 86400000) return { text: `⏳ ${core}`, cls: "timer-warn" };
  return { text: `⏱ ${core}`, cls: "timer-ok" };
}

function isTaskLocked(t) {
  if (!t.depends_on) return false;
  const parent = state.tasks.find((x) => x.id === t.depends_on);
  return parent && parent.status !== "Approved";
}

function getSmartScore(t) {
  let score = 0;
  if (t.priority === "High") score += 40;
  else if (t.priority === "Medium") score += 20;
  const dueMs = getTaskDueMs(t);
  if (dueMs) {
    const hrsLeft = (dueMs - Date.now()) / 3600000;
    if (hrsLeft < 0) score += 60;
    else if (hrsLeft < 24) score += 45;
    else if (hrsLeft < 72) score += 25;
  }
  const blockingCount = state.tasks.filter((x) => x.depends_on === t.id && !isDone(x)).length;
  score += blockingCount * 30;
  return score;
}

function openV3Popup(title, html) {
  el("v3-popup-title").textContent = title;
  el("v3-popup-body").innerHTML = html;
  el("v3-popup").classList.remove("hidden");
}

function closeV3Popup() {
  el("v3-popup").classList.add("hidden");
}

// ==================== SLA PRESETS & QUEUE IMPACT WARNING ====================
function wireModalV3Helpers() {
  document.querySelectorAll("#sla-presets [data-sla]").forEach((btn) => {
    btn.onclick = () => {
      const d = new Date();
      const k = btn.dataset.sla;
      if (k === "4h") d.setHours(d.getHours() + 4);
      else if (k === "today5") d.setHours(17, 0, 0, 0);
      else if (k === "tomorrow") { d.setDate(d.getDate() + 1); d.setHours(17, 0, 0, 0); }
      else if (k === "eow") {
        const diff = (4 - d.getDay() + 7) % 7 || 7; // Thursday
        d.setDate(d.getDate() + diff);
        d.setHours(17, 0, 0, 0);
      }
      el("f-due-at").value = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    };
  });

  const assigneeEl = el("f-assignee");
  if (assigneeEl) {
    assigneeEl.addEventListener("change", () => {
      const name = assigneeEl.value;
      const warn = el("queue-impact-warn");
      if (!name || !warn) { warn?.classList.add("hidden"); return; }
      const openCount = state.tasks.filter((t) => t.assignee_name === name && !isDone(t) && t.status !== "NA").length;
      if (openCount >= 3) {
        warn.innerHTML = `⚠️ <strong>${esc(name)}</strong> already has <strong>${openCount}</strong> open tasks in queue. Set Queue Order <code>#1</code> to put this first.`;
        warn.classList.remove("hidden");
      } else {
        warn.classList.add("hidden");
      }
    });
  }

  const closeBtn = el("btn-close-v3-popup");
  if (closeBtn) closeBtn.onclick = closeV3Popup;
  const tvClose = el("btn-close-tv");
  if (tvClose) tvClose.onclick = closeTvMode;
}

// ==================== STICKY ACTIVE TASK BAR & LIVE TICKER ====================
function updateStickyBarAndTimers() {
  // Update live countdown spans anywhere on the page
  document.querySelectorAll("[data-live-timer]").forEach((node) => {
    const t = state.tasks.find((x) => x.id === node.dataset.liveTimer);
    if (!t) return;
    const c = formatCountdown(t);
    node.textContent = c.text;
    node.className = "timer-badge " + c.cls;
  });

  // Update extension badge on Admin/Lead nav
  const extBadge = el("badge-ext");
  if (extBadge) {
    const pendingExt = state.tasks.filter((t) => t.extension_status === "pending").length;
    extBadge.textContent = pendingExt;
    extBadge.style.display = pendingExt > 0 ? "inline-block" : "none";
  }

  // Sticky Active Task Bar for Member (current In Progress task)
  const bar = el("sticky-active-bar");
  if (!bar || !currentUser) return;
  const activeTask = state.tasks.find(
    (t) => t.status === "In Progress" && String(t.assignee_name || "").toLowerCase() === currentUser.name.toLowerCase()
  );
  if (!activeTask) {
    bar.classList.add("hidden");
    return;
  }
  const cd = formatCountdown(activeTask);
  bar.classList.remove("hidden");
  bar.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
      <span class="queue-pill">#${activeTask.queue_order < 999 ? activeTask.queue_order : 1}</span>
      <strong>${esc(activeTask.title)}</strong>
      <span style="opacity:0.8;">(${esc(activeTask.building)})</span>
      <span class="timer-badge ${cd.cls}" data-live-timer="${esc(activeTask.id)}">${cd.text}</span>
      <span style="font-size:11.5px;opacity:0.85;">${activeTask.progress_pct || 0}%</span>
    </div>
    <div style="display:flex;gap:6px;">
      <button class="qact warn" id="sb-btn-ext">⏱ Request Extension</button>
      <button class="qact" id="sb-btn-block">⛔ Blocked</button>
      <button class="qact ok" id="sb-btn-grant">📤 Done — Request Grant</button>
    </div>`;

  el("sb-btn-block").onclick = async () => {
    const reason = prompt("Reason for blocking this task:") || "Waiting on external input";
    await sb.from("tasks").update({ status: "Blocked", blocked_reason: reason }).eq("id", activeTask.id);
    showToast("⏸ Marked Blocked — SLA Timer Paused");
  };
  el("sb-btn-grant").onclick = async () => {
    await sb.from("tasks").update({ status: "Ready for Review", progress_pct: 100 }).eq("id", activeTask.id);
    await createNotification("Eslam Eissa", "engeslamessa11@gmail.com", `${currentUser.name}: Ready for Review`, activeTask.title, activeTask.id);
    showNextTaskHandoff(activeTask.id);
  };
  el("sb-btn-ext").onclick = () => openExtensionRequestPopup(activeTask);

  // 1-Hour Reminder Popup (once per task per session)
  if (!isManager()) {
    const myOpen = state.tasks.filter(
      (t) => !isDone(t) && t.status !== "Blocked" && t.status !== "NA" &&
      String(t.assignee_name || "").toLowerCase() === currentUser.name.toLowerCase()
    );
    for (const t of myOpen) {
      const dueMs = getTaskDueMs(t);
      if (!dueMs || remindedTaskIds.has(t.id)) continue;
      const left = dueMs - Date.now();
      if (left > 0 && left <= 3600000) {
        remindedTaskIds.add(t.id);
        openV3Popup(
          "⏰ 1-Hour Deadline Reminder!",
          `<p>Task <strong>${esc(t.title)}</strong> (${esc(t.building)}) is due in less than 1 hour!</p>
           <div style="display:flex;gap:8px;margin-top:12px;">
             <button class="btn-primary" id="rem-ok">Got it</button>
             <button class="btn-ghost" id="rem-ext">⏱ Request Extension</button>
           </div>`
        );
        el("rem-ok").onclick = closeV3Popup;
        el("rem-ext").onclick = () => openExtensionRequestPopup(t);
        break;
      }
    }
  }
}

function startV3Ticker() {
  if (v3TimerInterval) clearInterval(v3TimerInterval);
  v3TimerInterval = setInterval(updateStickyBarAndTimers, 1000);
}

// ==================== POPUPS: MORNING BRIEF, HANDOFF, EXTENSION, CHECK-IN ====================
function maybeShowMorningBrief() {
  if (morningBriefShown || !currentUser || isAdmin()) return;
  const myOpen = state.tasks
    .filter((t) => !isDone(t) && t.status !== "NA" && !isTaskLocked(t))
    .sort((a, b) => (a.queue_order || 999) - (b.queue_order || 999) || (a.due_date || "9999").localeCompare(b.due_date || "9999"));
  if (!myOpen.length) return;
  morningBriefShown = true;

  const first = myOpen[0];
  const late = myOpen.filter((t) => { const m = getTaskDueMs(t); return m && m < Date.now(); }).length;
  const cd = formatCountdown(first);

  openV3Popup(
    `☀️ Good Day, ${currentUser.name}! Your #1 Priority`,
    `<div style="font-size:13.5px;line-height:1.6;">
       <p style="margin-top:0;">You have <strong>${myOpen.length}</strong> ready tasks (${late ? `<span style="color:var(--danger)"><strong>${late} overdue</strong></span>` : "0 overdue"}).</p>
       <div class="action-card" style="border-inline-start:4px solid var(--primary);margin:10px 0;">
         <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
           <span class="queue-pill">#1 FIRST</span>
           <span class="timer-badge ${cd.cls}">${cd.text}</span>
         </div>
         <div style="font-weight:700;font-size:15px;margin-top:6px;">${esc(first.title)}</div>
         <div style="font-size:12px;color:var(--text-muted);">${esc(first.project)} / ${esc(first.building)}</div>
       </div>
       <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">
         <button class="btn-primary" id="mb-start">▶️ Start #1 Now</button>
         <button class="btn-ghost" id="mb-nextup">🎯 Show Next 3 Only</button>
         <button class="btn-ghost" id="mb-close">Close</button>
       </div>
     </div>`
  );
  el("mb-start").onclick = async () => {
    await sb.from("tasks").update({ status: "In Progress" }).eq("id", first.id);
    closeV3Popup();
    showToast("▶️ Started #1 Task!");
  };
  el("mb-nextup").onclick = () => { nextUpOnly = true; closeV3Popup(); render(); };
  el("mb-close").onclick = closeV3Popup;
}

function showNextTaskHandoff(completedTaskId) {
  const next = state.tasks
    .filter((t) => t.id !== completedTaskId && !isDone(t) && t.status !== "NA" && t.status !== "Ready for Review" && !isTaskLocked(t))
    .sort((a, b) => (a.queue_order || 999) - (b.queue_order || 999) || (a.due_date || "9999").localeCompare(b.due_date || "9999"))[0];
  if (!next) {
    showToast("🎉 Great job! Sent for Grant.");
    return;
  }
  const cd = formatCountdown(next);
  openV3Popup(
    "🚀 Sent for Grant! Ready for Your Next Task?",
    `<p style="margin-top:0;">Next in your queue:</p>
     <div class="action-card">
       <div style="font-weight:700;font-size:14.5px;">${esc(next.title)}</div>
       <div style="font-size:12px;color:var(--text-muted);margin:3px 0;">${esc(next.project)} / ${esc(next.building)}</div>
       <span class="timer-badge ${cd.cls}">${cd.text}</span>
     </div>
     <div style="display:flex;gap:8px;margin-top:12px;">
       <button class="btn-primary" id="nh-start">▶️ Start Next Task</button>
       <button class="btn-ghost" id="nh-later">Later</button>
     </div>`
  );
  el("nh-start").onclick = async () => {
    await sb.from("tasks").update({ status: "In Progress" }).eq("id", next.id);
    closeV3Popup();
    showToast("▶️ Started next task!");
  };
  el("nh-later").onclick = closeV3Popup;
}

function openExtensionRequestPopup(t) {
  openV3Popup(
    "⏱️ Request Deadline Extension",
    `<p style="margin-top:0;"><strong>${esc(t.title)}</strong></p>
     <div class="form-group"><label>Extra Hours Needed</label><input type="number" id="ext-hrs" value="4" min="1" step="1" /></div>
     <div class="form-group"><label>Reason</label><textarea id="ext-reason" rows="2" placeholder="Why do you need more time?"></textarea></div>
     <div style="display:flex;gap:8px;margin-top:10px;">
       <button class="btn-primary" id="ext-send">Send Request</button>
       <button class="btn-ghost" id="ext-cancel">Cancel</button>
     </div>`
  );
  el("ext-cancel").onclick = closeV3Popup;
  el("ext-send").onclick = async () => {
    const hrs = Number(el("ext-hrs").value || 4);
    const reason = el("ext-reason").value.trim() || "Need extra time";
    await sb.from("tasks").update({
      extension_requested_hours: hrs,
      extension_reason: reason,
      extension_status: "pending",
    }).eq("id", t.id);
    await createNotification("Eslam Eissa", "engeslamessa11@gmail.com", `Extension Request (+${hrs}h)`, `${t.title}: ${reason}`, t.id);
    closeV3Popup();
    showToast("✅ Extension request sent!");
  };
}

function openDailyCheckInPopup() {
  const myActive = state.tasks.filter((t) => !isDone(t) && t.status !== "NA" && String(t.assignee_name || "").toLowerCase() === currentUser.name.toLowerCase()).slice(0, 6);
  if (!myActive.length) return showToast("All caught up!");
  openV3Popup(
    "📝 End-of-Day Progress Check-in",
    myActive.map((t) => `
      <div style="padding:8px 0;border-bottom:1px solid var(--border);">
        <div style="font-weight:600;font-size:13px;">${esc(t.title)} <small style="color:var(--text-muted)">(${esc(t.building)})</small></div>
        <div class="progress-slider-wrap">
          <input type="range" min="0" max="100" step="5" value="${t.progress_pct || 0}" data-ci-id="${t.id}" oninput="this.nextElementSibling.textContent=this.value+'%'" />
          <strong>${t.progress_pct || 0}%</strong>
        </div>
      </div>`).join("") +
      `<button class="btn-primary" style="width:100%;margin-top:12px;" id="btn-save-ci">Save Check-in</button>`
  );
  el("btn-save-ci").onclick = async () => {
    const sliders = el("v3-popup-body").querySelectorAll("[data-ci-id]");
    for (const s of sliders) {
      await sb.from("tasks").update({ progress_pct: Number(s.value) }).eq("id", s.dataset.ciId);
    }
    closeV3Popup();
    showToast("✅ Daily check-in saved!");
  };
}

// ==================== ADMIN / LEAD: QUEUE & TIMERS VIEW ====================
window.renderQueueAndTimers = function (c, tasks) {
  const active = tasks.filter((t) => !isDone(t) && t.status !== "NA");
  const pendingExt = active.filter((t) => t.extension_status === "pending");

  // Bottleneck Alert: tasks blocking other open tasks
  const bottlenecks = active.map((t) => ({
    task: t,
    blockedCount: active.filter((x) => x.depends_on === t.id).length,
  })).filter((x) => x.blockedCount > 0).sort((a, b) => b.blockedCount - a.blockedCount);

  // Escalations: <2h left or overdue & Not Started
  const escalations = active.filter((t) => {
    const m = getTaskDueMs(t);
    return m && m - Date.now() < 7200000 && t.status === "Not Started";
  });

  // Idle check: engineers with open tasks and ZERO 'In Progress'
  const idleEngs = teamNames().filter((name) => {
    const engTasks = active.filter((t) => t.assignee_name === name);
    return engTasks.length > 0 && !engTasks.some((t) => t.status === "In Progress");
  });

  const sortedByQueue = [...active].sort(
    (a, b) => (a.queue_order || 999) - (b.queue_order || 999) || getSmartScore(b) - getSmartScore(a)
  );

  // Baton / Handoff chain HTML
  const renderBaton = (t) => {
    if (!t.depends_on) return "";
    const parent = state.tasks.find((x) => x.id === t.depends_on);
    if (!parent) return "";
    const pDone = parent.status === "Approved";
    return `<div class="baton-chain">
      <span class="baton-step ${pDone ? "done" : "now"}">${pDone ? "✅" : "⏳"} ${esc(parent.title)} (${esc(parent.assignee_name || "—")})</span>
      <span>→</span>
      <span class="baton-step ${pDone ? "now" : "lock"}">${pDone ? "▶️" : "🔒"} ${esc(t.title)}</span>
    </div>`;
  };

  c.innerHTML = `
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
      <button class="btn-primary" id="btn-smart-sort">⚡ Smart Auto-Sort Queue</button>
      <button class="btn-ghost" id="btn-open-tv-inline">📺 TV Standup Mode</button>
    </div>

    ${pendingExt.length ? `
    <div class="panel" style="border-color:#f59e0b;">
      <h3>⏱️ Extension Requests (${pendingExt.length})</h3>
      ${pendingExt.map((t) => `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid var(--border);flex-wrap:wrap;">
          <div><strong>${esc(t.assignee_name)}</strong> requested <strong>+${t.extension_requested_hours}h</strong> on <strong>${esc(t.title)}</strong><div style="font-size:11.5px;color:var(--text-muted)">${esc(t.extension_reason)}</div></div>
          <div style="display:flex;gap:6px;">
            <button class="btn-success" data-ext-ok="${t.id}">Approve +${t.extension_requested_hours}h</button>
            <button class="btn-danger" data-ext-no="${t.id}">Reject</button>
          </div>
        </div>`).join("")}
    </div>` : ""}

    ${(bottlenecks.length || escalations.length || idleEngs.length) ? `
    <div class="radar-box">
      <h4>🚨 Execution Alerts</h4>
      <div style="font-size:12.5px;display:flex;flex-wrap:wrap;gap:14px;">
        <span>🔗 Bottlenecks: <strong>${bottlenecks.slice(0, 2).map((b) => `${esc(b.task.title)} (blocks ${b.blockedCount})`).join(", ") || "None"}</strong></span>
        <span>⏰ Auto-Escalations (&lt;2h / Late &amp; Unstarted): <strong>${escalations.length}</strong></span>
        <span>💤 Idle (0 In Progress): <strong>${idleEngs.join(", ") || "None"}</strong></span>
      </div>
    </div>` : ""}

    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <h3 style="margin:0;">🏁 Ordered Execution Queue (#1 → #N)</h3>
        <span style="font-size:12px;color:var(--text-muted);">↕️ Drag &amp; drop any row to reorder instantly</span>
      </div>
      <div class="table-wrap" style="box-shadow:none;">
        <table>
          <thead><tr><th style="width:42px;">Drag</th><th>Order</th><th>Task &amp; Chain</th><th>Engineer (Quick Assign)</th><th>Progress</th><th>Live Countdown / SLA</th><th style="width:52px;">Edit</th></tr></thead>
          <tbody id="v3-dnd-tbody">${sortedByQueue.slice(0, 60).map((t, idx) => {
            const cd = formatCountdown(t);
            const locked = isTaskLocked(t);
            const engOpts = teamNames();
            return `<tr class="v3-dnd-row ${locked ? "locked-card" : ""}" draggable="true" data-qid="${t.id}">
              <td style="cursor:grab;color:var(--text-muted);font-weight:900;text-align:center;user-select:none;" title="Drag to reorder">⋮⋮</td>
              <td><span class="queue-pill">#${idx + 1}</span></td>
              <td class="task-title-cell" data-edit="${t.id}">${locked ? "🔒 " : ""}${esc(t.title)}<div style="font-size:10.5px;color:var(--text-muted)">${esc(t.building)}</div>${renderBaton(t)}</td>
              <td>
                <select class="inline-sel" data-q-eng="${t.id}" style="min-width:130px;padding:4px 6px;font-size:12px;">
                  <option value="">— Unassigned —</option>
                  ${engOpts.map((n) => `<option value="${esc(n)}" ${t.assignee_name === n ? "selected" : ""}>${esc(n)}</option>`).join("")}
                </select>
              </td>
              <td style="min-width:105px;"><div class="progress-track"><div class="progress-fill" style="width:${t.progress_pct || 0}%"></div></div><div style="font-size:10.5px;color:var(--text-muted);">${t.progress_pct || 0}%</div></td>
              <td style="white-space:nowrap;">
                <span class="timer-badge ${cd.cls}" data-live-timer="${t.id}">${cd.text}</span>
                <div style="display:flex;gap:3px;align-items:center;margin-top:4px;">
                  <input type="number" min="0" max="999" placeholder="H" value="${Math.floor(Number(t.est_hours) || 0) || ""}" data-qh="${t.id}" style="width:38px;padding:2px 4px;font-size:11px;border:1px solid var(--border);border-radius:6px;background:var(--surface);color:var(--text);" title="Hours" />
                  <span style="font-size:11px;color:var(--text-muted);">:</span>
                  <input type="number" min="0" max="59" placeholder="M" value="${Math.round(((Number(t.est_hours) || 0) % 1) * 60) || ""}" data-qm="${t.id}" style="width:38px;padding:2px 4px;font-size:11px;border:1px solid var(--border);border-radius:6px;background:var(--surface);color:var(--text);" title="Minutes" />
                  <button class="btn-primary" style="padding:2px 6px;font-size:11px;" data-qstart="${t.id}" title="Start exact H:M countdown">▶</button>
                </div>
                <select class="inline-sel" data-q-sla="${t.id}" style="margin-top:3px;display:block;padding:2px 5px;font-size:11px;width:118px;">
                  <option value="">Set SLA...</option>
                  <option value="4h">+4 Hours</option>
                  <option value="today5">Today 5 PM</option>
                  <option value="tomorrow">Tomorrow 5 PM</option>
                  <option value="eow">End of Week</option>
                  <option value="clear">Clear Timer</option>
                </select>
              </td>
              <td><button class="btn-ghost" style="padding:4px 8px;font-size:12px;" data-edit="${t.id}" title="Full Edit">✏️</button></td>
            </tr>`;
          }).join("") || `<tr><td colspan="7" class="empty-state">No open tasks</td></tr>`}</tbody>
        </table>
      </div>
    </div>`;

  el("btn-open-tv-inline").onclick = window.openTvMode;
  c.querySelectorAll("[data-edit]").forEach((n) => (n.onclick = () => openEdit(n.dataset.edit)));

  // Inline Quick Assign Engineer (+ Teams DM notification!)
  c.querySelectorAll("[data-q-eng]").forEach((sel) => (sel.onchange = async () => {
    const tid = sel.dataset.qEng;
    const newName = sel.value;
    const t = state.tasks.find((x) => x.id === tid);
    if (!t) return;
    const prof = state.profiles.find((p) => p.name === newName);
    t.assignee_name = newName;
    t.assignee_email = prof?.email || "";
    const { error } = await sb.from("tasks").update({ assignee_name: newName, assignee_email: prof?.email || "" }).eq("id", tid);
    if (error) return showToast("Error: " + error.message);
    if (newName && typeof createNotification === "function") {
      await createNotification(newName, prof?.email || "", "New Task Assigned (Queue)", `${t.title} (${t.building || ""})`, tid);
    }
    showToast(newName ? `Assigned → ${newName} ✅` : "Unassigned");
  }));

  // Inline exact Hours : Minutes countdown starter
  c.querySelectorAll("[data-qstart]").forEach((btn) => (btn.onclick = async () => {
    const tid = btn.dataset.qstart;
    const h = Math.max(0, Number(c.querySelector(`[data-qh="${tid}"]`)?.value || 0));
    const m = Math.max(0, Number(c.querySelector(`[data-qm="${tid}"]`)?.value || 0));
    const totalMin = h * 60 + m;
    if (totalMin <= 0) return showToast("Enter hours or minutes first!");
    const t = state.tasks.find((x) => x.id === tid);
    if (!t) return;
    const d = new Date(Date.now() + totalMin * 60000);
    const due_at = d.toISOString();
    const due_date = due_at.slice(0, 10);
    const est_hours = Number((totalMin / 60).toFixed(2));
    t.due_at = due_at; t.due_date = due_date; t.est_hours = est_hours;
    const { error } = await sb.from("tasks").update({ due_at, due_date, est_hours }).eq("id", tid);
    if (error) return showToast("Error: " + error.message);
    showToast(`⏱️ Timer started: ${h}h ${m}m!`);
    window.renderQueueAndTimers(c, tasks);
  }));

  // Inline Quick SLA / Timer selector
  c.querySelectorAll("[data-q-sla]").forEach((sel) => (sel.onchange = async () => {
    const tid = sel.dataset.qSla;
    const mode = sel.value;
    if (!mode) return;
    const t = state.tasks.find((x) => x.id === tid);
    if (!t) return;
    let due_at = null, due_date = null;
    if (mode !== "clear") {
      const d = new Date();
      if (mode === "4h") d.setHours(d.getHours() + 4);
      else if (mode === "today5") d.setHours(17, 0, 0, 0);
      else if (mode === "tomorrow") { d.setDate(d.getDate() + 1); d.setHours(17, 0, 0, 0); }
      else if (mode === "eow") { const add = (4 - d.getDay() + 7) % 7 || 7; d.setDate(d.getDate() + add); d.setHours(17, 0, 0, 0); }
      due_at = d.toISOString();
      due_date = d.toISOString().slice(0, 10);
    }
    t.due_at = due_at;
    t.due_date = due_date;
    const { error } = await sb.from("tasks").update({ due_at, due_date }).eq("id", tid);
    if (error) return showToast("Error: " + error.message);
    sel.value = "";
    showToast(mode === "clear" ? "Timer cleared" : "SLA Timer updated ⏱️");
    window.renderQueueAndTimers(c, tasks);
  }));

  // Smooth Drag & Drop Queue Reordering (instant sequential #1..#N update!)
  let dragTaskId = null;
  const visibleSlice = sortedByQueue.slice(0, 60);
  c.querySelectorAll(".v3-dnd-row").forEach((row) => {
    row.ondragstart = (e) => {
      dragTaskId = row.dataset.qid;
      row.style.opacity = "0.45";
      e.dataTransfer.effectAllowed = "move";
    };
    row.ondragend = () => {
      row.style.opacity = "";
      c.querySelectorAll(".v3-dnd-row").forEach((r) => (r.style.outline = ""));
    };
    row.ondragover = (e) => {
      e.preventDefault();
      row.style.outline = "2px dashed var(--primary)";
    };
    row.ondragleave = () => { row.style.outline = ""; };
    row.ondrop = async (e) => {
      e.preventDefault();
      row.style.outline = "";
      const targetId = row.dataset.qid;
      if (!dragTaskId || dragTaskId === targetId) return;
      const orderedIds = visibleSlice.map((x) => x.id);
      const fromIdx = orderedIds.indexOf(dragTaskId);
      const toIdx = orderedIds.indexOf(targetId);
      if (fromIdx < 0 || toIdx < 0) return;
      orderedIds.splice(toIdx, 0, orderedIds.splice(fromIdx, 1)[0]);

      // Optimistic local update for instant UI feedback (no refresh needed!)
      const updates = [];
      orderedIds.forEach((id, i) => {
        const newOrder = i + 1;
        const obj = state.tasks.find((x) => x.id === id);
        if (obj && obj.queue_order !== newOrder) {
          obj.queue_order = newOrder;
          updates.push(sb.from("tasks").update({ queue_order: newOrder }).eq("id", id));
        }
      });
      window.renderQueueAndTimers(c, tasks);
      showToast(`Moved to #${toIdx + 1} ✅`);
      if (updates.length) await Promise.all(updates);
    };
  });
  el("btn-smart-sort").onclick = async () => {
    const scored = [...active].sort((a, b) => getSmartScore(b) - getSmartScore(a)).slice(0, 40);
    for (let i = 0; i < scored.length; i++) {
      await sb.from("tasks").update({ queue_order: i + 1 }).eq("id", scored[i].id);
    }
    showToast("⚡ Queue auto-sorted by Priority, Deadline & Dependencies!");
    fetchAllData();
  };
  c.querySelectorAll("[data-ext-ok]").forEach((btn) => (btn.onclick = async () => {
    const t = state.tasks.find((x) => x.id === btn.dataset.extOk); if (!t) return;
    const baseMs = getTaskDueMs(t) || Date.now();
    const newIso = new Date(baseMs + Number(t.extension_requested_hours || 4) * 3600000).toISOString();
    await sb.from("tasks").update({ due_at: newIso, due_date: newIso.slice(0, 10), extension_status: "approved" }).eq("id", t.id);
    await createNotification(t.assignee_name, t.assignee_email, "Extension Approved ✅", `${t.title} (+${t.extension_requested_hours}h)`, t.id);
    showToast("✅ Extension approved!");
  }));
  c.querySelectorAll("[data-ext-no]").forEach((btn) => (btn.onclick = async () => {
    const t = state.tasks.find((x) => x.id === btn.dataset.extNo); if (!t) return;
    await sb.from("tasks").update({ extension_status: "rejected" }).eq("id", t.id);
    await createNotification(t.assignee_name, t.assignee_email, "Extension Rejected", t.title, t.id);
    showToast("Extension rejected");
  }));
};

// ==================== TV / MEETING ROOM STANDUP BOARD ====================
window.openTvMode = function () {
  el("tv-overlay").classList.remove("hidden");
  const draw = () => {
    el("tv-clock").textContent = new Date().toLocaleString();
    const names = teamNames();
    el("tv-grid").innerHTML = names.map((name) => {
      const list = state.tasks
        .filter((t) => t.assignee_name === name && !isDone(t) && t.status !== "NA")
        .sort((a, b) => (a.queue_order || 999) - (b.queue_order || 999))
        .slice(0, 4);
      return `<div class="tv-card">
        <h4><span>${esc(name)}</span><span style="font-size:12px;color:#94a3b8;">${list.length} active</span></h4>
        ${list.map((t, idx) => {
          const cd = formatCountdown(t);
          return `<div class="tv-task">
            <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:4px;">
              <strong>#${t.queue_order < 999 ? t.queue_order : idx + 1} ${esc(t.title)}</strong>
              <span class="timer-badge ${cd.cls}">${cd.text}</span>
            </div>
            <div style="font-size:11px;color:#94a3b8;">${esc(t.building)} · ${t.progress_pct || 0}% · ${esc(t.status)}</div>
          </div>`;
        }).join("") || `<div style="color:#64748b;font-size:13px;">All caught up 🎉</div>`}
      </div>`;
    }).join("");
  };
  draw();
  if (tvInterval) clearInterval(tvInterval);
  tvInterval = setInterval(draw, 1000);
};

function closeTvMode() {
  el("tv-overlay").classList.add("hidden");
  if (tvInterval) { clearInterval(tvInterval); tvInterval = null; }
}

// ==================== ENHANCE MEMBER RENDER WITH SLIDERS, TIMERS, LOCKS & NEXT UP ====================
const _origRenderMember = renderMemberActions;
renderMemberActions = function (c) {
  _origRenderMember(c);
  // Inject Next Up toggle & Daily Check-in button right beside the tabs
  const tabsEl = c.querySelector(".tabs");
  if (tabsEl && !el("btn-checkin-v3")) {
    const wrap = document.createElement("div");
    wrap.style.cssText = "display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;";
    wrap.innerHTML = `
      <button class="btn-ghost" id="btn-nextup-v3">${nextUpOnly ? "📋 Show All Tasks" : "🎯 Next Up (#1–#3 Only)"}</button>
      <button class="btn-primary" id="btn-checkin-v3">📝 Daily Check-in (%)</button>`;
    tabsEl.parentNode.appendChild(wrap);
    el("btn-nextup-v3").onclick = () => { nextUpOnly = !nextUpOnly; render(); };
    el("btn-checkin-v3").onclick = openDailyCheckInPopup;
  }

  // If Next Up mode, hide cards beyond top 3
  if (nextUpOnly) {
    const cards = Array.from(c.querySelectorAll(".action-card"));
    cards.forEach((card, idx) => { if (idx >= 3) card.style.display = "none"; });
  }

  // Enhance each Member task card with Live Timer, Lock badge, Progress % Slider & Extension button
  c.querySelectorAll(".action-card").forEach((card) => {
    const cid = (card.id || "").replace("task-card-", "");
    const t = state.tasks.find((x) => x.id === cid);
    if (!t || card.dataset.v3Enhanced) return;
    card.dataset.v3Enhanced = "1";

    const locked = isTaskLocked(t);
    if (locked) {
      card.classList.add("locked-card");
      const warn = document.createElement("div");
      warn.style.cssText = "font-size:11.5px;color:var(--warning);font-weight:700;margin-top:5px;";
      const p = state.tasks.find((x) => x.id === t.depends_on);
      warn.textContent = `🔒 Locked — Waiting for "${p ? p.title : "previous task"}" to be Approved`;
      card.querySelector(".action-head")?.after(warn);
    }

    // Add live timer badge + queue order
    const metaRow = card.querySelector(".action-head > div:last-child");
    if (metaRow) {
      const cd = formatCountdown(t);
      const timerSpan = document.createElement("span");
      timerSpan.className = "timer-badge " + cd.cls;
      timerSpan.dataset.liveTimer = t.id;
      timerSpan.textContent = cd.text;
      metaRow.prepend(timerSpan);
      if (t.queue_order && t.queue_order < 999) {
        const qp = document.createElement("span");
        qp.className = "queue-pill";
        qp.textContent = "#" + t.queue_order;
        metaRow.prepend(qp);
      }
    }

    // Add Progress % Slider
    const slider = document.createElement("div");
    slider.className = "progress-slider-wrap";
    slider.innerHTML = `
      <span>Progress:</span>
      <input type="range" min="0" max="100" step="5" value="${t.progress_pct || 0}" />
      <strong>${t.progress_pct || 0}%</strong>
      <button type="button" class="qact" data-req-ext="${t.id}">⏱️ Extend</button>`;
    const range = slider.querySelector("input");
    const lbl = slider.querySelector("strong");
    range.oninput = () => { lbl.textContent = range.value + "%"; };
    range.onchange = async () => {
      await sb.from("tasks").update({ progress_pct: Number(range.value) }).eq("id", t.id);
      showToast(`Progress saved: ${range.value}%`);
    };
    slider.querySelector("[data-req-ext]").onclick = () => openExtensionRequestPopup(t);
    card.appendChild(slider);
  });

  maybeShowMorningBrief();
};

// Boot v3
wireModalV3Helpers();
startV3Ticker();
