import { useState, useEffect, useMemo, useRef } from "react";
import Layout from "../components/Layout.jsx";
import PageHeader from "../components/PageHeader.jsx";
import SelectInput from "../components/SelectInput.jsx";
import api, { resolveAssetUrl } from "../api/axios.js";
import { printPdfBlob } from "../utils/printing.js";
import { Skeleton } from "../components/Skeleton.jsx";

export default function POS() {
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [barcode, setBarcode] = useState("");
  const [barcodeError, setBarcodeError] = useState("");
  const [barcodeMessage, setBarcodeMessage] = useState("");
  const barcodeTimer = useRef(null);
  const [cart, setCart] = useState([]); // { productId, name, price, quantity, stock }
  const [payments, setPayments] = useState([{ method: "cash", amount: "" }]);
  const [customerName, setCustomerName] = useState("");
  const [message, setMessage] = useState("");
  const [lastSale, setLastSale] = useState(null);

  // loyalty / customer state
  const [customerPhone, setCustomerPhone] = useState("");
  const [customer, setCustomer] = useState(null); // { _id, name, phone, loyaltyPoints }
  const [customerError, setCustomerError] = useState("");
  const [redeemPoints, setRedeemPoints] = useState(0);

  const loadProducts = async () => {
    setProductsLoading(true);
    setProductsError("");
    try {
      const res = await api.get("/products", { params: search ? { search } : {} });
      setProducts(res.data);
    } catch (error) {
      setProductsError(error.response?.data?.message || "Could not load products.");
    } finally {
      setProductsLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(loadProducts, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => () => window.clearTimeout(barcodeTimer.current), []);

  useEffect(() => {
    const onFocus = () => loadProducts();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [search]);

  // Re-sync any items already sitting in the cart with the latest
  // price/discount from the server (in case an admin changed the
  // product's discount after it was added to this cart).
  const syncCartWithLatest = async () => {
    if (cart.length === 0) return;
    const updated = await Promise.all(
      cart.map(async (item) => {
        try {
          const res = await api.get(`/products/${item.productId}`);
          const p = res.data;
          return {
            ...item,
            price: p.price,
            stock: p.stock,
            discountType: p.discountType || "amount",
            discountValue: p.discountValue || 0,
            quantity: Math.min(item.quantity, p.stock),
          };
        } catch {
          return item;
        }
      })
    );
    setCart(updated);
    loadProducts();
  };

  const lookupBarcode = async (code) => {
    const normalizedCode = code.trim();
    if (!normalizedCode) return;
    setBarcode((current) => current.trim() === normalizedCode ? "" : current);
    setBarcodeError("");
    setBarcodeMessage("");
    try {
      const localProduct = products.find((product) => product.barcode === normalizedCode);
      const product = localProduct || (await api.get(`/products/barcode/${encodeURIComponent(normalizedCode)}`)).data;
      if (product.stock < 1) {
        setBarcodeError(`${product.name} is out of stock.`);
        return;
      }
      if (!addToCart(product)) {
        setBarcodeError(`No more stock available for ${product.name}.`);
        return;
      }
      setBarcodeMessage(`${product.name} added to bill.`);
    } catch (error) {
      setBarcodeError(error.response?.data?.message || "Barcode not found");
    }
  };

  const handleBarcodeChange = (value) => {
    setBarcode(value);
    setBarcodeError("");
    setBarcodeMessage("");
    window.clearTimeout(barcodeTimer.current);
    if (!value.trim()) return;
    barcodeTimer.current = window.setTimeout(() => lookupBarcode(value), 140);
  };

  const scanBarcode = (event) => {
    event.preventDefault();
    window.clearTimeout(barcodeTimer.current);
    lookupBarcode(barcode);
  };

  const lookupCustomer = async () => {
    if (!customerPhone.trim()) return;
    setCustomerError("");
    try {
      const res = await api.get("/customers/lookup", { params: { phone: customerPhone.trim() } });
      setCustomer(res.data);
      setRedeemPoints(0);
    } catch (err) {
      setCustomer(null);
      setCustomerError(err.response?.data?.message || "Customer not found");
    }
  };

  const clearCustomer = () => {
    setCustomer(null);
    setCustomerPhone("");
    setRedeemPoints(0);
    setCustomerError("");
  };

  const addToCart = (product) => {
    const existing = cart.find((item) => item.productId === product._id);
    if (product.stock < 1 || (existing && existing.quantity >= product.stock)) return false;
    setCart((prev) => {
      const currentItem = prev.find((i) => i.productId === product._id);
      if (currentItem) {
        if (currentItem.quantity >= product.stock) return prev;
        return prev.map((i) =>
          i.productId === product._id
            ? {
                ...i,
              quantity: i.quantity + 1,
                price: product.price,
                stock: product.stock,
                discountType: product.discountType || "amount",
                discountValue: product.discountValue || 0,
              }
            : i
        );
      }
      if (product.stock < 1) return prev;
      return [
        ...prev,
        {
          productId: product._id,
          name: product.name,
          price: product.price,
          quantity: 1,
          stock: product.stock,
          discountType: product.discountType || "amount",
          discountValue: product.discountValue || 0,
        },
      ];
    });
    return true;
  };

  const updateQty = (productId, qty) => {
    setCart((prev) =>
      prev
        .map((i) => (i.productId === productId ? { ...i, quantity: Math.max(0, Math.min(qty, i.stock)) } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const removeItem = (productId) => setCart((prev) => prev.filter((i) => i.productId !== productId));

  const lineTotal = (item) => {
    const base = item.price * item.quantity;
    const discountValue = Math.max(0, Number(item.discountValue) || 0);
    const lineDiscount =
      item.discountType === "percent"
        ? Math.min(base, base * (discountValue / 100))
        : Math.min(base, discountValue * item.quantity);
    return { base, lineDiscount, net: base - lineDiscount };
  };

  const addPaymentLine = () => setPayments((prev) => [...prev, { method: "card", amount: "" }]);
  const updatePaymentLine = (idx, patch) =>
    setPayments((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  const removePaymentLine = (idx) =>
    setPayments((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));

  const rawSubtotal = useMemo(() => cart.reduce((sum, i) => sum + lineTotal(i).base, 0), [cart]);
  const subtotal = useMemo(() => cart.reduce((sum, i) => sum + lineTotal(i).net, 0), [cart]);
  const totalDiscount = useMemo(() => cart.reduce((sum, i) => sum + lineTotal(i).lineDiscount, 0), [cart]);
  const pointsDiscountValue = Number(redeemPoints || 0); // 1 point = Rs. 1
  const total = Math.max(0, subtotal - pointsDiscountValue);
  const totalPaid = useMemo(() => payments.reduce((sum, p) => sum + Number(p.amount || 0), 0), [payments]);
  const change = totalPaid ? totalPaid - total : 0;
  const pointsToEarn = customer ? Math.floor(total / 100) : 0;
  const categories = useMemo(
    () => [...new Set(products.map((product) => product.category?.trim() || "Uncategorized"))].sort(),
    [products]
  );
  const visibleProducts = useMemo(
    () => products.filter((product) => selectedCategory === "All" || (product.category?.trim() || "Uncategorized") === selectedCategory),
    [products, selectedCategory]
  );
  const cartQuantity = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  useEffect(() => {
    if (selectedCategory !== "All" && !categories.includes(selectedCategory)) {
      setSelectedCategory("All");
    }
  }, [categories, selectedCategory]);

  const clearCart = () => {
    setCart([]);
    setPayments([{ method: "cash", amount: "" }]);
    setRedeemPoints(0);
    setMessage("");
  };

  const checkout = async () => {
    setMessage("");
    if (cart.length === 0) return setMessage("Cart is empty");
    if (totalPaid < total) return setMessage("Amount paid is less than total");

    try {
      const res = await api.post("/sales", {
        items: cart.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        payments: payments
          .filter((p) => Number(p.amount) > 0)
          .map((p) => ({ method: p.method, amount: Number(p.amount) })),
        customerName,
        customerId: customer?._id,
        redeemPoints: pointsDiscountValue,
      });
      setLastSale(res.data);
      setCart([]);
      setPayments([{ method: "cash", amount: "" }]);
      setCustomerName("");
      clearCustomer();
      loadProducts();
    } catch (err) {
      setMessage(err.response?.data?.message || "Checkout failed");
    }
  };

  return (
    <Layout>
      <PageHeader title="Point of sale" description="Scan items, build a cart and finish checkout." eyebrow="Checkout" />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3 xl:gap-6">
        {/* Product grid */}
        <div className="xl:col-span-2">
          <div className="mb-4 rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-800">Quick add</p>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800">
                {visibleProducts.length} products
              </span>
            </div>
            <form onSubmit={scanBarcode} className="mb-3">
            <input
              autoFocus
              placeholder="Scan barcode to add item automatically..."
              className="w-full rounded-xl border-2 border-brand/20 px-3 py-3 text-sm focus:border-brand"
              value={barcode}
              onChange={(e) => handleBarcodeChange(e.target.value)}
            />
            {barcodeError && <p className="text-xs text-red-600 mt-1">{barcodeError}</p>}
            {barcodeMessage && <p role="status" className="mt-1 text-xs text-emerald-700">{barcodeMessage}</p>}
            </form>
            <input
              placeholder="Search products by name or SKU..."
              className="w-full rounded-xl border px-3 py-2.5 text-sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {categories.length > 0 && (
              <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
                {["All", ...categories].map((category) => {
                  const active = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setSelectedCategory(category)}
                      className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium ${
                        active
                          ? "border-emerald-700 bg-emerald-700 text-white shadow-sm shadow-emerald-900/15"
                          : "border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 2xl:grid-cols-3">
            {productsLoading ? Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
                <Skeleton className="mb-3 h-20 w-full rounded-lg" />
                <Skeleton className="mb-2 h-4 w-3/4" />
                <Skeleton className="mb-2 h-3 w-1/2" />
                <Skeleton className="h-4 w-1/3" />
              </div>
            )) : visibleProducts.map((p) => (
              <button
                key={p._id}
                onClick={() => addToCart(p)}
                disabled={p.stock < 1}
                className="group rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-sm hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 sm:p-4"
              >
                {p.imageUrl ? (
                  <img src={resolveAssetUrl(p.imageUrl)} alt={p.name} className="w-full h-20 object-cover rounded-lg mb-2" />
                ) : (
                  <div className="w-full h-20 rounded-lg mb-2 bg-gray-50 flex items-center justify-center text-gray-300 text-xs">No image</div>
                )}
                <p className="font-medium text-sm">{p.name}</p>
                <p className="text-xs text-gray-500">{p.sku}</p>
                <p className="text-brand font-semibold mt-1">Rs. {p.price.toFixed(2)}</p>
                {p.discountValue > 0 && (
                  <p className="text-xs text-orange-600 font-medium">
                    {p.discountType === "percent" ? `${p.discountValue}% off` : `Rs.${p.discountValue} off/unit`}
                  </p>
                )}
                <p className="text-xs text-gray-400">Stock: {p.stock}</p>
              </button>
            ))}
            {!productsLoading && productsError && (
              <p role="alert" className="col-span-full rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{productsError}</p>
            )}
            {!productsLoading && !productsError && visibleProducts.length === 0 && (
              <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white/70 px-5 py-10 text-center">
                <span className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded-full bg-amber-50 text-amber-700">⌕</span>
                <p className="text-sm font-medium text-slate-700">No products in this view</p>
                <p className="mt-1 text-xs text-slate-500">Try another category or search term.</p>
              </div>
            )}
          </div>
        </div>

        {/* Cart */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:sticky xl:top-6 xl:max-h-[calc(100vh-7rem)] sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-slate-800">Current sale</h2>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">{cartQuantity}</span>
            </div>
            <div className="flex items-center gap-3">
              {cart.length > 0 && (
                <button onClick={syncCartWithLatest} className="text-xs font-medium text-brand hover:text-brand-dark" title="Re-check latest prices and discounts">
                  ↻ Refresh
                </button>
              )}
              {cart.length > 0 && (
                <button onClick={clearCart} className="text-xs font-medium text-rose-600 hover:text-rose-800">
                  Clear
                </button>
              )}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto space-y-2">
            {cart.map((item) => {
              const { lineDiscount, net } = lineTotal(item);
              return (
                <div key={item.productId} className="border-b pb-2 text-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{item.name}</p>
                      <p className="text-xs text-gray-500">Rs. {item.price.toFixed(2)} each</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        max={item.stock}
                        value={item.quantity}
                        onChange={(e) => updateQty(item.productId, Number(e.target.value))}
                        className="w-14 border rounded px-1 py-1 text-xs"
                      />
                      <button onClick={() => removeItem(item.productId)} className="text-red-500 text-xs">✕</button>
                    </div>
                  </div>
                  {item.discountValue > 0 && (
                    <div className="flex items-center justify-between mt-1.5 text-xs">
                      <span className="text-orange-600">
                        {item.discountType === "percent" ? `${item.discountValue}% off` : `Rs.${item.discountValue} off/unit`} (auto-applied)
                      </span>
                      <span className="text-gray-500">
                        <span className="text-orange-600">-Rs.{lineDiscount.toFixed(2)} </span>
                        <span className="font-medium text-gray-800">Rs. {net.toFixed(2)}</span>
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
            {cart.length === 0 && <p className="text-xs text-gray-400">No items yet. Tap a product to add.</p>}
          </div>

          <div className="mt-3 space-y-2 border-t pt-4 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>Rs. {rawSubtotal.toFixed(2)}</span></div>
            {totalDiscount > 0 && (
              <div className="flex justify-between text-orange-600"><span>Total Discount</span><span>-Rs. {totalDiscount.toFixed(2)}</span></div>
            )}
            {pointsDiscountValue > 0 && (
              <div className="flex justify-between text-brand"><span>Points redeemed ({redeemPoints})</span><span>-Rs. {pointsDiscountValue.toFixed(2)}</span></div>
            )}
            <div className="flex justify-between font-semibold text-base"><span>Total</span><span>Rs. {total.toFixed(2)}</span></div>

            {!customer ? (
              <div className="space-y-1">
                <div className="flex gap-1">
                  <input
                    placeholder="Customer phone (optional)"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), lookupCustomer())}
                    className="flex-1 border rounded-lg px-2 py-1.5 text-xs"
                  />
                  <button type="button" onClick={lookupCustomer} className="text-xs bg-gray-100 px-2 rounded-lg">Find</button>
                </div>
                {customerError && <p className="text-xs text-red-600">{customerError}</p>}
                <input placeholder="Or just type customer name (walk-in)" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full border rounded-lg px-2 py-1.5 text-xs" />
              </div>
            ) : (
              <div className="bg-brand/5 border border-brand/20 rounded-lg p-2 text-xs space-y-1">
                <div className="flex justify-between items-center">
                  <span className="font-medium">{customer.name}</span>
                  <button type="button" onClick={clearCustomer} className="text-gray-400">✕</button>
                </div>
                <p className="text-gray-500">Points balance: <span className="text-brand font-medium">{customer.loyaltyPoints}</span></p>
                <div className="flex items-center gap-1">
                  <span>Redeem points</span>
                  <input
                    type="number"
                    min="0"
                    max={customer.loyaltyPoints}
                    value={redeemPoints}
                    onChange={(e) => setRedeemPoints(Math.max(0, Math.min(Number(e.target.value), customer.loyaltyPoints)))}
                    className="w-16 border rounded px-1 py-1 text-xs ml-auto"
                  />
                </div>
                {pointsToEarn > 0 && <p className="text-gray-400">Will earn {pointsToEarn} points on this sale</p>}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="text-xs font-medium text-gray-600">Payment</span>
                {payments.length < 3 && (
                  <button type="button" onClick={addPaymentLine} className="text-xs text-brand">+ Split payment</button>
                )}
              </div>
              {payments.map((p, idx) => (
                <div key={idx} className="flex gap-1">
                  <SelectInput
                    value={p.method}
                    onChange={(method) => updatePaymentLine(idx, { method })}
                    aria-label={`Payment method ${idx + 1}`}
                    className="w-32 shrink-0"
                    options={[
                      { value: "cash", label: "Cash" },
                      { value: "card", label: "Card" },
                      { value: "other", label: "Other" },
                    ]}
                  />
                  <input
                    type="number"
                    placeholder="Amount"
                    value={p.amount}
                    onChange={(e) => updatePaymentLine(idx, { amount: e.target.value })}
                    className="flex-1 border rounded-lg px-2 py-1.5 text-xs"
                  />
                  {payments.length > 1 && (
                    <button type="button" onClick={() => removePaymentLine(idx)} className="text-red-500 text-xs px-1">✕</button>
                  )}
                </div>
              ))}
            </div>
            {totalPaid > 0 && (
              <p className="text-xs text-gray-500">
                Paid: Rs. {totalPaid.toFixed(2)} · Change: Rs. {change.toFixed(2)}
              </p>
            )}

            {message && <p className="text-xs text-red-600">{message}</p>}

            <button onClick={checkout} className="w-full rounded-xl bg-brand py-3 text-sm font-semibold text-white shadow-md shadow-emerald-900/10 hover:bg-brand-dark">
              Complete Sale
            </button>
          </div>
        </div>
      </div>

      {lastSale && (
        <div className="fixed bottom-4 right-4 bg-white border shadow-lg rounded-xl p-4 w-72">
          <p className="text-sm font-semibold">Sale completed ✓</p>
          <p className="text-xs text-gray-500">Receipt: {lastSale.receiptNo}</p>
          <div className="flex gap-2 mt-2">
            <button
              onClick={async () => {
                const res = await api.get(`/sales/${lastSale._id}/receipt`, { responseType: "blob" });
                printPdfBlob(new Blob([res.data], { type: "application/pdf" }));
              }}
              className="text-xs bg-brand text-white px-3 py-1.5 rounded-lg"
            >
              Print
            </button>
            <button
              onClick={async () => {
                const res = await api.get(`/sales/${lastSale._id}/receipt`, { responseType: "blob" });
                const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
                window.open(url, "_blank");
              }}
              className="text-xs bg-gray-100 px-3 py-1.5 rounded-lg"
            >
              View
            </button>
            <button onClick={() => setLastSale(null)} className="text-xs text-gray-500 px-3 py-1.5">Dismiss</button>
          </div>
        </div>
      )}
    </Layout>
  );
}
