import { useEffect, useMemo, useState } from "react";
import api from "../../api/axios";
import AIReportGenerator from "../../components/AIReportGenerator";
import ETLDashboard from "../../components/ETLDashboard";
import MLAnalyticsSection from "../../components/MLAnalyticsSection";
import SupportTicketsPanel from "../../components/SupportTicketsPanel";
import PerformanceScorecard from "../../components/PerformanceScorecard";
import { buildPerformanceMetrics } from "../../utils/analyticsMetrics";

const ORDER_STATUSES = ["Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"];

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = async () => {
    setError("");
    try {
      const [statsRes, usersRes, ordersRes, productsRes, ticketsRes] = await Promise.all([
        api.get("/admin/stats"),
        api.get("/admin/users"),
        api.get("/orders"),
        api.get("/products").catch(() => ({ data: [] })),
        api.get("/support").catch(() => ({ data: [] })),
      ]);

      setStats(statsRes.data || null);
      setUsers(
        Array.isArray(usersRes.data)
          ? usersRes.data
          : usersRes.data?.users || []
      );
      setOrders(
        Array.isArray(ordersRes.data)
          ? ordersRes.data
          : ordersRes.data?.orders || []
      );
      setProducts(Array.isArray(productsRes.data) ? productsRes.data : []);
      setTickets(Array.isArray(ticketsRes.data) ? ticketsRes.data : []);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          "Unable to load admin data"
      );
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const { metrics, categoryBreakdown } = useMemo(
    () => buildPerformanceMetrics({ products, orders, tickets }),
    [products, orders, tickets]
  );

  const handleOrderStatusChange = async (orderId, nextStatus) => {
    setMessage("");
    setError("");
    try {
      await api.patch(`/admin/orders/${orderId}/status`, { status: nextStatus });
      setMessage(`Order #${orderId} updated to ${nextStatus}.`);
      loadData();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          "Unable to update order status"
      );
    }
  };

  const handleDeleteUser = async (targetUser) => {
    const uid = targetUser._id || targetUser.id;
    if (!uid) return;
    const confirmed = window.confirm(
      `Delete ${targetUser.role} "${targetUser.name}" (${targetUser.email})?`
    );
    if (!confirmed) return;

    setMessage("");
    setError("");
    try {
      await api.delete(`/admin/users/${uid}`);
      setMessage(`Deleted ${targetUser.role} "${targetUser.name}".`);
      loadData();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          "Unable to delete user"
      );
    }
  };

  return (
    <div className="page-container max-w-7xl mx-auto px-4 py-8 space-y-8">
      <h1 className="text-2xl font-bold">Admin Dashboard</h1>

      {message && <p className="success text-emerald-600 font-medium">{message}</p>}
      {error && <p className="error text-red-500 font-medium">{error}</p>}

      {stats && (
        <div className="dashboard-grid grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <div className="dashboard-card bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <h3 className="text-xs uppercase text-slate-500 font-semibold">Users</h3>
            <p className="text-2xl font-bold text-slate-900 mt-1">{stats.users ?? 0}</p>
          </div>

          <div className="dashboard-card bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <h3 className="text-xs uppercase text-slate-500 font-semibold">Products</h3>
            <p className="text-2xl font-bold text-slate-900 mt-1">{stats.products ?? 0}</p>
          </div>

          <div className="dashboard-card bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <h3 className="text-xs uppercase text-slate-500 font-semibold">Orders</h3>
            <p className="text-2xl font-bold text-slate-900 mt-1">{stats.orders ?? 0}</p>
          </div>

          <div className="dashboard-card bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <h3 className="text-xs uppercase text-slate-500 font-semibold">Reviews</h3>
            <p className="text-2xl font-bold text-slate-900 mt-1">{stats.reviews ?? 0}</p>
          </div>

          <div className="dashboard-card bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <h3 className="text-xs uppercase text-slate-500 font-semibold">Gross Revenue</h3>
            <p className="text-2xl font-bold text-indigo-600 mt-1">
              ₹{Number(stats.gross_revenue ?? 0).toLocaleString("en-IN")}
            </p>
          </div>
        </div>
      )}

      <PerformanceScorecard
        title="Platform Health & Analysis (Out of 100%)"
        subtitle="Real-time marketplace KPIs across catalog stock, order fulfillment, customer ratings, and support SLA"
        metrics={metrics}
        categoryBreakdown={categoryBreakdown}
      />

      <AIReportGenerator />

      <ETLDashboard />

      <MLAnalyticsSection role="admin" />

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Orders ({orders.length})</h2>
        {orders.length === 0 ? (
          <p className="text-slate-500 text-sm">No orders found.</p>
        ) : (
          orders.map((order) => {
            const oid = order._id || order.id;
            return (
              <div
                className="product-card bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                key={oid}
              >
                <div>
                  <h3 className="font-bold text-sm">Order #{oid}</h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Total: ₹{Number(order.total_amount ?? 0).toLocaleString("en-IN")} — Status:{" "}
                    <strong>{order.status}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-slate-600">Status:</label>
                  <select
                    value={order.status}
                    onChange={(e) => handleOrderStatusChange(oid, e.target.value)}
                    className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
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
          })
        )}
      </section>

      <SupportTicketsPanel />

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Users ({users.length})</h2>
        {users.map((u) => {
          const uid = u._id || u.id || u.email;
          const isAdmin = String(u.role || "").toLowerCase() === "admin";
          return (
            <div
              className="product-card bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3"
              key={uid}
            >
              <div>
                <strong className="text-sm">{u.name}</strong>
                <p className="text-xs text-slate-600 mt-0.5">
                  {u.email} — <span className="font-semibold capitalize">{u.role}</span>
                </p>
              </div>
              {!isAdmin && (
                <button
                  type="button"
                  onClick={() => handleDeleteUser(u)}
                  className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100"
                >
                  Delete {u.role === "seller" ? "Seller" : "Customer"}
                </button>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
};

export default AdminDashboard;