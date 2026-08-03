import mongoose from "mongoose";

const stockIntakeSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    productName: String, // snapshot, in case the product is later renamed/deactivated
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: "Supplier" },
    supplierName: { type: String, default: "Unknown" }, // snapshot for quick display
    quantity: { type: Number, required: true, min: 1 },
    unitCost: { type: Number, default: 0, min: 0 },
    totalCost: { type: Number, default: 0 },
    notes: { type: String },
    receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

export default mongoose.model("StockIntake", stockIntakeSchema);
