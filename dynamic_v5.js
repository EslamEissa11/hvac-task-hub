// ============================================================================
// HVAC Task Hub PRO v5 — Dynamic Automation & Intelligence Engine (30 Features)
// Loaded after suite_v4.js
// ============================================================================

let v5State = {
  tab: "heatmap", // heatmap | automation | flow | warroom | analytics
  drawings: [],
  milestones: [],
  rules: [],
  snapshots: [],
  shareTokens: [],
  loaded: false,
  simTasks: 40,
  simDays: 14,
  simHoursPerTask: 4,
};

const V5_DISCIPLINES = ["Arch", "Struct", "Elec", "Plumb", "Client", "Internal"];
const V5_REWORK_REASONS = ["Sizing", "Standards", "Missing Info", "Clash", "Drafting"];

async function v5LoadData() {
  if (!sb || !currentUser) return;
  try {
    const reqs = [
      sb.from("drawing_register").select("*").order("project_name").order("sheet_no"),
      sb.from("submission_milestones").select("*").order("due_date", { ascending: true }),
      sb.from("weekly_snapshots").select("*").order("snapshot_date", { ascending: false }).limit(20),
    ];
    if (isManager()) {
      reqs.push(sb.from("alert_rules").select("*").order("created_at", { ascending: false }));
    }
    if (isAdmin()) {
      reqs.push(sb.from("client_share_tokens").select("*").order("created_at", { ascending: false }));
    }
    const res = await Promise.all(reqs);
    v5State.drawings = res[0].data || [];
    v5State.milestones = res[1].data || [];
    v5State.snapshots = res[2].data || [];
    if (isManager()) v5State.rules = res[3]?.data || [];
    if (isAdmin()) v5State.shareTokens = res[4]?.data || [];
    v5State.loaded = true;
  } catch (e) {
    console.warn("v5 load error", e);
  }
}

function v5Popup(title, html) {
  const box = el("v3-popup");
  if (!box) return;
  el("v3-popup-title").textContent = title;
  el("v3-popup-body").innerHTML = html;
  box.classList.remove("hidden");
}

function v5IsDone(t) { return ["Completed", "Approved"].includes(t.status); }
function v5DueMs(t) {
  if (t.due_at) return new Date(t.due_at).getTime();
  if (t.due_date) return new Date(t.due_date + "T17:00:00").getTime();
  return null;
}

// #1 Auto-Load Balancer: find least-loaded active engineer (skipping On-Leave)
function v5RecommendAssignee() {
  const names = teamNames();
  const avail = names.filter((n) => {
    const p = state.profiles.find((x) => x.name === n);
    return !p?.on_leave;
  });
  const pool = avail.length ? avail : names;
  if (!pool.length) return null;
  const stats = pool.map((name) => {
    const act = state.tasks.filter((t) => t.assignee_name === name && !v5IsDone(t) && t.status !== "NA");
    const hrs = act.reduce((s, t) => s + (Number(t.est_hours) || 2), 0);
    return { name, count: act.length, hrs };
  }).sort((a, b) => a.hrs - b.hrs || a.count - b.count);
  return stats[0];
}

// #19 Peer Review Rotation suggestion
function v5SuggestPeerReviewer(ownerName) {
  const others = teamNames().filter((n) => {
    if (n === ownerName) return false;
    const p = state.profiles.find((x) => x.name === n);
    return !p?.on_leave;
  });
  if (!others.length) return "Lead / Admin";
  const idx = Math.floor(Math.random() * others.length);
  return others[idx];
}

// #2 Auto-Escalation Candidates
function v5Escalations() {
  const now = Date.now();
  return state.tasks.filter((t) => {
    if (v5IsDone(t) || t.status === "NA" || t.status === "Blocked") return false;
    const due = v5DueMs(t);
    if (!due) return false;
    const overdueH = (now - due) / 3600000;
    if (overdueH >= 4) return true;
    const created = t.created_at ? new Date(t.created_at).getTime() : due - 86400000 * 2;
    const elapsedPct = ((now - created) / Math.max(3600000, due - created)) * 100;
    return elapsedPct >= 75 && (Number(t.progress_pct) || 0) < 40;
  });
}

// #3 Dynamic Queue Ripple (if #1 is Blocked, promote #2 -> #1)
async function v5RunQueueRipple() {
  let promoted = 0;
  for (const name of teamNames()) {
    const act = state.tasks
      .filter((t) => t.assignee_name === name && !v5IsDone(t) && t.status !== "NA")
      .sort((a, b) => (a.queue_order || 999) - (b.queue_order || 999));
    const ready = act.filter((t) => t.status !== "Blocked");
    const blocked = act.filter((t) => t.status === "Blocked");
    const ordered = [...ready, ...blocked];
    for (let i = 0; i < ordered.length; i++) {
      const targetOrder = i + 1;
      if ((ordered[i].queue_order || 999) !== targetOrder) {
        await sb.from("tasks").update({ queue_order: targetOrder }).eq("id", ordered[i].id);
        promoted++;
      }
    }
  }
  showToast(promoted ? `⚡ Queue Ripple promoted ${promoted} task(s)!` : "All queues already optimal.");
  await fetchAllData();
}

// #4 Daily Digest Sender via existing Teams DM webhook
async function v5SendDailyDigest(mode) {
  const names = teamNames();
  let sent = 0;
  for (const name of names) {
    const prof = state.profiles.find((p) => p.name === name);
    if (prof?.on_leave) continue;
    const act = state.tasks
      .filter((t) => t.assignee_name === name && !v5IsDone(t) && t.status !== "NA")
      .sort((a, b) => (a.queue_order || 999) - (b.queue_order || 999))
      .slice(0, 3);
    if (!act.length) continue;
    const title = mode === "morning" ? `☀️ Morning Digest — Top ${act.length} Tasks` : `🌙 End-of-Day Check-in Reminder`;
    const body = mode === "morning"
      ? act.map((t, i) => `#${i + 1} ${t.title} (${t.progress_pct || 0}%)`).join(" | ")
      : `Please update your Progress % slider on: ${act.map((t) => t.title).join(", ")}`;
    await createNotification(name, prof?.email || "", title, body, act[0].id);
    sent++;
  }
  showToast(`📨 Sent ${mode} digest to ${sent} engineer(s)!`);
}

