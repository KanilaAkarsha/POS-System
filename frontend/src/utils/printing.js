// Builds a CSV string from an array of row objects and a column spec, then
// triggers a browser download. No backend involvement - works from data
// already loaded on the page (e.g. a reports table).
export const downloadCSV = (filename, rows, columns) => {
  const header = columns.map((c) => c.label).join(",");
  const escapeCell = (val) => {
    const str = String(val ?? "");
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const lines = rows.map((row) => columns.map((c) => escapeCell(c.value(row))).join(","));
  const csv = [header, ...lines].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
};

// Generates a valid EAN-13 barcode number (12 digits + check digit).
// Uses a "20" internal-use prefix (standard for in-store generated codes)
// plus a semi-random body so codes don't collide across quick successive calls.
export const generateEAN13 = () => {
  const prefix = "20"; // internal/in-store use range
  const body = Array.from({ length: 10 }, () => Math.floor(Math.random() * 10)).join("");
  const digits = (prefix + body).split("").map(Number);

  const sum = digits.reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 1 : 3), 0);
  const checkDigit = (10 - (sum % 10)) % 10;

  return digits.join("") + checkDigit;
};

// Renders a barcode to an SVG string using the bundled jsbarcode library
// (no CDN, no external network access needed - important since a POS system
// may run on a shop's local network with no internet access at all).
// Tries EAN13 first for valid 13-digit codes, falls back to CODE128 (which
// can encode any letters/numbers) for anything else, and returns an error
// marker if neither works so the caller can show a visible message instead
// of a silently blank label.
const renderBarcodeSVG = (JsBarcode, code) => {
  if (!code) return { ok: false, error: "No barcode set" };

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const isEAN13 = /^[0-9]{13}$/.test(code);

  try {
    JsBarcode(svg, code, {
      format: isEAN13 ? "EAN13" : "CODE128",
      width: 1.8,
      height: 34,
      fontSize: 10,
      margin: 2,
    });
    return { ok: true, svg: svg.outerHTML };
  } catch (e1) {
    try {
      JsBarcode(svg, code, {
        format: "CODE128",
        width: 1.8,
        height: 34,
        fontSize: 10,
        margin: 2,
      });
      return { ok: true, svg: svg.outerHTML };
    } catch (e2) {
      return { ok: false, error: `Could not render barcode: ${code}` };
    }
  }
};

