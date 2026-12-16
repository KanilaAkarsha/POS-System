import ShopSettings from "../models/ShopSettings.js";
import { validatePaymentMethodList } from "../utils/paymentMethods.js";

export const getShopSettings = async (req, res) => {
  try {
    const settings = await ShopSettings.findOneAndUpdate(
      { key: "store" },
      { $setOnInsert: { key: "store" } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    res.json(settings);
  } catch (error) {
    res.status(500).json({ message: error.message || "Could not load store details." });
  }
};

export const updateShopSettings = async (req, res) => {
  const fields = [
    "companyName",
    "address",
    "phone",
    "email",
    "website",
    "taxId",
    "additionalDetails",
    "billFooter",
    "taxRate", "defaultDiscount", "allowDiscounts", "paymentMethods",
    "couponCode", "couponDiscountType", "couponDiscountValue", "currencyCode", "currencySymbol",
    "language", "dateFormat", "timeFormat", "printReceipt", "autoPrint", "receiptTemplate",
  ];
  const values = {};
  for (const field of fields) {
    if (field === "paymentMethods" && Object.hasOwn(req.body, field)) {
      const validation = validatePaymentMethodList(req.body[field]);
      if (!validation.valid) return res.status(400).json({ message: validation.message });
      values[field] = validation.methods;
    }
    else if (typeof req.body[field] === "string") values[field] = req.body[field].trim();
    else if (["taxRate", "defaultDiscount", "couponDiscountValue"].includes(field) && Number.isFinite(Number(req.body[field]))) values[field] = Number(req.body[field]);
    else if (["allowDiscounts", "printReceipt", "autoPrint"].includes(field) && typeof req.body[field] === "boolean") values[field] = req.body[field];
  }
  if (!values.companyName) {
    return res.status(400).json({ message: "Company name is required." });
  }

  try {
    const settings = await ShopSettings.findOneAndUpdate(
      { key: "store" },
      { $set: values, $setOnInsert: { key: "store" } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    res.json(settings);
  } catch (error) {
    res.status(400).json({ message: error.message || "Could not save store details." });
  }
};