// #10 Smart Phase Gate Detection
function v5PhaseGates() {
  const groups = {};
  workspaceTasks().forEach((t) => {
    if (!t.project || !t.building || !t.phase) return;
    const k = `${t.project}||${t.building}||${t.phase}`;
    if (!groups[k]) groups[k] = { project: t.project, building: t.building, phase: t.phase, total: 0, approved: 0 };
    groups[k].total++;
    if (t.status === "Approved") groups[k].approved++;
  });
  return Object.values(groups).filter((g) => g.total > 0 && g.approved === g.total);
}

// #21 Live Project ETA Predictor
function v5ComputeEtas() {
  const d14 = new Date(Date.now() - 14 * 86400000).toISOString();
  const projects = Array.from(new Set(state.tasks.map((t) => t.project).filter(Boolean))).sort();
  return projects.map((proj) => {
    const list = state.tasks.filter((t) => t.project === proj && t.status !== "NA");
    const rem = list.filter((t) => !v5IsDone(t)).length;
    const done14 = list.filter((t) => v5IsDone(t) && (t.completed_at || t.updated_at || "") >= d14).length;
    const velPerDay = done14 / 14;
    const daysLeft = rem === 0 ? 0 : (velPerDay > 0 ? Math.ceil(rem / velPerDay) : null);
    const etaDate = daysLeft !== null ? addDays(v4Today(), daysLeft) : "Need more data";
    const pct = list.length ? Math.round(((list.length - rem) / list.length) * 100) : 0;
    return { proj, total: list.length, rem, pct, velPerDay: velPerDay.toFixed(1), daysLeft, etaDate };
  });
}

// #30 Executive Brief Text
function v5BuildExecutiveBrief() {
  const tasks = workspaceTasks().filter((t) => t.status !== "NA");
  const done = tasks.filter((t) => v5IsDone(t)).length;
  const blocked = tasks.filter((t) => t.status === "Blocked").length;
  const rev = tasks.filter((t) => t.status === "Ready for Review").length;
  const escList = v5Escalations();
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  return `📊 HVAC Task Hub — Executive Brief (${v4Today()})
Scope: ${activeProject || "All Projects"} / ${activeBuilding || "All Buildings"}
• Overall Progress: ${pct}% (${done}/${tasks.length} tasks closed)
• Ready for Review: ${rev} | Blocked: ${blocked} | Escalations: ${escList.length}
${escList.slice(0, 3).map((t) => `  - At Risk: ${t.title} (${t.assignee_name || "Unassigned"})`).join("\n")}
• Generated directly from HVAC Task Hub PRO`;
}

// ============================================================================
// MAIN DYNAMIC HUB VIEW (5 Tabs covering all 30 features!)
// ============================================================================
function renderDynamicHub(c) {
  const tabs = [
    ["heatmap", "🔥 Heatmap & Load"],
    ["automation", "⚡ Automation & Flow"],
    ["flow", "🔀 Drag & Dependencies"],
    ["warroom", "⚔️ War Room & Drawings"],
    ["analytics", "📈 Analytics & Briefs"],
  ];

  c.innerHTML = `
    <div class="v5-tabs">
      ${tabs.map(([k, lbl]) => `<button class="sw-pill ${v5State.tab === k ? "active" : ""}" data-v5-tab="${k}">${lbl}</button>`).join("")}
    </div>
    <div id="v5-body" style="margin-top:14px;"></div>
  `;
  c.querySelectorAll("[data-v5-tab]").forEach((b) => (b.onclick = () => { v5State.tab = b.dataset.v5Tab; renderDynamicHub(c); }));
  const body = el("v5-body");
  if (v5State.tab === "heatmap") return v5RenderHeatmap(body);
  if (v5State.tab === "automation") return v5RenderAutomation(body);
  if (v5State.tab === "flow") return v5RenderFlow(body);
  if (v5State.tab === "warroom") return v5RenderWarRoom(body);
  if (v5State.tab === "analytics") return v5RenderAnalytics(body);
}

