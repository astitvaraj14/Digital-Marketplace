import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { resolveFallbackImage, resolveProductImage } from "../utils/productImage";
import {
  ShoppingCart,
  Star,
  ShieldCheck,
  Truck,
  ArrowLeft,
  Store,
  CheckCircle,
  AlertCircle,
  Bot,
} from "lucide-react";

function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  useEffect(() => {
    const fetchProduct = async () => {
      setLoading(true);
      setProduct(null);
      try {
        const res = await api.get(`/products/${id}`);
        const item = res.data?.success && res.data?.data ? res.data.data : res.data;
        if (item && (item._id || item.id || item.title || item.name)) {
          setProduct(item);
        }
      } catch (err) {
        console.error("Error fetching product detail:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();
  }, [id]);

  const productId = String(product?._id || product?.id || id);
  const productTitle = product?.title || product?.name || "Unnamed Product";
  const productImage = resolveProductImage(product);
  const categoryLabel =
    typeof product?.categoryId === "object"
      ? product.categoryId?.name
      : product?.category || "Product";

  const addToCart = async () => {
    if (!user) {
      alert("Please login as a customer to add items to your cart");
      navigate("/login");
      return false;
    }

    if (user.role !== "customer") {
      alert(`Role '${user.role}' cannot add products to cart. Please login as a customer.`);
      return false;
    }

    setAdding(true);
    setFeedback({ type: "", message: "" });

    try {
      const currentRes = await api.get("/cart");
      const existingRawItems = Array.isArray(currentRes.data?.items)
        ? currentRes.data.items
        : Array.isArray(currentRes.data?.data?.items)
        ? currentRes.data.data.items
        : [];

      const mergedMap = new Map();
      for (const item of existingRawItems) {
        const pid = String(item.product_id || item.productId?._id || item.productId || "");
        const qty = Number(item.quantity || 0);
        if (pid && qty > 0) {
          mergedMap.set(pid, (mergedMap.get(pid) || 0) + qty);
        }
      }

      const nextQty = (mergedMap.get(productId) || 0) + Number(quantity || 1);
      mergedMap.set(productId, nextQty);

      const itemsPayload = Array.from(mergedMap.entries()).map(([product_id, qty]) => ({
        product_id,
        quantity: qty,
      }));

      await api.put("/cart", { items: itemsPayload });
      window.dispatchEvent(new Event("cart-updated"));

      setFeedback({ type: "success", message: `${productTitle} added to cart!` });
      alert("Product added to cart");
      return true;
    } catch (error) {
      const errMsg =
        error.response?.data?.detail ||
        error.response?.data?.message ||
        "Unable to add product";
      setFeedback({ type: "error", message: errMsg });
      alert(errMsg);
      return false;
    } finally {
      setAdding(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto my-16 p-8 bg-white rounded-3xl text-center shadow-sm border border-slate-200">
        <AlertCircle className="w-16 h-16 text-rose-500 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-slate-800">Product Not Found</h2>
        <p className="text-slate-500 mt-2">
          The requested product might have been removed or unavailable.
        </p>
        <button
          type="button"
          onClick={() => navigate("/catalog")}
          className="mt-6 px-6 py-2.5 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 transition"
        >
          Return to Marketplace
        </button>
      </div>
    );
  }

  const isSeller = typeof product.sellerId === "object" ? product.sellerId : null;
  const stockCount = Number(product.stock) || 0;

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <button
          type="button"
          onClick={() => navigate("/catalog")}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-indigo-600 transition mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Marketplace</span>
        </button>

        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-2 gap-8 p-6 lg:p-10">
          <div className="space-y-4">
            <div className="relative aspect-square rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
              <img
                src={productImage}
                alt={productTitle}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = resolveFallbackImage(product);
                }}
                className="w-full h-full object-cover"
              />
              <span
                className={`absolute top-4 right-4 px-3 py-1 rounded-full text-xs font-bold text-white shadow-md ${
                  stockCount > 0 ? "bg-emerald-600" : "bg-rose-600"
                }`}
              >
                {stockCount > 0 ? `In Stock (${stockCount})` : "Out of Stock"}
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="bg-indigo-50 text-indigo-700 text-xs font-bold px-3 py-1 rounded-full border border-indigo-100">
                  {categoryLabel}
                </span>
                <div className="flex items-center gap-1 text-amber-500">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  <span className="text-sm font-bold text-slate-700">
                    {Number(product.rating) > 0 ? Number(product.rating).toFixed(1) : "0.0"}
                  </span>
                </div>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {productTitle}
              </h1>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span className="text-3xl font-extrabold text-indigo-600">
                  ₹{Number(product.price || 0).toLocaleString("en-IN")}
                </span>
                <span className="text-xs text-slate-400 font-medium">
                  Inclusive of all taxes
                </span>
                <button
                  type="button"
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent("open-ai-assistant", {
                        detail: {
                          prompt: `Tell me about "${productTitle}" (₹${Number(
                            product.price || 0
                          )}). Is it good value based on its specs, stock, and customer reviews?`,
                        },
                      })
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold transition"
                >
                  <Bot className="w-4 h-4" />
                  <span>Ask AI about this product</span>
                </button>
              </div>

              <div className="mt-6 pt-6 border-t border-slate-100">
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-2">
                  Description
                </h3>
                <p className="text-slate-600 text-sm leading-relaxed whitespace-pre-line">
                  {product.description || "No detailed description provided for this product."}
                </p>
              </div>

              {isSeller && (
                <div className="mt-6 p-4 rounded-2xl bg-slate-50 border border-slate-200/60 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold">
                      <Store className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-400 font-medium">Sold By</p>
                      <p className="text-sm font-bold text-slate-800">
                        {isSeller.storeName || isSeller.name}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs bg-emerald-100 text-emerald-700 px-2.5 py-1 rounded-full font-semibold flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" />
                    Verified Seller
                  </span>
                </div>
              )}

              {feedback.message && (
                <p
                  className={`mt-4 text-sm font-semibold ${
                    feedback.type === "success" ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {feedback.message}
                </p>
              )}
            </div>

            <div className="mt-8 pt-6 border-t border-slate-100 space-y-4">
              <div className="flex items-center gap-4">
                <span className="text-sm font-bold text-slate-700">Quantity:</span>
                <div className="flex items-center border border-slate-300 rounded-xl overflow-hidden bg-white shadow-sm">
                  <button
                    type="button"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    disabled={quantity <= 1}
                    className="px-3.5 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold transition disabled:opacity-40"
                  >
                    -
                  </button>
                  <span className="px-4 py-2 text-sm font-extrabold text-slate-800 min-w-[40px] text-center">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuantity(Math.min(Math.max(1, stockCount), quantity + 1))
                    }
                    disabled={quantity >= stockCount}
                    className="px-3.5 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold transition disabled:opacity-40"
                  >
                    +
                  </button>
                </div>
                <span className="text-xs text-slate-400">Max limit: {stockCount} units</span>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={addToCart}
                  disabled={stockCount <= 0 || adding}
                  className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-lg shadow-indigo-200 transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ShoppingCart className="w-5 h-5" />
                  <span>{adding ? "Adding to Cart..." : "Add to Cart"}</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    const ok = await addToCart();
                    if (ok) navigate("/cart");
                  }}
                  disabled={stockCount <= 0 || adding}
                  className="px-6 py-4 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-2xl transition shadow-md disabled:opacity-50"
                >
                  Buy Now
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-100 text-xs text-slate-500">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-indigo-500" />
                  <span>Fast Express Shipping</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  <span>100% Genuine Guarantee</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ProductDetail;