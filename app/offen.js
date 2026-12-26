/* dpRente – Oberfläche, Teil „Noch kein Ergebnis“. Klassisches Skript ohne Build-Schritt: alle Teile in app/ teilen sich
 * den globalen Gültigkeitsbereich (Reihenfolge in index.html), app.js startet am Ende. Rechnet nichts selbst. */
// Kein Ergebnis möglich: Meldung zeigen und alle Zahlen leeren. Sonst blieben die Beträge des Beispiels, der früheren
// Angaben oder der anderen Person stehen und sähen aus wie das Ergebnis dieser Person.
function ohneErgebnis(t) {
  $("fehler").textContent = $("h-offen-text").textContent = t;
  $("fehler").hidden = $("h-offen").hidden = false; $("d-box").open = true;
  liste = []; idx = 0; wunschOffen = wunschMi;
  for (const id of ["h-netto", "f-gross"]) zaehler.delete($(id));
  for (const id of ["h-netto", "f-gross", "h-brutto", "h-beginn", "h-alter", "h-ep", "f-status", "f-wann", "f-beginn", "f-netto", "f-brutto", "f-abschlag", "f-ep", "f-20", "f-be"]) $(id).textContent = "–";
  for (const id of ["f-art", "f-netto-d", "f-brutto-d", "f-abschlag-d", "f-ep-d", "f-wz-text", "f-schnell", "f-marken", "f-arten", "h-stapel", "chart"]) $(id).replaceChildren();
  $("f-status").className = "status"; $("f-satz").textContent = "Dafür fehlen noch Angaben.";
  $("h-brief").hidden = $("h-veraltet").hidden = $("r-soli").hidden = true;
  for (const li of $("h-leg").children) if (li.className === "summe") li.innerHTML = "= Brutto <b>–</b>"; else li.querySelector("b").textContent = "–";
  $("r-sub").textContent = "Der Rechenweg erscheint, sobald ein Ergebnis da ist."; $("r-tab").tBodies[0].replaceChildren();
  for (const id of ["f-minus", "f-plus", "f-slider"]) $(id).disabled = true;
  $("f-slider").removeAttribute("aria-valuetext");
}
$("h-offen-los").addEventListener("click", () => {
  $("d-box").open = true;
  const el = document.querySelector('#pflicht [aria-invalid="true"]') || $("fehler");
  if (el === $("fehler")) el.tabIndex = -1;
  el.scrollIntoView({ block: "center", behavior: ruhig() ? "auto" : "smooth" }); el.focus({ preventScroll: true });
});
