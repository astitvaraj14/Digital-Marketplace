import React, { useEffect, useState } from "react";
import { ClipboardList } from "lucide-react";
import api from "../../api/axios";
import SupportTicketsPanel from "../../components/SupportTicketsPanel";

const ORDER_STATUSES = ["Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"];

const STATUS_BADGE = {
  Pending: "bg-amber-100 text-amber-800",
  Confirmed: "bg-sky-100 text-sky-800",
  Shipped: "bg-indigo-100 text-indigo-800",
  Delivered: "bg-emerald-100 text-emerald-800",
  Cancelled: "bg-rose-100 text-rose-800",
};

const SellerOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingOrderId, setUpdatingOrderId] = useState("");

  useEffect(() => {
    const fetchSellerOrders = async () => {
      try {
        const response = await api.get("/orders");
        const list = Array.isArray(response.data)
          ? response.data
          : response.data?.orders || [];
        setOrders(list);
      } catch (err) {
        setError(
          err.response?.data?.detail ||
            err.response?.data?.message ||
            "Failed to load seller orders"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchSellerOrders();
  }, []);

  const handleStatusChange = async (orderId, nextStatus) => {
    setUpdatingOrderId(orderId);
    try {
      const res = await api.patch(`/orders/${orderId}/status`, { status: nextStatus });
      const updated = res.data;
      setOrders((prev) =>
        prev.map((o) => ((o._id || o.id) === orderId ? updated : o))
      );
    } catch (err) {
      setError(
        err.response?.data?.detail || "Failed to update order status"
      );
    } finally {
      setUpdatingOrderId("");
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-900 text-amber-400">
          <ClipboardList size={20} />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Seller Orders</h1>
          <p className="text-sm text-slate-500">Orders containing your listed products</p>
        </div>
      </div>

      {loading && <p className="text-sm text-slate-500">Loading orders...</p>}
      {error && (
        <p className="mb-4 rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700">
          {error}
        </p>
      )}

      {!loading && !error && orders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <h2 className="text-lg font-bold text-slate-800">No Orders Yet</h2>
          <p className="mt-1 text-sm text-slate-500">
            Orders containing your products will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const oid = order._id || order.id;
            const badge = STATUS_BADGE[order.status] || "bg-slate-100 text-slate-700";
            return (
              <div
                key={oid}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-sm font-extrabold text-slate-900">
                      Order #{String(oid).slice(-8).toUpperCase()}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Shipping: {order.shipping_address || "N/A"} • Payment: {order.payment_method || "N/A"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${badge}`}>
                      {order.status}
                    </span>
                    <select
                      aria-label={`Update status for order ${oid}`}
                      value={order.status || "Confirmed"}
                      disabled={updatingOrderId === oid}
                      onChange={(e) => handleStatusChange(oid, e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-600"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <span className="text-base font-extrabold text-slate-900">
                      ₹{Number(order.total_amount || 0).toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                <div className="mt-3 space-y-1 text-sm text-slate-700">
                  {(order.items || []).map((item, idx) => (
                    <div key={`${oid}-${idx}`} className="flex justify-between">
                      <span>
                        {item.title} <span className="text-slate-400">× {item.quantity}</span>
                      </span>
                      <span className="font-semibold">
                        ₹{Number((item.price || 0) * (item.quantity || 1)).toLocaleString("en-IN")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-8">
        <SupportTicketsPanel
          title="Customer Issues for Your Products"
          emptyText="No customer support queries for your products right now."
        />
      </div>
    </div>
  );
};

export default SellerOrders;
