import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import PageHeader from "../components/PageHeader.jsx";
import Icon from "../components/Icon.jsx";
import api from "../api/axios.js";
import { formatMoney, formatShopDate, useShopSettings } from "../context/ShopSettingsContext.jsx";

const emptyForm = { name: "", phone: "", email: "" };

export default function Customers() {
  const { settings } = useShopSettings();
  const money = (value) => formatMoney(value, settings);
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
  const [showForm, setShowForm] = useState(false);
  const [segment, setSegment] = useState("All");
  const [page, setPage] = useState(1);
  const pageSize = 7;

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

  useEffect(() => setPage(1), [search, segment]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      if (editingId) {
        const { data } = await api.put(`/customers/${editingId}`, form);
        if (selected?._id === editingId) setSelected(data);
      } else {
        await api.post("/customers", form);
      }
      setForm(emptyForm);
      setEditingId(null);
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Save failed");
    }
  };

  const edit = (c) => {
    setEditingId(c._id);
    setForm({ name: c.name, phone: c.phone, email: c.email || "" });
    setShowForm(true);
  };

  const segmentCounts = {
    All: customers.length,
    Regular: customers.filter((c) => c.totalSpent > 0 && c.totalSpent < 1000).length,
    VIP: customers.filter((c) => c.totalSpent >= 1000).length,
    New: customers.filter((c) => !c.totalSpent).length,
  };
  const filteredCustomers = customers.filter((c) => segment === "All" || (segment === "VIP" ? c.totalSpent >= 1000 : segment === "New" ? !c.totalSpent : c.totalSpent > 0 && c.totalSpent < 1000));
  const pageCount = Math.max(1, Math.ceil(filteredCustomers.length / pageSize));
  const paginationPages = [...new Set([1, page - 1, page, page + 1, pageCount].filter((pageNumber) => pageNumber >= 1 && pageNumber <= pageCount))];
  const visibleCustomers = filteredCustomers.slice((page - 1) * pageSize, page * pageSize);

  const remove = async (id) => {
    if (!confirm("Deactivate this customer?")) return;
    await api.delete(`/customers/${id}`);
    setPage(1);
    if (selected?._id === id) { setSelected(null); setHistory([]); }
    load();
  };

  const viewHistory = async (c) => {
    setSelected(c);
    setHistory([]);
    setHistoryError("");
    setHistoryLoading(true);
    try {
      const res = await api.get(`/customers/${c._id}/sales`);
      setHistory(res.data.filter((sale) => sale.status === "completed"));
    } catch (requestError) {
      setHistoryError(requestError.response?.data?.message || "Could not load purchase history.");
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <>
      <PageHeader title="Customers" description="Manage your customers and view their purchase history." eyebrow="Relationships" />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input aria-label="Search customers" placeholder="Search by name, phone or ID..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full min-w-0 rounded-xl border py-3 pl-10 pr-4 text-sm" />
        </div>
        <button type="button" onClick={()=>{setShowForm((value)=>!value);setEditingId(null);setForm(emptyForm);}} className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white"><Icon name="plus" className="h-4 w-4" />Add Customer</button>
      </div>
      {showForm && <form onSubmit={submit} className="mb-4 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <input required placeholder="Name" value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})} />
        <input required placeholder="Phone" value={form.phone} onChange={(e)=>setForm({...form,phone:e.target.value})} />
        <input type="email" placeholder="Email (optional)" value={form.email} onChange={(e)=>setForm({...form,email:e.target.value})} />
        <div className="flex gap-2"><button className="flex-1 rounded-xl bg-brand px-3 text-sm font-semibold text-white">{editingId?"Save Changes":"Add Customer"}</button><button type="button" onClick={()=>setShowForm(false)} className="rounded-xl border px-3 text-sm">Cancel</button></div>
        {error&&<p className="text-sm text-red-600">{error}</p>}
      </form>}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(340px,.8fr)]">
        <section className="min-w-0">
          <div className="mb-3 flex flex-wrap gap-2">{["All","Regular","VIP","New"].map((name)=><button key={name} type="button" onClick={()=>setSegment(name)} aria-pressed={segment===name} className={`rounded-xl px-4 py-2 text-sm font-semibold ${segment===name?"bg-brand text-white":"bg-white text-slate-700"}`}>{name} ({segmentCounts[name]})</button>)}</div>
          <div className="space-y-2">
            {loading&&Array.from({length:5},(_,index)=><div key={index} className="h-[76px] animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
            {!loading&&visibleCustomers.map((c)=><button key={c._id} type="button" onClick={()=>viewHistory(c)} aria-pressed={selected?._id===c._id} className={`flex w-full items-center gap-3 rounded-2xl border bg-white p-3 text-left transition hover:border-brand/40 sm:p-4 ${selected?._id===c._id?"border-brand bg-blue-50":"border-slate-200"}`}>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-blue-50 text-brand"><Icon name="customers" className="h-5 w-5" /></span><span className="min-w-0 flex-1"><strong className="block truncate text-sm text-slate-900">{c.name}</strong><span className="mt-1 block text-xs text-slate-500">{c.phone}</span></span><span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${c.totalSpent >= 1000 ? "bg-blue-50 text-brand" : c.totalSpent ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>{c.totalSpent>=1000?<><Icon name="star" className="h-3 w-3" />VIP</>:c.totalSpent?"Regular":"New"}</span><Icon name="chevronRight" className="h-4 w-4 shrink-0 text-slate-400" />
            </button>)}
            {loadError&&<p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{loadError}</p>}
            {!loading&&!loadError&&!visibleCustomers.length&&<p className="rounded-2xl border bg-white p-6 text-sm text-slate-500">No customers found.</p>}
          </div>
          {!loading && !loadError && filteredCustomers.length > 0 && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600"><span>Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filteredCustomers.length)} of {filteredCustomers.length} customers</span><nav aria-label="Customer pages" className="flex items-center gap-1"><button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1} aria-label="Previous customer page" className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40"><Icon name="arrowLeft" className="h-4 w-4" /></button>{paginationPages.map((pageNumber) => <button key={pageNumber} type="button" onClick={() => setPage(pageNumber)} aria-current={pageNumber === page ? "page" : undefined} className={`min-w-9 rounded-lg px-3 py-2 ${pageNumber === page ? "bg-brand text-white" : "bg-white text-slate-700"}`}>{pageNumber}</button>)}<button type="button" onClick={() => setPage((current) => Math.min(pageCount, current + 1))} disabled={page === pageCount} aria-label="Next customer page" className="rounded-lg border border-slate-200 bg-white px-3 py-2 disabled:opacity-40"><Icon name="chevronRight" className="h-4 w-4" /></button></nav></div>}
        </section>
        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          {!selected?<div className="py-10 text-center text-sm text-slate-500">Select a customer to view their details.</div>:<>
            <div className="flex items-center justify-between"><h2 className="text-lg font-bold text-slate-900">Customer Details</h2><button onClick={()=>edit(selected)} className="inline-flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm font-semibold text-brand"><Icon name="edit" className="h-4 w-4" />Edit</button></div>
            <div className="my-4 flex items-center gap-3 border-b border-slate-100 pb-4"><span className="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-blue-50 text-brand"><Icon name="customers" className="h-9 w-9" /></span><div className="min-w-0"><h3 className="text-lg font-bold">{selected.name}</h3><p className="text-sm text-slate-500">Customer ID: #{selected._id.slice(-6).toUpperCase()}</p><span className="mt-2 inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-1 text-xs font-semibold text-brand">{selected.totalSpent>=1000?<><Icon name="star" className="h-3 w-3" />VIP</>:"Regular"}</span></div></div>
            <div className="space-y-2 border-b border-slate-100 pb-4 text-sm text-slate-600"><p className="flex min-w-0 items-center gap-2"><Icon name="phone" className="h-4 w-4 shrink-0 text-slate-400" /><span className="break-all">{selected.phone}</span></p><p className="flex min-w-0 items-center gap-2"><Icon name="mail" className="h-4 w-4 shrink-0 text-slate-400" /><span className="break-all">{selected.email||"No email on file"}</span></p></div>
            <div className="my-4 grid grid-cols-3 divide-x rounded-xl bg-blue-50 py-3 text-center"><div><p className="text-xs text-slate-500">Purchases</p><strong>{selected.visits ?? history.length}</strong></div><div><p className="text-xs text-slate-500">Total Spent</p><strong className="text-xs sm:text-sm">{money(selected.totalSpent)}</strong></div><div><p className="text-xs text-slate-500">Points</p><strong>{selected.loyaltyPoints||0}</strong></div></div>
            <div className="mb-2 flex items-center justify-between"><h3 className="font-bold text-slate-900">Purchase History</h3><button onClick={()=>viewHistory(selected)} className="inline-flex items-center gap-1 text-xs font-semibold text-brand"><Icon name="refresh" className="h-3.5 w-3.5" />Refresh</button></div>
            {historyError&&<p className="text-sm text-red-600">{historyError}</p>}{historyLoading&&<p className="py-4 text-sm text-slate-500">Loading purchases…</p>}
            <div className="divide-y divide-slate-100">{history.map((sale)=><div key={sale._id} className="flex items-center justify-between gap-3 py-2 text-sm"><span><span className="block">{formatShopDate(sale.createdAt,settings)}</span><span className="text-xs text-slate-500">{sale.items?.length||0} items · {sale.receiptNo}</span></span><strong>{money(sale.total)}</strong><Link to={`/receipt/${sale._id}`} aria-label={`Print receipt ${sale.receiptNo}`} className="shrink-0 rounded-lg border border-slate-200 p-2 text-brand"><Icon name="printer" className="h-4 w-4" /></Link></div>)}</div>
            {!historyLoading&&!history.length&&<p className="py-3 text-xs text-slate-500">No purchases yet.</p>}
            <button onClick={()=>remove(selected._id)} className="mt-3 w-full rounded-xl border border-slate-200 py-2 text-sm text-red-600">Deactivate Customer</button>
          </>}
        </aside>
      </div>
    </>
  );
}
