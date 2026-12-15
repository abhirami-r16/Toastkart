import React, { Suspense } from 'react';
// import { Capacitor } from '@capacitor/core';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useParams,
} from 'react-router-dom';

import { AuthProvider, useAuth } from '../context/AuthContext';
import { StoreProvider } from '../context/StoreContext';
import { CartProvider } from '../context/CartContext';
import SubscriptionRequiredModal from '../components/SubscriptionRequiredModal';

const Home = React.lazy(() => import('../pages/Home'));
const Portfolio = React.lazy(() => import('../pages/Portfolio'));
const Login = React.lazy(() => import('../pages/Login'));
const Register = React.lazy(() => import('../pages/Register'));
const StoreOwnerDashboard = React.lazy(() => import('../pages/store-owner-dashboard'));
const CustomerDashboard = React.lazy(() => import('../pages/customer-dashboard'));
const AdminDashboard = React.lazy(() => import('../pages/admin-dashboard'));
const AdminLayout = React.lazy(() => import('../layouts/AdminLayout'));
const StoresPage = React.lazy(() => import('../pages/Stores'));
const CategoriesPage = React.lazy(() => import('../pages/Categories'));
const ProductsPage = React.lazy(() => import('../pages/Products'));
const ProductDetailPage = React.lazy(() => import('../pages/ProductDetail'));
const InventoryPage = React.lazy(() => import('../pages/Inventory'));
const CustomersPage = React.lazy(() => import('../pages/Customers'));
const CartPage = React.lazy(() => import('../pages/Cart'));
const OrdersPage = React.lazy(() => import('../pages/Orders'));
const SettingsPage = React.lazy(() => import('../pages/Settings'));

const StorefrontApp = React.lazy(() => import('../pages/Storefront/StorefrontApp'));
const PortfolioBuilder = React.lazy(() => import('../pages/PortfolioBuilder'));
const PortfolioView = React.lazy(() => import('../pages/PortfolioView'));
const WhatsappWidget = React.lazy(() => import('../components/WhatsappWidget'));
const PlanSelection = React.lazy(() => import('../pages/PlanSelection'));

