const ignoredLine = /^(?:invoice(?:\s+(?:number|no\.?|date|no))?|subtotal|grand total|total(?:\s+due)?|tax|vat|gst|discount|balance(?:\s+due)?|amount due|bill to|ship to|description|quantity|qty|unit price|rate|terms|thank you)$/i;
const numberPattern = /(?:Rs\.?|LKR|INR|USD|\$)?\s*-?\d[\d,]*(?:\.\d{1,2})?/gi;

const toNumber = (value) => Number(String(value).replace(/[^\d.-]/g, ""));

export function parseInvoiceText(text) {
  const lines = text.split(/\r?\n/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
  const rows = [];

  for (const line of lines) {
    if (line.length < 4) continue;
    const matches = [...line.matchAll(numberPattern)];
    if (!matches.length) continue;

    const fields = matches.slice(-3);
    const firstField = fields[0];
    const name = line
      .slice(0, firstField.index)
      .replace(/^\d{1,3}[.)]?\s+(?=[A-Za-z])/, "")
      .replace(/[\s|,:;#-]+$/, "")
      .trim();
    if (name.length < 2 || !/[a-z]/i.test(name) || ignoredLine.test(name)) continue;

    const values = fields.map((match) => toNumber(match[0])).filter(Number.isFinite);
    if (!values.length) continue;
    const quantity = values.length >= 3 ? values[0] : values.length === 2 ? values[0] : 1;
    const unitCost = values.length >= 3 ? values[1] : values[values.length - 1];
    if (quantity <= 0 || unitCost < 0 || quantity > 100000) continue;

    rows.push({ name, quantity: Math.round(quantity), cost: unitCost, raw: line });
  }

  return rows;
}

export function makeInvoiceRows(parsedRows) {
  const seed = Date.now().toString(36).toUpperCase();
  return parsedRows.map((row, index) => ({
    id: `${seed}-${index}`,
    name: row.name,
    sku: `BILL-${seed}-${index + 1}`,
    category: "",
    quantity: String(row.quantity),
    cost: String(row.cost),
    price: "",
    raw: row.raw,
    selected: true,
    status: "",
  }));
}
