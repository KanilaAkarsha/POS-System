import mongoose from "mongoose";

const shiftSchema = new mongoose.Schema({
  cashier: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  openedAt: { type: Date, default: Date.now, required: true },
  closedAt: { type: Date, default: null },
  openingCash: { type: Number, default: 0, min: 0 },
  closingCash: { type: Number, default: null, min: 0 },
  expectedCash: { type: Number, default: 0 },
  cashSales: { type: Number, default: 0 },
  totalSales: { type: Number, default: 0 },
  salesCount: { type: Number, default: 0 },
}, { timestamps: true });

shiftSchema.index({ cashier: 1, closedAt: 1 });

export default mongoose.model("Shift", shiftSchema);
