// Serves uploaded images straight from storage until the next deploy makes them static files.
import { send } from "./_lib/http.js";
import { readImage } from "./_lib/store.js";
import { STARTER_IMAGES } from "./_lib/starter-images.js";

const MIME = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", svg: "image/svg+xml" };

export default async function handler(req, res) {
  const url = new URL(req.url, "http://x");
  const f = url.searchParams.get("f") || "";
  if (!/^[a-z0-9._-]+$/i.test(f) || f.startsWith(".")) return send(res, 400, "Bad file name");
  const ext = f.split(".").pop().toLowerCase();
  if (!MIME[ext]) return send(res, 404, "Not found");
  let buf = await readImage(f).catch(() => null);
  if (!buf && STARTER_IMAGES[f]) buf = Buffer.from(STARTER_IMAGES[f], "base64");
  if (!buf) return send(res, 404, "Not found", { "Cache-Control": "no-store" });
  send(res, 200, buf, {
    "Content-Type": MIME[ext],
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    ...(ext === "svg" ? { "Content-Security-Policy": "script-src 'none'" } : {}),
  });
}
