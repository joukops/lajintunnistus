// Offline-tuki: sovelluksen runko välimuistiin, kuvat ja äänet tallennetaan käytettäessä.
const VERSION = "v3";
const SHELL = ["./", "index.html", "css/app.css", "js/app.js", "js/inat.js", "js/srs.js", "js/store.js", "js/zoom.js", "data/species.json", "data/sounds.json", "data/taxa.json", "manifest.webmanifest", "icons/icon.svg"];
const MEDIA_HOSTS = ["static.inaturalist.org", "inaturalist-open-data.s3.amazonaws.com", "xeno-canto.org", "tile.openstreetmap.org", "unpkg.com", "fonts.googleapis.com", "fonts.gstatic.com"];
self.addEventListener("install", (e) => e.waitUntil(caches.open("shell-" + VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => !k.endsWith(VERSION)).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (url.origin === location.origin) {
    // runko: verkko ensin, jotta päivitykset tulevat heti; offline -> välimuisti
    e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open("shell-" + VERSION).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
    return;
  }
  if (MEDIA_HOSTS.some((h) => url.hostname.endsWith(h)) || url.pathname.match(/\.(mp3|m4a|wav|ogg)$/)) {
    e.respondWith(caches.open("media-" + VERSION).then(async (c) => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const r = await fetch(e.request);
      if (r.ok || r.type === "opaque") c.put(e.request, r.clone());
      return r;
    }));
    return;
  }
  if (url.hostname === "api.inaturalist.org") {
    e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open("api-" + VERSION).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
  }
});
