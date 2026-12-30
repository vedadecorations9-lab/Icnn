// Content + image storage.
// On Vercel: everything is kept in your GitHub repo (content/content.json and public/uploads/*)
// via the GitHub API, so edits made in /admin are permanent and versioned.
// Locally (no GITHUB_TOKEN): files are read/written on disk for testing.
import { promises as fs } from "node:fs";
import path from "node:path";
import { DEFAULT_CONTENT } from "./defaults.js";

const GH = "https://api.github.com";
const CONTENT_PATH = "content/content.json";
const UPLOAD_DIR = "public/uploads";
const ROOT = process.cwd();

export const githubEnabled = () => Boolean(process.env.GITHUB_TOKEN && process.env.GITHUB_REPO);
const branch = () => process.env.GITHUB_BRANCH || "main";

function ghHeaders(extra = {}) {
  return {
    Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "icon-decorations-site",
    ...extra,
  };
}

function ghUrl(p) {
  const enc = p.split("/").map(encodeURIComponent).join("/");
  return `${GH}/repos/${process.env.GITHUB_REPO}/contents/${enc}`;
}

async function ghGetRaw(p) {
  const r = await fetch(`${ghUrl(p)}?ref=${encodeURIComponent(branch())}`, {
    headers: ghHeaders({ Accept: "application/vnd.github.raw+json" }),
  });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub read failed (${r.status})`);
  return Buffer.from(await r.arrayBuffer());
}

async function ghSha(p) {
  const r = await fetch(`${ghUrl(p)}?ref=${encodeURIComponent(branch())}`, {
    headers: ghHeaders({ Accept: "application/vnd.github+json" }),
  });
  if (r.status === 404) return undefined;
  if (!r.ok) throw new Error(`GitHub read failed (${r.status})`);
  return (await r.json()).sha;
}

async function ghPut(p, buf, message) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const sha = await ghSha(p);
    const r = await fetch(ghUrl(p), {
      method: "PUT",
      headers: ghHeaders({ Accept: "application/vnd.github+json", "Content-Type": "application/json" }),
      body: JSON.stringify({ message, content: buf.toString("base64"), branch: branch(), ...(sha ? { sha } : {}) }),
    });
    if (r.ok) return;
    if (r.status === 409 || r.status === 422) continue; // someone else saved; retry with fresh sha
    const t = await r.text();
    throw new Error(`GitHub save failed (${r.status}): ${t.slice(0, 200)}`);
  }
  throw new Error("GitHub save failed after retries");
}

// ---------- merge saved content over defaults (so new fields always exist) ----------
function isObj(v) { return v && typeof v === "object" && !Array.isArray(v); }
export function mergeDefaults(def, saved) {
  if (!isObj(def) || !isObj(saved)) return saved === undefined ? def : saved;
  const out = { ...def };
  for (const k of Object.keys(saved)) out[k] = k in def ? mergeDefaults(def[k], saved[k]) : saved[k];
  return out;
}

let cache = { at: 0, data: null };

export async function getContent({ fresh = false } = {}) {
  if (!fresh && cache.data && Date.now() - cache.at < 10_000) return cache.data;
  let saved = null;
  try {
    if (githubEnabled()) {
      const buf = await ghGetRaw(CONTENT_PATH);
      if (buf) saved = JSON.parse(buf.toString("utf8"));
    } else {
      saved = JSON.parse(await fs.readFile(path.join(ROOT, CONTENT_PATH), "utf8"));
    }
  } catch (e) {
    if (e.code !== "ENOENT") console.error("content load:", e.message);
  }
  const data = mergeDefaults(structuredClone(DEFAULT_CONTENT), saved || {});
  cache = { at: Date.now(), data };
  return data;
}

export async function saveContent(content) {
  const buf = Buffer.from(JSON.stringify(content, null, 2) + "\n", "utf8");
  if (githubEnabled()) await ghPut(CONTENT_PATH, buf, "Update site content (admin)");
  else if (process.env.VERCEL) throw new Error("Storage not set up: add GITHUB_TOKEN and GITHUB_REPO in Vercel (see README).");
  else {
    await fs.mkdir(path.join(ROOT, "content"), { recursive: true });
    await fs.writeFile(path.join(ROOT, CONTENT_PATH), buf);
  }
  cache = { at: Date.now(), data: content };
}

export async function saveImage(name, buf) {
  const p = `${UPLOAD_DIR}/${name}`;
  if (githubEnabled()) await ghPut(p, buf, `Upload image ${name} (admin)`);
  else if (process.env.VERCEL) throw new Error("Storage not set up: add GITHUB_TOKEN and GITHUB_REPO in Vercel (see README).");
  else {
    await fs.mkdir(path.join(ROOT, UPLOAD_DIR), { recursive: true });
    await fs.writeFile(path.join(ROOT, p), buf);
  }
  return `/uploads/${name}`;
}

export async function readImage(name) {
  if (githubEnabled()) return ghGetRaw(`${UPLOAD_DIR}/${name}`);
  try { return await fs.readFile(path.join(ROOT, UPLOAD_DIR, name)); } catch { return null; }
}
