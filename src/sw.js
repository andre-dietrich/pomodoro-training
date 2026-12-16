import { manifest, version } from "@parcel/service-worker";

const CACHE_PREFIX = "microstrength-";
const CACHE_NAME = `${CACHE_PREFIX}${version}`;

async function install() {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(manifest);
}
addEventListener("install", (e) => e.waitUntil(install()));

async function activate() {
  const keys = await caches.keys();
  // Nur eigene alte Caches: auf GitHub Pages teilen sich alle Projekte eines Accounts dieselbe Origin.
  const outdated = keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME);
  await Promise.all(outdated.map((key) => caches.delete(key)));
}
addEventListener("activate", (e) => e.waitUntil(activate()));

// Fix round 1 (controller finding, spec "Verifikation" → Offline): this is an SPA - every route
// (`/`, `/onboarding`, `/exercises`, ...) is served by the SAME `/index.html`, but the precache
// manifest only ever contains the literal `/index.html` entry, never `/`, `/onboarding`, etc.
// `caches.match(e.request)` is an exact URL match, so any navigation whose path isn't literally
// "/index.html" always missed the cache - offline, that fell through to `fetch(e.request)`, which
// fails. Navigation requests (`e.request.mode === "navigate"`) now resolve against the cached
// `/index.html` instead of the requested path (falling back to a live fetch if it's somehow not
// cached, and to the cached index again if THAT fetch fails); non-navigation requests (JS/CSS/image
// chunks, all of which the manifest DOES list under their real hashed path) keep the original
// exact-match cache-first strategy unchanged. "index.html" is relative to sw.js, so it also matches
// when the app is served from a sub-path (GitHub Pages).
//
// `toFreshResponse` re-wraps a Cache Storage-sourced Response before using it to answer a
// navigation: verified against this repo's headless Chromium/Playwright setup, responding to a
// navigate-mode fetch event with a Response read directly out of `caches.match()` silently fails
// the whole navigation (`net::ERR_FAILED`), while a Response freshly built from the same body/
// headers/status works. Cheap for an ~4 KB index.html; only ever runs on the SPA-shell navigation
// fallback, never on the hashed-asset fast path below.
async function toFreshResponse(cached) {
  const body = await cached.blob();
  return new Response(body, { headers: cached.headers, status: cached.status, statusText: cached.statusText });
}

addEventListener("fetch", (e) => {
  if (e.request.mode === "navigate") {
    e.respondWith(
      (async () => {
        const cached = await caches.match("index.html");
        if (cached) return toFreshResponse(cached);

        try {
          return await fetch(e.request);
        } catch {
          const fallback = await caches.match("index.html");
          return fallback ? toFreshResponse(fallback) : Response.error();
        }
      })(),
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then((cached) => cached || fetch(e.request)),
  );
});
