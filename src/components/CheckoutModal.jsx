import React, { useState } from 'react';
import { Truck, MapPin, Check, Sparkles, ShieldCheck, MessageCircle } from 'lucide-react';

const TIME_SLOTS = [
  '07:00 AM',
  '08:00 AM',
  '09:00 AM',
  '10:00 AM',
  '11:00 AM',
  '12:00 PM',
  '01:00 PM',
  '02:00 PM',
  '03:00 PM',
  '04:00 PM',
  '05:00 PM',
  '06:00 PM',
  '07:00 PM'
];

function addDaysToIsoDate(isoDate, days) {
  try {
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().split('T')[0];
  } catch {
    return isoDate;
  }
}

export default function CheckoutModal({
  isOpen,
  onClose,
  onCompleteOrder,
  cart = [],
  products = [],
  formatPrice = (v) => `$${v}`,
  isSignedIn = true,
  user = null,
  onRequireAuth
}) {
  const [step, setStep] = useState(1);
  const [fulfillmentType, setFulfillmentType] = useState('delivery'); // 'delivery' | 'pickup'
  const [orderId, setOrderId] = useState('');
  const [hireDate, setHireDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().split('T')[0];
  });
  const [returnDate, setReturnDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    return d.toISOString().split('T')[0];
  });
  const [pickupTime, setPickupTime] = useState('09:00 AM');
  const [dropoffTime, setDropoffTime] = useState('05:00 PM');
  const [fullName, setFullName] = useState(user?.fullName || user?.firstName || '');
  const [phone, setPhone] = useState(user?.primaryPhoneNumber?.phoneNumber || '');
  const [address, setAddress] = useState('');
  const [suburb, setSuburb] = useState('');
  const [postcode, setPostcode] = useState('');
  const [confirmedTotals, setConfirmedTotals] = useState({ subtotal: 0, bond: 50, total: 50, itemsSummary: '' });

  if (!isOpen) return null;

  const todayIso = new Date().toISOString().split('T')[0];
  const maxReturnIso = addDaysToIsoDate(hireDate, 3);

  const handleHireDateChange = (newStartIso) => {
    setHireDate(newStartIso);
    const maxEnd = addDaysToIsoDate(newStartIso, 3);
    if (returnDate < newStartIso || returnDate > maxEnd) {
      setReturnDate(addDaysToIsoDate(newStartIso, 2));
    }
  };

  // Calculate order-level subtotal & bond ($50 if subtotal <= $500, $100 if subtotal > $500)
  const subtotalAUD = (Array.isArray(cart) ? cart : []).reduce((sum, item) => {
    const prod = item.product || (Array.isArray(products) ? products : []).find(
      (p) => p.id === item.productId || p._id === item.productId
    );
    const qty = Number(item.quantity || item.qty || 1);
    return sum + (Number(prod?.priceAUD || prod?.priceINR || 0) * qty);
  }, 0);

  const orderBondAUD = subtotalAUD > 500 ? 100 : 50;
  const grandTotalAUD = subtotalAUD + orderBondAUD;

  // Strict check: if not signed in, show Auth Gate
  if (!isSignedIn) {
    return (
      <>
        <div className="modal-backdrop active" onClick={onClose} />
        <div className="center-modal active" role="dialog" aria-modal="true">
          <button
            type="button"
            className="modal-close-corner-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            ✕
          </button>
          <div style={{ textAlign: 'center', padding: '36px 20px' }}>
            <div
              style={{
                width: 58,
                height: 58,
                borderRadius: '50%',
                background: 'rgba(216, 27, 96, 0.1)',
                color: '#D81B60',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px auto'
              }}
            >
              <Sparkles size={28} />
            </div>
            <h3 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#1B061A', marginBottom: 8 }}>
              Account Required to Book
            </h3>
            <p style={{ fontSize: '0.9rem', color: '#64748B', maxWidth: 360, margin: '0 auto 24px auto', lineHeight: 1.5 }}>
              Please sign in or create an account to finalize your event equipment reservation and bond coverage.
            </p>
            <button
              type="button"
              className="btn-primary"
              style={{ width: '100%', maxWidth: 300, margin: '0 auto', display: 'flex', justifyContent: 'center' }}
              onClick={() => {
                onClose?.();
                onRequireAuth?.();
              }}
            >
              Sign In / Create Account
            </button>
          </div>
        </div>
      </>
    );
  }

  const formattedEventSchedule = `Pickup: ${hireDate} (${pickupTime}) → Drop-off: ${returnDate} (${dropoffTime})`;

  const handleFinish = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const generated = `IPH-AU-${Math.floor(10000 + Math.random() * 90000)}`;
    setOrderId(generated);
    const validCartItems = (Array.isArray(cart) ? cart : [])
      .map((item) => {
        const prod = item.product || (Array.isArray(products) ? products : []).find(
          (p) => p.id === item.productId || p._id === item.productId
        );
        if (!prod || !prod.name) return null;
        const qty = Number(item.quantity || item.qty || 1);
        return `${prod.name} (x${qty})`;
      })
      .filter(Boolean);
    const itemsListStr = validCartItems.join(', ');

    setConfirmedTotals({
      subtotal: subtotalAUD,
      bond: orderBondAUD,
      total: grandTotalAUD,
      itemsSummary: itemsListStr
    });
    const fullDeliveryLocation = [address.trim(), suburb.trim(), postcode.trim()]
      .filter(Boolean)
      .join(', ');

    onCompleteOrder?.({
      id: generated,
      customerName: fullName.trim() || 'Customer Reservation',
      phone: phone.trim() || '+61 400 000 000',
      city: fulfillmentType === 'delivery'
        ? (fullDeliveryLocation || 'Greater Brisbane Delivery')
        : 'Murrumba Downs Pickup (4503)',
      eventDate: formattedEventSchedule,
      eventType: fulfillmentType === 'delivery' ? 'Delivery Hire (1–3 Days)' : 'Pickup (Free) · 1–3 Days',
      carrier: fulfillmentType === 'delivery' ? 'Icon Van 1 (Delivery)' : 'Customer Pickup (Murrumba Downs Warehouse)',
      status: 'Pending Approval',
      bondAUD: orderBondAUD
    });
    setStep(2);
  };

  const handleModalClose = () => {
    setStep(1);
    onClose();
  };

  const whatsappConfirmUrl = `https://wa.me/61439592472?text=${encodeURIComponent(
    `Hi Icon Party Hire! I just placed booking #${orderId}\n` +
    `Name: ${fullName || 'Customer'}\n` +
    `Items: ${confirmedTotals.itemsSummary || 'Event Equipment'}\n` +
    `Schedule: ${formattedEventSchedule}\n` +
    `Mode: ${fulfillmentType === 'delivery' ? `Delivery (${[address, suburb, postcode].filter(Boolean).join(', ')})` : 'Pickup (Free) - Murrumba Downs'}\n` +
    `Hire Subtotal: $${confirmedTotals.subtotal} AUD + $${confirmedTotals.bond} AUD Refundable Bond`
  )}`;

  return (
    <>
      <div className="modal-backdrop active" onClick={handleModalClose} />
      <div className="center-modal active" role="dialog" aria-modal="true">
        <button
          type="button"
          className="modal-close-corner-btn"
          onClick={handleModalClose}
          aria-label="Close reservation modal"
        >
          ✕
        </button>
        <div className="checkout-modal-inner">

          {/* Streamlined 2-Step Progress Indicator */}
          <div className="checkout-steps-nav">
            <div className={`step-indicator ${step === 1 ? 'active' : ''}`}>
              <span className="step-num">1</span>
              <span>Booking Details</span>
            </div>
            <div className={`step-indicator ${step === 2 ? 'active' : ''}`}>
              <span className="step-num">2</span>
              <span>Confirmation</span>
            </div>
          </div>

          {/* Step 1: Booking Details */}
          {step === 1 && (
            <form onSubmit={handleFinish} className="checkout-step-pane active">
              <div style={{ marginBottom: '14px' }}>
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.12em',
                  color: '#D81B60',
                  marginBottom: '4px'
                }}>
                  <Sparkles size={12} />
                  <span>1–3 Days Hire</span>
                </span>
                <h3 style={{
                  fontFamily: "'Playfair Display', Georgia, serif",
                  fontSize: '1.5rem',
                  fontWeight: 700,
                  textTransform: 'none',
                  lineHeight: 1.25,
                  margin: '4px 0 6px 0',
                  color: '#1B061A'
                }}>
                  Booking Details
                </h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', margin: 0 }}>
                  Choose delivery across Greater Brisbane or pickup at Murrumba Downs.
                </p>
              </div>

              {/* 3. Delivery vs 4. Pickup (Free) Selector */}
              <div className="fulfillment-toggle-group">
                <button
                  type="button"
                  className={`fulfillment-option-card ${fulfillmentType === 'delivery' ? 'selected' : ''}`}
                  onClick={() => setFulfillmentType('delivery')}
                >
                  <div className="fulfillment-icon-wrap">
                    <Truck size={18} />
                  </div>
                  <div className="fulfillment-copy">
                    <span className="fulfillment-title">Delivery</span>
                    <span className="fulfillment-sub">Delivered &amp; collected at your venue</span>
                  </div>
                  <div className="fulfillment-radio-dot">
                    {fulfillmentType === 'delivery' && <span className="dot-inner" />}
                  </div>
                </button>

                <button
                  type="button"
                  className={`fulfillment-option-card ${fulfillmentType === 'pickup' ? 'selected' : ''}`}
                  onClick={() => setFulfillmentType('pickup')}
                >
                  <div className="fulfillment-icon-wrap">
                    <MapPin size={18} />
                  </div>
                  <div className="fulfillment-copy">
                    <span className="fulfillment-title">Pickup (Free)</span>
                    <span className="fulfillment-sub">Murrumba Downs 4503</span>
                  </div>
                  <div className="fulfillment-radio-dot">
                    {fulfillmentType === 'pickup' && <span className="dot-inner" />}
                  </div>
                </button>
              </div>

              {/* Host & Mobile Number Row */}
              <div className="form-grid-2">
                <div className="form-field">
                  <label className="form-label">Full Name / Event Host</label>
                  <input
                    type="text"
                    className="form-input"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    placeholder="Enter your full name"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Mobile Number</label>
                  <input
                    type="tel"
                    className="form-input"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    placeholder="04XX XXX XXX"
                  />
                </div>
              </div>

              {/* 5. Pickup Date & Drop-off Date (1-3 Days Hire Window) + Pickup & Drop-off Times */}
              <div className="form-grid-2">
                <div className="form-field">
                  <label className="form-label">Pickup Date</label>
                  <input
                    type="date"
                    className="form-input"
                    min={todayIso}
                    value={hireDate}
                    onChange={(e) => handleHireDateChange(e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Drop-off Date (1–3 Days)</label>
                  <input
                    type="date"
                    className="form-input"
                    min={hireDate}
                    max={maxReturnIso}
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-field">
                  <label className="form-label">Pickup Time</label>
                  <select
                    className="form-input"
                    value={pickupTime}
                    onChange={(e) => setPickupTime(e.target.value)}
                    required
                  >
                    {TIME_SLOTS.map((slot) => (
                      <option key={`pickup-${slot}`} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label">Drop-off Time</label>
                  <select
                    className="form-input"
                    value={dropoffTime}
                    onChange={(e) => setDropoffTime(e.target.value)}
                    required
                  >
                    {TIME_SLOTS.map((slot) => (
                      <option key={`dropoff-${slot}`} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Location Fields: Delivery Address vs Pickup Notice */}
              {fulfillmentType === 'delivery' ? (
                <>
                  <div className="form-field">
                    <label className="form-label">Street Address &amp; Venue Name</label>
                    <input
                      type="text"
                      className="form-input"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      required
                      placeholder="Venue address or street"
                    />
                  </div>

                  <div className="form-grid-2">
                    <div className="form-field">
                      <label className="form-label">Suburb / City</label>
                      <input
                        type="text"
                        className="form-input"
                        value={suburb}
                        onChange={(e) => setSuburb(e.target.value)}
                        required
                        placeholder="Suburb"
                      />
                    </div>
                    <div className="form-field">
                      <label className="form-label">State &amp; Postcode</label>
                      <input
                        type="text"
                        className="form-input"
                        value={postcode}
                        onChange={(e) => setPostcode(e.target.value)}
                        required
                        placeholder="QLD 4000"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div className="fulfillment-pickup-banner">
                  <MapPin size={18} className="text-pink-600" />
                  <div>
                    <strong>Collection Location:</strong>
                    <p>Murrumba Downs QLD 4503. Pickup: {hireDate} ({pickupTime}) · Drop-off: {returnDate} ({dropoffTime}).</p>
                  </div>
                </div>
              )}

              {/* Order Total & Tiered Security Bond Breakdown at Checkout */}
              <div
                style={{
                  background: '#FAF7F9',
                  border: '1px solid rgba(27, 6, 26, 0.08)',
                  borderRadius: '14px',
                  padding: '12px 16px',
                  marginTop: '10px',
                  marginBottom: '6px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: '#59505B' }}>
                  <span>Equipment Hire Subtotal</span>
                  <strong style={{ color: '#1B061A' }}>{formatPrice(subtotalAUD)}</strong>
                </div>
                {fulfillmentType === 'delivery' && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: '#59505B' }}>
                    <span>Delivery Charge</span>
                    <strong style={{ color: '#59505B', fontWeight: 600 }}>Quoted on confirmation</strong>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', color: '#59505B' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <ShieldCheck size={14} style={{ color: '#D81B60' }} />
                    <span>Refundable Order Bond ({subtotalAUD > 500 ? 'Order over $500' : 'Order under $500'})</span>
                  </span>
                  <strong style={{ color: '#D81B60' }}>{formatPrice(orderBondAUD)}</strong>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    paddingTop: '6px',
                    borderTop: '1px solid rgba(27, 6, 26, 0.08)',
                    fontSize: '0.92rem',
                    fontWeight: 800,
                    color: '#1B061A'
                  }}
                >
                  <span>Total Order (incl. Refundable Bond)</span>
                  <span>{formatPrice(grandTotalAUD)}</span>
                </div>
              </div>

              <button
                type="submit"
                className="btn-primary"
                style={{
                  width: '100%',
                  justifyContent: 'center',
                  marginTop: '8px',
                  padding: '13px 20px',
                  fontSize: '0.95rem',
                  fontWeight: 700
                }}
              >
                Submit Booking Request · {formatPrice(grandTotalAUD)}
              </button>
            </form>
          )}

          {/* Step 2: Order Submitted Screen */}
          {step === 2 && (
            <div className="checkout-step-pane active">
              <div className="order-success-screen" style={{ padding: '20px 8px' }}>
                <div className="order-success-icon" style={{
                  background: 'linear-gradient(135deg, #FFF0F5 0%, #FCE4EC 100%)',
                  borderColor: '#D81B60',
                  color: '#D81B60'
                }}>
                  <Check size={36} strokeWidth={2.6} />
                </div>
                <h2 style={{
                  fontFamily: "'Playfair Display', Georgia, serif",
                  fontSize: '1.85rem',
                  textTransform: 'none',
                  lineHeight: 1.25,
                  color: 'var(--color-primary)',
                  marginBottom: '10px'
                }}>
                  Booking Request Submitted
                </h2>
                <div className="order-id-badge" style={{
                  borderColor: 'rgba(216, 27, 96, 0.3)',
                  color: '#D81B60',
                  background: 'rgba(216, 27, 96, 0.05)'
                }}>
                  Booking reference: #{orderId} · Status: Pending Approval
                </div>

                <div className="order-summary-pill-row">
                  <span className="order-type-tag">
                    {fulfillmentType === 'delivery' ? 'Delivery' : 'Pickup (Free)'}
                  </span>
                  <span className="order-period-tag">1–3 Days Hire</span>
                  <span className="order-period-tag">
                    +{formatPrice(confirmedTotals.bond)} Refundable Bond
                  </span>
                </div>

                <p style={{
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  color: '#1B061A',
                  margin: '8px auto 4px auto'
                }}>
                  {formattedEventSchedule}
                </p>

                <p style={{
                  fontSize: '0.88rem',
                  lineHeight: 1.6,
                  color: 'var(--color-text-muted)',
                  maxWidth: '460px',
                  margin: '8px auto 18px auto'
                }}>
                  Your reservation request has been submitted for approval. We will confirm availability and payment details with you directly, or you can message us on WhatsApp now for instant confirmation.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxWidth: '340px', margin: '0 auto' }}>
                  <a
                    href={whatsappConfirmUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary"
                    style={{
                      background: '#25D366',
                      borderColor: '#25D366',
                      color: '#FFFFFF',
                      textDecoration: 'none',
                      justifyContent: 'center'
                    }}
                  >
                    <MessageCircle size={17} />
                    <span>Send Booking on WhatsApp</span>
                  </a>

                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={handleModalClose}
                    style={{ justifyContent: 'center' }}
                  >
                    Return to Icon Party Hire
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </>
  );
}
