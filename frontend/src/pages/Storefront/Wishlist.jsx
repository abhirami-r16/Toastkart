
import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ShoppingCart,
  Heart,
  Trash2
} from 'lucide-react';

import { useStorefrontCart } from '../../context/StorefrontCartContext';
import { normalizeProductImage } from '../../utils/imageUtils';
import { getStorefrontBasePath } from '../../utils/storefrontRoutes';

export default function Wishlist() {
  const {
    wishlistItems,
    toggleWishlist,
    addToCart
  } = useStorefrontCart();

  const navigate = useNavigate();

  // Shared base path for Toastkart and custom storefront domains.
  const basePath = getStorefrontBasePath();

  return (
    <div className="storefront-container py-5 min-vh-100">

      {/* Page Header */}
      <div className="d-flex align-items-center mb-4">
        <button
          onClick={() => navigate(-1)}
          className="btn btn-link text-dark p-0 me-3 d-flex align-items-center justify-content-center"
        >
          <ArrowLeft size={28} />
        </button>

        <h1 className="fs-2 font-bold m-0">
          My Wishlist
        </h1>
      </div>

      {/* Wishlist Products */}
      {wishlistItems && wishlistItems.length > 0 ? (
        <div className="storefront-product-grid">

          {wishlistItems.map(product => (
            <div
              key={product.id}
              className="storefront-product-card position-relative"
            >

              {/* Product Link */}
              <Link
                to={{
                  pathname: `${basePath}/product/${product.id}`,
                  search: window.location.search
                }}
                className="text-decoration-none text-dark d-block"
              >

                {/* Product Image */}
                <div className="storefront-product-image-container position-relative">

                  {product.compare_price &&
                    Number(product.compare_price) >
                    Number(product.price) && (
                      <div className="storefront-discount-badge">
                        {Math.round(
                          (
                            (Number(product.compare_price) -
                              Number(product.price)) /
                            Number(product.compare_price)
                          ) * 100
                        )}% OFF
                      </div>
                    )}

                  <img
                    src={normalizeProductImage(
                      product.image || product.image_url,
                      product.name,
                      400
                    )}
                    alt={product.name}
                    className="storefront-product-image"
                    loading="lazy"
                    decoding="async"
                  />

                </div>

                {/* Product Details */}
                <div className="storefront-product-details pb-5">

                  <div className="storefront-product-title">
                    {product.name}
                  </div>

                  <div className="storefront-product-price-row">

                    {product.compare_price &&
                      Number(product.compare_price) >
                      Number(product.price) ? (
                        <>
                          <span className="storefront-product-price">
                            ₹{Number(product.price).toLocaleString('en-IN')}
                          </span>

                          <span className="storefront-product-original-price">
                            ₹{Number(product.compare_price).toLocaleString('en-IN')}
                          </span>
                        </>
                      ) : (
                        <span className="storefront-product-price">
                          ₹{Number(product.price).toLocaleString('en-IN')}
                        </span>
                      )}

                  </div>
                </div>

              </Link>

              {/* Remove from Wishlist */}
              <button
                type="button"
                className="btn position-absolute top-0 end-0 m-2 rounded-circle shadow-sm bg-white border"
                style={{
                  width: '32px',
                  height: '32px',
                  padding: '0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 2
                }}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  toggleWishlist(product);
                }}
                title="Remove from wishlist"
                aria-label={`Remove ${product.name} from wishlist`}
              >
                <Trash2 size={14} color="#ff4757" />
              </button>

              {/* Move to Cart */}
              <div
                className="position-absolute bottom-0 start-0 w-100 p-2"
                style={{ zIndex: 2 }}
              >
                <button
                  type="button"
                  className="btn w-100 fw-bold d-flex align-items-center justify-content-center gap-2"
                  style={{
                    backgroundColor: '#ff9f00',
                    color: '#fff',
                    border: 'none',
                    fontSize: '0.85rem',
                    padding: '8px'
                  }}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    addToCart(product, 1);
                  }}
                >
                  <ShoppingCart size={16} />
                  Move to Cart
                </button>
              </div>

            </div>
          ))}

        </div>
      ) : (

        /* Empty Wishlist */
        <div className="bg-white p-5 rounded shadow-sm border border-light text-center">

          <div className="mb-4 text-secondary">
            <Heart size={48} opacity={0.5} />
          </div>

          <h2 className="fs-4 fw-bold mb-3">
            Your wishlist is empty
          </h2>

          <p className="text-secondary mb-4">
            Save items that you like in your wishlist.
            Review them anytime and easily move them to the cart.
          </p>

          <Link
            to={{
              pathname: basePath,
              search: window.location.search
            }}
            className="btn btn-primary px-4 py-2"
          >
            Explore Products
          </Link>

        </div>
      )}

    </div>
  );
}
