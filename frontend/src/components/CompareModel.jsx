import React from "react";
import { X, Star } from "lucide-react";
import { resolveFallbackImage, resolveProductImage } from "../utils/productImage";

const CompareModal = ({ products = [], onClose }) => {
  if (!products || products.length === 0) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm">
      <div className="max-h-[85vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Product Comparison</h2>
            <p className="text-xs text-slate-500">Comparing {products.length} selected items side by side</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X size={20} />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th className="w-36 border-b-2 border-slate-200 py-3 font-semibold text-slate-500">Feature</th>
                {products.map((p) => (
                  <th key={p._id || p.id} className="border-b-2 border-slate-200 py-3">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={resolveProductImage(p)}
                        alt={p.title || p.name}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = resolveFallbackImage(p);
                        }}
                        className="h-10 w-10 rounded-lg bg-slate-100 object-cover"
                      />
                      <span className="line-clamp-2 font-bold text-slate-900">{p.title || p.name}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border-b border-slate-100 py-3 font-semibold text-slate-600">Price</td>
                {products.map((p) => (
                  <td key={p._id || p.id} className="border-b border-slate-100 py-3 font-extrabold text-indigo-700">
                    ₹{Number(p.price ?? 0).toLocaleString("en-IN")}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="border-b border-slate-100 py-3 font-semibold text-slate-600">Rating</td>
                {products.map((p) => (
                  <td key={p._id || p.id} className="border-b border-slate-100 py-3">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {Number(p.rating || 0).toFixed(1)} / 5.0
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="border-b border-slate-100 py-3 font-semibold text-slate-600">Category</td>
                {products.map((p) => (
                  <td key={p._id || p.id} className="border-b border-slate-100 py-3 text-slate-700">
                    {p.category || "General"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="border-b border-slate-100 py-3 font-semibold text-slate-600">Availability</td>
                {products.map((p) => {
                  const stock = Number(p.stock || 0);
                  return (
                    <td key={p._id || p.id} className="border-b border-slate-100 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          stock > 0 ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {stock > 0 ? `${stock} in stock` : "Out of stock"}
                      </span>
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="py-3 font-semibold text-slate-600">Summary</td>
                {products.map((p) => (
                  <td key={p._id || p.id} className="py-3 text-xs leading-relaxed text-slate-600">
                    {p.description || p.ai_summary || "Verified SmartCart marketplace listing."}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default CompareModal;
