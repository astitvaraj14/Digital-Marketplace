import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { LifeBuoy, Send, CheckCircle2, Clock, Package } from "lucide-react";
import api from "../../api/axios";

const ISSUE_TYPES = [
  "Item Not Received",
  "Damaged / Defective",
  "Wrong Item Delivered",
  "Refund / Return Request",
  "Other",
];

const STATUS_STYLE = {
  Open: "bg-amber-100 text-amber-800",
  "In Progress": "bg-sky-100 text-sky-800",
  Resolved: "bg-emerald-100 text-emerald-800",
  Closed: "bg-slate-200 text-slate-700",
};

const HelpSupport = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [orders, setOrders] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [issueType, setIssueType] = useState(ISSUE_TYPES[0]);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [ordersRes, ticketsRes] = await Promise.all([
        api.get("/orders"),
        api.get("/support"),
      ]);
      const orderList = Array.isArray(ordersRes.data)
        ? ordersRes.data
        : ordersRes.data?.orders || [];
      const ticketList = Array.isArray(ticketsRes.data) ? ticketsRes.data : [];

      setOrders(orderList);
      setTickets(ticketList);

      const paramOrderId = searchParams.get("orderId");
      const paramProductId = searchParams.get("productId");

      const initialOrder =
        orderList.find((o) => String(o._id || o.id) === String(paramOrderId)) ||
        orderList[0];

      if (initialOrder) {
        const oid = String(initialOrder._id || initialOrder.id);
        setSelectedOrderId((prev) => prev || oid);
        const items = initialOrder.items || [];
        const matchedItem =
          items.find((i) => String(i.product_id) === String(paramProductId)) ||
          items[0];
        if (matchedItem) {
          setSelectedProductId((prev) => prev || String(matchedItem.product_id));
        }
      }
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          "Unable to load support center"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedOrder = useMemo(
    () => orders.find((o) => String(o._id || o.id) === String(selectedOrderId)) || null,
    [orders, selectedOrderId]
  );

  const orderItems = selectedOrder?.items || [];

  const handleOrderChange = (nextOrderId) => {
    setSelectedOrderId(nextOrderId);
    const nextOrder = orders.find((o) => String(o._id || o.id) === String(nextOrderId));
    const firstItem = nextOrder?.items?.[0];
    setSelectedProductId(firstItem ? String(firstItem.product_id) : "");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccess("");
    setError("");

    if (!selectedOrderId || !selectedProductId) {
      setError("Please select an order and a product from your order history.");
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/support", {
        order_id: selectedOrderId,
        product_id: selectedProductId,
        issue_type: issueType,
        subject,
        description,
      });

      setSuccess("Your support query has been submitted. Our team will review it shortly.");
      setSubject("");
      setDescription("");
      const ticketsRes = await api.get("/support");
      setTickets(Array.isArray(ticketsRes.data) ? ticketsRes.data : []);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(
        Array.isArray(detail)
          ? detail.map((d) => d.msg).join(", ")
          : detail || err.response?.data?.message || "Failed to submit query"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-900 text-amber-400">
          <LifeBuoy size={22} />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Help & Support Center</h1>
          <p className="text-sm text-slate-500">
            Select a product from your order history to report missing, damaged, or order issues
          </p>
        </div>
      </div>

      {success && (
        <div className="mb-5 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          <CheckCircle2 size={18} />
          <span>{success}</span>
        </div>
      )}
      {error && (
        <p className="mb-5 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading your orders and support history...</p>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Raise Query Form */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-lg font-bold text-slate-900">Raise a Product Query</h2>

              {orders.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center">
                  <Package className="mx-auto mb-2 h-8 w-8 text-slate-400" />
                  <p className="text-sm font-semibold text-slate-700">No orders found yet</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Once you place an order, you can select any purchased product here to raise a query.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate("/catalog")}
                    className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    Browse Catalog
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      1. Select Order from Order History
                    </label>
                    <select
                      value={selectedOrderId}
                      onChange={(e) => handleOrderChange(e.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-indigo-600 focus:outline-none"
                    >
                      {orders.map((o) => {
                        const oid = String(o._id || o.id);
                        const dateStr = o.createdAt
                          ? new Date(o.createdAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                            })
                          : "";
                        return (
                          <option key={oid} value={oid}>
                            Order #{oid.slice(-8).toUpperCase()} — ₹
                            {Number(o.total_amount || 0).toLocaleString("en-IN")} ({o.status}
                            {dateStr ? `, ${dateStr}` : ""})
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      2. Select Product from This Order
                    </label>
                    <select
                      value={selectedProductId}
                      onChange={(e) => setSelectedProductId(e.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-indigo-600 focus:outline-none"
                    >
                      {orderItems.map((item, idx) => (
                        <option key={`${item.product_id}-${idx}`} value={item.product_id}>
                          {item.title} (Qty: {item.quantity} — ₹
                          {Number(item.price || 0).toLocaleString("en-IN")})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      3. Issue Type
                    </label>
                    <select
                      value={issueType}
                      onChange={(e) => setIssueType(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-indigo-600 focus:outline-none"
                    >
                      {ISSUE_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Subject
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Box arrived damaged / Package not delivered"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      required
                      minLength={3}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Describe Your Issue
                    </label>
                    <textarea
                      placeholder="Share details so we can resolve or replace your product quickly..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      required
                      minLength={5}
                      className="min-h-[100px] w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-600 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                  >
                    <Send size={15} />
                    <span>{submitting ? "Submitting Query..." : "Submit Support Query"}</span>
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Ticket History */}
          <div className="space-y-4 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                My Support Queries ({tickets.length})
              </h2>
            </div>

            {tickets.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
                You haven't raised any support queries yet.
              </div>
            ) : (
              tickets.map((t) => {
                const tid = t._id || t.id;
                const badge = STATUS_STYLE[t.status] || STATUS_STYLE.Open;
                return (
                  <div
                    key={tid}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                      <div>
                        <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {t.issue_type}
                        </span>
                        <h3 className="mt-1.5 text-base font-bold text-slate-900">{t.subject}</h3>
                        <p className="text-xs text-slate-500">
                          Product: <strong>{t.product_title}</strong> • Order #
                          {String(t.order_id).slice(-8).toUpperCase()}
                        </p>
                      </div>
                      <span className={`rounded-full px-3 py-1 text-xs font-bold ${badge}`}>
                        {t.status}
                      </span>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-slate-700">{t.description}</p>

                    {t.admin_note && (
                      <div className="mt-3 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs text-teal-900">
                        <strong>Support Response:</strong> {t.admin_note}
                      </div>
                    )}

                    {t.createdAt && (
                      <p className="mt-3 flex items-center gap-1 text-[11px] text-slate-400">
                        <Clock size={12} />
                        Raised on{" "}
                        {new Date(t.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default HelpSupport;
