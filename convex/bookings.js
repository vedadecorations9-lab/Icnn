import { query, mutation } from './_generated/server';
import { v } from 'convex/values';
import { isAdmin, requireAdmin } from './adminAuth';

// What someone holding only a booking reference may see: no name, phone, email or address.
function publicView(b) {
  return {
    id: b.id,
    tracking: b.tracking,
    status: b.status,
    eventDate: b.eventDate,
    items: b.items,
    totalAUD: b.totalAUD,
    deliveryFeeAUD: b.deliveryFeeAUD,
    paymentStatus: b.paymentStatus,
    carrier: b.carrier,
    date: b.date
  };
}

// 1. List all bookings (administrators only; everyone else gets null)
export const list = query({
  args: {},
  handler: async (ctx) => {
    if (!(await isAdmin(ctx))) return null;
    return await ctx.db.query('bookings').collect();
  }
});

// 1b. The signed-in customer's own bookings
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const rows = await ctx.db
      .query('bookings')
      .withIndex('by_user', (q) => q.eq('userId', identity.subject))
      .collect();
    return rows.map(({ userId, ...booking }) => booking);
  }
});

// 1c. Status lookup by booking ID or tracking number
export const byRefs = query({
  args: { refs: v.array(v.string()) },
  handler: async (ctx, args) => {
    const refs = [...new Set(args.refs.map((r) => r.trim().toUpperCase()).filter(Boolean))].slice(-20);
    const found = new Map();
    for (const ref of refs) {
      const booking =
        (await ctx.db.query('bookings').withIndex('by_booking_id', (q) => q.eq('id', ref)).first()) ||
        (await ctx.db.query('bookings').withIndex('by_tracking', (q) => q.eq('tracking', ref)).first());
      if (booking) found.set(booking._id, publicView(booking));
    }
    return [...found.values()];
  }
});

// 2. Add booking
export const add = mutation({
  args: {
    id: v.string(),
    customerName: v.string(),
    email: v.optional(v.string()),
    phone: v.string(),
    city: v.string(),
    eventDate: v.string(),
    eventType: v.string(),
    items: v.array(v.string()),
    totalAUD: v.number(),
    deliveryFeeAUD: v.optional(v.number()),
    status: v.string(),
    carrier: v.optional(v.string()),
    tracking: v.optional(v.string()),
    date: v.optional(v.string()),
    paymentStatus: v.optional(v.string())
  },
  handler: async (ctx, args) => {
    // Customers can only submit requests; approval and delivery charges are set by an administrator.
    if (await isAdmin(ctx)) {
      await ctx.db.insert('bookings', args);
      return;
    }
    const identity = await ctx.auth.getUserIdentity();
    await ctx.db.insert('bookings', {
      ...args,
      status: 'Pending Approval',
      deliveryFeeAUD: 0,
      ...(identity ? { userId: identity.subject } : {})
    });
  }
});

// 3. Update status
export const updateStatus = mutation({
  args: { id: v.string(), status: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    let existing = await ctx.db
      .query('bookings')
      .filter((q) => q.eq(q.field('id'), args.id))
      .first();

    if (!existing) {
      try {
        existing = await ctx.db.get(args.id);
      } catch {}
    }

    if (existing) {
      await ctx.db.patch(existing._id, { status: args.status });
    }
  }
});

// 3b. Update manual delivery charge (stored separately from equipment totalAUD to prevent double-adding)
export const updateDeliveryFee = mutation({
  args: { id: v.string(), deliveryFeeAUD: v.number() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    let existing = await ctx.db
      .query('bookings')
      .filter((q) => q.eq(q.field('id'), args.id))
      .first();

    if (!existing) {
      try {
        existing = await ctx.db.get(args.id);
      } catch {}
    }

    if (existing) {
      const safeFee = Math.max(0, Math.round(Number(args.deliveryFeeAUD) * 100) / 100 || 0);
      await ctx.db.patch(existing._id, { deliveryFeeAUD: safeFee });
      return { success: true, deliveryFeeAUD: safeFee };
    }
    return { success: false };
  }
});

// 4. Reject & remove booking (marks status as Rejected so customer is notified in real-time while hiding from admin)
export const remove = mutation({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    let existing = await ctx.db
      .query('bookings')
      .filter((q) => q.eq(q.field('id'), args.id))
      .first();

    if (!existing) {
      try {
        existing = await ctx.db.get(args.id);
      } catch {}
    }

    if (existing) {
      await ctx.db.patch(existing._id, { status: 'Rejected' });
      return { success: true, id: existing.id };
    }
    return { success: false };
  }
});

// 5. Seed initial bookings
export const seedInitial = mutation({
  args: { initialBookings: v.any() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const count = (await ctx.db.query('bookings').collect()).length;
    if (count === 0 && Array.isArray(args.initialBookings)) {
      for (const b of args.initialBookings) {
        const { _id, _creationTime, ...cleanBooking } = b;
        await ctx.db.insert('bookings', cleanBooking);
      }
      return { seeded: args.initialBookings.length };
    }
    return { seeded: 0, existing: count };
  }
});
