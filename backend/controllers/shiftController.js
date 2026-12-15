import Shift from "../models/Shift.js";
import Sale from "../models/Sale.js";

const summarize = async (shift) => {
  const sales = await Sale.find({
    cashier: shift.cashier,
    status: "completed",
    createdAt: { $gte: shift.openedAt, ...(shift.closedAt ? { $lte: shift.closedAt } : {}) },
  }).select("total paymentMethod payments change");
  const cashSales = sales.reduce((sum, sale) => {
    if (sale.payments?.length) return sum + Math.max(0, sale.payments.filter((payment) => payment.method === "cash").reduce((amount, payment) => amount + payment.amount, 0) - sale.change);
    return sum + (sale.paymentMethod === "cash" ? sale.total : 0);
  }, 0);
  const totalSales = sales.reduce((sum, sale) => sum + sale.total, 0);
  return { salesCount: sales.length, totalSales, cashSales, expectedCash: shift.openingCash + cashSales };
};

export const getCurrentShift = async (req, res) => {
  const shift = await Shift.findOne({ cashier: req.user._id, closedAt: null }).sort({ openedAt: -1 });
  if (!shift) return res.json(null);
  res.json({ ...shift.toObject(), ...(await summarize(shift)) });
};

export const openShift = async (req, res) => {
  try {
    const existing = await Shift.findOne({ cashier: req.user._id, closedAt: null });
    if (existing) return res.status(409).json({ message: "A shift is already open." });
    const openingCash = Number(req.body.openingCash || 0);
    if (!Number.isFinite(openingCash) || openingCash < 0) return res.status(400).json({ message: "Opening cash must be zero or more." });
    const shift = await Shift.create({ cashier: req.user._id, openingCash });
    res.status(201).json(shift);
  } catch (error) {
    res.status(400).json({ message: error.message || "Could not open the shift." });
  }
};

export const closeShift = async (req, res) => {
  try {
    const shift = await Shift.findOne({ cashier: req.user._id, closedAt: null }).sort({ openedAt: -1 });
    if (!shift) return res.status(404).json({ message: "There is no open shift." });
    const closingCash = Number(req.body.closingCash);
    if (!Number.isFinite(closingCash) || closingCash < 0) return res.status(400).json({ message: "Enter a valid closing cash count." });
    shift.closedAt = new Date();
    shift.closingCash = closingCash;
    Object.assign(shift, await summarize(shift));
    await shift.save();
    res.json(shift);
  } catch (error) {
    res.status(400).json({ message: error.message || "Could not close the shift." });
  }
};
