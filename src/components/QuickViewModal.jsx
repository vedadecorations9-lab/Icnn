import React, { useState, useEffect } from 'react';
import {
  X,
  ShoppingBag,
  Heart,
  Clock,
  Layers,
  Maximize2,
  CheckCircle2,
  Plus,
  Minus,
  MapPin,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

const FALLBACK_IMG = '/assets/images/items/Icon 6x3 m Gazebo Hire-2-1024x1024.webp';

export default function QuickViewModal({
  product,
  onClose,
  onAddToCart,
  onToggleWishlist,
  isWishlisted,
  formatPrice = (v) => `$${v}`
}) {
  const [qty, setQty] = useState(1);
  const [activeImgIdx, setActiveImgIdx] = useState(0);

  useEffect(() => {
    setQty(1);
    setActiveImgIdx(0);
  }, [product?.id, product?._id]);

  if (!product) return null;

  const priceVal = Number(product.priceAUD || product.priceINR || 0);
  const maxStock = typeof product.stock === 'number' ? Math.max(0, product.stock) : 99;
  const gallery = Array.isArray(product.images) && product.images.length > 0
    ? product.images.filter(Boolean)
    : [product.image || FALLBACK_IMG];
  const safeIdx = activeImgIdx < gallery.length ? activeImgIdx : 0;
  const activeImage = gallery[safeIdx] || FALLBACK_IMG;

  const handlePrevImg = (e) => {
    e.stopPropagation();
    setActiveImgIdx((prev) => (prev - 1 + gallery.length) % gallery.length);
  };

  const handleNextImg = (e) => {
    e.stopPropagation();
    setActiveImgIdx((prev) => (prev + 1) % gallery.length);
  };

  return (
    <>
      <div className="modal-backdrop active qv-backdrop" onClick={onClose} />
      <div
        className="center-modal active qv-modal-shell"
        role="dialog"
        aria-modal="true"
        aria-label={product.name}
      >
        <button
          type="button"
          className="qv-close-btn"
          onClick={onClose}
          aria-label="Close product details"
        >
          <X size={18} />
        </button>

        <div className="qv-grid">
          {/* LEFT COLUMN: Double-Bezel Product Showcase, Thumbnails & Trust Strip */}
          <div className="qv-media-col">
            <div className="qv-image-bezel">
              <div className="qv-image-frame">
                <img
                  src={activeImage}
                  alt={`${product.name} photo ${safeIdx + 1}`}
                  className="qv-main-img"
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_IMG;
                  }}
                />
                {product.badge && (
                  <span className="qv-floating-badge">{product.badge}</span>
                )}
                {gallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="qv-nav-arrow prev"
                      onClick={handlePrevImg}
                      aria-label="Previous photo"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      className="qv-nav-arrow next"
                      onClick={handleNextImg}
                      aria-label="Next photo"
                    >
                      <ChevronRight size={16} />
                    </button>
                    <span className="qv-photo-counter">
                      {safeIdx + 1} / {gallery.length}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Multi-Image Thumbnail Switcher */}
            {gallery.length > 1 && (
              <div className="qv-thumb-strip" role="tablist" aria-label="Product gallery">
                {gallery.map((imgUrl, idx) => (
                  <button
                    key={`${idx}-${imgUrl.slice(0, 24)}`}
                    type="button"
                    role="tab"
                    aria-selected={safeIdx === idx}
                    className={`qv-thumb-btn ${safeIdx === idx ? 'is-active' : ''}`}
                    onClick={() => setActiveImgIdx(idx)}
                    aria-label={`View photo ${idx + 1}`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${product.name} thumbnail ${idx + 1}`}
                      onError={(e) => {
                        e.currentTarget.src = FALLBACK_IMG;
                      }}
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Compact Dispatch & Quality Bar below image */}
            <div className="qv-trust-bar">
              <div className="qv-trust-item">
                <CheckCircle2 size={14} className="qv-trust-icon" />
                <span>{maxStock > 0 ? `In Stock (${maxStock} available)` : 'Out of Stock'}</span>
              </div>
              <div className="qv-trust-divider" />
              <div className="qv-trust-item">
                <MapPin size={14} className="qv-trust-icon" />
                <span>Murrumba Downs Hub</span>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Editorial Product Details, Specs & Action Dock */}
          <div className="qv-details-col">
            {/* Top Kicker Row: Category Pill */}
            <div className="qv-kicker-row">
              <span className="qv-category-pill">{product.categoryLabel || 'Event Hire'}</span>
            </div>

            {/* Mixed-Case Editorial Title */}
            <h2 className="qv-title">{product.name}</h2>

            {/* Pricing Strip (No per-item bond) */}
            <div className="qv-price-card">
              <div className="qv-price-main">
                <span className="qv-price-amount">{formatPrice(priceVal)}</span>
                <span className="qv-price-period">/ 1–3 Days Hire</span>
              </div>
            </div>

            {/* Product Description */}
            <p className="qv-description">{product.description}</p>

            {/* Architectural Specifications Grid (No per-item security bond) */}
            <div className="qv-specs-grid">
              <div className="qv-spec-box">
                <div className="qv-spec-header">
                  <Clock size={13} className="qv-spec-icon" />
                  <span className="qv-spec-label">Hire Duration</span>
                </div>
                <div className="qv-spec-value">{product.hirePeriod || '1–3 Days Flexible Hire'}</div>
              </div>

              <div className="qv-spec-box">
                <div className="qv-spec-header">
                  <Maximize2 size={13} className="qv-spec-icon" />
                  <span className="qv-spec-label">Dimensions / Size</span>
                </div>
                <div className="qv-spec-value">{product.dimensions || 'Standard Event Specification'}</div>
              </div>

              <div className="qv-spec-box" style={{ gridColumn: '1 / -1' }}>
                <div className="qv-spec-header">
                  <Layers size={13} className="qv-spec-icon" />
                  <span className="qv-spec-label">Construction</span>
                </div>
                <div className="qv-spec-value">{product.material || 'Commercial Event Grade'}</div>
              </div>
            </div>

            {/* Bottom Action Dock: Quantity Stepper + Add to Cart + Save */}
            <div className="qv-action-dock">
              <div className="qv-qty-stepper" aria-label="Quantity selector">
                <button
                  type="button"
                  className="qv-qty-btn"
                  onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                  aria-label="Decrease quantity"
                >
                  <Minus size={14} />
                </button>
                <span className="qv-qty-val">{qty}</span>
                <button
                  type="button"
                  className="qv-qty-btn"
                  onClick={() => setQty((prev) => Math.min(Math.max(1, maxStock), prev + 1))}
                  disabled={qty >= maxStock}
                  aria-label="Increase quantity"
                >
                  <Plus size={14} />
                </button>
              </div>

              <button
                type="button"
                className="qv-add-cart-btn"
                onClick={() => {
                  onAddToCart?.(product.id || product._id, qty);
                  onClose?.();
                }}
              >
                <ShoppingBag size={17} />
                <span>Add to Cart · {formatPrice(priceVal * qty)}</span>
              </button>

              <button
                type="button"
                className={`qv-wishlist-btn ${isWishlisted ? 'is-saved' : ''}`}
                onClick={() => onToggleWishlist?.(product.id || product._id)}
                title={isWishlisted ? 'Saved to wishlist' : 'Save to wishlist'}
                aria-label={isWishlisted ? 'Saved to wishlist' : 'Save to wishlist'}
              >
                <Heart
                  size={18}
                  fill={isWishlisted ? '#D81B60' : 'none'}
                  color={isWishlisted ? '#D81B60' : '#1B061A'}
                />
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
