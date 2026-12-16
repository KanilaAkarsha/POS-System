import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../components/PageHeader.jsx";
import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";
import { printPdfBlob } from "../utils/printing.js";
import { fetchReceiptPdf } from "../utils/receipt.js";
import { SkeletonTableRows } from "../components/Skeleton.jsx";
import { formatMoney, formatShopDate, formatShopTime, useShopSettings } from "../context/ShopSettingsContext.jsx";

export default function Sales() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { settings } = useShopSettings();
  const [sales, setSales] = useState([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    const params = {};
    if (from) params.from = from;
    if (to) params.to = to;
    try {
      const res = await api.get("/sales", { params });
      setSales(res.data);
    } catch (loadError) {
      setError(loadError.response?.data?.message || "Could not load sales.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const viewReceipt = (id) => {
    navigate(`/receipt/${id}`);
  };

  const printReceipt = async (id) => {
    try {
      printPdfBlob(await fetchReceiptPdf(id));
    } catch (printError) {
      setError(printError.message || "Could not generate the receipt PDF.");
    }
  };

  const refund = async (id) => {
    if (!confirm("Refund this sale? Stock will be restored.")) return;
    await api.post(`/sales/${id}/refund`);
    load();
  };

  return (
    <>
      <PageHeader title="Sales history" description="Review transactions, print receipts or process a refund." eyebrow="Transactions" />
      <div className="mb-4 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <input aria-label="From date" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-lg border px-3 py-2 text-sm" />
        <input aria-label="To date" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-lg border px-3 py-2 text-sm" />
        <button onClick={load} className="rounded-lg bg-brand px-5 py-2 text-sm font-medium text-white hover:bg-brand-dark">Apply filters</button>
      </div>
      <div className="table-scroll rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs text-gray-500">
            <tr>
              <th className="p-3">Receipt</th><th className="p-3">Date</th><th className="p-3">Cashier</th>
              <th className="p-3">Customer</th><th className="p-3">Items</th><th className="p-3">Total</th><th className="p-3">Status</th><th className="p-3"></th>
            </tr>
          </thead>
          {loading ? <SkeletonTableRows rows={6} columns={8} /> : <tbody>
            {sales.map((s) => (
              <tr key={s._id} className="border-t">
                <td className="p-3">{s.receiptNo}</td>
                <td className="p-3 text-gray-500">{formatShopDate(s.createdAt, settings)} {formatShopTime(s.createdAt, settings)}</td>
                <td className="p-3">{s.cashier?.name}</td>
                <td className="p-3 text-gray-500">{s.customerName}</td>
                <td className="p-3">{s.items.reduce((n, i) => n + i.quantity, 0)}</td>
                <td className="p-3 font-medium">{formatMoney(s.total, settings)}</td>
                <td className="p-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${s.status === "refunded" ? "bg-red-100 text-red-600" : "bg-green-100 text-green-600"}`}>{s.status}</span>
                </td>
                <td className="p-3 text-right space-x-2">
                  <button onClick={() => printReceipt(s._id)} className="text-brand text-xs">Print</button>
                  <button onClick={() => viewReceipt(s._id)} className="text-gray-500 text-xs">View</button>
                  {user?.role === "admin" && s.status !== "refunded" && (
                    <button onClick={() => refund(s._id)} className="text-red-500 text-xs">Refund</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>}
        </table>
        {error && <p role="alert" className="p-4 text-sm text-red-700">{error}</p>}
        {!loading && !error && sales.length === 0 && <p className="p-4 text-sm text-gray-400">No sales found.</p>}
      </div>
    </>
  );
}
