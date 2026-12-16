export const DEFAULT_PAYMENT_METHODS = Object.freeze(["cash", "card", "other"]);
export const PAYMENT_METHOD_DISABLED_MESSAGE = "A selected payment method is disabled in store settings";

export function validatePaymentMethodList(methods) {
  if (!Array.isArray(methods)) {
    return { valid: false, message: "Payment methods must be provided as a list." };
  }

  const normalized = methods.map((method) => (typeof method === "string" ? method.trim() : ""));
  if (normalized.length === 0) {
    return { valid: false, message: "Enable at least one payment method." };
  }
  if (normalized.some((method) => !method)) {
    return { valid: false, message: "Payment method names cannot be empty." };
  }
  if (normalized.some((method) => method.length > 40)) {
    return { valid: false, message: "Payment method names must be 40 characters or fewer." };
  }
  if (normalized.some((method) => method.toLowerCase() === "split")) {
    return { valid: false, message: "Split is reserved for the checkout payment option." };
  }
  if (new Set(normalized.map((method) => method.toLowerCase())).size !== normalized.length) {
    return { valid: false, message: "Payment method names must be unique." };
  }

  return { valid: true, methods: normalized };
}

export function validateSalePaymentMethods(payments, enabledPaymentMethods) {
  return payments.some((payment) => !enabledPaymentMethods.includes(payment.method))
    ? PAYMENT_METHOD_DISABLED_MESSAGE
    : "";
}