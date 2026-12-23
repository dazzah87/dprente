/* dpRente – Oberfläche, Teil „Version und Updates“. Klassisches Skript ohne Build-Schritt: alle Teile in app/ teilen sich
 * den globalen Gültigkeitsbereich (Reihenfolge in index.html), app.js startet am Ende. Rechnet nichts selbst. */
// ---- Version: installierte Nummer anzeigen und mit GitHub Pages vergleichen ----
const V = window.DP_VERSION || { nummer: 0, datum: "" };
const vText = (v, c) => (v || "–") + (c ? ` (${c})` : "");
$("v-nr").textContent = vText(V.version, V.commit);
$("v-datum").textContent = datumText(V.datum);
let onlineNr = 0, updateHinweis = "";
const UKEY = "dprente.update"; // Marke des Knopfs „Jetzt aktualisieren“ (nur dieser Tab)
async function versionPruefen() {
  const st = $("v-status");
  st.textContent = "wird geprüft …";
  try {
    const res = await fetch(`version.js?pruefen=${Date.now()}`, { cache: "no-store" });
    const txt = res.ok ? await res.text() : "";
    const m = /nummer:\s*(\d+)/.exec(txt);
    if (!m) throw new Error("keine Versionsnummer");
    const online = Number(m[1]);
    const ov = /version:\s*"([0-9.]+)"/.exec(txt), oc = /commit:\s*"([0-9a-f]{0,40})"/.exec(txt);
    onlineNr = online;
    $("v-update").hidden = online <= V.nummer;
    st.textContent = online > V.nummer ? `Version ${ov ? vText(ov[1], oc && oc[1]) : online} ist verfügbar.${updateHinweis}` : "aktuell ✓";
  } catch {
    st.textContent = "Prüfung gerade nicht möglich (offline?).";
  }
}
$("v-pruefen").addEventListener("click", versionPruefen);
// Neue Version ist im Hintergrund geladen und wartet: freigeben, sobald diese Seite fertig geladen ist (nie mitten im Laden, sonst
// mischen sich zwei Versionen). Diese Seite läuft unverändert weiter, der nächste Start nimmt die neue Version.
function freigeben(r) {
  const los = () => { if (r.waiting) r.waiting.postMessage("aktivieren"); };
  if (document.readyState === "complete") los(); else window.addEventListener("load", los, { once: true });
}
if ("serviceWorker" in navigator) navigator.serviceWorker.ready.then((r) => {
  const beobachten = (w) => { if (w) w.addEventListener("statechange", () => { if (w.state === "installed") freigeben(r); }); };
  freigeben(r); beobachten(r.installing);
  r.addEventListener("updatefound", () => beobachten(r.installing));
}).catch(() => {});
// Aktualisieren: neuen Service Worker abwarten, dann frisch laden. Ist danach noch die alte Version da,
// einmal alles Zwischengespeicherte (nur App-Dateien, nicht Ihre Eingaben) verwerfen und erneut laden.
$("v-update").addEventListener("click", async () => {
  const b = $("v-update"); b.disabled = true; b.textContent = "Wird aktualisiert …";
  try {
    const r = await navigator.serviceWorker?.getRegistration();
    if (r) {
      await r.update();
      if (r.installing || r.waiting) await new Promise((ok) => { const t = setTimeout(ok, 8000); navigator.serviceWorker.addEventListener("controllerchange", () => { clearTimeout(t); ok(); }, { once: true }); });
    }
  } catch { /* ohne Service Worker einfach neu laden */ }
  const ziel = onlineNr || V.nummer + 1;
  try { sessionStorage.setItem(UKEY, String(ziel)); } catch { /* */ }
  location.replace(`./?aktualisiert=${ziel}`);
});
// Nur nach dem eigenen Knopf (Marke in sessionStorage) wird etwas verworfen; ein fremder ?aktualisiert-Link säubert nur die Adresse
(async () => {
  let marke = null; try { marke = sessionStorage.getItem(UKEY); } catch { /* */ }
  const was = window.DP_UTIL.nachUpdate(location.search, marke, V.nummer);
  if (was === "nichts") return;
  if (was === "hart") {
    const ziel = Number(new URLSearchParams(location.search).get("aktualisiert"));
    try { for (const r of (await navigator.serviceWorker?.getRegistrations()) || []) await r.unregister(); } catch { /* */ }
    // nur App-Caches (dprente-v<Nummer>), die Bibliotheken zum Einlesen bleiben
    try { for (const k of await caches.keys()) if (/^dprente-v\d+$/.test(k)) await caches.delete(k); } catch { /* */ }
    location.replace(`./?aktualisiert=${ziel}&hart=1`);
    return;
  }
  try { sessionStorage.removeItem(UKEY); } catch { /* */ }
  history.replaceState(null, "", location.pathname + location.hash);
  if (was === "hinweis") updateHinweis = " Das Update hat nicht geklappt: bitte die App einmal ganz schließen und neu öffnen.";
})();
versionPruefen();
