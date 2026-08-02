import JsBarcode from "jsbarcode";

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
const renderBarcodeSVG = (code) => {
  if (!code) return { ok: false, error: "No barcode set" };

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const isEAN13 = /^[0-9]{13}$/.test(code);

  try {
    JsBarcode(svg, code, {
      format: isEAN13 ? "EAN13" : "CODE128",
      width: 1.6,
      height: 45,
      fontSize: 12,
      margin: 4,
    });
    return { ok: true, svg: svg.outerHTML };
  } catch (e1) {
    try {
      JsBarcode(svg, code, {
        format: "CODE128",
        width: 1.6,
        height: 45,
        fontSize: 12,
        margin: 4,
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
export const printBarcodeLabels = (products) => {
  const list = Array.isArray(products) ? products : [products];
  const win = window.open("", "_blank", "width=420,height=600");
  if (!win) {
    alert("Please allow popups to print barcode labels.");
    return;
  }

  const labelsHtml = list
    .map((p) => {
      const result = renderBarcodeSVG(String(p.barcode || ""));
      const barcodeMarkup = result.ok
        ? result.svg
        : `<div style="font-size:10px;color:#dc2626;padding:8px 0;">${escapeHtml(result.error)}</div>`;
      return `
      <div class="label">
        <div class="name">${escapeHtml(p.name)}</div>
        ${p.category ? `<div class="category">${escapeHtml(p.category)}</div>` : ""}
        ${barcodeMarkup}
        <div class="sku">SKU: ${escapeHtml(p.sku || "-")}</div>
        <div class="price">Rs. ${Number(p.price).toFixed(2)}</div>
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
          body { font-family: Arial, sans-serif; margin: 0; padding: 8px; background: #f3f4f6; }
          .label {
            width: 230px;
            padding: 10px;
            border: 1px solid #d1d5db;
            border-radius: 8px;
            background: #ffffff;
            text-align: center;
            display: inline-block;
            margin: 5px;
            page-break-inside: avoid;
          }
          .name { font-size: 12.5px; font-weight: bold; margin-bottom: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #111827; }
          .category { font-size: 9px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 3px; }
          .sku { font-size: 9px; color: #6b7280; margin-top: 2px; }
          .price { font-size: 15px; font-weight: bold; margin-top: 3px; color: #111827; }
          @media print {
            body { background: #fff; }
            .label { border: 1px dashed #999; border-radius: 0; }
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
