/* dpRente – Oberfläche, Teil „Wege und Assistent“. Klassisches Skript ohne Build-Schritt: alle Teile in app/ teilen sich
 * den globalen Gültigkeitsbereich (Reihenfolge in index.html), app.js startet am Ende. Rechnet nichts selbst. */
// ---- Schritt-für-Schritt-Wege (feste HTML-Texte aus faq.js) ----
// Jeder Weg aufklappbar: man öffnet nur den, den man geht (am iPhone sonst sehr lang)
const wegeHtml = () => (window.DP_WEGE || []).map((w) => `<details class="weg"><summary>${esc(w.titel)}</summary><ol>${w.schritte.map((t) => `<li>${t}</li>`).join("")}</ol>${w.fuss ? `<p>${w.fuss}</p>` : ""}</details>`).join("");

// ---- Geführter Einstieg ----
const WKEY = "dprente.assistent.fertig";
let wStep = 1;
const pflicht = $("pflicht"), csvBox = $("csv-box"), riBox = $("ri-box"), optional = $("optional");
const heim = { ri: [riBox.parentNode, riBox.nextSibling], pflicht: [pflicht.parentNode, pflicht.nextSibling], csv: [csvBox.parentNode, csvBox.nextSibling], opt: [optional.parentNode, optional.nextSibling] };
function wizShow(n) {
  wStep = n;
  document.querySelectorAll("#wiz .pane").forEach((p) => (p.hidden = Number(p.dataset.step) !== n));
  $("wiz-pos").textContent = `Schritt ${n} von 4`;
  $("wiz-bar").style.width = `${n * 25}%`;
  $("wiz-back").hidden = n === 1;
  $("wiz-next").textContent = n === 1 ? "Los geht’s" : n === 2 ? "Ich habe meine Werte" : n === 3 ? "Weiter" : "Ergebnis anzeigen";
  $("wiz-err").hidden = true;
  const h = document.querySelector(`#wiz .pane[data-step="${n}"] h1, #wiz .pane[data-step="${n}"] h2`);
  if (h) { h.tabIndex = -1; h.focus(); }
  window.scrollTo(0, 0);
}
function wizStart() {
  if (aktiv !== 0) wechseln(0);
  $("wiz-slot3").append(riBox, pflicht, csvBox);
  $("wiz-slot4").append(optional);
  optional.open = true;
  // Beispielwerte nicht in den Assistenten übernehmen, auch nicht die optionalen (sonst bleibt z. B. 2,9 % fest stehen)
  if (istBeispiel) { for (const f of FELDER) { const el = $(f); if (el.type === "checkbox") el.checked = false; else if (el.tagName === "SELECT") el.selectedIndex = 0; else el.value = ""; } kvArtZeigen(); }
  document.body.classList.add("wizmode");
  $("wiz").hidden = false;
  wizShow(1);
}
function wizEnde(beispiel) {
  heim.pflicht[0].insertBefore(pflicht, heim.pflicht[1]);
  heim.csv[0].insertBefore(csvBox, heim.csv[1]);
  heim.ri[0].insertBefore(riBox, heim.ri[1]);
  heim.opt[0].insertBefore(optional, heim.opt[1]);
  optional.open = false;
  document.body.classList.remove("wizmode");
  $("wiz").hidden = true;
  try { localStorage.setItem(WKEY, "1"); } catch { /* */ }
  if (beispiel) { profil = { ...BEISPIEL }; istBeispiel = true; formFuellen(); }
  idx = 0; render();
  location.hash = "blick";
  $("h-titel").tabIndex = -1; $("h-titel").focus({ preventScroll: true });
  // Ganz nach oben, damit der Hinweis „Sie sehen Beispielwerte“ nicht unter der Navigation verschwindet
  window.scrollTo(0, 0);
}
$("wiz-next").addEventListener("click", () => {
  if (wStep === 3) {
    const p = formLesen();
    if (letzteFehler.length) { const e = $("wiz-err"); e.textContent = letzteFehler.join(" "); e.hidden = false; return; }
    const { fehlt, ids, vertauscht } = offen(p);
    markieren(ids);
    if (fehlt.length) {
      const e = $("wiz-err"); e.textContent = "Bitte noch eintragen: " + fehlt.join(", ") + "."; e.hidden = false;
      // Zum ersten fehlenden Feld springen (am iPhone sieht man die Meldung unten sonst nicht zusammen mit dem Feld)
      const el = $(ids[0]); el.scrollIntoView({ block: "center", behavior: ruhig() ? "auto" : "smooth" }); el.focus({ preventScroll: true });
      return;
    }
    if (vertauscht) { const e = $("wiz-err"); e.textContent = "Die Hochrechnung ist kleiner als die bisherige Anwartschaft. Bitte die Werte tauschen oder prüfen."; e.hidden = false; return; }
    profil = p; if (aktiv === 0) istBeispiel = false; speichern();
  }
  if (wStep === 4) { profil = formLesen(); if (aktiv === 0) istBeispiel = false; speichern(); wizEnde(false); return; }
  wizShow(wStep + 1);
});
$("wiz-back").addEventListener("click", () => wizShow(Math.max(1, wStep - 1)));
$("wiz-skip").addEventListener("click", () => wizEnde(!laden()));
$("wiz-start").addEventListener("click", wizStart);
$("b-eigene").addEventListener("click", wizStart);
// Einlesen als Startpunkt: im Assistenten direkt zu Schritt 3 mit Dateiauswahl, auf der Startseite ins Formular
$("wiz-einlesen").addEventListener("click", () => { wizShow(3); $("ri-datei").click(); });
function einlesenStarten() { $("d-box").open = true; $("ri-box").scrollIntoView({ block: "start", behavior: ruhig() ? "auto" : "smooth" }); $("ri-datei").click(); }
$("b-einlesen").addEventListener("click", einlesenStarten);
