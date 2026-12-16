import Sale from "../models/Sale.js";
import Product from "../models/Product.js";
import Shift from "../models/Shift.js";

// Reusable aggregation snippet: sums (item.cost * item.quantity) across the
// items array of each sale, so we can report Net Value (revenue - cost of
// goods sold) alongside plain revenue.
const itemCostSum = {
  $sum: {
    $map: {
      input: "$items",
      as: "it",
      in: { $multiply: [{ $ifNull: ["$$it.cost", 0] }, "$$it.quantity"] },
    },
  },
};

const buildDateMatch = (from, to, extra = {}) => {
  const match = { status: "completed", ...extra };
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from);
    if (to) match.createdAt.$lte = new Date(to);
  }
  return match;
};

const resolveTimeZone = (value) => {
  if (!value) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return value;
  } catch {
    return "UTC";
  }
};

const emptySummary = { totalRevenue: 0, totalCost: 0, netValue: 0, totalSales: 0, totalItemsSold: 0, avgSaleValue: 0 };

const aggregateSummary = async (match) => {
  const [summary] = await Sale.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        totalRevenue: { $sum: "$total" },
        totalCost: { $sum: itemCostSum },
        totalSales: { $sum: 1 },
        totalItemsSold: { $sum: { $sum: "$items.quantity" } },
        avgSaleValue: { $avg: "$total" },
      },
    },
  ]);
  if (!summary) return emptySummary;
  return { ...summary, netValue: summary.totalRevenue - summary.totalCost };
};

const aggregateByDay = (match, timeZone) => Sale.aggregate([
  { $match: match },
  { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: timeZone } }, revenue: { $sum: "$total" }, cost: { $sum: itemCostSum }, sales: { $sum: 1 } } },
  { $addFields: { netValue: { $subtract: ["$revenue", "$cost"] } } },
  { $sort: { _id: 1 } },
]);

const aggregateByMonth = (match, timeZone) => Sale.aggregate([
  { $match: match },
  { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: timeZone } }, revenue: { $sum: "$total" }, cost: { $sum: itemCostSum }, sales: { $sum: 1 } } },
  { $addFields: { netValue: { $subtract: ["$revenue", "$cost"] } } },
  { $sort: { _id: 1 } },
]);

const aggregateTopProducts = (match, limit = 10) => Sale.aggregate([
  { $match: match },
  { $unwind: "$items" },
  { $group: { _id: "$items.product", name: { $first: "$items.name" }, quantitySold: { $sum: "$items.quantity" }, revenue: { $sum: "$items.subtotal" } } },
  { $sort: { quantitySold: -1 } },
  { $limit: limit },
]);

const aggregateByCategory = (match) => Sale.aggregate([
  { $match: match },
  { $unwind: "$items" },
  { $lookup: { from: "products", localField: "items.product", foreignField: "_id", as: "product" } },
  { $unwind: { path: "$product", preserveNullAndEmptyArrays: true } },
  { $group: { _id: { $ifNull: ["$product.category", "Other"] }, revenue: { $sum: "$items.subtotal" }, quantity: { $sum: "$items.quantity" } } },
  { $sort: { revenue: -1 } },
]);

// GET /api/reports/summary?from=&to=
export const getSummary = async (req, res) => {
  const { from, to } = req.query;
  const match = buildDateMatch(from, to);
  res.json(await aggregateSummary(match));
};

// GET /api/reports/sales-by-day?from=&to=
// Daily breakdown: revenue, cost, net value, and sale count per calendar day.
export const getSalesByDay = async (req, res) => {
  const { from, to } = req.query;
  res.json(await aggregateByDay(buildDateMatch(from, to), resolveTimeZone(req.query.timeZone)));
};

// GET /api/reports/sales-by-month?from=&to=
// Monthly breakdown: revenue, cost, net value, and sale count per calendar month.
export const getSalesByMonth = async (req, res) => {
  const { from, to } = req.query;
  res.json(await aggregateByMonth(buildDateMatch(from, to), resolveTimeZone(req.query.timeZone)));
};

// GET /api/reports/top-products?limit=10
export const getTopProducts = async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
  res.json(await aggregateTopProducts(buildDateMatch(req.query.from, req.query.to), limit));
};

// GET /api/reports/sales-by-category
export const getSalesByCategory = async (req, res) => {
  res.json(await aggregateByCategory(buildDateMatch(req.query.from, req.query.to)));
};

export const getCurrentShiftReport = async (req, res) => {
  const timeZone = resolveTimeZone(req.query.timeZone);
  const shift = await Shift.findOne({ cashier: req.user._id, closedAt: null }).sort({ openedAt: -1 });
  if (!shift) {
    return res.json({ shift: null, summary: emptySummary, byDay: [], byMonth: [], byCategory: [], topProducts: [], recentSales: [] });
  }

  const match = buildDateMatch(shift.openedAt.toISOString(), null, { cashier: req.user._id });
  const [summary, byDay, byMonth, byCategory, topProducts, recentSales] = await Promise.all([
    aggregateSummary(match),
    aggregateByDay(match, timeZone),
    aggregateByMonth(match, timeZone),
    aggregateByCategory(match),
    aggregateTopProducts(match, 5),
    Sale.find(match).populate("cashier", "name").sort({ createdAt: -1 }).limit(5),
  ]);
  res.json({ shift, summary, byDay, byMonth, byCategory, topProducts, recentSales });
};

// GET /api/reports/low-stock
export const getLowStock = async (req, res) => {
  const products = await Product.find({ active: true });
  const low = products.filter((p) => p.stock <= p.lowStockThreshold);
  res.json(low);
};
