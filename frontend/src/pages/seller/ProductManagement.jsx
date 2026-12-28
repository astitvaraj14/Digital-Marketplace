import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import api from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import AIDescriptionModal from "../../components/AIDescriptionModel";

const emptyForm = {
  name: "",
  description: "",
  category: "",
  price: "",
  stock: "",
  image: "",
};

const ProductManagement = () => {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [formData, setFormData] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showAIModal, setShowAIModal] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadProducts = async () => {
    try {
      const response = await api.get("/products");
      const list = Array.isArray(response.data)
        ? response.data
        : response.data?.products || response.data?.data || [];
      const uid = String(user?._id || user?.id || "");
      const mine = uid
        ? list.filter((p) => String(p.seller_id || p.sellerId || "") === uid)
        : list;
      setProducts(mine);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          "Unable to load products"
      );
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const handleChange = (event) => {
    setFormData({ ...formData, [event.target.name]: event.target.value });
  };

  const resetForm = () => {
    setFormData(emptyForm);
    setEditingId(null);
  };

  const handleApplyAICopy = (generated) => {
    const descWithTags = generated.tags
      ? `${generated.description}\n\nTags: ${generated.tags}`
      : generated.description;

    setFormData((prev) => ({
      ...prev,
      name: generated.title || prev.name,
      description: descWithTags || prev.description,
    }));
    setShowAIModal(false);
    setMessage("AI product copy applied to form.");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");

    const payload = {
      title: formData.name,
      name: formData.name,
      description: formData.description,
      category: formData.category,
      price: Number(formData.price),
      stock: Number(formData.stock),
      imageUrl: formData.image || undefined,
      image: formData.image || undefined,
    };

    try {
      if (editingId) {
        await api.put(`/products/${editingId}`, payload);
        setMessage("Product updated successfully.");
      } else {
        await api.post("/products", payload);
        setMessage("Product created successfully.");
      }
      resetForm();
      loadProducts();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          "Product operation failed"
      );
    }
  };

  const editProduct = (product) => {
    setEditingId(product._id || product.id);
    setFormData({
      name: product.name || product.title || "",
      description: product.description || "",
      category: product.category || "",
      price: product.price ?? "",
      stock: product.stock ?? "",
      image: product.image || product.imageUrl || "",
    });
  };

  const deleteProduct = async (id) => {
    try {
      await api.delete(`/products/${id}`);
      setMessage("Product deleted successfully.");
      loadProducts();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          "Unable to delete product"
      );
    }
  };

  return (
    <div className="page-container">
      <h1>Product Management</h1>
      {message && <p className="success">{message}</p>}
      {error && <p className="error">{error}</p>}

      <div style={{ marginBottom: "12px" }}>
        <button
          type="button"
          onClick={() => setShowAIModal(true)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            backgroundColor: "#0F172A",
            color: "#38BDF8",
            border: "1px solid #38BDF8",
            padding: "8px 14px",
            borderRadius: "6px",
            cursor: "pointer",
            fontWeight: "bold",
          }}
        >
          <Sparkles size={16} />
          AI Generate Copy
        </button>
      </div>

      {showAIModal && (
        <AIDescriptionModal
          onClose={() => setShowAIModal(false)}
          onSave={handleApplyAICopy}
        />
      )}

      <form onSubmit={handleSubmit}>
        <input
          name="name"
          placeholder="Product Name"
          value={formData.name}
          onChange={handleChange}
          required
        />
        <textarea
          name="description"
          placeholder="Description"
          value={formData.description}
          onChange={handleChange}
          required
        />
        <input
          name="category"
          placeholder="Category"
          value={formData.category}
          onChange={handleChange}
          required
        />
        <input
          name="price"
          type="number"
          min="0"
          step="any"
          placeholder="Price"
          value={formData.price}
          onChange={handleChange}
          required
        />
        <input
          name="stock"
          type="number"
          min="0"
          placeholder="Stock"
          value={formData.stock}
          onChange={handleChange}
          required
        />
        <input
          name="image"
          placeholder="Image URL"
          value={formData.image}
          onChange={handleChange}
        />
        <button type="submit">
          {editingId ? "Update Product" : "Create Product"}
        </button>
        {editingId && (
          <button type="button" onClick={resetForm}>
            Cancel Edit
          </button>
        )}
      </form>

      {products.map((product) => {
        const pid = product._id || product.id;
        return (
          <div className="product-card" key={pid}>
            <h3>{product.name || product.title}</h3>
            <p>{product.description}</p>
            <p>Category: {product.category}</p>
            <p>Price: {product.price}</p>
            <p>Stock: {product.stock}</p>
            <button type="button" onClick={() => editProduct(product)}>
              Edit
            </button>
            <button type="button" onClick={() => deleteProduct(pid)}>
              Delete
            </button>
          </div>
        );
      })}
    </div>
  );
};

export default ProductManagement;