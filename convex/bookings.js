import { query, mutation } from './_generated/server';
import { v } from 'convex/values';

// 1. List all bookings
export const list = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query('bookings').collect();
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
    const { _id, _creationTime, ...cleanArgs } = args;
    return await ctx.db.insert('bookings', cleanArgs);
  }
});

// 3. Update status
export const updateStatus = mutation({
  args: { id: v.string(), status: v.string() },
  handler: async (ctx, args) => {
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
