/* dpRente – Oberfläche, Teil „Version und Updates“. Klassisches Skript ohne Build-Schritt: alle Teile in app/ teilen sich
 * den globalen Gültigkeitsbereich (Reihenfolge in index.html), app.js startet am Ende. Rechnet nichts selbst. */
// ---- Version: installierte Nummer anzeigen und mit GitHub Pages vergleichen ----
const V = window.DP_VERSION || { nummer: 0, datum: "" };
const vText = (v, c) => (v || "–") + (c ? ` (${c})` : "");
$("v-nr").textContent = vText(V.version, V.commit);
$("v-datum").textContent = datumText(V.datum);
let onlineNr = 0, updateHinweis = "";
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
  location.replace(`./?aktualisiert=${onlineNr || V.nummer + 1}`);
});
(async () => {
  const q = new URLSearchParams(location.search), ziel = Number(q.get("aktualisiert"));
  if (!ziel) return;
  if (V.nummer < ziel && !q.has("hart")) {
    try { for (const r of (await navigator.serviceWorker?.getRegistrations()) || []) await r.unregister(); } catch { /* */ }
    try { for (const k of await caches.keys()) if (k.startsWith("dprente-")) await caches.delete(k); } catch { /* */ }
    location.replace(`./?aktualisiert=${ziel}&hart=1`);
    return;
  }
  history.replaceState(null, "", location.pathname + location.hash);
  if (V.nummer < ziel) updateHinweis = " Das Update hat nicht geklappt: bitte die App einmal ganz schließen und neu öffnen.";
})();
versionPruefen();