// Opens a small popup window and renders a printable barcode label sheet
// for one or more products. Barcodes are pre-rendered to SVG markup in the
// parent window (using the bundled jsbarcode package) before the popup is
// written, so the popup itself never needs to load anything externally.
export const printBarcodeLabels = async (products, shopSettings = {}) => {
  const list = Array.isArray(products) ? products : [products];
  const settings = typeof shopSettings === "string" ? { companyName: shopSettings } : shopSettings || {};
  const shopName = settings.companyName || import.meta.env.VITE_APP_NAME || "KA POS";
  const currencySymbol = settings.currencySymbol || "Rs.";
  const formatDate = (value) => {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(date);
  };
  const win = window.open("", "_blank", "width=420,height=600");
  if (!win) {
    alert("Please allow popups to print barcode labels.");
    return;
  }

  // Open the print window before loading the optional barcode library so
  // browser popup blockers still recognize this as a user initiated action.
  const { default: JsBarcode } = await import("jsbarcode");

  const labelsHtml = list
    .map((p) => {
      const result = renderBarcodeSVG(JsBarcode, String(p.barcode || ""));
      const barcodeMarkup = result.ok
        ? result.svg
        : `<div style="font-size:10px;color:#dc2626;padding:8px 0;">${escapeHtml(result.error)}</div>`;
      const footer = [settings.address, settings.phone].filter(Boolean).join(" · ");
      return `
      <div class="label">
        <div class="product-name">${escapeHtml(p.name)}</div>
        <div class="barcode">${barcodeMarkup}</div>
        <div class="details">
          <div class="meta">
            <div><span>MFD</span><strong>${formatDate(p.manufacturingDate)}</strong></div>
            <div><span>EXP</span><strong>${formatDate(p.expiryDate)}</strong></div>
            <div><span>Net Wt</span><strong>${escapeHtml(p.netWeight || "—")}</strong></div>
          </div>
          <div class="price-box">
            <div class="batch"><span>Batch</span><strong>${escapeHtml(p.batchNumber || "—")}</strong></div>
            <div class="price"><span>${escapeHtml(currencySymbol)}</span>${Number(p.price || 0).toFixed(2)}</div>
          </div>
        </div>
        <div class="shop-name">${escapeHtml(shopName)}${footer ? ` · ${escapeHtml(footer)}` : ""}</div>
      </div>`;
    })
    .join("");

  win.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>Print Barcode Labels</title>
        <style>
          * { box-sizing: border-box; }
          @page { size: 70mm 48mm; margin: 0; }
          body { font-family: Arial, Helvetica, sans-serif; margin: 0; padding: 10px; background: #f8fafc; color: #111; }
          .label {
            width: 70mm;
            height: 48mm;
            padding: 2.5mm 3mm 2mm;
            border: 1px solid #a8a8a8;
            background: #ffffff;
            display: inline-flex;
            flex-direction: column;
            align-items: center;
            justify-content: space-between;
            vertical-align: top;
            gap: 1mm;
            margin: 4px;
            page-break-inside: avoid;
          }
          .product-name { width: 100%; max-height: 2.5em; overflow: hidden; text-align: center; font-size: 12px; font-weight: 700; line-height: 1.2; text-transform: uppercase; }
          .barcode { width: 100%; height: 12mm; display: flex; justify-content: center; align-items: center; overflow: hidden; }
          .label svg { display: block; width: auto; max-width: 100%; height: 11mm; }
          .details { display: flex; width: 100%; align-items: stretch; justify-content: space-between; gap: 2mm; }
          .meta { display: grid; flex: 1; gap: 0.6mm; align-content: center; font-size: 8px; }
          .meta div { display: flex; justify-content: space-between; gap: 2mm; }
          .meta span, .batch span { color: #444; }
          .meta strong { font-weight: 600; }
          .price-box { min-width: 22mm; border: 1px solid #555; text-align: center; }
          .batch { display: flex; justify-content: center; gap: 1mm; border-bottom: 1px solid #999; padding: 0.5mm; font-size: 7px; }
          .price { padding: 1mm; font-size: 13px; font-weight: 700; white-space: nowrap; }
          .price span { font-size: 9px; }
          .shop-name { width: 100%; overflow: hidden; border-top: 1px solid #aaa; padding-top: 1mm; text-align: center; font-size: 7px; font-weight: 600; white-space: nowrap; text-overflow: ellipsis; }
          @media print {
            body { background: #fff; }
            body { padding: 0; }
            .label { margin: 0; border: 0; page-break-after: always; }
            .label:last-child { page-break-after: auto; }
          }
        </style>
      </head>
      <body>
        ${labelsHtml}
        <script>
          window.onload = function () {
            setTimeout(function () { window.print(); }, 300);
          };
        </script>
      </body>
    </html>
  `);
  win.document.close();
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Prints a PDF Blob directly by loading it into a hidden iframe and
// triggering that iframe's native print dialog - avoids the extra step
// of opening a new tab and clicking the PDF viewer's own print button.
export const printPdfBlob = (blob) => {
  const url = window.URL.createObjectURL(blob);
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.src = url;

  iframe.onload = () => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } catch (e) {
      // Fallback: open in a new tab if the browser blocks iframe printing
      window.open(url, "_blank");
    }
  };

  document.body.appendChild(iframe);

  // Clean up after a reasonable delay (print dialog stays open independently)
  setTimeout(() => {
    document.body.removeChild(iframe);
    window.URL.revokeObjectURL(url);
  }, 60000);
};
