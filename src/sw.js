import { manifest, version } from "@parcel/service-worker";

const CACHE_NAME = `microstrength-${version}`;

async function install() {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(manifest);
}
addEventListener("install", (e) => e.waitUntil(install()));

async function activate() {
  const keys = await caches.keys();
  await Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)));
}
addEventListener("activate", (e) => e.waitUntil(activate()));

addEventListener("fetch", (e) => {
  e.respondWith(
    caches.match(e.request).then((cached) => cached || fetch(e.request)),
  );
});
