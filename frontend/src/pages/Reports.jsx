import { useState, useEffect } from "react";
import Layout from "../components/Layout.jsx";
import PageHeader from "../components/PageHeader.jsx";
import api from "../api/axios.js";
import { downloadCSV } from "../utils/printing.js";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import { Skeleton } from "../components/Skeleton.jsx";

export default function Reports() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [summary, setSummary] = useState(null);
  const [byDay, setByDay] = useState([]);
  const [byMonth, setByMonth] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [lowStock, setLowStock] = useState([]);

  const loadAll = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [summaryResponse, dayResponse, monthResponse, productsResponse, stockResponse] = await Promise.all([
        api.get("/reports/summary"),
        api.get("/reports/sales-by-day"),
        api.get("/reports/sales-by-month"),
        api.get("/reports/top-products", { params: { limit: 5 } }),
        api.get("/reports/low-stock"),
      ]);
      setSummary(summaryResponse.data);
      setByDay(dayResponse.data);
      setByMonth(monthResponse.data);
      setTopProducts(productsResponse.data);
      setLowStock(stockResponse.data);
    } catch (requestError) {
      setLoadError(requestError.response?.data?.message || "Could not load reports.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const Card = ({ label, value, accent }) => (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-2 text-xl font-bold tracking-tight sm:text-2xl ${accent || "text-slate-800"}`}>{value}</p>
    </div>
  );

  const detailColumns = (periodLabel) => [
    { label: periodLabel, value: (r) => r._id },
    { label: "Sales", value: (r) => r.sales },
    { label: "Revenue", value: (r) => r.revenue.toFixed(2) },
    { label: "Cost", value: (r) => r.cost.toFixed(2) },
    { label: "Net Value", value: (r) => r.netValue.toFixed(2) },
  ];

  const DetailsTable = ({ title, data, periodLabel, filename }) => (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex justify-between items-center mb-3">
        <h2 className="font-semibold text-sm">{title}</h2>
        <button
          onClick={() => downloadCSV(filename, data, detailColumns(periodLabel))}
          disabled={data.length === 0}
          className="text-xs bg-gray-100 hover:bg-gray-200 disabled:opacity-40 px-3 py-1.5 rounded-lg"
        >
          Download CSV
        </button>
      </div>
      {data.length === 0 ? (
        <p className="text-xs text-gray-400">No sales in this period yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-gray-500 text-left">
              <tr>
                <th className="py-1.5 pr-3">{periodLabel}</th>
                <th className="py-1.5 pr-3">Sales</th>
                <th className="py-1.5 pr-3">Revenue</th>
                <th className="py-1.5 pr-3">Cost</th>
                <th className="py-1.5 pr-3">Net Value</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r._id} className="border-t">
                  <td className="py-1.5 pr-3">{r._id}</td>
                  <td className="py-1.5 pr-3">{r.sales}</td>
                  <td className="py-1.5 pr-3">Rs. {r.revenue.toFixed(2)}</td>
                  <td className="py-1.5 pr-3 text-gray-500">Rs. {r.cost.toFixed(2)}</td>
                  <td className="py-1.5 pr-3 font-medium text-green-700">Rs. {r.netValue.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <Layout>
      <PageHeader title="Reports & analytics" description="A clear view of sales performance, margins and stock health." eyebrow="Insights" />

      {loadError && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{loadError}</p>}
      {loading && (
        <div className="mb-6 grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 xl:grid-cols-5 xl:gap-4">
          {Array.from({ length: 5 }, (_, index) => <div key={index} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"><Skeleton className="h-3 w-24" /><Skeleton className="h-7 w-32" /></div>)}
        </div>
      )}
      {!loading && summary && (
        <div className="mb-6 grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 xl:grid-cols-5 xl:gap-4">
          <Card label="Total Revenue" value={`Rs. ${summary.totalRevenue.toFixed(2)}`} />
          <Card label="Total Cost" value={`Rs. ${summary.totalCost.toFixed(2)}`} />
          <Card label="Net Value Earned" value={`Rs. ${summary.netValue.toFixed(2)}`} accent="text-green-700" />
          <Card label="Total Sales" value={summary.totalSales} />
          <Card label="Avg Sale Value" value={`Rs. ${summary.avgSaleValue?.toFixed(2) || 0}`} />
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-5 xl:grid-cols-2 xl:gap-6">
        {loading ? <div className="rounded-2xl border border-slate-200 bg-white p-5"><Skeleton className="mb-5 h-5 w-56" /><Skeleton className="h-[250px] w-full" /></div> : <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-800">Revenue vs net value by day</h2>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={byDay}>
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
              <XAxis dataKey="_id" tick={{ fontSize: 10, fill: "var(--color-muted)" }} />
              <YAxis tick={{ fontSize: 10, fill: "var(--color-muted)" }} />
              <Tooltip
                contentStyle={{ backgroundColor: "var(--color-card)", borderColor: "var(--color-border)", borderRadius: 12, color: "var(--color-text)" }}
                labelStyle={{ color: "var(--color-text)" }}
              />
              <Line type="monotone" dataKey="revenue" stroke="var(--chart-primary)" strokeWidth={2.5} dot={false} name="Revenue" />
              <Line type="monotone" dataKey="netValue" stroke="var(--color-secondary)" strokeWidth={2.5} dot={false} name="Net Value" />
            </LineChart>
          </ResponsiveContainer>
        </div>}

        {loading ? <div className="rounded-2xl border border-slate-200 bg-white p-5"><Skeleton className="mb-5 h-5 w-48" /><Skeleton className="h-[250px] w-full" /></div> : <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-800">Top products by units sold</h2>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={topProducts}>
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: "var(--color-muted)" }} />
              <YAxis tick={{ fontSize: 10, fill: "var(--color-muted)" }} />
              <Tooltip
                contentStyle={{ backgroundColor: "var(--color-card)", borderColor: "var(--color-border)", borderRadius: 12, color: "var(--color-text)" }}
                labelStyle={{ color: "var(--color-text)" }}
              />
              <Bar dataKey="quantitySold" fill="var(--color-secondary)" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>}
      </div>

      {loading ? <div className="mb-6 grid gap-6"><div className="rounded-2xl border border-slate-200 bg-white p-5"><Skeleton className="mb-4 h-5 w-40" /><Skeleton className="h-36 w-full" /></div><div className="rounded-2xl border border-slate-200 bg-white p-5"><Skeleton className="mb-4 h-5 w-44" /><Skeleton className="h-36 w-full" /></div></div> : <div className="grid grid-cols-1 gap-6 mb-6">
        <DetailsTable title="Daily Details" data={byDay} periodLabel="Date" filename="daily-report" />
        <DetailsTable title="Monthly Details" data={byMonth} periodLabel="Month" filename="monthly-report" />
      </div>}

      <div className="table-scroll rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="mb-3 text-sm font-semibold text-slate-800">Low stock alerts</h2>
        {loading ? <Skeleton className="h-32 w-full" /> : lowStock.length === 0 ? (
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
