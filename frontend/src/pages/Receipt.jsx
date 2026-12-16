import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Layout from "../components/Layout.jsx";
import Icon from "../components/Icon.jsx";
import PageHeader from "../components/PageHeader.jsx";
import api from "../api/axios.js";
import { printPdfBlob } from "../utils/printing.js";
import { formatShopDate, formatShopTime, useShopSettings } from "../context/ShopSettingsContext.jsx";

export default function Receipt() {
  const { settings: sharedSettings } = useShopSettings();
  const { id } = useParams();
  const [sale, setSale] = useState(null);
  const [shop, setShop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([api.get(`/sales/${id}`), api.get("/shop-settings").catch(() => ({ data: {} }))])
      .then(([saleResponse, shopResponse]) => {
        if (active) { setSale(saleResponse.data); setShop(shopResponse.data); }
      })
      .catch((requestError) => active && setError(requestError.response?.data?.message || "Could not load this receipt."))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [id]);

  const print = async () => {
    const response = await api.get(`/sales/${id}/receipt`, { responseType: "blob" });
    printPdfBlob(new Blob([response.data], { type: "application/pdf" }));
  };
  const currencySymbol = sale?.currencySymbol || shop?.currencySymbol || "Rs.";
  const money = (value) => `${currencySymbol} ${Number(value || 0).toFixed(2)}`;

  return <Layout>
    <PageHeader title="Print Receipt" description="Preview the transaction and print a customer receipt." eyebrow="Sales" />
    {loading && <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Loading receipt…</div>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    {!loading && sale && <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(360px,.95fr)]">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <h2 className="mb-4 text-base font-bold text-slate-900">Receipt Preview</h2>
        <article className="receipt-paper mx-auto max-w-md bg-white px-6 py-7 text-sm text-slate-900 shadow-sm sm:px-9">
          <div className="text-center"><h3 className="text-2xl font-bold">{shop?.companyName || "KA POS"}</h3><p className="mt-1 text-xs text-slate-600">{shop?.address}</p><p className="text-xs text-slate-600">{shop?.phone}</p></div>
          <div className="my-4 border-y border-dashed border-slate-300 py-3 text-xs"><div className="flex justify-between"><span>Receipt No: {sale.receiptNo}</span><span>{formatShopDate(sale.createdAt, shop || sharedSettings)}</span></div><div className="mt-1 flex justify-between"><span>Cashier: {sale.cashier?.name || "—"}</span><span>{formatShopTime(sale.createdAt, shop || sharedSettings)}</span></div></div>
          <div className="grid grid-cols-[1fr_auto_auto] gap-3 border-b border-slate-200 pb-2 text-xs font-bold"><span>Item</span><span>Qty</span><span>Total</span></div>
          <div className="divide-y divide-slate-100">{sale.items?.map((item,index)=><div key={item._id || index} className="grid grid-cols-[1fr_auto_auto] gap-3 py-2 text-xs"><span>{item.product?.name || item.name || "Item"}</span><span>{item.quantity}</span><span>{money(item.subtotal || item.price*item.quantity)}</span></div>)}</div>
          <div className="mt-3 space-y-2 border-t border-slate-200 pt-3 text-xs"><div className="flex justify-between"><span>Subtotal</span><span>{money(sale.subtotal)}</span></div>{sale.couponCode&&<div className="flex justify-between"><span>Coupon</span><span>{sale.couponCode}</span></div>}{sale.discount>0&&<div className="flex justify-between"><span>Discount</span><span>- {money(sale.discount)}</span></div>}{sale.taxAmount>0&&<div className="flex justify-between"><span>Tax ({sale.taxRate}%)</span><span>{money(sale.taxAmount)}</span></div>}<div className="flex justify-between text-base font-bold"><span>Total</span><span>{money(sale.total)}</span></div><div className="flex justify-between"><span>Payment</span><span className="capitalize">{sale.paymentMethod || "—"}</span></div><div className="flex justify-between"><span>Amount paid</span><span>{money(sale.amountPaid)}</span></div>{sale.change>0&&<div className="flex justify-between"><span>Change</span><span>{money(sale.change)}</span></div>}</div>
          <p className="mt-6 border-t border-dashed border-slate-300 pt-4 text-center text-xs">{shop?.billFooter || "Thank you for shopping with us!"}</p>
        </article>
      </section>
      <aside className="space-y-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-base font-bold text-slate-900">Printer</h2><p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">Use system default printer</p><p className="mt-2 inline-flex items-center gap-1 text-xs text-emerald-700"><Icon name="checkCircle" className="h-4 w-4" />Receipt PDF is ready</p></section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-base font-bold text-slate-900">Receipt Options</h2><p className="mt-2 text-sm text-slate-500">The receipt uses the current store details and transaction data.</p><div className="mt-5 flex flex-col gap-2 sm:flex-row"><Link to="/sales" className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-700">Back to Sales</Link><button type="button" onClick={print} className="flex-1 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white">Print Receipt</button></div></section>
      </aside>
    </div>}
  </Layout>;
}
