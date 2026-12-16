import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout.jsx";
import Icon from "../components/Icon.jsx";
import PageHeader from "../components/PageHeader.jsx";
import SelectInput from "../components/SelectInput.jsx";
import InvoiceImport from "../components/InvoiceImport.jsx";
import api, { resolveAssetUrl } from "../api/axios.js";
import { generateEAN13, printBarcodeLabels } from "../utils/printing.js";
import { formatMoney, useShopSettings } from "../context/ShopSettingsContext.jsx";

const emptyForm = { name: "", sku: "", barcode: "", category: "", price: "", cost: "", stock: "", lowStockThreshold: 5, discountType: "amount", discountValue: 0 };

export default function Inventory() {
  const { settings } = useShopSettings();
  const money = (value) => formatMoney(value, settings);
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [savedInfo, setSavedInfo] = useState(null); // echoes exactly what the server saved
  const [stockDelta, setStockDelta] = useState({}); // { [productId]: "5" }
  const [imageFile, setImageFile] = useState(null);
  const [imageUploading, setImageUploading] = useState(false);
  const [imageError, setImageError] = useState("");
  const [suppliers, setSuppliers] = useState([]);
  const [shopName, setShopName] = useState(import.meta.env.VITE_APP_NAME || "KA POS");
  const [restockModal, setRestockModal] = useState(null); // { productId, productName, quantity }
  const [restockForm, setRestockForm] = useState({ supplierId: "", unitCost: "", notes: "" });

  const lowStockCount = useMemo(
    () => products.filter((product) => product.stock > 0 && product.stock <= product.lowStockThreshold).length,
    [products]
  );
  const outOfStockCount = useMemo(() => products.filter((product) => product.stock < 1).length, [products]);
  const visibleProducts = useMemo(() => {
    return products.filter((product) => {
      const stockMatches = stockFilter === "low" ? product.stock > 0 && product.stock <= product.lowStockThreshold : stockFilter === "out" ? product.stock < 1 : true;
      const categoryMatches = categoryFilter === "All" || (product.category || "Uncategorized") === categoryFilter;
      return stockMatches && categoryMatches;
    });
  }, [products, stockFilter, categoryFilter]);
  const categories = useMemo(() => [...new Set(products.map((product) => product.category || "Uncategorized"))].sort(), [products]);

  useEffect(() => {
    api.get("/suppliers").then((r) => setSuppliers(r.data)).catch(() => {});
    api.get("/shop-settings")
      .then(({ data }) => {
        if (data.companyName) setShopName(data.companyName);
      })
      .catch((settingsError) => console.error("Could not load shop name for barcode labels:", settingsError));
  }, []);

  const load = async () => {
    setProductsLoading(true);
    setProductsError("");
    try {
      const res = await api.get("/products", { params: search ? { search } : {} });
      setProducts(res.data);
    } catch (loadError) {
      setProductsError(loadError.response?.data?.message || "Could not load products.");
    } finally {
      setProductsLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [search]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSavedInfo(null);
    try {
      const payload = {
        ...form,
        barcode: form.barcode || undefined,
        price: Number(form.price),
        cost: Number(form.cost || 0),
        stock: Number(form.stock),
        lowStockThreshold: Number(form.lowStockThreshold || 5),
        discountType: form.discountType,
        discountValue: Number(form.discountValue || 0),
      };
      let saved;
      if (editingId) {
        const res = await api.put(`/products/${editingId}`, payload);
        saved = res.data;
      } else {
        const res = await api.post("/products", payload);
        saved = res.data;
      }
      setSavedInfo(saved); // this is the server's own record, not our local form guess
      setForm(emptyForm);
      setEditingId(null);
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Save failed");
    }
  };

  const edit = (p) => {
    setEditingId(p._id);
    setShowForm(true);
    setImageFile(null);
    setImageError("");
    setForm({
      name: p.name, sku: p.sku, barcode: p.barcode || "", category: p.category, price: p.price,
      cost: p.cost, stock: p.stock, lowStockThreshold: p.lowStockThreshold,
      discountType: p.discountType || "amount", discountValue: p.discountValue || 0,
    });
  };

  const uploadImage = async (productId) => {
    if (!imageFile) return;
    setImageUploading(true);
    setImageError("");
    try {
      const fd = new FormData();
      fd.append("image", imageFile);
      await api.post(`/products/${productId}/image`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setImageFile(null);
      load();
    } catch (err) {
      setImageError(err.response?.data?.message || "Image upload failed");
    } finally {
      setImageUploading(false);
    }
  };

  const removeImage = async (productId) => {
    if (!confirm("Remove this product's image?")) return;
    await api.delete(`/products/${productId}/image`);
    load();
  };

  const remove = async (id) => {
    if (!confirm("Deactivate this product?")) return;
    await api.delete(`/products/${id}`);
    load();
  };

  const printLabel = (p) => {
    if (!p.barcode) return alert("This product has no barcode yet — add one (or Generate) and save first.");
    printBarcodeLabels(p, shopName);
  };

  const adjustStock = async (id, delta, extra = {}) => {
    if (!delta) return;
    try {
      await api.patch(`/products/${id}/stock`, { delta, ...extra });
      load();
    } catch (err) {
      alert(err.response?.data?.message || "Stock update failed");
    }
  };

  const submitRestock = async (e) => {
    e.preventDefault();
    if (!restockModal) return;
    await adjustStock(restockModal.productId, restockModal.quantity, {
      supplierId: restockForm.supplierId || undefined,
      unitCost: Number(restockForm.unitCost || 0),
      notes: restockForm.notes || undefined,
    });
    setRestockModal(null);
    setRestockForm({ supplierId: "", unitCost: "", notes: "" });
  };

  const removeDiscount = async (p) => {
    if (!confirm(`Remove the discount on "${p.name}"?`)) return;
    try {
      await api.put(`/products/${p._id}`, {
        name: p.name,
        sku: p.sku,
        barcode: p.barcode,
        category: p.category,
        price: p.price,
        cost: p.cost,
        stock: p.stock,
        lowStockThreshold: p.lowStockThreshold,
        discountType: "amount",
        discountValue: 0,
      });
      load();
    } catch (err) {
      alert(err.response?.data?.message || "Could not remove discount");
    }
  };

  return (
    <Layout>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader title="Inventory" description="Manage your products and stock." eyebrow="Catalog" />
        <button type="button" onClick={()=>{setShowForm((shown)=>!shown);setEditingId(null);setForm(emptyForm);}} className="mb-5 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white"><Icon name="plus" className="h-4 w-4" />Add Product</button>
      </div>
      <div className="mb-4"><InvoiceImport onImported={load} /></div>
      <div className="grid grid-cols-1 gap-4">
        {showForm && <form onSubmit={submit} className="grid h-fit gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4 sm:p-5">
          <h2 className="font-semibold text-sm">{editingId ? "Edit Product" : "Add Product"}</h2>
          {error && <p className="text-xs text-red-600">{error}</p>}
          {savedInfo && (
            <div className="text-xs bg-green-50 border border-green-200 text-green-800 rounded-lg p-2">
              Saved "{savedInfo.name}" — server has discount:{" "}
              {savedInfo.discountValue > 0
                ? savedInfo.discountType === "percent"
                  ? `${savedInfo.discountValue}% off`
                  : `${settings.currencySymbol} ${savedInfo.discountValue} off/unit`
                : "none"}
            </div>
          )}
          <input required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input required placeholder="SKU" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <div className="flex gap-1">
            <input placeholder="Barcode (scan, type, or generate)" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} className="flex-1 border rounded-lg px-2 py-1.5 text-sm" />
            <button type="button" onClick={() => setForm({ ...form, barcode: generateEAN13() })} className="text-xs bg-gray-100 hover:bg-gray-200 rounded-lg px-2">Generate</button>
          </div>
          <input placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input required type="number" step="0.01" placeholder="Price" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input type="number" step="0.01" placeholder="Cost" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input required type="number" placeholder="Stock" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input type="number" placeholder="Low stock threshold" value={form.lowStockThreshold} onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <div>
            <label className="text-xs text-gray-500">Discount (admin-set, applies automatically at checkout)</label>
            <div className="flex gap-1 mt-1">
              <SelectInput
                value={form.discountType}
                onChange={(discountType) => setForm({ ...form, discountType })}
                aria-label="Discount type"
                className="shrink-0"
                options={[
                  { value: "amount", label: `${settings.currencySymbol} off / unit` },
                  { value: "percent", label: "% off" },
                ]}
              />
              <input type="number" min="0" placeholder="0" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: e.target.value })} className="flex-1 border rounded-lg px-2 py-1.5 text-sm" />
            </div>
          </div>
          <div className="flex gap-2">
            <button className="flex-1 bg-brand text-white rounded-lg py-1.5 text-sm">{editingId ? "Update" : "Add"}</button>
            <button type="button" onClick={() => { setShowForm(false);setEditingId(null);setForm(emptyForm);setImageFile(null); }} className="text-sm text-gray-500 px-3">Cancel</button>
          </div>
          {!editingId && <p className="text-xs text-gray-400">Save the product first, then click "Edit" to add an image.</p>}

          {editingId && (
            <div className="border-t pt-3 mt-1">
              <label className="text-xs text-gray-500">Product Image</label>
              {(() => {
                const current = products.find((p) => p._id === editingId);
                return current?.imageUrl ? (
                  <div className="flex items-center gap-2 mt-1">
                    <img src={resolveAssetUrl(current.imageUrl)} alt={current.name} className="w-14 h-14 object-cover rounded-lg border" />
                    <button type="button" onClick={() => removeImage(editingId)} className="text-xs text-red-500">Remove image</button>
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 mt-1">No image yet</p>
                );
              })()}
              <div className="flex gap-1 mt-2">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                  className="flex-1 text-xs"
                />
                <button
                  type="button"
                  disabled={!imageFile || imageUploading}
                  onClick={() => uploadImage(editingId)}
                  className="text-xs bg-gray-100 hover:bg-gray-200 disabled:opacity-40 px-3 py-1.5 rounded-lg whitespace-nowrap"
                >
                  {imageUploading ? "Uploading..." : "Upload"}
                </button>
              </div>
              {imageError && <p className="text-xs text-red-600 mt-1">{imageError}</p>}
            </div>
          )}
        </form>}

        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap gap-2">
            <input placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)} className="flex-1 border rounded-lg px-3 py-2 text-sm" />
            <SelectInput
              aria-label="Filter products by stock status"
              value={stockFilter}
              onChange={setStockFilter}
              className="w-full sm:w-48"
              options={[
                { value: "all", label: "All stock" },
                { value: "low", label: `Low stock (${lowStockCount})` },
                { value: "out", label: `Out of stock (${outOfStockCount})` },
              ]}
            />
            <button
              onClick={() => {
                const withBarcodes = visibleProducts.filter((p) => p.barcode);
                if (withBarcodes.length === 0) return alert("No products with barcodes to print.");
                printBarcodeLabels(withBarcodes, shopName);
              }}
              className="text-sm bg-gray-100 hover:bg-gray-200 px-3 rounded-lg whitespace-nowrap"
            >
              Print All Labels
            </button>
          </div>
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
            {["All", ...categories].map((category)=><button key={category} type="button" onClick={()=>setCategoryFilter(category)} className={`shrink-0 rounded-xl px-4 py-2 text-sm font-semibold ${categoryFilter===category?"bg-brand text-white":"bg-white text-slate-700"}`}>{category}</button>)}
          </div>
          {productsError&&<p role="alert" className="mb-3 rounded-xl bg-red-50 p-4 text-sm text-red-700">{productsError}</p>}
          {productsLoading?<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Array.from({length:8},(_,i)=><div key={i} className="h-64 animate-pulse rounded-2xl bg-white" />)}</div>:<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {visibleProducts.map((p)=><article key={p._id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <Link to={`/inventory/${p._id}`} className="flex h-36 items-center justify-center rounded-xl bg-[#f5f7fc]">{p.imageUrl?<img src={resolveAssetUrl(p.imageUrl)} alt={p.name} className="h-full w-full rounded-xl object-contain p-2"/>:<Icon name="image" className="h-10 w-10 text-blue-200" />}</Link>
              <div className="pt-3"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900">{p.name}</p><p className="mt-1 text-xs text-slate-500">{p.sku} · {p.category||"General"}</p></div><span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${p.stock<=p.lowStockThreshold?"bg-amber-50 text-amber-700":"bg-emerald-50 text-emerald-700"}`}>{p.stock<=p.lowStockThreshold?"Low stock":"In stock"}</span></div>
                <div className="mt-3 flex items-end justify-between"><strong className="text-lg text-slate-900">{money(p.price)}</strong><span className="text-xs text-slate-500">Stock: {p.stock}</span></div>
                {p.discountValue>0&&<div className="mt-1 text-xs font-medium text-orange-600">{p.discountType==="percent"?`${p.discountValue}% off`:`${settings.currencySymbol} ${p.discountValue} off/unit`} <button type="button" onClick={()=>removeDiscount(p)} title="Remove discount" aria-label={`Remove discount from ${p.name}`}><Icon name="close" className="inline h-3.5 w-3.5" /></button></div>}
                <div className="mt-3 flex items-center gap-1 border-t border-slate-100 pt-3"><input aria-label={`Stock adjustment for ${p.name}`} type="number" placeholder="Qty" value={stockDelta[p._id]||""} onChange={(e)=>setStockDelta({...stockDelta,[p._id]:e.target.value})} className="w-16 rounded-lg border px-2 py-1 text-xs"/><button onClick={()=>{const qty=Number(stockDelta[p._id]||0);if(!qty)return;setRestockModal({productId:p._id,productName:p.name,quantity:qty});setRestockForm({supplierId:"",unitCost:p.cost||"",notes:""});setStockDelta({...stockDelta,[p._id]:""});}} className="rounded-lg bg-blue-50 px-2 py-1 text-xs font-bold text-brand" title="Add stock" aria-label={`Add stock for ${p.name}`}><Icon name="plus" className="h-4 w-4" /></button><button onClick={()=>{adjustStock(p._id,-Number(stockDelta[p._id]||0));setStockDelta({...stockDelta,[p._id]:""});}} className="rounded-lg bg-red-50 px-2 py-1 text-xs font-bold text-red-600" title="Remove stock" aria-label={`Remove stock from ${p.name}`}><Icon name="minus" className="h-4 w-4" /></button><div className="ml-auto flex gap-2"><Link to={`/inventory/${p._id}`} className="text-xs font-semibold text-brand">Details</Link><button onClick={()=>printLabel(p)} className="text-xs text-slate-500">Label</button><button onClick={()=>edit(p)} className="text-xs font-semibold text-brand">Edit</button></div></div>
              </div>
            </article>)}
            {!visibleProducts.length&&<p className="col-span-full rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">No products match this filter.</p>}
          </div>}
        </div>
      </div>

      {restockModal && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-10 p-3 sm:p-6" onClick={() => setRestockModal(null)}>
        <form onSubmit={submitRestock} className="bg-white rounded-xl p-4 sm:p-5 w-full max-w-sm space-y-2" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-semibold">Restock: {restockModal.productName}</h2>
            <p className="text-xs text-gray-500 mb-2">Adding {restockModal.quantity} units. Who supplied this? (optional, but recommended for tracking)</p>
            <SelectInput
              value={restockForm.supplierId}
              onChange={(supplierId) => setRestockForm({ ...restockForm, supplierId })}
              aria-label="Supplier"
              className="w-full"
              options={[
                { value: "", label: "Unknown / not specified" },
                ...suppliers.map((supplier) => ({ value: supplier._id, label: supplier.name })),
              ]}
            />
            <input
              type="number"
              step="0.01"
              placeholder="Unit cost (optional)"
              value={restockForm.unitCost}
              onChange={(e) => setRestockForm({ ...restockForm, unitCost: e.target.value })}
              className="w-full border rounded-lg px-2 py-1.5 text-sm"
            />
            <input
              placeholder="Notes (optional)"
              value={restockForm.notes}
              onChange={(e) => setRestockForm({ ...restockForm, notes: e.target.value })}
              className="w-full border rounded-lg px-2 py-1.5 text-sm"
            />
            <div className="flex gap-2 pt-1">
              <button className="flex-1 bg-brand text-white rounded-lg py-1.5 text-sm">Confirm Restock</button>
              <button type="button" onClick={() => setRestockModal(null)} className="text-sm text-gray-500 px-3">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </Layout>
  );
}
