import { send, readJson, checkToken } from "./_lib/http.js";
import { getContent, saveContent, githubEnabled } from "./_lib/store.js";

export default async function handler(req, res) {
  if (req.method === "GET") {
    const admin = checkToken(req);
    const content = await getContent({ fresh: admin });
    return send(res, 200, admin ? { content, storage: githubEnabled() ? "github" : process.env.VERCEL ? "none" : "local" } : content, {
      "Cache-Control": admin ? "no-store" : "public, s-maxage=10, stale-while-revalidate=86400",
    });
  }
  if (req.method === "PUT") {
    if (!checkToken(req)) return send(res, 401, { error: "Please log in again" });
    let body;
    try { body = await readJson(req); } catch { return send(res, 400, { error: "Bad request" }); }
    const content = body && body.content;
    if (!content || typeof content !== "object" || Array.isArray(content)) return send(res, 400, { error: "Missing content" });
    const json = JSON.stringify(content);
    if (json.length > 900_000) return send(res, 413, { error: "Content too large" });
    try {
      await saveContent(content);
      return send(res, 200, { ok: true }, { "Cache-Control": "no-store" });
    } catch (e) {
      return send(res, 500, { error: e.message });
    }
  }
  send(res, 405, { error: "Method not allowed" });
}
