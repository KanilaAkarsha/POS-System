import { lazy, Suspense, useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "../components/Icon.jsx";
import PageHeader from "../components/PageHeader.jsx";
import SelectInput from "../components/SelectInput.jsx";
import api, { resolveAssetUrl } from "../api/axios.js";
import { printPdfBlob } from "../utils/printing.js";
import { fetchReceiptPdf } from "../utils/receipt.js";
import { Skeleton } from "../components/Skeleton.jsx";
import { useShopSettings } from "../context/ShopSettingsContext.jsx";
import { productCodeFromScan } from "../utils/barcode.js";

const CameraBarcodeScanner = lazy(() => import("../components/CameraBarcodeScanner.jsx"));

const paymentMethodLabel = (method) => method === "cash" ? "Cash" : method === "card" ? "Credit Card" : method === "other" ? "Other" : method;
const paymentMethodIcon = (method) => method === "cash" ? "cash" : method === "card" ? "card" : "other";

export default function POS() {
  const navigate = useNavigate();
  const { settings: shopConfig } = useShopSettings();
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [barcode, setBarcode] = useState("");
  const [barcodeError, setBarcodeError] = useState("");
  const [barcodeMessage, setBarcodeMessage] = useState("");
  const [cameraScannerOpen, setCameraScannerOpen] = useState(false);
  const barcodeTimer = useRef(null);
  const [cart, setCart] = useState([]); // { productId, name, price, quantity, stock }
  const [payments, setPayments] = useState([{ method: "cash", amount: "" }]);
  const [customerName, setCustomerName] = useState("");
  const [message, setMessage] = useState("");
  const [receiptError, setReceiptError] = useState("");
  const [lastSale, setLastSale] = useState(null);
  const [paymentStep, setPaymentStep] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [couponMessage, setCouponMessage] = useState("");

  // loyalty / customer state
  const [customerPhone, setCustomerPhone] = useState("");
  const [customer, setCustomer] = useState(null); // { _id, name, phone, loyaltyPoints }
  const [customerError, setCustomerError] = useState("");
  const [redeemPoints, setRedeemPoints] = useState(0);

  const loadProducts = async (signal) => {
    setProductsLoading(true);
    setProductsError("");
    try {
      const res = await api.get("/products", { params: search ? { search } : {}, signal });
      setProducts(res.data);
    } catch (error) {
      if (!signal?.aborted) setProductsError(error.response?.data?.message || "Could not load products.");
    } finally {
      if (!signal?.aborted) setProductsLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    if (!search) {
      loadProducts(controller.signal);
      return () => controller.abort();
    }
    const timer = setTimeout(() => loadProducts(controller.signal), 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search]);

  useEffect(() => {
    const methods = shopConfig.paymentMethods || [];
    if (!methods.length) return;
    setPayments((current) => current.map((line) => methods.includes(line.method) ? line : { ...line, method: methods[0] }));
  }, [shopConfig.paymentMethods]);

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
      const localProduct = products.find((product) => product.barcode === normalizedCode || product.sku === normalizedCode);
      let product = localProduct;
      if (!product) {
        try {
          product = (await api.get(`/products/barcode/${encodeURIComponent(normalizedCode)}`)).data;
        } catch (lookupError) {
          if (lookupError.response?.status === 404 && /^[a-f\d]{24}$/i.test(normalizedCode)) {
            product = (await api.get(`/products/${normalizedCode}`)).data;
          } else throw lookupError;
        }
      }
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

  const addPaymentLine = () => setPayments((prev) => [...prev, { method: shopConfig.paymentMethods?.find((method) => !prev.some((line) => line.method === method)) || shopConfig.paymentMethods?.[0] || "cash", amount: "" }]);
  const updatePaymentLine = (idx, patch) =>
    setPayments((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  const removePaymentLine = (idx) =>
    setPayments((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));

  const rawSubtotal = useMemo(() => cart.reduce((sum, i) => sum + lineTotal(i).base, 0), [cart]);
  const subtotal = useMemo(() => cart.reduce((sum, i) => sum + lineTotal(i).net, 0), [cart]);
  const totalDiscount = useMemo(() => cart.reduce((sum, i) => sum + lineTotal(i).lineDiscount, 0), [cart]);
  const configuredDiscount = appliedCoupon
    ? shopConfig.couponDiscountType === "amount"
      ? Math.min(subtotal, Number(shopConfig.couponDiscountValue || 0))
      : Math.min(subtotal, subtotal * Number(shopConfig.couponDiscountValue || 0) / 100)
    : shopConfig.allowDiscounts ? Math.min(subtotal, subtotal * Number(shopConfig.defaultDiscount || 0) / 100) : 0;
  const pointsDiscountValue = Number(redeemPoints || 0); // 1 point = Rs. 1
  const taxableTotal = Math.max(0, subtotal - configuredDiscount - pointsDiscountValue);
  const taxAmount = Math.round(taxableTotal * Number(shopConfig.taxRate || 0)) / 100;
  const total = taxableTotal + taxAmount;
  const totalPaid = useMemo(() => payments.reduce((sum, p) => sum + Number(p.amount || 0), 0), [payments]);
  const change = totalPaid ? totalPaid - total : 0;
  const money = (value) => `${shopConfig.currencySymbol || "Rs."} ${Number(value || 0).toFixed(2)}`;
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
    setAppliedCoupon("");
    setCouponInput("");
    setCouponMessage("");
  };

  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!shopConfig.allowDiscounts) return setCouponMessage("Discounts are disabled for this store.");
    if (!code || !shopConfig.couponCode || code !== shopConfig.couponCode.toUpperCase()) {
      setAppliedCoupon("");
      return setCouponMessage("Coupon code is invalid.");
    }
    setAppliedCoupon(code);
    const couponCut = shopConfig.couponDiscountType === "amount"
      ? Math.min(subtotal, Number(shopConfig.couponDiscountValue || 0))
      : Math.min(subtotal, subtotal * Number(shopConfig.couponDiscountValue || 0) / 100);
    const nextTaxable = Math.max(0, subtotal - couponCut - pointsDiscountValue);
    const nextTotal = nextTaxable + Math.round(nextTaxable * Number(shopConfig.taxRate || 0)) / 100;
    setPayments([{ method: payments[0]?.method || shopConfig.paymentMethods?.[0] || "cash", amount: nextTotal.toFixed(2) }]);
    setCouponMessage(`Coupon ${code} applied.`);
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
        couponCode: appliedCoupon,
        customerName,
        customerId: customer?._id,
        redeemPoints: pointsDiscountValue,
      });
      setLastSale(res.data);
      setReceiptError("");
      setPaymentStep(false);
      if (shopConfig.autoPrint && shopConfig.printReceipt) {
        try {
          printPdfBlob(await fetchReceiptPdf(res.data._id));
        } catch (printError) {
          setReceiptError(printError.message || "Automatic receipt printing failed.");
        }
      }
      setCart([]);
      setPayments([{ method: "cash", amount: "" }]);
      setAppliedCoupon("");
      setCouponInput("");
      setCouponMessage("");
      setCustomerName("");
      clearCustomer();
      loadProducts();
    } catch (err) {
      setMessage(err.response?.data?.message || "Checkout failed");
    }
  };

  const openPayment = () => {
    if (!cart.length) return setMessage("Cart is empty");
    setMessage("");
    setPayments([{ method: shopConfig.paymentMethods?.[0] || "cash", amount: total.toFixed(2) }]);
    setPaymentStep(true);
  };

  if (paymentStep) {
    return (
      <>
        <button type="button" onClick={() => setPaymentStep(false)} className="mb-5 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700"><Icon name="arrowLeft" className="h-4 w-4" />Back to Sale</button>
        <PageHeader title="Payment" description="Choose a payment method to complete the sale." eyebrow="Checkout" />
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(310px,.8fr)]">
          <section className="space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[...(shopConfig.paymentMethods || ["cash","card","other"]).map((id)=>({id,label:paymentMethodLabel(id),icon:paymentMethodIcon(id)})),...((shopConfig.paymentMethods||[]).length>1?[{id:"split",label:"Split Payment",icon:"split"}]:[])].map((item) => {
                const active = item.id === "split" ? payments.length > 1 : payments.length === 1 && payments[0].method === item.id;
                return <button key={item.id} type="button" onClick={() => item.id === "split" ? setPayments([{method:shopConfig.paymentMethods?.[0]||"cash",amount:(total/2).toFixed(2)},{method:shopConfig.paymentMethods?.[1]||shopConfig.paymentMethods?.[0]||"cash",amount:(total/2).toFixed(2)}]) : setPayments([{method:item.id,amount:total.toFixed(2)}])} className={`flex min-w-0 items-center justify-center gap-2 rounded-xl border px-3 py-3 text-center text-sm font-semibold ${active ? "border-brand bg-brand text-white" : "border-slate-200 bg-white text-slate-700"}`}><Icon name={item.icon} className="h-4 w-4 shrink-0" /><span className="min-w-0 break-words">{item.label}</span></button>;
              })}
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <h2 className="text-lg font-bold text-slate-900">{payments.length > 1 ? "Split Payment" : `${paymentMethodLabel(payments[0]?.method)} Payment`}</h2>
              <p className="mt-1 text-sm text-slate-500">{payments[0]?.method === "card" ? "Enter the amount charged to the card." : "Enter the amount received from the customer."}</p>
              <div className="mt-4 space-y-3">
                {payments.map((payment, index) => <div key={index} className={payments.length > 1 ? "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:gap-3" : "flex items-center gap-3"}>
                  {payments.length > 1 && <SelectInput value={payment.method} onChange={(method) => updatePaymentLine(index,{method})} aria-label={`Payment method ${index+1}`} className="w-full min-w-0 sm:w-36 sm:shrink-0" options={(shopConfig.paymentMethods||["cash","card","other"]).map((method)=>({value:method,label:paymentMethodLabel(method)}))} />}
                  <label className={`flex min-w-0 items-center rounded-xl border border-slate-200 px-4 py-2 text-2xl font-semibold text-slate-900 ${payments.length > 1 ? "col-span-2 sm:flex-1" : "flex-1"}`}><span className="mr-2 text-base text-slate-400">{shopConfig.currencySymbol||"Rs."}</span><input aria-label={`Amount for payment ${index+1}`} type="number" min="0" step="0.01" value={payment.amount} onChange={(e)=>updatePaymentLine(index,{amount:e.target.value})} className="w-full min-w-0 border-0 bg-transparent p-0 text-2xl focus:ring-0" /></label>
                  {payments.length > 1 && <button type="button" onClick={()=>removePaymentLine(index)} className="text-sm text-red-600">Remove</button>}
                </div>)}
                {payments.length === 1 && payments[0].method === "cash" && <div className="flex flex-wrap gap-2">{["Exact",10,20,50].map((amount)=>{const value=amount==="Exact"?total:total+Number(amount);return <button key={amount} type="button" onClick={()=>updatePaymentLine(0,{amount:value.toFixed(2)})} className="rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">{amount==="Exact"?"Exact":`+${amount}`}</button>;})}</div>}
                {payments.length > 1 && payments.length < 3 && <button type="button" onClick={addPaymentLine} className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><Icon name="plus" className="h-4 w-4" />Add payment method</button>}
                {payments[0]?.method === "card" && <div className="rounded-xl bg-blue-50 p-4 text-sm text-blue-800">Confirm the payment on your card terminal before completing this sale. KA POS does not connect to card readers.</div>}
              </div>
            </div>
            {shopConfig.allowDiscounts&&<div className="mt-4 border-t border-slate-100 pt-4"><label className="mb-2 block text-sm font-semibold text-slate-700">Apply Coupon</label><div className="flex gap-2"><input value={couponInput} onChange={(e)=>setCouponInput(e.target.value)} placeholder="Coupon code..." className="min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm"/><button type="button" onClick={applyCoupon} className="rounded-xl border border-brand px-4 py-2 text-sm font-semibold text-brand">Apply</button></div>{couponMessage&&<p role="status" className={`mt-2 text-xs ${appliedCoupon?"text-emerald-700":"text-red-600"}`}>{couponMessage}</p>}</div>}
            {message && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{message}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row"><button type="button" onClick={()=>{clearCart();setPaymentStep(false);}} className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700">Cancel Sale</button><button type="button" onClick={checkout} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white"><Icon name="check" className="h-4 w-4" />Complete Sale</button></div>
          </section>
          <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <h2 className="mb-3 text-base font-bold text-slate-900">Sale Summary</h2>
            <div className="max-h-72 space-y-2 overflow-auto">{cart.map((item)=><div key={item.productId} className="flex items-center justify-between border-t border-slate-100 py-2 text-sm"><div><p className="font-medium text-slate-800">{item.name}</p><p className="text-xs text-slate-500">{money(item.price)} × {item.quantity}</p></div><span className="font-semibold">{money(lineTotal(item).net)}</span></div>)}</div>
            <div className="mt-3 space-y-2 border-t border-slate-200 pt-3 text-sm"><div className="flex justify-between"><span>Subtotal</span><span>{money(rawSubtotal)}</span></div>{totalDiscount+configuredDiscount+pointsDiscountValue>0&&<div className="flex justify-between text-emerald-700"><span>Discount</span><span>- {money(totalDiscount+configuredDiscount+pointsDiscountValue)}</span></div>}{shopConfig.taxRate>0&&<div className="flex justify-between text-slate-500"><span>Tax ({shopConfig.taxRate}%)</span><span>{money(taxAmount)}</span></div>}<div className="flex justify-between border-t border-slate-100 pt-3 text-lg font-bold"><span>Total</span><span>{money(total)}</span></div><div className="flex justify-between text-xs text-slate-500"><span>Paid</span><span>{money(totalPaid)}</span></div>{change>0&&<div className="flex justify-between text-xs text-slate-500"><span>Change due</span><span>{money(change)}</span></div>}</div>
          </aside>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Sales" description="Find products and build the current sale." eyebrow="Checkout" />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3 xl:gap-4">
        {/* Product grid */}
        <div className="xl:col-span-2">
          <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">Quick add</p>
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-brand">
                {visibleProducts.length} products
              </span>
            </div>
            <form onSubmit={scanBarcode} className="mb-3">
              <div className="flex gap-2">
                <input
                  aria-label="Barcode or QR code"
                  placeholder="Scan or enter barcode / QR code..."
                  className="min-w-0 flex-1 rounded-xl border-2 border-brand/20 px-3 py-3 text-sm focus:border-brand"
                  value={barcode}
                  onChange={(e) => handleBarcodeChange(e.target.value)}
                />
                <button type="button" onClick={() => setCameraScannerOpen(true)} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand px-3 py-2.5 text-sm font-semibold text-white" aria-label="Open camera barcode and QR scanner">
                  <Icon name="barcode" className="h-5 w-5" /><span className="hidden min-[380px]:inline">Scan</span>
                </button>
              </div>
              {barcodeError && <p className="mt-1 text-xs text-red-600">{barcodeError}</p>}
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
                  const count = category === "All" ? products.length : products.filter((product) => (product.category?.trim() || "Uncategorized") === category).length;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setSelectedCategory(category)}
                      className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium ${
                        active
                          ? "border-brand bg-brand text-white shadow-sm shadow-blue-900/15"
                          : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-brand"
                      }`}
                    >
                      {category} <span className={active ? "text-blue-100" : "text-slate-400"}>({count})</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 min-[600px]:grid-cols-3 2xl:grid-cols-4">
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
                className="group rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 sm:p-3"
              >
                {p.imageUrl ? (
                  <img src={resolveAssetUrl(p.imageUrl)} alt={p.name} className="mb-2 h-28 w-full rounded-lg bg-slate-50 object-contain" />
                ) : (
                  <div className="mb-2 flex h-28 w-full items-center justify-center rounded-lg bg-slate-50 text-slate-300"><Icon name="image" className="h-8 w-8" /></div>
                )}
                <p className="line-clamp-1 text-sm font-medium text-slate-900">{p.name}</p>
                <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{p.sku}</p>
                <p className="mt-1 font-semibold text-slate-900">{money(p.price)}</p>
                {p.discountValue > 0 && (
                  <p className="text-xs text-orange-600 font-medium">
                    {p.discountType === "percent" ? `${p.discountValue}% off` : `${shopConfig.currencySymbol||"Rs."} ${p.discountValue} off/unit`}
                  </p>
                )}
                <p className={`mt-2 inline-flex rounded-full px-2 py-1 text-[11px] font-medium ${p.stock <= p.lowStockThreshold ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-800"}`}>In stock: {p.stock}</p>
              </button>
            ))}
            {!productsLoading && productsError && (
              <p role="alert" className="col-span-full rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{productsError}</p>
            )}
            {!productsLoading && !productsError && visibleProducts.length === 0 && (
              <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white/70 px-5 py-10 text-center">
                <span className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded-full bg-amber-50 text-amber-700"><Icon name="search" className="h-5 w-5" /></span>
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
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-brand">{cartQuantity}</span>
            </div>
            <div className="flex items-center gap-3">
              {cart.length > 0 && (
                <button onClick={syncCartWithLatest} className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:text-brand-dark" title="Re-check latest prices and discounts">
                  <Icon name="refresh" className="h-3.5 w-3.5" />Refresh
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
                <div key={item.productId} className="border-b border-slate-100 py-2 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><p className="break-words font-medium text-slate-900">{item.name}</p><p className="text-xs text-slate-500">{money(item.price)} each</p></div>
                    <button type="button" onClick={() => removeItem(item.productId)} aria-label={`Remove ${item.name} from sale`} className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"><Icon name="trash" className="h-4 w-4" /></button>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50"><button type="button" onClick={() => updateQty(item.productId, item.quantity - 1)} aria-label={`Decrease ${item.name} quantity`} className="rounded-l-lg p-1.5 text-slate-600 hover:bg-slate-100"><Icon name="minus" className="h-3.5 w-3.5" /></button><span className="min-w-8 text-center text-xs font-semibold">{item.quantity}</span><button type="button" onClick={() => updateQty(item.productId, item.quantity + 1)} disabled={item.quantity >= item.stock} aria-label={`Increase ${item.name} quantity`} className="rounded-r-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"><Icon name="plus" className="h-3.5 w-3.5" /></button></div><strong className="text-sm text-slate-900">{money(net)}</strong>
                  </div>
                  {item.discountValue > 0 && (
                    <div className="flex items-center justify-between mt-1.5 text-xs">
                      <span className="text-orange-600">
                        {item.discountType === "percent" ? `${item.discountValue}% off` : `${shopConfig.currencySymbol||"Rs."} ${item.discountValue} off/unit`} (auto-applied)
                      </span>
                      <span className="text-gray-500">
                        <span className="text-orange-600">-{money(lineDiscount)} </span>
                        <span className="font-medium text-gray-800">{money(net)}</span>
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
            {cart.length === 0 && <p className="text-xs text-gray-400">No items yet. Tap a product to add.</p>}
          </div>

          <div className="mt-3 space-y-2 border-t pt-4 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>{money(rawSubtotal)}</span></div>
            {totalDiscount+configuredDiscount+pointsDiscountValue > 0 && <div className="flex justify-between text-orange-600"><span>Discount</span><span>- {money(totalDiscount+configuredDiscount+pointsDiscountValue)}</span></div>}
            {shopConfig.taxRate>0&&<div className="flex justify-between text-slate-500"><span>Tax ({shopConfig.taxRate}%)</span><span>{money(taxAmount)}</span></div>}
            <div className="flex justify-between font-semibold text-base"><span>Total</span><span>{money(total)}</span></div>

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
                  <button type="button" onClick={clearCustomer} aria-label="Remove customer from sale" className="text-gray-400"><Icon name="close" className="h-4 w-4" /></button>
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

            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600"><strong className="text-slate-800">Payment</strong><p className="mt-1">{(shopConfig.paymentMethods||["cash","card","other"]).map((method)=>method[0].toUpperCase()+method.slice(1)).join(" · ")}</p></div>

            {message && <p className="text-xs text-red-600">{message}</p>}

            <button onClick={openPayment} className="w-full rounded-xl bg-brand py-3 text-sm font-semibold text-white shadow-md shadow-emerald-900/10 hover:bg-brand-dark">
              Continue to Payment
            </button>
          </div>
        </div>
      </div>

      {lastSale && (
        <div className="fixed bottom-4 right-4 bg-white border shadow-lg rounded-xl p-4 w-72">
          <p className="inline-flex items-center gap-1 text-sm font-semibold"><Icon name="checkCircle" className="h-4 w-4 text-emerald-600" />Sale completed</p>
          <p className="text-xs text-gray-500">Receipt: {lastSale.receiptNo}</p>
          <div className="flex gap-2 mt-2">
            {shopConfig.printReceipt && <button
              onClick={async () => {
                setReceiptError("");
                try {
                  printPdfBlob(await fetchReceiptPdf(lastSale._id));
                } catch (error) {
                  setReceiptError(error.message || "Could not generate the receipt PDF.");
                }
              }}
              className="text-xs bg-brand text-white px-3 py-1.5 rounded-lg"
            >
              Print
            </button>}
            <button
              onClick={() => navigate(`/receipt/${lastSale._id}`)}
              className="text-xs bg-gray-100 px-3 py-1.5 rounded-lg"
            >
              View
            </button>
            <button onClick={() => setLastSale(null)} className="text-xs text-gray-500 px-3 py-1.5">Dismiss</button>
          </div>
          {receiptError && <p role="alert" className="mt-2 text-xs text-red-600">{receiptError}</p>}
        </div>
      )}
      {cameraScannerOpen && <Suspense fallback={<div role="status" className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/70 text-sm font-medium text-white">Loading scanner…</div>}><CameraBarcodeScanner
        onClose={() => setCameraScannerOpen(false)}
        onDetected={(rawValue) => {
          const productCode = productCodeFromScan(rawValue);
          setCameraScannerOpen(false);
          if (!productCode) {
            setBarcodeError("That QR code does not include a product barcode, SKU, or ID.");
            return;
          }
          setBarcode(productCode);
          window.clearTimeout(barcodeTimer.current);
          lookupBarcode(productCode);
        }}
      /></Suspense>}
    </>
  );
}
