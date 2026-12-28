import React, { useState, useEffect, useMemo } from "react";
import api from "../api/axios";
import ProductCard from "../components/ProductCard";
import RecommendedProducts from "../components/RecommendedProducts";
import CompareModal from "../components/CompareModel";
import { Search, SlidersHorizontal, RefreshCw, ShoppingBag, ShieldCheck, Sparkles, Truck } from "lucide-react";

function Marketplace() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("newest");
  const [compareList, setCompareList] = useState([]);
  const [showCompare, setShowCompare] = useState(false);
  const [categories, setCategories] = useState([]);

  const toggleCompare = (product) => {
    const pid = String(product._id || product.id);
    setCompareList((prev) => {
      if (prev.some((p) => String(p._id || p.id) === pid)) {
        return prev.filter((p) => String(p._id || p.id) !== pid);
      }
      if (prev.length < 3) return [...prev, product];
      return prev;
    });
  };

  // Fetch products from FastAPI (/api/v1/products -> returns a list)
  const fetchProducts = async (overrides = {}) => {
    setLoading(true);
    try {
      const nextSearch = overrides.search !== undefined ? overrides.search : search;
      const nextCategory = overrides.category !== undefined ? overrides.category : category;

      const params = {};
      if (nextSearch && nextSearch.trim()) params.search = nextSearch.trim();
      if (nextCategory && nextCategory.trim()) params.category = nextCategory.trim();

      const response = await api.get("/products", { params });
      const rawList = Array.isArray(response.data)
        ? response.data
        : Array.isArray(response.data?.data)
        ? response.data.data
        : [];

      setProducts(rawList);

      // Accumulate all categories so category pills stay visible even after filtering
      setCategories((prev) => {
        const map = new Map(prev.map((c) => [c._id.toLowerCase(), c]));
        for (const item of rawList) {
          const cat = (item.category || "").trim();
          if (cat && !map.has(cat.toLowerCase())) {
            map.set(cat.toLowerCase(), { _id: cat, name: cat });
          }
        }
        return Array.from(map.values());
      });
    } catch (err) {
      console.error("Error fetching products:", err);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [category]);

  // Apply price filters & sorting on the client alongside backend search/category filtering
  const visibleProducts = useMemo(() => {
    const minVal = minPrice !== "" ? Number(minPrice) : null;
    const maxVal = maxPrice !== "" ? Number(maxPrice) : null;

    const filtered = products.filter((item) => {
      const price = Number(item.price ?? 0);
      if (minVal !== null && !Number.isNaN(minVal) && price < minVal) return false;
      if (maxVal !== null && !Number.isNaN(maxVal) && price > maxVal) return false;
      return true;
    });

    const sorted = [...filtered];
    if (sort === "price-asc") {
      sorted.sort((a, b) => Number(a.price ?? 0) - Number(b.price ?? 0));
    } else if (sort === "price-desc") {
      sorted.sort((a, b) => Number(b.price ?? 0) - Number(a.price ?? 0));
    } else if (sort === "rating") {
      sorted.sort((a, b) => Number(b.rating ?? 0) - Number(a.rating ?? 0));
    } else {
      sorted.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    }

    return sorted;
  }, [products, minPrice, maxPrice, sort]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchProducts({ search });
  };

  const handleResetFilters = () => {
    setSearch("");
    setCategory("");
    setMinPrice("");
    setMaxPrice("");
    setSort("newest");
    fetchProducts({ search: "", category: "" });
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Hero Section */}
      <div className="bg-indigo-900 px-4 pb-8 pt-7 text-white sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-300 mb-2">
            <span className="inline-flex items-center gap-1"><ShieldCheck size={14} /> Verified Sellers</span>
            <span>•</span>
            <span className="inline-flex items-center gap-1"><Sparkles size={14} /> AI Shopping Assistant</span>
            <span>•</span>
            <span className="inline-flex items-center gap-1"><Truck size={14} /> Fast Checkout</span>
          </div>
          <h1>Shop from verified sellers</h1>
          <p className="mt-1 text-sm text-slate-300">
            Tech and lifestyle essentials, with an AI assistant to help you choose.
          </p>

          {/* Search Bar */}
          <form onSubmit={handleSearchSubmit} className="mt-5 max-w-3xl flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-3.5 h-5 w-5 text-slate-400" />
              <input
                type="text"
                placeholder="Search products by name, specs, or keyword..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-12 pr-4 py-3.5 bg-white text-slate-900 rounded-2xl shadow-xl focus:outline-none focus:ring-2 focus:ring-indigo-400 text-sm font-medium"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-2xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              <Search className="w-4 h-4" />
              <span>Search</span>
            </button>
          </form>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        <RecommendedProducts onSelectCategory={(cat) => setCategory(cat)} />

        {compareList.length > 0 && (
          <div className="mb-6 bg-indigo-900 text-white px-4 py-3 rounded-2xl flex items-center justify-between gap-4">
            <span className="text-sm font-medium">
              {compareList.length} product(s) selected for comparison (max 3)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCompareList([])}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white/15 hover:bg-white/25"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setShowCompare(true)}
                className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-amber-400 text-slate-900 hover:bg-amber-300"
              >
                Compare Now
              </button>
            </div>
          </div>
        )}

        {/* Category Pills Header */}
        <div className="flex items-center gap-2 overflow-x-auto pb-4 scrollbar-none mb-6">
          <button
            onClick={() => setCategory("")}
            className={`px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-all ${
              category === ""
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-200"
                : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            All Products
          </button>

          {categories.map((cat) => (
            <button
              key={cat._id}
              onClick={() => setCategory(cat._id)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-all ${
                category === cat._id
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-200"
                  : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Filter Controls Bar */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 mb-8 shadow-sm flex flex-wrap items-center justify-between gap-4">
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
                className="w-24 px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <span className="text-slate-400 text-sm">-</span>
              <input
                type="number"
                placeholder="Max ₹"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="w-24 px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={() => fetchProducts()}
                className="px-3 py-1.5 bg-slate-800 text-white text-xs font-semibold rounded-lg hover:bg-slate-700 transition"
              >
                Apply
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-500">
              {visibleProducts.length} product{visibleProducts.length === 1 ? "" : "s"}
            </span>
            {/* Reset button */}
            <button
              type="button"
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
                className="px-3 py-1.5 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
              >
                <option value="newest">Newest Arrivals</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating">Highest Rated</option>
              </select>
            </div>
          </div>
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="bg-white rounded-2xl p-4 border border-slate-200 animate-pulse">
                <div className="bg-slate-200 h-48 rounded-xl mb-4"></div>
                <div className="h-4 bg-slate-200 rounded w-3/4 mb-2"></div>
                <div className="h-3 bg-slate-200 rounded w-1/2 mb-4"></div>
                <div className="h-8 bg-slate-200 rounded"></div>
              </div>
            ))}
          </div>
        ) : visibleProducts.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 max-w-lg mx-auto shadow-sm my-8">
            <ShoppingBag className="w-16 h-16 text-slate-300 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-slate-800">No Products Found</h3>
            <p className="text-slate-500 text-sm mt-2">
              We couldn't find any products matching your search or filters. Try adjusting your filter terms.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-6 px-6 py-2.5 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 transition"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
            {visibleProducts.map((product) => {
              const pid = String(product._id || product.id);
              return (
                <ProductCard
                  key={pid}
                  product={product}
                  onToggleCompare={toggleCompare}
                  isCompared={compareList.some((p) => String(p._id || p.id) === pid)}
                />
              );
            })}
          </div>
        )}
      </div>

      {showCompare && (
        <CompareModal
          products={compareList}
          onClose={() => setShowCompare(false)}
        />
      )}
    </div>
  );
}

export default Marketplace;
