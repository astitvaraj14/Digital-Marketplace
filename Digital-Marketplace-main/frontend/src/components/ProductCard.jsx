import React from "react";
import { useNavigate } from "react-router-dom";

function ProductCard({ product }) {
  const navigate = useNavigate();

  const productId = product?._id || product?.id;

  // Own photo first; otherwise an illustration that matches the name
  const match = [
    [/headset/i, "headset"],
    [/headphone/i, "headphones"],
    [/\bwatch\b|smartwatch/i, "watch"],
    [/backpack/i, "backpack"],
    [/\blamp\b/i, "lamp"],
  ].find(([pattern]) => pattern.test(product?.name || ""));
  const isDefault = !product?.image || product.image.includes("photo-1523275335684") || /^\/products\/.*\.svg$/.test(product.image);
  const image =
    isDefault && match
      ? `/products/${match[1]}.jpg`
      : product?.image || "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&auto=format&fit=crop";

  const categoryName =
    typeof product?.categoryId === "object"
      ? product.categoryId?.name
      : product?.category || "";

  const rating = Number(product?.rating) || 0;
  const stock = Number(product?.stock) || 0;
  const price = Number(product?.price) || 0;

  const handleViewProduct = () => {
    if (productId) {
      navigate(`/product/${productId}`);
    }
  };

  return (
    <button onClick={handleViewProduct} disabled={!productId}
      className="group w-full flex flex-col text-left bg-white rounded-md overflow-hidden border border-slate-200 hover:shadow-xl transition-shadow">
      <img src={image} alt={product?.name || "Product"} loading="lazy" className="w-full aspect-square object-cover transition-transform duration-300 motion-safe:group-hover:scale-105" />
      <div className="p-3 flex-1 flex flex-col gap-2">
        <h3 className="font-display text-lg leading-tight line-clamp-2">{product?.name || "Unnamed Product"}</h3>
        <p className="text-sm text-slate-500 line-clamp-1">{categoryName}</p>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="rounded bg-green-700 px-2 py-0.5 text-white">{rating > 0 ? `${rating.toFixed(1)} ★` : "No rating"}</span>
          <span className={stock > 0 ? "text-green-700" : "text-red-700"}>{stock > 0 ? `${stock} in stock` : "Out of stock"}</span>
        </div>
        <p className="mt-auto text-lg font-bold">₹{price.toLocaleString("en-IN")}</p>
        <span className="rounded-md bg-orange-500 py-2 text-center text-sm font-bold text-white">View product</span>
      </div>
    </button>
  );
}

export default ProductCard;
