import PDFDocument from "pdfkit";

const WIDTH = 227; // ~80mm thermal receipt
const MARGIN = 12;
const CONTENT_W = WIDTH - MARGIN * 2;

const divider = (doc, style = "solid") => {
  const y = doc.y + 2;
  doc
    .save()
    .lineWidth(0.75)
    .dash(style === "dashed" ? 2 : 1000, { space: style === "dashed" ? 2 : 0 })
    .moveTo(MARGIN, y)
    .lineTo(WIDTH - MARGIN, y)
    .strokeColor("#999999")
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
  const doc = new PDFDocument({ size: [WIDTH, 750], margin: MARGIN, autoFirstPage: true });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename=receipt-${sale.receiptNo}.pdf`);
  doc.pipe(res);

  // ---- Header ----
  doc.fontSize(16).font("Helvetica-Bold").fillColor("#111111").text("MY SHOP POS", { align: "center" });
  doc.fontSize(7.5).font("Helvetica").fillColor("#666666").text("Thank you for shopping with us", { align: "center" });
  doc.moveDown(0.6);
  divider(doc);

  // ---- Meta ----
  doc.fontSize(8).fillColor("#333333").font("Helvetica");
  row(doc, "Receipt", sale.receiptNo);
  doc.moveDown(0.3);
  row(doc, "Date", new Date(sale.createdAt).toLocaleString());
  doc.moveDown(0.3);
  row(doc, "Cashier", sale.cashier?.name || "N/A");
  doc.moveDown(0.3);
  row(doc, "Customer", sale.customerName);
  doc.moveDown(0.5);
  divider(doc, "dashed");

  // ---- Items ----
  doc.fontSize(7.5).font("Helvetica-Bold").fillColor("#666666");
  doc.text("ITEM", MARGIN, doc.y, { width: CONTENT_W * 0.6 });
  doc.text("TOTAL", MARGIN, doc.y - doc.currentLineHeight(), { width: CONTENT_W, align: "right" });
  doc.moveDown(0.3);
  divider(doc, "dashed");

  sale.items.forEach((item) => {
    doc.fontSize(8.5).font("Helvetica-Bold").fillColor("#111111");
    doc.text(item.name, MARGIN, doc.y, { width: CONTENT_W });
    doc.moveDown(0.05);
    doc.fontSize(7.5).font("Helvetica").fillColor("#555555");
    const unitLine = `${item.quantity} x Rs.${item.price.toFixed(2)}`;
    const discountLine = item.lineDiscount > 0
      ? `  (-Rs.${item.lineDiscount.toFixed(2)} ${item.discountType === "percent" ? `${item.discountValue}%` : "off"})`
      : "";
    doc.text(unitLine + discountLine, MARGIN, doc.y, { width: CONTENT_W * 0.7 });
    doc.font("Helvetica-Bold").fillColor("#111111").text(`Rs.${item.subtotal.toFixed(2)}`, MARGIN, doc.y - doc.currentLineHeight(), { width: CONTENT_W, align: "right" });
    doc.moveDown(0.45);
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
  doc.moveDown(0.2);

  // Boxed total
  const boxY = doc.y;
  doc.save().rect(MARGIN, boxY, CONTENT_W, 24).fillColor("#111111").fill().restore();
  doc.fillColor("#ffffff").fontSize(11).font("Helvetica-Bold");
  doc.text("TOTAL", MARGIN + 6, boxY + 7, { width: CONTENT_W * 0.5 });
  doc.text(`Rs.${sale.total.toFixed(2)}`, MARGIN, boxY + 7, { width: CONTENT_W - 6, align: "right" });
  doc.y = boxY + 24 + 8;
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
      row(doc, "Points earned", `+${sale.pointsEarned}`);
      doc.moveDown(0.3);
    }
    row(doc, "Points balance", `${sale.customer.loyaltyPoints}`, { bold: true });
    doc.moveDown(0.5);
  }

  divider(doc);
  doc.fontSize(9).font("Helvetica-Bold").fillColor("#111111").text("Thank you! Come again.", { align: "center" });
  doc.fontSize(7).font("Helvetica").fillColor("#999999").text(sale.status === "refunded" ? "*** REFUNDED ***" : " ", { align: "center" });

  doc.end();
};
