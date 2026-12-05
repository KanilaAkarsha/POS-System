import { useEffect, useState } from "react";
import Layout from "../components/Layout.jsx";
import PageHeader from "../components/PageHeader.jsx";
import api from "../api/axios.js";
import { PageSkeleton } from "../components/Skeleton.jsx";

const emptySettings = {
  companyName: "",
  address: "",
  phone: "",
  email: "",
  website: "",
  taxId: "",
  additionalDetails: "",
  billFooter: "",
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
  const [settings, setSettings] = useState(emptySettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    api.get("/shop-settings")
      .then(({ data }) => {
        if (active) setSettings({ ...emptySettings, ...data });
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
      <PageHeader title="Store & bill details" description="Set the company information printed at the top and bottom of customer bills." eyebrow="Settings" />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
        <form onSubmit={save} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div>
            <h2 className="text-base font-bold text-slate-900">Company information</h2>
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
              <p>Sample Product&nbsp;&nbsp;&nbsp; 1&nbsp;&nbsp;&nbsp; Rs. 100.00</p>
              <p className="mt-3 font-bold text-slate-900">TOTAL&nbsp;&nbsp; LKR 100.00</p>
            </div>
            <p className="border-t border-dashed border-slate-300 pt-3 font-semibold text-slate-800">{settings.billFooter || "Thank you for shopping with us!"}</p>
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-500">The preview is illustrative. Actual receipts include sale items, payment, totals and reference number.</p>
        </aside>
      </div>
    </Layout>
  );
}
