import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout.jsx";
import PageHeader from "../components/PageHeader.jsx";
import api from "../api/axios.js";
import { PageSkeleton } from "../components/Skeleton.jsx";
import { useShopSettings } from "../context/ShopSettingsContext.jsx";

const emptySettings = {
  companyName: "",
  address: "",
  phone: "",
  email: "",
  website: "",
  taxId: "",
  additionalDetails: "",
  billFooter: "",
  taxRate: 0, defaultDiscount: 0, allowDiscounts: true,
  paymentMethods: ["cash", "card", "other"], couponCode: "", couponDiscountType: "percent", couponDiscountValue: 0,
  currencyCode: "LKR", currencySymbol: "Rs.", language: "English", dateFormat: "MMM D, YYYY", timeFormat: "12",
  printReceipt: true, autoPrint: false, receiptTemplate: "modern",
};

const fields = [
  { name: "companyName", label: "Company / shop name", required: true, placeholder: "Your store name" },
  { name: "address", label: "Address", multiline: true, placeholder: "Street, city, postal code" },
  { name: "phone", label: "Phone number", placeholder: "+94 ..." },
  { name: "email", label: "Email", type: "email", placeholder: "hello@yourshop.com" },
  { name: "website", label: "Website", placeholder: "www.yourshop.com" },
  { name: "taxId", label: "Tax / registration ID", placeholder: "Optional tax or business number" },
  { name: "additionalDetails", label: "Additional bill details", multiline: true, placeholder: "Business hours, registration details, or other information (one line per detail)" },
  { name: "billFooter", label: "Bill footer message", placeholder: "Thank you for shopping with us!" },
];

