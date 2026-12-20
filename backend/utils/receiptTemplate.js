export const RECEIPT_TEMPLATES = Object.freeze(["modern", "compact", "detailed", "sinhala"]);

export const resolveReceiptTemplate = (value, fallback = "modern") => {
  if (value === undefined || value === null || value === "") return fallback;
  return RECEIPT_TEMPLATES.includes(value) ? value : null;
};
