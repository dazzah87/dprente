/* dpRente – Oberfläche, Teil „Sicherung“. Klassisches Skript ohne Build-Schritt: alle Teile in app/ teilen sich
 * den globalen Gültigkeitsbereich (Reihenfolge in index.html), app.js startet am Ende. Rechnet nichts selbst. */
// ---- Angaben als Datei sichern und laden (nur auf diesem Gerät), Hinweis auf das Löschen in Safari ----
const SKEY = "dprente.hinweis.safari", SICHERUNG_MAX_BYTES = 100 * 1024;
const safari = window.DP_UTIL.safariArt(navigator.userAgent, navigator.maxTouchPoints, navigator.standalone === true || (!!window.matchMedia && matchMedia("(display-mode: standalone)").matches));
let safariAus = lies(SKEY) === "1";
// Eigene Angaben vorhanden? Beim ersten Start ist das Formular leer, ohne dass „Beispielwerte“ gilt
const LEERES_PROFIL = JSON.stringify(window.DP_UTIL.profilPruefen({}, heute).profil);
const eigeneAngaben = () => !!personen[1] || (!istBeispiel && JSON.stringify(window.DP_UTIL.profilPruefen(profil, heute).profil) !== LEERES_PROFIL);
// Nur mit eigenen Angaben, bis „Ausblenden“; steht unter den Knöpfen, damit das Ergebnis oben frei bleibt
function safariHinweis() { $("safari-hinweis").hidden = !safari || !eigeneAngaben() || safariAus; }
$("safari-schritte").hidden = safari !== "ios";
$("safari-ok").addEventListener("click", () => { safariAus = true; setze(SKEY, "1"); safariHinweis(); $("drucken").focus({ preventScroll: true }); });
$("safari-schutz").addEventListener("click", () => {
  $("d-box").open = true; $("sicherung-box").open = true;
  $("sicherung-box").scrollIntoView({ block: "start", behavior: ruhig() ? "auto" : "smooth" });
  $("sichern").focus({ preventScroll: true });
});

$("sichern").addEventListener("click", () => {
  if (!eigeneAngaben()) { $("sicherung-msg").textContent = "Noch nichts zu sichern: Sie haben noch keine eigenen Angaben eingetragen."; return; }
  personen[aktiv] = profil;
  const name = `dprente-sicherung-${heute}.json`;
  herunterladen(window.DP_UTIL.sicherungText(personen, verheiratet, heute), "application/json", name);
  // Ungültige Eingaben stehen nicht im Profil und damit auch nicht in der Datei
  $("sicherung-msg").textContent = `Sicherung erstellt: ${name}` + (letzteFehler.length ? `. Nicht enthalten, weil ungültig: ${letzteFehler.join(" ")}` : "");
});

let sicherung = null; // gelesen, wartet auf „Ja, laden“
// Meldung dort zeigen, wo man gerade ist: im Assistenten oder unter „Meine Daten“
function sicherungMeldung(t) {
  const imAssistenten = !$("wiz").hidden;
  $(imAssistenten ? "wiz-err" : "sicherung-msg").textContent = t;
  if (imAssistenten) $("wiz-err").hidden = !t;
}
function sicherungEinsetzen() {
  const s = sicherung, imAssistenten = !$("wiz").hidden;
  sicherung = null; $("sicherung-frage").hidden = true;
  // erst Partner/in, dann Sie: speichern() schreibt immer die gezeigte Person
  let ok = true;
  try { if (s.personen[1]) localStorage.setItem(KEY2, JSON.stringify(s.personen[1])); else localStorage.removeItem(KEY2); } catch { ok = false; }
  try { if (s.verheiratet) localStorage.setItem(VKEY, "1"); else localStorage.removeItem(VKEY); } catch { ok = false; }
  [personen[0], personen[1]] = s.personen;
  verheiratet = s.verheiratet; aktiv = 0; profil = personen[0]; istBeispiel = false; idx = 0;
  speichern(ok); formFuellen();
  if (imAssistenten) wizEnde(false); else render();
  erinnerungen();
  $("geloescht").hidden = true; // „Rückgängig“ vom Löschen passt nicht mehr
  $("sicherung-msg").textContent = "Sicherung geladen." + (s.hinweise.length ? " Bitte prüfen: " + s.hinweise.join(" ") : "");
  if (s.hinweise.length) { $("d-box").open = true; $("sicherung-box").open = true; $("sicherung-msg").tabIndex = -1; $("sicherung-msg").scrollIntoView({ block: "center" }); $("sicherung-msg").focus({ preventScroll: true }); }
}
for (const id of ["sicherung-laden", "wiz-sicherung"]) $(id).addEventListener("click", () => $("sicherung-datei").click());
$("sicherung-datei").addEventListener("change", async (e) => {
  const f = e.target.files && e.target.files[0];
  $("sicherung-frage").hidden = true; sicherung = null; sicherungMeldung("");
  if (!f) return;
  let text = "";
  try { if (f.size <= SICHERUNG_MAX_BYTES) text = await f.text(); } catch { /* unlesbar: unten als „keine Sicherung“ gemeldet */ }
  e.target.value = "";
  const s = window.DP_UTIL.sicherungLesen(text, heute);
  if (s.fehler) { sicherungMeldung(s.fehler); return; }
  sicherung = s;
  if (!eigeneAngaben()) { sicherungEinsetzen(); return; }
  $("sicherung-text").textContent = `Sicherung${s.erstellt ? ` vom ${datumText(s.erstellt)}` : ""} laden? Sie ersetzt alle Angaben auf diesem Gerät, auch die der Partnerin oder des Partners.`;
  if (!$("wiz").hidden) { sicherungMeldung(""); wizEnde(false); $("d-box").open = true; $("sicherung-box").open = true; }
  $("sicherung-frage").hidden = false; $("sicherung-ja").focus();
});
$("sicherung-ja").addEventListener("click", () => { $("sicherung-laden").focus({ preventScroll: true }); sicherungEinsetzen(); });
$("sicherung-nein").addEventListener("click", () => { sicherung = null; $("sicherung-frage").hidden = true; $("sicherung-laden").focus(); });
