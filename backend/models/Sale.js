import mongoose from "mongoose";

const saleItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    name: String,
    price: Number,
    cost: { type: Number, default: 0 }, // product cost at time of sale, for net profit reporting
    quantity: { type: Number, required: true, min: 1 },
    discountType: { type: String, enum: ["amount", "percent"], default: "amount" },
    discountValue: { type: Number, default: 0, min: 0 },
    lineDiscount: { type: Number, default: 0 }, // resolved discount amount for this line
    subtotal: Number, // (price * quantity) - lineDiscount
  },
  { _id: false }
);

const paymentLineSchema = new mongoose.Schema(
  {
    method: { type: String, enum: ["cash", "card", "other"], required: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const saleSchema = new mongoose.Schema(
  {
    receiptNo: { type: String, required: true, unique: true },
    items: [saleItemSchema],
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    couponCode: { type: String, default: "" },
    taxRate: { type: Number, default: 0 },
    taxAmount: { type: Number, default: 0 },
    currencyCode: { type: String, default: "LKR" },
    currencySymbol: { type: String, default: "Rs." },
    total: { type: Number, required: true },
    paymentMethod: { type: String, enum: ["cash", "card", "other", "split"], default: "cash" },
    payments: [paymentLineSchema],
    amountPaid: { type: Number, required: true },
    change: { type: Number, default: 0 },
    cashier: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "Customer" },
    customerName: { type: String, default: "Walk-in" },
    pointsEarned: { type: Number, default: 0 },
    pointsRedeemed: { type: Number, default: 0 },
    status: { type: String, enum: ["completed", "refunded"], default: "completed" },
  },
  { timestamps: true }
);

export default mongoose.model("Sale", saleSchema);
