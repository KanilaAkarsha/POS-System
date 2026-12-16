import assert from "node:assert/strict";
import { once } from "node:events";
import fs from "node:fs/promises";
import express from "express";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import Product from "../models/Product.js";
import { deleteImage, uploadImage } from "../controllers/productController.js";
import { uploadProductImageFile } from "../middleware/upload.js";

const uploadDir = path.join(process.cwd(), "uploads", "products");

const startUploadServer = async (t) => {
  const app = express();
  app.post("/products/:id/image", uploadProductImageFile, uploadImage);
  app.delete("/products/:id/image", deleteImage);
  app.use((err, req, res, next) => {
    res.status(500).json({ message: "Server error" });
  });

  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
};

const postImage = async (baseUrl, productId, filename, content = "image data") => {
  const form = new FormData();
  form.append("image", new Blob([content], { type: "image/png" }), filename);
  return fetch(`${baseUrl}/products/${encodeURIComponent(productId)}/image`, { method: "POST", body: form });
};

const withProduct = async (product, callback) => {
  const findById = Product.findById;
  Product.findById = async () => product;
  try {
    await callback();
  } finally {
    Product.findById = findById;
  }
};

const filesForProduct = async (productId) => (await fs.readdir(uploadDir))
  .filter((filename) => filename.startsWith(`${productId}-`));

