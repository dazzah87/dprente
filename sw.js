/* dpRente Service Worker: Offline-Cache nur für eigene Dateien.
 * Strategie: alle App-Dateien kommen aus dem Cache genau einer Version, nie gemischt mit Dateien einer anderen.
 * Eine neue Version wird im Hintergrund vollständig geladen und wartet, bis die Seite sie freigibt (app/version.js).
 * Bei jeder Änderung an Dateien die Nummer in version.js erhöhen. */
importScripts("./version.js");
const VERSION = "dprente-v" + self.DP_VERSION.nummer;
// Name enthält die Bibliotheksversionen aus vendor/README.md (Test prüft das): ein Update der Bibliotheken bekommt einen neuen Cache
const VENDOR = "dprente-vendor-pdfjs-6.5.438-tesseract-7.0.0-core-7.0.0-deu-1.0.0";
const FILES = ["./", "./index.html", "./version.js", "./styles.css", "./params.js", "./util.js", "./faq.js", "./calc.js", "./app.js", "./app/profil.js", "./app/ergebnis.js", "./app/offen.js", "./app/csv.js", "./app/hilfe.js", "./app/eingabe.js", "./app/assistent.js", "./app/paare.js", "./app/erinnerungen.js", "./app/sicherung.js", "./app/druck.js", "./app/version.js", "./manifest.webmanifest", "./icon.svg", "./icon-180.png", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./favicon-32.png", "./chevron.svg", "./chevron-hell.svg", "./theme.js", "./einlesen.js",
  "./fonts/hanken-grotesk-latin-300-normal.woff2", "./fonts/hanken-grotesk-latin-400-normal.woff2", "./fonts/hanken-grotesk-latin-600-normal.woff2", "./fonts/hanken-grotesk-latin-700-normal.woff2"];
// Beim Installieren am Browser-Cache vorbei laden (GitHub Pages erlaubt 10 Minuten Cache), mit der Nummer in der Adresse,
// damit auch kein Zwischenspeicher unterwegs alte Dateien liefert. Fehlt eine Datei, scheitert die Installation und die alte Version bleibt.
async function installieren() {
  const antworten = await Promise.all(FILES.map(async (f) => {
    const res = await fetch(new Request(`${f}?v=${self.DP_VERSION.nummer}`, { cache: "reload" }));
    if (!res.ok) throw new Error(`${f}: HTTP ${res.status}`);
    return res;
  }));
  const cache = await caches.open(VERSION);
  await Promise.all(FILES.map((f, i) => cache.put(f, antworten[i])));
}
self.addEventListener("install", (e) => e.waitUntil(installieren()));
// Kein skipWaiting() beim Installieren: ein Wechsel mitten im Laden einer Seite würde zwei Versionen mischen
self.addEventListener("message", (e) => { if (e.data === "aktivieren") self.skipWaiting(); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION && k !== VENDOR).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// App-Dateien aus dem Cache dieser Version; alles andere (oder wenn der Browser den Cache geleert hat) direkt vom Server, ohne es abzulegen.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return; // fremde Hosts nie cachen
  if (url.searchParams.has("pruefen")) return; // Versionsprüfung immer direkt beim Server
  // Cache-Schlüssel ohne Abfrage (?aktualisiert=…): sonst legt jede solche Adresse eine weitere Kopie an
  const schluessel = url.origin + url.pathname;
  // Fremdbibliotheken in vendor/ (nur zum Einlesen): erst bei Gebrauch laden, dann dauerhaft aus eigenem Cache
  if (url.pathname.includes("/vendor/")) {
    e.respondWith(caches.open(VENDOR).then((c) => c.match(schluessel).then((hit) => hit || fetch(req).then((res) => { if (res.ok && res.type === "basic") c.put(schluessel, res.clone()); return res; }))));
    return;
  }
  e.respondWith(caches.match(schluessel, { cacheName: VERSION }).then((hit) => hit || fetch(req, { cache: "no-cache" })));
});
