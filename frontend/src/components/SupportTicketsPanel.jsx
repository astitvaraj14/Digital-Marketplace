import { useEffect, useState } from "react";
import { LifeBuoy } from "lucide-react";
import api from "../api/axios";

const TICKET_STATUSES = ["Open", "In Progress", "Resolved", "Closed"];

const STATUS_BADGE = {
  Open: "bg-amber-100 text-amber-800",
  "In Progress": "bg-sky-100 text-sky-800",
  Resolved: "bg-emerald-100 text-emerald-800",
  Closed: "bg-slate-200 text-slate-700",
};

const SupportTicketsPanel = ({
  title = "Customer Support Queries",
  emptyText = "No support queries raised yet.",
}) => {
  const [tickets, setTickets] = useState([]);
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadTickets = async () => {
    setError("");
    try {
      const res = await api.get("/support");
      const list = Array.isArray(res.data) ? res.data : [];
      setTickets(list);
      const nextNotes = {};
      for (const t of list) {
        nextNotes[t._id || t.id] = t.admin_note || "";
      }
      setNotes(nextNotes);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          "Unable to load support queries"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const handleUpdate = async (ticketId, nextStatus) => {
    setMessage("");
    setError("");
    try {
      await api.patch(`/support/${ticketId}`, {
        status: nextStatus,
        admin_note: notes[ticketId] ?? "",
      });
      setMessage(`Query #${String(ticketId).slice(-6).toUpperCase()} updated to ${nextStatus}.`);
      loadTickets();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          "Unable to update support query"
      );
    }
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <LifeBuoy size={18} className="text-indigo-600" />
        <h2 className="text-xl font-bold text-slate-900">
          {title} ({tickets.length})
        </h2>
      </div>

      {message && (
        <p className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700">
          {message}
        </p>
      )}
      {error && (
        <p className="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading support queries...</p>
      ) : tickets.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
          {emptyText}
        </div>
      ) : (
        tickets.map((t) => {
          const tid = t._id || t.id;
          const badge = STATUS_BADGE[t.status] || STATUS_BADGE.Open;
          return (
            <div
              key={tid}
              className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {t.issue_type}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge}`}>
                      {t.status}
                    </span>
                  </div>
                  <h3 className="mt-1 text-sm font-bold text-slate-900">{t.subject}</h3>
                  <p className="text-xs text-slate-500">
                    {t.user_name} ({t.user_email}) • Product: <strong>{t.product_title}</strong> •
                    Order #{String(t.order_id).slice(-8).toUpperCase()}
                  </p>
                </div>

                <select
                  value={t.status}
                  onChange={(e) => handleUpdate(tid, e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                >
                  {TICKET_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <p className="text-xs leading-relaxed text-slate-700">{t.description}</p>

              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  placeholder="Write resolution / response for customer..."
                  value={notes[tid] ?? ""}
                  onChange={(e) =>
                    setNotes((prev) => ({ ...prev, [tid]: e.target.value }))
                  }
                  className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-indigo-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleUpdate(tid, t.status)}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Save Response
                </button>
              </div>
            </div>
          );
        })
      )}
    </section>
  );
};

export default SupportTicketsPanel;
