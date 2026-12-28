import { useEffect, useState } from "react";
import { Sparkles, Pencil, Trash2, Plus, Image as ImageIcon, RefreshCw } from "lucide-react";
import api from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import AIDescriptionModal from "../../components/AIDescriptionModel";
import { resolveFallbackImage, resolveProductImage } from "../../utils/productImage";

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
  const [manualImage, setManualImage] = useState(false);
  const [detectingImage, setDetectingImage] = useState(false);
  const [imageCandidates, setImageCandidates] = useState([]);
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [imageSource, setImageSource] = useState("");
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
  }, [user]);

  const detectImage = async (titleQuery, categoryQuery) => {
    const cleaned = (titleQuery || "").trim();
    if (cleaned.length < 2) return;

    setDetectingImage(true);
    try {
      const res = await api.get("/products/detect-image", {
        params: { query: cleaned, category: categoryQuery || undefined },
      });
      const url = res.data?.imageUrl || "";
      const cands = Array.isArray(res.data?.candidates) ? res.data.candidates : [];
      setImageCandidates(cands);
      setCandidateIdx(0);
      setImageSource(res.data?.source || "");
      if (url) {
        setFormData((prev) => ({ ...prev, image: url }));
      }
    } catch {
      // Keep current image if offline
    } finally {
      setDetectingImage(false);
    }
  };

  // Auto-detect product image from the web as the seller types the item name
  useEffect(() => {
    if (manualImage || editingId) return undefined;
    const cleaned = formData.name.trim();
    if (cleaned.length < 3) return undefined;

    const timer = setTimeout(() => {
      detectImage(cleaned, formData.category);
    }, 600);

    return () => clearTimeout(timer);
  }, [formData.name, manualImage, editingId]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    if (name === "image") {
      setManualImage(value.trim().length > 0);
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCycleCandidate = () => {
    if (imageCandidates.length <= 1) {
      detectImage(formData.name, formData.category);
      return;
    }
    const nextIdx = (candidateIdx + 1) % imageCandidates.length;
    setCandidateIdx(nextIdx);
    setManualImage(false);
    setFormData((prev) => ({ ...prev, image: imageCandidates[nextIdx] }));
  };

  const resetForm = () => {
    setFormData(emptyForm);
    setEditingId(null);
    setManualImage(false);
    setImageCandidates([]);
    setCandidateIdx(0);
    setImageSource("");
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
    setManualImage(true);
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
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Product Management</h1>
          <p className="text-sm text-slate-500">
            Enter just an item name to auto-detect its image and generate AI copy
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAIModal(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-900 px-4 py-2.5 text-sm font-bold text-amber-300 shadow-sm transition hover:bg-indigo-950"
        >
          <Sparkles size={16} />
          AI Generate Copy
        </button>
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

      {showAIModal && (
        <AIDescriptionModal
          onClose={() => setShowAIModal(false)}
          onSave={handleApplyAICopy}
        />
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Form Card */}
        <div className="lg:col-span-5">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900">
              <Plus size={18} className="text-indigo-600" />
              {editingId ? "Edit Product" : "Add New Product"}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Product Name
                </label>
                <input
                  name="name"
                  placeholder="e.g. Gaming Mouse, Yoga Mat, iPhone 15"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Description
                </label>
                <textarea
                  name="description"
                  placeholder="Describe key specs and benefits..."
                  value={formData.description}
                  onChange={handleChange}
                  required
                  className="min-h-[90px] w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Category
                  </label>
                  <input
                    name="category"
                    placeholder="Electronics"
                    value={formData.category}
                    onChange={handleChange}
                    required
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Price (₹)
                  </label>
                  <input
                    name="price"
                    type="number"
                    min="0"
                    step="any"
                    placeholder="1499"
                    value={formData.price}
                    onChange={handleChange}
                    required
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Stock
                  </label>
                  <input
                    name="stock"
                    type="number"
                    min="0"
                    placeholder="25"
                    value={formData.stock}
                    onChange={handleChange}
                    required
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-600 focus:outline-none"
                  />
                </div>
              </div>

              {/* Auto-Detected Web Image Preview & URL */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <ImageIcon size={14} className="text-indigo-600" />
                    Product Image {imageSource ? `(${imageSource})` : "(auto-detected)"}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setManualImage(false);
                        detectImage(formData.name, formData.category);
                      }}
                      disabled={detectingImage || formData.name.trim().length < 2}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                    >
                      <RefreshCw size={11} className={detectingImage ? "animate-spin" : ""} />
                      {detectingImage ? "Detecting..." : "Auto-Detect"}
                    </button>
                    {imageCandidates.length > 1 && (
                      <button
                        type="button"
                        onClick={handleCycleCandidate}
                        className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        Next ({candidateIdx + 1}/{imageCandidates.length})
                      </button>
                    )}
                  </div>
                </div>

                {formData.image && (
                  <div className="mb-2 overflow-hidden rounded-lg border border-slate-200 bg-white">
                    <img
                      src={formData.image}
                      alt={formData.name || "Preview"}
                      className="h-36 w-full object-cover"
                    />
                  </div>
                )}

                <input
                  name="image"
                  placeholder="Auto-filled from web by item name (or paste URL)"
                  value={formData.image}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
                >
                  {editingId ? "Update Product" : "Create Product"}
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>

        {/* Product List */}
        <div className="space-y-4 lg:col-span-7">
          <h2 className="text-lg font-bold text-slate-900">Your Listings ({products.length})</h2>
          {products.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No products listed yet. Enter an item name on the left — its image will be detected automatically!
            </div>
          ) : (
            products.map((product) => {
              const pid = product._id || product.id;
              return (
                <div
                  key={pid}
                  className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
                >
                  <img
                    src={resolveProductImage(product)}
                    alt={product.name || product.title}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = resolveFallbackImage(product);
                    }}
                    className="h-20 w-20 flex-shrink-0 rounded-xl bg-slate-100 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                        {product.category}
                      </span>
                      <span className="text-xs font-semibold text-emerald-700">
                        {product.stock} in stock
                      </span>
                    </div>
                    <h3 className="mt-1 truncate text-base font-bold text-slate-900">
                      {product.name || product.title}
                    </h3>
                    <p className="line-clamp-2 text-xs text-slate-500">{product.description}</p>
                    <p className="mt-1.5 text-base font-extrabold text-indigo-700">
                      ₹{Number(product.price || 0).toLocaleString("en-IN")}
                    </p>
                  </div>

                  <div className="flex gap-2 sm:flex-col">
                    <button
                      type="button"
                      onClick={() => editProduct(product)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Pencil size={13} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteProduct(pid)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductManagement;
