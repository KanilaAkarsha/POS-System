import { useState, useEffect, useMemo } from "react";
import Layout from "../components/Layout.jsx";
import api from "../api/axios.js";

export default function POS() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState([]); // { productId, name, price, quantity, stock }
  const [discount, setDiscount] = useState(0);
  const [tax, setTax] = useState(0);
  const [amountPaid, setAmountPaid] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [customerName, setCustomerName] = useState("");
  const [message, setMessage] = useState("");
  const [lastSale, setLastSale] = useState(null);

  const loadProducts = async () => {
    const res = await api.get("/products", { params: search ? { search } : {} });
    setProducts(res.data);
  };

  useEffect(() => {
    const timer = setTimeout(loadProducts, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const addToCart = (product) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product._id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map((i) =>
          i.productId === product._id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      if (product.stock < 1) return prev;
      return [
        ...prev,
        { productId: product._id, name: product.name, price: product.price, quantity: 1, stock: product.stock },
      ];
    });
  };

  const updateQty = (productId, qty) => {
    setCart((prev) =>
      prev
        .map((i) => (i.productId === productId ? { ...i, quantity: Math.max(0, Math.min(qty, i.stock)) } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const removeItem = (productId) => setCart((prev) => prev.filter((i) => i.productId !== productId));

  const subtotal = useMemo(() => cart.reduce((sum, i) => sum + i.price * i.quantity, 0), [cart]);
  const total = Math.max(0, subtotal - Number(discount || 0) + Number(tax || 0));
  const change = amountPaid ? Number(amountPaid) - total : 0;

  const checkout = async () => {
    setMessage("");
    if (cart.length === 0) return setMessage("Cart is empty");
    if (Number(amountPaid) < total) return setMessage("Amount paid is less than total");

    try {
      const res = await api.post("/sales", {
        items: cart.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        discount: Number(discount || 0),
        tax: Number(tax || 0),
        paymentMethod,
        amountPaid: Number(amountPaid),
        customerName,
      });
      setLastSale(res.data);
      setCart([]);
      setDiscount(0);
      setTax(0);
      setAmountPaid("");
      setCustomerName("");
      loadProducts();
    } catch (err) {
      setMessage(err.response?.data?.message || "Checkout failed");
    }
  };

  return (
    <Layout>
      <div className="grid grid-cols-3 gap-6 h-full">
        {/* Product grid */}
        <div className="col-span-2">
          <input
            placeholder="Search product by name or SKU..."
            className="w-full border rounded-lg px-3 py-2 text-sm mb-4"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="grid grid-cols-3 gap-3">
            {products.map((p) => (
              <button
                key={p._id}
                onClick={() => addToCart(p)}
                disabled={p.stock < 1}
                className="bg-white border rounded-xl p-3 text-left hover:border-brand disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <p className="font-medium text-sm">{p.name}</p>
                <p className="text-xs text-gray-500">{p.sku}</p>
                <p className="text-brand font-semibold mt-1">Rs. {p.price.toFixed(2)}</p>
                <p className="text-xs text-gray-400">Stock: {p.stock}</p>
              </button>
            ))}
            {products.length === 0 && <p className="text-sm text-gray-400 col-span-3">No products found.</p>}
          </div>
        </div>

        {/* Cart */}
        <div className="bg-white border rounded-xl p-4 flex flex-col">
          <h2 className="font-semibold mb-3">Cart</h2>
          <div className="flex-1 overflow-y-auto space-y-2">
            {cart.map((item) => (
              <div key={item.productId} className="flex items-center justify-between text-sm border-b pb-2">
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
            ))}
            {cart.length === 0 && <p className="text-xs text-gray-400">No items yet. Tap a product to add.</p>}
          </div>

          <div className="border-t pt-3 mt-3 space-y-2 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>Rs. {subtotal.toFixed(2)}</span></div>
            <div className="flex justify-between items-center">
              <span>Discount</span>
              <input type="number" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-20 border rounded px-1 py-1 text-xs text-right" />
            </div>
            <div className="flex justify-between items-center">
              <span>Tax</span>
              <input type="number" min="0" value={tax} onChange={(e) => setTax(e.target.value)} className="w-20 border rounded px-1 py-1 text-xs text-right" />
            </div>
            <div className="flex justify-between font-semibold text-base"><span>Total</span><span>Rs. {total.toFixed(2)}</span></div>

            <input placeholder="Customer name (optional)" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full border rounded-lg px-2 py-1.5 text-xs" />

            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full border rounded-lg px-2 py-1.5 text-xs">
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="other">Other</option>
            </select>

            <input
              type="number"
              placeholder="Amount paid"
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
              className="w-full border rounded-lg px-2 py-1.5 text-xs"
            />
            {amountPaid && <p className="text-xs text-gray-500">Change: Rs. {change.toFixed(2)}</p>}

            {message && <p className="text-xs text-red-600">{message}</p>}

            <button onClick={checkout} className="w-full bg-brand text-white rounded-lg py-2 text-sm font-medium hover:bg-brand-dark">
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
                const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
                window.open(url, "_blank");
              }}
              className="text-xs bg-brand text-white px-3 py-1.5 rounded-lg"
            >
              View Receipt
            </button>
            <button onClick={() => setLastSale(null)} className="text-xs text-gray-500 px-3 py-1.5">Dismiss</button>
          </div>
        </div>
      )}
    </Layout>
  );
}
