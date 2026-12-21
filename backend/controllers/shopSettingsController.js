import ShopSettings from "../models/ShopSettings.js";
import { generateReceiptPDF } from "../utils/receipt.js";
import { isValidReceiptTimeZone } from "../utils/receiptDateTime.js";
import { resolveReceiptTemplate } from "../utils/receiptTemplate.js";
import { validateShopSettingsUpdate } from "../utils/shopSettingsValidation.js";
import { validateReceiptLogo } from "../utils/receiptLogo.js";

export const getReceiptLogo = async (req, res) => {
  try {
    const settings = await ShopSettings.findOne({ key: "store" }).select("+receiptLogoData +receiptLogoMimeType");
    if (!settings?.receiptLogoData) return res.status(404).json({ message: "No receipt logo has been uploaded." });
    res.set("Cache-Control", "no-store");
    res.type(settings.receiptLogoMimeType).send(settings.receiptLogoData);
  } catch {
    res.status(500).json({ message: "Could not load the receipt logo." });
  }
};

export const updateReceiptLogo = async (req, res) => {
  const mimeType = validateReceiptLogo(req.file?.buffer);
  if (!mimeType) return res.status(400).json({ message: "Choose a valid PNG or JPEG logo up to 2048 × 2048 pixels." });
  try {
    const settings = await ShopSettings.findOneAndUpdate(
      { key: "store" },
      { $set: { receiptLogoData: req.file.buffer, receiptLogoMimeType: mimeType }, $inc: { receiptLogoRevision: 1 } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    res.json({ receiptLogoRevision: settings.receiptLogoRevision });
  } catch {
    res.status(500).json({ message: "Could not save the receipt logo. Please try again." });
  }
};

export const deleteReceiptLogo = async (req, res) => {
  try {
    const settings = await ShopSettings.findOneAndUpdate(
      { key: "store" },
      { $unset: { receiptLogoData: 1, receiptLogoMimeType: 1 }, $inc: { receiptLogoRevision: 1 } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    res.json({ receiptLogoRevision: settings.receiptLogoRevision });
  } catch {
    res.status(500).json({ message: "Could not remove the receipt logo. Please try again." });
  }
};

export const getShopSettings = async (req, res) => {
  try {
    const existingSettings = await ShopSettings.findOne({ key: "store" });
    if (existingSettings) return res.json(existingSettings);

    const settings = await ShopSettings.findOneAndUpdate(
      { key: "store" },
      { $setOnInsert: { key: "store" } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    res.json(settings);
  } catch (error) {
    if (error.code === 11000) {
      try {
        const settings = await ShopSettings.findOne({ key: "store" });
        if (settings) return res.json(settings);
      } catch {
        // Return the same generic response for all settings read failures.
      }
    }
    res.status(500).json({ message: "Could not load store details. Please try again." });
  }
};

export const updateShopSettings = async (req, res) => {
  try {
    const body = req.body || {};
    let existingSettings = {};
    if (["couponDiscountType", "couponDiscountValue"].some((field) => Object.hasOwn(body, field))) {
      existingSettings = await ShopSettings.findOne({ key: "store" }) || {};
    }
    const validation = validateShopSettingsUpdate(body, existingSettings);
    if (!validation.valid) return res.status(400).json({ message: validation.message });

    const settings = await ShopSettings.findOneAndUpdate(
      { key: "store" },
      { $set: validation.values, $setOnInsert: { key: "store" } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    res.json(settings);
  } catch (error) {
    const isValidationError = error.name === "ValidationError" || error.name === "CastError";
    res.status(isValidationError ? 400 : 500).json({
      message: isValidationError ? error.message : "Could not save store details. Please try again.",
    });
  }
};

export const getReceiptPreviewPDF = async (req, res) => {
  try {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate");
    res.set("Pragma", "no-cache");
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({ message: "Receipt preview settings must be provided as an object." });
    }

    const timeZone = body.timeZone;
    if (timeZone !== undefined && (typeof timeZone !== "string" || !isValidReceiptTimeZone(timeZone))) {
      return res.status(400).json({ message: "Receipt preview time zone is invalid." });
    }

    const previewFields = [
      "companyName", "address", "phone", "email", "website", "taxId", "additionalDetails", "billFooter", "taxRate",
      "currencyCode", "currencySymbol", "dateFormat", "timeFormat", "receiptTemplate",
    ];
    const draft = Object.fromEntries(previewFields
      .filter((field) => Object.hasOwn(body, field))
      .map((field) => [field, body[field]]));
    const validation = Object.keys(draft).length
      ? validateShopSettingsUpdate(draft)
      : { valid: true, values: {} };
    if (!validation.valid) return res.status(400).json({ message: validation.message });

    const savedSettings = await ShopSettings.findOne({ key: "store" }).select("+receiptLogoData +receiptLogoMimeType");
    const shopSettings = {
      ...(savedSettings?.toObject?.() || savedSettings || {}),
      ...validation.values,
      timeZone,
    };
    const receiptTemplate = resolveReceiptTemplate(shopSettings.receiptTemplate);
    if (!receiptTemplate) return res.status(400).json({ message: "Unsupported receipt template." });

    const amount = 100;
    const sampleTaxRate = Number(shopSettings.taxRate || 0);
    const sampleTaxableAmount = amount - 10;
    const sampleTaxAmount = sampleTaxableAmount * sampleTaxRate / 100;
    const sampleTotal = sampleTaxableAmount + sampleTaxAmount;
    const samplePaid = Math.max(110, Math.ceil(sampleTotal));
    const sampleSale = {
      receiptNo: "SAMPLE",
      createdAt: new Date(),
      items: [{ name: "Sample Product", price: amount, cost: 75, quantity: 1, subtotal: amount, lineDiscount: 0 }],
      subtotal: amount,
      discount: 10,
      couponCode: "SAMPLE10",
      taxRate: sampleTaxRate,
      taxAmount: sampleTaxAmount,
      total: sampleTotal,
      paymentMethod: "cash",
      payments: [{ method: "cash", amount: samplePaid }],
      amountPaid: samplePaid,
      change: Number((samplePaid - sampleTotal).toFixed(2)),
      status: "completed",
      cashier: { name: "Sample Cashier" },
      customer: { name: "Sample Customer", phone: "077 123 4567", email: "customer@example.com", loyaltyPoints: 42 },
      customerName: "Sample Customer",
      pointsEarned: 2,
      pointsRedeemed: 1,
      currencySymbol: shopSettings.currencySymbol || "Rs.",
    };

    generateReceiptPDF(sampleSale, res, { ...shopSettings, receiptTemplate });
  } catch {
    if (res.headersSent) return res.end();
    res.status(500).json({ message: "Could not generate the receipt preview. Please try again." });
  }
};
