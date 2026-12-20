import PDFDocument from "pdfkit";
import { fileURLToPath } from "node:url";
import { formatReceiptDateTime } from "./receiptDateTime.js";

const SINHALA_FONT = fileURLToPath(new URL("../assets/NotoSansSinhala-Regular.ttf", import.meta.url));
const hasSinhalaText = (value) => /[\u0D80-\u0DFF]/.test(String(value || ""));
const SI = Object.freeze({
  saleReceipt: "විකුණුම් රිසිට්පත", customerReceipt: "පාරිභෝගික රිසිට්පත", item: "භාණ්ඩය", qty: "ප්‍රමාණය",
  price: "මිල", total: "එකතුව", gross: "මුළු වටිනාකම", discount: "වට්ටම", coupon: "වට්ටම් කේතය",
  tax: "බදු", payment: "ගෙවීම", change: "ඉතිරිය", cashier: "අයකැමි", customer: "පාරිභෝගිකයා",
  thankYou: "ඔබගේ මිලදී ගැනීමට ස්තුතියි!", itemized: "භාණ්ඩ විස්තර", paymentSummary: "ගෙවීම් සාරාංශය",
  otherShop: "වෙනත් මිල", ourPrice: "අපේ මිල", ref: "රිසිට් අංකය", items: "භාණ්ඩ ගණන", units: "ඒකක ගණන",
  phone: "දුරකථන", email: "විද්‍යුත් තැපෑල", lineDiscount: "වට්ටම", refunded: "ආපසු ගෙවා ඇත",
  subtotal: "උප එකතුව", transactionDiscount: "ගනුදෙනු වට්ටම", discountTotal: "මුළු වට්ටම", taxableValue: "බදු අය කරන වටිනාකම", tendered: "ගෙවූ මුදල",
  billNo: "බිල්පත් අංකය", date: "දිනය", qty: "ප්‍රමාණය",
  paymentName: (method) => ({ cash: "මුදල්", card: "කාඩ්පත", other: "වෙනත්" }[method.toLowerCase()] || method),
});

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

const divider = (doc, template) => {
  if (template === "compact") {
    doc.font("Courier").fontSize(8).fillColor("#000000");
    doc.text("-".repeat(LINE_CHARS), MARGIN, doc.y, { width: CONTENT_W, align: "center" });
    return;
  }

  const y = doc.y + 2;
  doc.save();
  doc.strokeColor(template === "detailed" ? "#142d4e" : template === "modern" ? "#0f766e" : "#1b9a72").lineWidth(template === "detailed" ? 0.7 : 0.55).dash(1, { space: 2 });
  doc.moveTo(MARGIN, y).lineTo(MARGIN + CONTENT_W, y).stroke();
  doc.undash();
  doc.restore();
  doc.y = y + 5;
};

const centerLine = (doc, text, opts = {}) => {
  const { bold = false, size = 8 } = opts;
  const isSinhala = Boolean(opts.font) || hasSinhalaText(text);
  const fontSize = isSinhala ? Math.max(size, 8.25) + (bold ? 0.5 : 0) : size;
  const textFont = opts.font || (isSinhala ? SINHALA_FONT : bold ? "Courier-Bold" : "Courier");
  doc.font(textFont).fontSize(fontSize).fillColor(isSinhala && bold ? "#0f766e" : "#000000");
  doc.text(text, MARGIN, doc.y, { width: CONTENT_W, align: "center" });
};

const shopTitle = (doc, name, maxSize = 17, template = "modern") => {
  const minSize = 10;
  doc.font(hasSinhalaText(name) ? SINHALA_FONT : template === "compact" ? "Courier-Bold" : "Helvetica-Bold");
  let size = maxSize;
  doc.fontSize(size);
  while (size > minSize && doc.widthOfString(name) > CONTENT_W) {
    size -= 0.5;
    doc.fontSize(size);
  }
  doc.fillColor(template === "compact" ? "#000000" : template === "detailed" ? "#142d4e" : template === "modern" ? "#115e59" : "#0f766e");
  doc.text(name, MARGIN, doc.y, {
    width: CONTENT_W,
    align: "center",
    lineBreak: true,
  });
  if (template !== "compact") {
    doc.moveDown(0.25);
    doc.save();
    doc.strokeColor(template === "detailed" ? "#142d4e" : template === "modern" ? "#0f766e" : "#1b9a72").lineWidth(template === "detailed" ? 2 : 1.5);
    doc.moveTo(template === "detailed" ? MARGIN : MARGIN + CONTENT_W * 0.34, doc.y)
      .lineTo(template === "detailed" ? MARGIN + CONTENT_W : MARGIN + CONTENT_W * 0.66, doc.y)
      .stroke();
    doc.restore();
    doc.moveDown(0.5);
  } else {
    doc.moveDown(0.2);
  }
};

