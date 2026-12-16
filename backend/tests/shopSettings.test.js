import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { test } from "node:test";
import { getShopSettings, updateShopSettings } from "../controllers/shopSettingsController.js";
import ShopSettings from "../models/ShopSettings.js";

const initialSettings = {
  key: "store",
  companyName: "Old Shop",
  address: "Old address",
  phone: "123",
  email: "owner@example.com",
  website: "old.example.com",
  taxId: "TAX-1",
  additionalDetails: "Weekdays 9 to 5",
  billFooter: "Thank you",
  paymentMethods: ["cash"],
  taxRate: 0,
  defaultDiscount: 0,
  allowDiscounts: true,
  couponCode: "",
  couponDiscountType: "percent",
  couponDiscountValue: 0,
  currencyCode: "LKR",
  currencySymbol: "Rs.",
  language: "English",
  dateFormat: "MMM D, YYYY",
  timeFormat: "12",
  printReceipt: true,
  autoPrint: false,
  receiptTemplate: "modern",
};

const startSettingsServer = async (t) => {
  const app = express();
  app.use(express.json());
  app.get("/shop-settings", getShopSettings);
  app.put("/shop-settings", updateShopSettings);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}/shop-settings`;
};

const withSettingsStore = async (callback, initial = initialSettings) => {
  const originalFindOne = ShopSettings.findOne;
  const originalFindOneAndUpdate = ShopSettings.findOneAndUpdate;
  let settings = structuredClone(initial);
  let saveError = null;
  let upsertCount = 0;

  ShopSettings.findOne = async () => settings && structuredClone(settings);
  ShopSettings.findOneAndUpdate = async (filter, update) => {
    upsertCount += 1;
    if (saveError) throw saveError;
    settings = { ...(settings || update.$setOnInsert), ...update.$set };
    return structuredClone(settings);
  };

  try {
    await callback({
      getSettings: () => structuredClone(settings),
      failSave: (error) => { saveError = error; },
      getUpsertCount: () => upsertCount,
    });
  } finally {
    ShopSettings.findOne = originalFindOne;
    ShopSettings.findOneAndUpdate = originalFindOneAndUpdate;
  }
};

test("shop settings sections update and reload without overwriting other settings", async (t) => {
  const url = await startSettingsServer(t);
  const updates = [
    { companyName: "Updated Shop", email: "", phone: "", website: "" },
    { paymentMethods: ["cash", "Mobile wallet"] },
    {
      taxRate: "8.5",
      defaultDiscount: "5",
      allowDiscounts: false,
      couponCode: "WELCOME",
      couponDiscountType: "percent",
      couponDiscountValue: "10",
    },
    {
      currencyCode: "USD",
      currencySymbol: "$",
      dateFormat: "YYYY-MM-DD",
      timeFormat: "24",
      receiptTemplate: "compact",
      printReceipt: false,
      autoPrint: true,
    },
  ];

  await withSettingsStore(async ({ getSettings }) => {
    for (const update of updates) {
      const response = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(update),
      });
      assert.equal(response.status, 200);
      await response.json();
    }

    const response = await fetch(url);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.companyName, "Updated Shop");
    assert.equal(body.email, "");
    assert.deepEqual(body.paymentMethods, ["cash", "Mobile wallet"]);
    assert.equal(body.taxRate, 8.5);
    assert.equal(body.defaultDiscount, 5);
    assert.equal(body.couponDiscountValue, 10);
    assert.equal(body.currencyCode, "USD");
    assert.equal(body.timeFormat, "24");
    assert.equal(body.receiptTemplate, "compact");
    assert.equal(body.printReceipt, false);
    assert.equal(body.autoPrint, true);
    assert.equal(body.address, initialSettings.address);
    assert.equal(body.taxId, initialSettings.taxId);
    assert.deepEqual(getSettings(), body);
  });
});

test("settings reads avoid writes for existing settings and create defaults only when missing", async (t) => {
  const url = await startSettingsServer(t);

  await withSettingsStore(async ({ getUpsertCount }) => {
    const response = await fetch(url);
    assert.equal(response.status, 200);
    assert.equal(getUpsertCount(), 0);
  });

  await withSettingsStore(async ({ getUpsertCount }) => {
    const response = await fetch(url);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.key, "store");
    assert.equal(getUpsertCount(), 1);
  }, null);
});

test("invalid settings updates return validation errors without changing saved settings", async (t) => {
  const url = await startSettingsServer(t);

  await withSettingsStore(async ({ getSettings }) => {
    for (const update of [
      { taxRate: "" },
      { email: "not-an-email" },
      { timeFormat: "24-hour" },
      { currencySymbol: "" },
      { currencySymbol: "<script>" },
    ]) {
      const response = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(update),
      });
      assert.equal(response.status, 400);
      assert.ok((await response.json()).message);
    }
    assert.deepEqual(getSettings(), initialSettings);
  });
});

test("database failures return a server error", async (t) => {
  const url = await startSettingsServer(t);

  await withSettingsStore(async ({ failSave }) => {
    failSave(new Error("Database unavailable"));
    const response = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ companyName: "Updated Shop" }),
    });
    assert.equal(response.status, 500);
    assert.match((await response.json()).message, /could not save store details/i);
  });
});

test("blank optional store fields pass the ShopSettings model validators", async () => {
  await assert.doesNotReject(() => new ShopSettings({
    companyName: "Store",
    email: "",
    phone: "",
    website: "",
    taxId: "",
  }).validate());
});