import Customer from "../models/Customer.js";
import Sale from "../models/Sale.js";

// GET /api/customers?search=
export const getCustomers = async (req, res) => {
  const { search } = req.query;
  const filter = { active: true };
  if (search) filter.$text = { $search: search };
  const customers = await Customer.find(filter).sort({ name: 1 });
  res.json(customers);
};

// GET /api/customers/lookup?phone=
export const lookupByPhone = async (req, res) => {
  const { phone } = req.query;
  if (!phone) return res.status(400).json({ message: "phone is required" });
  const customer = await Customer.findOne({ phone, active: true });
  if (!customer) return res.status(404).json({ message: "Customer not found" });
  res.json(customer);
};

export const getCustomer = async (req, res) => {
  const customer = await Customer.findById(req.params.id);
  if (!customer) return res.status(404).json({ message: "Customer not found" });
  res.json(customer);
};

// GET /api/customers/:id/sales
export const getCustomerSales = async (req, res) => {
  const sales = await Sale.find({ customer: req.params.id })
    .populate("cashier", "name")
    .sort({ createdAt: -1 });
  res.json(sales);
};

export const createCustomer = async (req, res) => {
  try {
    const { name, phone, email } = req.body;
    const exists = await Customer.findOne({ phone });
    if (exists) return res.status(400).json({ message: "Phone number already registered" });
    const customer = await Customer.create({ name, phone, email });
    res.status(201).json(customer);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

export const updateCustomer = async (req, res) => {
  try {
    const { name, phone, email } = req.body;
    const customer = await Customer.findByIdAndUpdate(
      req.params.id,
      { name, phone, email },
      { new: true, runValidators: true }
    );
    if (!customer) return res.status(404).json({ message: "Customer not found" });
    res.json(customer);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

export const deleteCustomer = async (req, res) => {
  const customer = await Customer.findByIdAndUpdate(
    req.params.id,
    { active: false },
    { new: true }
  );
  if (!customer) return res.status(404).json({ message: "Customer not found" });
  res.json({ message: "Customer deactivated" });
};
