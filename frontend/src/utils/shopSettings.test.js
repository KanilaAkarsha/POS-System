import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSettingsSectionPayload, mergeSettingsSectionResponse } from "./shopSettings.js";

test("settings payload includes only the selected section fields", () => {
  const settings = {
    companyName: "KA POS",
    paymentMethods: ["cash", "Mobile wallet"],
    taxRate: 8,
    currencyCode: "LKR",
    unknown: "not a setting",
  };

  assert.deepEqual(buildSettingsSectionPayload("Payment Methods", settings), {
    paymentMethods: ["cash", "Mobile wallet"],
  });
  assert.deepEqual(buildSettingsSectionPayload("Taxes & Fees", settings), { taxRate: 8 });
});

test("section response merge preserves unsaved drafts from other sections", () => {
  const current = { companyName: "Draft name", paymentMethods: ["cash"], taxRate: 5 };
  const merged = mergeSettingsSectionResponse(current, {
    companyName: "Saved name",
    paymentMethods: ["cash", "card"],
    taxRate: 8,
  }, "Payment Methods");

  assert.deepEqual(merged, { companyName: "Draft name", paymentMethods: ["cash", "card"], taxRate: 5 });
});