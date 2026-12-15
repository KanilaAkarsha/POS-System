import PDFDocument from "pdfkit";

const WIDTH = 227; // ~80mm thermal receipt
const MARGIN = 10;
const CONTENT_W = WIDTH - MARGIN * 2;

// Column widths for the item table, sized to the actual character budget
// available at 8pt Courier within CONTENT_W (~43 chars) - see the math this
// is based on: CONTENT_W / (0.6 * 8pt) per Courier's fixed char width.
const COL_ITEM = 17;
const COL_QTY = 4;
const COL_PRICE = 8;
const COL_TOTAL = 9;
const GAP = " ";
const LINE_CHARS = COL_ITEM + 1 + COL_QTY + 1 + COL_PRICE + 1 + COL_TOTAL; // 41, derived so dashed lines always match the table width exactly

const padRight = (str, len) => {
  str = String(str);
  return str.length >= len ? str.slice(0, len) : str + " ".repeat(len - str.length);
};
const padLeft = (str, len) => {
  str = String(str);
  return str.length >= len ? str.slice(-len) : " ".repeat(len - str.length) + str;
};

// A full-width "label ......... value" line, value right-aligned.
const kv = (label, value, width = LINE_CHARS) => {
  label = String(label);
  value = String(value);
  const gap = Math.max(1, width - label.length - value.length);
  return label + " ".repeat(gap) + value;
};

const dashedLine = (doc) => {
  doc.font("Courier").fontSize(8).fillColor("#000000");
  doc.text("-".repeat(LINE_CHARS), MARGIN, doc.y, { width: CONTENT_W, align: "center" });
};

const centerLine = (doc, text, opts = {}) => {
  const { bold = false, size = 8 } = opts;
  doc.font(bold ? "Courier-Bold" : "Courier").fontSize(size).fillColor("#000000");
  doc.text(text, MARGIN, doc.y, { width: CONTENT_W, align: "center" });
};

const shopTitle = (doc, name) => {
  const maxSize = 17;
  const minSize = 10;
  doc.font("Helvetica-Bold");
  let size = maxSize;
  doc.fontSize(size);
  while (size > minSize && doc.widthOfString(name) > CONTENT_W) {
    size -= 0.5;
    doc.fontSize(size);
  }
  doc.fillColor("#142d4e");
  doc.text(name, MARGIN, doc.y, {
    width: CONTENT_W,
    align: "center",
    lineBreak: true,
  });
  doc.moveDown(0.25);
  doc.save();
  doc.strokeColor("#1b9a72").lineWidth(1.5);
  doc.moveTo(MARGIN + CONTENT_W * 0.34, doc.y)
    .lineTo(MARGIN + CONTENT_W * 0.66, doc.y)
    .stroke();
  doc.restore();
  doc.moveDown(0.5);
};

const bodyLine = (doc, text, opts = {}) => {
  const { bold = false, size = 8 } = opts;
  doc.font(bold ? "Courier-Bold" : "Courier").fontSize(size).fillColor("#000000");
  doc.text(text, MARGIN, doc.y, { width: CONTENT_W });
};

