import React, { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import api from "./api/axios";
import { AuthProvider, useAuth } from "./context/AuthContext";

import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import AIShoppingAssistant from "./components/AIShoppingAssistant";

import SellerOrders from "./pages/seller/SellerOrders";

// Customer / Marketplace
import Products from "./pages/Products";
import ProductDetails from "./pages/ProductDetails";
import Marketplace from "./pages/Marketplace";
import ProductDetail from "./pages/ProductDetail";
import Cart from "./pages/Cart";
import Orders from "./pages/customer/Orders";

// Authentication
import Login from "./pages/Login";
import Register from "./pages/Register";

// Seller
import SellerDashboard from "./pages/seller/SellerDashboard";
import ProductManagement from "./pages/seller/ProductManagement";
import SellerManagement from "./pages/seller/SellerManagement";
import Inventory from "./pages/seller/Inventory.jsx";

// Admin
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminSellers from "./pages/admin/AdminSellers";
import AdminCategories from "./pages/admin/AdminCategories";

const AppShell = () => {
  const { user } = useAuth();
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [assistantPrompt, setAssistantPrompt] = useState("");
  const [cartCount, setCartCount] = useState(0);

  const refreshCartCount = useCallback(async () => {
    const token = localStorage.getItem("smartcart_token");
    if (!token || !user || user.role !== "customer") {
      setCartCount(0);
      return;
    }

    try {
      const res = await api.get("/cart");
      const rawItems = Array.isArray(res.data?.items)
        ? res.data.items
        : Array.isArray(res.data?.data?.items)
        ? res.data.data.items
        : [];
      const count = rawItems.reduce(
        (sum, item) => sum + Number(item.quantity || 0),
        0
      );
      setCartCount(count);
    } catch {
      setCartCount(0);
    }
  }, [user]);

  useEffect(() => {
    refreshCartCount();
  }, [refreshCartCount]);

  useEffect(() => {
    const handleCartEvent = (event) => {
      if (typeof event?.detail?.count === "number") {
        setCartCount(event.detail.count);
      } else {
        refreshCartCount();
      }
    };
    window.addEventListener("cart-updated", handleCartEvent);
    return () => window.removeEventListener("cart-updated", handleCartEvent);
  }, [refreshCartCount]);

  useEffect(() => {
    const handleOpenAssistant = (event) => {
      const prompt = event?.detail?.prompt || "";
      setAssistantPrompt(prompt);
      setIsAssistantOpen(true);
    };
    window.addEventListener("open-ai-assistant", handleOpenAssistant);
    return () => window.removeEventListener("open-ai-assistant", handleOpenAssistant);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar
        onToggleAssistant={() => setIsAssistantOpen((prev) => !prev)}
        cartCount={cartCount}
      />

      <AIShoppingAssistant
        isOpen={isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
        initialPrompt={assistantPrompt}
        onPromptConsumed={() => setAssistantPrompt("")}
      />

      <main>
        <Routes>
          {/* CUSTOMER / MARKETPLACE */}
          <Route path="/" element={<Marketplace />} />
          <Route path="/marketplace" element={<Marketplace />} />
          <Route path="/catalog" element={<Marketplace />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:id" element={<ProductDetails />} />
          <Route
            path="/seller/orders"
            element={
              <ProtectedRoute roles={["seller"]}>
                <SellerOrders />
              </ProtectedRoute>
            }
          />
          <Route path="/product/:id" element={<ProductDetail />} />

          {/* AUTHENTICATION */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* CUSTOMER */}
          <Route
            path="/cart"
            element={
              <ProtectedRoute roles={["customer"]}>
                <Cart />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute roles={["customer"]}>
                <Orders />
              </ProtectedRoute>
            }
          />

          {/* SELLER */}
          <Route
            path="/seller"
            element={
              <ProtectedRoute roles={["seller"]}>
                <SellerManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/seller/dashboard"
            element={
              <ProtectedRoute roles={["seller"]}>
                <SellerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/seller/products"
            element={
              <ProtectedRoute roles={["seller"]}>
                <ProductManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/seller/inventory"
            element={
              <ProtectedRoute roles={["seller"]}>
                <Inventory />
              </ProtectedRoute>
            }
          />

          {/* ADMIN */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={["admin"]}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute roles={["admin"]}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute roles={["admin"]}>
                <AdminUsers />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/sellers"
            element={
              <ProtectedRoute roles={["admin"]}>
                <AdminSellers />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/categories"
            element={
              <ProtectedRoute roles={["admin"]}>
                <AdminCategories />
              </ProtectedRoute>
            }
          />
        </Routes>
      </main>
    </div>
  );
};

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;