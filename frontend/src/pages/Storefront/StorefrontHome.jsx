import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ShoppingCart,
  Heart,
  Droplet,
  ShieldCheck,
  Leaf,
  Sparkles,
} from 'lucide-react';

import { useStorefrontCart } from '../../context/StorefrontCartContext';
import { useStorefrontAuth } from '../../context/StorefrontAuthContext';
import { resolveStoreTheme } from '../../utils/themeResolver';
import { normalizeProductImage } from '../../utils/imageUtils';
import { formatStoreCurrency } from '../../utils/currency';
import { getStorefrontBasePath } from '../../utils/storefrontRoutes';

const ThemeEflyerHero = React.lazy(() => import('../../components/themes/ThemeEflyerHero'));
const ThemeHexashopHero = React.lazy(() => import('../../components/themes/ThemeHexashopHero'));
const ThemeJewelryHero = React.lazy(() => import('../../components/themes/ThemeJewelryHero'));
const ThemeBeautyHero = React.lazy(() => import('../../components/themes/ThemeBeautyHero'));
const ThemeHomeHero = React.lazy(() => import('../../components/themes/ThemeHomeHero'));
const ThemeElectronicsHero = React.lazy(() => import('../../components/themes/ThemeElectronicsHero'));
const ThemeFootwearHero = React.lazy(() => import('../../components/themes/ThemeFootwearHero'));
const ThemeGroceryHero = React.lazy(() => import('../../components/themes/ThemeGroceryHero'));
const ThemeGiftHero = React.lazy(() => import('../../components/themes/ThemeGiftHero'));
const ThemePerfumeHero = React.lazy(() => import('../../components/themes/ThemePerfumeHero'));
const ThemeCoconutHero = React.lazy(() => import('../../components/themes/ThemeCoconutHero'));
const ThemeBabyHero = React.lazy(() => import('../../components/themes/ThemeBabyHero'));
const ThemeBabySections = React.lazy(() => import('../../components/themes/ThemeBabySections'));
const ThemeDefaultHero = React.lazy(() => import('../../components/themes/ThemeDefaultHero'));
const ThemeHomeFooter = React.lazy(() => import('../../components/themes/ThemeHomeFooter'));
const AIStoreRenderer = React.lazy(() => import('../../components/AIStoreRenderer'));

const NEWBORN_ITEMS = [
  'Bed',
  'Carry bag',
  'Motherbag',
  'Maternity pillow',
  'Feeding pillow',
  'Hooded towel',
  'Plain towel',
  'Dress',
  'Napkin',
  'Diaper',
  'Romber set',
];

