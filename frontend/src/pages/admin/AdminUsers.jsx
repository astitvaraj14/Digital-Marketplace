import React, { useEffect, useState } from "react";
import { Users, Trash2 } from "lucide-react";
import api from "../../api/axios";

const ROLE_BADGE = {
  admin: "bg-indigo-900 text-amber-300",
  seller: "bg-teal-100 text-teal-800",
  customer: "bg-slate-100 text-slate-700",
};

const AdminUsers = () => {
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await api.get("/admin/users");
      const list = Array.isArray(res.data)
        ? res.data
        : res.data?.users || [];
      setUsers(list);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          "Failed to load users"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (u) => {
    const uid = u._id || u.id;
    if (!uid) return;
    if (!window.confirm(`Delete ${u.role} "${u.name}" (${u.email})?`)) return;

    setMessage("");
    setError("");
    try {
      await api.delete(`/admin/users/${uid}`);
      setMessage(`Deleted ${u.role} "${u.name}".`);
      load();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          "Failed to delete user"
      );
    }
  };

  const visible =
    roleFilter === "all"
      ? users
      : users.filter((u) => (u.role || "customer") === roleFilter);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-900 text-amber-400">
            <Users size={20} />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Platform Users</h1>
            <p className="text-sm text-slate-500">All registered customers, sellers, and admins</p>
          </div>
        </div>

        <div className="flex gap-1.5">
          {["all", "customer", "seller", "admin"].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition ${
                roleFilter === r
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {r}
            </button>
          ))}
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
        <p className="text-sm text-slate-500">Loading users...</p>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No users match this filter.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-sm">
          {visible.map((u) => {
            const uid = u._id || u.id || u.email;
            const badge = ROLE_BADGE[u.role] || ROLE_BADGE.customer;
            const isAdmin = String(u.role || "").toLowerCase() === "admin";
            return (
              <div
                key={uid}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">{u.name}</p>
                  <p className="text-xs text-slate-500">{u.email}</p>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${badge}`}>
                    {u.role}
                  </span>
                  {!isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDelete(u)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 size={12} /> Delete
                    </button>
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

export default AdminUsers;
