import StockIntake from "../models/StockIntake.js";

// GET /api/stock-intakes?supplier=&product=&from=&to=
export const getStockIntakes = async (req, res) => {
  const { supplier, product, from, to } = req.query;
  const filter = {};
  if (supplier) filter.supplier = supplier;
  if (product) filter.product = product;
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);
  }

  const intakes = await StockIntake.find(filter)
    .populate("receivedBy", "name")
    .populate("supplier", "name phone")
    .sort({ createdAt: -1 });
  res.json(intakes);
};

// GET /api/stock-intakes/by-supplier-summary?from=&to=
// Total quantity/cost supplied by each supplier - "who gave how much to the shop"
export const getSupplierSummary = async (req, res) => {
  const { from, to } = req.query;
  const match = {};
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from);
    if (to) match.createdAt.$lte = new Date(to);
  }

  const data = await StockIntake.aggregate([
    { $match: match },
    {
      $group: {
        _id: "$supplier",
        supplierName: { $first: "$supplierName" },
        totalQuantity: { $sum: "$quantity" },
        totalCost: { $sum: "$totalCost" },
        intakeCount: { $sum: 1 },
        lastSuppliedAt: { $max: "$createdAt" },
      },
    },
    { $sort: { totalCost: -1 } },
  ]);
  res.json(data);
};
