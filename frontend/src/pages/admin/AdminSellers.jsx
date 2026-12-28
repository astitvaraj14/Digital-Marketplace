import React, { useEffect, useState } from "react";
import { Store, Trash2 } from "lucide-react";
import api from "../../api/axios";

const AdminSellers = () => {
  const [sellers, setSellers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadSellers = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await api.get("/admin/users");
      const list = Array.isArray(res.data)
        ? res.data
        : res.data?.users || [];
      setSellers(list.filter((u) => u.role === "seller"));
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          "Failed to load sellers"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSellers();
  }, []);

  const handleDeleteSeller = async (seller) => {
    const uid = seller._id || seller.id;
    if (!uid) return;
    if (
      !window.confirm(
        `Delete seller "${seller.name}" (${seller.email}) and remove their listed products?`
      )
    ) {
      return;
    }

    setMessage("");
    setError("");
    try {
      await api.delete(`/admin/users/${uid}`);
      setMessage(`Deleted seller "${seller.name}".`);
      loadSellers();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          "Failed to delete seller"
      );
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-900 text-amber-400">
          <Store size={20} />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Registered Sellers</h1>
          <p className="text-sm text-slate-500">Active marketplace vendor accounts</p>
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
        <p className="text-sm text-slate-500">Loading sellers...</p>
      ) : sellers.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No sellers registered yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-sm">
          {sellers.map((seller) => (
            <div
              key={seller._id || seller.id || seller.email}
              className="flex flex-wrap items-center justify-between gap-4 p-4"
            >
              <div>
                <h2 className="text-sm font-bold text-slate-900">{seller.name}</h2>
                <p className="text-xs text-slate-500">{seller.email}</p>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
                  Active Seller
                </span>
                <button
                  type="button"
                  onClick={() => handleDeleteSeller(seller)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 size={12} /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminSellers;
