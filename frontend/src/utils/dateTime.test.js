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

test("formats the same timestamp in the requested time zone across a date boundary", () => {
  const timestamp = "2026-12-31T23:30:00.000Z";

  assert.equal(formatShopDate(timestamp, { dateFormat: "YYYY-MM-DD" }, "Asia/Colombo"), "2027-01-01");
  assert.equal(formatShopDate(timestamp, { dateFormat: "DD/MM/YYYY" }, "America/Los_Angeles"), "31/12/2026");
  assert.equal(formatShopTime(timestamp, { timeFormat: "24" }, "Asia/Colombo"), "05:00");
  assert.equal(formatShopTime(timestamp, { timeFormat: "12" }, "Asia/Colombo"), "05:00 AM");
});

test("formats local midnight in either configured clock style", () => {
  const midnight = "2026-12-17T00:00:00.000Z";

  assert.equal(formatShopTime(midnight, { timeFormat: "24" }, "UTC"), "00:00");
  assert.equal(formatShopTime(midnight, { timeFormat: "12" }, "UTC"), "12:00 AM");
});