import { useEffect, useState } from "react";
import api from "../../api/axios";

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    api
      .get("/orders")
      .then((r) => {
        if (!active) return;
        const list = Array.isArray(r.data)
          ? r.data
          : r.data?.orders || r.data?.data || [];
        setOrders(list);
      })
      .catch((e) => {
        if (!active) return;
        setError(
          e.response?.data?.detail ||
            e.response?.data?.message ||
            "Failed to load orders"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="page-container max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">My Orders</h1>
      {loading && <p className="text-slate-500 mb-4">Loading orders...</p>}
      {error && <p className="error text-red-500 mb-4">{error}</p>}
      {!loading && orders.length === 0 ? (
        <p className="text-slate-500">No orders yet.</p>
      ) : (
        orders.map((o) => {
          const orderId = o._id || o.id;
          const total = Number(o.total_amount ?? o.totalAmount ?? 0);
          const address = o.shipping_address || o.shippingAddress || "";

          return (
            <div
              className="order-card border border-slate-200 rounded-xl p-4 shadow-sm bg-white mb-4"
              key={orderId}
            >
              <h3 className="font-bold text-base mb-1">Order #{orderId}</h3>
              <p className="text-slate-700 text-sm font-semibold">Status: {o.status}</p>
              <p className="text-slate-700 text-sm font-semibold">
                Total: ₹{total.toLocaleString("en-IN")}
              </p>
              <p className="text-slate-600 text-xs">Address: {address}</p>
              {o.payment_method && (
                <p className="text-slate-500 text-xs">Payment: {o.payment_method}</p>
              )}
              <div className="mt-2 space-y-1">
                {o.items &&
                  o.items.map((i, idx) => (
                    <p
                      className="text-xs text-slate-500"
                      key={i.product_id || i.product?._id || i._id || `${orderId}-${idx}`}
                    >
                      {i.title || i.name} × {i.quantity} (₹{Number(i.price || 0).toLocaleString("en-IN")})
                    </p>
                  ))}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};

export default Orders;