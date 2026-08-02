import { useState, useEffect } from "react";
import Layout from "../components/Layout.jsx";
import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";
import { printPdfBlob } from "../utils/printing.js";

export default function Sales() {
  const { user } = useAuth();
  const [sales, setSales] = useState([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const load = async () => {
    const params = {};
    if (from) params.from = from;
    if (to) params.to = to;
    const res = await api.get("/sales", { params });
    setSales(res.data);
  };

  useEffect(() => { load(); }, []);

  const viewReceipt = async (id) => {
    const res = await api.get(`/sales/${id}/receipt`, { responseType: "blob" });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
    window.open(url, "_blank");
  };

  const printReceipt = async (id) => {
    const res = await api.get(`/sales/${id}/receipt`, { responseType: "blob" });
    printPdfBlob(new Blob([res.data], { type: "application/pdf" }));
  };

  const refund = async (id) => {
    if (!confirm("Refund this sale? Stock will be restored.")) return;
    await api.post(`/sales/${id}/refund`);
    load();
  };

  return (
    <Layout>
      <h1 className="text-xl font-bold mb-4">Sales History</h1>
      <div className="flex gap-2 mb-4">
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="border rounded-lg px-2 py-1.5 text-sm" />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="border rounded-lg px-2 py-1.5 text-sm" />
        <button onClick={load} className="bg-brand text-white text-sm px-4 rounded-lg">Filter</button>
      </div>
      <div className="bg-white border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs text-gray-500">
            <tr>
              <th className="p-3">Receipt</th><th className="p-3">Date</th><th className="p-3">Cashier</th>
              <th className="p-3">Customer</th><th className="p-3">Items</th><th className="p-3">Total</th><th className="p-3">Status</th><th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {sales.map((s) => (
              <tr key={s._id} className="border-t">
                <td className="p-3">{s.receiptNo}</td>
                <td className="p-3 text-gray-500">{new Date(s.createdAt).toLocaleString()}</td>
                <td className="p-3">{s.cashier?.name}</td>
                <td className="p-3 text-gray-500">{s.customerName}</td>
                <td className="p-3">{s.items.reduce((n, i) => n + i.quantity, 0)}</td>
                <td className="p-3 font-medium">Rs. {s.total.toFixed(2)}</td>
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
          </tbody>
        </table>
        {sales.length === 0 && <p className="p-4 text-sm text-gray-400">No sales found.</p>}
      </div>
    </Layout>
  );
}
