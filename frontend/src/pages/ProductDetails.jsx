import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import PageHeader from "../components/PageHeader.jsx";
import api, { resolveAssetUrl } from "../api/axios.js";
import { printBarcodeLabels } from "../utils/printing.js";
import { Skeleton, SkeletonTableRows } from "../components/Skeleton.jsx";
import { formatMoney, formatShopDate, formatShopTime, useShopSettings } from "../context/ShopSettingsContext.jsx";

function Detail({ label, value }) {
  return (
    <div className="min-w-0 border-b border-slate-100 py-3 last:border-0">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-sm font-semibold text-slate-800">{value || "—"}</dd>
    </div>
  );
}

export default function ProductDetails() {
  const { settings } = useShopSettings();
  const money = (value) => formatMoney(value, settings);
  const dateTime = (value) => value ? `${formatShopDate(value, settings)} ${formatShopTime(value, settings)}` : "—";
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [intakes, setIntakes] = useState([]);
  const [shopSettings, setShopSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [intakesLoading, setIntakesLoading] = useState(true);
  const [error, setError] = useState("");
  const [intakeError, setIntakeError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setIntakeError("");
    setIntakesLoading(true);
    setProduct(null);
    setIntakes([]);

    api.get(`/products/${id}`)
      .then(({ data }) => {
        if (active) setProduct(data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Could not load this product.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    api.get("/stock-intakes", { params: { product: id } })
      .then(({ data }) => {
        if (active) setIntakes(data);
      })
      .catch((requestError) => {
        if (active) setIntakeError(requestError.response?.data?.message || "Stock intake history could not be loaded.");
      })
      .finally(() => {
        if (active) setIntakesLoading(false);
      });

    api.get("/shop-settings")
      .then(({ data }) => {
        if (active) setShopSettings(data);
      })
      .catch((settingsError) => console.error("Could not load shop name for barcode labels:", settingsError));

    return () => {
      active = false;
    };
  }, [id]);

  const effectivePrice = useMemo(() => {
    if (!product) return 0;
    const discount = product.discountType === "percent"
      ? product.price * (product.discountValue || 0) / 100
      : product.discountValue || 0;
    return Math.max(0, product.price - discount);
  }, [product]);

  const stockLabel = !product
    ? ""
    : product.stock < 1
      ? "Out of stock"
      : product.stock <= product.lowStockThreshold
        ? "Low stock"
        : "In stock";

  return (
    <>
      <PageHeader
        title="Product details"
        description={product?.name ? `Catalog information for ${product.name}.` : "Product information, pricing, availability and stock intake history."}
        eyebrow="Catalog"
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link to="/inventory" className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline"><Icon name="arrowLeft" className="h-4 w-4" />Back to inventory</Link>
        {product && (
          <div className="flex gap-2">
            {product.barcode && (
              <button
                type="button"
                onClick={() => printBarcodeLabels(product, shopSettings)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Print barcode
              </button>
            )}
            <Link to="/inventory" className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark">
              Manage in inventory
            </Link>
          </div>
        )}
      </div>

      {loading && (
        <div role="status" aria-label="Loading product details" className="space-y-5">
          <div className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-[220px_1fr] md:p-6">
            <Skeleton className="h-48 w-full rounded-xl" />
            <div className="space-y-4">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-64 max-w-full" />
              <Skeleton className="h-4 w-40" />
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-16 w-full" />)}</div>
            </div>
          </div>
          <div className="grid gap-5 xl:grid-cols-2">{Array.from({ length: 2 }, (_, index) => <div key={index} className="rounded-2xl border border-slate-200 bg-white p-5"><Skeleton className="mb-5 h-5 w-40" /><Skeleton className="h-40 w-full" /></div>)}</div>
        </div>
      )}
      {!loading && error && <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{error}</div>}

      {!loading && product && (
        <div className="space-y-5">
          <section className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-[220px_1fr] md:p-6">
            <div className="flex min-h-48 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              {product.imageUrl
                ? <img src={resolveAssetUrl(product.imageUrl)} alt={product.name} className="h-full max-h-64 w-full object-contain" />
                : <span className="text-sm text-slate-400">No product image</span>}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">{product.category || "General"}</p>
                  <h1 className="mt-1 break-words text-2xl font-bold tracking-tight text-slate-900">{product.name}</h1>
                  <p className="mt-1 text-sm text-slate-500">SKU: {product.sku}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  product.stock < 1
                    ? "bg-red-100 text-red-700"
                    : product.stock <= product.lowStockThreshold
                      ? "bg-amber-100 text-amber-800"
                      : "bg-emerald-100 text-emerald-800"
                }`}>{stockLabel}</span>
              </div>
              <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  ["Sale price", money(product.price)],
                  ["Current price", money(effectivePrice)],
                  ["Unit cost", money(product.cost)],
                  ["Potential margin / unit", money(effectivePrice - (product.cost || 0))],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="mt-1 text-base font-bold text-slate-900">{value}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="grid gap-5 xl:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">Product information</h2>
              <dl className="mt-3 grid gap-x-8 sm:grid-cols-2">
                <Detail label="Product name" value={product.name} />
                <Detail label="Category" value={product.category || "General"} />
                <Detail label="SKU" value={product.sku} />
                <Detail label="Barcode" value={product.barcode} />
                <Detail label="Batch number" value={product.batchNumber} />
                <Detail label="Manufacturing date" value={product.manufacturingDate ? formatShopDate(product.manufacturingDate, settings) : "—"} />
                <Detail label="Expiry date" value={product.expiryDate ? formatShopDate(product.expiryDate, settings) : "—"} />
                <Detail label="Net weight" value={product.netWeight} />
                <Detail label="Discount" value={product.discountValue > 0
                  ? product.discountType === "percent" ? `${product.discountValue}%` : `${money(product.discountValue)} per unit`
                  : "None"} />
                <Detail label="Catalog status" value={product.active ? "Active" : "Inactive"} />
                <Detail label="Created" value={dateTime(product.createdAt)} />
                <Detail label="Last updated" value={dateTime(product.updatedAt)} />
              </dl>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">Stock overview</h2>
              <dl className="mt-3 grid gap-x-8 sm:grid-cols-2">
                <Detail label="Quantity on hand" value={`${product.stock} units`} />
                <Detail label="Low-stock threshold" value={`${product.lowStockThreshold} units`} />
                <Detail label="Inventory cost value" value={money(product.stock * (product.cost || 0))} />
                <Detail label="Potential retail value" value={money(product.stock * effectivePrice)} />
              </dl>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">Stock intake history</h2>
              <p className="mt-1 text-xs text-slate-500">Recorded restocks and supplier details for this product.</p>
            </div>
            {intakeError && <p role="alert" className="m-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{intakeError}</p>}
            {intakesLoading && <table className="w-full"><SkeletonTableRows rows={3} columns={7} /></table>}
            {!intakesLoading && !intakeError && intakes.length === 0 && (
              <p className="p-6 text-sm text-slate-500">No stock intakes have been recorded for this product yet.</p>
            )}
            {intakes.length > 0 && (
              <div className="table-scroll">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="p-3">Received</th>
                      <th className="p-3">Quantity</th>
                      <th className="p-3">Supplier</th>
                      <th className="p-3">Unit cost</th>
                      <th className="p-3">Total cost</th>
                      <th className="p-3">Received by</th>
                      <th className="p-3">Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {intakes.map((intake) => (
                      <tr key={intake._id} className="border-t border-slate-100">
                        <td className="p-3 whitespace-nowrap">{dateTime(intake.createdAt)}</td>
                        <td className="p-3 font-semibold">{intake.quantity}</td>
                        <td className="p-3">{intake.supplier?.name || intake.supplierName || "Unknown"}</td>
                        <td className="p-3">{money(intake.unitCost)}</td>
                        <td className="p-3">{money(intake.totalCost)}</td>
                        <td className="p-3">{intake.receivedBy?.name || "—"}</td>
                        <td className="max-w-56 truncate p-3" title={intake.notes || ""}>{intake.notes || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
