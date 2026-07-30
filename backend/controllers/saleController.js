import mongoose from "mongoose";
import Sale from "../models/Sale.js";
import Product from "../models/Product.js";
import { generateReceiptPDF } from "../utils/receipt.js";

const genReceiptNo = () => {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(
    d.getDate()
  ).padStart(2, "0")}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `RCPT-${stamp}-${rand}`;
};

// POST /api/sales
// body: { items: [{ productId, quantity }], discount, tax, paymentMethod, amountPaid, customerName }
export const createSale = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    const { items, discount = 0, tax = 0, paymentMethod = "cash", amountPaid, customerName } =
      req.body;

    if (!items || items.length === 0) {
      throw new Error("No items in sale");
    }

    let subtotal = 0;
    const saleItems = [];

    for (const line of items) {
      const product = await Product.findById(line.productId).session(session);
      if (!product) throw new Error(`Product not found: ${line.productId}`);
      if (product.stock < line.quantity) {
        throw new Error(`Insufficient stock for ${product.name}`);
      }
      product.stock -= line.quantity;
      await product.save({ session });

      const itemSubtotal = product.price * line.quantity;
      subtotal += itemSubtotal;
      saleItems.push({
        product: product._id,
        name: product.name,
        price: product.price,
        quantity: line.quantity,
        subtotal: itemSubtotal,
      });
    }

    const total = Math.max(0, subtotal - discount + tax);
    if (amountPaid < total) throw new Error("Amount paid is less than total");

    const sale = await Sale.create(
      [
        {
          receiptNo: genReceiptNo(),
          items: saleItems,
          subtotal,
          discount,
          tax,
          total,
          paymentMethod,
          amountPaid,
          change: amountPaid - total,
          cashier: req.user._id,
          customerName: customerName || "Walk-in",
        },
      ],
      { session }
    );

    await session.commitTransaction();
    session.endSession();
    res.status(201).json(sale[0]);
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    res.status(400).json({ message: err.message });
  }
};

// GET /api/sales?from=&to=&cashier=
export const getSales = async (req, res) => {
  const { from, to, cashier } = req.query;
  const filter = {};
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);
  }
  if (cashier) filter.cashier = cashier;

  const sales = await Sale.find(filter)
    .populate("cashier", "name")
    .sort({ createdAt: -1 });
  res.json(sales);
};

export const getSale = async (req, res) => {
  const sale = await Sale.findById(req.params.id).populate("cashier", "name");
  if (!sale) return res.status(404).json({ message: "Sale not found" });
  res.json(sale);
};

export const getReceiptPDF = async (req, res) => {
  const sale = await Sale.findById(req.params.id).populate("cashier", "name");
  if (!sale) return res.status(404).json({ message: "Sale not found" });
  generateReceiptPDF(sale, res);
};

// POST /api/sales/:id/refund (admin)
export const refundSale = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    const sale = await Sale.findById(req.params.id).session(session);
    if (!sale) throw new Error("Sale not found");
    if (sale.status === "refunded") throw new Error("Already refunded");

    for (const item of sale.items) {
      await Product.findByIdAndUpdate(
        item.product,
        { $inc: { stock: item.quantity } },
        { session }
      );
    }
    sale.status = "refunded";
    await sale.save({ session });

    await session.commitTransaction();
    session.endSession();
    res.json(sale);
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    res.status(400).json({ message: err.message });
  }
};
