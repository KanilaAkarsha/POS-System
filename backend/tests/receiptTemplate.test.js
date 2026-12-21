import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";
import { inflateSync } from "node:zlib";
import { once } from "node:events";
import { test } from "node:test";
import { getReceiptPDF } from "../controllers/saleController.js";
import Sale from "../models/Sale.js";
import ShopSettings from "../models/ShopSettings.js";
import User from "../models/User.js";
import shopSettingsRoutes from "../routes/shopSettingsRoutes.js";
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

const startReceiptPreviewServer = async (t) => {
  const app = express();
  app.use(express.json());
  app.use("/shop-settings", shopSettingsRoutes);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}/shop-settings/receipt-preview`;
};

const withReceiptPreviewStore = async (callback) => {
  const originalFindOne = ShopSettings.findOne;
  const originalFindOneAndUpdate = ShopSettings.findOneAndUpdate;
  const originalUserFindById = User.findById;
  const originalSecret = process.env.JWT_SECRET;
  const secret = "receipt-preview-tests-secret-that-is-long-enough";
  const savedSettings = {
    companyName: "Preview Shop",
    address: "1 Main Street",
    currencyCode: "LKR",
    currencySymbol: "Rs.",
    dateFormat: "MMM D, YYYY",
    timeFormat: "12",
    receiptTemplate: "modern",
    billFooter: "Thank you",
  };
  let writeCount = 0;
  process.env.JWT_SECRET = secret;
  ShopSettings.findOne = () => ({
    select: async () => ({ ...savedSettings }),
    then: (resolve, reject) => Promise.resolve({ ...savedSettings }).then(resolve, reject),
  });
  ShopSettings.findOneAndUpdate = async () => {
    writeCount += 1;
    throw new Error("Receipt previews must not persist settings");
  };
  User.findById = (id) => ({
    select: async () => ({ _id: id, role: id === "cashier" ? "cashier" : "admin", active: true }),
  });

  try {
    await callback({
      savedSettings,
      getWriteCount: () => writeCount,
      token: (id = "admin") => jwt.sign({ id }, secret),
    });
  } finally {
    ShopSettings.findOne = originalFindOne;
    ShopSettings.findOneAndUpdate = originalFindOneAndUpdate;
    User.findById = originalUserFindById;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  }
};

const postReceiptPreview = (url, token, settings) => fetch(url, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(settings),
});

const extractPdfText = (pdf) => {
  const source = pdf.toString("latin1");
  const textStreams = [];
  const streamHeader = /stream\r?\n/g;
  let match;
  while ((match = streamHeader.exec(source))) {
    const objectStart = source.lastIndexOf(" obj", match.index);
    const declaredLength = Number(source.slice(objectStart, match.index).match(/\/Length\s+(\d+)/)?.[1]);
    if (!declaredLength) continue;
    const dataStart = streamHeader.lastIndex;
    try {
      textStreams.push(inflateSync(Buffer.from(source.slice(dataStart, dataStart + declaredLength), "latin1")).toString("latin1"));
    } catch {
      // Ignore non-compressed streams; PDFKit's page text streams are compressed.
    }
    const streamEnd = source.indexOf("endstream", dataStart + declaredLength);
    streamHeader.lastIndex = streamEnd === -1 ? dataStart + declaredLength : streamEnd + "endstream".length;
  }
  return textStreams.join(" ").replace(/<([\da-f]{2,})>/gi, (_match, hex) => Buffer.from(hex, "hex").toString("latin1"));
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
  ShopSettings.findOne = () => ({
    select: async () => settings,
    then: (resolve, reject) => Promise.resolve(settings).then(resolve, reject),
  });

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

test("each receipt design keeps sale details, payments, change, totals, and refund status", async (t) => {
  const url = await startReceiptServer(t);
  const sale = {
    ...makeSale(),
    payments: [{ method: "cash", amount: 2.25 }, { method: "card", amount: 2 }],
    amountPaid: 5,
    change: 0.75,
    status: "refunded",
  };

  await withReceiptStore(sale, async () => {
    const markers = {
      compact: /SALE RECEIPT/,
      modern: /SALES RECEIPT/,
      detailed: /TAX INVOICE/,
    };
    for (const template of ["compact", "modern", "detailed"]) {
      const response = await fetch(`${url}?template=${template}&timeZone=UTC`);
      const pdf = Buffer.from(await response.arrayBuffer());
      const text = extractPdfText(pdf);
      assert.equal(response.status, 200);
      assert.match(text, markers[template]);
      assert.match(text, /Boundary Item/);
      assert.match(text, /Rs\.\s*4\.25/);
      assert.match(text, /CASH/);
      assert.match(text, /CARD/);
      assert.match(text, template === "compact" ? /Balance/ : /Change/);
      assert.match(text, /REFUNDED/);
      assert.match(text, /RCPT-TEST/);
    }
  });
});

test("receipt preview requires an admin and generates each draft template without saving preferences", async (t) => {
  const url = await startReceiptPreviewServer(t);
  await withReceiptPreviewStore(async ({ savedSettings, getWriteCount, token }) => {
    const unauthenticated = await fetch(url, { method: "POST", body: "{}" });
    assert.equal(unauthenticated.status, 401);
    const cashierResponse = await postReceiptPreview(url, token("cashier"), { receiptTemplate: "compact" });
    assert.equal(cashierResponse.status, 403);

    const pdfs = [];
    for (const receiptTemplate of ["modern", "compact", "detailed"]) {
      const response = await postReceiptPreview(url, token(), {
        currencyCode: "USD",
        currencySymbol: "USD",
        dateFormat: "YYYY-MM-DD",
        timeFormat: "24",
        receiptTemplate,
        timeZone: "Asia/Colombo",
      });
      const pdf = Buffer.from(await response.arrayBuffer());
      assert.equal(response.status, 200);
      assert.match(response.headers.get("content-type"), /application\/pdf/);
      assert.match(response.headers.get("content-disposition"), /receipt-SAMPLE\.pdf/);
      assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
      assert.ok(pdf.length > 500);
      const text = extractPdfText(pdf);
      assert.match(text, /USD 100\.00/);
      assert.match(text, /\d{4}-\d{2}-\d{2} \d{2}:\d{2}/);
      pdfs.push(pdf);
    }

    savedSettings.receiptLogoData = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEUlEQVR4nGMQ6YkS6YligFAAGk4D6VntWvIAAAAASUVORK5CYII=",
      "base64"
    );
    for (const receiptTemplate of ["modern", "sinhala"]) {
      const response = await postReceiptPreview(url, token(), { receiptTemplate, timeZone: "Asia/Colombo" });
      const pdf = Buffer.from(await response.arrayBuffer());
      assert.equal(response.status, 200);
      assert.equal(pdf.toString("latin1").includes("/Subtype /Image"), true, `${receiptTemplate} preview should embed the saved logo`);
    }
    delete savedSettings.receiptLogoData;

    assert.notDeepEqual(pdfs[0], pdfs[1]);
    assert.notDeepEqual(pdfs[1], pdfs[2]);
    assert.deepEqual(savedSettings, {
      companyName: "Preview Shop",
      address: "1 Main Street",
      currencyCode: "LKR",
      currencySymbol: "Rs.",
      dateFormat: "MMM D, YYYY",
      timeFormat: "12",
      receiptTemplate: "modern",
      billFooter: "Thank you",
    });
    assert.equal(getWriteCount(), 0);
  });
});

test("receipt preview rejects invalid draft preferences and time zones without writes", async (t) => {
  const url = await startReceiptPreviewServer(t);
  await withReceiptPreviewStore(async ({ getWriteCount, token }) => {
    for (const settings of [
      { receiptTemplate: "landscape" },
      { currencySymbol: "<script>" },
      { dateFormat: "invalid" },
      { receiptTemplate: "modern", timeZone: "Not/A_Timezone" },
      { receiptTemplate: "modern", timeZone: 42 },
    ]) {
      const response = await postReceiptPreview(url, token(), settings);
      assert.equal(response.status, 400);
      assert.ok((await response.json()).message);
    }
    assert.equal(getWriteCount(), 0);
  });
});

test("long receipts retain every item for every design", async (t) => {
  const url = await startReceiptServer(t);
  const items = Array.from({ length: 120 }, (_, index) => ({
    name: `ReceiptItem-${index + 1}`,
    price: 4.25,
    quantity: 1,
    subtotal: 4.25,
    lineDiscount: 0,
  }));

  await withReceiptStore(makeSale(items), async () => {
    for (const template of ["compact", "modern", "detailed"]) {
      const response = await fetch(`${url}?template=${template}&timeZone=UTC`);
      const pdf = Buffer.from(await response.arrayBuffer());
      assert.equal(response.status, 200);
      const pageCount = (pdf.toString("latin1").match(/\/Type\s*\/Page\b/g) || []).length;
      const text = extractPdfText(pdf);
      assert.equal(pageCount, 1, `${template} receipt should stay on one continuous thermal page`);
      const lastItem = [...text.matchAll(/ReceiptItem-(\d+)/g)].at(-1)?.[1] || "none";
      assert.ok(text.includes("ReceiptItem-120"), `${template} receipt should include the last item across all pages; extracted through item ${lastItem}`);
    }
  });
});
