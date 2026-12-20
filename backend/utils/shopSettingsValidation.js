import { validatePaymentMethodList } from "./paymentMethods.js";

const stringLimits = {
  companyName: 100,
  address: 300,
  phone: 40,
  email: 254,
  website: 200,
  taxId: 80,
  additionalDetails: 500,
  billFooter: 160,
  couponCode: 40,
  currencyCode: 3,
  currencySymbol: 12,
  language: 40,
};

const numericLimits = {
  taxRate: { min: 0, max: 100 },
  defaultDiscount: { min: 0, max: 100 },
  couponDiscountValue: { min: 0, max: 1_000_000_000 },
};

const booleanFields = ["allowDiscounts", "printReceipt", "autoPrint"];
const enumFields = {
  couponDiscountType: ["percent", "amount"],
  dateFormat: ["MMM D, YYYY", "DD/MM/YYYY", "YYYY-MM-DD"],
  timeFormat: ["12", "24"],
  receiptTemplate: ["modern", "compact", "detailed", "sinhala"],
  language: ["English"],
};
const own = (value, key) => Object.hasOwn(value, key);

function validWebsite(value) {
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    return ["http:", "https:"].includes(url.protocol) && url.hostname.includes(".");
  } catch {
    return false;
  }
}

export function validateShopSettingsUpdate(body, existingSettings = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Settings must be provided as an object." };
  }

  const values = {};
  for (const [field, maxLength] of Object.entries(stringLimits)) {
    if (!own(body, field)) continue;
    if (typeof body[field] !== "string") {
      return { valid: false, message: `${field} must be text.` };
    }
    const value = body[field].trim();
    if (value.length > maxLength) {
      return { valid: false, message: `${field} must be ${maxLength} characters or fewer.` };
    }
    if (field === "companyName" && !value) {
      return { valid: false, message: "Company name is required." };
    }
    if (field === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return { valid: false, message: "Enter a valid email address." };
    }
    if (field === "website" && value && !validWebsite(value)) {
      return { valid: false, message: "Enter a valid website address." };
    }
    if (field === "currencyCode" && !/^[A-Z]{3}$/.test(value.toUpperCase())) {
      return { valid: false, message: "Currency code must be three letters, such as LKR or USD." };
    }
    if (field === "currencySymbol" && (!value || !/^[\p{L}\p{N}\p{Sc} .,'’\-]+$/u.test(value))) {
      return { valid: false, message: "Currency symbol must contain only printable currency text." };
    }
    values[field] = field === "currencyCode" ? value.toUpperCase() : value;
  }

  if (own(body, "paymentMethods")) {
    const validation = validatePaymentMethodList(body.paymentMethods);
    if (!validation.valid) return validation;
    values.paymentMethods = validation.methods;
  }

  for (const [field, bounds] of Object.entries(numericLimits)) {
    if (!own(body, field)) continue;
    const raw = body[field];
    const value = typeof raw === "string" && raw.trim() ? Number(raw) : raw;
    if ((typeof value !== "number" && typeof raw !== "string") || !Number.isFinite(value)) {
      return { valid: false, message: `${field} must be a valid number.` };
    }
    if (value < bounds.min || value > bounds.max) {
      return { valid: false, message: `${field} must be between ${bounds.min} and ${bounds.max}.` };
    }
    values[field] = value;
  }

  for (const field of booleanFields) {
    if (!own(body, field)) continue;
    if (typeof body[field] !== "boolean") return { valid: false, message: `${field} must be true or false.` };
    values[field] = body[field];
  }

  for (const [field, supportedValues] of Object.entries(enumFields)) {
    if (!own(body, field)) continue;
    if (!supportedValues.includes(values[field] ?? body[field])) {
      return { valid: false, message: `${field} has an unsupported value.` };
    }
    values[field] = values[field] ?? body[field];
  }

  const couponDiscountType = values.couponDiscountType ?? existingSettings.couponDiscountType ?? "percent";
  const couponDiscountValue = values.couponDiscountValue ?? existingSettings.couponDiscountValue ?? 0;
  if (couponDiscountType === "percent" && Number(couponDiscountValue) > 100) {
    return { valid: false, message: "Coupon percentage must be between 0 and 100." };
  }

  if (Object.keys(values).length === 0) {
    return { valid: false, message: "Provide at least one supported setting to update." };
  }

  return { valid: true, values };
}
