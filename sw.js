/* dpRente Service Worker: Offline-Cache nur für eigene Dateien.
 * Strategie: zuerst Cache (schnell, offline), im Hintergrund neu laden (Updates kommen beim nächsten Start an).
 * Bei jeder Änderung an Dateien die Nummer in version.js erhöhen. */
importScripts("./version.js");
const VERSION = "dprente-v" + self.DP_VERSION.nummer;
const FILES = ["./", "./index.html", "./version.js", "./styles.css", "./params.js", "./util.js", "./faq.js", "./calc.js", "./app.js", "./manifest.webmanifest", "./icon.svg", "./icon-180.png", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./favicon-32.png", "./chevron.svg", "./chevron-hell.svg", "./theme.js",
  "./fonts/hanken-grotesk-latin-300-normal.woff2", "./fonts/hanken-grotesk-latin-400-normal.woff2", "./fonts/hanken-grotesk-latin-600-normal.woff2", "./fonts/hanken-grotesk-latin-700-normal.woff2"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return; // fremde Hosts nie cachen
  if (url.searchParams.has("pruefen")) return; // Versionsprüfung immer direkt beim Server
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then((res) => { if (res.ok && res.type === "basic") cache.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});
