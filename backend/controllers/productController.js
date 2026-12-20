import Product from "../models/Product.js";
import Supplier from "../models/Supplier.js";
import StockIntake from "../models/StockIntake.js";
import { validateStockAdjustment } from "../utils/stockAdjustment.js";
import fs from "fs";
import path from "path";

const productImageDirectory = path.resolve(process.cwd(), "uploads", "products");

const resolveProductImagePath = (imageUrl) => {
  const prefix = "/uploads/products/";
  if (typeof imageUrl !== "string" || !imageUrl.startsWith(prefix)) return null;

  const filename = imageUrl.slice(prefix.length);
  if (!filename || filename.includes("/") || filename.includes("\\") || !/^[A-Za-z0-9._-]+$/.test(filename)) return null;

  const filePath = path.resolve(productImageDirectory, filename);
  return path.dirname(filePath) === productImageDirectory ? filePath : null;
};

const removeProductImage = async (filePath) => {
  if (!filePath) return;
  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") console.error("Could not remove product image file:", error);
  }
};

// GET /api/products?search=&category=&lowStock=true
export const getProducts = async (req, res) => {
  try {
    const { search, category, lowStock } = req.query;
    const filter = { active: true };
    if (category) filter.category = category;
    if (search) filter.$text = { $search: search };

    let products = await Product.find(filter).sort({ name: 1 }).lean();
    if (lowStock === "true") {
      products = products.filter((p) => p.stock <= p.lowStockThreshold);
    }
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/products/barcode/:code
export const getProductByBarcode = async (req, res) => {
  const code = String(req.params.code || "").trim();
  const product = await Product.findOne({ $or: [{ barcode: code }, { sku: code }], active: true });
  if (!product) return res.status(404).json({ message: "No product with this barcode" });
  res.json(product);
};

export const getProduct = async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: "Product not found" });
  res.json(product);
};

export const createProduct = async (req, res) => {
  try {
    const { initialStockIntake, ...productData } = req.body;
    const product = await Product.create(productData);
    if (initialStockIntake && product.stock > 0) {
      try {
        let supplierName = "Unknown";
        if (initialStockIntake.supplierId) {
          const supplier = await Supplier.findById(initialStockIntake.supplierId);
          if (!supplier) throw new Error("Supplier not found");
          supplierName = supplier.name;
        }
        await StockIntake.create({
          product: product._id,
          productName: product.name,
          supplier: initialStockIntake.supplierId || undefined,
          supplierName,
          quantity: product.stock,
          unitCost: product.cost,
          totalCost: product.cost * product.stock,
          notes: initialStockIntake.notes,
          receivedBy: req.user._id,
        });
      } catch (intakeError) {
        await Product.findByIdAndDelete(product._id);
        throw intakeError;
      }
    }
    res.status(201).json(product);
  } catch (err) {
    if (err.code === 11000) {
      const field = Object.keys(err.keyPattern || {})[0] || "field";
      return res.status(400).json({
        message: `A product with this ${field} already exists. If you meant to change its discount or other details, click "Edit" on that product instead of creating a new one.`,
      });
    }
    res.status(400).json({ message: err.message });
  }
};

export const updateProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json(product);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

export const deleteProduct = async (req, res) => {
  const product = await Product.findByIdAndUpdate(
    req.params.id,
    { active: false },
    { new: true }
  );
  if (!product) return res.status(404).json({ message: "Product not found" });
  res.json({ message: "Product deactivated" });
};

// PATCH /api/products/:id/stock
// body: { delta, supplierId, unitCost, notes } - supplierId/unitCost/notes only
// meaningful when delta > 0 (i.e. stock coming IN); a StockIntake record is
// created so there's a permanent log of who supplied stock to the shop.
export const adjustStock = async (req, res) => {
  const { delta, supplierId, unitCost, notes } = req.body;
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: "Product not found" });

  const validation = validateStockAdjustment(delta, product.stock);
  if (!validation.valid) return res.status(400).json({ message: validation.message });
  const numericDelta = validation.quantity;
  const supplier = numericDelta > 0 && supplierId ? await Supplier.findById(supplierId) : null;
  if (numericDelta > 0 && supplierId && !supplier) return res.status(400).json({ message: "Supplier not found." });
  product.stock += numericDelta;
  await product.save();

  if (numericDelta > 0) {
    const supplierName = supplier?.name || "Unknown";
    const cost = Number(unitCost) || 0;
    await StockIntake.create({
      product: product._id,
      productName: product.name,
      supplier: supplierId || undefined,
      supplierName,
      quantity: numericDelta,
      unitCost: cost,
      totalCost: cost * numericDelta,
      notes,
      receivedBy: req.user._id,
    });
  }

  res.json(product);
};

// POST /api/products/:id/image (multipart/form-data, field name "image")
export const uploadImage = async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "No image file provided" });

  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      await removeProductImage(req.file.path);
      return res.status(404).json({ message: "Product not found" });
    }

    const oldImagePath = resolveProductImagePath(product.imageUrl);
    product.imageUrl = `/uploads/products/${req.file.filename}`;
    await product.save();

    if (oldImagePath) await removeProductImage(oldImagePath);
    res.json(product);
  } catch (error) {
    await removeProductImage(req.file.path);
    res.status(500).json({ message: "Could not save product image. Please try again." });
  }
};

// DELETE /api/products/:id/image
export const deleteImage = async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: "Product not found" });

  if (product.imageUrl) {
    const filePath = resolveProductImagePath(product.imageUrl);
    product.imageUrl = null;
    await product.save();
    await removeProductImage(filePath);
  }
  res.json(product);
};
