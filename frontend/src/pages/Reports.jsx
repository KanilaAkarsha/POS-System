import { useState, useEffect } from "react";
import Layout from "../components/Layout.jsx";
import api from "../api/axios.js";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";

export default function Reports() {
  const [summary, setSummary] = useState(null);
  const [byDay, setByDay] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [lowStock, setLowStock] = useState([]);

  useEffect(() => {
    api.get("/reports/summary").then((r) => setSummary(r.data));
    api.get("/reports/sales-by-day").then((r) => setByDay(r.data));
    api.get("/reports/top-products", { params: { limit: 5 } }).then((r) => setTopProducts(r.data));
    api.get("/reports/low-stock").then((r) => setLowStock(r.data));
  }, []);

  const Card = ({ label, value }) => (
    <div className="bg-white border rounded-xl p-4">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-2xl font-bold mt-1">{value}</p>
    </div>
  );

  return (
    <Layout>
      <h1 className="text-xl font-bold mb-4">Reports & Analytics</h1>

      {summary && (
        <div className="grid grid-cols-4 gap-4 mb-6">
          <Card label="Total Revenue" value={`Rs. ${summary.totalRevenue.toFixed(2)}`} />
          <Card label="Total Sales" value={summary.totalSales} />
          <Card label="Items Sold" value={summary.totalItemsSold} />
          <Card label="Avg Sale Value" value={`Rs. ${summary.avgSaleValue?.toFixed(2) || 0}`} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-6 mb-6">
        <div className="bg-white border rounded-xl p-4">
          <h2 className="font-semibold text-sm mb-3">Revenue by Day</h2>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={byDay}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="_id" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip />
              <Line type="monotone" dataKey="revenue" stroke="#2563eb" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white border rounded-xl p-4">
          <h2 className="font-semibold text-sm mb-3">Top Products (by units sold)</h2>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={topProducts}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip />
              <Bar dataKey="quantitySold" fill="#2563eb" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white border rounded-xl p-4">
        <h2 className="font-semibold text-sm mb-3">Low Stock Alerts</h2>
        {lowStock.length === 0 ? (
          <p className="text-xs text-gray-400">All products sufficiently stocked.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-xs text-gray-500 text-left">
              <tr><th className="py-1">Name</th><th className="py-1">SKU</th><th className="py-1">Stock</th><th className="py-1">Threshold</th></tr>
            </thead>
            <tbody>
              {lowStock.map((p) => (
                <tr key={p._id} className="border-t">
                  <td className="py-1.5">{p.name}</td>
                  <td className="py-1.5 text-gray-500">{p.sku}</td>
                  <td className="py-1.5 text-red-600 font-medium">{p.stock}</td>
                  <td className="py-1.5">{p.lowStockThreshold}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Layout>
  );
}
