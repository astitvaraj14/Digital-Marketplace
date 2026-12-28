import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../api/axios";
import Hero from "../components/Hero";
import ProductCard from "../components/ProductCard";
import { Filter, SlidersHorizontal, RefreshCw, ShoppingBag } from "lucide-react";

function Marketplace() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useSearchParams();
  const search = query.get("q") || "";
  const [category, setCategory] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("newest");

  const [resetCount, setResetCount] = useState(0);

  // Fetch categories for filtering
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await api.get("/categories");
        if (res.data.success) {
          setCategories(res.data.data);
        }
      } catch (err) {
        console.error("Error fetching categories:", err);
      }
    };
    fetchCategories();
  }, []);

  // Fetch products with Marketplace query parameters (PDF Section 9.1)
  const fetchProducts = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (category) params.category = category;
      if (minPrice) params.minPrice = minPrice;
      if (maxPrice) params.maxPrice = maxPrice;
      if (sort) params.sort = sort;

      const response = await api.get("/products", {
        params,
      });

      if (response.data.success) {
        setProducts(response.data.data);
      }
    } catch (err) {
      console.error("Error fetching products:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [category, sort, search, resetCount]);

  const handleResetFilters = () => {
    setQuery({});
    setCategory("");
    setMinPrice("");
    setMaxPrice("");
    setSort("newest");
    setResetCount((n) => n + 1);
  };

  return (
    <div className="min-h-screen pb-16">
      <div className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 flex gap-6 overflow-x-auto">
          {[{ _id: "", name: "All products" }, ...categories].map((cat) => (
            <button key={cat._id || "all"} onClick={() => setCategory(cat._id)} aria-pressed={category === cat._id}
              className={`shrink-0 border-b-2 py-3 text-sm font-semibold ${category === cat._id ? "border-indigo-600 text-indigo-600" : "border-transparent"}`}>
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 pt-4">
        <Hero onShop={(q) => setQuery({ q })} />
        {!loading && !search && !category && products.some((p) => p.rating > 0) && (
          <section className="mt-4 rounded-lg bg-white p-4 shadow-sm">
            <h2>Top rated</h2>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {products.filter((p) => p.rating > 0).sort((x, y) => y.rating - x.rating).slice(0, 10).map((p) => (
                <div key={p._id} className="w-44 sm:w-52 shrink-0 flex"><ProductCard product={p} /></div>
              ))}
            </div>
          </section>
        )}
      </div>

      <div className="max-w-7xl mx-auto px-4 mt-6">
      {/* Filter Controls Bar */}
        <div className="bg-white rounded-2xl p-3 mb-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-slate-700 font-semibold text-sm mr-2">
              <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
              <span>Filter By:</span>
            </div>

            {/* Price Filter inputs */}
            <div className="flex items-center gap-2">
              <input
                type="number"
                placeholder="Min ₹"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                className="!w-28 px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <span className="text-slate-400 text-sm">-</span>
              <input
                type="number"
                placeholder="Max ₹"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="!w-28 px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                onClick={fetchProducts}
                className="px-3 py-1.5 bg-slate-800 text-white text-xs font-semibold rounded-lg hover:bg-slate-700 transition"
              >
                Apply
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Reset button */}
            <button
              onClick={handleResetFilters}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>

            {/* Sort options */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">Sort:</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="!w-auto px-3 py-1.5 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
              >
                <option value="newest">Newest Arrivals</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating">Highest Rated</option>
              </select>
            </div>
          </div>
        </div>

        <h2 className="mb-3">{search ? `Results for "${search}"` : "Explore products"}</h2>
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-5">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="bg-white rounded-2xl p-4 border border-slate-200 animate-pulse">
                <div className="bg-slate-200 h-48 rounded-xl mb-4"></div>
                <div className="h-4 bg-slate-200 rounded w-3/4 mb-2"></div>
                <div className="h-3 bg-slate-200 rounded w-1/2 mb-4"></div>
                <div className="h-8 bg-slate-200 rounded"></div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 max-w-lg mx-auto shadow-sm my-8">
            <ShoppingBag className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-slate-800">No Products Found</h3>
            <p className="text-slate-500 text-sm mt-2">
              We couldn't find any products matching your search or filters. Try adjusting your filter terms.
            </p>
            <button
              onClick={handleResetFilters}
              className="mt-6 px-6 py-2.5 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 transition"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-5">
            {products.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default Marketplace;
