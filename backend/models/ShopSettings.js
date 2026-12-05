import mongoose from "mongoose";

const shopSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: "store", unique: true },
    companyName: { type: String, default: "My Shop POS", trim: true },
    address: { type: String, default: "", trim: true },
    phone: { type: String, default: "", trim: true },
    email: { type: String, default: "", trim: true },
    website: { type: String, default: "", trim: true },
    taxId: { type: String, default: "", trim: true },
    additionalDetails: { type: String, default: "", trim: true },
    billFooter: { type: String, default: "Thank you for shopping with us!", trim: true },
  },
  { timestamps: true }
);

export default mongoose.model("ShopSettings", shopSettingsSchema);
