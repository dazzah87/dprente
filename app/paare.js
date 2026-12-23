/* dpRente – Oberfläche, Teil „Paare“. Klassisches Skript ohne Build-Schritt: alle Teile in app/ teilen sich
 * den globalen Gültigkeitsbereich (Reihenfolge in index.html), app.js startet am Ende. Rechnet nichts selbst. */
// ---- Paare: zwei Renten nebeneinander, gemeinsames Netto ----
function personWahl() {
  const hat = !!personen[1];
  for (const id of ["p-wahl-blick", "p-wahl-daten"]) {
    const box = $(id);
    box.hidden = !hat;
    box.innerHTML = hat ? ["Sie", "Partner/in"].map((t, i) => `<button type="button" data-p="${i}" aria-pressed="${i === aktiv}">${t}</button>`).join("") : "";
  }
  $("partner-neu").hidden = hat || istBeispiel; // Paare erst mit eigenen Werten (sonst Beispiel + echte Werte)
  $("partner-weg").hidden = !hat || aktiv !== 1;
  $("verheiratet-zeile").hidden = !hat;
  $("verheiratet").checked = verheiratet;
  $("h-wer").textContent = aktiv ? "Rente Partner/in" : "Ihre Rente";
}
function wechseln(i) {
  if (i === aktiv || !personen[i]) return;
  personen[aktiv] = profil; aktiv = i; profil = personen[i];
  formFuellen(); idx = 0; render();
}
for (const id of ["p-wahl-blick", "p-wahl-daten"]) $(id).addEventListener("click", (e) => {
  const b = e.target.closest("button[data-p]");
  if (!b) return;
  const i = Number(b.dataset.p);
  wechseln(i);
  $(id).querySelector(`[data-p="${i}"]`).focus();
});
$("partner-neu").addEventListener("click", () => {
  personen[aktiv] = profil;
  personen[1] = profilPruefen({}, heute).profil;
  wechseln(1); speichern();
  $("d-box").open = true; $("geburtsdatum").focus();
});
$("verheiratet").addEventListener("change", () => {
  verheiratet = $("verheiratet").checked;
  try { if (verheiratet) localStorage.setItem(VKEY, "1"); else localStorage.removeItem(VKEY); } catch { /* */ }
  paar();
});
$("partner-weg").addEventListener("click", () => {
  personen[1] = null; verheiratet = false; try { for (const k of [KEY2, VKEY, RIKEY + 1]) localStorage.removeItem(k); } catch { /* */ }
  aktiv = 0; profil = personen[0]; formFuellen(); idx = 0; render(); $("partner-neu").focus();
});
// Ergebnis zur Regelaltersgrenze für eine Person, oder null, wenn Angaben fehlen
const regelErgebnis = (p0) => (p0 && pflichtPruefen(p0).ok ? C.regelErgebnis(p0, heute) : null);
// Gemeinsames Netto; Splitting nur bei Verheirateten und nur, wenn es die Steuer senkt (mindestens 1 € im Monat)
function paarWerte() {
  personen[aktiv] = profil;
  const [a, b] = personen.map(regelErgebnis);
  return C.paarWerte(a, b, verheiratet);
}
function paar() {
  const hat = !!personen[1];
  $("paar").hidden = !hat;
  if (!hat) return;
  // ganz: Summe aus den angezeigten ganzen Euro, damit die Rechnung darunter auf den Euro aufgeht
  const { a, b, split, notiz, ganz, spaeter } = paarWerte();
  $("paar-netto").textContent = ganz == null ? "–" : eur(ganz);
  // Ab wann der gemeinsame Betrag gilt: wenn beide Renten laufen (der spätere Beginn)
  $("paar-ab").textContent = spaeter ? ` ab ${datumLang(spaeter.beginn)}` : "";
  // Als kleine Rechnung, damit sich der Betrag nachrechnen lässt
  $("paar-teile").textContent = a && b
    ? `Sie ${eur(a.netto)} (ab ${datumLang(a.beginn)}) + Partner/in ${eur(b.netto)} (ab ${datumLang(b.beginn)})` + (split ? ` + ${eur(split.vorteil)} weniger Steuer im Monat durch gemeinsame Steuererklärung` : "") + ` = ${eur(ganz)}`
    : `${a ? `Sie ${eur(a.netto)}` : "Sie: Angaben fehlen noch"} · ${b ? `Partner/in ${eur(b.netto)}` : "Partner/in: Angaben fehlen noch"}`;
  $("paar-notiz").textContent = notiz;
}
