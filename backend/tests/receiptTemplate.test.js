import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { test } from "node:test";
import { getReceiptPDF } from "../controllers/saleController.js";
import Sale from "../models/Sale.js";
import ShopSettings from "../models/ShopSettings.js";
import { formatReceiptDateTime, isValidReceiptTimeZone } from "../utils/receiptDateTime.js";
import { resolveReceiptTemplate } from "../utils/receiptTemplate.js";

const startReceiptServer = async (t) => {
  const app = express();
  app.get("/sales/:id/receipt", getReceiptPDF);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}/sales/test-sale/receipt`;
};

const withReceiptStore = async (sale, callback) => {
  const originalFindById = Sale.findById;
  const originalShopFindOne = ShopSettings.findOne;
  const settings = {
    receiptTemplate: "modern",
    dateFormat: "YYYY-MM-DD",
    timeFormat: "24",
    companyName: "Test Shop",
    toObject() {
      return { ...this };
    },
  };

  Sale.findById = () => ({
    populate() {
      return this;
    },
    then(resolve) {
      resolve(sale);
    },
  });
  ShopSettings.findOne = async () => settings;

  try {
    await callback();
  } finally {
    Sale.findById = originalFindById;
    ShopSettings.findOne = originalShopFindOne;
  }
};

const makeSale = (items = [{ name: "Boundary Item", price: 4.25, quantity: 1, subtotal: 4.25, lineDiscount: 0 }]) => ({
  receiptNo: "RCPT-TEST",
  createdAt: "2026-12-31T23:30:00.000Z",
  items,
  subtotal: 4.25 * items.length,
  discount: 0,
  taxAmount: 0,
  total: 4.25 * items.length,
  paymentMethod: "cash",
  amountPaid: 4.25 * items.length,
  change: 0,
  status: "completed",
});

test("receipt templates accept the supported layouts and default when omitted", () => {
  assert.equal(resolveReceiptTemplate(undefined), "modern");
  assert.equal(resolveReceiptTemplate("compact"), "compact");
  assert.equal(resolveReceiptTemplate("detailed"), "detailed");
});

test("receipt templates reject unsupported values", () => {
  assert.equal(resolveReceiptTemplate("landscape"), null);
  assert.equal(resolveReceiptTemplate("<script>"), null);
});

test("receipt date and time use the requested time zone and configured formats", () => {
  const value = formatReceiptDateTime("2026-12-31T23:30:00.000Z", { dateFormat: "YYYY-MM-DD", timeFormat: "24" }, "Asia/Colombo");
  assert.deepEqual(value, { dateText: "2027-01-01", timeText: "05:00" });
  assert.deepEqual(
    formatReceiptDateTime("2026-12-31T23:30:00.000Z", { dateFormat: "DD/MM/YYYY", timeFormat: "12" }, "America/Los_Angeles"),
    { dateText: "31/12/2026", timeText: "03:30 PM" }
  );
  assert.equal(isValidReceiptTimeZone("Asia/Colombo"), true);
  assert.equal(isValidReceiptTimeZone("Not/A_Timezone"), false);
});

test("receipt endpoint generates each template and rejects an invalid time zone", async (t) => {
  const url = await startReceiptServer(t);
  await withReceiptStore(makeSale(), async () => {
    for (const template of ["modern", "compact", "detailed"]) {
      const response = await fetch(`${url}?template=${template}&timeZone=Asia%2FColombo`);
      const pdf = Buffer.from(await response.arrayBuffer());
      assert.equal(response.status, 200);
      assert.match(response.headers.get("content-type"), /application\/pdf/);
      assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
    }

    const invalidResponse = await fetch(`${url}?timeZone=Not%2FA_Timezone`);
    assert.equal(invalidResponse.status, 400);
    assert.match((await invalidResponse.json()).message, /time zone/i);
  });
});

test("long receipts continue onto additional PDF pages", async (t) => {
  const url = await startReceiptServer(t);
  const items = Array.from({ length: 120 }, (_, index) => ({
    name: `Long receipt item ${index + 1}`,
    price: 4.25,
    quantity: 1,
    subtotal: 4.25,
    lineDiscount: 0,
  }));

  await withReceiptStore(makeSale(items), async () => {
    const response = await fetch(`${url}?template=detailed&timeZone=UTC`);
    const pdf = Buffer.from(await response.arrayBuffer()).toString("latin1");
    assert.equal(response.status, 200);
    assert.ok((pdf.match(/\/Type\s*\/Page\b/g) || []).length > 1);
  });
});