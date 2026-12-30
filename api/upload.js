import crypto from "node:crypto";
import { send, readJson, checkToken } from "./_lib/http.js";
import { saveImage } from "./_lib/store.js";

const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg" };

function slug(s) {
  return String(s || "photo").toLowerCase().replace(/\.[a-z0-9]+$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "photo";
}

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  if (!checkToken(req)) return send(res, 401, { error: "Please log in again" });
  let body;
  try { body = await readJson(req); } catch { return send(res, 413, { error: "Image too large" }); }
  const ext = TYPES[body.type];
  if (!ext) return send(res, 400, { error: "Use a JPG, PNG, WebP or GIF image" });
  const buf = Buffer.from(String(body.data || ""), "base64");
  if (!buf.length) return send(res, 400, { error: "Empty file" });
  if (buf.length > 4 * 1024 * 1024) return send(res, 413, { error: "Image too large (max 4 MB after compression)" });
  if (ext === "svg" && /<script|on\w+=/i.test(buf.toString("utf8"))) return send(res, 400, { error: "SVG contains scripts" });
  const name = `${slug(body.name)}-${Date.now().toString(36)}${crypto.randomBytes(2).toString("hex")}.${ext}`;
  try {
    const url = await saveImage(name, buf);
    send(res, 200, { url }, { "Cache-Control": "no-store" });
  } catch (e) {
    send(res, 500, { error: e.message });
  }
}
