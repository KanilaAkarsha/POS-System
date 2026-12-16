export const SETTINGS_SECTION_FIELDS = Object.freeze({
  "Store Settings": Object.freeze([
    "companyName", "address", "phone", "email", "website", "taxId", "additionalDetails", "billFooter",
  ]),
  "Payment Methods": Object.freeze(["paymentMethods"]),
  "Taxes & Fees": Object.freeze([
    "taxRate", "defaultDiscount", "allowDiscounts", "couponCode", "couponDiscountType", "couponDiscountValue",
  ]),
  System: Object.freeze([
    "currencyCode", "currencySymbol", "dateFormat", "timeFormat", "receiptTemplate", "printReceipt", "autoPrint",
  ]),
});

export function buildSettingsSectionPayload(section, settings) {
  const fields = SETTINGS_SECTION_FIELDS[section] || [];
  return Object.fromEntries(fields.filter((field) => Object.hasOwn(settings, field)).map((field) => [field, settings[field]]));
}

export function mergeSettingsSectionResponse(current, response, section) {
  const fields = SETTINGS_SECTION_FIELDS[section] || [];
  return fields.reduce((merged, field) => (
    Object.hasOwn(response, field) ? { ...merged, [field]: response[field] } : merged
  ), current);
}