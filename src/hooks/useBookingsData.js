import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation } from 'convex/react';
import { api } from '../../convex/_generated/api';
import { isConvexConfigured } from '../convexClient';
import { INITIAL_ORDERS } from '../data/products';

const LEGACY_DEMO_ORDER_IDS = new Set(['IPH-AU-40912', 'IPH-AU-40911']);

function saveRejectedOrderNotice(booking) {
  if (!booking) return;
  try {
    const raw = localStorage.getItem('icon_rejected_order_notices');
    const list = raw ? JSON.parse(raw) : [];
    if (!list.some((item) => item.id === booking.id)) {
      list.push({
        id: booking.id,
        customerName: booking.customerName,
        email: booking.email,
        eventDate: booking.eventDate,
        items: booking.items,
        totalAUD: booking.totalAUD,
        rejectedAt: new Date().toISOString()
      });
      localStorage.setItem('icon_rejected_order_notices', JSON.stringify(list));
    }
  } catch {}
}

function readMyOrderIds() {
  try {
    const ids = JSON.parse(localStorage.getItem('icon_my_order_ids') || '[]');
    return Array.isArray(ids) ? ids.map(String).slice(-20) : [];
  } catch {
    return [];
  }
}

// 1. Hook for Convex Cloud Bookings Synchronization
export function useConvexBookingsStore(initialBookings = INITIAL_ORDERS, onToast) {
  const [myOrderIds, setMyOrderIds] = useState(readMyOrderIds);
  const [lookupRef, setLookupRef] = useState('');

  // The full list is only returned to administrators. Customers get their own bookings,
  // the orders placed on this device, and whichever reference they type into Track Order.
  const adminItems = useQuery(api.bookings.list);
  const ownItems = useQuery(api.bookings.mine);
  const deviceItems = useQuery(api.bookings.byRefs, myOrderIds.length ? { refs: myOrderIds } : 'skip');
  const lookupItems = useQuery(api.bookings.byRefs, lookupRef ? { refs: [lookupRef] } : 'skip');

  const convexItems = useMemo(() => {
    if (Array.isArray(adminItems)) return adminItems;
    const byId = new Map();
    for (const b of [...(lookupItems || []), ...(deviceItems || []), ...(ownItems || [])]) byId.set(b.id, b);
    return [...byId.values()];
  }, [adminItems, ownItems, deviceItems, lookupItems]);

  const addMutation = useMutation(api.bookings?.add || 'bookings:add');
  const updateStatusMutation = useMutation(api.bookings?.updateStatus || 'bookings:updateStatus');
  const updateDeliveryFeeMutation = useMutation(api.bookings?.updateDeliveryFee || 'bookings:updateDeliveryFee');

  const [optimisticRejectedIds, setOptimisticRejectedIds] = useState(() => new Set());
  const [optimisticDeliveryFees, setOptimisticDeliveryFees] = useState({});

  const bookings = useMemo(() => {
    return convexItems
      .filter((b) => !LEGACY_DEMO_ORDER_IDS.has(b.id))
      .map((b) => {
        const rawItems = Array.isArray(b.items) ? b.items : [];
        const cleanItems = rawItems.filter((it) => !/^Equipment \(x\d+\)$/i.test(String(it).trim()));
        const nextStatus =
          optimisticRejectedIds.has(b.id) || optimisticRejectedIds.has(b._id)
            ? 'Rejected'
            : b.status;
        let payStatus = b.paymentStatus || 'Confirmed (+$50 Bond)';
        if ((nextStatus || '').toLowerCase() !== 'pending approval' && payStatus.toLowerCase().startsWith('payment pending')) {
          payStatus = payStatus.replace(/payment pending/i, 'Confirmed');
        }
        const feeKey = b.id || b._id;
        const deliveryFeeAUD =
          feeKey in optimisticDeliveryFees
            ? optimisticDeliveryFees[feeKey]
            : (typeof b.deliveryFeeAUD === 'number' ? b.deliveryFeeAUD : 0);
        return {
          ...b,
          status: nextStatus,
          items: cleanItems.length > 0 ? cleanItems : rawItems,
          paymentStatus: payStatus,
          deliveryFeeAUD
        };
      });
  }, [convexItems, optimisticRejectedIds, optimisticDeliveryFees]);

  const handleUpdateBookingStatus = async (bookingId, newStatus) => {
    try {
      await updateStatusMutation({ id: bookingId, status: newStatus });
      if (newStatus.toLowerCase() === 'confirmed') {
        onToast?.(`Order #${bookingId} approved & marked as CONFIRMED!`, 'success');
      } else if (newStatus.toLowerCase() === 'delivered') {
        onToast?.(`Order #${bookingId} marked as DELIVERED successfully!`, 'success');
      } else if (newStatus.toLowerCase() === 'dispatched') {
        onToast?.(`Order #${bookingId} marked as DISPATCHED for delivery run.`, 'gold');
      } else {
        onToast?.(`Order #${bookingId} updated to "${newStatus}"`, 'info');
      }
    } catch (e) {
      console.error(e);
      onToast?.('Failed to update booking in cloud', 'warning');
    }
  };

  const handleAddBooking = async (newBooking) => {
    try {
      const { _id, _creationTime, ...cleanBooking } = newBooking;
      await addMutation(cleanBooking);
      setMyOrderIds(readMyOrderIds());
      onToast?.(`Booking request #${newBooking.id} submitted!`, 'success');
    } catch (e) {
      console.error(e);
      onToast?.('Failed to create booking in cloud', 'warning');
    }
  };

  const handleDeleteBooking = async (bookingId) => {
    if (!bookingId) return;
    const target = bookings.find((b) => b.id === bookingId || b._id === bookingId);
    if (target) saveRejectedOrderNotice(target);

    setOptimisticRejectedIds((prev) => new Set([...prev, bookingId]));
    try {
      await updateStatusMutation({ id: bookingId, status: 'Rejected' });
      onToast?.(`Order #${bookingId} deleted & customer notified of rejection by Owner`, 'gold');
    } catch (e) {
      console.error(e);
      onToast?.('Failed to delete order in cloud', 'warning');
    }
  };

  const handleUpdateDeliveryFee = async (bookingId, feeAUD) => {
    const safeFee = Math.max(0, Math.round(Number(feeAUD) * 100) / 100 || 0);
    setOptimisticDeliveryFees((prev) => ({ ...prev, [bookingId]: safeFee }));
    try {
      await updateDeliveryFeeMutation({ id: String(bookingId), deliveryFeeAUD: safeFee });
      onToast?.(
        safeFee > 0
          ? `Delivery charge of $${safeFee} AUD applied to Order #${bookingId}`
          : `Delivery charge cleared for Order #${bookingId}`,
        'gold'
      );
    } catch (e) {
      console.error('Convex bookings:updateDeliveryFee error:', e);
      setOptimisticDeliveryFees((prev) => {
        const next = { ...prev };
        delete next[bookingId];
        return next;
      });
      onToast?.('Failed to save delivery charge in cloud', 'warning');
    }
  };

  return {
    bookings,
    isRealtime: true,
    isAdminDataDenied: adminItems === null,
    isLookingUp: Boolean(lookupRef) && lookupItems === undefined,
    handleLookupBooking: setLookupRef,
    handleUpdateBookingStatus,
    handleAddBooking,
    handleDeleteBooking,
    handleUpdateDeliveryFee
  };
}

