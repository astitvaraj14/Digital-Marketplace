import React from "react";
import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="mt-12 bg-ink text-slate-300 text-sm">
      <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="w-full bg-indigo-900 py-3 font-semibold text-white">Back to top</button>
      <div className="max-w-7xl mx-auto px-4 py-10 grid gap-8 sm:grid-cols-3">
        <div><h2 className="text-white">SmartcartAI</h2><p>Products from independent sellers, in one place.</p></div>
        <div className="flex flex-col gap-2"><h2 className="text-white">Shop</h2><Link to="/">All products</Link><Link to="/cart">Cart</Link><Link to="/orders">My orders</Link></div>
        <div className="flex flex-col gap-2"><h2 className="text-white">Your account</h2><Link to="/login">Login</Link><Link to="/register">Register or sell with us</Link></div>
      </div>
    </footer>
  );
}
