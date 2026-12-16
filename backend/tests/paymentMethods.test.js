import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import { updateShopSettings } from "../controllers/shopSettingsController.js";
import Sale from "../models/Sale.js";
import ShopSettings from "../models/ShopSettings.js";
import {
  DEFAULT_PAYMENT_METHODS,
  PAYMENT_METHOD_DISABLED_MESSAGE,
  validatePaymentMethodList,
  validateSalePaymentMethods,
} from "../utils/paymentMethods.js";

test("payment method settings trim names and retain defaults", () => {
  assert.deepEqual(DEFAULT_PAYMENT_METHODS, ["cash", "card", "other"]);
  assert.deepEqual(validatePaymentMethodList([" cash ", "Mobile wallet"]), {
    valid: true,
    methods: ["cash", "Mobile wallet"],
  });
});

test("payment method settings reject invalid lists", () => {
  for (const methods of [[], ["cash", "  "], ["cash", "CASH"], ["split"], ["x".repeat(41)], ["cash", null]]) {
    assert.equal(validatePaymentMethodList(methods).valid, false, `Expected rejection for ${JSON.stringify(methods)}`);
  }
  assert.equal(validatePaymentMethodList("cash").valid, false);
});

test("shop settings controller persists valid custom methods and rejects invalid lists", async () => {
  const originalFindOneAndUpdate = ShopSettings.findOneAndUpdate;
  let savedUpdate;
  ShopSettings.findOneAndUpdate = async (_filter, update) => {
    savedUpdate = update;
    return { ...update.$set, key: "store" };
  };

  const response = () => ({
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  });

  try {
    const validResponse = response();
    await updateShopSettings({ body: { companyName: "KA POS", paymentMethods: [" cash ", "Mobile wallet"] } }, validResponse);
    assert.equal(validResponse.statusCode, 200);
    assert.deepEqual(savedUpdate.$set.paymentMethods, ["cash", "Mobile wallet"]);
    assert.deepEqual(validResponse.body.paymentMethods, ["cash", "Mobile wallet"]);

    const invalidResponse = response();
    await updateShopSettings({ body: { companyName: "KA POS", paymentMethods: ["split"] } }, invalidResponse);
    assert.equal(invalidResponse.statusCode, 400);
    assert.equal(invalidResponse.body.message, "Split is reserved for the checkout payment option.");
  } finally {
    ShopSettings.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test("settings and sale schemas accept custom payment methods", async () => {
  const settings = new ShopSettings({ companyName: "KA POS", paymentMethods: ["cash", "Mobile wallet"] });
  await assert.doesNotReject(() => settings.validate());

  const sale = new Sale({
    receiptNo: "CUSTOM-PAYMENT-1",
    items: [],
    subtotal: 25,
    total: 25,
    paymentMethod: "Mobile wallet",
    payments: [{ method: "Mobile wallet", amount: 25 }],
    amountPaid: 25,
    cashier: new mongoose.Types.ObjectId(),
  });
  await assert.doesNotReject(() => sale.validate());
});

test("checkout permits enabled custom methods and rejects removed methods", () => {
  assert.equal(validateSalePaymentMethods([{ method: "Mobile wallet", amount: 25 }], ["cash", "Mobile wallet"]), "");
  assert.equal(validateSalePaymentMethods([{ method: "Mobile wallet", amount: 25 }], ["cash"]), PAYMENT_METHOD_DISABLED_MESSAGE);
});