import Supplier from "../models/Supplier.js";
import StockIntake from "../models/StockIntake.js";

// GET /api/suppliers?search=
export const getSuppliers = async (req, res) => {
  const { search } = req.query;
  const filter = { active: true };
  if (search) filter.$text = { $search: search };
  const suppliers = await Supplier.find(filter).sort({ name: 1 });
  res.json(suppliers);
};

export const getSupplier = async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) return res.status(404).json({ message: "Supplier not found" });
  res.json(supplier);
};

// GET /api/suppliers/:id/intakes - everything this supplier has ever provided
export const getSupplierIntakes = async (req, res) => {
  const intakes = await StockIntake.find({ supplier: req.params.id })
    .populate("receivedBy", "name")
    .sort({ createdAt: -1 });
  res.json(intakes);
};

export const createSupplier = async (req, res) => {
  try {
    const { name, phone, email, address, notes } = req.body;
    const supplier = await Supplier.create({ name, phone, email, address, notes });
    res.status(201).json(supplier);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

export const updateSupplier = async (req, res) => {
  try {
    const { name, phone, email, address, notes } = req.body;
    const supplier = await Supplier.findByIdAndUpdate(
      req.params.id,
      { name, phone, email, address, notes },
      { new: true, runValidators: true }
    );
    if (!supplier) return res.status(404).json({ message: "Supplier not found" });
    res.json(supplier);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

export const deleteSupplier = async (req, res) => {
  const supplier = await Supplier.findByIdAndUpdate(
    req.params.id,
    { active: false },
    { new: true }
  );
  if (!supplier) return res.status(404).json({ message: "Supplier not found" });
  res.json({ message: "Supplier deactivated" });
};
