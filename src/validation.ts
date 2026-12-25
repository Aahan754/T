export const TASK_STATUSES = [
  "queued", "in_progress", "waiting_for_device", "blocked", "completed", "cancelled"
] as const;

export const REMINDER_RECURRENCES = ["none", "daily", "weekly", "monthly"] as const;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function cleanText(value: unknown, max = 500): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.trim();
  if (!cleaned || cleaned.length > max) return null;
  return cleaned;
}

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 40) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value;
}

export function isTaskStatus(value: unknown): value is typeof TASK_STATUSES[number] {
  return typeof value === "string" && (TASK_STATUSES as readonly string[]).includes(value);
}

export function isRecurrence(value: unknown): value is typeof REMINDER_RECURRENCES[number] {
  return typeof value === "string" && (REMINDER_RECURRENCES as readonly string[]).includes(value);
}
