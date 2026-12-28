import { useEffect, useState } from "react";
import { Boxes, Save } from "lucide-react";
import api from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import { resolveFallbackImage, resolveProductImage } from "../../utils/productImage";

const Inventory = () => {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [draftStock, setDraftStock] = useState({});
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/products");
      const list = Array.isArray(response.data) ? response.data : [];
      const uid = String(user?._id || user?.id || "");
      const mine = uid
        ? list.filter((p) => String(p.seller_id || p.sellerId || "") === uid)
        : list;
      setProducts(mine);
      const initial = {};
      for (const p of mine) {
        initial[p._id || p.id] = p.stock ?? 0;
      }
      setDraftStock(initial);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          "Failed to load inventory"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [user]);

  const updateStock = async (id) => {
    const stock = Number(draftStock[id]);
    setMessage("");
    setError("");

    if (!Number.isInteger(stock) || stock < 0) {
      setError("Stock must be a non-negative whole number.");
      return;
    }

    try {
      await api.put(`/products/${id}`, { stock });
      setMessage("Stock updated successfully.");
      load();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          "Stock update failed"
      );
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-900 text-amber-400">
          <Boxes size={20} />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Inventory Management</h1>
          <p className="text-sm text-slate-500">Adjust stock levels for your active listings</p>
        </div>
      </div>

      {message && (
        <p className="mb-4 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700">
          {message}
        </p>
      )}
      {error && (
        <p className="mb-4 rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading inventory...</p>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No products found in your inventory yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-sm">
          {products.map((p) => {
            const pid = p._id || p.id;
            return (
              <div
                key={pid}
                className="flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={resolveProductImage(p)}
                    alt={p.title || p.name}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = resolveFallbackImage(p);
                    }}
                    className="h-12 w-12 rounded-lg bg-slate-100 object-cover"
                  />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{p.title || p.name}</h3>
                    <p className="text-xs text-slate-500">
                      {p.category} • ₹{Number(p.price || 0).toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    value={draftStock[pid] ?? 0}
                    onChange={(e) =>
                      setDraftStock((prev) => ({ ...prev, [pid]: e.target.value }))
                    }
                    className="w-24 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold focus:border-indigo-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => updateStock(pid)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    <Save size={14} /> Update
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Inventory;
