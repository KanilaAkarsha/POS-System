import { useState, useEffect } from "react";
import Layout from "../components/Layout.jsx";
import api from "../api/axios.js";
import { generateEAN13, printBarcodeLabels } from "../utils/printing.js";

const emptyForm = { name: "", sku: "", barcode: "", category: "", price: "", cost: "", stock: "", lowStockThreshold: 5, discountType: "amount", discountValue: 0 };

export default function Inventory() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [savedInfo, setSavedInfo] = useState(null); // echoes exactly what the server saved
  const [stockDelta, setStockDelta] = useState({}); // { [productId]: "5" }

  const load = async () => {
    const res = await api.get("/products", { params: search ? { search } : {} });
    console.log("[Inventory load] products fetched:", res.data.map((p) => ({ name: p.name, discountType: p.discountType, discountValue: p.discountValue })));
    setProducts(res.data);
  };

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [search]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSavedInfo(null);
    try {
      const payload = {
        ...form,
        barcode: form.barcode || undefined,
        price: Number(form.price),
        cost: Number(form.cost || 0),
        stock: Number(form.stock),
        lowStockThreshold: Number(form.lowStockThreshold || 5),
        discountType: form.discountType,
        discountValue: Number(form.discountValue || 0),
      };
      console.log("[Inventory submit] editingId:", editingId, "payload:", payload);
      let saved;
      if (editingId) {
        const res = await api.put(`/products/${editingId}`, payload);
        saved = res.data;
      } else {
        const res = await api.post("/products", payload);
        saved = res.data;
      }
      console.log("[Inventory submit] server response:", saved);
      setSavedInfo(saved); // this is the server's own record, not our local form guess
      setForm(emptyForm);
      setEditingId(null);
      load();
    } catch (err) {
      console.error("[Inventory submit] error:", err.response?.status, err.response?.data || err.message);
      setError(err.response?.data?.message || "Save failed");
    }
  };

  const edit = (p) => {
    setEditingId(p._id);
    setForm({
      name: p.name, sku: p.sku, barcode: p.barcode || "", category: p.category, price: p.price,
      cost: p.cost, stock: p.stock, lowStockThreshold: p.lowStockThreshold,
      discountType: p.discountType || "amount", discountValue: p.discountValue || 0,
    });
  };

  const remove = async (id) => {
    if (!confirm("Deactivate this product?")) return;
    await api.delete(`/products/${id}`);
    load();
  };

  const printLabel = (p) => {
    if (!p.barcode) return alert("This product has no barcode yet — add one (or Generate) and save first.");
    printBarcodeLabels(p);
  };

  const adjustStock = async (id, delta) => {
    if (!delta) return;
    try {
      await api.patch(`/products/${id}/stock`, { delta });
      load();
    } catch (err) {
      alert(err.response?.data?.message || "Stock update failed");
    }
  };

  const removeDiscount = async (p) => {
    if (!confirm(`Remove the discount on "${p.name}"?`)) return;
    try {
      await api.put(`/products/${p._id}`, {
        name: p.name,
        sku: p.sku,
        barcode: p.barcode,
        category: p.category,
        price: p.price,
        cost: p.cost,
        stock: p.stock,
        lowStockThreshold: p.lowStockThreshold,
        discountType: "amount",
        discountValue: 0,
      });
      load();
    } catch (err) {
      alert(err.response?.data?.message || "Could not remove discount");
    }
  };

  return (
    <Layout>
      <h1 className="text-xl font-bold mb-4">Inventory</h1>
      <div className="grid grid-cols-3 gap-6">
        <form onSubmit={submit} className="bg-white border rounded-xl p-4 space-y-2 h-fit">
          <h2 className="font-semibold text-sm">{editingId ? "Edit Product" : "Add Product"}</h2>
          {error && <p className="text-xs text-red-600">{error}</p>}
          {savedInfo && (
            <div className="text-xs bg-green-50 border border-green-200 text-green-800 rounded-lg p-2">
              Saved "{savedInfo.name}" — server has discount:{" "}
              {savedInfo.discountValue > 0
                ? savedInfo.discountType === "percent"
                  ? `${savedInfo.discountValue}% off`
                  : `Rs.${savedInfo.discountValue} off/unit`
                : "none"}
            </div>
          )}
          <input required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input required placeholder="SKU" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <div className="flex gap-1">
            <input placeholder="Barcode (scan, type, or generate)" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} className="flex-1 border rounded-lg px-2 py-1.5 text-sm" />
            <button type="button" onClick={() => setForm({ ...form, barcode: generateEAN13() })} className="text-xs bg-gray-100 hover:bg-gray-200 rounded-lg px-2">Generate</button>
          </div>
          <input placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input required type="number" step="0.01" placeholder="Price" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input type="number" step="0.01" placeholder="Cost" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input required type="number" placeholder="Stock" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input type="number" placeholder="Low stock threshold" value={form.lowStockThreshold} onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <div>
            <label className="text-xs text-gray-500">Discount (admin-set, applies automatically at checkout)</label>
            <div className="flex gap-1 mt-1">
              <select value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })} className="border rounded-lg px-2 py-1.5 text-sm">
                <option value="amount">Rs. off / unit</option>
                <option value="percent">% off</option>
              </select>
              <input type="number" min="0" placeholder="0" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: e.target.value })} className="flex-1 border rounded-lg px-2 py-1.5 text-sm" />
            </div>
          </div>
          <div className="flex gap-2">
            <button className="flex-1 bg-brand text-white rounded-lg py-1.5 text-sm">{editingId ? "Update" : "Add"}</button>
            {editingId && (
              <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }} className="text-sm text-gray-500 px-3">Cancel</button>
            )}
          </div>
        </form>

        <div className="col-span-2">
          <div className="flex gap-2 mb-3">
            <input placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)} className="flex-1 border rounded-lg px-3 py-2 text-sm" />
            <button
              onClick={() => {
                const withBarcodes = products.filter((p) => p.barcode);
                if (withBarcodes.length === 0) return alert("No products with barcodes to print.");
                printBarcodeLabels(withBarcodes);
              }}
              className="text-sm bg-gray-100 hover:bg-gray-200 px-3 rounded-lg whitespace-nowrap"
            >
              Print All Labels
            </button>
          </div>
          <div className="bg-white border rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs text-gray-500">
                <tr>
                  <th className="p-3">Name</th><th className="p-3">SKU</th><th className="p-3">Barcode</th><th className="p-3">Price</th><th className="p-3">Discount</th><th className="p-3">Stock</th><th className="p-3">Adjust Stock</th><th className="p-3"></th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p._id} className="border-t">
                    <td className="p-3">{p.name}</td>
                    <td className="p-3 text-gray-500">{p.sku}</td>
                    <td className="p-3 text-gray-400">{p.barcode || "—"}</td>
                    <td className="p-3">Rs. {p.price.toFixed(2)}</td>
                    <td className="p-3 text-xs">
                      {p.discountValue > 0 ? (
                        <div className="flex items-center gap-1.5">
                          <span className="text-orange-600 font-medium">
                            {p.discountType === "percent" ? `${p.discountValue}% off` : `Rs.${p.discountValue} off/unit`}
                          </span>
                          <button onClick={() => removeDiscount(p)} className="text-gray-400 hover:text-red-500" title="Remove discount">
                            ✕
                          </button>
                        </div>
                      ) : (
                        <span className="text-gray-300">none</span>
                      )}
                    </td>
                    <td className={`p-3 ${p.stock <= p.lowStockThreshold ? "text-red-600 font-medium" : ""}`}>{p.stock}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          placeholder="Qty"
                          value={stockDelta[p._id] || ""}
                          onChange={(e) => setStockDelta({ ...stockDelta, [p._id]: e.target.value })}
                          className="w-16 border rounded px-1 py-1 text-xs"
                        />
                        <button
                          onClick={() => { adjustStock(p._id, Number(stockDelta[p._id] || 0)); setStockDelta({ ...stockDelta, [p._id]: "" }); }}
                          className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded"
                          title="Add stock"
                        >
                          +
                        </button>
                        <button
                          onClick={() => { adjustStock(p._id, -Number(stockDelta[p._id] || 0)); setStockDelta({ ...stockDelta, [p._id]: "" }); }}
                          className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded"
                          title="Remove stock"
                        >
                          −
                        </button>
                      </div>
                    </td>
                    <td className="p-3 text-right space-x-2">
                      <button onClick={() => printLabel(p)} className="text-brand text-xs">Label</button>
                      <button onClick={() => edit(p)} className="text-brand text-xs">Edit</button>
                      <button onClick={() => remove(p._id)} className="text-red-500 text-xs">Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Layout>
  );
}
