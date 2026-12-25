const $ = (selector) => document.querySelector(selector);
const state = { view: "overview", tasks: [], reminders: [], devices: [] };
const tokenKey = "t_api_token";

function token() { return sessionStorage.getItem(tokenKey) || ""; }
async function api(path, options = {}) {
  const headers = { "content-type": "application/json", ...(options.headers || {}) };
  if (token()) headers.authorization = "Bearer " + token();
  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed (" + response.status + ")");
  return data;
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" })[char]);
}
function pretty(value) {
  return String(value || "").replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
function formatDate(value) {
  if (!value) return "No due date";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Invalid date" : date.toLocaleString([], { dateStyle:"medium", timeStyle:"short" });
}
function showMessage(message, isError = false) {
  const target = $("#settings-message");
  if (target) { target.textContent = message; target.style.color = isError ? "#e9a36c" : "#58d6a0"; }
}
function setView(view) {
  state.view = view;
  document.querySelectorAll(".view").forEach((el) => el.classList.toggle("hidden", el.id !== "view-" + view));
  document.querySelectorAll("[data-view]").forEach((el) => el.classList.toggle("active", el.dataset.view === view));
  $("#page-title").textContent = pretty(view);
  if (view === "tasks") renderTasks();
  if (view === "reminders") renderReminders();
  if (view === "devices") renderDevices();
}
function taskRow(task, compact = false) {
  return '<div class="row-item"><div class="row-main"><b>' + escapeHtml(task.title) + '</b><small>' +
    escapeHtml(pretty(task.category)) + ' · ' + escapeHtml(task.requires_device ? "Needs device" : "Cloud record") +
    (task.due_at ? " · " + escapeHtml(formatDate(task.due_at)) : "") + '</small></div><span class="status ' +
    escapeHtml(task.status) + '">' + escapeHtml(pretty(task.status)) + '</span>' +
    (compact ? "" : '<select aria-label="Update task status" data-task-id="' + escapeHtml(task.id) + '">' +
      ["queued","in_progress","waiting_for_device","blocked","completed","cancelled"].map((s) => '<option value="' + s + '"' + (s === task.status ? " selected" : "") + '>' + pretty(s) + '</option>').join("") + '</select>') +
    '</div>';
}
function renderTasks() {
  const html = state.tasks.length ? state.tasks.map((task) => taskRow(task)).join("") : '<div class="empty">No tasks yet. Add one to start your queue.</div>';
  $("#task-list").innerHTML = html;
  $("#overview-tasks").innerHTML = state.tasks.length ? state.tasks.slice(0,4).map((t) => taskRow(t,true)).join("") : "No tasks yet. Create your first task.";
  $("#stat-open").textContent = state.tasks.filter((t) => !["completed","cancelled"].includes(t.status)).length;
}
function renderReminders() {
  const html = state.reminders.length ? state.reminders.map((r) => '<div class="row-item"><div class="row-main"><b>' + escapeHtml(r.title) + '</b><small>' + escapeHtml(formatDate(r.due_at)) + ' · ' + escapeHtml(pretty(r.recurrence)) + '</small></div><span class="status">SCHEDULED</span></div>').join("") : '<div class="empty">No reminders scheduled.</div>';
  $("#reminder-list").innerHTML = html;
  $("#overview-reminders").innerHTML = state.reminders.length ? state.reminders.slice(0,4).map((r) => '<div class="row-item"><div class="row-main"><b>' + escapeHtml(r.title) + '</b><small>' + escapeHtml(formatDate(r.due_at)) + '</small></div></div>').join("") : "Nothing scheduled yet.";
  $("#stat-reminders").textContent = state.reminders.length;
}
function renderDevices() {
  $("#device-list").innerHTML = state.devices.length ? state.devices.map((d) => '<article class="device-card"><div class="device-icon">▣</div><h3>' + escapeHtml(d.name) + '</h3><p>' + escapeHtml(d.platform) + ' · ' + escapeHtml(d.status) + '</p><span class="status ' + escapeHtml(d.status) + '">' + escapeHtml(d.status.toUpperCase()) + '</span><p style="margin-top:12px">Last seen: ' + escapeHtml(formatDate(d.last_seen)) + '</p></article>').join("") : '<div class="panel empty">No devices registered.</div>';
  $("#stat-devices").textContent = state.devices.length;
}
async function refresh() {
  try {
    const [tasks, reminders, devices] = await Promise.all([
      api("/api/tasks"), api("/api/reminders"), api("/api/devices")
    ]);
    state.tasks = tasks.tasks || [];
    state.reminders = reminders.reminders || [];
    state.devices = devices.devices || [];
    renderTasks(); renderReminders(); renderDevices();
    $("#connection-label").textContent = "API connected";
    $("#system-pill").innerHTML = "<i></i> API CONNECTED";
  } catch (error) {
    $("#connection-label").textContent = token() ? "API unavailable" : "Token required";
    $("#system-pill").innerHTML = "<i style=\"background:#e9b96c\"></i> " + (token() ? "API UNAVAILABLE" : "TOKEN REQUIRED");
    if (token()) showMessage(error.message, true);
    state.tasks = []; state.reminders = []; state.devices = [];
    renderTasks(); renderReminders(); renderDevices();
  }
}
document.addEventListener("click", (event) => {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) setView(viewButton.dataset.view);
});
$("#new-task").addEventListener("click", () => $("#task-dialog").showModal());
$("#new-reminder").addEventListener("click", () => $("#reminder-dialog").showModal());
$("#new-device").addEventListener("click", () => $("#device-dialog").showModal());