const ProtectedOwnerRoute = ({ children }) => {
  const { user, loading, logout } = useAuth();

  if (loading) {
    return (
      <div className="d-flex align-items-center justify-content-center min-vh-100" style={{ background: '#040404', color: '#f6f1e4' }}>
        <div className="text-center">
          <div className="spinner-border text-warning" role="status" />
          <p className="mt-3">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const isPrivileged = Boolean(
    user?.subscription_bypass ||
    (user?.email && user.email.toLowerCase().trim() === 'emvithaofficial@gmail.com') ||
    user?.role === 'admin' ||
    user?.email === 'admin@gmail.com' ||
    user?.email === 'admin@toastkart.local'
  );

  const hasActiveSub = Boolean(
    isPrivileged ||
    user?.has_active_subscription ||
    user?.subscription_summary?.has_access ||
    user?.active_subscription ||
    user?.activeSubscription
  );

  if (!hasActiveSub) {
    return (
      <>
        {children}
        <SubscriptionRequiredModal
          subscriptionSummary={user?.subscription_summary}
          onLogout={async () => {
            await logout();
            window.location.href = '/login';
          }}
        />
      </>
    );
  }

  return children;
};

const StorefrontWrapper = () => {
  const { slug } = useParams();
  return <StorefrontApp subdomain={slug || 'demo'} />;
};

function AppRoutes() {
  // Detect Android app
  const isAndroidApp = typeof window !== 'undefined' && window?.Capacitor?.getPlatform?.() === 'android';

  // Clean up massive base64 images to prevent QuotaExceededError
  React.useEffect(() => {
    try {
      const saved = localStorage.getItem('aureum_owner_products');
      if (saved) {
        let products = JSON.parse(saved);
        let changed = false;
        products = products.map((p) => {
          if (p.image && typeof p.image === 'string' && p.image.startsWith('data:image/') && p.image.length > 50000) {
            changed = true;
            return { ...p, image: '' };
          }
          return p;
        });
        if (changed) {
          localStorage.setItem('aureum_owner_products', JSON.stringify(products));
        }
      }
    } catch (e) {
      console.error('Failed to clean up localStorage', e);
    }
  }, []);

  // Main application
  // AuthProvider must be ABOVE StoreProvider because
  // StoreContext uses useAuth().
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>

              {/* Storefront Pages explicitly placed OUTSIDE StoreProvider to prevent duplicate stores request */}
              <Route
                path="/store/:slug/*"
                element={<StorefrontWrapper />}
              />
              <Route
                path="/storefront/*"
                element={<StorefrontWrapper />}
              />
              <Route path="*" element={
                <StoreProvider>
                  <CartProvider>
                    <Suspense fallback={<div className="d-flex justify-content-center align-items-center vh-100"><div className="spinner-border text-primary"></div></div>}>
                      <Routes>

                      {/* Portal Landing Page */}
              <Route
                path="/"
                element={
                  isAndroidApp ? (
                    <Navigate to="/login" replace />
                  ) : (
                    <Home />
                  )
                }
              />

              <Route path="/portfolio" element={<Portfolio />} />

              <Route path="/portal" element={<Home />} />

              <Route path="/landing" element={<Home />} />

              {/* Storefront Pages moved above StoreProvider */}

              {/* Portfolio Pages */}
              <Route
                path="/portfolio-builder"
                element={<PortfolioBuilder />}
              />

              <Route
                path="/portfolio/:slug"
                element={<PortfolioView />}
              />

              {/* Authentication Routes */}
              <Route
                path="/login"
                element={<Login />}
              />

              <Route
                path="/register"
                element={<Register />}
              />

              <Route
                path="/plans"
                element={<PlanSelection />}
              />

              {/* Dashboard Routes */}
              <Route
                path="/dashboard"
                element={<ProtectedOwnerRoute><StoreOwnerDashboard /></ProtectedOwnerRoute>}
              />

              <Route
                path="/owner"
                element={
                  <Navigate
                    to="/owner/dashboard"
                    replace
                  />
                }
              />

              <Route
                path="/owner/dashboard"
                element={<ProtectedOwnerRoute><StoreOwnerDashboard /></ProtectedOwnerRoute>}
              />

              <Route
                path="/owner/dashboard/*"
                element={<ProtectedOwnerRoute><StoreOwnerDashboard /></ProtectedOwnerRoute>}
              />

              <Route
                path="/store-owner"
                element={<ProtectedOwnerRoute><StoreOwnerDashboard /></ProtectedOwnerRoute>}
              />

              <Route
                path="/store-owner-dashboard"
                element={<ProtectedOwnerRoute><StoreOwnerDashboard /></ProtectedOwnerRoute>}
              />

              <Route
                path="/merchant/dashboard"
                element={<ProtectedOwnerRoute><StoreOwnerDashboard /></ProtectedOwnerRoute>}
              />

              <Route
                path="/admin/dashboard"
                element={<AdminDashboard />}
              />

              <Route
                path="/customer-dashboard"
                element={<CustomerDashboard />}
              />

              <Route
                path="/customer/dashboard"
                element={<CustomerDashboard />}
              />

              {/* Merchant Admin Sub-pages */}
              <Route element={<ProtectedOwnerRoute><AdminLayout /></ProtectedOwnerRoute>}>

                <Route
                  path="/stores"
                  element={<StoresPage />}
                />

                <Route
                  path="/owner/stores"
                  element={<StoresPage />}
                />

                <Route
                  path="/categories"
                  element={<CategoriesPage />}
                />

                <Route
                  path="/products"
                  element={<ProductsPage />}
                />

                <Route
                  path="/products/:id"
                  element={<ProductDetailPage />}
                />

                <Route
                  path="/inventory"
                  element={<InventoryPage />}
                />

                <Route
                  path="/customers"
                  element={<CustomersPage />}
                />

                <Route
                  path="/cart"
                  element={<CartPage />}
                />

                <Route
                  path="/orders"
                  element={<OrdersPage />}
                />

                <Route
                  path="/settings"
                  element={<SettingsPage />}
                />

              </Route>

              {/* Fallback */}
              <Route
                path="*"
                element={<Navigate to="/" replace />}
              />

                      </Routes>
                    </Suspense>
                  </CartProvider>
                </StoreProvider>
              } />
            </Routes>
        </AuthProvider>

      <React.Suspense fallback={null}>
        <WhatsappWidget />
      </React.Suspense>

    </BrowserRouter>
  );
}

export default AppRoutes;