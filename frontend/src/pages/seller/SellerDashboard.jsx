import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../api/axios";
import { useAuth } from "../../context/AuthContext";

const SellerDashboard = () => {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchSellerData = async () => {
      try {
        const res = await api.get("/products");
        const list = Array.isArray(res.data) ? res.data : res.data?.products || [];
        const uid = String(user?._id || user?.id || "");
        const mine = uid
          ? list.filter((p) => String(p.seller_id || p.sellerId || "") === uid)
          : list;
        setProducts(mine);
      } catch (err) {
        setError(
          err.response?.data?.detail ||
            err.response?.data?.message ||
            "Failed to load seller data"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchSellerData();
  }, [user]);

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

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Seller Dashboard</h1>
          <p className="text-sm text-slate-600 mt-1">
            Welcome, <strong>{user?.name || "Seller"}</strong> — your seller account is active.
          </p>
        </div>

        <Link
          to="/seller/products"
          className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
        >
          Manage Products & AI Copy
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <p className="text-xs uppercase font-semibold text-slate-500">My Products</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{totalProducts}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <p className="text-xs uppercase font-semibold text-slate-500">In Stock</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{activeProducts}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <p className="text-xs uppercase font-semibold text-slate-500">Total Units</p>
          <p className="text-2xl font-bold text-indigo-600 mt-1">{totalStock}</p>
        </div>
      </div>
    </div>
  );
};

export default SellerDashboard;
