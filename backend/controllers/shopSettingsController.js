import ShopSettings from "../models/ShopSettings.js";
import { validateShopSettingsUpdate } from "../utils/shopSettingsValidation.js";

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