export default function StorefrontHome({
  storeData,
  products,
  categories = [],
  loading,
}) {
  const { requireAuth } = useStorefrontAuth();
  const location = useLocation();

  const searchQuery =
    new URLSearchParams(location.search).get('search')?.toLowerCase() || '';

  const [eflyerSlide, setEflyerSlide] = useState(0);
  const [aranozSlide, setAranozSlide] = useState(0);
  const [jewelrySlide, setJewelrySlide] = useState(0);
  const [beautySlide, setBeautySlide] = useState(0);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [activeCoconutFilter, setActiveCoconutFilter] = useState('all');
  const [coconutQuantities, setCoconutQuantities] = useState({});
  const [selectedSubcategories, setSelectedSubcategories] = useState({});

  useEffect(() => {
    const handleSubcatSelect = (e) => {
      const { category, subcategory } = e.detail || {};

      if (category && subcategory) {
        setSelectedSubcategories((prev) => ({
          ...prev,
          [String(category).toLowerCase()]: subcategory,
        }));
      }
    };

    window.addEventListener('select-storefront-subcat', handleSubcatSelect);

    return () => {
      window.removeEventListener('select-storefront-subcat', handleSubcatSelect);
    };
  }, []);

  const theme = resolveStoreTheme(storeData);

  /*
   * Shared storefront base path.
   *
   * CocoAmiora:
   * /store/amiora
   *
   * AN' NAFI:
   * /store/an-nafi-baby-shop
   *
   * Normal Toastkart storefront:
   * /storefront
   *
   * Existing /store/:slug URLs are also preserved.
   */
  const basePath = getStorefrontBasePath();

  /*
   * Hero slider
   */
  useEffect(() => {
    const timer = setInterval(() => {
      if (theme === 'theme-eflyer') {
        setEflyerSlide((prev) => (prev + 1) % 3);
      } else if (theme === 'theme-home') {
        setAranozSlide((prev) => (prev + 1) % 3);
      } else if (theme === 'theme-jewelry') {
        setJewelrySlide((prev) => (prev + 1) % 6);
      } else if (theme === 'theme-beauty') {
        setBeautySlide((prev) => (prev + 1) % 6);
      }
    }, 10000);

    return () => clearInterval(timer);
  }, [theme]);

  /*
   * Filter products by search query
   */
  const filteredProducts = useMemo(() => {
    const productList = Array.isArray(products) ? products : [];

    if (!searchQuery) {
      return productList;
    }

    return productList.filter(
      (p) =>
        String(p.name || '').toLowerCase().includes(searchQuery) ||
        String(p.description || '').toLowerCase().includes(searchQuery)
    );
  }, [products, searchQuery]);

  /*
   * Get unique category names from products
   */
  const productCategories = [];

  filteredProducts.forEach((p) => {
    const pCat =
      p.category && typeof p.category === 'object'
        ? p.category.name || 'Uncategorized'
        : p.category || 'Uncategorized';

    if (
      !productCategories.some(
        (existing) =>
          String(existing).toLowerCase() === String(pCat).toLowerCase()
      )
    ) {
      productCategories.push(pCat);
    }
  });

  /*
   * Create combined category list
   */
  const categoriesToRender = [];

  /*
   * First add custom categories
   */
  if (categories && categories.length > 0) {
    categories.forEach((cat) => {
      categoriesToRender.push({
        id: cat.id,
        name: cat.name,
        description: cat.description || '',
        dropdown_items: cat.dropdown_items || [],
        slug:
          cat.slug ||
          String(cat.name || '')
            .toLowerCase()
            .replace(/[^a-z0-9]/g, ''),
        isCustom: true,
      });
    });
  }

  /*
   * Add categories found from products
   */
  productCategories.forEach((catName) => {
    if (
      !categoriesToRender.some(
        (c) =>
          String(c.name || '').toLowerCase() ===
            String(catName).toLowerCase() ||
          String(c.id) === String(catName)
      )
    ) {
      categoriesToRender.push({
        id: catName,
        name: catName,
        slug: String(catName)
          .toLowerCase()
          .replace(/[^a-z0-9]/g, ''),
        isCustom: false,
      });
    }
  });

  /*
   * Baby theme default categories
   */
  if (theme === 'theme-baby') {
    const babyDefaults = [
      { id: 40, name: 'Toys', slug: 'toys', isCustom: true },
      { id: 41, name: 'Newborn', slug: 'newborn', isCustom: true },
      { id: 42, name: 'Cosmetics', slug: 'cosmetics', isCustom: true },
    ];

    babyDefaults.forEach((def) => {
      if (
        !categoriesToRender.some(
          (c) =>
            String(c.slug || '').toLowerCase() === def.slug ||
            String(c.name || '').toLowerCase() === def.name.toLowerCase()
        )
      ) {
        categoriesToRender.push(def);
      }
    });
  }

  /*
   * Handle URL hash scrolling
   */
  useEffect(() => {
    if (window.location.hash) {
      const id = window.location.hash.replace('#', '');
      const element = document.getElementById(id);

      if (element) {
        setTimeout(() => {
          element.scrollIntoView({
            behavior: 'smooth',
          });
        }, 100);
      }
    }
  }, []);

  const {
    addToCart,
    toggleWishlist,
    isInWishlist,
  } = useStorefrontCart();

  /*
   * Get first available size
   */
  const getFirstAvailableSize = (product) => {
    if (!product.size) {
      return null;
    }

    const sizes = String(product.size)
      .toUpperCase()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    return sizes.length > 0 ? sizes[0] : null;
  };

  /*
   * Get first available color
   */
  const getFirstAvailableColor = (product) => {
    if (!product.color) {
      return null;
    }

    const colors = String(product.color)
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    return colors.length > 0 ? colors[0] : null;
  };

  /*
   * Parse price
   */
  const parsePrice = (val) => {
    if (val === null || val === undefined || val === '') {
      return 0;
    }

    const num = Number(String(val).replace(/[^0-9.]/g, ''));

    return isNaN(num) ? 0 : num;
  };

  /*
   * Product grid / horizontal product slider
   */
  const renderProductGrid = (items) => {
    const displayItems = items && items.length > 0 ? items : [];

    return displayItems.length > 0 ? (
      <div
        className="storefront-product-grid-wrapper"
        style={{
          overflow: 'visible',
        }}
      >
        <div
          className={
            (
              theme === 'theme-perfume' ||
              theme === 'theme-coconut' ||
              theme === 'theme-baby' ||
              displayItems.length >= 5
                ? 'storefront-product-slider'
                : 'storefront-product-grid'
            ) + (displayItems.length === 1 ? ' is-single-product' : '')
          }
        >
          {displayItems.map((product, idx) => (
            <div
              key={`${product.id}-${idx}`}
              className={`storefront-product-card position-relative ${
                theme === 'theme-home' ? 'storefront-home-theme-card' : ''
              } ${displayItems.length === 1 ? 'is-single-card' : ''}`}
            >
              {/* Product details link */}
              <Link
                to={`${basePath}/product/${product.id}`}
                className="text-decoration-none text-dark d-flex flex-column flex-grow-1"
              >
                <div className="storefront-product-image-container position-relative">
                  {product.compare_price &&
                    parsePrice(product.compare_price) >
                      parsePrice(product.price) && (
                      <div className="storefront-discount-badge">
                        {Math.round(
                          ((parsePrice(product.compare_price) -
                            parsePrice(product.price)) /
                            parsePrice(product.compare_price)) *
                            100
                        )}
                        % OFF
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

                <div className="storefront-product-details d-flex flex-column flex-grow-1">
                  {/* Coconut theme */}
                  {theme === 'theme-coconut' ? (
                    <div className="coconut-card-details d-flex flex-column flex-grow-1">
                      <div className="storefront-product-category text-uppercase">
                        🌿{' '}
                        {product.category?.name ||
                          product.category ||
                          '100% ORGANIC KERALA'}
                      </div>

                      <div className="storefront-product-title fw-bold">
                        {product.name}
                      </div>

                      <div className="storefront-product-price-row fw-bold d-flex align-items-baseline">
                        <span className="storefront-product-price">
                          {formatStoreCurrency(
                            product.price,
                            storeData?.currency
                          )}
                        </span>

                        {product.compare_price &&
                          parsePrice(product.compare_price) >
                            parsePrice(product.price) && (
                            <span className="storefront-product-original-price">
                              {formatStoreCurrency(
                                product.compare_price,
                                storeData?.currency
                              )}
                            </span>
                          )}
                      </div>

                      <div className="coconut-variants d-flex flex-wrap mt-auto">
                        {product.size ? (
                          String(product.size)
                            .split(',')
                            .map((sz, i) => (
                              <span
                                key={i}
                                className="coconut-variant-badge"
                              >
                                {sz.trim()}
                              </span>
                            ))
                        ) : (
                          <>
                            <span className="coconut-variant-badge">
                              Virgin Oils
                            </span>
                            <span className="coconut-variant-badge">
                              Zero Waste Bowls
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  ) : theme === 'theme-baby' ? (
                    /* Baby theme */
                    <div className="storefront-product-details d-flex flex-column flex-grow-1">
                      <span className="baby-card-category">
                        {product.category?.name ||
                          product.category ||
                          'BABY ESSENTIALS'}
                      </span>

                      <div className="storefront-product-title">
                        {product.name}
                      </div>

                      <div className="baby-product-rating">
                        <span className="baby-product-rating-stars">
                          ★★★★★
                        </span>

                        <span>
                          {product.rating ||
                            product.meesho_product?.rating ||
                            4.9}
                        </span>

                        <span className="baby-product-rating-count">
                          (Verified)
                        </span>
                      </div>

                      <div className="storefront-product-price-row">
                        <span className="storefront-product-price">
                          {formatStoreCurrency(
                            product.price,
                            storeData?.currency
                          )}
                        </span>

                        {product.compare_price &&
                          parsePrice(product.compare_price) >
                            parsePrice(product.price) && (
                            <span className="storefront-product-original-price">
                              {formatStoreCurrency(
                                product.compare_price,
                                storeData?.currency
                              )}
                            </span>
                          )}
                      </div>
                    </div>
                  ) : theme === 'theme-perfume' ? (
                    /* Perfume theme */
                    <div className="perfume-card-details d-flex flex-column flex-grow-1">
                      <div className="storefront-product-title text-uppercase fw-bold">
                        {product.name}
                      </div>

                      <div className="storefront-product-category text-uppercase text-muted">
                        {product.category?.name ||
                          product.category ||
                          'WOODY | ALLDAY | UNISEX'}
                      </div>

                      <div className="storefront-product-price-row fw-bold">
                        <span className="storefront-product-price">
                          {formatStoreCurrency(
                            product.price,
                            storeData?.currency
                          )}
                        </span>
                      </div>

                      <div className="perfume-variants d-flex gap-2 flex-wrap mt-auto">
                        {product.size ? (
                          String(product.size)
                            .split(',')
                            .map((sz, i) => (
                              <span
                                key={i}
                                className={`btn btn-outline-dark ${
                                  i === 0
                                    ? 'border-2 border-dark fw-bold'
                                    : ''
                                } btn-sm rounded-1 px-2 py-1`}
                                style={{ fontSize: '0.7rem' }}
                              >
                                {sz.trim()}
                              </span>
                            ))
                        ) : (
                          <span
                            className="btn btn-outline-dark border-2 border-dark btn-sm rounded-1 fw-bold px-2 py-1"
                            style={{ fontSize: '0.7rem' }}
                          >
                            100ml
                          </span>
                        )}

                        <span
                          className="btn btn-outline-dark btn-sm rounded-1 px-2 py-1 d-flex align-items-center gap-1"
                          style={{ fontSize: '0.7rem' }}
                        >
                          <i
                            className="bi bi-gift-fill"
                            style={{ fontSize: '0.7rem' }}
                          ></i>
                          Personalized
                        </span>
                      </div>
                    </div>
                  ) : (
                    /* Default and other themes */
                    <>
                      {theme === 'theme-jewelry' && (
                        <span className="storefront-product-category">
                          {product.category?.name ||
                            product.category ||
                            'Luxury'}
                        </span>
                      )}

                      <div className="storefront-product-title">
                        {product.name}
                      </div>

                      {theme === 'theme-home' && (
                        <div className="rating-stars">
                          ★★★★★{' '}
                          <span
                            className="text-muted"
                            style={{ fontSize: '11px' }}
                          >
                            (128)
                          </span>
                        </div>
                      )}

                      <div className="storefront-product-price-row">
                        {product.compare_price &&
                        parsePrice(product.compare_price) >
                          parsePrice(product.price) ? (
                          <>
                            <span className="storefront-product-price">
                              {formatStoreCurrency(
                                product.price,
                                storeData?.currency
                              )}
                            </span>

                            <span className="storefront-product-original-price">
                              {formatStoreCurrency(
                                product.compare_price,
                                storeData?.currency
                              )}
                            </span>
                          </>
                        ) : (
                          <span className="storefront-product-price">
                            {formatStoreCurrency(
                              product.price,
                              storeData?.currency
                            )}
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </Link>

              {/* Wishlist Button */}
              <button
                type="button"
                className="btn position-absolute top-0 end-0 m-2 rounded-circle shadow-sm bg-white"
                style={{
                  width: '32px',
                  height: '32px',
                  padding: '0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 2,
                }}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  toggleWishlist(product);
                }}
                aria-label="Add to wishlist"
              >
                <Heart
                  size={16}
                  fill={isInWishlist(product.id) ? '#ff4757' : 'none'}
                  color={isInWishlist(product.id) ? '#ff4757' : '#666666'}
                />
              </button>

              {/* Add to Cart Button */}
              {theme === 'theme-coconut' ? (
                <div className="coconut-cart-wrapper w-100 mt-auto">
                  <div className="coconut-qty-container d-flex align-items-center gap-2">
                    <div
                      className="coconut-qty-control d-flex align-items-center"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                    >
                      <button
                        type="button"
                        className="coconut-qty-btn"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();

                          setCoconutQuantities((prev) => ({
                            ...prev,
                            [product.id]: Math.max(
                              1,
                              (prev[product.id] || 1) - 1
                            ),
                          }));
                        }}
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>

                      <span className="coconut-qty-value">
                        {coconutQuantities[product.id] || 1}
                      </span>

                      <button
                        type="button"
                        className="coconut-qty-btn"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();

                          setCoconutQuantities((prev) => ({
                            ...prev,
                            [product.id]: (prev[product.id] || 1) + 1,
                          }));
                        }}
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      className="btn coconut-cart-btn flex-grow-1 rounded-pill fw-bold d-flex align-items-center justify-content-center"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();

                        const qty = coconutQuantities[product.id] || 1;

                        addToCart(
                          {
                            ...product,
                            selectedSize: getFirstAvailableSize(product),
                            selectedColor: getFirstAvailableColor(product),
                          },
                          qty
                        );
                      }}
                    >
                      <ShoppingCart size={13} strokeWidth={2.2} />
                      <span className="coconut-cart-btn-text ms-1">
                        Add to Cart
                      </span>
                    </button>
                  </div>
                </div>
              ) : theme === 'theme-baby' ? (
                <div className="baby-cart-wrapper w-100 mt-auto">
                  <button
                    type="button"
                    className="baby-cart-btn"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();

                      addToCart(
                        {
                          ...product,
                          selectedSize: getFirstAvailableSize(product),
                          selectedColor: getFirstAvailableColor(product),
                        },
                        1
                      );
                    }}
                  >
                    <ShoppingCart size={15} />
                    <span>Add to Cart</span>
                  </button>
                </div>
              ) : theme === 'theme-perfume' ? (
                <div className="perfume-cart-wrapper w-100 mt-auto">
                  <button
                    type="button"
                    className="btn btn-dark perfume-cart-btn w-100 rounded-pill fw-bold d-flex align-items-center justify-content-center"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();

                      addToCart(
                        {
                          ...product,
                          selectedSize: getFirstAvailableSize(product),
                          selectedColor: getFirstAvailableColor(product),
                        },
                        1
                      );
                    }}
                  >
                    <ShoppingCart size={13} strokeWidth={2.2} />
                    <span>Add to Cart</span>
                  </button>
                </div>
              ) : (
                <div
                  className={`add-to-cart-wrapper ${
                    theme !== 'theme-default'
                      ? 'theme-cart-wrapper'
                      : 'position-absolute bottom-0 start-0 w-100 p-2'
                  }`}
                  style={{
                    zIndex: 2,
                  }}
                >
                  <button
                    type="button"
                    className={`btn w-100 fw-bold d-flex align-items-center justify-content-center gap-2 add-to-cart-btn ${
                      theme !== 'theme-default' ? 'theme-cart-btn' : ''
                    } ${theme === 'theme-home' ? 'text-uppercase' : ''}`}
                    style={
                      theme === 'theme-home'
                        ? {
                            backgroundColor: '#e83e8c',
                            color: '#fff',
                            border: 'none',
                            fontSize: '0.85rem',
                            padding: '8px',
                          }
                        : theme !== 'theme-default'
                          ? {}
                          : {
                              backgroundColor: '#ff9f00',
                              color: '#fff',
                              border: 'none',
                              fontSize: '0.85rem',
                              padding: '8px',
                            }
                    }
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();

                      addToCart(
                        {
                          ...product,
                          selectedSize: getFirstAvailableSize(product),
                          selectedColor: getFirstAvailableColor(product),
                        },
                        1
                      );
                    }}
                  >
                    <ShoppingCart size={16} />
                    Add to Cart
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    ) : (
      <div className="storefront-empty-state">
        <p>No products found in this category.</p>
      </div>
    );
  };

  /*
   * AI Store configuration
   */
  const isAiPreview =
    new URLSearchParams(location.search).get('preview_ai') === 'true';

  const configId = new URLSearchParams(location.search).get('config_id');

  const aiConfigs =
    storeData?.ai_configurations || storeData?.aiConfigurations;

  const hasAiConfig = aiConfigs && aiConfigs.length > 0;

  let aiConfig = null;

  if (
    hasAiConfig &&
    (isAiPreview || aiConfigs[0].status === 'published')
  ) {
    const configObj = configId
      ? aiConfigs.find((c) => String(c.id) === String(configId)) ||
        aiConfigs[0]
      : aiConfigs[0];

    try {
      aiConfig =
        typeof configObj.configuration === 'string'
          ? JSON.parse(configObj.configuration)
          : configObj.configuration;
    } catch (e) {
      console.error('Failed to parse AI configuration', e);
    }
  }

  const aiStyleObj = useMemo(() => {
    if (!aiConfig) return {};

    return {
      '--theme-primary': aiConfig?.colors?.primary || '#1c2226',
      '--theme-secondary': aiConfig?.colors?.secondary || '#f1f2f4',
      '--theme-bg': aiConfig?.colors?.background || '#ffffff',
      '--theme-text': aiConfig?.colors?.text || '#202223',
      '--theme-accent': aiConfig?.colors?.accent || '#FF5722',
      '--theme-surface': aiConfig?.colors?.surface || '#ffffff',
      '--theme-btn-bg':
        aiConfig?.colors?.buttonBackground ||
        aiConfig?.colors?.primary ||
        '#1c2226',
      '--theme-btn-text': aiConfig?.colors?.buttonText || '#ffffff',
      '--theme-border': aiConfig?.colors?.border || '#e9ecef',
      '--theme-hover':
        aiConfig?.colors?.hover ||
        aiConfig?.colors?.secondary ||
        '#e63a61',
      '--theme-heading-font':
        aiConfig?.typography?.headingFont || 'Inter, sans-serif',
      '--theme-body-font':
        aiConfig?.typography?.bodyFont || 'Inter, sans-serif',
      '--theme-border-radius':
        aiConfig?.style?.borderRadius || '12px',
    };
  }, [aiConfig]);

  /*
   * AI hero renderer
   */
  const renderAiHero = () => {
    if (!aiConfig || !aiConfig.sections) return null;

    const heroSection = aiConfig.sections.find(
      (s) => s.type === 'hero'
    );

    if (!heroSection) return null;

    const hasImages =
      aiConfig?.style?.heroImages &&
      Array.isArray(aiConfig.style.heroImages) &&
      aiConfig.style.heroImages.length > 0;

    const imagesToRender = hasImages
      ? aiConfig.style.heroImages
      : aiConfig?.style?.heroImage
        ? [aiConfig.style.heroImage]
        : [];

    return (
      <div
        className="d-flex align-items-center justify-content-center text-center p-5 mb-5 position-relative overflow-hidden"
        style={{
          minHeight: '60vh',
          color: 'var(--theme-bg)',
          borderBottomLeftRadius: 'var(--theme-border-radius)',
          borderBottomRightRadius: 'var(--theme-border-radius)',
        }}
      >
        {imagesToRender.length > 0 ? (
          imagesToRender.map((img, i) => {
            const imageUrl = img.startsWith('http')
              ? img
              : `${
                  import.meta.env.VITE_API_BASE_URL?.replace('/api', '') ||
                  'http://localhost:8000'
                }${img}`;

            return (
              <div
                key={i}
                className="position-absolute w-100 h-100 top-0 start-0"
                style={{
                  backgroundImage: `url(${imageUrl})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  opacity: i === 0 ? 1 : 0,
                  zIndex: 0,
                }}
              />
            );
          })
        ) : (
          <div
            className="position-absolute w-100 h-100 top-0 start-0"
            style={{
              background:
                'linear-gradient(135deg, var(--theme-primary) 0%, var(--theme-secondary) 100%)',
              zIndex: 0,
            }}
          />
        )}

        <div
          className="position-absolute w-100 h-100 top-0 start-0"
          style={{
            background: 'rgba(0, 0, 0, 0.4)',
            zIndex: 1,
          }}
        ></div>

        <div
          className="ai-hero-text-container"
          style={{
            position: 'relative',
            maxWidth: 800,
            zIndex: 100,
          }}
        >
          <h1
            className="display-3 fw-bold mb-4"
            style={{
              color: '#ffffff',
              textShadow: '0 2px 10px rgba(0,0,0,0.8)',
            }}
          >
            {heroSection.title || storeData.name}
          </h1>

          <p
            className="lead mb-4"
            style={{
              color: '#ffffff',
              textShadow: '0 1px 5px rgba(0,0,0,0.8)',
            }}
          >
            {heroSection.subtitle || storeData.description}
          </p>

          <div className="d-flex gap-3 justify-content-center mt-4">
            <a
              href="#shop"
              className="btn btn-lg fw-bold px-5 py-3 shadow"
              style={{
                background: 'var(--theme-accent)',
                color: '#ffffff',
                borderRadius: 'var(--theme-border-radius)',
                border: 'none',
              }}
            >
              {heroSection.cta || 'Shop Now'}
            </a>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="storefront-home" style={aiStyleObj}>
      {aiConfig && (
        <style>{`
          .storefront-home, .storefront-body, .storefront-main-content {
            background-color: #ffffff !important;
            color: var(--theme-text) !important;
            font-family: var(--theme-body-font) !important;
          }

          .storefront-home h1, .storefront-home h2,
          .storefront-home h3, .storefront-home h4 {
            font-family: var(--theme-heading-font) !important;
          }

          .storefront-header, .eflyer-header, .hexashop-header {
            background-color: var(--theme-surface) !important;
            position: sticky !important;
            top: 0;
            z-index: 1000 !important;
          }

          .eflyer-header {
            position: relative !important;
          }

          .eflyer-banner-wrapper {
            background: none !important;
          }

          .eflyer-logo, .eflyer-action-btn,
          .eflyer-welcome-text, .eflyer-hamburger-icon {
            color: var(--theme-text) !important;
            background-color: transparent !important;
          }

          .eflyer-hamburger-icon {
            background-color: var(--theme-text) !important;
          }

          .card, .storefront-product-card {
            background-color: #ffffff !important;
            color: #2b2a29 !important;
            border-radius: var(--theme-border-radius) !important;
            ${
              aiConfig?.style?.cardStyle
                ? `box-shadow: ${aiConfig.style.cardStyle} !important; border: none !important;`
                : `border: 1px solid var(--theme-border) !important;`
            }
          }

          .storefront-product-card .storefront-product-title,
          .storefront-product-card .storefront-product-price {
            color: #2b2a29 !important;
          }

          .storefront-view-all-btn,
          .btn:not(.add-to-cart-btn),
          .btn-primary:not(.add-to-cart-btn) {
            background-color: var(--theme-btn-bg) !important;
            color: var(--theme-btn-text) !important;
            border-radius: var(--theme-border-radius) !important;
            border-color: var(--theme-btn-bg) !important;
          }

          .add-to-cart-btn {
            background-color: #e83e8c !important;
            color: #ffffff !important;
            border-color: #e83e8c !important;
          }

          .storefront-view-all-btn:hover,
          .btn:not(.add-to-cart-btn):hover,
          .btn-primary:not(.add-to-cart-btn):hover {
            background-color: var(--theme-hover) !important;
            border-color: var(--theme-hover) !important;
          }

          .add-to-cart-btn:hover {
            background-color: #d81b60 !important;
            border-color: #d81b60 !important;
          }
        `}</style>
      )}

      {/* Hero sections */}
      {!searchQuery && (
        <React.Suspense fallback={null}>
          {aiConfig ? (
            renderAiHero()
          ) : (
            <>
              {theme === 'theme-eflyer' && (
                <ThemeEflyerHero eflyerSlide={eflyerSlide} />
              )}

              {theme === 'theme-hexashop' && <ThemeHexashopHero />}

              {theme === 'theme-jewelry' && (
                <ThemeJewelryHero jewelrySlide={jewelrySlide} />
              )}

              {theme === 'theme-beauty' && (
                <ThemeBeautyHero beautySlide={beautySlide} />
              )}

              {theme === 'theme-home' && (
                <ThemeHomeHero aranozSlide={aranozSlide} />
              )}

              {theme === 'theme-electronics' && <ThemeElectronicsHero />}

              {theme === 'theme-footwear' && <ThemeFootwearHero />}

              {theme === 'theme-grocery' && <ThemeGroceryHero />}

              {theme === 'theme-gift' && <ThemeGiftHero />}

              {theme === 'theme-perfume' && <ThemePerfumeHero />}

              {theme === 'theme-coconut' && <ThemeCoconutHero />}

              {theme === 'theme-baby' && (
                <ThemeBabyHero
                  storeName={storeData?.name || 'Little Wonders'}
                />
              )}
            </>
          )}
        </React.Suspense>
      )}

      {/* Coconut category filter pills */}
      {theme === 'theme-coconut' &&
        !searchQuery &&
        filteredProducts.length > 0 &&
        categoriesToRender.length > 0 && (
          <div
            className="coconut-filter-container container text-center my-4"
            id="shop"
          >
            <div className="coconut-filter-pills d-flex flex-wrap justify-content-center gap-2">
              <button
                type="button"
                className={`coconut-filter-pill ${
                  activeCoconutFilter === 'all' ? 'active' : ''
                }`}
                onClick={() => setActiveCoconutFilter('all')}
              >
                All Products
              </button>

              {categoriesToRender.map((cat) => (
                <button
                  type="button"
                  key={cat.id || cat.name}
                  className={`coconut-filter-pill ${
                    activeCoconutFilter === cat.name ? 'active' : ''
                  }`}
                  onClick={() => {
                    setActiveCoconutFilter(cat.name);

                    const el = document.getElementById(cat.slug);

                    if (el) {
                      el.scrollIntoView({ behavior: 'smooth' });
                    }
                  }}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        )}

      {/* Search results */}
      {searchQuery ? (
        <div
          className="storefront-section scroll-mt"
          style={{ paddingTop: '250px' }}
        >
          {filteredProducts.length > 0 ? (
            renderProductGrid(filteredProducts)
          ) : (
            <div className="storefront-empty-state text-center py-5">
              <p>No products found matching your search.</p>
            </div>
          )}
        </div>
      ) : categoriesToRender.length > 0 ? (
        /* Category sections */
        categoriesToRender.map((cat) => {
          const catProducts = filteredProducts.filter((p) => {
            if (
              p.category_id &&
              cat.id &&
              String(p.category_id) === String(cat.id)
            ) {
              return true;
            }

            if (
              p.category &&
              typeof p.category === 'object' &&
              p.category.id &&
              cat.id &&
              String(p.category.id) === String(cat.id)
            ) {
              return true;
            }

            const pCat = String(
              (p.category && typeof p.category === 'object'
                ? p.category.name
                : p.category) || 'Uncategorized'
            ).toLowerCase();

            return (
              pCat === String(cat.id).toLowerCase() ||
              pCat === String(cat.name || '').toLowerCase() ||
              pCat === String(cat.slug || '').toLowerCase()
            );
          });

          if (
            catProducts.length === 0 &&
            !cat.isCustom &&
            theme !== 'theme-baby'
          ) {
            return null;
          }

          const sectionId = cat.slug;

          return (
            <div
              id={sectionId}
              key={cat.id || cat.name}
              className="storefront-section scroll-mt"
            >
              <div className="storefront-section-header align-items-end mb-4">
                <div>
                  {/* Coconut heading */}
                  {theme === 'theme-coconut' ? (
                    <div>
                      <h3 className="coconut-section-heading mb-0">
                        <span>DISCOVER </span>
                        <span className="coconut-highlight">
                          {cat.name}
                        </span>
                      </h3>
                    </div>
                  ) : theme === 'theme-baby' ? (
                    /* Baby category heading and subcategory filters */
                    <div>
                      <div
                        className="baby-section-title-tag"
                        style={{
                          color: '#B04764',
                          backgroundColor: '#FFF0F5',
                          border: '1px solid #FCD4E1',
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: '4px 14px',
                          borderRadius: '50px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          letterSpacing: '1.5px',
                          textTransform: 'uppercase',
                          marginBottom: '0.45rem',
                        }}
                      >
                        Little Wonders Collection
                      </div>

                      <h3
                        className="baby-section-title"
                        style={{
                          color: '#5B2636',
                          fontWeight: 800,
                          letterSpacing: '-0.5px',
                          margin: 0,
                        }}
                      >
                        {cat.name}
                      </h3>

                      {(() => {
                        let items = [];

                        if (
                          Array.isArray(cat.dropdown_items) &&
                          cat.dropdown_items.length > 0
                        ) {
                          items = cat.dropdown_items;
                        } else if (
                          typeof cat.dropdown_items === 'string' &&
                          cat.dropdown_items.trim()
                        ) {
                          try {
                            const parsed = JSON.parse(cat.dropdown_items);

                            if (
                              Array.isArray(parsed) &&
                              parsed.length > 0
                            ) {
                              items = parsed;
                            }
                          } catch (e) {
                            items = cat.dropdown_items
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean);
                          }
                        } else if (
                          String(cat.slug || '').toLowerCase() ===
                            'newborn' ||
                          String(cat.name || '').toLowerCase() === 'newborn'
                        ) {
                          items = NEWBORN_ITEMS;
                        }

                        if (!items || items.length === 0) {
                          return null;
                        }

                        const catKey = String(
                          cat.slug || cat.name || cat.id
                        ).toLowerCase();

                        const activeSubcat =
                          selectedSubcategories[catKey] ||
                          selectedSubcategories[
                            String(cat.name || '').toLowerCase()
                          ] ||
                          selectedSubcategories[
                            String(cat.slug || '').toLowerCase()
                          ] ||
                          null;

                        const setSubcat = (sub) => {
                          setSelectedSubcategories((prev) => ({
                            ...prev,
                            [catKey]: sub,
                            [String(cat.name || '').toLowerCase()]: sub,
                            [String(cat.slug || '').toLowerCase()]: sub,
                          }));
                        };

                        return (
                          <div className="d-flex flex-wrap gap-2 mt-3 baby-subcat-pills align-items-center">
                            <button
                              type="button"
                              onClick={() => setSubcat(null)}
                              className="btn btn-sm rounded-pill baby-subcat-pill"
                              style={{
                                backgroundColor: !activeSubcat
                                  ? '#D45D7E'
                                  : '#FFF0F5',
                                color: !activeSubcat
                                  ? '#FFFFFF'
                                  : '#8C3754',
                                border: `1px solid ${
                                  !activeSubcat
                                    ? '#D45D7E'
                                    : '#FCD4E1'
                                }`,
                                fontSize: '0.8rem',
                                fontWeight: !activeSubcat ? 700 : 500,
                                padding: '4px 14px',
                                letterSpacing: '0.2px',
                                cursor: 'pointer',
                                boxShadow: !activeSubcat
                                  ? '0 4px 10px rgba(212, 93, 126, 0.25)'
                                  : '0 2px 5px rgba(212, 93, 126, 0.06)',
                                transition: 'all 0.18s ease',
                              }}
                            >
                              All
                            </button>

                            {items.map((item) => {
                              const isSelected = activeSubcat === item;

                              return (
                                <button
                                  key={item}
                                  type="button"
                                  onClick={() =>
                                    setSubcat(isSelected ? null : item)
                                  }
                                  className={`btn btn-sm rounded-pill baby-subcat-pill ${
                                    isSelected ? 'active' : ''
                                  }`}
                                  style={{
                                    backgroundColor: isSelected
                                      ? '#D45D7E'
                                      : '#FFF0F5',
                                    color: isSelected
                                      ? '#FFFFFF'
                                      : '#8C3754',
                                    border: `1px solid ${
                                      isSelected
                                        ? '#D45D7E'
                                        : '#FCD4E1'
                                    }`,
                                    fontSize: '0.8rem',
                                    fontWeight: isSelected ? 700 : 500,
                                    padding: '4px 14px',
                                    letterSpacing: '0.2px',
                                    cursor: 'pointer',
                                    boxShadow: isSelected
                                      ? '0 4px 10px rgba(212, 93, 126, 0.25)'
                                      : '0 2px 5px rgba(212, 93, 126, 0.06)',
                                    transition: 'all 0.18s ease',
                                    transform: isSelected
                                      ? 'scale(1.05)'
                                      : 'none',
                                  }}
                                >
                                  {item}
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  ) : theme === 'theme-perfume' ? (
                    <h3
                      style={{
                        textTransform: 'uppercase',
                        letterSpacing: '1px',
                        fontSize: '2rem',
                      }}
                    >
                      <span style={{ fontWeight: 'bold' }}>
                        DISCOVER{' '}
                      </span>

                      <span
                        className="perfume-highlight"
                        style={{ fontWeight: 'bold' }}
                      >
                        {cat.name}
                      </span>
                    </h3>
                  ) : theme === 'theme-home' ? (
                    <div>
                      <div
                        className="text-uppercase text-muted fw-bold mb-1"
                        style={{
                          fontSize: '11px',
                          letterSpacing: '1px',
                        }}
                      >
                        Bestsellers
                      </div>

                      <h2
                        className="fw-bold m-0"
                        style={{ fontFamily: 'Georgia, serif' }}
                      >
                        Our Most Loved Furniture
                      </h2>
                    </div>
                  ) : (
                    <h3 className="mb-0">
                      {cat.isCustom
                        ? `Best of ${cat.name}`
                        : `Trending in ${cat.name}`}
                    </h3>
                  )}
                </div>

                <button
                  type="button"
                  className="storefront-view-all-btn"
                  onClick={() => {
                    const el = document.getElementById(sectionId);

                    if (el) {
                      el.scrollIntoView({ behavior: 'smooth' });
                    }
                  }}
                >
                  VIEW ALL
                </button>
              </div>

              {/* Products and subcategory filtering */}
              {(() => {
                const catKey = String(
                  cat.slug || cat.name || cat.id
                ).toLowerCase();

                const activeSubcat =
                  selectedSubcategories[catKey] ||
                  selectedSubcategories[
                    String(cat.name || '').toLowerCase()
                  ] ||
                  selectedSubcategories[
                    String(cat.slug || '').toLowerCase()
                  ] ||
                  null;

                const normalize = (str) =>
                  String(str || '')
                    .trim()
                    .toLowerCase()
                    .replace(/[^a-z0-9]/g, '');

                const displayedProducts = activeSubcat
                  ? catProducts.filter((p) => {
                      const pSub = String(p.subcategory || '')
                        .trim()
                        .toLowerCase();

                      const pName = String(p.name || '')
                        .trim()
                        .toLowerCase();

                      const pDesc = String(p.description || '')
                        .trim()
                        .toLowerCase();

                      const target = String(activeSubcat)
                        .trim()
                        .toLowerCase();

                      const normSub = normalize(pSub);
                      const normTarget = normalize(target);
                      const normName = normalize(pName);
                      const normDesc = normalize(pDesc);

                      // Direct or normalized subcategory match
                      if (
                        normSub &&
                        normTarget &&
                        (
                          normSub === normTarget ||
                          normSub.includes(normTarget) ||
                          normTarget.includes(normSub)
                        )
                      ) {
                        return true;
                      }

                      if (
                        pSub &&
                        (pSub.includes(target) || target.includes(pSub))
                      ) {
                        return true;
                      }

                      // Keyword matching
                      const targetWords = target
                        .split(/\s+/)
                        .filter((w) => w.length >= 3);

                      const hasWordMatch = targetWords.some((w) => {
                        const nw = normalize(w);

                        return (
                          (pSub && pSub.includes(w)) ||
                          (normSub && normSub.includes(nw)) ||
                          (pName && pName.includes(w)) ||
                          (normName && normName.includes(nw))
                        );
                      });

                      if (hasWordMatch) {
                        return true;
                      }

                      // Reverse subcategory word matching
                      if (pSub) {
                        const subWords = pSub
                          .split(/\s+/)
                          .filter((w) => w.length >= 3);

                        const hasReverseWordMatch = subWords.some((w) => {
                          const nw = normalize(w);

                          return (
                            target.includes(w) ||
                            normTarget.includes(nw)
                          );
                        });

                        if (hasReverseWordMatch) {
                          return true;
                        }
                      }

                      // Product name or description includes target
                      if (
                        normName.includes(normTarget) ||
                        normDesc.includes(normTarget)
                      ) {
                        return true;
                      }

                      return false;
                    })
                  : catProducts;

                if (displayedProducts.length > 0) {
                  return renderProductGrid(
                    displayedProducts.slice(0, 8)
                  );
                }

                return (
                  <div
                    className="text-center py-4 text-muted bg-white rounded-3 border p-4 my-2"
                    style={{
                      borderColor:
                        theme === 'theme-baby'
                          ? '#FCD4E1'
                          : 'rgba(20,39,28,0.1)',
                    }}
                  >
                    <p className="mb-0 fs-7">
                      {activeSubcat
                        ? `Products in ${cat.name} » "${activeSubcat}" will be available shortly.`
                        : 'Products in this collection will be available shortly.'}
                    </p>

                    {activeSubcat && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSubcategories((prev) => ({
                            ...prev,
                            [catKey]: null,
                            [String(cat.name || '').toLowerCase()]: null,
                            [String(cat.slug || '').toLowerCase()]: null,
                          }));
                        }}
                        className="btn btn-sm mt-2 rounded-pill"
                        style={{
                          backgroundColor: '#FFF0F5',
                          color: '#B04764',
                          border: '1px solid #FCD4E1',
                          fontWeight: 600,
                          fontSize: '0.8rem',
                        }}
                      >
                        Show All {cat.name}
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>
          );
        })
      ) : loading ? (
        <div
          className="storefront-loading-section"
          style={{
            padding: '60px 20px',
            textAlign: 'center',
          }}
        >
          <div
            className="spinner-border text-primary"
            role="status"
            style={{
              width: '2rem',
              height: '2rem',
            }}
          >
            <span className="visually-hidden">
              Loading products...
            </span>
          </div>

          <p className="mt-3 text-muted">Loading products...</p>
        </div>
      ) : (
        <div
          className="storefront-empty-state"
          style={{
            padding: '80px 20px',
            textAlign: 'center',
          }}
        >
          <div
            className="text-uppercase text-muted fw-bold mb-2"
            style={{
              fontSize: '11px',
              letterSpacing: '2px',
            }}
          >
            Welcome To Our Store
          </div>

          <h2
            className="fw-bold mb-3"
            style={{
              fontFamily: 'Georgia, serif',
              fontSize: '2.5rem',
              color: '#1a1a1a',
            }}
          >
            Discover {storeData?.name || 'Our Store'}
          </h2>

          <p
            className="text-muted"
            style={{
              fontSize: '1.1rem',
              maxWidth: '500px',
              margin: '0 auto',
              lineHeight: '1.6',
            }}
          >
            There are no products yet. We are currently curating our
            collection of beautiful, thoughtfully designed pieces.
            Please check back soon.
          </p>
        </div>
      )}

      {/* Footer sections for Nordic Theme */}
      {theme === 'theme-home' && !searchQuery && (
        <React.Suspense fallback={null}>
          <ThemeHomeFooter />
        </React.Suspense>
      )}

      {/* Baby Products Theme Dedicated Sections */}
      {theme === 'theme-baby' && !searchQuery && (
        <React.Suspense fallback={null}>
          <ThemeBabySections
            products={products}
            categories={categories}
            categoriesToRender={categoriesToRender}
            storeData={storeData}
            basePath={basePath}
            addToCart={addToCart}
            toggleWishlist={toggleWishlist}
            isInWishlist={isInWishlist}
            formatStoreCurrency={formatStoreCurrency}
            normalizeProductImage={normalizeProductImage}
            parsePrice={parsePrice}
            getFirstAvailableSize={getFirstAvailableSize}
            getFirstAvailableColor={getFirstAvailableColor}
          />
        </React.Suspense>
      )}

      {/* Video Section for Perfume Theme */}
      {theme === 'theme-perfume' && !searchQuery && (
        <div
          className="perfume-video-section"
          style={{
            marginTop: '6rem',
            position: 'relative',
            width: '100%',
            height: '70vh',
            minHeight: '500px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              overflow: 'hidden',
            }}
          >
            {isVideoPlaying ? (
              <iframe
                src="https://www.youtube.com/embed/jlsfs5jCB7k?autoplay=1&mute=1&loop=1&controls=0&showinfo=0&rel=0&playlist=jlsfs5jCB7k"
                style={{
                  width: '100vw',
                  height: '56.25vw',
                  minHeight: '100vh',
                  minWidth: '177.77vh',
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  border: 'none',
                }}
                allow="autoplay; encrypted-media"
                title="Clean Aesthetic Perfume Commercial"
              />
            ) : (
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  backgroundImage:
                    'url(https://img.youtube.com/vi/jlsfs5jCB7k/maxresdefault.jpg)',
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onClick={() => setIsVideoPlaying(true)}
              >
                <div
                  style={{
                    width: '80px',
                    height: '80px',
                    backgroundColor: 'rgba(0,0,0,0.6)',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <div
                    style={{
                      width: 0,
                      height: 0,
                      borderTop: '15px solid transparent',
                      borderBottom: '15px solid transparent',
                      borderLeft: '25px solid white',
                      marginLeft: '10px',
                    }}
                  ></div>
                </div>
              </div>
            )}
          </div>

          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0,0,0,0.4)',
              zIndex: 1,
              pointerEvents: 'none',
            }}
          ></div>

          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              zIndex: 2,
              textAlign: 'center',
              width: '100%',
              padding: '0 20px',
              pointerEvents: 'none',
            }}
          >
            <h2
              style={{
                color: 'white',
                fontSize: '3.5rem',
                fontFamily: 'var(--perfume-font-heading, sans-serif)',
                letterSpacing: '4px',
                textTransform: 'uppercase',
                textShadow:
                  '2px 4px 12px rgba(0,0,0,0.9), 0px 0px 4px rgba(255,255,255,0.5)',
                fontWeight: 'bold',
              }}
            >
              Discover Your Essence
            </h2>
          </div>
        </div>
      )}

      {/* About Section for Perfume Theme */}
      {theme === 'theme-perfume' && !searchQuery && (
        <div
          className="perfume-about-section container"
          style={{
            marginTop: '6rem',
            marginBottom: '4rem',
          }}
        >
          <div className="row align-items-center">
            <div className="col-lg-6 mb-4 mb-lg-0">
              <div
                style={{
                  borderRadius: '24px',
                  overflow: 'hidden',
                  height: '100%',
                  minHeight: '500px',
                  boxShadow: '0 10px 30px rgba(0,0,0,0.08)',
                }}
              >
                <img
                  src="https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=800&q=80"
                  alt="Craft Your Own Perfume"
                  loading="lazy"
                  decoding="async"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: 'block',
                    minHeight: '500px',
                  }}
                />
              </div>
            </div>

            <div className="col-lg-6 ps-lg-5">
              <h2
                style={{
                  fontSize: '3.5rem',
                  fontWeight: '700',
                  marginBottom: '1.5rem',
                  lineHeight: '1.1',
                  fontFamily: 'var(--perfume-font-heading, sans-serif)',
                  letterSpacing: '-0.5px',
                }}
              >
                <span style={{ color: '#ff7b00' }}>WHY WE DO,</span>{' '}
                <span style={{ color: '#000000' }}>
                  WHAT
                  <br />
                  WE DO
                </span>
              </h2>

              <p
                style={{
                  color: '#666',
                  fontSize: '1.1rem',
                  lineHeight: '1.8',
                  marginBottom: '2.5rem',
                  fontFamily: 'var(--perfume-font-body, sans-serif)',
                }}
              >
                Craft Your Own Perfume, CYOP is India's premier perfume
                bar known for{' '}
                <span style={{ color: '#ff7b00', fontWeight: '500' }}>
                  high-quality, long-lasting
                </span>{' '}
                fragrances with unparalleled expertise in the art and
                science of perfumery. CYOP perfumes, reformulated with{' '}
                <span style={{ color: '#ff7b00', fontWeight: '500' }}>
                  50% fragrance oil concentration
                </span>{' '}
                last longer in tropical weather conditions. Our experts
                can guide the customer to not just select the right
                perfume, but also provide them with the unique experience
                of mixing perfumes to create a{' '}
                <span style={{ color: '#ff7b00', fontWeight: '500' }}>
                  fully personalised olfactory experience.
                </span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Kerala Heritage Story & Trust Banner for Coconut Theme */}
      {theme === 'theme-coconut' && !searchQuery && (
        <div
          className="container"
          id="kerala-heritage"
          style={{
            marginTop: '5rem',
            marginBottom: '4rem',
          }}
        >
          <div className="coconut-heritage-section">
            <div className="row g-0 align-items-center">
              <div className="col-lg-6">
                <div className="coconut-heritage-img-wrapper">
                  <img
                    src="/images/coconut-story.jpg"
                    alt="Kerala Coconut Farmer & Heritage"
                    loading="lazy"
                    decoding="async"
                    className="coconut-heritage-img"
                  />
                </div>
              </div>

              <div className="col-lg-6">
                <div className="coconut-heritage-content">
                  <span className="coconut-section-badge">
                    🌴 LA EMVITHA – AMIORA
                  </span>

                  <h2 className="coconut-heritage-title">
                    Rooted in the Soil of God's Own Country
                  </h2>

                  <p className="coconut-heritage-text">
                    For generations, Kerala’s lush coastal climate and
                    mineral-rich backwater soils have cultivated India’s
                    most nourishing coconuts. LA EMVITHA brings you AMIORA
                    — 100% natural, hand-crafted coconut products directly
                    from Perumbavoor, Kerala to your doorstep, using
                    centuries-old traditional wood-pressed (Mara Chekku)
                    extraction to bring unadulterated purity from tree to
                    your home.
                  </p>

                  <div className="coconut-benefit-item">
                    <div className="coconut-benefit-icon">
                      <Droplet size={20} />
                    </div>

                    <div>
                      <h5
                        className="fw-bold mb-1"
                        style={{
                          color: '#1b4332',
                          fontSize: '1.05rem',
                        }}
                      >
                        Traditional Wood-Press Extraction
                      </h5>

                      <p
                        className="text-muted mb-0"
                        style={{ fontSize: '0.9rem' }}
                      >
                        Cold-pressed at room temperature to preserve
                        Lauric acid, natural vitamins, and delicate
                        tropical aromas.
                      </p>
                    </div>
                  </div>

                  <div className="coconut-benefit-item">
                    <div className="coconut-benefit-icon">
                      <ShieldCheck size={20} />
                    </div>

                    <div>
                      <h5
                        className="fw-bold mb-1"
                        style={{
                          color: '#1b4332',
                          fontSize: '1.05rem',
                        }}
                      >
                        Zero Chemical Refining or Sulfur
                      </h5>

                      <p
                        className="text-muted mb-0"
                        style={{ fontSize: '0.9rem' }}
                      >
                        Never bleached, deodorized, or adulterated with
                        liquid paraffin or artificial stabilizers.
                      </p>
                    </div>
                  </div>

                  <div className="coconut-benefit-item">
                    <div className="coconut-benefit-icon">
                      <Leaf size={20} />
                    </div>

                    <div>
                      <h5
                        className="fw-bold mb-1"
                        style={{
                          color: '#1b4332',
                          fontSize: '1.05rem',
                        }}
                      >
                        Zero-Waste Sustainable Ecosystem
                      </h5>

                      <p
                        className="text-muted mb-0"
                        style={{ fontSize: '0.9rem' }}
                      >
                        From cold-pressed virgin oil and fresh coconut
                        milk to desiccated coconut powder, every part is
                        lovingly prepared with purity.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Four trust cards */}
          <div className="coconut-trust-banner">
            <div className="row g-4">
              <div className="col-6 col-md-3">
                <div className="coconut-trust-card">
                  <div className="coconut-trust-icon">
                    <Droplet size={26} />
                  </div>

                  <h4 className="coconut-trust-title">
                    100% Cold-Pressed
                  </h4>

                  <p className="coconut-trust-desc">
                    Single-origin wood-pressed extraction preserving
                    all micro-nutrients.
                  </p>
                </div>
              </div>

              <div className="col-6 col-md-3">
                <div className="coconut-trust-card">
                  <div className="coconut-trust-icon">
                    <ShieldCheck size={26} />
                  </div>

                  <h4 className="coconut-trust-title">
                    100% Chemical-Free
                  </h4>

                  <p className="coconut-trust-desc">
                    Pure unrefined coconut harvest with zero additives
                    or preservatives.
                  </p>
                </div>
              </div>

              <div className="col-6 col-md-3">
                <div className="coconut-trust-card">
                  <div className="coconut-trust-icon">
                    <Heart size={26} />
                  </div>

                  <h4 className="coconut-trust-title">
                    Farmer Direct
                  </h4>

                  <p className="coconut-trust-desc">
                    Fair trade partnerships empowering coastal Kerala
                    agricultural families.
                  </p>
                </div>
              </div>

              <div className="col-6 col-md-3">
                <div className="coconut-trust-card">
                  <div className="coconut-trust-icon">
                    <Sparkles size={26} />
                  </div>

                  <h4 className="coconut-trust-title">
                    Eco Packaging
                  </h4>

                  <p className="coconut-trust-desc">
                    Sustainable amber glass bottles and upcycled
                    natural coconut shells.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}