import { useState, useEffect } from "react";
import Layout from "../components/Layout.jsx";
import Icon from "../components/Icon.jsx";
import PageHeader from "../components/PageHeader.jsx";
import api from "../api/axios.js";
import { SkeletonTableRows } from "../components/Skeleton.jsx";
import { formatMoney, formatShopDate, useShopSettings } from "../context/ShopSettingsContext.jsx";

const emptyForm = { name: "", phone: "", email: "", address: "", notes: "" };

export default function Suppliers() {
  const { settings } = useShopSettings();
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [intakes, setIntakes] = useState([]);
  const [summary, setSummary] = useState([]);
  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [summaryError, setSummaryError] = useState("");
  const [historyError, setHistoryError] = useState("");

  const load = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await api.get("/suppliers", { params: search ? { search } : {} });
      setSuppliers(res.data);
    } catch (requestError) {
      setLoadError(requestError.response?.data?.message || "Could not load suppliers.");
    } finally {
      setLoading(false);
    }
  };

  const loadSummary = async () => {
    setSummaryLoading(true);
    setSummaryError("");
    try {
      const res = await api.get("/stock-intakes/by-supplier-summary");
      setSummary(res.data);
    } catch (requestError) {
      setSummaryError(requestError.response?.data?.message || "Could not load supplier totals.");
    } finally {
      setSummaryLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => { loadSummary(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      if (editingId) {
        await api.put(`/suppliers/${editingId}`, form);
      } else {
        await api.post("/suppliers", form);
      }
      setForm(emptyForm);
      setEditingId(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Save failed");
    }
  };

  const edit = (s) => {
    setEditingId(s._id);
    setForm({ name: s.name, phone: s.phone, email: s.email || "", address: s.address || "", notes: s.notes || "" });
  };

  const remove = async (id) => {
    if (!confirm("Deactivate this supplier?")) return;
    await api.delete(`/suppliers/${id}`);
    load();
  };

  const viewIntakes = async (s) => {
    setSelected(s);
    setIntakes([]);
    setHistoryError("");
    setHistoryLoading(true);
    try {
      const res = await api.get(`/suppliers/${s._id}/intakes`);
      setIntakes(res.data);
    } catch (requestError) {
      setHistoryError(requestError.response?.data?.message || "Could not load supplier history.");
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <Layout>
      <PageHeader title="Suppliers" description="Keep supplier details and stock deliveries in one place." eyebrow="Purchasing" />

      {summaryLoading && <div className="mb-6 space-y-3 rounded-2xl border border-slate-200 bg-white p-5"><div className="skeleton h-5 w-48" /><div className="skeleton h-28 w-full" /></div>}
      {summaryError && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{summaryError}</p>}
      {!summaryLoading && summary.length > 0 && (
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="font-semibold text-sm mb-3">Who's Supplying the Shop</h2>
          <div className="table-scroll">
          <table className="w-full text-sm">
            <thead className="text-xs text-gray-500 text-left">
              <tr>
                <th className="py-1.5">Supplier</th>
                <th className="py-1.5">Intakes</th>
                <th className="py-1.5">Total Quantity</th>
                <th className="py-1.5">Total Cost</th>
                <th className="py-1.5">Last Supplied</th>
              </tr>
            </thead>
            <tbody>
              {summary.map((s) => (
                <tr key={s._id || "unknown"} className="border-t">
                  <td className="py-1.5 font-medium">{s.supplierName}</td>
                  <td className="py-1.5">{s.intakeCount}</td>
                  <td className="py-1.5">{s.totalQuantity}</td>
                  <td className="py-1.5">{formatMoney(s.totalCost, settings)}</td>
                  <td className="py-1.5 text-gray-500">{formatShopDate(s.lastSuppliedAt, settings)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3 xl:gap-6">
        <form onSubmit={submit} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="font-semibold text-sm">{editingId ? "Edit Supplier" : "Add Supplier"}</h2>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <input required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input required placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input type="email" placeholder="Email (optional)" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input placeholder="Address (optional)" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <textarea placeholder="Notes (optional)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" rows={2} />
          <div className="flex gap-2">
            <button className="flex-1 bg-brand text-white rounded-lg py-1.5 text-sm">{editingId ? "Update" : "Add"}</button>
            {editingId && (
              <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }} className="text-sm text-gray-500 px-3">Cancel</button>
            )}
          </div>
        </form>

        <div className="min-w-0 xl:col-span-2">
          <input placeholder="Search by name or phone..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm mb-3" />
          <div className="table-scroll rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs text-gray-500">
                <tr>
                  <th className="p-3">Name</th><th className="p-3">Phone</th><th className="p-3">Email</th><th className="p-3"></th>
                </tr>
              </thead>
              {loading ? <SkeletonTableRows rows={5} columns={4} /> : <tbody>
                {suppliers.map((s) => (
                  <tr key={s._id} className="border-t">
                    <td className="p-3">{s.name}</td>
                    <td className="p-3 text-gray-500">{s.phone}</td>
                    <td className="p-3 text-gray-500">{s.email || "—"}</td>
                    <td className="p-3 text-right space-x-2">
                      <button onClick={() => viewIntakes(s)} className="text-brand text-xs">History</button>
                      <button onClick={() => edit(s)} className="text-brand text-xs">Edit</button>
                      <button onClick={() => remove(s._id)} className="text-red-500 text-xs">Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>}
            </table>
            {loadError && <p role="alert" className="p-4 text-sm text-red-700">{loadError}</p>}
            {!loading && !loadError && suppliers.length === 0 && <p className="p-4 text-sm text-gray-400">No suppliers yet.</p>}
          </div>
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-10 p-3 sm:p-6" onClick={() => setSelected(null)}>
          <div className="bg-white rounded-xl p-4 sm:p-5 w-full max-w-lg max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-3">
              <h2 className="font-semibold">{selected.name} — Supply History</h2>
              <button type="button" onClick={() => setSelected(null)} aria-label="Close supply history" className="text-gray-400"><Icon name="close" className="h-4 w-4" /></button>
            </div>
            <div className="space-y-2">
              {historyError && <p role="alert" className="text-sm text-red-700">{historyError}</p>}
              {historyLoading && Array.from({ length: 3 }, (_, index) => <div key={index} className="rounded-lg border p-3"><div className="skeleton h-4 w-32" /><div className="skeleton mt-2 h-3 w-24" /></div>)}
              {intakes.map((i) => (
                <div key={i._id} className="border rounded-lg p-2 text-sm">
                  <div className="flex justify-between">
                    <p className="font-medium">{i.productName}</p>
                    <p className="text-xs text-gray-400">{formatShopDate(i.createdAt, settings)}</p>
                  </div>
                  <div className="flex justify-between text-xs text-gray-500 mt-1">
                    <span>Qty: {i.quantity} @ {formatMoney(i.unitCost, settings)}</span>
                    <span className="font-medium text-gray-800">{formatMoney(i.totalCost, settings)}</span>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">Received by {i.receivedBy?.name}{i.notes ? ` · ${i.notes}` : ""}</p>
                </div>
              ))}
              {!historyLoading && !historyError && intakes.length === 0 && <p className="text-xs text-gray-400">No stock received from this supplier yet.</p>}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
