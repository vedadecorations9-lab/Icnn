import { send } from "./_lib/http.js";
import { getContent } from "./_lib/store.js";
import { renderPage } from "./_lib/render.js";

export default async function handler(req, res) {
  const content = await getContent();
  send(res, 200, renderPage(content), {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "public, s-maxage=10, stale-while-revalidate=86400",
  });
}
