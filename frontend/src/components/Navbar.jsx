import React from "react";
import { Link, NavLink } from "react-router-dom";
import { ShoppingCart, Bot, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const LINKS = {
  guest: [["/catalog", "Catalog"]],
  customer: [["/catalog", "Catalog"], ["/orders", "My orders"], ["/support", "Help & Support"]],
  seller: [["/catalog", "Catalog"], ["/seller/dashboard", "Dashboard"], ["/seller/products", "Products"], ["/seller/inventory", "Inventory"], ["/seller/orders", "Orders"]],
  admin: [["/catalog", "Catalog"], ["/admin/dashboard", "Dashboard"], ["/admin/users", "Users"], ["/admin/sellers", "Sellers"], ["/admin/categories", "Categories"]],
};

const Navbar = ({ onToggleAssistant, cartCount = 0 }) => {
  const { user, logout } = useAuth();
  const links = LINKS[user?.role || "guest"] || LINKS.guest;

  return (
    <header className="sticky top-0 z-40 bg-indigo-900 text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="py-3 text-lg font-extrabold">SmartCart AI</Link>

        <nav className="order-last flex w-full gap-5 overflow-x-auto whitespace-nowrap md:order-none md:w-auto">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} className={({ isActive }) =>
              `border-b-2 py-3 text-sm font-semibold ${isActive ? "border-amber-400 text-white" : "border-transparent text-slate-300 hover:text-white"}`}>
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3 py-2">
          <button type="button" onClick={onToggleAssistant} className="flex items-center gap-1.5 rounded-lg border border-white/25 px-3 py-1.5 text-sm font-semibold hover:bg-white/10">
            <Bot size={16} /> Ask AI
          </button>

          {(!user || user.role === "customer") && (
            <Link to="/cart" aria-label={`Cart, ${cartCount} items`} className="relative p-2">
              <ShoppingCart size={21} />
              {cartCount > 0 && (
                <span className="absolute -right-1 -top-0.5 min-w-[18px] rounded-full bg-amber-400 px-1 text-center text-[11px] font-bold text-slate-900">{cartCount}</span>
              )}
            </Link>
          )}

          {user ? (
            <>
              <span className="hidden max-w-[140px] truncate text-sm text-slate-300 sm:block">{user.name}</span>
              <button type="button" onClick={logout} aria-label="Log out" title="Log out" className="p-2 text-slate-300 hover:text-white">
                <LogOut size={18} />
              </button>
            </>
          ) : (
            <Link to="/login" className="rounded-lg bg-amber-400 px-4 py-1.5 text-sm font-bold text-slate-900 hover:bg-amber-300">Log in</Link>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
