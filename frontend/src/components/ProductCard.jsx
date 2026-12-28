import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Star, ShoppingCart, Check } from "lucide-react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { resolveFallbackImage, resolveProductImage } from "../utils/productImage";

function ProductCard({ product, onToggleCompare, isCompared = false }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);

  const productId = product?._id || product?.id;
  const productTitle = product?.title || product?.name || "Unnamed Product";
  const image = resolveProductImage(product);

  const categoryName =
    typeof product?.categoryId === "object"
      ? product.categoryId?.name
      : product?.category || "";

  const rating = Number(product?.rating) || 0;
  const numReviews = Number(product?.numReviews) || 0;
  const stock = Number(product?.stock) || 0;
  const price = Number(product?.price) || 0;

  const handleViewProduct = () => {
    if (productId) {
      navigate(`/product/${productId}`);
    }
  };

  const handleQuickAdd = async (e) => {
    e.stopPropagation();
    if (!productId || stock <= 0 || adding) return;

    if (!user) {
      navigate("/login");
      return;
    }

    if (user.role !== "customer") {
      navigate(`/product/${productId}`);
      return;
    }

    setAdding(true);
    try {
      const currentRes = await api.get("/cart");
      const existingRaw = Array.isArray(currentRes.data?.items)
        ? currentRes.data.items
        : [];
      const merged = new Map();
      for (const item of existingRaw) {
        const pid = String(item.product_id || "");
        const qty = Number(item.quantity || 0);
        if (pid && qty > 0) merged.set(pid, (merged.get(pid) || 0) + qty);
      }
      merged.set(String(productId), (merged.get(String(productId)) || 0) + 1);
      const itemsPayload = Array.from(merged.entries()).map(([product_id, quantity]) => ({
        product_id,
        quantity,
      }));
      await api.put("/cart", { items: itemsPayload });
      window.dispatchEvent(new Event("cart-updated"));
      setAdded(true);
      setTimeout(() => setAdded(false), 1600);
    } catch {
      navigate(`/product/${productId}`);
    } finally {
      setAdding(false);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleViewProduct}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleViewProduct();
        }
      }}
      className="group flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-500 hover:shadow-lg"
    >
      <div className="relative aspect-square w-full overflow-hidden bg-slate-100">
        <img
          src={image}
          alt={productTitle}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = resolveFallbackImage(product);
          }}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />

        {categoryName && (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 shadow-sm backdrop-blur">
            {categoryName}
          </span>
        )}

        {onToggleCompare && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCompare(product);
            }}
            className={`absolute right-2.5 top-2.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold shadow-sm transition ${
              isCompared
                ? "border-indigo-900 bg-indigo-900 text-white"
                : "border-slate-200 bg-white/95 text-slate-700 hover:bg-white"
            }`}
          >
            {isCompared ? "Comparing" : "+ Compare"}
          </button>
        )}
      </div>

      <div className="flex w-full flex-1 flex-col gap-1.5 p-3.5 sm:p-4">
        <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-5 text-slate-900 group-hover:text-indigo-700">
          {productTitle}
        </h3>

        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
          <span>{rating > 0 ? rating.toFixed(1) : "New"}</span>
          {numReviews > 0 && <span className="text-slate-400">({numReviews})</span>}
        </div>

        <div className="mt-auto pt-2">
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-lg font-extrabold text-slate-900">
              ₹{price.toLocaleString("en-IN")}
            </span>
            <span
              className={`text-[11px] font-semibold ${
                stock > 0 ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {stock > 0 ? (stock <= 5 ? `Only ${stock} left` : "In stock") : "Out of stock"}
            </span>
          </div>

          {(!user || user.role === "customer") && (
            <button
              type="button"
              onClick={handleQuickAdd}
              disabled={stock <= 0 || adding}
              className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                added
                  ? "bg-emerald-600 text-white"
                  : stock <= 0
                  ? "bg-slate-100 text-slate-400"
                  : "bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.98]"
              }`}
            >
              {added ? <Check size={14} /> : <ShoppingCart size={14} />}
              <span>{added ? "Added to Cart" : adding ? "Adding..." : stock <= 0 ? "Unavailable" : "Add to Cart"}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default ProductCard;
