
import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Heart,
  ArrowLeft,
  Zap,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

import { useStorefrontCart } from '../../context/StorefrontCartContext';
import { useStorefrontAuth } from '../../context/StorefrontAuthContext';
import { normalizeProductImage } from '../../utils/imageUtils';
import { resolveStoreTheme } from '../../utils/themeResolver';
import { getStorefrontBasePath } from '../../utils/storefrontRoutes';

export default function ProductDetail({ storeData, products = [] }) {
  const { id } = useParams();
  const navigate = useNavigate();

  const { addToCart, toggleWishlist, isInWishlist } = useStorefrontCart();
  const { requireAuth } = useStorefrontAuth();

  const theme = resolveStoreTheme(storeData);
  const isCoconutTheme = theme === 'theme-coconut';

  // Shared storefront path for Toastkart and custom domains.
  const basePath = getStorefrontBasePath();

  const [quantity, setQuantity] = useState(1);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [activeImage, setActiveImage] = useState('');
  const [isFading, setIsFading] = useState(false);

  const product = products.find(
    p =>
      String(p.id) === String(id) ||
      String(p.backend_id) === String(id) ||
      String(p.slug) === String(id)
  );

  const categoryName =
    product && typeof product.category === 'object'
      ? product.category.name
      : product?.category;

  const inWishlist = product ? isInWishlist(product.id) : false;

  // Product sizes
  const productSizes = product?.size
    ? String(product.size)
        .toUpperCase()
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)
    : [];

  const displaySizes = productSizes;

  // Product colors
  const productColors = product?.color
    ? String(product.color)
        .split(',')
        .map(c => c.trim())
        .filter(Boolean)
    : [];

  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  // Set default size
  React.useEffect(() => {
    if (productSizes.length > 0 && !selectedSize) {
      setSelectedSize(productSizes[0]);
    }
  }, [productSizes, selectedSize]);

  // Parse and prepare product images
  const parsedImages = React.useMemo(() => {
    if (!product) return [];

    let imgs = [];

    if (typeof product.images === 'string') {
      try {
        imgs = JSON.parse(product.images);
      } catch (e) {
        imgs = [];
      }
    } else if (Array.isArray(product.images)) {
      imgs = product.images;
    }

    let normalizedImgs = imgs.map(img =>
      typeof img === 'string'
        ? { url: img, color: '' }
        : img
    );

    const colors = product.color
      ? String(product.color)
          .split(',')
          .map(c => c.trim())
          .filter(Boolean)
      : [];

    if (colors.length > 0) {
      const finalImgs = [];

      colors.forEach(color => {
        const specificImg = normalizedImgs.find(
          img =>
            img.color &&
            img.color.toLowerCase() === color.toLowerCase()
        );

        if (specificImg) {
          finalImgs.push(specificImg);
        } else {
          const baseImgUrl =
            normalizedImgs.length > 0
              ? normalizedImgs[0].url
              : product.image || product.image_url;

          finalImgs.push({
            url: baseImgUrl,
            color
          });
        }
      });

      // Add any uncolored images
      normalizedImgs.forEach(img => {
        if (
          !img.color &&
          !finalImgs.some(f => f.url === img.url)
        ) {
          finalImgs.push(img);
        }
      });

      return finalImgs;
    }

    if (normalizedImgs.length === 0) {
      return [
        {
          url: product.image || product.image_url,
          color: ''
        }
      ];
    }

    // Ensure the primary image is always included first
    const primaryUrl = product.image || product.image_url;

    if (
      primaryUrl &&
      !normalizedImgs.some(img => img.url === primaryUrl)
    ) {
      normalizedImgs.unshift({
        url: primaryUrl,
        color: ''
      });
    }

    return normalizedImgs;
  }, [
    product?.images,
    product?.color,
    product?.image,
    product?.image_url
  ]);

  // Change product image
  const changeImageWithFade = (newUrl, newColorObj) => {
    if (
      normalizeProductImage(newUrl, product.name) === activeImage
    ) {
      return;
    }

    setIsFading(true);

    setTimeout(() => {
      setActiveImage(
        normalizeProductImage(newUrl, product.name)
      );

      if (newColorObj) {
        const match = productColors.find(
          c =>
            c.toLowerCase().trim() ===
            newColorObj.toLowerCase().trim()
        );

        if (match) {
          setSelectedColor(match);
        }
      }

      setIsFading(false);
    }, 150);
  };

  // Set initial product image
  React.useEffect(() => {
    if (product) {
      setActiveImage(
        normalizeProductImage(
          parsedImages[0]?.url ||
            product.image ||
            product.image_url,
          product.name
        )
      );
    }
  }, [
    product?.id,
    parsedImages,
    product?.image,
    product?.image_url,
    product?.name
  ]);

  // Set default color and sync image
  React.useEffect(() => {
    if (productColors.length > 0 && !selectedColor) {
      setSelectedColor(productColors[0]);
    }

    if (product && selectedColor && parsedImages.length > 0) {
      const match = parsedImages.find(
        img =>
          img.color &&
          img.color.toLowerCase().trim() ===
            selectedColor.toLowerCase().trim()
      );

      if (match) {
        setActiveImage(
          normalizeProductImage(match.url, product.name)
        );
      }
    }
  }, [
    productColors,
    selectedColor,
    parsedImages,
    product?.name
  ]);

  // Add to cart
  const handleAddToCart = () => {
    if (!product) return;

    addToCart(
      { ...product, selectedSize, selectedColor },
      quantity
    );
  };

  // Buy now
  const handleBuyNow = () => {
    if (!product) return;

    addToCart(
      { ...product, selectedSize, selectedColor },
      quantity
    );

    navigate(`${basePath}/checkout`);
  };

  // Next image
  const handleNextImage = () => {
    if (parsedImages.length <= 1) return;

    const currentIndex = parsedImages.findIndex(
      img =>
        normalizeProductImage(img.url, product.name) ===
        activeImage
    );

    const nextIndex =
      (currentIndex + 1) % parsedImages.length;

    const nextImg = parsedImages[nextIndex];

    changeImageWithFade(nextImg.url, nextImg.color);
  };

  // Previous image
  const handlePrevImage = () => {
    if (parsedImages.length <= 1) return;

    const currentIndex = parsedImages.findIndex(
      img =>
        normalizeProductImage(img.url, product.name) ===
        activeImage
    );

    const prevIndex =
      (currentIndex - 1 + parsedImages.length) %
      parsedImages.length;

    const prevImg = parsedImages[prevIndex];

    changeImageWithFade(prevImg.url, prevImg.color);
  };

  // Product not found
  if (!product) {
    return (
      <div className="storefront-container py-5 text-center">
        <h2 className="fs-3 font-bold mb-3">
          Product not found
        </h2>

        <button
          className="btn btn-outline-secondary mt-3"
          onClick={() => navigate(-1)}
        >
          Back to Store
        </button>
      </div>
    );
  }

  return (
    <div className="storefront-container py-5 px-3 px-md-4">

      {/* Back to Store */}
      <button
        className="btn btn-link text-decoration-none text-secondary mb-4 d-flex align-items-center gap-2 p-0"
        onClick={() => navigate(-1)}
      >
        <ArrowLeft size={16} />
        Back to Store
      </button>

      <div className="row g-5">

        {/* Product Images */}
        <div className="col-md-6">
          <div className="product-image-container p-4 bg-white rounded-3 shadow-sm border border-light text-center h-100 d-flex flex-column align-items-center justify-content-center position-relative">

            {parsedImages.length > 1 && (
              <button
                className="btn position-absolute start-0 top-50 translate-middle-y m-2 rounded-circle shadow-sm bg-white"
                style={{
                  width: '40px',
                  height: '40px',
                  padding: '0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 10,
                  color: '#333'
                }}
                onClick={handlePrevImage}
              >
                <ChevronLeft size={20} />
              </button>
            )}

            <img
              src={activeImage}
              alt={product.name}
              className="img-fluid rounded"
              fetchPriority="high"
              decoding="async"
              style={{
                maxHeight: '400px',
                objectFit: 'contain',
                transition: 'all 0.15s ease-in-out',
                opacity: isFading ? 0 : 1,
                transform: isFading
                  ? 'scale(0.98)'
                  : 'scale(1)'
              }}
            />

            {parsedImages.length > 1 && (
              <button
                className="btn position-absolute end-0 top-50 translate-middle-y m-2 rounded-circle shadow-sm bg-white"
                style={{
                  width: '40px',
                  height: '40px',
                  padding: '0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 10,
                  color: '#333'
                }}
                onClick={handleNextImage}
              >
                <ChevronRight size={20} />
              </button>
            )}

            {/* Image thumbnails */}
            {parsedImages.length > 0 && (
              <div className="d-flex flex-wrap gap-2 mt-4 justify-content-center w-100">
                {parsedImages.map((img, idx) => {
                  const imgUrl = normalizeProductImage(
                    img.url,
                    product.name
                  );

                  return (
                    <div
                      key={idx}
                      className={`border rounded p-1 ${
                        activeImage === imgUrl
                          ? 'border-primary shadow-sm'
                          : 'border-light opacity-75'
                      }`}
                      style={{
                        width: '60px',
                        height: '60px',
                        cursor: 'pointer',
                        transition: 'all 0.2s'
                      }}
                      onClick={() =>
                        changeImageWithFade(img.url, img.color)
                      }
                    >
                      <img
                        src={imgUrl}
                        alt="Thumbnail"
                        className="w-100 h-100 rounded"
                        loading="lazy"
                        decoding="async"
                        style={{ objectFit: 'cover' }}
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {/* Wishlist */}
            <button
              className="btn position-absolute top-0 end-0 m-3 rounded-circle shadow-sm bg-white"
              style={{
                width: '40px',
                height: '40px',
                padding: '0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: inWishlist ? '#ff4757' : '#ced4da',
                zIndex: 10
              }}
              onClick={() => toggleWishlist(product)}
            >
              <Heart
                size={20}
                fill={inWishlist ? '#ff4757' : 'none'}
              />
            </button>

          </div>
        </div>

        {/* Product Information */}
        <div className="col-md-6">
          <div className="product-info-details">

            {categoryName && (
              <span className="text-uppercase text-muted fs-8 fw-bold mb-2 d-block tracking-wider">
                {categoryName}
              </span>
            )}

            <h1 className="fs-2 fs-md-1 fw-bold mb-3 lh-sm">
              {product.name}
            </h1>

            {/* Product Price */}
            <div className="d-flex align-items-baseline flex-wrap gap-2 mb-4">
              {(() => {
                const parsePrice = val => {
                  if (
                    val === null ||
                    val === undefined ||
                    val === ''
                  ) {
                    return 0;
                  }

                  if (typeof val === 'number') {
                    return val;
                  }

                  const parsed = parseFloat(
                    String(val).replace(/[^0-9.]/g, '')
                  );

                  return isNaN(parsed) ? 0 : parsed;
                };

                const pPrice = parsePrice(product.price);
                const pCompare = parsePrice(product.compare_price);

                return pCompare > pPrice && pPrice > 0 ? (
                  <>
                    <span className="fs-4 text-muted text-decoration-line-through">
                      ₹{pCompare.toLocaleString('en-IN')}
                    </span>

                    <span className="fs-2 fw-bold text-dark">
                      ₹{pPrice.toLocaleString('en-IN')}
                    </span>

                    <span
                      className="fs-5 fw-bold ms-auto ms-sm-0"
                      style={{ color: '#388e3c' }}
                    >
                      — {Math.round(
                        ((pCompare - pPrice) / pCompare) * 100
                      )}% OFF
                    </span>
                  </>
                ) : (
                  <span className="fs-2 fw-bold text-dark">
                    ₹{pPrice.toLocaleString('en-IN')}
                  </span>
                );
              })()}
            </div>

            {/* Piece per Carton - Coconut Products */}
            {(() => {
              const isCoconut = (() => {
                const cName = String(
                  categoryName || ''
                ).toLowerCase();

                const sCat = String(
                  storeData?.category || ''
                ).toLowerCase();

                const pCat = String(
                  product?.category?.name ||
                  product?.category ||
                  ''
                ).toLowerCase();

                return (
                  cName.includes('coconut') ||
                  sCat.includes('coconut') ||
                  pCat.includes('coconut')
                );
              })();

              const ppcVal = product?.piece_per_carton
                ? Number(product.piece_per_carton)
                : 0;

              if (
                !isCoconut ||
                isNaN(ppcVal) ||
                ppcVal <= 0
              ) {
                return null;
              }

              return (
                <div
                  className="piece-per-carton-detail mb-4 py-2 px-3 rounded-2 d-inline-block"
                  style={{
                    backgroundColor: '#f4fbf7',
                    border: '1px solid #d1eedc'
                  }}
                >
                  <span
                    className="fs-6 fw-bold"
                    style={{ color: '#14271C' }}
                  >
                    Piece per Carton:{' '}
                    <span className="fw-semibold">
                      {ppcVal}
                    </span>
                  </span>
                </div>
              );
            })()}

            {/* Product Description */}
            <div className="mb-4">
              <h6
                className="fw-bold mb-2 text-uppercase"
                style={{ letterSpacing: '0.5px' }}
              >
                Product Details
              </h6>

              {product.description ? (
                <div
                  className="text-secondary fs-6 lh-base product-description"
                  style={{ whiteSpace: 'pre-wrap' }}
                  dangerouslySetInnerHTML={{
                    __html:
                      product.description.includes('<p>') ||
                      product.description.includes('<ul>') ||
                      product.description.includes('<br>')
                        ? product.description
                        : product.description
                            .replace(/</g, '&lt;')
                            .replace(/>/g, '&gt;')
                  }}
                />
              ) : (
                <div className="text-secondary fs-6 fst-italic">
                  No product details provided.
                </div>
              )}
            </div>

            {/* Quantity or Size */}
            {isCoconutTheme ? (
              <div className="mb-4">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span
                    className="fw-bold fs-6"
                    style={{ color: '#14271C' }}
                  >
                    Quantity
                  </span>

                  {product.size && (
                    <span
                      className="badge rounded-pill bg-white text-secondary border px-3 py-1 fw-semibold fs-7"
                      style={{
                        borderColor: 'rgba(20, 39, 28, 0.2)'
                      }}
                    >
                      Pack: {product.size}
                    </span>
                  )}
                </div>

                <div className="d-flex align-items-center gap-3">
                  <div
                    className="d-inline-flex align-items-center bg-light border rounded-pill px-2 py-1"
                    style={{
                      borderColor: 'rgba(20, 39, 28, 0.25)'
                    }}
                  >
                    <button
                      type="button"
                      className="btn btn-sm btn-link text-dark text-decoration-none p-0 d-flex align-items-center justify-content-center"
                      style={{
                        width: '38px',
                        height: '38px',
                        fontSize: '1.25rem',
                        fontWeight: 'bold'
                      }}
                      onClick={() =>
                        setQuantity(prev => Math.max(1, prev - 1))
                      }
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>

                    <span
                      className="px-3 fw-bold fs-6 text-center"
                      style={{
                        minWidth: '45px',
                        color: '#14271C'
                      }}
                    >
                      {quantity}
                    </span>

                    <button
                      type="button"
                      className="btn btn-sm btn-link text-dark text-decoration-none p-0 d-flex align-items-center justify-content-center"
                      style={{
                        width: '38px',
                        height: '38px',
                        fontSize: '1.25rem',
                        fontWeight: 'bold'
                      }}
                      onClick={() =>
                        setQuantity(prev => prev + 1)
                      }
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mb-4">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="fw-bold fs-6">
                    Select Size
                  </span>

                  <span className="text-primary fs-8 cursor-pointer text-decoration-underline">
                    Size Guide
                  </span>
                </div>

                <div className="d-flex flex-wrap gap-2">
                  {displaySizes.map((sz, idx) => {
                    const isAvailable = productSizes.includes(sz);
                    const isSelected = selectedSize === sz;

                    return (
                      <button
                        key={idx}
                        className={`btn border fw-bold d-flex align-items-center justify-content-center px-3 ${
                          isSelected
                            ? 'border-dark bg-dark text-white'
                            : 'bg-white text-dark'
                        } ${
                          !isAvailable
                            ? 'opacity-50 text-decoration-line-through'
                            : ''
                        }`}
                        style={{
                          minWidth: '48px',
                          height: '48px',
                          borderRadius: '8px'
                        }}
                        disabled={!isAvailable}
                        onClick={() => setSelectedSize(sz)}
                        title={
                          !isAvailable
                            ? 'Out of stock'
                            : 'In stock'
                        }
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Colors */}
            {productColors.length > 0 && (
              <div className="mb-4">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="fw-bold fs-6">
                    Select Color
                  </span>
                </div>

                <div className="d-flex flex-wrap gap-2">
                  {productColors.map((color, idx) => {
                    const isSelected = selectedColor === color;

                    return (
                      <button
                        key={idx}
                        className={`btn border fw-semibold d-flex align-items-center justify-content-center px-4 py-1 text-capitalize ${
                          isSelected
                            ? 'border-dark bg-dark text-white'
                            : 'bg-white text-dark'
                        }`}
                        style={{ borderRadius: '8px' }}
                        onClick={() => setSelectedColor(color)}
                      >
                        {color}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Add to Cart and Buy Now */}
            <div className="d-flex flex-column gap-3 mb-5">
              <div className="d-flex flex-column flex-sm-row gap-3">

                <button
                  className="btn btn-lg fw-bold d-flex align-items-center justify-content-center gap-2 flex-grow-1 py-3"
                  style={{
                    backgroundColor: '#ff9f00',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '8px'
                  }}
                  onClick={handleAddToCart}
                >
                  <ShoppingCart size={20} />
                  Add to Cart
                </button>

                <button
                  className="btn btn-lg fw-bold d-flex align-items-center justify-content-center gap-2 flex-grow-1 py-3"
                  style={{
                    backgroundColor: '#fb641b',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '8px'
                  }}
                  onClick={handleBuyNow}
                >
                  <Zap size={20} />
                  Buy Now
                </button>

              </div>

              {/* WhatsApp Order */}
              <button
                className="btn btn-lg fw-bold d-flex align-items-center justify-content-center gap-2 w-100 py-3"
                style={{
                  backgroundColor: '#25D366',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '8px'
                }}
                onClick={() => {
                  const price = Number(product.price);

                  const sizeStr = selectedSize
                    ? ` (Size: ${selectedSize})`
                    : '';

                  const colorStr = selectedColor
                    ? ` (Color: ${selectedColor})`
                    : '';

                  const text = encodeURIComponent(
                    `Hi, I would like to place an order for:\n- ${quantity}x ${product.name}${sizeStr}${colorStr}\nTotal: ₹${(price * quantity).toFixed(2)}`
                  );

                  const rawPhone = storeData?.phone || (
                    isCoconutTheme
                      ? '8289988076'
                      : '7356997225'
                  );

                  const digits = String(rawPhone).replace(
                    /[^0-9]/g,
                    ''
                  );

                  const waNumber =
                    digits.length === 10
                      ? `91${digits}`
                      : digits.startsWith('91')
                        ? digits
                        : `91${digits.slice(-10)}`;

                  window.open(
                    `https://wa.me/${waNumber}?text=${text}`,
                    '_blank'
                  );
                }}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                </svg>

                Order via WhatsApp
              </button>
            </div>

            {/* Availability and Brand */}
            <div className="border-top pt-4">
              <div className="d-flex flex-column gap-2 text-muted fs-7">

                <div className="d-flex gap-2">
                  <strong>Availability:</strong>

                  <span
                    className={
                      product.stock > 0 ||
                      product.stock_quantity > 0
                        ? 'text-success'
                        : 'text-danger'
                    }
                  >
                    {product.stock > 0 ||
                    product.stock_quantity > 0
                      ? 'In Stock'
                      : 'Out of Stock'}
                  </span>
                </div>

                {product.brand && (
                  <div className="d-flex gap-2">
                    <strong>Brand:</strong>
                    {product.brand}
                  </div>
                )}

              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
