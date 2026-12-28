import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api from "../../api/axios";

const SellerManagement = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState(user);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadSellerProfile = async () => {
      try {
        const response = await api.get("/auth/me");
        setProfile(response.data);
      } catch (err) {
        if (!user) {
          setError(
            err.response?.data?.detail ||
              err.response?.data?.message ||
              "Unable to load seller profile"
          );
        }
      } finally {
        setLoading(false);
      }
    };

    loadSellerProfile();
  }, [user]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <p className="text-slate-600">Loading seller profile...</p>
      </div>
    );
  }

  const current = profile || user;

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Seller Profile</h1>

        {error && <p className="text-rose-600 text-sm">{error}</p>}

        {current && (
          <div className="space-y-2 text-sm text-slate-700">
            <p>
              Name: <strong>{current.name}</strong>
            </p>
            <p>
              Email: <strong>{current.email}</strong>
            </p>
            <p>
              Seller Status:{" "}
              <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
                Active (Approved)
              </span>
            </p>
          </div>
        )}

        <div className="pt-4 flex flex-wrap gap-3">
          <Link
            to="/seller/dashboard"
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
          >
            Go to Seller Dashboard
          </Link>
          <Link
            to="/seller/products"
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
          >
            Manage Products
          </Link>
        </div>
      </div>
    </div>
  );
};

export default SellerManagement;