// ---- TAB 1: Heatmap, Auto-Load Balancer, Out-of-Office, What-If Simulator ----
function v5RenderHeatmap(body) {
  const names = teamNames();
  const rec = v5RecommendAssignee();
  const cards = names.map((name) => {
    const prof = state.profiles.find((p) => p.name === name);
    const act = state.tasks.filter((t) => t.assignee_name === name && !v5IsDone(t) && t.status !== "NA");
    const hrs = act.reduce((s, t) => s + (Number(t.est_hours) || 2), 0);
    const loadPct = Math.round((hrs / 40) * 100);
    const heatCls = prof?.on_leave ? "heat-leave" : (loadPct >= 100 ? "heat-red" : loadPct >= 65 ? "heat-amber" : loadPct >= 25 ? "heat-green" : "heat-blue");
    return { name, prof, act, hrs, loadPct, heatCls };
  });

  const simTotalHrs = v5State.simTasks * v5State.simHoursPerTask;
  const simAvailHrs = Math.max(1, v5State.simDays * 6.5);
  const simEngNeeded = (simTotalHrs / simAvailHrs).toFixed(1);

  body.innerHTML = `
    <div class="panel" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
      <div>
        <h3 style="margin:0;">🤖 Auto-Load Balancer Recommendation</h3>
        <div style="font-size:13px;color:var(--text-muted);margin-top:4px;">
          ${rec ? `Least loaded active engineer right now: <strong>${esc(rec.name)}</strong> (${rec.count} active tasks · ${rec.hrs}h estimated)` : "No engineers available."}
        </div>
      </div>
      <span class="timer-badge timer-ok">Drag any task pill onto another engineer to reassign!</span>
    </div>

    <div class="heat-grid">
      ${cards.map((k) => `
        <div class="heat-card ${k.heatCls}" data-drop-eng="${esc(k.name)}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <strong>${esc(k.name)} ${k.prof?.on_leave ? "🏖️" : ""}</strong>
            <span style="font-weight:800;font-size:12px;">${k.prof?.on_leave ? "ON LEAVE" : `${k.loadPct}%`}</span>
          </div>
          <div style="font-size:11.5px;margin:4px 0 8px;">${k.act.length} active · ${k.hrs.toFixed(1)}h / 40h wk</div>
          <div class="heat-tasks">
            ${k.act.slice(0, 4).map((t) => `<div class="drag-task" draggable="true" data-drag-task="${t.id}" title="${esc(t.title)}">⋮⋮ ${esc(t.title.slice(0, 28))}</div>`).join("") || `<div style="font-size:11px;opacity:.75;">No active tasks</div>`}
          </div>
          <div style="display:flex;gap:5px;margin-top:8px;flex-wrap:wrap;">
            ${k.prof ? `<button class="qact" data-toggle-leave="${k.prof.id}" data-lv="${!k.prof.on_leave}">${k.prof.on_leave ? "↩ Back" : "🏖️ Leave"}</button>` : ""}
            ${k.prof?.on_leave && k.act.length ? `<button class="qact" data-reassign-all="${esc(k.name)}">🔄 Reassign All</button>` : ""}
          </div>
        </div>`).join("")}
    </div>

    <div class="panel" style="margin-top:14px;">
      <h3 style="margin:0 0 10px 0;">🧮 What-If Capacity Simulator</h3>
      <div class="form-row">
        <div class="form-group"><label>New Project Tasks: <strong id="sim-t-lbl">${v5State.simTasks}</strong></label><input type="range" id="sim-t" min="5" max="200" step="5" value="${v5State.simTasks}" /></div>
        <div class="form-group"><label>Avg Hours / Task: <strong id="sim-h-lbl">${v5State.simHoursPerTask}h</strong></label><input type="range" id="sim-h" min="1" max="16" step="0.5" value="${v5State.simHoursPerTask}" /></div>
        <div class="form-group"><label>Working Days Available: <strong id="sim-d-lbl">${v5State.simDays}d</strong></label><input type="range" id="sim-d" min="3" max="90" value="${v5State.simDays}" /></div>
      </div>
      <div style="font-size:14px;padding:10px 12px;border-radius:10px;background:var(--bg-soft, var(--surface));border:1px solid var(--border);">
        Estimated Total Effort: <strong>${simTotalHrs}h</strong> → You need <strong>${simEngNeeded} engineer(s)</strong> (at 6.5 productive h/day) to finish on time.
      </div>
    </div>
  `;

  // Drag & Drop reassignment between engineers
  body.querySelectorAll("[data-drag-task]").forEach((elDrag) => {
    elDrag.ondragstart = (e) => e.dataTransfer.setData("text/plain", elDrag.dataset.dragTask);
  });
  body.querySelectorAll("[data-drop-eng]").forEach((card) => {
    card.ondragover = (e) => { e.preventDefault(); card.classList.add("drop-hover"); };
    card.ondragleave = () => card.classList.remove("drop-hover");
    card.ondrop = async (e) => {
      e.preventDefault(); card.classList.remove("drop-hover");
      const tid = e.dataTransfer.getData("text/plain");
      const newEng = card.dataset.dropEng;
      const t = state.tasks.find((x) => x.id === tid);
      if (!t || t.assignee_name === newEng) return;
      const prof = state.profiles.find((p) => p.name === newEng);
      await sb.from("tasks").update({ assignee_name: newEng, assignee_email: prof?.email || "" }).eq("id", tid);
      await createNotification(newEng, prof?.email || "", "Task Reassigned (Heatmap)", t.title, tid);
      showToast(`Moved "${t.title.slice(0, 22)}" → ${newEng}`);
      await fetchAllData();
      v5RenderHeatmap(body);
    };
  });

  body.querySelectorAll("[data-toggle-leave]").forEach((b) => (b.onclick = async () => {
    await sb.from("profiles").update({ on_leave: b.dataset.lv === "true" }).eq("id", b.dataset.toggleLeave);
    showToast(b.dataset.lv === "true" ? "Marked On Leave 🏖️" : "Marked Available ✅");
    await fetchAllData();
    v5RenderHeatmap(body);
  }));

  body.querySelectorAll("[data-reassign-all]").forEach((b) => (b.onclick = async () => {
    const fromName = b.dataset.reassignAll;
    const target = v5RecommendAssignee();
    if (!target || target.name === fromName) return showToast("No available teammate found.");
    if (!confirm(`Reassign ALL active tasks from "${fromName}" to "${target.name}"?`)) return;
    const prof = state.profiles.find((p) => p.name === target.name);
    const list = state.tasks.filter((t) => t.assignee_name === fromName && !v5IsDone(t) && t.status !== "NA");
    for (const t of list) {
      await sb.from("tasks").update({ assignee_name: target.name, assignee_email: prof?.email || "" }).eq("id", t.id);
    }
    await createNotification(target.name, prof?.email || "", `Coverage Assigned (${list.length} tasks)`, `Transferred from ${fromName} (On Leave)`, list[0]?.id || null);
    showToast(`Reassigned ${list.length} task(s) to ${target.name}!`);
    await fetchAllData();
    v5RenderHeatmap(body);
  }));

  ["sim-t", "sim-h", "sim-d"].forEach((id) => {
    el(id).oninput = () => {
      v5State.simTasks = Number(el("sim-t").value);
      v5State.simHoursPerTask = Number(el("sim-h").value);
      v5State.simDays = Number(el("sim-d").value);
      v5RenderHeatmap(body);
    };
  });
}

