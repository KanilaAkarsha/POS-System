import mongoose from "mongoose";
import Sale from "../models/Sale.js";
import Product from "../models/Product.js";
import Customer from "../models/Customer.js";
import ShopSettings from "../models/ShopSettings.js";
import { generateReceiptPDF } from "../utils/receipt.js";
import { validateSalePaymentMethods } from "../utils/paymentMethods.js";
import { resolveReceiptTemplate } from "../utils/receiptTemplate.js";
import { isValidReceiptTimeZone } from "../utils/receiptDateTime.js";

// 1 loyalty point earned per Rs. 100 spent; 1 point redeemable for Rs. 1 off
const POINTS_EARN_RATE = 100;
const POINT_VALUE = 1;

const genReceiptNo = () => {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(
    d.getDate()
  ).padStart(2, "0")}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `RCPT-${stamp}-${rand}`;
};

// POST /api/sales
// body: { items: [{ productId, quantity }], discount, payments: [{method, amount}], customerName }
// (legacy) body may instead pass paymentMethod + amountPaid for a single-method payment
// Per-item discount is NOT accepted from the client — it's read from each
// Product's own discountType/discountValue (admin-managed), so a cashier
// can never grant a discount that wasn't configured on the product itself.
export const createSale = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    const {
      items,
      couponCode = "",
      paymentMethod,
      amountPaid,
      payments: rawPayments,
      customerName,
      customerId,
      redeemPoints = 0,
    } = req.body;

    if (!items || items.length === 0) {
      throw new Error("No items in sale");
    }
    const shopSettings = await ShopSettings.findOne({ key: "store" }).session(session);
    const enabledPaymentMethods = shopSettings?.paymentMethods?.length ? shopSettings.paymentMethods : ["cash", "card", "other"];

    // Normalize into a payments array. Accept either the new split `payments`
    // array or the legacy single paymentMethod/amountPaid pair.
    let payments = rawPayments;
    if (!payments || payments.length === 0) {
      payments = [{ method: paymentMethod || "cash", amount: Number(amountPaid || 0) }];
    }
    payments = payments
      .filter((p) => Number(p.amount) > 0)
      .map((p) => ({ method: p.method, amount: Number(p.amount) }));
    if (payments.length === 0) throw new Error("At least one payment is required");
    const paymentMethodError = validateSalePaymentMethods(payments, enabledPaymentMethods);
    if (paymentMethodError) throw new Error(paymentMethodError);

    const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
    const resolvedPaymentMethod = payments.length > 1 ? "split" : payments[0].method;

    let customer = null;
    if (customerId) {
      customer = await Customer.findById(customerId).session(session);
      if (!customer) throw new Error("Customer not found");
      if (redeemPoints > customer.loyaltyPoints) {
        throw new Error("Not enough loyalty points");
      }
    } else if (redeemPoints > 0) {
      throw new Error("Select a customer to redeem points");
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

      const lineBase = product.price * line.quantity;
      const discountType = product.discountType === "percent" ? "percent" : "amount";
      const discountValue = Math.max(0, Number(product.discountValue) || 0);
      const lineDiscount =
        discountType === "percent"
          ? Math.min(lineBase, lineBase * (discountValue / 100))
          : Math.min(lineBase, discountValue * line.quantity);
      const itemSubtotal = lineBase - lineDiscount;

      subtotal += itemSubtotal;
      saleItems.push({
        product: product._id,
        name: product.name,
        price: product.price,
        cost: product.cost || 0,
        quantity: line.quantity,
        discountType,
        discountValue,
        lineDiscount,
        subtotal: itemSubtotal,
      });
    }

    let couponDiscount = 0;
    const normalizedCoupon = String(couponCode || "").trim().toUpperCase();
    if (normalizedCoupon) {
      if (!shopSettings?.allowDiscounts) throw new Error("Discounts are disabled for this store");
      if (!shopSettings?.couponCode || normalizedCoupon !== shopSettings.couponCode.toUpperCase()) throw new Error("Coupon code is invalid");
      couponDiscount = shopSettings.couponDiscountType === "amount"
        ? Math.min(subtotal, Number(shopSettings.couponDiscountValue || 0))
        : Math.min(subtotal, subtotal * Number(shopSettings.couponDiscountValue || 0) / 100);
    }
    const defaultDiscount = !normalizedCoupon && shopSettings?.allowDiscounts
      ? Math.min(subtotal, subtotal * Number(shopSettings.defaultDiscount || 0) / 100)
      : 0;
    const pointsDiscount = redeemPoints * POINT_VALUE;
    const discountTotal = Math.min(subtotal, couponDiscount + defaultDiscount + pointsDiscount);
    const taxRate = Number(shopSettings?.taxRate || 0);
    const taxableSubtotal = Math.max(0, subtotal - discountTotal);
    const taxAmount = Math.round(taxableSubtotal * taxRate) / 100;
    const total = taxableSubtotal + taxAmount;
    if (totalPaid < total) throw new Error("Amount paid is less than total");

    const pointsEarned = customer ? Math.floor(total / POINTS_EARN_RATE) : 0;

    const sale = await Sale.create(
      [
        {
          receiptNo: genReceiptNo(),
          items: saleItems,
          subtotal,
          discount: discountTotal,
          couponCode: normalizedCoupon,
          taxRate,
          taxAmount,
          currencyCode: shopSettings?.currencyCode || "LKR",
          currencySymbol: shopSettings?.currencySymbol || "Rs.",
          total,
          paymentMethod: resolvedPaymentMethod,
          payments,
          amountPaid: totalPaid,
          change: totalPaid - total,
          cashier: req.user._id,
          customer: customer?._id,
          customerName: customer?.name || customerName || "Walk-in",
          pointsEarned,
          pointsRedeemed: redeemPoints,
        },
      ],
      { session }
    );

    if (customer) {
      customer.loyaltyPoints = customer.loyaltyPoints - redeemPoints + pointsEarned;
      customer.totalSpent += total;
      customer.visits += 1;
      await customer.save({ session });
    }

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
  const timeZone = req.query.timeZone;
  if (!isValidReceiptTimeZone(timeZone)) {
    return res.status(400).json({ message: "Unsupported receipt time zone." });
  }
  const sale = await Sale.findById(req.params.id)
    .populate("cashier", "name")
    .populate("customer", "name phone email loyaltyPoints");
  if (!sale) return res.status(404).json({ message: "Sale not found" });
  const shopSettings = await ShopSettings.findOne({ key: "store" }).select("+receiptLogoData +receiptLogoMimeType");
  const template = resolveReceiptTemplate(req.query.template, shopSettings?.receiptTemplate || "modern");
  if (!template) return res.status(400).json({ message: "Unsupported receipt template." });
  generateReceiptPDF(sale, res, { ...shopSettings?.toObject?.(), receiptTemplate: template, timeZone });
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

    if (sale.customer) {
      const customer = await Customer.findById(sale.customer).session(session);
      if (customer) {
        // undo points earned, refund points redeemed, reverse spend
        customer.loyaltyPoints = Math.max(
          0,
          customer.loyaltyPoints - sale.pointsEarned + sale.pointsRedeemed
        );
        customer.totalSpent = Math.max(0, customer.totalSpent - sale.total);
        await customer.save({ session });
      }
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
