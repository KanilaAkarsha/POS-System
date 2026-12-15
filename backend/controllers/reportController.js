import Sale from "../models/Sale.js";
import Product from "../models/Product.js";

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

const buildDateMatch = (from, to) => {
  const match = { status: "completed" };
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from);
    if (to) match.createdAt.$lte = new Date(to);
  }
  return match;
};

// GET /api/reports/summary?from=&to=
export const getSummary = async (req, res) => {
  const { from, to } = req.query;
  const match = buildDateMatch(from, to);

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

  if (!summary) {
    return res.json({
      totalRevenue: 0,
      totalCost: 0,
      netValue: 0,
      totalSales: 0,
      totalItemsSold: 0,
      avgSaleValue: 0,
    });
  }

  res.json({
    ...summary,
    netValue: summary.totalRevenue - summary.totalCost,
  });
};

// GET /api/reports/sales-by-day?from=&to=
// Daily breakdown: revenue, cost, net value, and sale count per calendar day.
export const getSalesByDay = async (req, res) => {
  const { from, to } = req.query;
  const match = buildDateMatch(from, to);

  const data = await Sale.aggregate([
    { $match: match },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
        revenue: { $sum: "$total" },
        cost: { $sum: itemCostSum },
        sales: { $sum: 1 },
      },
    },
    { $addFields: { netValue: { $subtract: ["$revenue", "$cost"] } } },
    { $sort: { _id: 1 } },
  ]);
  res.json(data);
};

// GET /api/reports/sales-by-month?from=&to=
// Monthly breakdown: revenue, cost, net value, and sale count per calendar month.
export const getSalesByMonth = async (req, res) => {
  const { from, to } = req.query;
  const match = buildDateMatch(from, to);

  const data = await Sale.aggregate([
    { $match: match },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
        revenue: { $sum: "$total" },
        cost: { $sum: itemCostSum },
        sales: { $sum: 1 },
      },
    },
    { $addFields: { netValue: { $subtract: ["$revenue", "$cost"] } } },
    { $sort: { _id: 1 } },
  ]);
  res.json(data);
};

// GET /api/reports/top-products?limit=10
export const getTopProducts = async (req, res) => {
  const limit = Number(req.query.limit) || 10;
  const data = await Sale.aggregate([
    { $match: { status: "completed" } },
    { $unwind: "$items" },
    {
      $group: {
        _id: "$items.product",
        name: { $first: "$items.name" },
        quantitySold: { $sum: "$items.quantity" },
        revenue: { $sum: "$items.subtotal" },
      },
    },
    { $sort: { quantitySold: -1 } },
    { $limit: limit },
  ]);
  res.json(data);
};

// GET /api/reports/sales-by-category
export const getSalesByCategory = async (_req, res) => {
  const data = await Sale.aggregate([
    { $match: { status: "completed" } },
    { $unwind: "$items" },
    { $lookup: { from: "products", localField: "items.product", foreignField: "_id", as: "product" } },
    { $unwind: { path: "$product", preserveNullAndEmptyArrays: true } },
    { $group: { _id: { $ifNull: ["$product.category", "Other"] }, revenue: { $sum: "$items.subtotal" }, quantity: { $sum: "$items.quantity" } } },
    { $sort: { revenue: -1 } },
  ]);
  res.json(data);
};

// GET /api/reports/low-stock
export const getLowStock = async (req, res) => {
  const products = await Product.find({ active: true });
  const low = products.filter((p) => p.stock <= p.lowStockThreshold);
  res.json(low);
};
