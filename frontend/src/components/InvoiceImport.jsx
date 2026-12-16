import { useRef, useState } from "react";
import api from "../api/axios.js";
import Icon from "./Icon.jsx";
import { makeInvoiceRows, parseInvoiceText } from "../utils/invoiceImport.js";

const MAX_FILE_SIZE = 15 * 1024 * 1024;
const MAX_PDF_PAGES = 8;

function groupPdfText(items) {
  const lines = new Map();
  for (const item of items) {
    if (!item.str?.trim()) continue;
    const y = Math.round(item.transform?.[5] || 0);
    const line = lines.get(y) || [];
    line.push({ x: item.transform?.[4] || 0, text: item.str });
    lines.set(y, line);
  }
  return [...lines.entries()]
    .sort(([yA], [yB]) => yB - yA)
    .map(([, line]) => line.sort((a, b) => a.x - b.x).map((item) => item.text).join(" ").trim())
    .filter(Boolean)
    .join("\n");
}

async function extractPdfText(file, onProgress) {
  const [pdfjs, workerModule] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
  const pdfDocument = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  if (pdfDocument.numPages > MAX_PDF_PAGES) {
    await pdfDocument.destroy();
    throw new Error(`This PDF has ${pdfDocument.numPages} pages. Please upload a bill with ${MAX_PDF_PAGES} pages or fewer.`);
  }

  try {
    let text = "";
    const pages = [];
    for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
      const page = await pdfDocument.getPage(pageNumber);
      const content = await page.getTextContent();
      const pageText = groupPdfText(content.items);
      pages.push(page);
      text += `${pageText}\n`;
      onProgress(Math.round((pageNumber / pdfDocument.numPages) * 35), `Reading PDF page ${pageNumber} of ${pdfDocument.numPages}`);
    }

    if (parseInvoiceText(text).length > 0) return text;

    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng", 1, {
      logger: (event) => {
        if (event.status === "recognizing text") {
          onProgress(35 + Math.round(event.progress * 55), "Reading scanned bill");
        }
      },
    });
    try {
      const scannedText = [];
      for (let index = 0; index < pages.length; index += 1) {
        const page = pages[index];
        const viewport = page.getViewport({ scale: 1.6 });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Could not prepare this PDF page for text recognition.");
        await page.render({ canvasContext: context, viewport }).promise;
        const result = await worker.recognize(canvas);
        scannedText.push(result.data.text);
        onProgress(35 + Math.round(((index + 1) / pages.length) * 55), `Reading scanned page ${index + 1} of ${pages.length}`);
        canvas.width = 0;
        canvas.height = 0;
      }
      return scannedText.join("\n");
    } finally {
      await worker.terminate();
    }
  } finally {
    await pdfDocument.destroy();
  }
}

async function extractImageText(file, onProgress) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    logger: (event) => {
      if (event.status === "recognizing text") {
        onProgress(Math.round(event.progress * 90), "Reading bill image");
      }
    },
  });
  try {
    const result = await worker.recognize(file);
    return result.data.text;
  } finally {
    await worker.terminate();
  }
}

function Field({ value, label, onChange, type = "text", min, step }) {
  return (
    <input
      aria-label={label}
      type={type}
      min={min}
      step={step}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="invoice-field"
    />
  );
}

