import PDFDocument from "pdfkit";

export const generateReceiptPDF = (sale, res) => {
  const doc = new PDFDocument({ size: [227, 500], margin: 10 }); // ~80mm receipt width
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename=receipt-${sale.receiptNo}.pdf`);
  doc.pipe(res);

  doc.fontSize(14).text("MY SHOP POS", { align: "center" });
  doc.fontSize(8).text("Thank you for shopping with us", { align: "center" });
  doc.moveDown(0.5);
  doc.fontSize(8).text(`Receipt: ${sale.receiptNo}`);
  doc.text(`Date: ${new Date(sale.createdAt).toLocaleString()}`);
  doc.text(`Cashier: ${sale.cashier?.name || "N/A"}`);
  doc.text(`Customer: ${sale.customerName}`);
  doc.moveDown(0.5);
  doc.text("--------------------------------");

  sale.items.forEach((item) => {
    doc.text(`${item.name}`);
    doc.text(`  ${item.quantity} x ${item.price.toFixed(2)} = ${item.subtotal.toFixed(2)}`);
  });

  doc.text("--------------------------------");
  doc.text(`Subtotal: ${sale.subtotal.toFixed(2)}`);
  doc.text(`Discount: ${sale.discount.toFixed(2)}`);
  doc.text(`Tax: ${sale.tax.toFixed(2)}`);
  doc.fontSize(10).text(`TOTAL: ${sale.total.toFixed(2)}`);
  doc.fontSize(8).text(`Paid (${sale.paymentMethod}): ${sale.amountPaid.toFixed(2)}`);
  doc.text(`Change: ${sale.change.toFixed(2)}`);
  doc.moveDown(0.5);
  doc.text("--------------------------------");
  doc.text("Thank you! Come again.", { align: "center" });

  doc.end();
};