// ---- TAB 2: Automation, Escalations, Queue Ripple, Daily Digest, Phase Gates, Rules ----
function v5RenderAutomation(body) {
  const escList = v5Escalations();
  const gates = v5PhaseGates();
  body.innerHTML = `
    <div class="v4-grid-2">
      <div class="panel">
        <h3 style="margin:0 0 8px 0;">⚡ One-Click Automations</h3>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button class="btn-primary" id="v5-btn-ripple">🔀 Run Dynamic Queue Ripple (Promote past Blocked)</button>
          <button class="btn-primary" style="background:#0ea5e9;" id="v5-btn-digest-am">☀️ Send Morning Digest to Team (Teams DM)</button>
          <button class="btn-primary" style="background:#7c3aed;" id="v5-btn-digest-pm">🌙 Send 4:30 PM Progress Check-in (Teams DM)</button>
          <button class="btn-ghost" id="v5-btn-weekly-admin">📊 Send Weekly Admin Summary to My Teams</button>
        </div>
      </div>

      <div class="panel">
        <h3 style="margin:0 0 8px 0;">🚨 Auto-Escalation Radar (${escList.length})</h3>
        <div style="display:flex;flex-direction:column;gap:6px;max-height:240px;overflow:auto;">
          ${escList.map((t) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 8px;border:1px solid var(--border);border-radius:8px;font-size:12.5px;">
            <span><strong>${esc(t.title)}</strong> <span style="color:var(--text-muted)">(${esc(t.assignee_name || "—")} · ${t.progress_pct || 0}%)</span></span>
            <button class="qact" data-esc-ping="${t.id}">📣 Ping</button>
          </div>`).join("") || `<div class="empty-state">No escalations right now 🎉</div>`}
        </div>
      </div>
    </div>

    <div class="panel" style="margin-top:14px;">
      <h3 style="margin:0 0 8px 0;">🏁 Smart Phase Gates Completed (${gates.length})</h3>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${gates.map((g) => `<span class="timer-badge timer-ok">✅ ${esc(g.project)} / ${esc(g.building)} — ${esc(g.phase)} (100% Approved)</span>`).join("") || `<div style="color:var(--text-muted);font-size:13px;">Phases turn green automatically once all tasks inside are Approved.</div>`}
      </div>
    </div>

    <div class="panel" style="margin-top:14px;">
      <h3 style="margin:0 0 8px 0;">🔔 Custom Alert Rules (${v5State.rules.length})</h3>
      <form id="v5-rule-form" class="mom-builder-row" style="margin-bottom:10px;">
        <input id="rl-name" required placeholder="Rule name (e.g. High overdue > 24h)" style="flex:2;" />
        <select id="rl-cond"><option value="overdue_high">High Priority Overdue</option><option value="blocked_hours">Blocked Too Long</option><option value="low_progress">Progress &lt; 40% near SLA</option></select>
        <input id="rl-hrs" type="number" min="1" value="24" style="width:90px;" title="Hours" />
        <select id="rl-role"><option value="admin">Notify Admin</option><option value="lead">Notify Lead</option><option value="both">Notify Both</option></select>
        <button type="submit" class="btn-primary">+ Add Rule</button>
      </form>
      ${v5State.rules.map((r) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--border);font-size:13px;">
        <span><strong>${esc(r.name)}</strong> · ${esc(r.condition_type)} (${r.threshold_hours}h) → ${esc(r.notify_role)}</span>
        <button class="qact" style="color:var(--danger)" data-del-rule="${r.id}">🗑️</button>
      </div>`).join("") || `<div style="color:var(--text-muted);font-size:12.5px;">No custom rules yet.</div>`}
    </div>
  `;

  el("v5-btn-ripple").onclick = v5RunQueueRipple;
  el("v5-btn-digest-am").onclick = () => v5SendDailyDigest("morning");
  el("v5-btn-digest-pm").onclick = () => v5SendDailyDigest("evening");
  el("v5-btn-weekly-admin").onclick = async () => {
    await createNotification(currentUser.name, currentUser.email, "📊 Weekly Executive Brief", v5BuildExecutiveBrief(), null);
    showToast("Weekly summary sent to your Teams DM!");
  };
  body.querySelectorAll("[data-esc-ping]").forEach((b) => (b.onclick = async () => {
    const t = state.tasks.find((x) => x.id === b.dataset.escPing);
    if (!t) return;
    await createNotification(t.assignee_name, t.assignee_email, "🚨 Escalation Reminder", `Please update status/progress on: ${t.title}`, t.id);
    showToast("Escalation ping sent on Teams!");
  }));
  el("v5-rule-form").onsubmit = async (e) => {
    e.preventDefault();
    await sb.from("alert_rules").insert({
      name: el("rl-name").value.trim(),
      condition_type: el("rl-cond").value,
      threshold_hours: Number(el("rl-hrs").value) || 24,
      notify_role: el("rl-role").value,
    });
    await v5LoadData();
    v5RenderAutomation(body);
  };
  body.querySelectorAll("[data-del-rule]").forEach((b) => (b.onclick = async () => {
    await sb.from("alert_rules").delete().eq("id", b.dataset.delRule);
    await v5LoadData();
    v5RenderAutomation(body);
  }));
}

