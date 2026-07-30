import { useState, useEffect } from "react";
import Layout from "../components/Layout.jsx";
import api from "../api/axios.js";

const emptyForm = { name: "", sku: "", category: "", price: "", cost: "", stock: "", lowStockThreshold: 5 };

export default function Inventory() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");

  const load = async () => {
    const res = await api.get("/products", { params: search ? { search } : {} });
    setProducts(res.data);
  };

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [search]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        cost: Number(form.cost || 0),
        stock: Number(form.stock),
        lowStockThreshold: Number(form.lowStockThreshold || 5),
      };
      if (editingId) {
        await api.put(`/products/${editingId}`, payload);
      } else {
        await api.post("/products", payload);
      }
      setForm(emptyForm);
      setEditingId(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Save failed");
    }
  };

  const edit = (p) => {
    setEditingId(p._id);
    setForm({
      name: p.name, sku: p.sku, category: p.category, price: p.price,
      cost: p.cost, stock: p.stock, lowStockThreshold: p.lowStockThreshold,
    });
  };

  const remove = async (id) => {
    if (!confirm("Deactivate this product?")) return;
    await api.delete(`/products/${id}`);
    load();
  };

  return (
    <Layout>
      <h1 className="text-xl font-bold mb-4">Inventory</h1>
      <div className="grid grid-cols-3 gap-6">
        <form onSubmit={submit} className="bg-white border rounded-xl p-4 space-y-2 h-fit">
          <h2 className="font-semibold text-sm">{editingId ? "Edit Product" : "Add Product"}</h2>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <input required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input required placeholder="SKU" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input required type="number" step="0.01" placeholder="Price" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input type="number" step="0.01" placeholder="Cost" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input required type="number" placeholder="Stock" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input type="number" placeholder="Low stock threshold" value={form.lowStockThreshold} onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <div className="flex gap-2">
            <button className="flex-1 bg-brand text-white rounded-lg py-1.5 text-sm">{editingId ? "Update" : "Add"}</button>
            {editingId && (
              <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }} className="text-sm text-gray-500 px-3">Cancel</button>
            )}
          </div>
        </form>

        <div className="col-span-2">
          <input placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm mb-3" />
          <div className="bg-white border rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs text-gray-500">
                <tr>
                  <th className="p-3">Name</th><th className="p-3">SKU</th><th className="p-3">Price</th><th className="p-3">Stock</th><th className="p-3"></th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p._id} className="border-t">
                    <td className="p-3">{p.name}</td>
                    <td className="p-3 text-gray-500">{p.sku}</td>
                    <td className="p-3">Rs. {p.price.toFixed(2)}</td>
                    <td className={`p-3 ${p.stock <= p.lowStockThreshold ? "text-red-600 font-medium" : ""}`}>{p.stock}</td>
                    <td className="p-3 text-right space-x-2">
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
