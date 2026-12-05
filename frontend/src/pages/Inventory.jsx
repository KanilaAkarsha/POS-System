import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout.jsx";
import PageHeader from "../components/PageHeader.jsx";
import SelectInput from "../components/SelectInput.jsx";
import InvoiceImport from "../components/InvoiceImport.jsx";
import api, { resolveAssetUrl } from "../api/axios.js";
import { generateEAN13, printBarcodeLabels } from "../utils/printing.js";
import { SkeletonTableRows } from "../components/Skeleton.jsx";

const emptyForm = { name: "", sku: "", barcode: "", category: "", price: "", cost: "", stock: "", lowStockThreshold: 5, discountType: "amount", discountValue: 0 };

export default function Inventory() {
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [savedInfo, setSavedInfo] = useState(null); // echoes exactly what the server saved
  const [stockDelta, setStockDelta] = useState({}); // { [productId]: "5" }
  const [imageFile, setImageFile] = useState(null);
  const [imageUploading, setImageUploading] = useState(false);
  const [imageError, setImageError] = useState("");
  const [suppliers, setSuppliers] = useState([]);
  const [shopName, setShopName] = useState(import.meta.env.VITE_APP_NAME || "Shop POS");
  const [restockModal, setRestockModal] = useState(null); // { productId, productName, quantity }
  const [restockForm, setRestockForm] = useState({ supplierId: "", unitCost: "", notes: "" });

  const lowStockCount = useMemo(
    () => products.filter((product) => product.stock > 0 && product.stock <= product.lowStockThreshold).length,
    [products]
  );
  const outOfStockCount = useMemo(() => products.filter((product) => product.stock < 1).length, [products]);
  const unitsInStock = useMemo(() => products.reduce((sum, product) => sum + product.stock, 0), [products]);
  const visibleProducts = useMemo(() => {
    if (stockFilter === "low") return products.filter((product) => product.stock > 0 && product.stock <= product.lowStockThreshold);
    if (stockFilter === "out") return products.filter((product) => product.stock < 1);
    return products;
  }, [products, stockFilter]);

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
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Save failed");
    }
  };

  const edit = (p) => {
    setEditingId(p._id);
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
      <PageHeader title="Inventory" description="Manage products, pricing and stock levels." eyebrow="Catalog" />
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: "Products in results", value: products.length, accent: "text-slate-900", tint: "bg-slate-100" },
          { label: "Need restocking", value: lowStockCount, accent: "text-amber-800", tint: "bg-amber-100" },
          { label: "Units on hand", value: unitsInStock.toLocaleString(), accent: "text-emerald-800", tint: "bg-emerald-100" },
        ].map((stat, index) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <span className={`grid h-10 w-10 place-items-center rounded-xl text-sm font-bold ${stat.tint} ${stat.accent}`}>
              {["# ", "!", "↑"][index]}
            </span>
            <div>
              <p className="text-xs font-medium text-slate-500">{stat.label}</p>
              <p className={`mt-1 text-xl font-bold tracking-tight ${stat.accent}`}>
                {productsLoading ? <span className="inline-flex"><span className="skeleton h-6 w-16" /></span> : stat.value}
              </p>
            </div>
          </div>
        ))}
      </div>
      <InvoiceImport onImported={load} />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3 xl:gap-6">
        <form onSubmit={submit} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="font-semibold text-sm">{editingId ? "Edit Product" : "Add Product"}</h2>
          {error && <p className="text-xs text-red-600">{error}</p>}
          {savedInfo && (
            <div className="text-xs bg-green-50 border border-green-200 text-green-800 rounded-lg p-2">
              Saved "{savedInfo.name}" — server has discount:{" "}
              {savedInfo.discountValue > 0
                ? savedInfo.discountType === "percent"
                  ? `${savedInfo.discountValue}% off`
                  : `Rs.${savedInfo.discountValue} off/unit`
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
                  { value: "amount", label: "Rs. off / unit" },
                  { value: "percent", label: "% off" },
                ]}
              />
              <input type="number" min="0" placeholder="0" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: e.target.value })} className="flex-1 border rounded-lg px-2 py-1.5 text-sm" />
            </div>
          </div>
          <div className="flex gap-2">
            <button className="flex-1 bg-brand text-white rounded-lg py-1.5 text-sm">{editingId ? "Update" : "Add"}</button>
            {editingId && (
              <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); setImageFile(null); }} className="text-sm text-gray-500 px-3">Cancel</button>
            )}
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
        </form>

        <div className="min-w-0 xl:col-span-2">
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
          <div className="table-scroll rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs text-gray-500">
                <tr>
                  <th className="p-3">Image</th><th className="p-3">Name</th><th className="p-3">SKU</th><th className="p-3">Barcode</th><th className="p-3">Price</th><th className="p-3">Discount</th><th className="p-3">Stock</th><th className="p-3">Adjust Stock</th><th className="p-3"></th>
                </tr>
              </thead>
              {productsLoading ? <SkeletonTableRows rows={5} columns={9} /> : <tbody>
                {visibleProducts.map((p) => (
                  <tr key={p._id} className="border-t">
                    <td className="p-3">
                      {p.imageUrl ? (
                        <img src={resolveAssetUrl(p.imageUrl)} alt={p.name} className="w-10 h-10 object-cover rounded-lg border" />
                      ) : (
                        <div className="w-10 h-10 rounded-lg border border-dashed flex items-center justify-center text-gray-300 text-xs">—</div>
                      )}
                    </td>
                    <td className="p-3">{p.name}</td>
                    <td className="p-3 text-gray-500">{p.sku}</td>
                    <td className="p-3 text-gray-400">{p.barcode || "—"}</td>
                    <td className="p-3">Rs. {p.price.toFixed(2)}</td>
                    <td className="p-3 text-xs">
                      {p.discountValue > 0 ? (
                        <div className="flex items-center gap-1.5">
                          <span className="text-orange-600 font-medium">
                            {p.discountType === "percent" ? `${p.discountValue}% off` : `Rs.${p.discountValue} off/unit`}
                          </span>
                          <button onClick={() => removeDiscount(p)} className="text-gray-400 hover:text-red-500" title="Remove discount">
                            ✕
                          </button>
                        </div>
                      ) : (
                        <span className="text-gray-300">none</span>
                      )}
                    </td>
                    <td className={`p-3 ${p.stock <= p.lowStockThreshold ? "text-red-600 font-medium" : ""}`}>{p.stock}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          placeholder="Qty"
                          value={stockDelta[p._id] || ""}
                          onChange={(e) => setStockDelta({ ...stockDelta, [p._id]: e.target.value })}
                          className="w-16 border rounded px-1 py-1 text-xs"
                        />
                        <button
                          onClick={() => {
                            const qty = Number(stockDelta[p._id] || 0);
                            if (!qty) return;
                            setRestockModal({ productId: p._id, productName: p.name, quantity: qty });
                            setRestockForm({ supplierId: "", unitCost: p.cost || "", notes: "" });
                            setStockDelta({ ...stockDelta, [p._id]: "" });
                          }}
                          className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded"
                          title="Add stock"
                        >
                          +
                        </button>
                        <button
                          onClick={() => { adjustStock(p._id, -Number(stockDelta[p._id] || 0)); setStockDelta({ ...stockDelta, [p._id]: "" }); }}
                          className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded"
                          title="Remove stock"
                        >
                          −
                        </button>
                      </div>
                    </td>
                    <td className="p-3 text-right space-x-2">
                      <Link to={`/inventory/${p._id}`} className="text-brand text-xs">Details</Link>
                      <button onClick={() => printLabel(p)} className="text-brand text-xs">Label</button>
                      <button onClick={() => edit(p)} className="text-brand text-xs">Edit</button>
                      <button onClick={() => remove(p._id)} className="text-red-500 text-xs">Remove</button>
                    </td>
                  </tr>
                ))}
                {!productsError && visibleProducts.length === 0 && (
                  <tr>
                    <td colSpan="9" className="p-8 text-center text-sm text-slate-500">
                      No products match this stock filter.
                    </td>
                  </tr>
                )}
              </tbody>}
            </table>
            {productsError && <p role="alert" className="p-4 text-sm text-red-700">{productsError}</p>}
          </div>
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