export default function ShopSettings() {
  const { setSettings: setSharedSettings } = useShopSettings();
  const [settings, setSettings] = useState(emptySettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [activeTab, setActiveTab] = useState("Store Settings");
  const tabs = ["Store Settings", "Payment Methods", "Users & Roles", "Taxes & Fees", "System"];

  useEffect(() => {
    let active = true;
    api.get("/shop-settings")
      .then(({ data }) => {
        if (active) {
          setSettings({ ...emptySettings, ...data, paymentMethods: data.paymentMethods?.length ? data.paymentMethods : emptySettings.paymentMethods });
          setSharedSettings((current) => ({ ...current, ...data, paymentMethods: data.paymentMethods?.length ? data.paymentMethods : current.paymentMethods }));
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Could not load store details.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const { data } = await api.put("/shop-settings", settings);
      setSettings({ ...emptySettings, ...data });
      setSharedSettings((current) => ({ ...current, ...data }));
      setSuccess("Store details saved. They will appear on bills and receipts.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not save store details.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Layout><PageSkeleton /></Layout>;
  }

  return (
    <Layout>
      <PageHeader title="Settings" description="Customize your POS system and receipt details." eyebrow="Settings" />
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">{tabs.map((tab)=><button type="button" key={tab} onClick={()=>setActiveTab(tab)} className={`shrink-0 rounded-xl px-4 py-3 text-sm font-semibold ${activeTab===tab?"bg-brand text-white":"bg-white text-slate-700"}`}>{tab}</button>)}</div>
      {activeTab === "Store Settings" && <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
        <form onSubmit={save} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div>
            <h2 className="text-base font-bold text-slate-900">Store Information</h2>
            <p className="mt-1 text-sm text-slate-500">These details are printed on every generated receipt.</p>
          </div>
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          {success && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{success}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((field) => (
              <label key={field.name} className={`block space-y-1.5 text-sm font-medium text-slate-700 ${field.multiline || field.name === "additionalDetails" ? "sm:col-span-2" : ""}`}>
                {field.label}
                {field.multiline ? (
                  <textarea
                    required={field.required}
                    rows={field.name === "additionalDetails" ? 4 : 3}
                    value={settings[field.name]}
                    placeholder={field.placeholder}
                    onChange={(event) => setSettings({ ...settings, [field.name]: event.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800"
                  />
                ) : (
                  <input
                    required={field.required}
                    type={field.type || "text"}
                    value={settings[field.name]}
                    placeholder={field.placeholder}
                    onChange={(event) => setSettings({ ...settings, [field.name]: event.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800"
                  />
                )}
              </label>
            ))}
          </div>
          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button disabled={saving} className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60">
              {saving ? "Saving..." : "Save store details"}
            </button>
          </div>
        </form>

        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-bold text-slate-900">Receipt preview</h2>
          <div className="mx-auto mt-4 max-w-xs space-y-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs text-slate-600">
            <p className="text-sm font-bold text-slate-900">{settings.companyName || "Your store name"}</p>
            {settings.address && <p className="whitespace-pre-line">{settings.address}</p>}
            {settings.phone && <p>Tel: {settings.phone}</p>}
            {settings.email && <p>{settings.email}</p>}
            {settings.taxId && <p>Tax ID: {settings.taxId}</p>}
            {settings.website && <p>{settings.website}</p>}
            {settings.additionalDetails && <p className="whitespace-pre-line">{settings.additionalDetails}</p>}
            <div className="border-t border-dashed border-slate-300 pt-3">
              <p>Sample Product&nbsp;&nbsp;&nbsp; 1&nbsp;&nbsp;&nbsp; {settings.currencySymbol} 100.00</p>
              <p className="mt-3 font-bold text-slate-900">TOTAL&nbsp;&nbsp; {settings.currencyCode} 100.00</p>
            </div>
            <p className="border-t border-dashed border-slate-300 pt-3 font-semibold text-slate-800">{settings.billFooter || "Thank you for shopping with us!"}</p>
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-500">The preview is illustrative. Actual receipts include sale items, payment, totals and reference number.</p>
        </aside>
      </div>}
      {activeTab === "Payment Methods" && <form onSubmit={save} className="max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-lg font-bold text-slate-900">Payment Methods</h2><p className="mt-1 text-sm text-slate-500">Choose which tenders cashiers can accept during checkout.</p>
        {error&&<p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}{success&&<p role="status" className="mt-3 text-sm text-emerald-700">{success}</p>}
        <div className="mt-5 grid gap-3 sm:grid-cols-3">{[{id:"cash",title:"Cash",detail:"Cash received from customer"},{id:"card",title:"Credit Card",detail:"Card terminal payment"},{id:"other",title:"Other",detail:"Alternative payment"}].map((method)=><label key={method.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4"><input type="checkbox" checked={settings.paymentMethods.includes(method.id)} onChange={(e)=>setSettings({...settings,paymentMethods:e.target.checked?[...settings.paymentMethods,method.id]:settings.paymentMethods.filter((item)=>item!==method.id)})}/><span><strong className="block text-sm">{method.title}</strong><span className="mt-1 block text-xs text-slate-500">{method.detail}</span></span></label>)}</div>
        <button disabled={saving} className="mt-5 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white">{saving?"Saving…":"Save Payment Methods"}</button>
      </form>}
      {activeTab === "Users & Roles" && <section className="max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 className="text-lg font-bold text-slate-900">Users & Roles</h2><p className="mt-1 text-sm text-slate-500">Invite team members, assign roles, create staff PINs, and reset passwords.</p><Link to="/users" className="mt-5 inline-flex rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white">Manage Team Members</Link></section>}
      {activeTab === "Taxes & Fees" && <form onSubmit={save} className="max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 className="text-lg font-bold text-slate-900">Tax & Discount</h2><p className="mt-1 text-sm text-slate-500">These values are applied and recorded when a sale is completed.</p>{error&&<p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}{success&&<p role="status" className="mt-3 text-sm text-emerald-700">{success}</p>}<div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="space-y-1 text-sm font-medium">Tax Rate (%)<input type="number" min="0" max="100" step="0.01" value={settings.taxRate} onChange={(e)=>setSettings({...settings,taxRate:e.target.value})} className="w-full rounded-xl border px-3 py-2.5"/></label><label className="space-y-1 text-sm font-medium">Default Discount (%)<input type="number" min="0" max="100" step="0.01" value={settings.defaultDiscount} onChange={(e)=>setSettings({...settings,defaultDiscount:e.target.value})} className="w-full rounded-xl border px-3 py-2.5"/></label><label className="space-y-1 text-sm font-medium">Coupon Code<input value={settings.couponCode} onChange={(e)=>setSettings({...settings,couponCode:e.target.value.toUpperCase()})} placeholder="e.g. WELCOME10" className="w-full rounded-xl border px-3 py-2.5 uppercase"/></label><div className="grid grid-cols-[1fr_120px] gap-2"><label className="space-y-1 text-sm font-medium">Coupon Type<select value={settings.couponDiscountType} onChange={(e)=>setSettings({...settings,couponDiscountType:e.target.value})} className="w-full rounded-xl border px-3 py-2.5"><option value="percent">Percent</option><option value="amount">Fixed amount</option></select></label><label className="space-y-1 text-sm font-medium">Value<input type="number" min="0" step="0.01" value={settings.couponDiscountValue} onChange={(e)=>setSettings({...settings,couponDiscountValue:e.target.value})} className="w-full rounded-xl border px-3 py-2.5"/></label></div></div><label className="mt-5 flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.allowDiscounts} onChange={(e)=>setSettings({...settings,allowDiscounts:e.target.checked})}/>Allow discounts and coupon codes</label><button disabled={saving} className="mt-5 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white">{saving?"Saving…":"Save Tax & Discount"}</button></form>}
      {activeTab === "System" && <form onSubmit={save} className="max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 className="text-lg font-bold text-slate-900">System Preferences</h2><p className="mt-1 text-sm text-slate-500">Regional, currency, and receipt preferences.</p>{error&&<p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}{success&&<p role="status" className="mt-3 text-sm text-emerald-700">{success}</p>}<div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="space-y-1 text-sm font-medium">Language<select value={settings.language} onChange={(e)=>setSettings({...settings,language:e.target.value})} className="w-full rounded-xl border px-3 py-2.5"><option>English</option></select></label><label className="space-y-1 text-sm font-medium">Currency Code<input value={settings.currencyCode} onChange={(e)=>setSettings({...settings,currencyCode:e.target.value.toUpperCase()})} className="w-full rounded-xl border px-3 py-2.5"/></label><label className="space-y-1 text-sm font-medium">Currency Symbol<input value={settings.currencySymbol} onChange={(e)=>setSettings({...settings,currencySymbol:e.target.value})} className="w-full rounded-xl border px-3 py-2.5"/></label><label className="space-y-1 text-sm font-medium">Date Format<select value={settings.dateFormat} onChange={(e)=>setSettings({...settings,dateFormat:e.target.value})} className="w-full rounded-xl border px-3 py-2.5"><option value="MMM D, YYYY">Dec 15, 2026</option><option value="DD/MM/YYYY">15/12/2026</option><option value="YYYY-MM-DD">2026-12-15</option></select></label><label className="space-y-1 text-sm font-medium">Time Format<select value={settings.timeFormat} onChange={(e)=>setSettings({...settings,timeFormat:e.target.value})} className="w-full rounded-xl border px-3 py-2.5"><option value="12">12 Hours</option><option value="24">24 Hours</option></select></label><label className="space-y-1 text-sm font-medium">Receipt Template<select value={settings.receiptTemplate} onChange={(e)=>setSettings({...settings,receiptTemplate:e.target.value})} className="w-full rounded-xl border px-3 py-2.5"><option value="modern">Modern</option><option value="compact">Compact</option><option value="detailed">Detailed</option></select></label></div><div className="mt-5 flex flex-wrap gap-5"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.printReceipt} onChange={(e)=>setSettings({...settings,printReceipt:e.target.checked})}/>Print Receipt</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.autoPrint} onChange={(e)=>setSettings({...settings,autoPrint:e.target.checked})}/>Print Automatically</label></div><button disabled={saving} className="mt-5 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white">{saving?"Saving…":"Save Preferences"}</button></form>}
    </Layout>
  );
}
