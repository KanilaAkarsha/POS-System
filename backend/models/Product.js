import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    sku: { type: String, required: true, unique: true },
    barcode: { type: String, unique: true, sparse: true, trim: true },
    batchNumber: { type: String, default: "", trim: true, maxlength: 40 },
    manufacturingDate: { type: Date, default: null },
    expiryDate: { type: Date, default: null },
    netWeight: { type: String, default: "", trim: true, maxlength: 40 },
    imageUrl: { type: String, default: null },
    category: { type: String, default: "General" },
    price: { type: Number, required: true, min: 0 },
    cost: { type: Number, default: 0, min: 0 },
    stock: { type: Number, required: true, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 5 },
    discountType: { type: String, enum: ["amount", "percent"], default: "amount" },
    discountValue: { type: Number, default: 0, min: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

productSchema.index({ name: "text", sku: "text", barcode: "text" });
productSchema.index({ active: 1, name: 1 });

export default mongoose.model("Product", productSchema);
