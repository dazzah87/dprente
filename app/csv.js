/* dpRente – Oberfläche, Teil „CSV-Import“. Klassisches Skript ohne Build-Schritt: alle Teile in app/ teilen sich
 * den globalen Gültigkeitsbereich (Reihenfolge in index.html), app.js startet am Ende. Rechnet nichts selbst. */
// ---- CSV-Import: Format nicht öffentlich dokumentiert, daher wählt der Nutzer die Werte selbst ----
$("csv").addEventListener("change", async (e) => {
  const f = e.target.files && e.target.files[0];
  const msg = $("csv-msg"), tab = $("csv-tab");
  tab.innerHTML = "";
  if (!f) return;
  if (f.size > CSV_MAX_BYTES) { msg.textContent = "Die Datei ist größer als 2 MB. Bitte die CSV der Rentenübersicht verwenden."; return; }
  let text;
  try { text = await f.text(); } catch { msg.textContent = "Die Datei konnte nicht gelesen werden."; return; }
  const rows = csvParse(text).slice(0, CSV_MAX_ROWS).map((r) => r.slice(0, CSV_MAX_COLS));
  if (!rows.length) { msg.textContent = "In der Datei wurden keine Zeilen gefunden."; return; }
  $("csv-ziel").hidden = false;
  msg.textContent = `${rows.length} Zeilen gelesen. Wählen Sie oben das Ziel und tippen Sie dann den passenden Betrag an.`;
  tab.innerHTML = rows.map((r, ri) => `<tr>${r.map((c) => {
    const n = zahl(c);
    return ri > 0 && n !== "" && n > 0 ? `<td><button type="button" data-v="${esc(n)}">${esc(c.trim())}</button></td>` : `<td>${esc(c.trim())}</td>`;
  }).join("")}</tr>`).join("");
});
$("csv-tab").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-v]"); if (!b) return;
  const ziel = (document.querySelector('input[name="ziel"]:checked') || {}).value || "ri_anwartschaft";
  if (ziel !== "ri_anwartschaft" && ziel !== "ri_prognose") return;
  $("csv-msg").textContent = `${b.textContent} übernommen als ${ziel === "ri_anwartschaft" ? "Rentenanwartschaft" : "Hochrechnung"}.`;
  if (ziel === "ri_anwartschaft") { const r = document.querySelector('input[name="ziel"][value="ri_prognose"]'); if (r) r.checked = true; }
  uebernehmen({ [ziel]: feldText(ziel, Number(b.dataset.v)) });
});