// 2. Hook for Local State + LocalStorage (Persistent without server dependency)
export function useLocalBookingsStore(initialBookings = INITIAL_ORDERS, onToast) {
  const [bookings, setBookings] = useState(() => {
    try {
      const saved = localStorage.getItem('icon_event_bookings');
      const parsed = saved ? JSON.parse(saved) : initialBookings;
      return Array.isArray(parsed)
        ? parsed.filter((b) => !LEGACY_DEMO_ORDER_IDS.has(b.id))
        : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('icon_event_bookings', JSON.stringify(bookings));
    } catch (e) {
      console.error(e);
    }
  }, [bookings]);

  const handleUpdateBookingStatus = (bookingId, newStatus) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: newStatus } : b))
    );

    if (newStatus.toLowerCase() === 'confirmed') {
      onToast?.(`Order #${bookingId} approved & marked as CONFIRMED!`, 'success');
    } else if (newStatus.toLowerCase() === 'delivered') {
      onToast?.(`Order #${bookingId} marked as DELIVERED successfully!`, 'success');
    } else if (newStatus.toLowerCase() === 'dispatched') {
      onToast?.(`Order #${bookingId} marked as DISPATCHED for delivery run.`, 'gold');
    } else {
      onToast?.(`Order #${bookingId} updated to "${newStatus}"`, 'info');
    }
  };

  const handleAddBooking = (newBooking) => {
    setBookings((prev) => [newBooking, ...prev]);
    onToast?.(`Booking request #${newBooking.id} submitted!`, 'success');
  };

  const handleDeleteBooking = (bookingId) => {
    const target = bookings.find((b) => b.id === bookingId || b._id === bookingId);
    if (target) saveRejectedOrderNotice(target);

    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId || b._id === bookingId ? { ...b, status: 'Rejected' } : b
      )
    );
    onToast?.(`Order #${bookingId} deleted & customer notified of rejection by Owner`, 'gold');
  };

  const handleUpdateDeliveryFee = (bookingId, feeAUD) => {
    const safeFee = Math.max(0, Math.round(Number(feeAUD) * 100) / 100 || 0);
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId || b._id === bookingId ? { ...b, deliveryFeeAUD: safeFee } : b
      )
    );
    onToast?.(
      safeFee > 0
        ? `Delivery charge of $${safeFee} AUD applied to Order #${bookingId}`
        : `Delivery charge cleared for Order #${bookingId}`,
      'gold'
    );
  };

  return {
    bookings,
    isRealtime: false,
    handleUpdateBookingStatus,
    handleAddBooking,
    handleDeleteBooking,
    handleUpdateDeliveryFee
  };
}

// Unified Hook: Automatically uses Convex if configured, else LocalStorage
export function useBookingsData(initialBookings = INITIAL_ORDERS, onToast) {
  const hasConvex = isConvexConfigured();
  if (hasConvex) {
    return useConvexBookingsStore(initialBookings, onToast);
  }
  return useLocalBookingsStore(initialBookings, onToast);
}
