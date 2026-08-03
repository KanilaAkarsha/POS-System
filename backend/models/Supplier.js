import mongoose from "mongoose";

const supplierSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String },
    address: { type: String },
    notes: { type: String },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

supplierSchema.index({ name: "text", phone: "text" });

export default mongoose.model("Supplier", supplierSchema);
