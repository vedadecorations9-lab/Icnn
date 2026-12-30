import { send, readJson, makeToken, passwordMatches } from "./_lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  if (!process.env.ADMIN_PASSWORD) return send(res, 500, { error: "ADMIN_PASSWORD is not set. Add it in Vercel → Settings → Environment Variables." });
  let body;
  try { body = await readJson(req); } catch { return send(res, 400, { error: "Bad request" }); }
  if (!passwordMatches(body.password || "")) {
    await new Promise((r) => setTimeout(r, 800));
    return send(res, 401, { error: "Wrong password" });
  }
  send(res, 200, { token: makeToken() }, { "Cache-Control": "no-store" });
}
