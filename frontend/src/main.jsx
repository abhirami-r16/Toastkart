
import React, { Suspense } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { GoogleOAuthProvider } from "@react-oauth/google";
import "./index.css";

import { getStorefrontSubdomain } from "./utils/storefrontRoutes";

const subdomain = getStorefrontSubdomain();

const currentHost = window.location.hostname.toLowerCase();
const currentPath = window.location.pathname.toLowerCase();

// Detect Amiora storefront
const isAmioraSite =
  currentHost.includes("amiora") ||
  currentHost.includes("cocoa") ||
  currentPath.includes("/store/amiora") ||
  currentPath.includes("/store/cocoamiora") ||
  (subdomain &&
    (subdomain.includes("amiora") || subdomain.includes("cocoa")));

// Detect AN' NAFI storefront
const isNafiSite =
  currentHost.includes("annafibabyshop") ||
  currentPath.includes("/store/an-nafi") ||
  currentPath.includes("/store/nafi") ||
  (subdomain && subdomain.includes("nafi"));

// Update AN' NAFI favicon and page title
if (isNafiSite) {
  const icon = document.querySelector("link[rel*='icon']");
  if (icon) {
    icon.href = "/images/an-nafi-logo.png";
  }

  const dynFav = document.getElementById("dynamic-favicon");
  if (dynFav) {
    dynFav.href = "/images/an-nafi-logo.png";
  }

  const appleIcon = document.querySelector(
    "link[rel='apple-touch-icon']"
  );

  if (appleIcon) {
    appleIcon.href = "/images/an-nafi-logo.png";
  }

  document.title = "AN' NAFI Baby Shop";
}

// Update Amiora favicon and page title
if (isAmioraSite) {
  const icon = document.querySelector("link[rel*='icon']");
  if (icon) {
    icon.href = "/images/amiora-favicon.png";
  }

  const appleIcon = document.querySelector(
    "link[rel='apple-touch-icon']"
  );

  if (appleIcon) {
    appleIcon.href = "/images/amiora-favicon-badge.png";
  }

  document.title = "AMIORA";
}

const loadingFallback = (
  <div className="d-flex justify-content-center align-items-center vh-100">
    <div className="spinner-border text-primary"></div>
  </div>
);

if (subdomain) {
  // Storefront visitors do not load dashboard routes or AuthContext.
  const StorefrontApp = React.lazy(() =>
    import("./pages/Storefront/StorefrontApp")
  );

  ReactDOM.createRoot(document.getElementById("root")).render(
    <React.StrictMode>
      <BrowserRouter>
        <Suspense fallback={loadingFallback}>
          <StorefrontApp subdomain={subdomain} />
        </Suspense>
      </BrowserRouter>
    </React.StrictMode>
  );
} else {
  // Main Toastkart dashboard and portal.
  const AppRoutes = React.lazy(() =>
    import("./routes/AppRoutes")
  );

  ReactDOM.createRoot(document.getElementById("root")).render(
    <React.StrictMode>
      <GoogleOAuthProvider
        clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}
      >
        <Suspense fallback={loadingFallback}>
          <AppRoutes />
        </Suspense>
      </GoogleOAuthProvider>
    </React.StrictMode>
  );
}
