import PDFDocument from "pdfkit";

const WIDTH = 227; // ~80mm thermal receipt
const MARGIN = 12;
const CONTENT_W = WIDTH - MARGIN * 2;
const BRAND = "#2563eb"; // matches the app's brand blue

const divider = (doc, style = "solid", color = "#cccccc") => {
  const y = doc.y + 2;
  doc
    .save()
    .lineWidth(0.75)
    .dash(style === "dashed" ? 2 : 1000, { space: style === "dashed" ? 2 : 0 })
    .moveTo(MARGIN, y)
    .lineTo(WIDTH - MARGIN, y)
    .strokeColor(color)
    .stroke()
    .undash()
    .restore();
  doc.y = y + 5;
};

const row = (doc, left, right, opts = {}) => {
  const { bold = false, size = 8, color = "#111111" } = opts;
  doc.fontSize(size).fillColor(color).font(bold ? "Helvetica-Bold" : "Helvetica");
  const y = doc.y;
  doc.text(left, MARGIN, y, { width: CONTENT_W * 0.62, continued: false });
  doc.text(right, MARGIN, y, { width: CONTENT_W, align: "right" });
};

export const generateReceiptPDF = (sale, res) => {
  const doc = new PDFDocument({ size: [WIDTH, 780], margin: 0, autoFirstPage: true });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename=receipt-${sale.receiptNo}.pdf`);
  doc.pipe(res);

  // ---- Top brand bar ----
  doc.save().rect(0, 0, WIDTH, 6).fillColor(BRAND).fill().restore();
  doc.y = 16;

  // ---- Header ----
  doc.fontSize(17).font("Helvetica-Bold").fillColor(BRAND).text("MY SHOP POS", MARGIN, doc.y, { width: CONTENT_W, align: "center" });
  doc.fontSize(7.5).font("Helvetica").fillColor("#777777").text("Thank you for shopping with us", MARGIN, doc.y + 2, { width: CONTENT_W, align: "center" });
  doc.moveDown(0.5);

  // Receipt number as a bold, easy-to-scan badge line
  doc.fontSize(10).font("Helvetica-Bold").fillColor("#111111").text(sale.receiptNo, MARGIN, doc.y, { width: CONTENT_W, align: "center" });
  doc.moveDown(0.5);
  divider(doc);

  // ---- Meta ----
  doc.x = MARGIN;
  doc.fontSize(8).fillColor("#333333").font("Helvetica");
  row(doc, "Date", new Date(sale.createdAt).toLocaleString());
  doc.moveDown(0.3);
  row(doc, "Cashier", sale.cashier?.name || "N/A");
  doc.moveDown(0.3);
  row(doc, "Customer", sale.customerName);
  doc.moveDown(0.5);
  divider(doc, "dashed");

  // ---- Items ----
  doc.fontSize(7.5).font("Helvetica-Bold").fillColor("#999999");
  doc.text("ITEM", MARGIN, doc.y, { width: CONTENT_W * 0.6 });
  doc.text("TOTAL", MARGIN, doc.y - doc.currentLineHeight(), { width: CONTENT_W, align: "right" });
  doc.moveDown(0.3);
  divider(doc, "dashed");

  sale.items.forEach((item, idx) => {
    doc.fontSize(8.5).font("Helvetica-Bold").fillColor("#111111");
    doc.text(item.name, MARGIN, doc.y, { width: CONTENT_W });
    doc.moveDown(0.05);
    doc.fontSize(7.5).font("Helvetica").fillColor("#666666");
    const unitLine = `${item.quantity} x Rs.${item.price.toFixed(2)}`;
    const discountLine = item.lineDiscount > 0
      ? `  (-Rs.${item.lineDiscount.toFixed(2)} ${item.discountType === "percent" ? `${item.discountValue}%` : "off"})`
      : "";
    doc.text(unitLine, MARGIN, doc.y, { width: CONTENT_W * 0.55, continued: false });
    if (discountLine) {
      doc.fillColor("#c2410c").fontSize(7).text(discountLine.trim(), MARGIN, doc.y - doc.currentLineHeight(), { width: CONTENT_W, align: "left", indent: CONTENT_W * 0.42 });
    }
    doc.font("Helvetica-Bold").fillColor("#111111").fontSize(8.5).text(`Rs.${item.subtotal.toFixed(2)}`, MARGIN, doc.y - doc.currentLineHeight(), { width: CONTENT_W, align: "right" });
    doc.moveDown(0.3);
    if (idx < sale.items.length - 1) {
      doc.save().lineWidth(0.4).strokeColor("#eeeeee").moveTo(MARGIN, doc.y).lineTo(WIDTH - MARGIN, doc.y).stroke().restore();
      doc.moveDown(0.25);
    }
  });

  divider(doc, "dashed");

  // ---- Totals ----
  doc.moveDown(0.2);
  row(doc, "Subtotal", `Rs.${sale.subtotal.toFixed(2)}`);
  doc.moveDown(0.35);
  if (sale.discount > 0) {
    row(doc, "Discount", `-Rs.${sale.discount.toFixed(2)}`, { color: "#c2410c" });
    doc.moveDown(0.35);
  }
  doc.moveDown(0.25);

  // Boxed total, rounded, brand-colored
  const boxY = doc.y;
  doc.save().roundedRect(MARGIN, boxY, CONTENT_W, 26, 4).fillColor(BRAND).fill().restore();
  doc.fillColor("#ffffff").fontSize(11).font("Helvetica-Bold");
  doc.text("TOTAL", MARGIN + 8, boxY + 8, { width: CONTENT_W * 0.5 });
  doc.text(`Rs.${sale.total.toFixed(2)}`, MARGIN, boxY + 8, { width: CONTENT_W - 8, align: "right" });
  doc.y = boxY + 26 + 10;
  doc.fillColor("#111111");

  // ---- Payments ----
  doc.fontSize(8).font("Helvetica");
  if (sale.payments && sale.payments.length > 1) {
    sale.payments.forEach((p) => {
      row(doc, `Paid (${p.method})`, `Rs.${p.amount.toFixed(2)}`);
      doc.moveDown(0.3);
    });
  } else {
    row(doc, `Paid (${sale.paymentMethod})`, `Rs.${sale.amountPaid.toFixed(2)}`);
    doc.moveDown(0.3);
  }
  row(doc, "Change", `Rs.${sale.change.toFixed(2)}`, { bold: true });
  doc.moveDown(0.5);

  // ---- Loyalty ----
  if (sale.customer) {
    divider(doc, "dashed");
    doc.fontSize(7.5).fillColor("#666666").font("Helvetica");
    if (sale.pointsRedeemed > 0) {
      row(doc, "Points redeemed", `-${sale.pointsRedeemed}`);
      doc.moveDown(0.3);
    }
    if (sale.pointsEarned > 0) {
      row(doc, "Points earned", `+${sale.pointsEarned}`, { color: BRAND });
      doc.moveDown(0.3);
    }
    row(doc, "Points balance", `${sale.customer.loyaltyPoints}`, { bold: true });
    doc.moveDown(0.5);
  }

  divider(doc);
  doc.fontSize(9.5).font("Helvetica-Bold").fillColor(BRAND).text("Thank you! Come again.", MARGIN, doc.y, { width: CONTENT_W, align: "center" });
  if (sale.status === "refunded") {
    doc.moveDown(0.3);
    doc.fontSize(8).font("Helvetica-Bold").fillColor("#dc2626").text("*** REFUNDED ***", MARGIN, doc.y, { width: CONTENT_W, align: "center" });
  }

  // ---- Cut line ----
  doc.moveDown(0.8);
  doc.fontSize(8).font("Helvetica").fillColor("#bbbbbb").text("✂ - - - - - - - - - - - - - - - - - - - - - -", MARGIN, doc.y, { width: CONTENT_W, align: "center" });

  doc.end();
};