// ---- TAB 3: Drag-and-Drop Queue Reorder & Visual Dependency Flow ----
function v5RenderFlow(body) {
  const tasks = workspaceTasks().filter((t) => !v5IsDone(t) && t.status !== "NA")
    .sort((a, b) => (a.queue_order || 999) - (b.queue_order || 999)).slice(0, 20);

  // Group by phase for visual flow diagram
  const phaseOrder = [];
  const pMap = {};
  workspaceTasks().filter((t) => t.status !== "NA").forEach((t) => {
    const p = t.phase || "General";
    if (!pMap[p]) { pMap[p] = { name: p, total: 0, done: 0, blocked: 0 }; phaseOrder.push(p); }
    pMap[p].total++;
    if (v5IsDone(t)) pMap[p].done++;
    if (t.status === "Blocked") pMap[p].blocked++;
  });

  body.innerHTML = `
    <div class="panel" style="margin-bottom:14px;">
      <h3 style="margin:0 0 10px 0;">🔗 Visual Phase Dependency Flow</h3>
      <div class="flow-chain">
        ${phaseOrder.slice(0, 10).map((pn, i) => {
          const g = pMap[pn];
          const pct = g.total ? Math.round((g.done / g.total) * 100) : 0;
          return `<div class="flow-node ${g.blocked ? "flow-blocked" : pct === 100 ? "flow-done" : ""}">
            <div style="font-weight:700;font-size:12px;">${esc(pn)}</div>
            <div style="font-size:11px;color:var(--text-muted);">${pct}% (${g.done}/${g.total})${g.blocked ? ` · ⛔${g.blocked}` : ""}</div>
          </div>${i < Math.min(phaseOrder.length, 10) - 1 ? `<span class="flow-arrow">→</span>` : ""}`;
        }).join("") || `<div class="empty-state">No phases in current filter.</div>`}
      </div>
    </div>

    <div class="panel">
      <h3 style="margin:0 0 8px 0;">↕️ Drag &amp; Drop Priority Queue (Top 20 Open Tasks)</h3>
      <div id="v5-dnd-queue" style="display:flex;flex-direction:column;gap:6px;">
        ${tasks.map((t, i) => `
          <div class="dnd-row" draggable="true" data-qid="${t.id}">
            <span class="queue-pill">#${i + 1}</span>
            <strong style="flex:2;">${esc(t.title)}</strong>
            <span style="font-size:12px;color:var(--text-muted);">${esc(t.assignee_name || "Unassigned")} · ${esc(t.building)}</span>
            <span class="pill ${pillCls(t.status)}">${esc(t.status)}</span>
          </div>`).join("") || `<div class="empty-state">No open tasks.</div>`}
      </div>
    </div>
  `;

  let dragId = null;
  body.querySelectorAll(".dnd-row").forEach((row) => {
    row.ondragstart = () => { dragId = row.dataset.qid; row.classList.add("dragging"); };
    row.ondragend = () => row.classList.remove("dragging");
    row.ondragover = (e) => e.preventDefault();
    row.ondrop = async (e) => {
      e.preventDefault();
      const targetId = row.dataset.qid;
      if (!dragId || dragId === targetId) return;
      const list = tasks.map((x) => x.id);
      const from = list.indexOf(dragId);
      const to = list.indexOf(targetId);
      list.splice(to, 0, list.splice(from, 1)[0]);
      for (let i = 0; i < list.length; i++) {
        await sb.from("tasks").update({ queue_order: i + 1 }).eq("id", list[i]);
      }
      showToast("Queue order saved!");
      await fetchAllData();
      v5RenderFlow(body);
    };
  });
}

