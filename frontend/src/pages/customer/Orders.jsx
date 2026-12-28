import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Package, ShoppingBag, MapPin, CreditCard, LifeBuoy } from "lucide-react";
import api from "../../api/axios";

const STATUS_BADGE = {
  Pending: "bg-amber-100 text-amber-800",
  Confirmed: "bg-sky-100 text-sky-800",
  Shipped: "bg-indigo-100 text-indigo-800",
  Delivered: "bg-emerald-100 text-emerald-800",
  Cancelled: "bg-rose-100 text-rose-800",
};

const Orders = () => {
  const navigate = useNavigate();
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
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">My Orders</h1>
          <p className="text-sm text-slate-500">Track your purchases and delivery status</p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
          {orders.length} order{orders.length === 1 ? "" : "s"}
        </span>
      </div>

      {loading && (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      )}

      {error && (
        <p className="mb-4 rounded-xl bg-rose-50 p-3 text-sm font-medium text-rose-700">{error}</p>
      )}

      {!loading && orders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <ShoppingBag className="mx-auto mb-3 h-12 w-12 text-slate-300" />
          <h2 className="text-lg font-bold text-slate-800">No orders yet</h2>
          <p className="mt-1 text-sm text-slate-500">Explore our marketplace and place your first order.</p>
          <button
            type="button"
            onClick={() => navigate("/catalog")}
            className="mt-5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
          >
            Browse Catalog
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => {
            const orderId = o._id || o.id;
            const total = Number(o.total_amount ?? o.totalAmount ?? 0);
            const address = o.shipping_address || o.shippingAddress || "";
            const badgeClass = STATUS_BADGE[o.status] || "bg-slate-100 text-slate-700";

            return (
              <div
                key={orderId}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                      <Package size={18} />
                    </span>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        Order #{String(orderId).slice(-8).toUpperCase()}
                      </h3>
                      {o.createdAt && (
                        <p className="text-xs text-slate-400">
                          {new Date(o.createdAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${badgeClass}`}>
                      {o.status}
                    </span>
                    <span className="text-lg font-extrabold text-slate-900">
                      ₹{total.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5">
                  {o.items &&
                    o.items.map((i, idx) => (
                      <div
                        key={i.product_id || i.product?._id || i._id || `${orderId}-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-700"
                      >
                        <span>
                          {i.title || i.name} <span className="text-slate-400">× {i.quantity}</span>
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="font-semibold">
                            ₹{Number((i.price || 0) * (i.quantity || 1)).toLocaleString("en-IN")}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/support?orderId=${orderId}&productId=${i.product_id}`)
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:border-indigo-400 hover:bg-indigo-50"
                          >
                            <LifeBuoy size={12} /> Report Issue
                          </button>
                        </div>
                      </div>
                    ))}
                </div>

                <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  {address && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={13} /> {address}
                    </span>
                  )}
                  {o.payment_method && (
                    <span className="inline-flex items-center gap-1">
                      <CreditCard size={13} /> {o.payment_method}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Orders;