export default function InvoiceImport({ onImported }) {
  const fileInputRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ value: 0, label: "" });
  const [saving, setSaving] = useState(false);

  const updateRow = (id, patch) => {
    setRows((current) => current.map((row) => row.id === id ? { ...row, ...patch } : row));
  };

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError("");
    setRows([]);
    setFileName(file.name);
    if (file.size > MAX_FILE_SIZE) {
      setError("File is too large. Choose a PDF or image under 15 MB.");
      return;
    }

    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    const isImage = ["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!isPdf && !isImage) {
      setError("Choose a PDF, JPG, PNG or WebP bill.");
      return;
    }

    setBusy(true);
    setProgress({ value: 2, label: isPdf ? "Opening PDF" : "Preparing image" });
    try {
      const text = isPdf
        ? await extractPdfText(file, (value, label) => setProgress({ value, label }))
        : await extractImageText(file, (value, label) => setProgress({ value, label }));
      const parsed = parseInvoiceText(text);
      setProgress({ value: 100, label: "Review extracted items" });
      setRows(makeInvoiceRows(parsed));
      if (parsed.length === 0) {
        setError("We couldn't identify product rows. You can add rows manually, or try a clearer image or text-based PDF.");
      }
    } catch (processingError) {
      console.error("Bill import failed:", processingError);
      setError(processingError.message || "Could not read this bill. Try another PDF or image.");
    } finally {
      setBusy(false);
    }
  };

  const addManualRow = () => {
    const id = `${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    setError("");
    setRows((current) => [
      ...current,
      {
        id,
        name: "",
        sku: `BILL-${id}`,
        category: "",
        quantity: "1",
        cost: "0",
        price: "",
        raw: "",
        selected: true,
        status: "",
      },
    ]);
  };

  const importSelected = async () => {
    const selectedRows = rows.filter((row) => row.selected && row.status !== "Imported");
    const invalidRow = selectedRows.find((row) =>
      !row.name.trim() ||
      !row.sku.trim() ||
      row.price === "" ||
      !Number.isFinite(Number(row.price)) ||
      Number(row.price) < 0 ||
      !Number.isFinite(Number(row.cost)) ||
      Number(row.cost) < 0 ||
      !Number.isInteger(Number(row.quantity)) ||
      Number(row.quantity) < 1
    );
    if (invalidRow) {
      setError(`Check the name, SKU, sale price and cost, and enter a whole quantity of at least 1 for "${invalidRow.name || "unnamed item"}".`);
      return;
    }
    if (selectedRows.length === 0) {
      setError("Select at least one product to import.");
      return;
    }

    setSaving(true);
    setError("");
    let successes = 0;
    for (let index = 0; index < selectedRows.length; index += 1) {
      const row = selectedRows[index];
      updateRow(row.id, { status: "Saving..." });
      try {
        await api.post("/products", {
          name: row.name.trim(),
          sku: row.sku.trim(),
          category: row.category.trim() || "General",
          price: Number(row.price),
          cost: Number(row.cost),
          stock: Number(row.quantity),
          lowStockThreshold: 5,
          discountType: "amount",
          discountValue: 0,
          initialStockIntake: { notes: `Added from bill: ${fileName}` },
        });
        updateRow(row.id, { status: "Imported" });
        successes += 1;
      } catch (saveError) {
        updateRow(row.id, { status: saveError.response?.data?.message || "Could not save this product" });
      }
      setProgress({ value: Math.round(((index + 1) / selectedRows.length) * 100), label: `Saving product ${index + 1} of ${selectedRows.length}` });
    }
    setSaving(false);
    if (successes > 0) onImported();
    if (successes === selectedRows.length) {
      setProgress({ value: 100, label: `${successes} product${successes === 1 ? "" : "s"} added` });
    } else {
      setError(`${successes} of ${selectedRows.length} products were added. Correct the highlighted rows and retry.`);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mb-5 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-brand shadow-sm hover:border-emerald-500 hover:bg-slate-50"
      >
        <span className="grid h-6 w-6 place-items-center rounded-lg bg-emerald-100 text-emerald-700"><Icon name="upload" className="h-4 w-4" /></span>
        Add products from bill
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#242b25]/45 p-3 backdrop-blur-sm sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy && !saving) setOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="invoice-import-title"
            className="invoice-dialog flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-7 sm:py-5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-700">Product import</p>
                <h2 id="invoice-import-title" className="mt-1 text-xl font-bold tracking-tight text-slate-900">Add items from a bill</h2>
                <p className="mt-1 text-xs leading-5 text-slate-500">Extract items, review each field, then add them to your catalog.</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={busy || saving}
                aria-label="Close bill import"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gray-100 text-slate-500 hover:bg-slate-200"
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </header>

            <div className="invoice-dialog-body flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 sm:flex-row sm:items-center sm:px-5">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Upload a supplier bill</p>
                  <p className="mt-1 text-xs text-slate-500">PDF or JPG, PNG, WebP · up to 15 MB · processed in your browser</p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp"
                  onChange={handleFile}
                  className="sr-only"
                />
                <button
                  type="button"
                  disabled={busy || saving}
                  onClick={() => fileInputRef.current?.click()}
                  className="shrink-0 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                >
                  <span className="inline-flex items-center gap-2"><Icon name="upload" className="h-4 w-4" />{busy ? "Reading bill..." : "Choose PDF or image"}</span>
                </button>
              </div>

              {fileName && <p className="text-xs text-slate-500">File: <span className="font-medium text-slate-900">{fileName}</span></p>}
              {(busy || saving) && (
                <div className="space-y-2" aria-live="polite">
                  <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${progress.value}%` }} />
                  </div>
                  <p className="text-xs text-slate-500">{progress.label}</p>
                </div>
              )}
              {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

              {rows.length === 0 && !busy && (
                <button type="button" onClick={addManualRow} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-brand hover:bg-slate-50">
                  <span className="inline-flex items-center gap-2"><Icon name="plus" className="h-4 w-4" />Add a product manually</span>
                </button>
              )}

              {rows.length > 0 && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">Review products <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">{rows.length}</span></h3>
                      <p className="mt-1 text-xs text-slate-500">Bill cost and quantity are suggestions. Set a sale price before importing.</p>
                    </div>
                    <button type="button" onClick={addManualRow} disabled={saving} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-brand hover:bg-slate-50">
                      <span className="inline-flex items-center gap-2"><Icon name="plus" className="h-4 w-4" />Add row</span>
                    </button>
                  </div>

                  <div className="invoice-table-scroll overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full min-w-[980px] text-left text-xs">
                      <thead className="bg-slate-100 text-[10px] uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-3 py-3">Use</th>
                          <th className="px-3 py-3">Product name</th>
                          <th className="px-3 py-3">SKU</th>
                          <th className="px-3 py-3">Category</th>
                          <th className="px-3 py-3">Qty</th>
                          <th className="px-3 py-3">Bill cost</th>
                          <th className="px-3 py-3">Sale price *</th>
                          <th className="px-3 py-3">Import status</th>
                          <th className="px-3 py-3" />
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row) => (
                          <tr key={row.id} className="border-t border-slate-200 align-top">
                            <td className="px-3 py-3">
                              <input
                                type="checkbox"
                                aria-label={`Import ${row.name || "product"}`}
                                checked={row.selected}
                                disabled={row.status === "Imported" || saving}
                                onChange={(event) => updateRow(row.id, { selected: event.target.checked })}
                                className="mt-2 accent-emerald-500"
                              />
                            </td>
                            <td className="px-3 py-2"><Field label="Product name" value={row.name} onChange={(name) => updateRow(row.id, { name })} /></td>
                            <td className="px-3 py-2"><Field label="SKU" value={row.sku} onChange={(sku) => updateRow(row.id, { sku })} /></td>
                            <td className="px-3 py-2"><Field label="Category" value={row.category} onChange={(category) => updateRow(row.id, { category })} /></td>
                            <td className="px-3 py-2"><Field label="Quantity" type="number" min="0" step="1" value={row.quantity} onChange={(quantity) => updateRow(row.id, { quantity })} /></td>
                            <td className="px-3 py-2"><Field label="Bill cost" type="number" min="0" step="0.01" value={row.cost} onChange={(cost) => updateRow(row.id, { cost })} /></td>
                            <td className="px-3 py-2"><Field label="Sale price" type="number" min="0" step="0.01" value={row.price} onChange={(price) => updateRow(row.id, { price })} /></td>
                            <td className="max-w-56 px-3 py-3">
                              <span className={row.status === "Imported" ? "text-green-700" : row.status && row.status !== "Saving..." ? "text-red-700" : "text-slate-500"}>
                                {row.status || row.raw || "Ready to import"}
                              </span>
                            </td>
                            <td className="px-3 py-2">
                              <button type="button" onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))} disabled={saving || row.status === "Imported"} aria-label={`Remove ${row.name || "row"}`} className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-40"><Icon name="trash" className="h-4 w-4" /></button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            <footer className="flex flex-col-reverse justify-between gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:px-7">
              <p className="text-xs text-slate-500">Invoice text is processed locally and isn’t uploaded.</p>
              <div className="flex justify-end gap-2">
                <button type="button" disabled={busy || saving} onClick={() => setOpen(false)} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-500 hover:bg-slate-100">
                  Close
                </button>
                <button type="button" disabled={busy || saving || rows.length === 0} onClick={importSelected} className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50">
                  {saving ? "Adding products..." : "Add selected products"}
                </button>
              </div>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
