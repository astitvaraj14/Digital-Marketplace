import { useEffect, useState } from "react";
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
        setProducts(list);
      } catch (err) {
        setError(err.response?.data?.detail || err.response?.data?.message || "Failed to load seller data");
      } finally {
        setLoading(false);
      }
    };

    fetchSellerData();
  }, []);

  if (loading) return <div className="page-container"><p>Loading...</p></div>;
  if (error) return <div className="page-container"><p className="error">{error}</p></div>;

  const totalProducts = products.length;
  const activeProducts = products.filter((p) => (p.stock ?? 0) > 0).length;
  const totalStock = products.reduce((sum, p) => sum + (Number(p.stock) || 0), 0);

  return (
    <div className="page-container">
      <h1>Seller Dashboard</h1>
      <p>Welcome, {user?.name || "Seller"}</p>
      <div className="dashboard-grid">
        <div>Total Products: {totalProducts}</div>
        <div>Active Products: {activeProducts}</div>
        <div>Total Stock: {totalStock}</div>
      </div>
    </div>
  );
};

export default SellerDashboard;