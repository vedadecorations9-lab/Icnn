// Clerk user IDs that may manage the store (Clerk Dashboard > Users > User ID).
// These are identifiers, not secrets. Add a line here to give someone else access.
const ADMIN_USER_IDS = new Set([
  'user_3M2gZ3zUfmUZJlRPehLajLZYL0x'
]);

export async function isAdmin(ctx) {
  const identity = await ctx.auth.getUserIdentity();
  return Boolean(identity && ADMIN_USER_IDS.has(identity.subject));
}

export async function requireAdmin(ctx) {
  if (!(await isAdmin(ctx))) throw new Error('Administrator access required');
}
