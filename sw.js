/* dpRente Service Worker: Offline-Cache nur für eigene Dateien.
 * Strategie: zuerst Netz ohne Browser-Cache, Cache nur offline oder bei langsamer Verbindung.
 * Bei jeder Änderung an Dateien die Nummer in version.js erhöhen. */
importScripts("./version.js");
const VERSION = "dprente-v" + self.DP_VERSION.nummer;
// Name enthält die Bibliotheksversionen aus vendor/README.md (Test prüft das): ein Update der Bibliotheken bekommt einen neuen Cache
const VENDOR = "dprente-vendor-pdfjs-6.5.438-tesseract-7.0.0-core-7.0.0-deu-1.0.0";
const FILES = ["./", "./index.html", "./version.js", "./styles.css", "./params.js", "./util.js", "./faq.js", "./calc.js", "./app.js", "./app/profil.js", "./app/ergebnis.js", "./app/csv.js", "./app/hilfe.js", "./app/eingabe.js", "./app/assistent.js", "./app/paare.js", "./app/erinnerungen.js", "./app/druck.js", "./app/version.js", "./manifest.webmanifest", "./icon.svg", "./icon-180.png", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./favicon-32.png", "./chevron.svg", "./chevron-hell.svg", "./theme.js", "./einlesen.js",
  "./fonts/hanken-grotesk-latin-300-normal.woff2", "./fonts/hanken-grotesk-latin-400-normal.woff2", "./fonts/hanken-grotesk-latin-600-normal.woff2", "./fonts/hanken-grotesk-latin-700-normal.woff2"];
// Beim Installieren am Browser-Cache vorbei laden (GitHub Pages erlaubt 10 Minuten Cache), sonst landen alte Dateien im neuen Cache.
self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION && k !== VENDOR).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// Zuerst Netz (immer beim Server nachfragen, Antwort 304 ist klein), nach 4 Sekunden oder offline aus dem Cache.
// So kommt jede neue Version beim nächsten Laden an, ohne auf den Service Worker zu warten.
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
  e.respondWith(caches.open(VERSION).then((cache) => {
    const ausCache = () => cache.match(req, { ignoreSearch: true });
    const netz = fetch(req, { cache: "no-cache" }).then((res) => { if (res.ok && res.type === "basic") cache.put(schluessel, res.clone()); return res; });
    const spaet = new Promise((ok) => setTimeout(ok, 4000)).then(ausCache);
    return Promise.race([netz.catch(ausCache), spaet.then((hit) => hit || netz)]).then((res) => res || netz);
  }));
});
