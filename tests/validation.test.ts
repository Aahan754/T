import { describe, expect, it } from "vitest";
import { cleanText, isIsoDate, isRecurrence, isTaskStatus, isRecord } from "../src/validation";

describe("request validation", () => {
  it("trims and bounds text", () => {
    expect(cleanText("  hello  ", 10)).toBe("hello");
    expect(cleanText(" ", 10)).toBeNull();
    expect(cleanText("too long", 3)).toBeNull();
    expect(cleanText(42)).toBeNull();
  });

  it("accepts only valid ISO timestamps", () => {
    expect(isIsoDate("2026-12-25T12:00:00.000Z")).toBe(true);
    expect(isIsoDate("tomorrow")).toBe(false);
    expect(isIsoDate("2026-12-25")).toBe(false);
  });

  it("rejects unknown task states and recurrence values", () => {
    expect(isTaskStatus("queued")).toBe(true);
    expect(isTaskStatus("finished")).toBe(false);
    expect(isRecurrence("weekly")).toBe(true);
    expect(isRecurrence("every-minute")).toBe(false);
  });

  it("distinguishes objects from arrays and null", () => {
    expect(isRecord({ title: "Task" })).toBe(true);
    expect(isRecord([])).toBe(false);
    expect(isRecord(null)).toBe(false);
  });

  it("rejects timestamps with offsets when canonical UTC is required", () => {
    expect(isIsoDate("2026-12-25T12:00:00Z")).toBe(false);
    expect(isIsoDate("2026-12-25T12:00:00.000Z")).toBe(true);
  });
});
