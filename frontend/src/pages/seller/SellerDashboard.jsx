import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import MLAnalyticsSection from "../../components/MLAnalyticsSection";
import SupportTicketsPanel from "../../components/SupportTicketsPanel";
import PerformanceScorecard from "../../components/PerformanceScorecard";
import { buildPerformanceMetrics } from "../../utils/analyticsMetrics";

const ORDER_STATUSES = ["Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"];

const STATUS_BADGE = {
  Pending: "bg-amber-100 text-amber-800",
  Confirmed: "bg-sky-100 text-sky-800",
  Shipped: "bg-indigo-100 text-indigo-800",
  Delivered: "bg-emerald-100 text-emerald-800",
  Cancelled: "bg-rose-100 text-rose-800",
};

const SellerDashboard = () => {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingOrderId, setUpdatingOrderId] = useState("");

  const fetchSellerData = useCallback(async () => {
    try {
      const [prodRes, ordersRes, ticketsRes] = await Promise.all([
        api.get("/products"),
        api.get("/orders").catch(() => ({ data: [] })),
        api.get("/support").catch(() => ({ data: [] })),
      ]);

      const list = Array.isArray(prodRes.data)
        ? prodRes.data
        : prodRes.data?.products || [];
      const uid = String(user?._id || user?.id || "");
      const mine = uid
        ? list.filter((p) => String(p.seller_id || p.sellerId || "") === uid)
        : [];
      setProducts(mine);
      setOrders(Array.isArray(ordersRes.data) ? ordersRes.data : []);
      setTickets(Array.isArray(ticketsRes.data) ? ticketsRes.data : []);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          "Failed to load seller data"
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchSellerData();
  }, [fetchSellerData]);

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
        err.response?.data?.detail || "Unable to update order status"
      );
    } finally {
      setUpdatingOrderId("");
    }
  };

  const { metrics, categoryBreakdown } = useMemo(
    () => buildPerformanceMetrics({ products, orders, tickets }),
    [products, orders, tickets]
  );

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8">
        <p className="text-slate-600">Loading seller dashboard...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8">
        <p className="text-rose-600">{error}</p>
      </div>
    );
  }

  const totalProducts = products.length;
  const activeProducts = products.filter((p) => (p.stock ?? 0) > 0).length;
  const totalStock = products.reduce((sum, p) => sum + (Number(p.stock) || 0), 0);
  const sellerRevenue = orders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
  const recentOrders = orders.slice(0, 6);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Seller Dashboard</h1>
          <p className="text-sm text-slate-600 mt-1">
            Welcome, <strong>{user?.name || "Seller"}</strong> — monitor orders, products, and store health out of 100%.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to="/seller/orders"
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold"
          >
            All Orders ({orders.length})
          </Link>
          <Link
            to="/seller/products"
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
          >
            Manage Products & AI Copy
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <p className="text-xs uppercase font-semibold text-slate-500">Store Products</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{totalProducts}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <p className="text-xs uppercase font-semibold text-slate-500">In Stock</p>
          <p className="text-2xl font-extrabold text-emerald-600 mt-1">{activeProducts}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <p className="text-xs uppercase font-semibold text-slate-500">Customer Orders</p>
          <p className="text-2xl font-extrabold text-indigo-600 mt-1">{orders.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <p className="text-xs uppercase font-semibold text-slate-500">Order Volume</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">
            ₹{sellerRevenue.toLocaleString("en-IN")}
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Recent Customer Orders</h2>
            <p className="text-xs text-slate-500">
              Placed orders appear here immediately. Update fulfillment status as you ship.
            </p>
          </div>
          <Link
            to="/seller/orders"
            className="text-xs font-bold text-indigo-600 hover:underline"
          >
            View all orders ({orders.length}) →
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
            No customer orders placed yet.
          </p>
        ) : (
          <div className="space-y-3">
            {recentOrders.map((order) => {
              const oid = order._id || order.id;
              const badge = STATUS_BADGE[order.status] || "bg-slate-100 text-slate-700";
              return (
                <div
                  key={oid}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-slate-900">
                        Order #{String(oid).slice(-8).toUpperCase()}
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge}`}>
                        {order.status}
                      </span>
                      <span className="text-xs text-slate-400">
                        {order.createdAt ? new Date(order.createdAt).toLocaleString("en-IN") : ""}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-600">
                      {(order.items || [])
                        .map((i) => `${i.title} × ${i.quantity}`)
                        .join(", ") || "Order items"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Ship to: {order.shipping_address || "N/A"} • Payment: {order.payment_method || "Online"}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-sm font-extrabold text-slate-900">
                      ₹{Number(order.total_amount || 0).toLocaleString("en-IN")}
                    </span>
                    <select
                      aria-label={`Order ${oid} status`}
                      value={order.status || "Confirmed"}
                      disabled={updatingOrderId === oid}
                      onChange={(e) => handleStatusChange(oid, e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-600"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <PerformanceScorecard
        title="Seller Performance Analysis (Out of 100%)"
        subtitle={`Real-time store metrics computed from ${totalStock} units in stock, orders, ratings, and support tickets`}
        metrics={metrics}
        categoryBreakdown={categoryBreakdown}
      />

      <SupportTicketsPanel
        title="Customer Issues for Your Products"
        emptyText="No customer support queries for your products right now."
      />

      {(products.length > 0 || orders.length > 0) && (
        <MLAnalyticsSection role="seller" />
      )}
    </div>
  );
};

export default SellerDashboard;
