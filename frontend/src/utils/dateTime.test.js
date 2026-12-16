import assert from "node:assert/strict";
import test from "node:test";
import { formatShopDate, formatShopTime } from "./dateTime.js";

test("formats midnight in 12-hour and 24-hour time", () => {
  const midnight = new Date(2026, 11, 16, 0, 5);

  assert.equal(formatShopTime(midnight, { timeFormat: "12" }), "12:05 AM");
  assert.equal(formatShopTime(midnight, { timeFormat: "24" }), "00:05");
});

test("formats noon correctly in 12-hour time", () => {
  assert.equal(formatShopTime(new Date(2026, 11, 16, 12, 9), { timeFormat: "12" }), "12:09 PM");
});

test("formats local dates using configured date patterns", () => {
  const localDate = new Date(2026, 11, 16, 23, 59);

  assert.equal(formatShopDate(localDate, { dateFormat: "YYYY-MM-DD" }), "2026-12-16");
  assert.equal(formatShopDate(localDate, { dateFormat: "DD/MM/YYYY" }), "16/12/2026");
});