// ---- TAB 4: Blocker War Room, Discipline Clashes, Submissions, Clone Building, Drawings ----
function v5RenderWarRoom(body) {
  const blocked = workspaceTasks().filter((t) => t.status === "Blocked");
  const discCounts = {};
  V5_DISCIPLINES.forEach((d) => (discCounts[d] = 0));
  blocked.forEach((t) => { const d = t.blocker_discipline || "Internal"; discCounts[d] = (discCounts[d] || 0) + 1; });
  const projOpts = Array.from(new Set(state.projects.map((p) => p.name))).sort();
  const bldgOpts = Array.from(new Set(state.tasks.map((t) => t.building).filter(Boolean))).sort();

  body.innerHTML = `
    <div class="v4-grid-2">
      <div class="panel">
        <h3 style="margin:0 0 8px 0;">⛔ Blocker War Room (${blocked.length})</h3>
        <div style="display:flex;flex-direction:column;gap:8px;max-height:240px;overflow:auto;">
          ${blocked.map((t) => {
            const hrs = t.blocked_at ? Math.max(1, Math.round((Date.now() - new Date(t.blocked_at).getTime()) / 3600000)) : 0;
            return `<div class="mtg-card" style="border-left:4px solid var(--danger);">
              <strong>${esc(t.title)}</strong>
              <div style="font-size:11.5px;color:var(--text-muted);">${esc(t.assignee_name || "—")} · ${esc(t.blocker_discipline || "Internal")} · Stuck ${hrs}h</div>
              <div style="font-size:12px;">${esc(t.blocked_reason || "No reason specified")}</div>
            </div>`;
          }).join("") || `<div class="empty-state">Zero blockers! Smooth sailing 🎉</div>`}
        </div>
      </div>

      <div class="panel">
        <h3 style="margin:0 0 8px 0;">⚔️ Discipline Clash Tracker</h3>
        <div class="perf-bars">
          ${V5_DISCIPLINES.map((d) => {
            const cnt = discCounts[d] || 0;
            const pct = blocked.length ? Math.round((cnt / blocked.length) * 100) : 0;
            return `<div class="perf-bar-row" style="grid-template-columns:90px 1fr 70px;">
              <div class="perf-bar-name">${d}</div>
              <div class="perf-bar-track"><div class="perf-bar-fill" style="width:${pct}%;background:var(--danger);"></div></div>
              <div class="perf-bar-num">${cnt} (${pct}%)</div>
            </div>`;
          }).join("")}
        </div>
      </div>
    </div>

    <div class="v4-grid-2" style="margin-top:14px;">
      <div class="panel">
        <h3 style="margin:0 0 8px 0;">📅 Submission Countdown Wall</h3>
        <form id="v5-subm-form" class="mom-builder-row" style="margin-bottom:8px;">
          <input id="sm-bldg" required placeholder="Building" style="width:100px;" />
          <select id="sm-stage"><option>DD</option><option>CD</option><option>IFC</option><option>Tender</option></select>
          <input id="sm-date" type="date" required value="${addDays(v4Today(), 14)}" />
          <button class="btn-primary" type="submit">+ Add</button>
        </form>
        ${v5State.milestones.map((m) => {
          const dLeft = Math.ceil((new Date(m.due_date + "T17:00:00").getTime() - Date.now()) / 86400000);
          return `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--border);font-size:13px;">
            <span><strong>${esc(m.building_name || m.project_name)}</strong> · ${esc(m.stage)} (${esc(m.due_date)})</span>
            <span class="timer-badge ${dLeft < 0 ? "timer-late" : dLeft <= 5 ? "timer-warn" : "timer-ok"}">${dLeft < 0 ? `${Math.abs(dLeft)}d late` : `${dLeft}d left`}</span>
          </div>`;
        }).join("") || `<div style="font-size:12px;color:var(--text-muted);">Add your DD / CD / IFC deadlines above.</div>`}
      </div>

      <div class="panel">
        <h3 style="margin:0 0 8px 0;">🧬 Clone Building Setup</h3>
        <form id="v5-clone-form">
          <div class="form-row">
            <div class="form-group"><label>Source Building</label><select id="cl-src">${bldgOpts.map((b) => `<option value="${esc(b)}">${esc(b)}</option>`).join("")}</select></div>
            <div class="form-group"><label>Target Project</label><select id="cl-proj">${projOpts.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("")}</select></div>
          </div>
          <div class="form-group"><label>New Building Name *</label><input id="cl-dst" required placeholder="e.g., HOTEL 2" /></div>
          <button class="btn-primary" type="submit">🧬 Clone Structure &amp; Tasks</button>
        </form>
      </div>
    </div>

    <div class="panel" style="margin-top:14px;">
      <h3 style="margin:0 0 8px 0;">📐 Drawing Register Live</h3>
      <form id="v5-drw-form" class="mom-builder-row" style="margin-bottom:10px;">
        <input id="dr-no" required placeholder="M-101" style="width:90px;" />
        <input id="dr-title" required placeholder="Ground Floor HVAC Duct Layout" style="flex:2;" />
        <input id="dr-rev" value="Rev 00" style="width:85px;" />
        <select id="dr-status"><option>WIP</option><option>Shared</option><option>IFC</option><option>As-Built</option></select>
        <button class="btn-primary" type="submit">+ Add Sheet</button>
      </form>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Sheet</th><th>Title</th><th>Rev</th><th>Status</th><th></th></tr></thead>
          <tbody>
            ${v5State.drawings.map((d) => `<tr>
              <td><strong>${esc(d.sheet_no)}</strong></td><td>${esc(d.title)}</td><td>${esc(d.revision)}</td>
              <td><span class="timer-badge ${d.status === "IFC" || d.status === "As-Built" ? "timer-ok" : "timer-warn"}">${esc(d.status)}</span></td>
              <td><button class="qact" style="color:var(--danger)" data-del-drw="${d.id}">🗑️</button></td>
            </tr>`).join("") || `<tr><td colspan="5" class="empty-state">No drawings registered yet.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;

  el("v5-subm-form").onsubmit = async (e) => {
    e.preventDefault();
    await sb.from("submission_milestones").insert({ project_name: activeProject || "General", building_name: el("sm-bldg").value.trim(), stage: el("sm-stage").value, due_date: el("sm-date").value });
    await v5LoadData(); v5RenderWarRoom(body);
  };
  el("v5-drw-form").onsubmit = async (e) => {
    e.preventDefault();
    await sb.from("drawing_register").insert({ project_name: activeProject || "General", building_name: activeBuilding || "ALL", sheet_no: el("dr-no").value.trim(), title: el("dr-title").value.trim(), revision: el("dr-rev").value.trim(), status: el("dr-status").value });
    await v5LoadData(); v5RenderWarRoom(body);
  };
  body.querySelectorAll("[data-del-drw]").forEach((b) => (b.onclick = async () => {
    await sb.from("drawing_register").delete().eq("id", b.dataset.delDrw);
    await v5LoadData(); v5RenderWarRoom(body);
  }));
  el("v5-clone-form").onsubmit = async (e) => {
    e.preventDefault();
    const src = el("cl-src").value, dst = el("cl-dst").value.trim(), proj = el("cl-proj").value;
    const rows = state.tasks.filter((t) => t.building === src);
    if (!rows.length) return showToast("Source building has no tasks.");
    const stamp = Date.now().toString(36);
    await sb.from("buildings").insert({ name: dst, project_name: proj });
    await sb.from("tasks").insert(rows.map((t, i) => ({
      id: `cl-${dst.replace(/\W+/g, "")}-${stamp}-${i + 1}`, task_no: t.task_no || i + 1,
      project: proj, building: dst, track: t.track, phase: t.phase, title: t.title,
      assignee_name: t.assignee_name, assignee_email: t.assignee_email,
      status: "Not Started", priority: t.priority, est_hours: t.est_hours || 4, type: t.type || "checklist",
    })));
    showToast(`🧬 Cloned ${rows.length} tasks → ${dst}!`);
    await fetchAllData(); v5RenderWarRoom(body);
  };
}

