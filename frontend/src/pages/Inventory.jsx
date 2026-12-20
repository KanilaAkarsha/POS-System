import { lazy, Suspense, useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import PageHeader from "../components/PageHeader.jsx";
import SelectInput from "../components/SelectInput.jsx";
import InvoiceImport from "../components/InvoiceImport.jsx";
import api, { resolveAssetUrl } from "../api/axios.js";
import { generateEAN13, printBarcodeLabels } from "../utils/printing.js";
import { formatMoney, useShopSettings } from "../context/ShopSettingsContext.jsx";
import { productCodeFromScan } from "../utils/barcode.js";

const CameraBarcodeScanner = lazy(() => import("../components/CameraBarcodeScanner.jsx"));

const emptyForm = { name: "", sku: "", barcode: "", batchNumber: "", manufacturingDate: "", expiryDate: "", netWeight: "", category: "", price: "", cost: "", stock: "", lowStockThreshold: 5, discountType: "amount", discountValue: 0 };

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
  const imageInputRef = useRef(null);
  const [suppliers, setSuppliers] = useState([]);
  const [shopSettings, setShopSettings] = useState({});
  const [restockModal, setRestockModal] = useState(null); // { productId, productName, quantity }
  const [restockForm, setRestockForm] = useState({ supplierId: "", unitCost: "", notes: "" });
  const [selectedId, setSelectedId] = useState(null);
  const [selectedStockQuantity, setSelectedStockQuantity] = useState("");
  const [selectedStockError, setSelectedStockError] = useState("");
  const [recentIntakes, setRecentIntakes] = useState([]);
  const [intakeRefresh, setIntakeRefresh] = useState(0);
  const [cameraScannerOpen, setCameraScannerOpen] = useState(false);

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
  const selectedProduct = products.find((product) => product._id === selectedId) || products[0] || null;

  useEffect(() => {
    api.get("/suppliers").then((r) => setSuppliers(r.data)).catch(() => {});
    api.get("/shop-settings")
      .then(({ data }) => {
        setShopSettings(data);
      })
      .catch((settingsError) => console.error("Could not load shop name for barcode labels:", settingsError));
  }, []);

  const load = async (signal) => {
    setProductsLoading(true);
    setProductsError("");
    try {
      const res = await api.get("/products", { params: search ? { search } : {}, signal });
      setProducts(res.data);
      setSelectedId((current) => current && res.data.some((product) => product._id === current) ? current : res.data[0]?._id || null);
    } catch (loadError) {
      if (!signal?.aborted) setProductsError(loadError.response?.data?.message || "Could not load products.");
    } finally {
      if (!signal?.aborted) setProductsLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    if (!search) {
      load(controller.signal);
      return () => controller.abort();
    }
    const t = setTimeout(() => load(controller.signal), 250);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [search]);

  useEffect(() => {
    if (!selectedProduct?._id) {
      setRecentIntakes([]);
      return;
    }
    let active = true;
    api.get("/stock-intakes", { params: { product: selectedProduct._id } })
      .then(({ data }) => active && setRecentIntakes(data.slice(0, 3)))
      .catch(() => active && setRecentIntakes([]));
    return () => { active = false; };
  }, [selectedProduct?._id, intakeRefresh]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSavedInfo(null);
    try {
      const payload = {
        ...form,
        barcode: form.barcode || undefined,
        manufacturingDate: form.manufacturingDate || null,
        expiryDate: form.expiryDate || null,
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
      batchNumber: p.batchNumber || "", manufacturingDate: p.manufacturingDate ? String(p.manufacturingDate).slice(0, 10) : "",
      expiryDate: p.expiryDate ? String(p.expiryDate).slice(0, 10) : "", netWeight: p.netWeight || "",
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
      await api.post(`/products/${productId}/image`, fd);
      setImageFile(null);
      if (imageInputRef.current) imageInputRef.current.value = "";
      await load();
    } catch (err) {
      setImageError(err.response?.data?.message || err.message || "Image upload failed. Please try again.");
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
    printBarcodeLabels(p, shopSettings);
  };

  const adjustStock = async (id, delta, extra = {}) => {
    if (!delta) return;
    try {
      await api.patch(`/products/${id}/stock`, { delta, ...extra });
      await load();
      if (delta > 0) setIntakeRefresh((current) => current + 1);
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
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader title="Inventory" description="Manage your products and stock." eyebrow="Catalog" />
        <button type="button" onClick={()=>{setShowForm((shown)=>!shown);setEditingId(null);setForm(emptyForm);setImageFile(null);setImageError("");}} className="mb-5 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white"><Icon name="plus" className="h-4 w-4" />Add Product</button>
      </div>
      <div className="mb-4"><InvoiceImport onImported={load} /></div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(290px,.8fr)]">
        {showForm && <form onSubmit={submit} className="grid h-fit min-w-0 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4 sm:p-5 xl:col-span-2">
          <h2 className="font-semibold text-sm sm:col-span-2 lg:col-span-4">{editingId ? "Edit Product" : "Add Product"}</h2>
          {error && <p className="text-xs text-red-600 sm:col-span-2 lg:col-span-4">{error}</p>}
          {savedInfo && (
            <div className="text-xs bg-green-50 border border-green-200 text-green-800 rounded-lg p-2 sm:col-span-2 lg:col-span-4">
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
          <div className="flex min-w-0 gap-1">
            <input placeholder="Barcode (scan, type, or generate)" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} className="min-w-0 flex-1 border rounded-lg px-2 py-1.5 text-sm" />
            <button type="button" onClick={() => setCameraScannerOpen(true)} aria-label="Scan product barcode or QR code" className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 px-2 text-brand" title="Scan barcode or QR code"><Icon name="barcode" className="h-4 w-4" /><span className="hidden min-[420px]:ml-1 min-[420px]:inline">Scan</span></button>
            <button type="button" onClick={() => setForm({ ...form, barcode: generateEAN13() })} className="text-xs bg-gray-100 hover:bg-gray-200 rounded-lg px-2">Generate</button>
          </div>
          <input placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input placeholder="Batch number (label)" value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input type="date" aria-label="Manufacturing date for barcode label" value={form.manufacturingDate} onChange={(e) => setForm({ ...form, manufacturingDate: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input type="date" aria-label="Expiry date for barcode label" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
          <input placeholder="Net weight (e.g. 1 kg)" value={form.netWeight} onChange={(e) => setForm({ ...form, netWeight: e.target.value })} className="w-full border rounded-lg px-2 py-1.5 text-sm" />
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
              <input type="number" min="0" placeholder="0" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: e.target.value })} className="min-w-0 flex-1 border rounded-lg px-2 py-1.5 text-sm" />
            </div>
          </div>
          <div className="flex gap-2 sm:col-span-2 lg:col-span-4 lg:justify-self-end lg:w-full lg:max-w-sm">
            <button className="flex-1 bg-brand text-white rounded-lg py-1.5 text-sm">{editingId ? "Update" : "Add"}</button>
            <button type="button" onClick={() => { setShowForm(false);setEditingId(null);setForm(emptyForm);setImageFile(null);setImageError(""); }} className="text-sm text-gray-500 px-3">Cancel</button>
          </div>
          {!editingId && <p className="text-xs text-gray-400 sm:col-span-2 lg:col-span-4">Save the product first, then click "Edit" to add an image.</p>}

          {editingId && (
            <div className="min-w-0 border-t pt-3 mt-1 sm:col-span-2 lg:col-span-4">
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
              <div className="mt-2 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    if (file && file.size > 10 * 1024 * 1024) {
                      setImageFile(null);
                      setImageError("Image must be 10 MB or smaller.");
                      e.target.value = "";
                      return;
                    }
                    setImageFile(file);
                    setImageError("");
                  }}
                  className="min-w-0 flex-1 text-xs"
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
              <p className="mt-1 text-xs text-gray-400">JPG, PNG, WebP, or GIF · Maximum 10 MB.</p>
              {imageFile && <p className="mt-1 truncate text-xs text-gray-500">Selected: {imageFile.name}</p>}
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
                printBarcodeLabels(withBarcodes, shopSettings);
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
          {productsLoading?<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{Array.from({length:8},(_,i)=><div key={i} className="h-64 animate-pulse rounded-2xl bg-white" />)}</div>:<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {visibleProducts.map((p)=><article key={p._id} className={`overflow-hidden rounded-2xl border bg-white p-3 shadow-sm ${selectedProduct?._id === p._id ? "border-brand ring-1 ring-brand/20" : "border-slate-200"}`}>
              <button type="button" onClick={() => setSelectedId(p._id)} aria-label={`View details for ${p.name}`} aria-pressed={selectedProduct?._id === p._id} className="flex h-36 w-full items-center justify-center rounded-xl bg-[#f5f7fc]">{p.imageUrl?<img src={resolveAssetUrl(p.imageUrl)} alt={p.name} className="h-full w-full rounded-xl object-contain p-2"/>:<Icon name="image" className="h-10 w-10 text-blue-200" />}</button>
              <div className="pt-3"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900">{p.name}</p><p className="mt-1 text-xs text-slate-500">{p.sku} · {p.category||"General"}</p></div><span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${p.stock<=p.lowStockThreshold?"bg-amber-50 text-amber-700":"bg-emerald-50 text-emerald-700"}`}>{p.stock<=p.lowStockThreshold?"Low stock":"In stock"}</span></div>
                <div className="mt-3 flex items-end justify-between"><strong className="text-lg text-slate-900">{money(p.price)}</strong><span className="text-xs text-slate-500">Stock: {p.stock}</span></div>
                {p.discountValue>0&&<div className="mt-1 text-xs font-medium text-orange-600">{p.discountType==="percent"?`${p.discountValue}% off`:`${settings.currencySymbol} ${p.discountValue} off/unit`} <button type="button" onClick={()=>removeDiscount(p)} title="Remove discount" aria-label={`Remove discount from ${p.name}`}><Icon name="close" className="inline h-3.5 w-3.5" /></button></div>}
                <div className="mt-3 flex items-center gap-1 border-t border-slate-100 pt-3"><input aria-label={`Stock adjustment for ${p.name}`} type="number" placeholder="Qty" value={stockDelta[p._id]||""} onChange={(e)=>setStockDelta({...stockDelta,[p._id]:e.target.value})} className="w-16 rounded-lg border px-2 py-1 text-xs"/><button onClick={()=>{const qty=Number(stockDelta[p._id]||0);if(!qty)return;setRestockModal({productId:p._id,productName:p.name,quantity:qty});setRestockForm({supplierId:"",unitCost:p.cost||"",notes:""});setStockDelta({...stockDelta,[p._id]:""});}} className="rounded-lg bg-blue-50 px-2 py-1 text-xs font-bold text-brand" title="Add stock" aria-label={`Add stock for ${p.name}`}><Icon name="plus" className="h-4 w-4" /></button><button onClick={()=>{adjustStock(p._id,-Number(stockDelta[p._id]||0));setStockDelta({...stockDelta,[p._id]:""});}} className="rounded-lg bg-red-50 px-2 py-1 text-xs font-bold text-red-600" title="Remove stock" aria-label={`Remove stock from ${p.name}`}><Icon name="minus" className="h-4 w-4" /></button><div className="ml-auto flex gap-2"><Link to={`/inventory/${p._id}`} className="text-xs font-semibold text-brand">Details</Link><button onClick={()=>printLabel(p)} className="text-xs text-slate-500">Label</button><button onClick={()=>edit(p)} className="text-xs font-semibold text-brand">Edit</button></div></div>
              </div>
            </article>)}
            {!visibleProducts.length&&<p className="col-span-full rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">No products match this filter.</p>}
          </div>}
        </div>
        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 xl:sticky xl:top-5">
          {!selectedProduct ? <p className="py-10 text-center text-sm text-slate-500">Select a product to view its details.</p> : <>
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3"><h2 className="flex min-w-0 items-center gap-2 text-base font-bold text-slate-900"><Icon name="inventory" className="h-5 w-5 shrink-0" /><span className="truncate">Product Details</span></h2><button type="button" onClick={() => edit(selectedProduct)} className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm font-semibold text-brand"><Icon name="edit" className="h-4 w-4" />Edit</button></div>
            <div className="grid grid-cols-[minmax(100px,.8fr)_minmax(0,1fr)] items-center gap-4 border-b border-slate-100 py-4"><div className="grid h-32 place-items-center rounded-xl bg-slate-50">{selectedProduct.imageUrl ? <img src={resolveAssetUrl(selectedProduct.imageUrl)} alt={selectedProduct.name} className="h-full w-full rounded-xl object-contain p-2" /> : <Icon name="image" className="h-10 w-10 text-blue-200" />}</div><div className="min-w-0"><h3 className="break-words text-lg font-bold text-slate-900">{selectedProduct.name}</h3><p className="mt-1 text-lg font-bold text-slate-900">{money(selectedProduct.price)}</p><Link to={`/inventory/${selectedProduct._id}`} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand">Full product history<Icon name="arrowRight" className="h-3 w-3" /></Link></div></div>
            <dl className="space-y-3 border-b border-slate-100 py-4 text-sm"><div className="flex justify-between gap-3"><dt className="text-slate-500">Category</dt><dd className="text-right font-medium text-slate-800">{selectedProduct.category || "Uncategorized"}</dd></div><div className="flex justify-between gap-3"><dt className="text-slate-500">Barcode</dt><dd className="break-all text-right font-medium text-slate-800">{selectedProduct.barcode || "Not set"}</dd></div><div className="flex justify-between gap-3"><dt className="text-slate-500">Stock Quantity</dt><dd className={`rounded-full px-3 py-1 font-semibold ${selectedProduct.stock <= selectedProduct.lowStockThreshold ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>{selectedProduct.stock}</dd></div></dl>
            <div className="border-b border-slate-100 py-4"><h3 className="font-semibold text-slate-900">Update Stock</h3><div className="mt-3 flex gap-2"><input aria-label="Quantity to add to stock" type="number" min="1" step="1" value={selectedStockQuantity} onChange={(event) => { setSelectedStockQuantity(event.target.value); setSelectedStockError(""); }} placeholder="Qty" className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm" /><button type="button" onClick={() => { const quantity = Number(selectedStockQuantity); if (!Number.isInteger(quantity) || quantity <= 0) { setSelectedStockError("Enter a whole quantity greater than zero."); return; } setRestockModal({ productId: selectedProduct._id, productName: selectedProduct.name, quantity }); setRestockForm({ supplierId: "", unitCost: selectedProduct.cost || "", notes: "" }); setSelectedStockQuantity(""); }} className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white">Update</button></div>{selectedStockError && <p role="alert" className="mt-2 text-xs text-red-600">{selectedStockError}</p>}</div>
            <div className="pt-4"><div className="mb-3 flex items-center justify-between"><h3 className="font-semibold text-slate-900">Recent Stock Activity</h3><Link to={`/inventory/${selectedProduct._id}`} className="text-xs font-semibold text-brand">View all</Link></div>{recentIntakes.length ? <div className="divide-y divide-slate-100">{recentIntakes.map((intake) => <div key={intake._id} className="flex items-center justify-between gap-2 py-2 text-xs"><span className="min-w-0"><strong className="block truncate font-medium text-slate-800">Stock received</strong><span className="text-slate-500">{intake.supplierName || "Supplier not recorded"}</span></span><span className="shrink-0 text-emerald-700">+{intake.quantity}</span></div>)}</div> : <p className="text-xs text-slate-500">No stock receipts recorded yet.</p>}</div>
          </>}
        </aside>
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
      {cameraScannerOpen && <Suspense fallback={<div role="status" className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/70 text-sm font-medium text-white">Loading scanner…</div>}><CameraBarcodeScanner
        onClose={() => setCameraScannerOpen(false)}
        onDetected={(rawValue) => {
          setForm((current) => ({ ...current, barcode: productCodeFromScan(rawValue) }));
          setCameraScannerOpen(false);
        }}
      /></Suspense>}
    </>
  );
}