export const generateReceiptPDF = (sale, res, shopSettings = {}) => {
  const currencySymbol = sale.currencySymbol || shopSettings.currencySymbol || "Rs.";
  const template = shopSettings.receiptTemplate || "modern";
  const doc = new PDFDocument({ size: [WIDTH, template === "compact" ? 680 : template === "detailed" ? 900 : 780], margin: 0, autoFirstPage: true });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename=receipt-${sale.receiptNo}.pdf`);
  doc.pipe(res);
  doc.y = template === "compact" ? 8 : 14;

  const shopName = shopSettings.companyName || process.env.SHOP_NAME || "My Shop POS";
  const shopAddress = shopSettings.address || process.env.SHOP_ADDRESS || "";
  const shopPhone = shopSettings.phone || process.env.SHOP_PHONE || "";
  const shopEmail = shopSettings.email || "";
  const shopWebsite = shopSettings.website || process.env.SHOP_WEBSITE || "";
  const shopTaxId = shopSettings.taxId || "";
  const additionalDetails = shopSettings.additionalDetails || "";
  const billFooter = shopSettings.billFooter || "Thank you for shopping with us!";

  // ---- Header ----
  shopTitle(doc, shopName);
  if (template === "detailed") {
    centerLine(doc, "SALES RECEIPT", { bold: true, size: 9 });
    doc.moveDown(0.2);
  }
  if (shopAddress) {
    shopAddress.split(/\r?\n/).forEach((line) => centerLine(doc, line, { size: 7.5 }));
    doc.moveDown(0.15);
  }
  if (shopPhone) {
    centerLine(doc, `Tel: ${shopPhone}`, { size: 7.5 });
    doc.moveDown(0.15);
  }
  if (shopEmail) {
    centerLine(doc, shopEmail, { size: 7.5 });
    doc.moveDown(0.15);
  }
  if (shopTaxId) {
    centerLine(doc, `Tax ID: ${shopTaxId}`, { size: 7.5 });
    doc.moveDown(0.15);
  }
  if (additionalDetails) {
    additionalDetails.split(/\r?\n/).forEach((line) => centerLine(doc, line, { size: 7.5 }));
    doc.moveDown(0.15);
  }
  doc.moveDown(0.2);
  const receiptDate = new Date(sale.createdAt);
  const dateText = shopSettings.dateFormat === "DD/MM/YYYY"
    ? receiptDate.toLocaleDateString("en-GB")
    : shopSettings.dateFormat === "YYYY-MM-DD"
      ? receiptDate.toISOString().slice(0, 10)
      : receiptDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const timeText = receiptDate.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: shopSettings.timeFormat !== "24" });
  centerLine(doc, `${dateText} ${timeText}`);
  doc.moveDown(0.3);
  centerLine(doc, `Cashier: ${sale.cashier?.name || "N/A"}`);
  doc.moveDown(0.3);
  if (sale.customerName && sale.customerName !== "Walk-in") {
    centerLine(doc, `Customer: ${sale.customerName}`);
    doc.moveDown(0.3);
  }
  doc.moveDown(0.2);
  dashedLine(doc);
  doc.moveDown(0.35);

  // ---- Item table ----
  bodyLine(
    doc,
    padRight("Item", COL_ITEM) + GAP + padLeft("Qty", COL_QTY) + GAP + padLeft("Price", COL_PRICE) + GAP + padLeft("Total", COL_TOTAL),
    { bold: true }
  );
  doc.moveDown(0.25);
  dashedLine(doc);
  doc.moveDown(0.35);

  let totalUnits = 0;
  sale.items.forEach((item) => {
    totalUnits += item.quantity;
    const row =
      padRight(item.name, COL_ITEM) +
      GAP +
      padLeft(item.quantity, COL_QTY) +
      GAP +
      padLeft(item.price.toFixed(2), COL_PRICE) +
      GAP +
      padLeft(item.subtotal.toFixed(2), COL_TOTAL);
    bodyLine(doc, row);
    if (item.lineDiscount > 0) {
      const note =
        item.discountType === "percent"
          ? `  (-${item.discountValue}% = ${currencySymbol}${item.lineDiscount.toFixed(2)})`
          : `  (-${currencySymbol}${item.lineDiscount.toFixed(2)} off)`;
      bodyLine(doc, note, { size: 7 });
    }
    doc.moveDown(0.3);
  });

  dashedLine(doc);
  doc.moveDown(0.35);

  // ---- Totals ----
  // "Gross Amount" is the pre-discount total (price x qty summed across all
  // items), NOT sale.subtotal - that field is already net of per-item
  // discounts, so using it here would make Gross - Discount != Total once
  // any item has a discount applied.
  const grossAmount = sale.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalItemDiscount = sale.items.reduce((sum, item) => sum + (item.lineDiscount || 0), 0);
  const totalDiscount = totalItemDiscount + (sale.discount || 0);

  bodyLine(doc, kv("Gross Amount", `${currencySymbol}${grossAmount.toFixed(2)}`));
  doc.moveDown(0.3);
  if (totalDiscount > 0) {
    bodyLine(doc, kv("Total Discount", `${currencySymbol}${totalDiscount.toFixed(2)}`));
    doc.moveDown(0.3);
  }
  if (sale.couponCode) {
    bodyLine(doc, kv("Coupon", sale.couponCode));
    doc.moveDown(0.3);
  }
  if (sale.taxAmount > 0) {
    bodyLine(doc, kv(`Tax (${sale.taxRate || 0}%)`, `${currencySymbol}${sale.taxAmount.toFixed(2)}`));
    doc.moveDown(0.3);
  }
  doc.moveDown(0.3);
  const totalY = doc.y;
  doc.font("Courier-Bold").fontSize(13).fillColor("#000000");
  doc.text("TOTAL", MARGIN, totalY, { width: CONTENT_W * 0.4 });
  doc.text(`${currencySymbol} ${sale.total.toFixed(2)}`, MARGIN, totalY, { width: CONTENT_W, align: "right" });
  doc.moveDown(0.6);

  // ---- Payments ----
  if (sale.payments && sale.payments.length > 1) {
    sale.payments.forEach((p) => {
      bodyLine(doc, kv(p.method.toUpperCase(), `${currencySymbol}${p.amount.toFixed(2)}`));
      doc.moveDown(0.3);
    });
  } else {
    bodyLine(doc, kv(sale.paymentMethod.toUpperCase(), `${currencySymbol}${sale.amountPaid.toFixed(2)}`));
    doc.moveDown(0.3);
  }
  if (sale.change > 0) {
    bodyLine(doc, kv("Change", `${currencySymbol}${sale.change.toFixed(2)}`));
    doc.moveDown(0.3);
  }
  bodyLine(doc, `Total Items: ${sale.items.length}   Total Units: ${totalUnits}`);
  doc.moveDown(0.4);

  // ---- Loyalty ----
  if (sale.customer) {
    dashedLine(doc);
    doc.moveDown(0.35);
    if (sale.pointsRedeemed > 0) {
      bodyLine(doc, kv("Points redeemed", `-${sale.pointsRedeemed}`));
      doc.moveDown(0.3);
    }
    if (sale.pointsEarned > 0) {
      bodyLine(doc, kv("Points earned", `+${sale.pointsEarned}`));
      doc.moveDown(0.3);
    }
    bodyLine(doc, kv("Points balance", `${sale.customer.loyaltyPoints}`), { bold: true });
    doc.moveDown(0.4);
  }

  dashedLine(doc);
  doc.moveDown(0.4);
  centerLine(doc, billFooter, { bold: true, size: 9 });
  doc.moveDown(0.4);
  dashedLine(doc);
  doc.moveDown(0.35);
  centerLine(doc, `Ref Number: ${sale.receiptNo}`, { size: 7.5 });

  if (sale.status === "refunded") {
    doc.moveDown(0.4);
    centerLine(doc, "*** REFUNDED ***", { bold: true, size: 9 });
  }

  if (shopWebsite) {
    doc.moveDown(0.6);
    centerLine(doc, `${shopName} - ${shopWebsite}`, { size: 7 });
  }

  doc.end();
};
