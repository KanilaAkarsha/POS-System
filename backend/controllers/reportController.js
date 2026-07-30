import Sale from "../models/Sale.js";
import Product from "../models/Product.js";

// GET /api/reports/summary?from=&to=
export const getSummary = async (req, res) => {
  const { from, to } = req.query;
  const match = { status: "completed" };
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from);
    if (to) match.createdAt.$lte = new Date(to);
  }

  const [summary] = await Sale.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        totalRevenue: { $sum: "$total" },
        totalSales: { $sum: 1 },
        totalItemsSold: { $sum: { $sum: "$items.quantity" } },
        avgSaleValue: { $avg: "$total" },
      },
    },
  ]);

  res.json(
    summary || { totalRevenue: 0, totalSales: 0, totalItemsSold: 0, avgSaleValue: 0 }
  );
};

// GET /api/reports/sales-by-day?from=&to=
export const getSalesByDay = async (req, res) => {
  const { from, to } = req.query;
  const match = { status: "completed" };
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from);
    if (to) match.createdAt.$lte = new Date(to);
  }

  const data = await Sale.aggregate([
    { $match: match },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
        revenue: { $sum: "$total" },
        sales: { $sum: 1 },
      },
    },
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

// GET /api/reports/low-stock
export const getLowStock = async (req, res) => {
  const products = await Product.find({ active: true });
  const low = products.filter((p) => p.stock <= p.lowStockThreshold);
  res.json(low);
};
