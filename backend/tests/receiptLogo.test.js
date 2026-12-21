import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";
import { once } from "node:events";
import { test } from "node:test";
import ShopSettings from "../models/ShopSettings.js";
import User from "../models/User.js";
import shopSettingsRoutes from "../routes/shopSettingsRoutes.js";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEUlEQVR4nGMQ6YkS6YligFAAGk4D6VntWvIAAAAASUVORK5CYII=",
  "base64"
);

const withLogoStore = async (callback) => {
  const originalFindOne = ShopSettings.findOne;
  const originalFindOneAndUpdate = ShopSettings.findOneAndUpdate;
  const originalUserFindById = User.findById;
  const originalSecret = process.env.JWT_SECRET;
  const secret = "receipt-logo-tests-secret-that-is-long-enough";
  let settings = { key: "store", companyName: "Logo Shop", receiptLogoRevision: 0 };
  let failWrites = false;
  process.env.JWT_SECRET = secret;

  ShopSettings.findOne = () => ({
    select: async () => settings,
    then(resolve, reject) {
      return Promise.resolve(settings).then(resolve, reject);
    },
  });
  ShopSettings.findOneAndUpdate = async (_filter, update) => {
    if (failWrites) throw new Error("database unavailable");
    settings = { ...settings, ...(update.$set || {}) };
    for (const field of Object.keys(update.$unset || {})) delete settings[field];
    for (const [field, amount] of Object.entries(update.$inc || {})) settings[field] = (settings[field] || 0) + amount;
    return settings;
  };
  User.findById = (id) => ({
    select: async () => ({ _id: id, role: id === "cashier" ? "cashier" : "admin", active: true }),
  });

  try {
    await callback({
      getSettings: () => settings,
      setFailWrites: (value) => { failWrites = value; },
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

const startLogoServer = async (t) => {
  const app = express();
  app.use(express.json());
  app.use("/shop-settings", shopSettingsRoutes);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}/shop-settings`;
};

const uploadLogo = (url, token, image, name = "business.png", mime = "image/png") => {
  const form = new FormData();
  form.append("logo", new Blob([image], { type: mime }), name);
  return fetch(`${url}/logo`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
};

test("receipt logo upload, replacement, retrieval, and removal are admin-only and revisioned", async (t) => {
  const url = await startLogoServer(t);
  await withLogoStore(async ({ getSettings, token }) => {
    assert.equal((await uploadLogo(url, "", png)).status, 401);
    assert.equal((await uploadLogo(url, token("cashier"), png)).status, 403);

    const upload = await uploadLogo(url, token(), png);
    assert.equal(upload.status, 200);
    assert.deepEqual(await upload.json(), { receiptLogoRevision: 1 });
    assert.deepEqual(getSettings().receiptLogoData, png);
    assert.equal(getSettings().receiptLogoMimeType, "image/png");

    const logo = await fetch(`${url}/logo`, { headers: { Authorization: `Bearer ${token("cashier")}` } });
    assert.equal(logo.status, 200);
    assert.equal(logo.headers.get("content-type"), "image/png");
    assert.deepEqual(Buffer.from(await logo.arrayBuffer()), png);

    const replacement = await uploadLogo(url, token(), png, "replacement.png");
    assert.deepEqual(await replacement.json(), { receiptLogoRevision: 2 });

    const removal = await fetch(`${url}/logo`, { method: "DELETE", headers: { Authorization: `Bearer ${token()}` } });
    assert.equal(removal.status, 200);
    assert.deepEqual(await removal.json(), { receiptLogoRevision: 3 });
    assert.equal(getSettings().receiptLogoData, undefined);
    assert.equal((await fetch(`${url}/logo`, { headers: { Authorization: `Bearer ${token()}` } })).status, 404);
  });
});

test("receipt logo rejects invalid or oversized image data without replacing the saved logo", async (t) => {
  const url = await startLogoServer(t);
  await withLogoStore(async ({ getSettings, token }) => {
    assert.equal((await uploadLogo(url, token(), png)).status, 200);
    const previousLogo = getSettings().receiptLogoData;

    const invalid = await uploadLogo(url, token(), Buffer.from("not an image"), "logo.png", "image/png");
    assert.equal(invalid.status, 400);
    assert.deepEqual(getSettings().receiptLogoData, previousLogo);

    const oversized = await uploadLogo(url, token(), Buffer.alloc(2 * 1024 * 1024 + 1), "large.png");
    assert.equal(oversized.status, 413);
    assert.deepEqual(getSettings().receiptLogoData, previousLogo);
  });
});

test("receipt logo remains unchanged when persistence fails", async (t) => {
  const url = await startLogoServer(t);
  await withLogoStore(async ({ getSettings, setFailWrites, token }) => {
    assert.equal((await uploadLogo(url, token(), png)).status, 200);
    const previousLogo = getSettings().receiptLogoData;
    setFailWrites(true);

    const replacement = await uploadLogo(url, token(), Buffer.from(png), "replacement.png");
    assert.equal(replacement.status, 500);
    assert.deepEqual(getSettings().receiptLogoData, previousLogo);
  });
});
