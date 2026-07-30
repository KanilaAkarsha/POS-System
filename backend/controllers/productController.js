import Product from "../models/Product.js";

// GET /api/products?search=&category=&lowStock=true
export const getProducts = async (req, res) => {
  try {
    const { search, category, lowStock } = req.query;
    const filter = { active: true };
    if (category) filter.category = category;
    if (search) filter.$text = { $search: search };

    let products = await Product.find(filter).sort({ name: 1 });
    if (lowStock === "true") {
      products = products.filter((p) => p.stock <= p.lowStockThreshold);
    }
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getProduct = async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: "Product not found" });
  res.json(product);
};

export const createProduct = async (req, res) => {
  try {
    const product = await Product.create(req.body);
    res.status(201).json(product);
  } catch (err) {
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

export const adjustStock = async (req, res) => {
  const { delta } = req.body; // positive to add stock, negative to remove
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: "Product not found" });
  product.stock = Math.max(0, product.stock + Number(delta));
  await product.save();
  res.json(product);
};
