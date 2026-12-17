import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import PageHeader from "../components/PageHeader.jsx";
import api from "../api/axios.js";
import { downloadCSV } from "../utils/printing.js";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Skeleton } from "../components/Skeleton.jsx";
import { formatMoney, formatShopTime, useShopSettings } from "../context/ShopSettingsContext.jsx";
import { formatReportPeriod, getReportDateRange } from "../utils/reportPeriods.js";

export default function Reports() {
  const { settings: shopSettings } = useShopSettings();
  const money = (value) => formatMoney(value, shopSettings);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [summary, setSummary] = useState(null);
  const [byDay, setByDay] = useState([]);
  const [byMonth, setByMonth] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [byCategory, setByCategory] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [recentSales, setRecentSales] = useState([]);
  const [shiftInfo, setShiftInfo] = useState(null);
  const [reportMode, setReportMode] = useState("daily");
  const [range, setRange] = useState("today");

  const loadAll = async (mode, selectedRange, isActive = () => true) => {
    setLoading(true);
    setLoadError("");
    try {
      const stockResponse = await api.get("/reports/low-stock");
      if (!isActive()) return;
      setLowStock(stockResponse.data);
      if (mode === "shift") {
        const { data } = await api.get("/reports/current-shift", { params: getReportDateRange("all") });
        if (!isActive()) return;
        setShiftInfo(data.shift);
        setSummary(data.summary);
        setByDay(data.byDay);
        setByMonth(data.byMonth);
        setByCategory(data.byCategory);
        setTopProducts(data.topProducts);
        setRecentSales(data.recentSales);
      } else {
        setShiftInfo(null);
        const params = getReportDateRange(selectedRange);
        const [summaryResponse, dayResponse, monthResponse, categoryResponse, productsResponse, salesResponse] = await Promise.all([
          api.get("/reports/summary", { params }),
          api.get("/reports/sales-by-day", { params }),
          api.get("/reports/sales-by-month", { params }),
          api.get("/reports/sales-by-category", { params }),
          api.get("/reports/top-products", { params: { ...params, limit: 5 } }),
          api.get("/sales", { params }),
        ]);
        if (!isActive()) return;
        setSummary(summaryResponse.data);
        setByDay(dayResponse.data);
        setByMonth(monthResponse.data);
        setByCategory(categoryResponse.data);
        setTopProducts(productsResponse.data);
        setRecentSales(salesResponse.data.filter((sale) => sale.status === "completed").slice(0, 3));
      }
    } catch (requestError) {
      if (isActive()) setLoadError(requestError.response?.data?.message || "Could not load reports.");
    } finally {
      if (isActive()) setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    loadAll(reportMode, range, () => active);
    return () => { active = false; };
  }, [reportMode, range]);

  const trendData = reportMode === "monthly" ? byMonth : byDay;

  const Card = ({ label, value, accent }) => (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-2 text-xl font-bold tracking-tight sm:text-2xl ${accent || "text-slate-800"}`}>{value}</p>
    </div>
  );

  const detailColumns = (periodLabel, periodType) => [
    { label: periodLabel, value: (r) => formatReportPeriod(r._id, periodType, shopSettings.dateFormat) },
    { label: "Sales", value: (r) => r.sales },
    { label: "Revenue", value: (r) => r.revenue.toFixed(2) },
    { label: "Cost", value: (r) => r.cost.toFixed(2) },
    { label: "Net Value", value: (r) => r.netValue.toFixed(2) },
  ];

  const DetailsTable = ({ title, data, periodLabel, periodType, filename }) => (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex justify-between items-center mb-3">
        <h2 className="font-semibold text-sm">{title}</h2>
        <button
          onClick={() => downloadCSV(filename, data, detailColumns(periodLabel, periodType))}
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
                  <td className="py-1.5 pr-3">{formatReportPeriod(r._id, periodType, shopSettings.dateFormat)}</td>
                  <td className="py-1.5 pr-3">{r.sales}</td>
                  <td className="py-1.5 pr-3">{money(r.revenue)}</td>
                  <td className="py-1.5 pr-3 text-gray-500">{money(r.cost)}</td>
                  <td className="py-1.5 pr-3 font-medium text-green-700">{money(r.netValue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <>
      <PageHeader title="Reports" description="View sales reports and business insights." eyebrow="Insights" />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[{ id: "daily", title: "Z Report", note: "End of Day" }, { id: "shift", title: "X Report", note: "Current Shift" }, { id: "monthly", title: "Y Report", note: "Periodic" }].map((item) => <button key={item.id} type="button" onClick={() => setReportMode(item.id)} aria-pressed={reportMode === item.id} className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${reportMode === item.id ? "bg-brand text-white" : "bg-white text-slate-700"}`}>{item.title}<span className="block text-[10px] font-normal">{item.note}</span></button>)}
        </div>
        <select aria-label="Report period" value={range} disabled={reportMode === "shift"} onChange={(e)=>setRange(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm disabled:opacity-50"><option value="today">Today</option><option value="month">This month</option><option value="all">All time</option></select>
      </div>

      {reportMode === "shift" && !loading && !loadError && !shiftInfo && <p role="status" className="mb-4 rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">There is no open shift for your account. Open the cash register from the sidebar to start a shift report.</p>}

      {loadError && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{loadError}</p>}
      {loading && (
        <div className="mb-6 grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 xl:grid-cols-4 xl:gap-4">
          {Array.from({ length: 4 }, (_, index) => <div key={index} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"><Skeleton className="h-3 w-24" /><Skeleton className="h-7 w-32" /></div>)}
        </div>
      )}
      {!loading && summary && (
        <div className="mb-6 grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 xl:grid-cols-4 xl:gap-4">
          <Card label="Total Sales" value={money(summary.totalRevenue)} />
          <Card label="Total Transactions" value={summary.totalSales} />
          <Card label="Average Bill" value={money(summary.avgSaleValue)} />
          <Card label="Total Items" value={summary.totalItemsSold} accent="text-brand" />
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-5 xl:grid-cols-[1.35fr_.9fr] xl:gap-4">
        {loading ? <div className="rounded-2xl border border-slate-200 bg-white p-5"><Skeleton className="mb-5 h-5 w-56" /><Skeleton className="h-[250px] w-full" /></div> : <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-800">{reportMode === "shift" ? "Current Shift Sales" : reportMode === "daily" ? "Sales Overview" : "Monthly Sales Overview"}</h2>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={trendData}>
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
              <XAxis dataKey="_id" tickFormatter={(value) => formatReportPeriod(value, reportMode === "monthly" ? "month" : "day", shopSettings.dateFormat)} tick={{ fontSize: 10, fill: "var(--color-muted)" }} />
              <YAxis tick={{ fontSize: 10, fill: "var(--color-muted)" }} />
              <Tooltip
                contentStyle={{ backgroundColor: "var(--color-card)", borderColor: "var(--color-border)", borderRadius: 12, color: "var(--color-text)" }}
                labelStyle={{ color: "var(--color-text)" }}
                labelFormatter={(value) => formatReportPeriod(value, reportMode === "monthly" ? "month" : "day", shopSettings.dateFormat)}
              />
              <Line type="monotone" dataKey="revenue" stroke="var(--chart-primary)" strokeWidth={2.5} dot={false} name="Revenue" />
              <Line type="monotone" dataKey="netValue" stroke="var(--color-secondary)" strokeWidth={2.5} dot={false} name="Net Value" />
            </LineChart>
          </ResponsiveContainer>
        </div>}

        {loading ? <div className="rounded-2xl border border-slate-200 bg-white p-5"><Skeleton className="mb-5 h-5 w-48" /><Skeleton className="h-[250px] w-full" /></div> : <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-800">Sales by Category</h2>
          {byCategory.length ? <div className="grid min-h-[250px] items-center gap-4 sm:grid-cols-[1fr_1fr]">
            <div className="relative h-[230px]">
              <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={byCategory} dataKey="revenue" nameKey="_id" innerRadius="58%" outerRadius="82%" paddingAngle={2}>{byCategory.map((item,index)=><Cell key={item._id} fill={["#3979ed","#82a9f5","#b2c8fb","#d4e0fd","#596ca5"][index%5]} />)}</Pie><Tooltip formatter={(value)=>money(value)} /></PieChart></ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-content-center text-center"><strong className="text-2xl text-slate-900">{Math.round((byCategory[0].revenue/Math.max(1,byCategory.reduce((sum,item)=>sum+item.revenue,0)))*100)}%</strong><span className="text-xs text-slate-500">{byCategory[0]._id}</span></div>
            </div>
            <div className="space-y-3">{byCategory.slice(0,5).map((item,index)=><div key={item._id} className="flex items-center justify-between gap-2 text-xs"><span className="flex min-w-0 items-center gap-2"><i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{background:["#3979ed","#82a9f5","#b2c8fb","#d4e0fd","#596ca5"][index%5]}}/><span className="truncate text-slate-600">{item._id}</span></span><strong className="text-slate-700">{Math.round(item.revenue/Math.max(1,byCategory.reduce((sum,row)=>sum+row.revenue,0))*100)}%</strong></div>)}</div>
          </div> : <div className="grid h-[250px] place-items-center text-sm text-slate-500">No category sales in this period yet.</div>}
        </div>}
      </div>

      {!loading && <div className="mb-6 grid gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold text-slate-900">Top Selling Products</h2><Link to="/inventory" className="inline-flex items-center gap-1 text-xs font-semibold text-brand">View All<Icon name="arrowRight" className="h-3.5 w-3.5" /></Link></div><div className="divide-y divide-slate-100">{topProducts.slice(0,3).map((product)=><div key={product._id} className="flex items-center justify-between py-2.5 text-sm"><span className="font-medium text-slate-800">{product.name}</span><span className="text-xs text-slate-500">{product.quantitySold} sold</span></div>)}{!topProducts.length&&<p className="text-sm text-slate-500">No sales recorded yet.</p>}</div></section>
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold text-slate-900">Recent Sales</h2><Link to="/sales" className="inline-flex items-center gap-1 text-xs font-semibold text-brand">View All<Icon name="arrowRight" className="h-3.5 w-3.5" /></Link></div><div className="divide-y divide-slate-100">{recentSales.map((sale)=><div key={sale._id} className="grid grid-cols-[1fr_auto_auto] gap-3 py-2.5 text-xs"><span className="font-medium text-slate-800">{sale.receiptNo}</span><span className="text-slate-500">{formatShopTime(sale.createdAt,shopSettings)}</span><strong>{money(sale.total)}</strong></div>)}{!recentSales.length&&<p className="text-sm text-slate-500">No sales recorded yet.</p>}</div></section>
      </div>}

      {loading ? <div className="mb-6 grid gap-4 xl:grid-cols-2"><div className="rounded-2xl border border-slate-200 bg-white p-5"><Skeleton className="mb-4 h-5 w-40" /><Skeleton className="h-36 w-full" /></div><div className="rounded-2xl border border-slate-200 bg-white p-5"><Skeleton className="mb-4 h-5 w-44" /><Skeleton className="h-36 w-full" /></div></div> : <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <DetailsTable title="Daily Details" data={byDay} periodLabel="Date" periodType="day" filename="daily-report" />
        <DetailsTable title="Monthly Details" data={byMonth} periodLabel="Month" periodType="month" filename="monthly-report" />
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
    </>
  );
}