$("#task-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const submit = $("#create-task-submit"); submit.disabled = true;
  try {
    await api("/api/tasks", { method:"POST", body:JSON.stringify({
      title:form.get("title"), description:form.get("description"), category:form.get("category"),
      requires_device:form.get("requires_device") === "on"
    })});
    event.currentTarget.reset(); $("#task-dialog").close(); await refresh();
  } catch (error) { alert(error.message); } finally { submit.disabled = false; }
});
$("#reminder-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const submit = $("#create-reminder-submit"); submit.disabled = true;
  try {
    const localDate = new Date(form.get("due_at"));
    await api("/api/reminders", { method:"POST", body:JSON.stringify({
      title:form.get("title"), due_at:localDate.toISOString(), recurrence:form.get("recurrence")
    })});
    event.currentTarget.reset(); $("#reminder-dialog").close(); await refresh();
  } catch (error) { alert(error.message); } finally { submit.disabled = false; }
});
$("#device-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const submit = $("#create-device-submit"); submit.disabled = true;
  try {
    const created = await api("/api/devices", { method:"POST", body:JSON.stringify({ name:form.get("name"), platform:form.get("platform"), capabilities:[] })});
    event.currentTarget.reset(); $("#device-dialog").close(); await refresh();
    if (created.agent_token) {
      const commands = [
        'export JARVIS_API_URL="' + window.location.origin + '"',
        'export JARVIS_AGENT_TOKEN="' + created.agent_token + '"',
        'jarvis-agent heartbeat',
        'jarvis-agent watch'
      ].join(String.fromCharCode(10));
      alert([
        "Device registered. Copy this one-time pairing setup now; the token will not be shown again.",
        "",
        commands
      ].join(String.fromCharCode(10)));
    }
  } catch (error) { alert(error.message); } finally { submit.disabled = false; }
});
$("#task-list").addEventListener("change", async (event) => {
  const select = event.target.closest("[data-task-id]");
  if (!select) return;
  try {
    await api("/api/tasks/" + encodeURIComponent(select.dataset.taskId), { method:"PATCH", body:JSON.stringify({ status:select.value })});
    await refresh();
  } catch (error) { alert(error.message); await refresh(); }
});
$("#save-token").addEventListener("click", async () => {
  const value = $("#api-token").value.trim();
  if (value.length < 24) return showMessage("Token must be at least 24 characters.", true);
  sessionStorage.setItem(tokenKey, value);
  await refresh();
  showMessage("Token saved for this browser tab.");
});
$("#clear-token").addEventListener("click", () => {
  sessionStorage.removeItem(tokenKey); $("#api-token").value = ""; refresh(); showMessage("Token cleared.");
});
$("#api-token").value = token();
$("#current-date").textContent = new Date().toLocaleDateString([], { weekday:"short", month:"short", day:"numeric" });
fetch("/api/health").then((r) => r.json()).then((d) => {
  if (d.ok) { $("#connection-label").textContent = token() ? "Connecting…" : "Token required"; $("#system-pill").innerHTML = "<i></i> API READY"; }
}).catch(() => { $("#connection-label").textContent = "API offline"; $("#system-pill").innerHTML = "<i style=\"background:#e87979\"></i> API OFFLINE"; });
refresh();
