import ShopSettings from "../models/ShopSettings.js";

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
  ];
  const values = {};
  for (const field of fields) {
    if (typeof req.body[field] === "string") values[field] = req.body[field].trim();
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
