/* dpRente – Oberfläche, Teil „Zusammenfassung drucken“. Klassisches Skript ohne Build-Schritt: alle Teile in app/ teilen sich
 * den globalen Gültigkeitsbereich (Reihenfolge in index.html), app.js startet am Ende. Rechnet nichts selbst. */
// ---- Zusammenfassung zum Drucken oder als PDF (eine Seite, nur im Druck sichtbar) ----
function druckFuellen() {
  personen[aktiv] = profil;
  const zeile = (k, v) => `<tr><th>${esc(k)}</th><td class="n">${esc(v)}</td></tr>`;
  const block = (p, wer, gewaehlt) => {
    if (!p) return "";
    const r = regelErgebnis(p);
    if (!r) return `<div class="person"><h2>${esc(wer)}</h2><p>Angaben unvollständig.</p></div>`;
    let h = `<div class="person"><h2>${esc(wer)}</h2><table>` +
      zeile("Regelaltersrente ab", datumLang(r.beginn)) + zeile("Beginn mit", alterMit(r.grenzen.regel.alter)) +
      zeile("Gesetzliche Rente", eur2(r.brutto)) + (r.erhoehungSeitBrief > 0 ? zeile("davon Hochrechnung laut Brief", eur(r.briefRente)) + zeile("davon Rentenerhöhung seit dem Brief", eur(r.erhoehungSeitBrief)) : "") +
      (r.bav ? zeile("Weitere Renten", eur2(r.bav)) : "") + zeile("Brutto im Monat", eur2(r.bruttoGesamt)) +
      zeile("Krankenversicherung", "− " + eur2(r.kvGesamt)) + zeile("Pflegeversicherung", "− " + eur2(r.pvGesamt)) + zeile("Steuer", "− " + eur2(r.steuer)) +
      zeile("Netto im Monat", eur2(r.netto)) + "</table>" +
      (r.veraltet.length ? `<p class="klein">${esc(veraltetHinweis(r))}</p>` : "");
    if (gewaehlt && gewaehlt.moeglich && gewaehlt.beginnMi !== r.beginnMi) {
      h += `<h3>Gewählter Beginn: ${esc(artText(gewaehlt.rentenart))}</h3><table>` + zeile("Beginn", datumLang(gewaehlt.beginn)) + zeile("Netto im Monat", eur2(gewaehlt.netto)) +
        (gewaehlt.monateFrueh ? zeile("Abschlag, lebenslang", C.pct(1 - gewaehlt.zugangsfaktor, 1)) : gewaehlt.zuschlagMonate ? zeile("Zuschlag", C.pct(gewaehlt.zugangsfaktor - 1, 1)) : zeile("Abschlag", "keiner")) +
        zeile("Unterschied netto", ((d) => (d >= 0 ? "+ " : "− ") + eur2(Math.abs(d)))(C.vergleich(gewaehlt, r).netto)) + "</table>";
    }
    h += `<h3>Angaben</h3><table>` + zeile("Geburtsdatum", datumText(p.geburtsdatum)) + zeile("Renteninformation vom", datumText(p.ri_datum)) +
      zeile("Rentenanwartschaft", eur2(Number(p.ri_anwartschaft))) + zeile("Hochrechnung", eur2(Number(p.ri_prognose))) + zeile("Versicherungsjahre", zahlText(p.wartezeit_heute)) +
      zeile("Krankenversicherung", p.kv_art === "pkv" ? "privat" : "gesetzlich") + "</table></div>";
    return h;
  };
  const sel = liste[idx];
  const pw = paarWerte();
  $("druck").innerHTML = `<h1>dpRente: Zusammenfassung</h1><p>Erstellt am ${esc(datumText(heute))} · Version ${esc(vText(V.version, V.commit))}${istBeispiel ? " · <b>Beispielwerte</b>" : ""}</p>` +
    (personen[1] ? `<p class="gemeinsam">Gemeinsam: <b>${pw.netto == null ? "–" : esc(eur2(pw.netto))}</b> netto im Monat${pw.split ? `, davon ${esc(eur2(pw.split.vorteil))} weniger Steuer durch gemeinsame Steuererklärung` : ""}.</p><p>${esc(pw.notiz)}</p>` : "") +
    `<div class="personen${personen[1] ? " zwei" : ""}">` + block(personen[0], personen[1] ? "Sie" : "Ihre Rente", personen[1] ? null : sel) + block(personen[1], "Partner/in", null) + "</div>" +
    `<p class="klein">Orientierung, keine Rentenauskunft: heutige Werte und Beitragssätze, ohne künftige Rentenerhöhungen. Verbindlich ist allein die Rentenauskunft der Deutschen Rentenversicherung. Rechenweg und Quellen: ${esc(location.href.split(/[?#]/)[0])}</p>`;
}
$("drucken").addEventListener("click", () => { druckFuellen(); window.print(); });
window.addEventListener("beforeprint", druckFuellen);
