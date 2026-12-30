import React, { useState, useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Truck, PackageCheck } from 'lucide-react';

export default function TrackOrderModal({ isOpen, onClose, onToast, bookings = [], onLookup, isLookingUp = false }) {
  const [myOrderIds, setMyOrderIds] = useState([]);
  const [orderInput, setOrderInput] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    try {
      const savedIds = JSON.parse(localStorage.getItem('icon_my_order_ids') || '[]');
      setMyOrderIds(Array.isArray(savedIds) ? savedIds : []);
      if (Array.isArray(savedIds) && savedIds.length > 0 && !orderInput) {
        setOrderInput(savedIds[savedIds.length - 1]);
      }
    } catch {
      setMyOrderIds([]);
    }
  }, [isOpen]);

  const trimmedInput = orderInput.trim();

  useEffect(() => {
    if (!isOpen || !onLookup) return;
    const timer = setTimeout(() => onLookup(trimmedInput), 300);
    return () => clearTimeout(timer);
  }, [isOpen, trimmedInput, onLookup]);

  if (!isOpen) return null;

  const matchedBooking = bookings.find(
    (b) =>
      b.id?.toLowerCase() === trimmedInput.toLowerCase() ||
      b.tracking?.toLowerCase() === trimmedInput.toLowerCase()
  );

  const rejectedNotice = (() => {
    try {
      const notices = JSON.parse(localStorage.getItem('icon_rejected_order_notices') || '[]');
      return notices.find((n) => n.id?.toLowerCase() === trimmedInput.toLowerCase()) || null;
    } catch {
      return null;
    }
  })();

  const isRejected =
    (matchedBooking?.status || '').toLowerCase() === 'rejected' || Boolean(rejectedNotice);

  const statusLower = (matchedBooking?.status || '').toLowerCase();
  const isConfirmedOrLater = ['confirmed', 'dispatched', 'delivered', 'returned'].includes(statusLower);
  const isDispatchedOrLater = ['dispatched', 'delivered', 'returned'].includes(statusLower);
  const isDeliveredOrLater = ['delivered', 'returned'].includes(statusLower);

  const handleTrack = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!trimmedInput) {
      onToast?.('Please enter your Booking ID', 'warning');
      return;
    }
    onLookup?.(trimmedInput);
    if (isLookingUp) return;
    if (isRejected) {
      onToast?.(`Order ${trimmedInput} was rejected by the Owner`, 'warning');
    } else if (matchedBooking) {
      onToast?.(`Order ${matchedBooking.id}: ${matchedBooking.status}`, 'gold');
    } else {
      onToast?.(`No active order found with reference "${trimmedInput}"`, 'info');
    }
  };

  return (
    <>
      <div className="modal-backdrop active" onClick={onClose} />
      <div className="center-modal active" role="dialog" aria-modal="true" aria-label="Track Event Hire Booking">
        <button className="modal-close-corner-btn" onClick={onClose} aria-label="Close modal">✕</button>
        <div style={{ padding: '34px 30px' }}>
          <h3 style={{ fontFamily: "'Playfair Display', Georgia, serif", textTransform: 'none', fontSize: '1.65rem', marginBottom: '6px', color: '#1B061A' }}>
            Track Event Hire Booking
          </h3>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)', marginBottom: '16px' }}>
            Enter your Booking ID to check live approval and dispatch status.
          </p>

          {myOrderIds.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748B' }}>Your Orders:</span>
              {myOrderIds.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setOrderInput(id)}
                  style={{
                    padding: '4px 12px',
                    borderRadius: '9999px',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    background: orderInput === id ? '#1B061A' : '#FAF7F9',
                    color: orderInput === id ? '#FFFFFF' : '#1B061A',
                    border: '1px solid rgba(27, 6, 26, 0.14)',
                    cursor: 'pointer'
                  }}
                >
                  #{id}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleTrack} style={{ display: 'flex', gap: '10px', marginBottom: '22px' }}>
            <input
              type="text"
              className="form-input"
              style={{ flex: 1 }}
              value={orderInput}
              onChange={(e) => setOrderInput(e.target.value)}
              placeholder="Enter booking reference (e.g. IPH-AU-12345)"
            />
            <button type="submit" className="btn-primary">Check Status</button>
          </form>

          {!trimmedInput ? (
            <div style={{ background: '#FAF7F9', padding: '20px', borderRadius: '14px', textAlign: 'center', color: '#64748B', fontSize: '0.88rem' }}>
              Enter your Booking ID above to view live order updates.
            </div>
          ) : isRejected ? (
            <div
              style={{
                background: '#FEF2F2',
                border: '1.5px solid #FECACA',
                borderRadius: '16px',
                padding: '22px 20px',
                color: '#991B1B',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '14px'
              }}
            >
              <AlertTriangle size={24} style={{ color: '#DC2626', flexShrink: 0, marginTop: '2px' }} />
              <div>
                <h4 style={{ margin: '0 0 6px 0', fontSize: '1.05rem', fontWeight: 800, color: '#991B1B', fontFamily: "'Plus Jakarta Sans', sans-serif", textTransform: 'none' }}>
                  Order Rejected by the Owner
                </h4>
                <p style={{ margin: 0, fontSize: '0.875rem', lineHeight: 1.55, color: '#7F1D1D' }}>
                  Your booking reference <strong>#{trimmedInput}</strong> was rejected and cancelled by the Owner. Please contact <strong>info@iconpartyhire.com.au</strong> or WhatsApp <strong>0439 592 472</strong> for assistance.
                </p>
              </div>
            </div>
          ) : !matchedBooking && isLookingUp ? (
            <div role="status" style={{ background: '#FAF7F9', padding: '20px', borderRadius: '14px', textAlign: 'center', color: '#64748B', fontSize: '0.88rem' }}>
              Checking #{trimmedInput}...
            </div>
          ) : !matchedBooking ? (
            <div style={{ background: '#FAF7F9', padding: '20px', borderRadius: '14px', textAlign: 'center', color: '#64748B', fontSize: '0.88rem' }}>
              No active booking found matching <strong>#{trimmedInput}</strong>. Double-check your booking reference or contact us on WhatsApp at <strong>0439 592 472</strong>.
            </div>
          ) : (
            <div>
              <div style={{ background: '#FAF7F9', border: '1px solid rgba(27,6,26,0.08)', padding: '14px 18px', borderRadius: '14px', fontSize: '0.82rem', marginBottom: '18px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div><strong>Booking #{matchedBooking.id}</strong> · <span style={{ color: '#D81B60', fontWeight: 700 }}>{matchedBooking.status}</span></div>
                <div><strong>Items:</strong> {Array.isArray(matchedBooking.items) ? matchedBooking.items.filter(it => !/^Equipment \(x\d+\)$/i.test(String(it).trim())).join(', ') : matchedBooking.items}</div>
                <div><strong>Schedule:</strong> {matchedBooking.eventDate}</div>
                {matchedBooking.city && <div><strong>Location / Mode:</strong> {matchedBooking.city}</div>}
                <div>
                  <strong>Total:</strong> ${(Number(matchedBooking.totalAUD) || 0) + (Number(matchedBooking.deliveryFeeAUD) || 0)} AUD
                  {Number(matchedBooking.deliveryFeeAUD) > 0 && (
                    <span> (Equipment ${matchedBooking.totalAUD} + Delivery ${matchedBooking.deliveryFeeAUD})</span>
                  )} · ({matchedBooking.paymentStatus})
                </div>
              </div>

              <div className="tracking-timeline">
                <div className="timeline-step completed">
                  <div className="timeline-dot">✓</div>
                  <div className="timeline-title">1. Booking Request Submitted</div>
                  <div className="timeline-time">Received{matchedBooking.customerName ? ` for ${matchedBooking.customerName}` : ''} · {matchedBooking.date || 'Logged in system'}</div>
                </div>

                <div className={`timeline-step ${isConfirmedOrLater ? 'completed' : 'current'}`}>
                  <div className="timeline-dot">{isConfirmedOrLater ? '✓' : '○'}</div>
                  <div className="timeline-title">2. Booking Approval &amp; Confirmation</div>
                  <div className="timeline-time">
                    {isConfirmedOrLater
                      ? 'Approved & confirmed by Icon Party Hire'
                      : 'Awaiting review and payment confirmation'}
                  </div>
                </div>

                <div className={`timeline-step ${isDispatchedOrLater ? 'completed' : isConfirmedOrLater ? 'current' : ''}`}>
                  <div className="timeline-dot">{isDispatchedOrLater ? '✓' : '○'}</div>
                  <div className="timeline-title">3. Dispatched / Ready at Murrumba Downs Hub</div>
                  <div className="timeline-time">
                    {isDispatchedOrLater
                      ? `Assigned to ${matchedBooking.carrier || 'Icon Dispatch'}`
                      : 'Scheduled for your selected pickup / delivery window'}
                  </div>
                </div>

                <div className={`timeline-step ${isDeliveredOrLater ? 'completed' : ''}`}>
                  <div className="timeline-dot">{isDeliveredOrLater ? '✓' : '○'}</div>
                  <div className="timeline-title">4. Delivered / Collected &amp; Event Complete</div>
                  <div className="timeline-time">
                    {statusLower === 'returned'
                      ? 'Equipment returned & security bond released'
                      : isDeliveredOrLater
                      ? 'Equipment delivered / handed over for celebration'
                      : 'Pending event completion'}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
