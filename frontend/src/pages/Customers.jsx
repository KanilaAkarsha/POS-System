import { useState, useEffect } from "react";
import Layout from "../components/Layout.jsx";
import PageHeader from "../components/PageHeader.jsx";
import api from "../api/axios.js";
import { SkeletonTableRows } from "../components/Skeleton.jsx";

const emptyForm = { name: "", phone: "", email: "" };

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [historyError, setHistoryError] = useState("");

  const load = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await api.get("/customers", { params: search ? { search } : {} });
      setCustomers(res.data);
    } catch (requestError) {
      setLoadError(requestError.response?.data?.message || "Could not load customers.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [search]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      if (editingId) {
        await api.put(`/customers/${editingId}`, form);
      } else {
        await api.post("/customers", form);
      }
      setForm(emptyForm);
      setEditingId(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Save failed");
    }
  };

  const edit = (c) => {
    setEditingId(c._id);
    setForm({ name: c.name, phone: c.phone, email: c.email || "" });
  };

  const remove = async (id) => {
    if (!confirm("Deactivate this customer?")) return;
    await api.delete(`/customers/${id}`);
    load();
  };

  const viewHistory = async (c) => {
    setSelected(c);
    setHistory([]);
    setHistoryError("");
    setHistoryLoading(true);
    try {
      const res = await api.get(`/customers/${c._id}/sales`);
      setHistory(res.data);
    } catch (requestError) {
      setHistoryError(requestError.response?.data?.message || "Could not load purchase history.");
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <Layout>
      <PageHeader title="Customers" description="Build lasting relationships and keep track of loyalty." eyebrow="Relationships" />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3 xl:gap-6">
        <form onSubmit={submit} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="font-semibold text-sm">{editingId ? "Edit Customer" : "Add Customer"}</h2>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <input required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input required placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input type="email" placeholder="Email (optional)" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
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
                  <th className="p-3">Name</th><th className="p-3">Phone</th><th className="p-3">Points</th><th className="p-3">Total Spent</th><th className="p-3"></th>
                </tr>
              </thead>
              {loading ? <SkeletonTableRows rows={5} columns={5} /> : <tbody>
                {customers.map((c) => (
                  <tr key={c._id} className="border-t">
                    <td className="p-3">{c.name}</td>
                    <td className="p-3 text-gray-500">{c.phone}</td>
                    <td className="p-3 font-medium text-brand">{c.loyaltyPoints}</td>
                    <td className="p-3">Rs. {c.totalSpent.toFixed(2)}</td>
                    <td className="p-3 text-right space-x-2">
                      <button onClick={() => viewHistory(c)} className="text-brand text-xs">History</button>
                      <button onClick={() => edit(c)} className="text-brand text-xs">Edit</button>
                      <button onClick={() => remove(c._id)} className="text-red-500 text-xs">Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>}
            </table>
            {loadError && <p role="alert" className="p-4 text-sm text-red-700">{loadError}</p>}
            {!loading && !loadError && customers.length === 0 && <p className="p-4 text-sm text-gray-400">No customers found.</p>}
          </div>
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-10 p-3 sm:p-6" onClick={() => setSelected(null)}>
          <div className="bg-white rounded-xl p-4 sm:p-5 w-full max-w-md max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-3">
              <h2 className="font-semibold">{selected.name}'s Purchase History</h2>
              <button onClick={() => setSelected(null)} className="text-gray-400 text-sm">✕</button>
            </div>
            <p className="text-xs text-gray-500 mb-3">Points balance: <span className="text-brand font-medium">{selected.loyaltyPoints}</span></p>
            <div className="space-y-2">
              {historyError && <p role="alert" className="text-sm text-red-700">{historyError}</p>}
              {historyLoading && <div className="space-y-2">{Array.from({ length: 3 }, (_, index) => <div key={index} className="rounded-lg border p-3"><div className="skeleton h-4 w-32" /><div className="skeleton mt-2 h-3 w-24" /></div>)}</div>}
              {history.map((s) => (
                <div key={s._id} className="border rounded-lg p-2 text-sm flex justify-between">
                  <div>
                    <p className="font-medium">{s.receiptNo}</p>
                    <p className="text-xs text-gray-500">{new Date(s.createdAt).toLocaleString()}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">Rs. {s.total.toFixed(2)}</p>
                    <p className="text-xs text-gray-400">{s.status}</p>
                  </div>
                </div>
              ))}
              {!historyLoading && !historyError && history.length === 0 && <p className="text-xs text-gray-400">No purchases yet.</p>}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