test("product images upload successfully and replace the old image after saving", async (t) => {
  const baseUrl = await startUploadServer(t);
  const productId = `test-${randomUUID()}`;
  const oldFilename = `previous-${randomUUID()}.jpg`;
  const oldPath = path.join(uploadDir, oldFilename);
  let newPath;
  await fs.writeFile(oldPath, "previous image");
  const product = {
    _id: productId,
    name: "Test product",
    imageUrl: `/uploads/products/${oldFilename}`,
    async save() { return this; },
  };

  try {
    await withProduct(product, async () => {
      const response = await postImage(baseUrl, productId, "product.png");
      const body = await response.json();
      newPath = path.join(process.cwd(), body.imageUrl.replace(/^\//, ""));

      assert.equal(response.status, 200);
      assert.equal(body.imageUrl, product.imageUrl);
      assert.match(body.imageUrl, /^\/uploads\/products\//);
      assert.equal((await fs.stat(newPath)).isFile(), true);
      await assert.rejects(fs.access(oldPath), { code: "ENOENT" });
    });
  } finally {
    if (newPath) await fs.rm(newPath, { force: true });
    await fs.rm(oldPath, { force: true });
  }
});

test("oversized product images return a size validation error without leaving files", async (t) => {
  const baseUrl = await startUploadServer(t);
  const productId = `test-${randomUUID()}`;
  const response = await postImage(baseUrl, productId, "large.png", new Uint8Array(10 * 1024 * 1024 + 1));
  const body = await response.json();

  assert.equal(response.status, 413);
  assert.match(body.message, /10 MB or smaller/i);
  assert.deepEqual(await filesForProduct(productId), []);
});

test("unsupported product image uploads return an actionable validation error", async (t) => {
  const baseUrl = await startUploadServer(t);
  const productId = `test-${randomUUID()}`;
  const response = await postImage(baseUrl, productId, "manual.pdf");
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /only image files/i);
  assert.deepEqual(await filesForProduct(productId), []);
});

test("uploads for missing products remove the newly uploaded file", async (t) => {
  const baseUrl = await startUploadServer(t);
  const productId = `test-${randomUUID()}`;

  await withProduct(null, async () => {
    const response = await postImage(baseUrl, productId, "missing.png");
    const body = await response.json();

    assert.equal(response.status, 404);
    assert.equal(body.message, "Product not found");
    assert.deepEqual(await filesForProduct(productId), []);
  });
});

test("failed product saves keep the old image and remove the replacement", async (t) => {
  const baseUrl = await startUploadServer(t);
  const productId = `test-${randomUUID()}`;
  const oldFilename = `previous-${randomUUID()}.jpg`;
  const oldPath = path.join(uploadDir, oldFilename);
  await fs.writeFile(oldPath, "previous image");
  const product = {
    _id: productId,
    name: "Test product",
    imageUrl: `/uploads/products/${oldFilename}`,
    async save() { throw new Error("Database unavailable"); },
  };

  try {
    await withProduct(product, async () => {
      const response = await postImage(baseUrl, productId, "replacement.png");
      const body = await response.json();

      assert.equal(response.status, 500);
      assert.match(body.message, /could not save product image/i);
      assert.equal((await fs.stat(oldPath)).isFile(), true);
      assert.deepEqual(await filesForProduct(productId), []);
    });
  } finally {
    await fs.rm(oldPath, { force: true });
  }
});

test("upload filenames cannot escape the product image directory through a product ID", async (t) => {
  const baseUrl = await startUploadServer(t);
  const productId = `../outside-${randomUUID()}`;
  let uploadedPath;
  const product = {
    _id: productId,
    name: "Test product",
    imageUrl: null,
    async save() { return this; },
  };

  try {
    await withProduct(product, async () => {
      const response = await postImage(baseUrl, productId, "product.png");
      const body = await response.json();
      uploadedPath = body.imageUrl
        ? path.resolve(process.cwd(), body.imageUrl.replace(/^\//, ""))
        : null;

      assert.equal(response.status, 200);
      assert.match(body.imageUrl, /^\/uploads\/products\//);
      const filename = body.imageUrl.slice("/uploads/products/".length);
      assert.equal(path.basename(filename), filename);
      assert.equal(path.dirname(uploadedPath), uploadDir);
    });
  } finally {
    if (uploadedPath) await fs.rm(uploadedPath, { force: true });
  }
});

test("replacing an image does not remove a file referenced by a traversal URL", async (t) => {
  const baseUrl = await startUploadServer(t);
  const productId = `test-${randomUUID()}`;
  const sentinelPath = path.join(process.cwd(), `image-cleanup-sentinel-${randomUUID()}.txt`);
  let uploadedPath;
  await fs.writeFile(sentinelPath, "keep this unrelated file");
  const product = {
    _id: productId,
    name: "Test product",
    imageUrl: `/uploads/products/../../${path.basename(sentinelPath)}`,
    async save() { return this; },
  };

  try {
    await withProduct(product, async () => {
      const response = await postImage(baseUrl, productId, "replacement.png");
      const body = await response.json();
      uploadedPath = path.resolve(process.cwd(), body.imageUrl.replace(/^\//, ""));

      assert.equal(response.status, 200);
      assert.equal((await fs.readFile(sentinelPath, "utf8")), "keep this unrelated file");
      assert.equal(path.dirname(uploadedPath), uploadDir);
    });
  } finally {
    if (uploadedPath) await fs.rm(uploadedPath, { force: true });
    await fs.rm(sentinelPath, { force: true });
  }
});

test("deleting an image leaves files outside the product image directory untouched", async (t) => {
  const baseUrl = await startUploadServer(t);
  const productId = `test-${randomUUID()}`;
  const sentinelPath = path.join(process.cwd(), `image-delete-sentinel-${randomUUID()}.txt`);
  await fs.writeFile(sentinelPath, "keep this unrelated file");
  const product = {
    _id: productId,
    name: "Test product",
    imageUrl: `/uploads/products/../../${path.basename(sentinelPath)}`,
    async save() { return this; },
  };

  try {
    await withProduct(product, async () => {
      const response = await fetch(`${baseUrl}/products/${productId}/image`, { method: "DELETE" });
      const body = await response.json();

      assert.equal(response.status, 200);
      assert.equal(body.imageUrl, null);
      assert.equal((await fs.readFile(sentinelPath, "utf8")), "keep this unrelated file");
    });
  } finally {
    await fs.rm(sentinelPath, { force: true });
  }
});