import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSettingsSectionPayload, mergeSettingsSectionResponse } from "./shopSettings.js";

test("settings payload includes only the selected section fields", () => {
  const settings = {
    companyName: "KA POS",
    paymentMethods: ["cash", "Mobile wallet"],
    taxRate: 8,
    currencyCode: "LKR",
    printReceipt: false,
    autoPrint: true,
    unknown: "not a setting",
  };

  assert.deepEqual(buildSettingsSectionPayload("Payment Methods", settings), {
    paymentMethods: ["cash", "Mobile wallet"],
  });
  assert.deepEqual(buildSettingsSectionPayload("Taxes & Fees", settings), { taxRate: 8 });
  assert.deepEqual(buildSettingsSectionPayload("System", settings), {
    currencyCode: "LKR",
    printReceipt: false,
    autoPrint: true,
  });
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

test("system preference merge preserves drafts in other sections", () => {
  const current = { currencyCode: "LKR", companyName: "Unsaved shop", autoPrint: false };
  const merged = mergeSettingsSectionResponse(current, {
    currencyCode: "USD",
    printReceipt: false,
    autoPrint: true,
    companyName: "Saved shop",
  }, "System");

  assert.deepEqual(merged, { currencyCode: "USD", companyName: "Unsaved shop", autoPrint: true, printReceipt: false });
});