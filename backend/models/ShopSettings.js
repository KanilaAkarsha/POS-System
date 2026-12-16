import mongoose from "mongoose";
import { DEFAULT_PAYMENT_METHODS, validatePaymentMethodList } from "../utils/paymentMethods.js";

const shopSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: "store", unique: true },
    companyName: { type: String, default: "KA POS", trim: true },
    address: { type: String, default: "", trim: true },
    phone: { type: String, default: "", trim: true },
    email: { type: String, default: "", trim: true },
    website: { type: String, default: "", trim: true },
    taxId: { type: String, default: "", trim: true },
    additionalDetails: { type: String, default: "", trim: true },
    billFooter: { type: String, default: "Thank you for shopping with us!", trim: true },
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
    couponCode: { type: String, default: "", trim: true, uppercase: true },
    couponDiscountType: { type: String, enum: ["percent", "amount"], default: "percent" },
    couponDiscountValue: { type: Number, default: 0, min: 0 },
    currencyCode: { type: String, default: "LKR", trim: true },
    currencySymbol: { type: String, default: "Rs.", trim: true },
    language: { type: String, default: "English" },
    dateFormat: { type: String, default: "MMM D, YYYY" },
    timeFormat: { type: String, enum: ["12", "24"], default: "12" },
    printReceipt: { type: Boolean, default: true },
    autoPrint: { type: Boolean, default: false },
    receiptTemplate: { type: String, enum: ["modern", "compact", "detailed"], default: "modern" },
  },
  { timestamps: true }
);

export default mongoose.model("ShopSettings", shopSettingsSchema);
