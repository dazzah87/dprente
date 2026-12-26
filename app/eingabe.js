/* dpRente – Oberfläche, Teil „Eingaben“. Klassisches Skript ohne Build-Schritt: alle Teile in app/ teilen sich
 * den globalen Gültigkeitsbereich (Reihenfolge in index.html), app.js startet am Ende. Rechnet nichts selbst. */
function formGeaendert() { kvArtZeigen(); profil = formLesen(); if (aktiv === 0) istBeispiel = false; speichern(); wunschMi = liste[idx] ? liste[idx].beginnMi : wunschOffen; idx = 0; render(); wunschMi = null; }
// Datumsfelder: Punkte beim Tippen automatisch setzen (iPhone-Zifferntastatur hat keinen Punkt).
// Läuft vor der Berechnung (capture); beim Löschen und beim Ändern mitten im Text bleibt die Eingabe, wie sie ist.
document.addEventListener("input", (e) => {
  const el = e.target;
  if (!(DATEN.includes(el.id) || (el.dataset && el.dataset.typ === "datum"))) return;
  if ((e.inputType || "").startsWith("delete") || el.selectionStart !== el.value.length) return;
  const neu = datumMaske(el.value);
  if (neu !== el.value) el.value = neu;
}, true);
// Nur Felder des Profils zählen als Eingabe. Dateiauswahl, Schätzhilfe, CSV-Ziel und Einlese-Vorschlag nicht:
// sonst würden Beispielwerte als eigene Angaben gespeichert
$("form").addEventListener("input", (e) => { if (FELDER.includes(e.target.id) || e.target.closest("#bav-liste")) formGeaendert(); });
// Beispielwerte aus den Feldern nehmen (im Assistenten ist das schon beim Start geschehen)
function beispielLeeren() {
  for (const f of FELDER) { const el = $(f); if (el.type === "checkbox") el.checked = false; else if (el.tagName === "SELECT") el.selectedIndex = 0; else el.value = ""; }
  kvArtZeigen();
}
const beispielImFormular = () => istBeispiel && aktiv === 0 && $("wiz").hidden;
// Eine Übergabe für Werte von außen (Renteninformation einlesen, CSV, Schätzhilfe): Felder setzen, dann einmal neu rechnen
function uebernehmen(werte) {
  const felder = uebernahmeFelder(werte);
  if (!felder.length) return;
  if (beispielImFormular()) beispielLeeren(); // eigene Werte nie mit erfundenen mischen
  for (const [id, text] of felder) $(id).value = text;
  formGeaendert();
}
// eigenerWert: Feldinhalt, aber nie ein Beispielwert
window.DP_APP = { uebernehmen, eigenerWert: (id) => (beispielImFormular() ? "" : $(id).value) };
$("bav-neu").addEventListener("click", () => { const z = bavZeile(null); $("bav-liste").append(z); bavKnopf(); z.querySelector("input").focus(); });
$("form").addEventListener("submit", (e) => e.preventDefault());
// Beim Verlassen eines Feldes einheitlich anzeigen: „1250“ → „1.250“, „15031968“ → „15.03.1968“
document.addEventListener("change", (e) => {
  const el = e.target;
  if (ZAHLEN.includes(el.id)) { const n = zahl(el.value); if (n !== "" && !Number.isNaN(n)) el.value = feldText(el.id, n); }
  if (DATEN.includes(el.id)) { const d = datumLesen(el.value); if (/^\d{4}-/.test(d)) el.value = datumText(d); }
});
// Schätzhilfe Versicherungsjahre (Rechnung in util.js)
$("wz-ok").addEventListener("click", () => {
  const j = window.DP_UTIL.jahreSchaetzen($("wz-seit").value.trim(), $("wz-luecke").value.trim() === "" ? "" : zahl($("wz-luecke").value), heute);
  if (j === "") { $("wz-erg").textContent = "Bitte ein Jahr wie 1987 eintragen; Jahre ohne Beiträge leer lassen oder als Zahl."; return; }
  $("wz-erg").textContent = `${zahlText(j)} Jahre eingetragen.`;
  uebernehmen({ wartezeit_heute: zahlText(j) });
});
$("f-wz-aendern").addEventListener("click", () => { $("d-box").open = true; $("wartezeit_heute").scrollIntoView({ block: "center", behavior: ruhig() ? "auto" : "smooth" }); $("wartezeit_heute").focus({ preventScroll: true }); });
// Meine Angaben löschen: erst nachfragen, danach einige Sekunden „Rückgängig“ anbieten
$("reset").addEventListener("click", () => { $("loeschen-frage").hidden = false; $("loeschen-ja").focus(); });
$("loeschen-nein").addEventListener("click", () => { $("loeschen-frage").hidden = true; $("reset").focus(); });
let rueckTimer = null;
$("loeschen-ja").addEventListener("click", () => {
  $("loeschen-frage").hidden = true;
  // Angaben auch im Arbeitsspeicher merken: „Rückgängig“ muss ohne Browser-Speicher funktionieren
  personen[aktiv] = profil;
  const vorher = {}, alt = { personen: [...personen], istBeispiel, verheiratet };
  try { for (const k of [KEY, KEY2, VKEY, RIKEY + 0, RIKEY + 1]) vorher[k] = localStorage.getItem(k); } catch { /* */ }
  personen[1] = null; aktiv = 0; profil = { ...BEISPIEL }; personen[0] = profil; istBeispiel = true;
  verheiratet = false;
  try { for (const k of [KEY, KEY2, VKEY, RIKEY + 0, RIKEY + 1]) localStorage.removeItem(k); } catch { /* */ }
  formFuellen(); idx = 0; render(); erinnerungen();
  const z = $("geloescht"); z.hidden = false; $("rueckgaengig").focus();
  clearTimeout(rueckTimer); rueckTimer = setTimeout(() => { z.hidden = true; }, 15000);
  $("rueckgaengig").onclick = () => {
    clearTimeout(rueckTimer); z.hidden = true;
    try { for (const [k, v] of Object.entries(vorher)) if (v != null) localStorage.setItem(k, v); } catch { /* */ }
    [personen[0], personen[1]] = alt.personen;
    aktiv = 0; profil = personen[0]; ({ istBeispiel, verheiratet } = alt);
    formFuellen(); idx = 0; render(); erinnerungen();
  };
});

const gespeichert = laden();
profil = gespeichert || { ...BEISPIEL };
istBeispiel = !gespeichert;
personen[0] = profil;
personen[1] = laden(KEY2);
formFuellen();
// Tabellen-Beschriftung für Handy-Ansicht (.stack) und sichere externe Links im statischen HTML
const tabLabels = () => { for (const c of document.querySelectorAll(".stack td:not([data-l])")) { let i = 0, p = c; while ((p = p.previousElementSibling)) i += p.colSpan; c.dataset.l = c.closest("table").rows[0].cells[i]?.textContent || ""; } };
const extLinks = () => { for (const l of document.querySelectorAll('a[href^="http"]:not([rel])')) l.rel = "noopener noreferrer external"; };
const mo = new MutationObserver(() => { tabLabels(); extLinks(); });
mo.observe(document.body, { childList: true, subtree: true });
