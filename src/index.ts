import { cleanText, isIsoDate, isRecord, isRecurrence, isTaskStatus } from "./validation";

interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  JARVIS_API_TOKEN: string;
  APP_ENV?: string;
}

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const MAX_BODY_BYTES = 16_384;

class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function id(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

function createAgentToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  return btoa(binary).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/g, "");
}

async function tokenHash(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function authorizedAgent(request: Request, env: Env): Promise<string | null> {
  const supplied = request.headers.get("authorization") || "";
  const token = supplied.startsWith("Bearer ") ? supplied.slice(7) : "";
  if (token.length < 40 || token.length > 100) return null;
  const hash = await tokenHash(token);
  const device = await env.DB.prepare("SELECT id FROM devices WHERE agent_token_hash=?")
    .bind(hash).first<{ id: string }>();
  return device?.id ?? null;
}

function authorized(request: Request, env: Env): boolean {
  const supplied = request.headers.get("authorization") || "";
  const expected = env.JARVIS_API_TOKEN || "";
  if (expected.length < 24) return false;
  const candidate = supplied.startsWith("Bearer ") ? supplied.slice(7) : "";
  if (candidate.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) mismatch |= candidate.charCodeAt(i) ^ expected.charCodeAt(i);
  return mismatch === 0;
}

async function body(request: Request): Promise<unknown> {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > MAX_BODY_BYTES) throw new ApiError("Request body too large", 413);
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) throw new ApiError("Request body too large", 413);
  try { return JSON.parse(raw); } catch { throw new ApiError("Invalid JSON body", 400); }
}

async function audit(env: Env, type: string, entityId: string | null, detail = ""): Promise<void> {
  await env.DB.prepare(
    "INSERT INTO audit_events (id,event_type,entity_id,detail,created_at) VALUES (?,?,?,?,?)"
  ).bind(id(), type, entityId, detail.slice(0, 300), now()).run();
}

