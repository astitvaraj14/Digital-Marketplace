import React, { useEffect, useState } from "react";
import { Tags } from "lucide-react";
import api from "../../api/axios";

const AdminCategories = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await api.get("/products");
        const list = Array.isArray(res.data) ? res.data : [];
        const counts = new Map();
        for (const p of list) {
          const cat = (p.category || "Uncategorized").trim();
          const entry = counts.get(cat) || { name: cat, count: 0, totalStock: 0 };
          entry.count += 1;
          entry.totalStock += Number(p.stock || 0);
          counts.set(cat, entry);
        }
        setCategories(Array.from(counts.values()));
      } catch (err) {
        setError(
          err.response?.data?.detail ||
            err.response?.data?.message ||
            "Failed to load categories"
        );
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-900 text-amber-400">
          <Tags size={20} />
        </span>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Catalog Categories</h1>
          <p className="text-sm text-slate-500">Live category breakdown across marketplace products</p>
        </div>
      </div>

      {error && (
        <p className="mb-4 rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading categories...</p>
      ) : categories.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No categories found.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {categories.map((c) => (
            <div
              key={c.name}
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div>
                <p className="text-base font-bold text-slate-900">{c.name}</p>
                <p className="text-xs text-slate-500">{c.totalStock} total units in stock</p>
              </div>
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                {c.count} item{c.count === 1 ? "" : "s"}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminCategories;
