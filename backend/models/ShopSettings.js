import mongoose from "mongoose";
import { DEFAULT_PAYMENT_METHODS, validatePaymentMethodList } from "../utils/paymentMethods.js";

const shopSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: "store", unique: true },
    companyName: { type: String, default: "KA POS", required: true, trim: true, minlength: 1, maxlength: 100 },
    address: { type: String, default: "", trim: true, maxlength: 300 },
    phone: { type: String, default: "", trim: true, maxlength: 40 },
    email: { type: String, default: "", trim: true, maxlength: 254, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
    website: { type: String, default: "", trim: true, maxlength: 200 },
    taxId: { type: String, default: "", trim: true, maxlength: 80 },
    additionalDetails: { type: String, default: "", trim: true, maxlength: 500 },
    billFooter: { type: String, default: "Thank you for shopping with us!", trim: true, maxlength: 160 },
    taxRate: { type: Number, default: 0, min: 0, max: 100 },
    defaultDiscount: { type: Number, default: 0, min: 0, max: 100 },
    allowDiscounts: { type: Boolean, default: true },
    paymentMethods: {
      type: [{ type: String, trim: true, minlength: 1, maxlength: 40 }],
      default: DEFAULT_PAYMENT_METHODS,
      validate: {
        validator: (methods) => validatePaymentMethodList(methods).valid,
        message: "Payment methods must be unique, non-empty names and cannot include Split.",
      },
    },
    couponCode: { type: String, default: "", trim: true, uppercase: true, maxlength: 40 },
    couponDiscountType: { type: String, enum: ["percent", "amount"], default: "percent" },
    couponDiscountValue: { type: Number, default: 0, min: 0, max: 1_000_000_000 },
    currencyCode: { type: String, default: "LKR", trim: true, match: /^[A-Z]{3}$/ },
    currencySymbol: { type: String, default: "Rs.", trim: true, maxlength: 12 },
    language: { type: String, enum: ["English"], default: "English" },
    dateFormat: { type: String, enum: ["MMM D, YYYY", "DD/MM/YYYY", "YYYY-MM-DD"], default: "MMM D, YYYY" },
    timeFormat: { type: String, enum: ["12", "24"], default: "12" },
    printReceipt: { type: Boolean, default: true },
    autoPrint: { type: Boolean, default: false },
    receiptTemplate: { type: String, enum: ["modern", "compact", "detailed", "sinhala"], default: "modern" },
    receiptLogoData: { type: Buffer, select: false },
    receiptLogoMimeType: { type: String, select: false },
    receiptLogoRevision: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model("ShopSettings", shopSettingsSchema);
