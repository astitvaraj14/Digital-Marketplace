import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <nav className="sticky top-0 z-30 bg-indigo-700 shadow-md px-5 py-3 flex flex-wrap gap-3 items-center justify-between">
      <Link to="/" className="font-display font-extrabold text-2xl text-white">
        Smartcart<span className="text-sun">AI</span>
      </Link>

      <form onSubmit={(e) => { e.preventDefault(); navigate(`/?q=${encodeURIComponent(e.currentTarget.q.value.trim())}`); }}
        className="!flex-row !gap-0 order-last w-full lg:order-none lg:w-auto lg:flex-1 lg:max-w-xl">
        <input name="q" aria-label="Search products" placeholder="Search for products" className="min-w-0 flex-1 !rounded-r-none !border-0" />
        <button type="submit" className="!rounded-l-none !rounded-r-lg !bg-sun !text-ink">Search</button>
      </form>

      <div className="flex flex-wrap items-center gap-1 text-sm font-semibold text-white">
        <Link to="/" className="rounded-full px-3 py-1.5 hover:bg-white/10">
          Marketplace
        </Link>

        {!user && (
          <>
            <Link to="/login" className="rounded-full px-3 py-1.5 hover:bg-white/10">
              Login
            </Link>

            <Link to="/register" className="rounded-full px-3 py-1.5 hover:bg-white/10">
              Register
            </Link>
          </>
        )}

        {user?.role === "customer" && (
          <>
            <Link to="/products" className="rounded-full px-3 py-1.5 hover:bg-white/10">
              Products
            </Link>

            <Link to="/cart" className="rounded-full px-3 py-1.5 hover:bg-white/10">
              Cart
            </Link>

            <Link to="/orders" className="rounded-full px-3 py-1.5 hover:bg-white/10">
              My Orders
            </Link>
          </>
        )}

        {user?.role === "seller" && (
          <>
            <Link to="/seller/dashboard" className="rounded-full px-3 py-1.5 hover:bg-white/10">
              Dashboard
            </Link>

            <Link to="/seller/products" className="rounded-full px-3 py-1.5 hover:bg-white/10">
              My Products
            </Link>

            <Link to="/seller/orders" className="rounded-full px-3 py-1.5 hover:bg-white/10">
              Orders
            </Link>

            <Link to="/seller/inventory" className="rounded-full px-3 py-1.5 hover:bg-white/10">
              Inventory
            </Link>

            <Link to="/seller" className="rounded-full px-3 py-1.5 hover:bg-white/10">
              Profile
            </Link>
          </>
        )}

        {user?.role === "admin" && (
          <>
            <Link to="/admin/dashboard" className="rounded-full px-3 py-1.5 hover:bg-white/10">
              Dashboard
            </Link>

            <Link to="/admin/sellers" className="rounded-full px-3 py-1.5 hover:bg-white/10">
              Sellers
            </Link>

            <Link to="/admin/users" className="rounded-full px-3 py-1.5 hover:bg-white/10">
              Users
            </Link>

            <Link to="/admin/categories" className="rounded-full px-3 py-1.5 hover:bg-white/10">
              Categories
            </Link>
          </>
        )}

        {user && (
          <div className="flex items-center gap-3 ml-2">
            <span className="text-white">
              {user.name}{" "}
              <span className="text-xs text-indigo-200">
                ({user.role})
              </span>
            </span>

            <button
              onClick={handleLogout}
              className="rounded-full bg-sun text-ink px-4 py-1.5"
            >
              Logout
            </button>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