// ---- TAB 5: ETA Predictor, Weekly Snapshots, Client View, Focus Hours, Rework, Executive Brief ----
function v5RenderAnalytics(body) {
  const etas = v5ComputeEtas();
  const daysOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const dayCounts = [0, 0, 0, 0, 0, 0, 0];
  state.tasks.filter((t) => v5IsDone(t) && t.completed_at).forEach((t) => {
    dayCounts[new Date(t.completed_at).getDay()]++;
  });
  const maxDay = Math.max(1, ...dayCounts);

  const reworkCounts = {};
  V5_REWORK_REASONS.forEach((r) => (reworkCounts[r] = 0));
  state.tasks.filter((t) => t.rework_reason).forEach((t) => { reworkCounts[t.rework_reason] = (reworkCounts[t.rework_reason] || 0) + 1; });

  const brief = v5BuildExecutiveBrief();

  body.innerHTML = `
    <div class="v4-grid-2">
      <div class="panel">
        <h3 style="margin:0 0 8px 0;">📈 Live Project ETA Predictor</h3>
        ${etas.map((e) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid var(--border);font-size:13px;">
          <div><strong>${esc(e.proj)}</strong> (${e.pct}% · ${e.rem} left)</div>
          <div style="text-align:right;"><strong>${e.etaDate}</strong><br/><span style="font-size:11px;color:var(--text-muted);">${e.velPerDay} tasks/day</span></div>
        </div>`).join("") || `<div class="empty-state">No projects found.</div>`}
      </div>

      <div class="panel">
        <h3 style="margin:0 0 8px 0;">🔧 Rework Root Cause (Needs Revision)</h3>
        <div class="perf-bars">
          ${V5_REWORK_REASONS.map((r) => {
            const c = reworkCounts[r] || 0;
            const tot = Math.max(1, Object.values(reworkCounts).reduce((a, b) => a + b, 0));
            return `<div class="perf-bar-row" style="grid-template-columns:100px 1fr 50px;">
              <div class="perf-bar-name">${r}</div>
              <div class="perf-bar-track"><div class="perf-bar-fill" style="width:${Math.round((c / tot) * 100)}%;background:#f59e0b;"></div></div>
              <div class="perf-bar-num">${c}</div>
            </div>`;
          }).join("")}
        </div>
      </div>
    </div>

    <div class="v4-grid-2" style="margin-top:14px;">
      <div class="panel">
        <h3 style="margin:0 0 8px 0;">🔥 Focus Days Analytics (Closures by Day)</h3>
        <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;align-items:end;height:100px;">
          ${daysOfWeek.map((d, i) => `<div style="text-align:center;">
            <div style="height:${Math.max(8, Math.round((dayCounts[i] / maxDay) * 70))}px;background:var(--primary);border-radius:6px 6px 0 0;margin:0 auto;width:70%;"></div>
            <div style="font-size:11px;margin-top:4px;">${d} (${dayCounts[i]})</div>
          </div>`).join("")}
        </div>
      </div>

      <div class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h3 style="margin:0;">📸 Weekly Snapshots</h3>
          <button class="btn-primary" id="v5-take-snap">+ Save Snapshot</button>
        </div>
        ${v5State.snapshots.slice(0, 5).map((s) => `<div style="font-size:12.5px;padding:5px 0;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;">
          <span><strong>${esc(s.snapshot_date)}</strong> · ${esc(s.project_name)}</span>
          <span>${s.avg_progress}% · ${s.done_tasks}/${s.total_tasks} done · ⛔${s.blocked_tasks}</span>
        </div>`).join("") || `<div style="font-size:12px;color:var(--text-muted);">Click "+ Save Snapshot" every Thursday to compare progress over time.</div>`}
      </div>
    </div>

    <div class="panel" style="margin-top:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <h3 style="margin:0;">📝 1-Click Executive Brief &amp; Client View</h3>
        <div style="display:flex;gap:8px;">
          <button class="btn-primary" id="v5-copy-brief">📋 Copy Executive Brief</button>
          <button class="btn-ghost" id="v5-client-preview">🌐 Open Read-Only Client Summary</button>
        </div>
      </div>
      <textarea id="v5-brief-txt" rows="5" style="width:100%;font-family:monospace;font-size:12.5px;" readonly>${esc(brief)}</textarea>
    </div>
  `;

  el("v5-take-snap").onclick = async () => {
    const list = workspaceTasks().filter((t) => t.status !== "NA");
    const done = list.filter((t) => v5IsDone(t)).length;
    const blocked = list.filter((t) => t.status === "Blocked").length;
    const overdue = list.filter((t) => !v5IsDone(t) && v5DueMs(t) && v5DueMs(t) < Date.now()).length;
    const avg = list.length ? Math.round((done / list.length) * 100) : 0;
    await sb.from("weekly_snapshots").insert({
      project_name: activeProject || "ALL", total_tasks: list.length,
      done_tasks: done, blocked_tasks: blocked, overdue_tasks: overdue, avg_progress: avg,
    });
    showToast("📸 Weekly snapshot saved!");
    await v5LoadData(); v5RenderAnalytics(body);
  };
  el("v5-copy-brief").onclick = () => {
    navigator.clipboard?.writeText(brief);
    showToast("Executive Brief copied!");
  };
  el("v5-client-preview").onclick = () => {
    v5Popup(
      "🌐 Read-Only Client / PM Summary (No Engineer Names)",
      `<div style="font-size:13.5px;line-height:1.7;">
        ${etas.map((e) => `<div style="margin-bottom:8px;"><strong>${esc(e.proj)}</strong> — ${e.pct}% Complete (ETA: ${esc(e.etaDate)})<div class="mini-bar-wrap" style="width:100%;height:8px;margin-top:4px;"><div class="mini-bar" style="width:${e.pct}%;background:var(--success)"></div></div></div>`).join("")}
        <div style="font-size:11.5px;color:var(--text-muted);margin-top:10px;">Safe to share in meetings — hides all engineer names, notes, and internal scores.</div>
      </div>`
    );
  };
}

// ============================================================================
// #11 GLOBAL COMMAND PALETTE (Ctrl + K)
// ============================================================================
function v5OpenCommandPalette() {
  const cmds = [
    { label: "➕ Quick Add Task", run: () => { if (isManager()) el("btn-new-task")?.click(); } },
    { label: "🚀 Open Dynamic Hub (Heatmap, War Room, ETA)", run: () => switchView("dynamic") },
    { label: "🏁 Open Queue & Timers", run: () => switchView("queue") },
    { label: "📺 Launch TV Standup Mode", run: () => window.openTvMode?.() },
    { label: "🗓️ Open My Day (Meetings & Timer)", run: () => switchView("myday") },
    { label: "📝 Open Project MOMs", run: () => switchView("moms") },
    ...(isAdmin() ? [{ label: "🏆 Open Performance Scorecard (Admin)", run: () => switchView("performance") }] : []),
    { label: "📋 Copy 1-Click Executive Brief", run: () => { navigator.clipboard?.writeText(v5BuildExecutiveBrief()); showToast("Executive Brief copied!"); } },
  ];
  v5Popup(
    "⌨️ Command Palette (Ctrl + K)",
    `<input id="v5-cmd-input" class="search-input" style="width:100%;margin-bottom:10px;" placeholder="Type command or task name..." autofocus />
     <div id="v5-cmd-list" style="display:flex;flex-direction:column;gap:5px;max-height:280px;overflow:auto;"></div>`
  );
  const renderList = (q) => {
    const lq = q.toLowerCase();
    const matchedCmds = cmds.filter((c) => c.label.toLowerCase().includes(lq));
    const matchedTasks = state.tasks.filter((t) => lq.length >= 2 && `${t.title} ${t.building}`.toLowerCase().includes(lq)).slice(0, 6);
    el("v5-cmd-list").innerHTML =
      matchedCmds.map((c, i) => `<button class="btn-ghost" style="text-align:left;" data-cmd-i="${i}">${c.label}</button>`).join("") +
      matchedTasks.map((t) => `<button class="btn-ghost" style="text-align:left;" data-cmd-t="${t.id}">📌 ${esc(t.title)} <span style="color:var(--text-muted);font-size:11px;">(${esc(t.building)})</span></button>`).join("");
    el("v5-cmd-list").querySelectorAll("[data-cmd-i]").forEach((b) => (b.onclick = () => {
      el("v3-popup").classList.add("hidden"); matchedCmds[Number(b.dataset.cmdI)].run();
    }));
    el("v5-cmd-list").querySelectorAll("[data-cmd-t]").forEach((b) => (b.onclick = () => {
      el("v3-popup").classList.add("hidden");
      if (isManager()) openEdit(b.dataset.cmdT);
    }));
  };
  renderList("");
  el("v5-cmd-input").oninput = (e) => renderList(e.target.value);
}

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (currentUser) v5OpenCommandPalette();
  }
});

// ============================================================================
// MEMBER ENHANCEMENTS: Micro-Achievements (#27) & Voice Check-in (#15)
// ============================================================================
function v5EnhanceMemberPortal(c) {
  const myDone = state.tasks.filter((t) => t.assignee_name === currentUser.name && v5IsDone(t));
  const badges = [];
  if (myDone.length >= 5) badges.push("⚡ Fast Closer (5+ Done)");
  const revCount = state.tasks.filter((t) => t.assignee_name === currentUser.name && t.status === "Needs Revision").length;
  if (myDone.length >= 3 && revCount === 0) badges.push("🎯 100% 1st-Time Approval");
  if (myDone.length >= 1) badges.push("🔥 Active Streak");

  if (badges.length && !el("v5-member-badges")) {
    const div = document.createElement("div");
    div.id = "v5-member-badges";
    div.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;";
    div.innerHTML = badges.map((b) => `<span class="timer-badge timer-ok">${b}</span>`).join("") +
      `<button class="qact" id="v5-voice-btn" title="Voice Check-in">🎙️ Voice Note</button>`;
    c.prepend(div);
    el("v5-voice-btn").onclick = () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) return showToast("Voice input not supported in this browser.");
      const sr = new SR(); sr.lang = lang === "ar" ? "ar-EG" : "en-US";
      sr.onresult = (ev) => {
        const txt = ev.results[0][0].transcript;
        v5Popup("🎙️ Voice Check-in Captured", `<div style="font-size:14px;">${esc(txt)}</div>`);
      };
      sr.start();
      showToast("🎙️ Listening...");
    };
  }
}

// ============================================================================
// HOOK INTO buildNav() & render()
// ============================================================================
const _origBuildNavV5 = buildNav;
buildNav = function () {
  _origBuildNavV5();
  const nav = el("sidebar-nav");
  if (!nav) return;
  if (isManager()) {
    nav.insertAdjacentHTML("beforeend", `<button class="nav-item" data-view="dynamic">🚀 Dynamic Hub</button>`);
    nav.querySelector("[data-view='dynamic']").onclick = () => switchView("dynamic");
  }
  nav.insertAdjacentHTML("beforeend", `<button class="nav-item" id="nav-cmd-k">⌨️ Search (Ctrl+K)</button>`);
  el("nav-cmd-k").onclick = v5OpenCommandPalette;
  v5LoadData().then(() => { if (currentView === "dynamic") render(); });
};

const _origRenderV5 = render;
render = function () {
  if (currentView === "dynamic" && isManager()) {
    el("today-label").textContent = "Today: " + TODAY;
    renderWorkspaceSwitcher();
    el("filters-bar").classList.add("hidden");
    el("view-title").textContent = "Dynamic Automation & Intelligence Hub";
    const c = el("view-container");
    if (!v5State.loaded) v5LoadData().then(() => renderDynamicHub(c));
    return renderDynamicHub(c);
  }
  const res = _origRenderV5();
  if (!isManager() && currentView === "my-actions") v5EnhanceMemberPortal(el("view-container"));
  return res;
};
