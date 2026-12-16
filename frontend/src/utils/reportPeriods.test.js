import assert from "node:assert/strict";
import { test } from "node:test";
import { getReportDateRange } from "./reportPeriods.js";

test("today range includes the local calendar day boundaries", () => {
  const now = new Date(2026, 11, 16, 15, 23, 0);
  const range = getReportDateRange("today", now);

  assert.equal(range.from, new Date(2026, 11, 16, 0, 0, 0, 0).toISOString());
  assert.equal(range.to, new Date(2026, 11, 16, 23, 59, 59, 999).toISOString());
  assert.equal(range.timeZone, Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
});

test("month range includes the first and last local dates, including leap months", () => {
  const range = getReportDateRange("month", new Date(2024, 1, 12, 12));

  assert.equal(range.from, new Date(2024, 1, 1, 0, 0, 0, 0).toISOString());
  assert.equal(range.to, new Date(2024, 1, 29, 23, 59, 59, 999).toISOString());
});

test("all-time reports omit date constraints", () => {
  assert.deepEqual(getReportDateRange("all", new Date(2026, 0, 1), "UTC"), { timeZone: "UTC" });
});