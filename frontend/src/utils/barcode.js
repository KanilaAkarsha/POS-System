export function productCodeFromScan(rawValue) {
  const text = String(rawValue || "").trim();
  if (!text) return "";

  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === "object") {
      const code = parsed.barcode || parsed.sku || parsed.productCode || parsed.code || parsed.productId || parsed.id;
      if (code) return String(code).trim();
    }
  } catch {
    // A standard barcode or QR value is usually plain text.
  }

  try {
    const url = new URL(text);
    const queryCode = url.searchParams.get("barcode") || url.searchParams.get("sku") || url.searchParams.get("code") || url.searchParams.get("productId") || url.searchParams.get("id");
    if (queryCode) return queryCode.trim();
    const lastSegment = decodeURIComponent(url.pathname.split("/").filter(Boolean).pop() || "");
    if (lastSegment) return lastSegment.trim();
  } catch {
    // Keep the exact decoded value when it is not a URL.
  }

  return text;
}
