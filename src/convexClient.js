import { ConvexReactClient } from 'convex/react';

const PRODUCTION_CONVEX_URL = 'https://earnest-magpie-287.ap-southeast-2.convex.cloud';

function normalizeConvexUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  // Auto-upgrade legacy region-less URL that returned 404 to the real ap-southeast-2 deployment URL
  if (trimmed === 'https://earnest-magpie-287.convex.cloud') {
    return PRODUCTION_CONVEX_URL;
  }
  return trimmed;
}

let localSavedUrl = null;
if (typeof window !== 'undefined') {
  try {
    const rawSaved = localStorage.getItem('icon_custom_convex_url');
    if (rawSaved === 'https://earnest-magpie-287.convex.cloud') {
      localStorage.setItem('icon_custom_convex_url', PRODUCTION_CONVEX_URL);
      localSavedUrl = PRODUCTION_CONVEX_URL;
    } else {
      localSavedUrl = rawSaved;
    }
  } catch {}
}

const rawUrl =
  import.meta.env.VITE_CONVEX_URL ||
  import.meta.env.CONVEX_URL ||
  import.meta.env.NEXT_PUBLIC_CONVEX_URL ||
  (typeof process !== 'undefined' && process.env && (process.env.CONVEX_URL || process.env.VITE_CONVEX_URL)) ||
  localSavedUrl ||
  PRODUCTION_CONVEX_URL;

const convexUrl = normalizeConvexUrl(rawUrl);

let client = null;
if (convexUrl && (convexUrl.startsWith('https://') || convexUrl.startsWith('http://'))) {
  try {
    client = new ConvexReactClient(convexUrl);
  } catch (err) {
    console.warn('[Convex] Failed to instantiate ConvexReactClient:', err);
    client = null;
  }
}

export const convex = client;
export const isConvexConfigured = Boolean(client);
export const activeConvexUrl = convexUrl;
