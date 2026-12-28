import React, { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import api from "../api/axios";
import { resolveFallbackImage, resolveProductImage } from "../utils/productImage";

const RecommendedProducts = ({ onSelectCategory }) => {
  const [items, setItems] = useState([]);
  const [source, setSource] = useState("");

  useEffect(() => {
    api
      .get("/ml/recommend/1?top_n=5")
      .then((res) => {
        const recs = Array.isArray(res.data?.recommendations)
          ? res.data.recommendations
          : Array.isArray(res.data)
          ? res.data
          : [];
        setItems(recs);
        setSource(res.data?.source || "hybrid_model");
      })
      .catch(() => {
        setItems([]);
      });
  }, []);

  if (items.length === 0) {
    return null;
  }

  return (
    <section className="mb-8 rounded-2xl border border-teal-200/80 bg-gradient-to-r from-teal-50/90 via-white to-sky-50/80 p-4 sm:p-5 shadow-sm">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Sparkles size={15} />
          </span>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">Recommended For You</h3>
            <p className="text-[11px] text-slate-500">Personalized picks from our Hybrid ML engine</p>
          </div>
        </div>
        {source && (
          <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-700 border border-teal-200">
            {source.replace(/_/g, " ")}
          </span>
        )}
      </div>

      <div className="flex gap-3.5 overflow-x-auto pb-1">
        {items.map((item) => (
          <button
            type="button"
            key={item.product_id || item.id || item.title}
            onClick={() => onSelectCategory && item.category && onSelectCategory(item.category)}
            className="flex min-w-[200px] max-w-[220px] items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 text-left transition hover:border-indigo-500 hover:shadow-md"
          >
            <img
              src={resolveProductImage(item)}
              alt={item.title}
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = resolveFallbackImage(item);
              }}
              className="h-12 w-12 flex-shrink-0 rounded-lg bg-slate-100 object-cover"
            />
            <div className="min-w-0">
              {item.category && (
                <span className="block truncate text-[10px] font-semibold uppercase text-indigo-600">
                  {item.category}
                </span>
              )}
              <p className="truncate text-xs font-bold text-slate-900">{item.title}</p>
              <p className="text-xs font-extrabold text-slate-800 mt-0.5">
                ₹{Number(item.price || 0).toLocaleString("en-IN")}
              </p>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
};

export default RecommendedProducts;
