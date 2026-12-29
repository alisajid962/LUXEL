import React, { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { loginSuccess, logout } from './features/auth/authSlice';
import axios from 'axios';
import { API } from './utils/api';

import Header from './components/layout/Header';
import Footer from './components/layout/Footer';

// Storefront
import HomePage from './pages/storefront/HomePage';
import ProductsPage from './pages/storefront/ProductsPage';
import ProductDetailPage from './pages/storefront/ProductDetailPage';
import CartPage from './pages/storefront/CartPage';
import CheckoutPage from './pages/storefront/CheckoutPage';
import VirtualTryOnPage from './pages/storefront/VirtualTryOnPage';

// Auth
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';

// Account
import AccountPage from './pages/account/AccountPage';

// Admin
import AdminDashboard from './pages/admin/AdminDashboard';

// ─── Route Guards ──────────────────────────────────────────────
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated } = useSelector((state) => state.auth);
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
};

const AdminRoute = ({ children }) => {
  const { isAuthenticated, user } = useSelector((state) => state.auth);
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  // Wait for /auth/me hydration before evaluating role on page reload
  if (!user) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '60vh' }}>
        <div className="spinner-border" style={{ color: '#1cc3e3' }} role="status" />
      </div>
    );
  }
  if (user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
};

const AuthLayout = ({ children }) => (
  // Auth pages have no header/footer — full-screen dark layout
  <>{children}</>
);

// ─── Layout that hides footer on auth pages ─────────────────────
const MainLayout = ({ children, hideFooter }) => (
  <div className="d-flex flex-column min-vh-100">
    <Header />
    <main className="flex-grow-1">{children}</main>
    {!hideFooter && <Footer />}
  </div>
);

function App() {
  const dispatch = useDispatch();
  const token = localStorage.getItem('token');

  // Re-hydrate user on refresh if token exists
  useEffect(() => {
    if (token) {
      axios.get(`${API}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      }).then((res) => {
        if (res.data.success) {
          dispatch(loginSuccess({ user: res.data.user, token }));
        }
      }).catch(() => {
        dispatch(logout());
        localStorage.removeItem('refreshToken');
      });
    }
  }, []);

  return (
    <Routes>
      {/* ─── Auth Routes (No Header/Footer) ─── */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* ─── Storefront Routes ─── */}
      <Route
        path="/"
        element={
          <MainLayout>
            <HomePage />
          </MainLayout>
        }
      />
      <Route
        path="/products"
        element={
          <MainLayout>
            <ProductsPage />
          </MainLayout>
        }
      />
      <Route
        path="/products/:slug"
        element={
          <MainLayout>
            <ProductDetailPage />
          </MainLayout>
        }
      />
      <Route
        path="/cart"
        element={
          <MainLayout>
            <CartPage />
          </MainLayout>
        }
      />
      <Route
        path="/try-on"
        element={
          <MainLayout>
            <VirtualTryOnPage />
          </MainLayout>
        }
      />

      {/* ─── Protected: Checkout ─── */}
      <Route
        path="/checkout"
        element={
          <ProtectedRoute>
            <MainLayout hideFooter>
              <CheckoutPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />

      {/* ─── Protected: Account ─── */}
      <Route
        path="/account"
        element={
          <ProtectedRoute>
            <MainLayout>
              <AccountPage />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/account/profile"
        element={
          <ProtectedRoute>
            <MainLayout>
              <AccountPage defaultTab="profile" />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/account/orders"
        element={
          <ProtectedRoute>
            <MainLayout>
              <AccountPage defaultTab="orders" />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/account/wishlist"
        element={
          <ProtectedRoute>
            <MainLayout>
              <AccountPage defaultTab="wishlist" />
            </MainLayout>
          </ProtectedRoute>
        }
      />

      {/* ─── Admin ─── */}
      <Route
        path="/admin"
        element={
          <AdminRoute>
            <MainLayout>
              <AdminDashboard />
            </MainLayout>
          </AdminRoute>
        }
      />
      <Route
        path="/admin/*"
        element={
          <AdminRoute>
            <MainLayout>
              <AdminDashboard />
            </MainLayout>
          </AdminRoute>
        }
      />

      {/* ─── 404 Fallback ─── */}
      <Route
        path="*"
        element={
          <MainLayout>
            <div className="d-flex flex-column align-items-center justify-content-center py-5" style={{ minHeight: '60vh' }}>
              <div style={{ fontSize: '6rem' }}>404</div>
              <h2 className="fw-bold section-heading">Page Not Found</h2>
              <p className="text-muted">The page you're looking for doesn't exist.</p>
              <a href="/" className="btn btn-primary mt-3" style={{ borderRadius: 999 }}>Go Home</a>
            </div>
          </MainLayout>
        }
      />
    </Routes>
  );
}

export default App;
