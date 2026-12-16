import api from "../api/axios.js";
import { getBrowserTimeZone } from "./dateTime.js";

export async function fetchReceiptPdf(id, { template, signal } = {}) {
  const params = { timeZone: getBrowserTimeZone() };
  if (template) params.template = template;

  try {
    const response = await api.get(`/sales/${id}/receipt`, { params, responseType: "blob", signal });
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