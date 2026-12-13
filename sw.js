/* dpRente Service Worker: Offline-Cache. Bei jeder Änderung an Dateien VERSION erhöhen. */
const VERSION = "dprente-v2";
const FILES = ["./", "./index.html", "./params.js", "./util.js", "./faq.js", "./calc.js", "./app.js", "./manifest.webmanifest", "./icon.svg", "./icon-180.png", "./icon-512.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});