const bodyLine = (doc, text, opts = {}) => {
  const { bold = false, size = 8 } = opts;
  const isSinhala = Boolean(opts.font) || hasSinhalaText(text);
  const fontSize = isSinhala ? Math.max(size, 8.25) : size;
  doc.font(opts.font || (isSinhala ? SINHALA_FONT : bold ? "Courier-Bold" : "Courier")).fontSize(fontSize).fillColor(isSinhala && bold ? "#0f766e" : "#000000");
  doc.text(text, MARGIN, doc.y, { width: CONTENT_W });
};

const receiptKeyValue = (doc, label, value, opts = {}) => {
  const { bold = false, size = 8, font } = opts;
  if (!font) return bodyLine(doc, kv(label, value), { bold, size });
  const y = doc.y;
  const fontSize = Math.max(size, 8.25);
  doc.font(font).fontSize(fontSize).fillColor(bold ? "#0f766e" : "#000000");
  doc.text(label, MARGIN, y, { width: CONTENT_W * 0.68, height: fontSize + 4, ellipsis: true });
  doc.text(value, MARGIN, y, { width: CONTENT_W, align: "right", height: fontSize + 4, ellipsis: true });
};

const CODE39 = Object.freeze({
  "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn", "4": "nnnwwnnnw",
  "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw", "8": "wnnwnnwnn", "9": "nnwwnnwnn",
  A: "wnnnnwnnw", B: "nnwnnwnnw", C: "wnwnnwnnn", D: "nnnnwwnnw", E: "wnnnwwnnn",
  F: "nnwnwwnnn", G: "nnnnnwwnw", H: "wnnnnwwnn", I: "nnwnnwwnn", J: "nnnnwwwnn",
  K: "wnnnnnnww", L: "nnwnnnnww", M: "wnwnnnnwn", N: "nnnnwnnww", O: "wnnnwnnwn",
  P: "nnwnwnnwn", Q: "nnnnnnwww", R: "wnnnnnwwn", S: "nnwnnnwwn", T: "nnnnwnwwn",
  U: "wwnnnnnnw", V: "nwwnnnnnw", W: "wwwnnnnnn", X: "nwnnwnnnw", Y: "wwnnwnnnn",
  Z: "nwwnwnnnn", "-": "nwnnnnwnw", ".": "wwnnnnwnn", " ": "nwwnnnwnn", "$": "nwnwnwnnn",
  "/": "nwnwnnnwn", "+": "nwnnnwnwn", "%": "nnnwnwnwn", "*": "nwnnwnwnn",
});

const drawReceiptBarcode = (doc, receiptNo) => {
  const value = String(receiptNo || "RECEIPT").toUpperCase().replace(/[^0-9A-Z .$/+%-]/g, "-");
  const encoded = `*${value}*`;
  const patterns = [...encoded].map((character) => CODE39[character] || CODE39["-"]);
  const moduleWidth = Math.min(1.25, CONTENT_W / patterns.reduce((sum, pattern) => sum + 10 + [...pattern].filter((size) => size === "w").length, 0));
  const wideWidth = moduleWidth * 2.1;
  const totalWidth = patterns.reduce((sum, pattern) => sum + [...pattern].reduce((width, size) => width + (size === "w" ? wideWidth : moduleWidth), 0) + moduleWidth, 0) - moduleWidth;
  let x = MARGIN + (CONTENT_W - totalWidth) / 2;
  const y = doc.y;
  patterns.forEach((pattern) => {
    [...pattern].forEach((size, index) => {
      const width = size === "w" ? wideWidth : moduleWidth;
      if (index % 2 === 0) doc.rect(x, y, width, 30).fill("#111827");
      x += width;
    });
    x += moduleWidth;
  });
  doc.y = y + 34;
};

