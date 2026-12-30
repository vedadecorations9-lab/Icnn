import crypto from 'node:crypto';

const { ADMIN_PASSWORD, ADMIN_SESSION_SECRET } = process.env;
const hmac = (v) =>
  crypto.createHmac('sha256', ADMIN_SESSION_SECRET).update(String(v)).digest('hex');
const same = (a, b) => crypto.timingSafeEqual(Buffer.from(hmac(a)), Buffer.from(hmac(b)));

export function isAdmin(req) {
  if (!ADMIN_SESSION_SECRET) return false;
  const [exp, sig] = (req.cookies?.admin_session || '').split('.');
  return Boolean(exp && sig) && Number(exp) > Date.now() && same(sig, hmac(exp));
}

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!ADMIN_PASSWORD || !ADMIN_SESSION_SECRET) return res.status(500).json({ ok: false });
  if (req.method === 'GET') return res.status(200).json({ ok: isAdmin(req) });
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  if (!same(req.body?.password || '', ADMIN_PASSWORD)) return res.status(401).json({ ok: false });

  const exp = Date.now() + 8 * 60 * 60 * 1000;
  res.setHeader('Set-Cookie',
    `admin_session=${exp}.${hmac(exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800`);
  return res.status(200).json({ ok: true });
}
