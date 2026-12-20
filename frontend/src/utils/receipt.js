import api from "../api/axios.js";
import { getBrowserTimeZone } from "./dateTime.js";

async function requestPdf(request) {
  try {
    const response = await request();
    return new Blob([response.data], { type: "application/pdf" });
  } catch (error) {
    const data = error.response?.data;
    let message = data?.message;
    if (!message && data instanceof Blob) {
      try {
        message = JSON.parse(await data.text()).message;
      } catch {
        message = "";
      }
    }
    throw new Error(message || "Could not generate the receipt PDF. Please try again.");
  }
}

export function fetchReceiptPdf(id, { template, signal } = {}) {
  const params = { timeZone: getBrowserTimeZone() };
  if (template) params.template = template;
  return requestPdf(() => api.get(`/sales/${id}/receipt`, { params, responseType: "blob", signal }));
}

export function fetchReceiptPreviewPdf(settings = {}, { signal } = {}) {
  return requestPdf(() => api.post("/shop-settings/receipt-preview", {
    companyName: settings.companyName,
    address: settings.address,
    phone: settings.phone,
    email: settings.email,
    website: settings.website,
    taxId: settings.taxId,
    additionalDetails: settings.additionalDetails,
    billFooter: settings.billFooter,
    taxRate: settings.taxRate,
    currencyCode: settings.currencyCode,
    currencySymbol: settings.currencySymbol,
    dateFormat: settings.dateFormat,
    timeFormat: settings.timeFormat,
    receiptTemplate: settings.receiptTemplate,
    timeZone: getBrowserTimeZone(),
  }, { responseType: "blob", signal }));
}
