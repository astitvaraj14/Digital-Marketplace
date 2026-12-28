import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { resolveFallbackImage, resolveProductImage } from "../utils/productImage";
import { Trash2, ShoppingCart, ArrowRight, ArrowLeft, ShieldCheck } from "lucide-react";

function Cart() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [cart, setCart] = useState({ items: [], total_amount: 0 });
  const [loading, setLoading] = useState(true);
  const [checkingOut, setCheckingOut] = useState(false);
  const [shippingAddress, setShippingAddress] = useState(
    user?.address || "123 Market Street, Bengaluru"
  );
  const [paymentMethod, setPaymentMethod] = useState("Credit Card");

  const normalizeCartData = (raw) => {
    const payload = raw?.success && raw?.data ? raw.data : raw || {};
    return {
      items: Array.isArray(payload.items) ? payload.items : [],
      total_amount: Number(payload.total_amount || 0),
    };
  };

  const fetchCart = async () => {
    setLoading(true);
    try {
      const res = await api.get("/cart");
      setCart(normalizeCartData(res.data));
    } catch (err) {
      console.error("Error fetching cart:", err);
      setCart({ items: [], total_amount: 0 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCart();
  }, []);

  const persistCartItems = async (nextItems) => {
    const payloadItems = nextItems
      .filter((it) => Number(it.quantity) > 0)
      .map((it) => ({
        product_id: String(it.product_id),
        quantity: Number(it.quantity),
      }));

    const res = await api.put("/cart", { items: payloadItems });
    setCart(normalizeCartData(res.data));
  };

  const handleUpdateQuantity = async (productId, currentQty, delta) => {
    const newQty = currentQty + delta;
    if (newQty <= 0) {
      return handleRemoveItem(productId);
    }

    try {
      const updated = (cart.items || []).map((it) =>
        String(it.product_id) === String(productId) ? { ...it, quantity: newQty } : it
      );
      await persistCartItems(updated);
    } catch (err) {
      alert(err.response?.data?.detail || err.response?.data?.message || "Failed to update quantity");
    }
  };

  const handleRemoveItem = async (productId) => {
    try {
      const remaining = (cart.items || []).filter(
        (it) => String(it.product_id) !== String(productId)
      );
      await persistCartItems(remaining);
    } catch (err) {
      alert(err.response?.data?.detail || err.response?.data?.message || "Failed to remove item");
    }
  };

  const handleClearCart = async () => {
    if (!window.confirm("Are you sure you want to clear your cart?")) return;
    try {
      await persistCartItems([]);
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to clear cart");
    }
  };

  const handleCheckout = async () => {
    if (!cart?.items || cart.items.length === 0) {
      alert("Your cart is empty");
      return;
    }

    if (!shippingAddress || !shippingAddress.trim()) {
      alert("Shipping address is required");
      return;
    }

    setCheckingOut(true);
    try {
      const res = await api.post("/orders", {
        shipping_address: shippingAddress.trim(),
        payment_method: paymentMethod,
      });

      if (res.status === 201 || res.data?._id || res.data?.id) {
        alert("Order placed successfully! Redirecting to your orders.");
        navigate("/orders");
      }
    } catch (err) {
      alert(err.response?.data?.detail || err.response?.data?.message || "Checkout failed. Please try again.");
    } finally {
      setCheckingOut(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  const items = cart?.items || [];
  const subtotal = items.reduce((acc, item) => {
    const price = Number(item.price ?? item.productId?.price ?? 0);
    return acc + price * Number(item.quantity || 0);
  }, 0);

  const shipping = subtotal > 0 ? (subtotal > 2000 ? 0 : 99) : 0;
  const total = subtotal + shipping;

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900 flex items-center gap-3">
              <ShoppingCart className="w-8 h-8 text-indigo-600" />
              <span>Shopping Cart</span>
            </h1>
            <p className="text-slate-500 text-sm mt-1">
              Review your items, update quantities, and proceed to checkout.
            </p>
          </div>

          {items.length > 0 && (
            <button
              type="button"
              onClick={handleClearCart}
              className="text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-3.5 py-2 rounded-xl transition"
            >
              Clear Cart
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-sm max-w-lg mx-auto my-8">
            <ShoppingCart className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-slate-800">Your Cart is Empty</h2>
            <p className="text-slate-500 text-sm mt-2">
              Looks like you haven't added any products to your shopping cart yet.
            </p>
            <button
              type="button"
              onClick={() => navigate("/catalog")}
              className="mt-6 inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-lg transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Explore Marketplace</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-4">
              {items.map((item) => {
                const pid = String(item.product_id || item.productId?._id || item.productId);
                const title = item.title || item.productId?.title || item.productId?.name || "Product";
                const price = Number(item.price ?? item.productId?.price ?? 0);
                const imgUrl = resolveProductImage(item);

                return (
                  <div
                    key={pid}
                    className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-center gap-4 transition hover:border-slate-300"
                  >
                    <img
                      src={imgUrl}
                      alt={title}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = resolveFallbackImage(item);
                      }}
                      className="w-24 h-24 object-cover rounded-xl bg-slate-100 flex-shrink-0"
                    />

                    <div className="flex-1 w-full text-center sm:text-left">
                      <h3 className="font-bold text-slate-800 text-base line-clamp-1">
                        {title}
                      </h3>
                      <p className="text-indigo-600 font-extrabold text-lg mt-2">
                        ₹{price.toLocaleString("en-IN")}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                        <button
                          type="button"
                          onClick={() => handleUpdateQuantity(pid, Number(item.quantity), -1)}
                          className="px-3 py-1.5 text-slate-700 font-bold hover:bg-slate-200 transition"
                        >
                          -
                        </button>
                        <span className="px-3 py-1.5 text-sm font-extrabold text-slate-800">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUpdateQuantity(pid, Number(item.quantity), 1)}
                          className="px-3 py-1.5 text-slate-700 font-bold hover:bg-slate-200 transition"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveItem(pid)}
                        className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition"
                        title="Remove item"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-6">
              <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-5">
                <h3 className="text-lg font-bold text-slate-900 border-b border-slate-100 pb-4">
                  Order Summary
                </h3>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Shipping Address
                  </label>
                  <textarea
                    rows={2}
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    className="w-full p-3 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-slate-50"
                    placeholder="Enter delivery address..."
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Payment Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full p-3 border border-slate-200 rounded-xl text-xs bg-slate-50"
                  >
                    <option value="Credit Card">Credit Card</option>
                    <option value="UPI">UPI</option>
                    <option value="Cash on Delivery">Cash on Delivery</option>
                  </select>
                </div>

                <div className="space-y-3 text-sm pt-2">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal ({items.length} items)</span>
                    <span className="font-semibold text-slate-800">
                      ₹{subtotal.toLocaleString("en-IN")}
                    </span>
                  </div>

                  <div className="flex justify-between text-slate-600">
                    <span>Shipping Charges</span>
                    <span className="font-semibold text-emerald-600">
                      {shipping === 0 ? "FREE" : `₹${shipping}`}
                    </span>
                  </div>

                  <div className="border-t border-slate-100 pt-3 flex justify-between items-baseline">
                    <span className="text-base font-bold text-slate-900">Total Amount</span>
                    <span className="text-2xl font-extrabold text-indigo-600">
                      ₹{total.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCheckout}
                  disabled={checkingOut}
                  className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-lg shadow-indigo-200 transition flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50"
                >
                  <span>{checkingOut ? "Processing Order..." : "Proceed to Checkout"}</span>
                  <ArrowRight className="w-5 h-5" />
                </button>

                <div className="flex items-center justify-center gap-2 text-xs text-slate-400 pt-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  <span>Encrypted 256-bit Secure Checkout</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Cart;