export const generateReceiptPDF = (sale, res, shopSettings = {}) => {
  const currencySymbol = sale.currencySymbol || shopSettings.currencySymbol || "Rs.";
  const template = shopSettings.receiptTemplate || "modern";
  const compact = template === "compact";
  const detailed = template === "detailed";
  const sinhala = template === "sinhala";
  const font = sinhala ? SINHALA_FONT : undefined;
  const itemCount = sale.items?.length || 0;
  const discountedItemCount = sale.items?.filter((item) => item.lineDiscount > 0).length || 0;
  const detailLineCount = [shopSettings.address, shopSettings.additionalDetails]
    .filter(Boolean)
    .reduce((count, value) => count + String(value).split(/\r?\n/).length, 0);
  const extraContactLines = Number(Boolean(shopSettings.phone)) + Number(Boolean(shopSettings.email)) + Number(Boolean(shopSettings.taxId)) + detailLineCount;
  const customerContactLines = Number(Boolean(sale.customer?.phone)) + Number(Boolean(sale.customer?.email));
  const paymentLineCount = Math.max(1, sale.payments?.length || 0);
  const logoHeight = shopSettings.receiptLogoData ? (template === "modern" ? 82 : sinhala ? 64 : 58) : 0;
  const itemNameCapacity = template === "modern" ? 23 : detailed ? 45 : sinhala ? 34 : 45;
  const longItemLines = sale.items?.reduce((count, item) => count + Math.max(0, Math.ceil(String(item.name || "").length / itemNameCapacity) - 1), 0) || 0;
  const pageHeight = compact
    ? 360 + itemCount * 16 + discountedItemCount * 10 + paymentLineCount * 12 + Number(Boolean(sale.couponCode)) * 24
    : detailed
      ? 500 + itemCount * 44 + longItemLines * 9 + discountedItemCount * 10 + paymentLineCount * 12 + extraContactLines * 10 + customerContactLines * 10 + Number(Boolean(sale.customer)) * 26
      : sinhala
        ? 470 + logoHeight + itemCount * 38 + longItemLines * 9 + discountedItemCount * 10 + paymentLineCount * 12 + extraContactLines * 10 + customerContactLines * 10 + Number(Boolean(sale.customer)) * 50
        : 360 + logoHeight + itemCount * 24 + longItemLines * 9 + discountedItemCount * 14 + paymentLineCount * 12 + extraContactLines * 12 + customerContactLines * 12 + Number(Boolean(sale.customer)) * 40;
  const doc = new PDFDocument({ size: [WIDTH, Math.max(360, pageHeight)], margin: 0, autoFirstPage: true });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename=receipt-${sale.receiptNo}.pdf`);
  doc.pipe(res);
  doc.y = compact ? 8 : 14;

  const shopName = shopSettings.companyName || process.env.SHOP_NAME || "KA POS";
  const shopAddress = shopSettings.address || process.env.SHOP_ADDRESS || "";
  const shopPhone = shopSettings.phone || process.env.SHOP_PHONE || "";
  const shopEmail = shopSettings.email || "";
  const shopWebsite = shopSettings.website || process.env.SHOP_WEBSITE || "";
  const shopTaxId = shopSettings.taxId || "";
  const additionalDetails = shopSettings.additionalDetails || "";
  const billFooter = shopSettings.billFooter || (sinhala ? SI.thankYou : "Thank you for shopping with us!");
  const { dateText, timeText } = formatReceiptDateTime(sale.createdAt, shopSettings, shopSettings.timeZone);

  // ---- Header ----
  let receiptLogoImage;
  if (shopSettings.receiptLogoData) {
    try {
      const logoData = shopSettings.receiptLogoData;
      const logoBuffer = Buffer.isBuffer(logoData) ? logoData : Buffer.from(logoData);
      receiptLogoImage = doc.openImage(logoBuffer);
      if (template === "modern" || sinhala) {
        const maxWidth = template === "modern" ? 180 : 130;
        const maxHeight = template === "modern" ? 82 : 64;
        const scale = Math.min(maxWidth / receiptLogoImage.width, maxHeight / receiptLogoImage.height);
        const width = receiptLogoImage.width * scale;
        const height = receiptLogoImage.height * scale;
        doc.image(receiptLogoImage, MARGIN + (CONTENT_W - width) / 2, doc.y, { width, height });
        doc.y += height + 5;
      } else {
        const maxWidth = compact ? 76 : detailed ? 108 : 96;
        const maxHeight = compact ? 38 : detailed ? 58 : 50;
        const scale = Math.min(maxWidth / receiptLogoImage.width, maxHeight / receiptLogoImage.height);
        const width = receiptLogoImage.width * scale;
        const height = receiptLogoImage.height * scale;
        doc.image(receiptLogoImage, MARGIN + (CONTENT_W - width) / 2, doc.y, { width, height });
        doc.y += height + (compact ? 4 : 7);
      }
    } catch {
      // Older or corrupted stored logos must not prevent printing a receipt.
    }
  }
  if (template === "modern") {
    if (receiptLogoImage) {
      shopTitle(doc, shopName, 13, template);
    } else {
      shopTitle(doc, shopName, 18, template);
    }
  } else {
    if (sinhala) {
      const titleFont = /[\u0D80-\u0DFF]/.test(shopName) ? font : "Helvetica-Bold";
      doc.font(titleFont).fontSize(17).fillColor("#0f766e");
      doc.text(shopName, MARGIN, doc.y, { width: CONTENT_W, align: "center" });
      doc.moveDown(0.45);
    } else {
      shopTitle(doc, shopName, compact ? 14 : 17, template);
    }
  }
  if (detailed || compact) {
    centerLine(doc, detailed ? "TAX INVOICE" : "SALE RECEIPT", { bold: true, size: detailed ? 9 : 7, font });
    doc.moveDown(0.2);
  } else {
    centerLine(doc, template === "modern" ? "SALES RECEIPT" : SI.customerReceipt, { bold: true, size: 8, font });
    doc.moveDown(0.2);
  }
  if (detailed) {
    centerLine(doc, `Invoice No: ${sale.receiptNo}`, { size: 7.5 });
    doc.moveDown(0.15);
  }
  if (shopAddress && !compact) {
    shopAddress.split(/\r?\n/).forEach((line) => centerLine(doc, line, { size: 7.5, font }));
    doc.moveDown(0.15);
  }
  if (shopPhone) {
    centerLine(doc, `${sinhala ? "දුරකථන:" : "Tel:"} ${shopPhone}`, { size: 7.5, font });
    doc.moveDown(0.15);
  }
  if (shopEmail && (detailed || sinhala || template === "modern")) {
    centerLine(doc, shopEmail, { size: 7.5, font });
    doc.moveDown(0.15);
  }
  if (shopTaxId && (detailed || sinhala || template === "modern")) {
    centerLine(doc, `${sinhala ? "බදු අංකය:" : "Tax ID:"} ${shopTaxId}`, { size: 7.5, font });
    doc.moveDown(0.15);
  }
  if (additionalDetails && (detailed || sinhala || template === "modern")) {
    additionalDetails.split(/\r?\n/).forEach((line) => centerLine(doc, line, { size: 7.5, font }));
    doc.moveDown(0.15);
  }
  doc.moveDown(0.2);
  if (sinhala) {
    centerLine(doc, `${SI.billNo}: ${sale.receiptNo}`, { size: 8.5, font });
    doc.moveDown(0.15);
    centerLine(doc, `${SI.date}: ${dateText} ${timeText}`, { size: 8.5, font });
  } else {
    centerLine(doc, `${dateText} ${timeText}`, { size: compact ? 7 : 8, font });
  }
  doc.moveDown(0.3);
  centerLine(doc, `${sinhala ? `${SI.cashier}:` : "Cashier:"} ${sale.cashier?.name || "N/A"}`, { font });
  doc.moveDown(0.3);
  if (sale.customerName && sale.customerName !== "Walk-in") {
    centerLine(doc, `${sinhala ? `${SI.customer}:` : "Customer:"} ${sale.customerName}`, { font });
    doc.moveDown(0.3);
  }
  if ((detailed || sinhala || template === "modern") && sale.customer) {
    if (sale.customer.phone) centerLine(doc, `${sinhala ? SI.phone : "Phone:"} ${sale.customer.phone}`, { size: 7.5, font });
    if (sale.customer.email) centerLine(doc, `${sinhala ? SI.email : "Email:"} ${sale.customer.email}`, { size: 7.5, font });
    if (sale.customer.phone || sale.customer.email) doc.moveDown(0.15);
  }
  doc.moveDown(0.2);
  divider(doc, template);
  doc.moveDown(0.35);

  // ---- Item table ----
  if (detailed) {
    centerLine(doc, "ITEMIZED PURCHASE", { bold: true, size: 8 });
    doc.moveDown(0.25);
  }
  if (detailed) {
    bodyLine(doc, `${padRight(sinhala ? SI.item : "Item", 32)}${padLeft(sinhala ? SI.qty : "Qty", 9)}`, { bold: true, size: 7, font });
    bodyLine(doc, `${padRight(sinhala ? SI.otherShop : "Other shop price", 16)}${padRight(sinhala ? SI.ourPrice : "Our price", 12)}${padLeft(sinhala ? SI.total : "Total", 13)}`, { bold: true, size: 7, font });
  } else if (sinhala) {
    bodyLine(doc, SI.item, { bold: true, size: 9, font });
    const columnY = doc.y;
    const columns = [
      { text: SI.qty, x: MARGIN, width: 32, align: "right" },
      { text: SI.otherShop, x: MARGIN + 32, width: 58, align: "right" },
      { text: SI.ourPrice, x: MARGIN + 90, width: 58, align: "right" },
      { text: SI.total, x: MARGIN + 148, width: 59, align: "right" },
    ];
    columns.forEach((column) => doc.font(font).fontSize(8).fillColor("#0f766e").text(column.text, column.x, columnY, { width: column.width, align: column.align, ellipsis: true }));
    doc.y = columnY + 12;
  } else if (template === "modern") {
    const headerY = doc.y;
    doc.font("Courier-Bold").fontSize(7.5).fillColor("#0f766e");
    doc.text("Qty", MARGIN, headerY, { width: 25, align: "right" });
    doc.text("Item Description", MARGIN + 30, headerY, { width: 105 });
    doc.text("Price", MARGIN + 135, headerY, { width: CONTENT_W - 135, align: "right" });
    doc.y = headerY + 10;
  } else {
    bodyLine(
      doc,
      padRight(sinhala ? SI.item : "Item", COL_ITEM) + GAP + padLeft(sinhala ? SI.qty : "Qty", COL_QTY) + GAP + padLeft(sinhala ? SI.price : "Price", COL_PRICE) + GAP + padLeft(sinhala ? SI.total : "Total", COL_TOTAL),
      { bold: true, font }
    );
  }
  doc.moveDown(0.25);
  divider(doc, template);
  doc.moveDown(0.35);

  let totalUnits = 0;
  sale.items.forEach((item) => {
    totalUnits += item.quantity;
    if (detailed) {
      bodyLine(doc, item.name, { size: 7, font });
      bodyLine(doc, `${padRight("", 32)}${padLeft(item.quantity, 9)}`, { size: 7, font });
      bodyLine(doc, `${padRight(`${currencySymbol}${(item.cost || 0).toFixed(2)}`, 16)}${padRight(`${currencySymbol}${item.price.toFixed(2)}`, 12)}${padLeft(`${currencySymbol}${item.subtotal.toFixed(2)}`, 13)}`, { size: 7, font });
      if (item.lineDiscount > 0) {
        const note = item.discountType === "percent"
          ? (sinhala ? `  ${SI.lineDiscount} ${item.discountValue}% (-${currencySymbol}${item.lineDiscount.toFixed(2)})` : `  (-${item.discountValue}% = ${currencySymbol}${item.lineDiscount.toFixed(2)})`)
          : (sinhala ? `  ${SI.lineDiscount} (-${currencySymbol}${item.lineDiscount.toFixed(2)})` : `  (-${currencySymbol}${item.lineDiscount.toFixed(2)} off)`);
        bodyLine(doc, note, { size: 7, font });
      }
      doc.moveDown(0.3);
      return;
    }
    if (sinhala) {
      bodyLine(doc, item.name, { size: 8.5, font });
      const valueY = doc.y;
      doc.font(font).fontSize(8.5);
      const itemNameHeight = doc.heightOfString(String(item.name || ""), { width: CONTENT_W });
      const values = [
        { text: Number(item.quantity).toFixed(3), x: MARGIN, width: 32 },
        { text: `${currencySymbol}${(item.cost || 0).toFixed(2)}`, x: MARGIN + 32, width: 58 },
        { text: `${currencySymbol}${item.price.toFixed(2)}`, x: MARGIN + 90, width: 58 },
        { text: `${currencySymbol}${item.subtotal.toFixed(2)}`, x: MARGIN + 148, width: 59 },
      ];
      values.forEach((column) => doc.font(font).fontSize(7.5).fillColor("#111827").text(column.text, column.x, valueY, { width: column.width, align: "right", height: 11, ellipsis: true }));
      doc.y = valueY + Math.max(12, itemNameHeight);
      if (item.lineDiscount > 0) {
        const discountText = item.discountType === "percent"
          ? `${SI.lineDiscount} ${item.discountValue}% (-${currencySymbol}${item.lineDiscount.toFixed(2)})`
          : `${SI.lineDiscount} (-${currencySymbol}${item.lineDiscount.toFixed(2)})`;
        bodyLine(doc, discountText, { size: 7, font });
      }
      doc.moveDown(0.25);
      return;
    }
    if (template === "modern") {
      const rowY = doc.y;
      const itemName = String(item.name || "");
      const itemFont = hasSinhalaText(itemName) ? SINHALA_FONT : "Courier";
      doc.font(itemFont).fontSize(7.5).fillColor("#111827");
      const itemNameHeight = doc.heightOfString(itemName, { width: 105 });
      doc.text(String(item.quantity), MARGIN, rowY, { width: 25, align: "right", height: 9, ellipsis: true });
      doc.text(itemName, MARGIN + 30, rowY, { width: 105, height: itemNameHeight, ellipsis: true });
      doc.text(`${currencySymbol}${item.subtotal.toFixed(2)}`, MARGIN + 135, rowY, { width: CONTENT_W - 135, align: "right", height: 9, ellipsis: true });
      doc.y = rowY + Math.max(9, itemNameHeight);
      if (item.lineDiscount > 0) {
        const note = item.discountType === "percent"
          ? `  (-${item.discountValue}% = ${currencySymbol}${item.lineDiscount.toFixed(2)})`
          : `  (-${currencySymbol}${item.lineDiscount.toFixed(2)} off)`;
        bodyLine(doc, note, { size: 7 });
      }
      doc.moveDown(0.25);
      return;
    }
    const row =
      padRight(item.name, COL_ITEM) +
      GAP +
      padLeft(item.quantity, COL_QTY) +
      GAP +
      padLeft(item.price.toFixed(2), COL_PRICE) +
      GAP +
      padLeft(item.subtotal.toFixed(2), COL_TOTAL);
    bodyLine(doc, row, { size: compact ? 7 : 8, font });
    if (item.lineDiscount > 0) {
      const note =
        item.discountType === "percent"
          ? (sinhala ? `  ${SI.lineDiscount} ${item.discountValue}% (-${currencySymbol}${item.lineDiscount.toFixed(2)})` : `  (-${item.discountValue}% = ${currencySymbol}${item.lineDiscount.toFixed(2)})`)
          : (sinhala ? `  ${SI.lineDiscount} (-${currencySymbol}${item.lineDiscount.toFixed(2)})` : `  (-${currencySymbol}${item.lineDiscount.toFixed(2)} off)`);
      bodyLine(doc, note, { size: 7, font });
    }
    doc.moveDown(compact ? 0.1 : 0.3);
  });

  divider(doc, template);
  doc.moveDown(0.35);

  // ---- Totals ----
  // "Gross Amount" is the pre-discount total (price x qty summed across all
  // items), NOT sale.subtotal - that field is already net of per-item
  // discounts, so using it here would make Gross - Discount != Total once
  // any item has a discount applied.
  const grossAmount = sale.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalItemDiscount = sale.items.reduce((sum, item) => sum + (item.lineDiscount || 0), 0);
  const totalDiscount = totalItemDiscount + (sale.discount || 0);

  if (template === "modern" || detailed || sinhala) {
    receiptKeyValue(doc, sinhala ? SI.subtotal : "Sub Total", `${currencySymbol}${grossAmount.toFixed(2)}`, { font });
    doc.moveDown(0.25);
    if (totalItemDiscount > 0) {
      receiptKeyValue(doc, sinhala ? SI.lineDiscount : "Line Discount", `-${currencySymbol}${totalItemDiscount.toFixed(2)}`, { font });
      doc.moveDown(0.25);
    }
    if (sale.discount > 0) {
      receiptKeyValue(doc, sinhala ? SI.transactionDiscount : "Transaction Discount", `-${currencySymbol}${sale.discount.toFixed(2)}`, { font });
      doc.moveDown(0.25);
    }
    if (totalDiscount > 0) {
      receiptKeyValue(doc, sinhala ? SI.discountTotal : "Discount Total", `-${currencySymbol}${totalDiscount.toFixed(2)}`, { font });
      doc.moveDown(0.25);
    }
    if (sinhala) {
      receiptKeyValue(doc, SI.taxableValue, `${currencySymbol}${Math.max(0, grossAmount - totalDiscount).toFixed(2)}`, { font });
      doc.moveDown(0.25);
    }
  } else {
    receiptKeyValue(doc, "Gross Amount", `${currencySymbol}${grossAmount.toFixed(2)}`);
    doc.moveDown(0.3);
    if (totalDiscount > 0) {
      receiptKeyValue(doc, "Total Discount", `-${currencySymbol}${totalDiscount.toFixed(2)}`);
      doc.moveDown(0.3);
    }
  }
  if (sale.couponCode) {
    receiptKeyValue(doc, sinhala ? SI.coupon : "Coupon", sale.couponCode, { font });
    doc.moveDown(0.3);
  }
  if (detailed) {
    receiptKeyValue(doc, "Taxable Value", `${currencySymbol}${Math.max(0, grossAmount - totalDiscount).toFixed(2)}`);
    doc.moveDown(0.25);
  }
  if (detailed && sale.taxAmount > 0) {
    centerLine(doc, "TAX BREAKDOWN", { bold: true, size: 7.5 });
    doc.moveDown(0.15);
  }
  if (sale.taxAmount > 0) {
    receiptKeyValue(doc, sinhala ? `${SI.tax} (${sale.taxRate || 0}%)` : `Tax (${sale.taxRate || 0}%)`, `${currencySymbol}${sale.taxAmount.toFixed(2)}`, { font });
    doc.moveDown(0.3);
  }
  doc.moveDown(0.3);
  const totalY = doc.y;
  if (template === "modern") {
    doc.save().fillColor("#f0fdfa").roundedRect(MARGIN, totalY - 3, CONTENT_W, 21, 3).fill();
    doc.restore();
  } else if (detailed) {
    doc.save().strokeColor("#142d4e").lineWidth(1).moveTo(MARGIN, totalY - 3).lineTo(MARGIN + CONTENT_W, totalY - 3).stroke();
    doc.restore();
  }
  doc.font(font || "Courier-Bold").fontSize(template === "compact" ? 11 : 13).fillColor(template === "modern" ? "#0f766e" : detailed ? "#142d4e" : "#000000");
  if (compact) doc.fontSize(18);
  doc.text(detailed ? "GRAND TOTAL" : sinhala ? SI.total : "TOTAL", MARGIN + (detailed ? 2 : 0), totalY, { width: CONTENT_W * 0.55 });
  doc.text(`${currencySymbol} ${sale.total.toFixed(2)}`, MARGIN, totalY, { width: CONTENT_W, align: "right" });
  doc.moveDown(template === "compact" ? 0.45 : 0.8);
  if (detailed) {
    doc.save().strokeColor("#142d4e").lineWidth(0.5).moveTo(MARGIN, doc.y).lineTo(MARGIN + CONTENT_W, doc.y).stroke();
    doc.restore();
    doc.moveDown(0.35);
    centerLine(doc, "PAYMENT SUMMARY", { bold: true, size: 8 });
    doc.moveDown(0.25);
  }

  // ---- Payments ----
  if (sale.payments && sale.payments.length > 1) {
    sale.payments.forEach((p) => {
      receiptKeyValue(doc, sinhala ? SI.paymentName(p.method) : p.method.toUpperCase(), `${currencySymbol}${p.amount.toFixed(2)}`, { font });
      doc.moveDown(0.3);
    });
  } else {
    receiptKeyValue(doc, sinhala ? SI.paymentName(sale.paymentMethod) : sale.paymentMethod.toUpperCase(), `${currencySymbol}${sale.amountPaid.toFixed(2)}`, { font });
    doc.moveDown(0.3);
  }
  if (template === "modern" || detailed || sinhala) {
    receiptKeyValue(doc, sinhala ? SI.tendered : "Tendered Total", `${currencySymbol}${sale.amountPaid.toFixed(2)}`, { font });
    doc.moveDown(0.3);
  }
  if (sale.change > 0) {
    receiptKeyValue(doc, sinhala ? SI.change : compact ? "Balance" : "Change", `${currencySymbol}${sale.change.toFixed(2)}`, { font });
    doc.moveDown(0.3);
  }
  bodyLine(doc, sinhala ? `${SI.items}: ${sale.items.length}   ${SI.units}: ${totalUnits}` : `Total Items: ${sale.items.length}   Total Units: ${totalUnits}`, { font });
  doc.moveDown(0.4);
  if (compact && sale.couponCode) {
    divider(doc, template);
    centerLine(doc, "PROMOTIONS APPLIED", { bold: true, size: 7.5 });
    doc.moveDown(0.2);
    receiptKeyValue(doc, sale.couponCode, sale.discount > 0 ? `${currencySymbol}${sale.discount.toFixed(2)}` : "", { size: 7.5 });
    doc.moveDown(0.25);
  }

  // ---- Loyalty ----
  if (sale.customer) {
    divider(doc, template);
    doc.moveDown(0.35);
    if (sale.pointsRedeemed > 0) {
      receiptKeyValue(doc, sinhala ? "භාවිත කළ ලකුණු" : "Points redeemed", `-${sale.pointsRedeemed}`, { font });
      doc.moveDown(0.3);
    }
    if (sale.pointsEarned > 0) {
      receiptKeyValue(doc, sinhala ? "ලැබුණු ලකුණු" : "Points earned", `+${sale.pointsEarned}`, { font });
      doc.moveDown(0.3);
    }
    receiptKeyValue(doc, sinhala ? "ලකුණු ශේෂය" : "Points balance", `${sale.customer.loyaltyPoints}`, { bold: true, font });
    doc.moveDown(0.4);
  }

  divider(doc, template);
  doc.moveDown(0.4);
  centerLine(doc, billFooter, { bold: true, size: compact ? 13 : 9, font });
  doc.moveDown(0.4);
  divider(doc, template);
  doc.moveDown(0.35);
  if (template === "modern") {
    drawReceiptBarcode(doc, sale.receiptNo);
    centerLine(doc, `${sale.receiptNo}   ${dateText}   ${timeText}   ${sale.cashier?.name || ""}`, { size: 6.5 });
  } else {
    centerLine(doc, `${sinhala ? `${SI.ref}:` : "Ref Number:"} ${sale.receiptNo}`, { size: 7.5, font });
  }

  if (sale.status === "refunded") {
    doc.moveDown(0.4);
    centerLine(doc, sinhala ? `*** ${SI.refunded} ***` : "*** REFUNDED ***", { bold: true, size: 9, font });
  }

  if (shopWebsite && (detailed || sinhala || template === "modern")) {
    doc.moveDown(0.6);
    centerLine(doc, `${shopName} - ${shopWebsite}`, { size: 7, font });
  }

  doc.end();
};