async function api(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

  if (path === "/api/health" && method === "GET") {
    await env.DB.prepare("SELECT 1 AS ok").first();
    return json({ ok: true, service: "T", version: "0.1.0", database: "connected", time: now() });
  }

  // Local agents authenticate with a per-device token, never the dashboard's master token.
  if (path === "/api/agent/heartbeat" && method === "POST") {
    const deviceId = await authorizedAgent(request, env);
    if (!deviceId) return json({ error: "Invalid device pairing token." }, 401);
    const seenAt = now();
    const result = await env.DB.prepare("UPDATE devices SET status='online',last_seen=? WHERE id=?")
      .bind(seenAt, deviceId).run();
    if (!result.meta.changes) return json({ error: "Device is no longer registered." }, 401);
    return json({ ok: true, device_id: deviceId, last_seen: seenAt });
  }

  if (!authorized(request, env)) return json({ error: "Unauthorized. Add your API token in Settings." }, 401);

  if (path === "/api/tasks" && method === "GET") {
    const result = await env.DB.prepare(
      "SELECT id,title,description,category,status,requires_device,created_at,updated_at,due_at FROM tasks ORDER BY created_at DESC LIMIT 100"
    ).all();
    return json({ tasks: result.results });
  }

  if (path === "/api/tasks" && method === "POST") {
    const input = await body(request);
    if (!isRecord(input)) return json({ error: "Expected a task object." }, 400);
    const title = cleanText(input.title, 120);
    if (!title) return json({ error: "Title is required (max 120 characters)." }, 400);
    const description = typeof input.description === "string" ? input.description.trim().slice(0, 2000) : "";
    const category = cleanText(input.category ?? "general", 40) || "general";
    const requiresDevice = input.requires_device === true;
    const dueAt = input.due_at === null || input.due_at === undefined ? null : (isIsoDate(input.due_at) ? input.due_at : undefined);
    if (dueAt === undefined) return json({ error: "due_at must be a valid ISO timestamp." }, 400);
    const taskId = id();
    const timestamp = now();
    const status = requiresDevice ? "waiting_for_device" : "queued";
    await env.DB.prepare(
      "INSERT INTO tasks (id,title,description,category,status,requires_device,created_at,updated_at,due_at) VALUES (?,?,?,?,?,?,?,?,?)"
    ).bind(taskId, title, description, category, status, requiresDevice ? 1 : 0, timestamp, timestamp, dueAt).run();
    await audit(env, "task.created", taskId, category);
    return json({ task: { id: taskId, title, description, category, status, requires_device: requiresDevice, created_at: timestamp, updated_at: timestamp, due_at: dueAt } }, 201);
  }

  const taskMatch = path.match(/^\/api\/tasks\/([a-f0-9-]+)$/i);
  if (taskMatch && method === "PATCH") {
    const input = await body(request);
    if (!isRecord(input) || !isTaskStatus(input.status)) return json({ error: "Invalid task status." }, 400);
    const result = await env.DB.prepare("UPDATE tasks SET status=?,updated_at=? WHERE id=?")
      .bind(input.status, now(), taskMatch[1]).run();
    if (!result.meta.changes) return json({ error: "Task not found." }, 404);
    await audit(env, "task.status_changed", taskMatch[1], input.status);
    return json({ ok: true });
  }

  if (path === "/api/reminders" && method === "GET") {
    const result = await env.DB.prepare(
      "SELECT id,title,due_at,recurrence,status,created_at FROM reminders WHERE status='scheduled' ORDER BY due_at ASC LIMIT 100"
    ).all();
    return json({ reminders: result.results });
  }

  if (path === "/api/reminders" && method === "POST") {
    const input = await body(request);
    if (!isRecord(input)) return json({ error: "Expected a reminder object." }, 400);
    const title = cleanText(input.title, 120);
    if (!title || !isIsoDate(input.due_at)) return json({ error: "A title and valid due_at ISO timestamp are required." }, 400);
    const recurrence = input.recurrence ?? "none";
    if (!isRecurrence(recurrence)) return json({ error: "Invalid recurrence." }, 400);
    const reminderId = id();
    const createdAt = now();
    await env.DB.prepare(
      "INSERT INTO reminders (id,title,due_at,recurrence,status,created_at) VALUES (?,?,?,?,'scheduled',?)"
    ).bind(reminderId, title, input.due_at, recurrence, createdAt).run();
    await audit(env, "reminder.created", reminderId, recurrence);
    return json({ reminder: { id: reminderId, title, due_at: input.due_at, recurrence, status: "scheduled", created_at: createdAt } }, 201);
  }

  if (path === "/api/devices" && method === "GET") {
    const staleBefore = new Date(Date.now() - 90_000).toISOString();
    await env.DB.prepare("UPDATE devices SET status='offline' WHERE status='online' AND last_seen < ?")
      .bind(staleBefore).run();
    const result = await env.DB.prepare(
      "SELECT id,name,platform,status,last_seen,capabilities_json,created_at FROM devices ORDER BY name ASC"
    ).all();
    return json({ devices: result.results });
  }

  if (path === "/api/devices" && method === "POST") {
    const input = await body(request);
    if (!isRecord(input)) return json({ error: "Expected a device object." }, 400);
    const name = cleanText(input.name, 80);
    const platform = cleanText(input.platform, 40);
    if (!name || !platform) return json({ error: "Device name and platform are required." }, 400);
    const deviceId = id();
    const createdAt = now();
    const agentToken = createAgentToken();
    const agentTokenHash = await tokenHash(agentToken);
    const capabilities = Array.isArray(input.capabilities)
      ? input.capabilities.filter((x): x is string => typeof x === "string" && x.length <= 40).slice(0, 20)
      : [];
    await env.DB.prepare(
      "INSERT INTO devices (id,name,platform,status,last_seen,capabilities_json,created_at,agent_token_hash) VALUES (?,?,?,'offline',NULL,?,?,?)"
    ).bind(deviceId, name, platform, JSON.stringify(capabilities), createdAt, agentTokenHash).run();
    await audit(env, "device.registered", deviceId, platform);
    // The raw token is returned once. Only its SHA-256 hash is persisted.
    return json({
      device: { id: deviceId, name, platform, status: "offline", last_seen: null, capabilities },
      agent_token: agentToken
    }, 201);
  }

  const heartbeatMatch = path.match(/^\/api\/devices\/([a-f0-9-]+)\/heartbeat$/i);
  if (heartbeatMatch && method === "POST") {
    const seenAt = now();
    const result = await env.DB.prepare("UPDATE devices SET status='online',last_seen=? WHERE id=?")
      .bind(seenAt, heartbeatMatch[1]).run();
    if (!result.meta.changes) return json({ error: "Device not found." }, 404);
    return json({ ok: true, last_seen: seenAt });
  }

  if (path === "/api/audit" && method === "GET") {
    const result = await env.DB.prepare(
      "SELECT id,event_type,entity_id,detail,created_at FROM audit_events ORDER BY created_at DESC LIMIT 50"
    ).all();
    return json({ events: result.results });
  }

  return json({ error: "Not found." }, 404);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith("/api/")) return await api(request, env);
      return env.ASSETS.fetch(request);
    } catch (error) {
      if (error instanceof ApiError) return json({ error: error.message }, error.status);
      // Do not expose database/provider internals to the browser.
      return json({ error: "Internal server error. Check the Worker logs." }, 500);
    }
  }
};
