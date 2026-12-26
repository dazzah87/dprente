/*
 * dpRente – Renteninformation einlesen (PDF oder Foto), vollständig im Browser.
 * PDF: Textebene mit pdf.js lesen; ohne Textebene (Scan) die Seiten zeichnen und erkennen.
 * Foto: Texterkennung mit Tesseract.js. Alle Bibliotheken liegen in vendor/ (keine CDN) und
 * werden erst beim ersten Einlesen geladen. Die Datei verlässt das Gerät nicht.
 * Gefundene Werte werden nur vorgeschlagen und erst nach „Übernehmen“ ins Formular geschrieben.
 */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const U = window.DP_UTIL, C = window.DP_CALC;
  if (!$("ri-datei")) return;

  const PFAD = {
    pdf: "./vendor/pdfjs/pdf.min.mjs",
    pdfWorker: "./vendor/pdfjs/pdf.worker.min.mjs",
    tesseract: "./vendor/tesseract/tesseract.min.js",
    tWorker: "./vendor/tesseract/worker.min.js",
    tCore: "./vendor/tesseract-core",
    tLang: "./vendor/tessdata",
  };
  const MAX_BYTES = 25 * 1024 * 1024, MAX_SEITEN = 6;
  const FELDER = [
    ["ri_datum", "Datum der Renteninformation", "datum"],
    ["ri_anwartschaft", "Rentenanwartschaft", "euro"],
    ["ri_prognose", "Hochrechnung", "euro"],
    ["ri_rentenwert", "Aktueller Rentenwert laut Schreiben", "euro"],
    ["geburtsdatum", "Geburtsdatum", "datum"],
  ];
  const status = (t) => { $("ri-status").textContent = t; };
  const geld = (x) => Number(x).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  let tesseractGeladen = null;
  function tesseractLaden() {
    if (!tesseractGeladen) tesseractGeladen = new Promise((ok, fehler) => {
      const s = document.createElement("script");
      s.src = PFAD.tesseract;
      s.onload = () => (window.Tesseract ? ok(window.Tesseract) : fehler(new Error("Texterkennung nicht geladen")));
      s.onerror = () => fehler(new Error("Texterkennung konnte nicht geladen werden"));
      document.head.append(s);
    });
    return tesseractGeladen;
  }

  // Große Fotos (z. B. 48 MP) vor der Texterkennung verkleinern: längste Seite höchstens MAX_PIXEL,
  // sonst braucht Tesseract am Handy zu viel Speicher. Kleinere Bilder bleiben unverändert.
  const MAX_PIXEL = 3000;
  async function verkleinern(b) {
    if (typeof createImageBitmap !== "function") return b;
    const bild = b instanceof HTMLCanvasElement ? b : await createImageBitmap(b);
    const f = MAX_PIXEL / Math.max(bild.width, bild.height);
    if (f >= 1) { if (bild !== b && bild.close) bild.close(); return b; }
    const c = document.createElement("canvas");
    c.width = Math.round(bild.width * f); c.height = Math.round(bild.height * f);
    c.getContext("2d").drawImage(bild, 0, 0, c.width, c.height);
    if (bild !== b && bild.close) bild.close();
    return c;
  }

  async function erkennen(bilder) {
    const T = await tesseractLaden();
    status("Texterkennung wird vorbereitet … (beim ersten Mal etwa 5 MB)");
    const worker = await T.createWorker("deu", 1, {
      workerPath: PFAD.tWorker, corePath: PFAD.tCore, langPath: PFAD.tLang,
      workerBlobURL: false, cacheMethod: "none", gzip: true,
      logger: (m) => { if (m.status === "recognizing text") status(`Text wird erkannt … ${Math.round((m.progress || 0) * 100)} %`); },
    });
    try {
      let text = "";
      for (const b of bilder) text += (await worker.recognize(await verkleinern(b))).data.text + "\n";
      return text;
    } finally { await worker.terminate(); }
  }

  async function pdfLesen(datei) {
    status("PDF wird gelesen …");
    const pdfjs = await import(PFAD.pdf);
    pdfjs.GlobalWorkerOptions.workerSrc = PFAD.pdfWorker;
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await datei.arrayBuffer()), isEvalSupported: false }).promise;
    const seiten = Math.min(doc.numPages, MAX_SEITEN);
    let text = "";
    for (let i = 1; i <= seiten; i++) {
      const inhalt = await (await doc.getPage(i)).getTextContent();
      text += inhalt.items.map((it) => it.str + (it.hasEOL ? "\n" : " ")).join("") + "\n";
    }
    if (text.replace(/\s/g, "").length >= 80) return { text, art: "PDF-Text" };
    // Gescanntes PDF ohne Textebene: Seiten zeichnen und erkennen
    const bilder = [];
    for (let i = 1; i <= Math.min(seiten, 3); i++) {
      const seite = await doc.getPage(i), vp = seite.getViewport({ scale: 2 });
      const c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height;
      await seite.render({ canvasContext: c.getContext("2d"), viewport: vp, canvas: c }).promise;
      bilder.push(c);
    }
    return { text: await erkennen(bilder), art: "Texterkennung (gescanntes PDF)" };
  }

  // Rentenwert, der zum Datum des Schreibens gilt; null, wenn für dieses Datum keiner hinterlegt ist (vor Juli 2025)
  const rwZumDatum = (d) => (d && C && C.rentenwertAm ? C.rentenwertAm(d) : null);
  // Vorab anhaken, wenn der Wert zum Datum passt, oder wenn für das Datum keiner hinterlegt ist (dann braucht die App ihn)
  function rentenwertPasst(w) {
    if (w.ri_rentenwert === "" || !w.ri_datum) return false;
    const r = rwZumDatum(w.ri_datum);
    return !r || Math.abs(r.wert - w.ri_rentenwert) <= 0.005;
  }

  function vorschlagZeigen(erg, art) {
    const box = $("ri-vorschlag"), liste = $("ri-felder");
    liste.replaceChildren();
    let gefunden = 0;
    let zeilen = 0;
    for (const [id, label, typ] of FELDER) {
      const v = erg.werte[id];
      // Geburtsdatum steht meist nicht im Brief: dann keine leere Zeile, nur ein neutraler Hinweis darunter
      if (id === "geburtsdatum" && v === "") continue;
      zeilen++;
      const zeile = document.createElement("div"); zeile.className = "ri-zeile";
      const cb = document.createElement("input"); cb.type = "checkbox"; cb.id = "ri-cb-" + id; cb.checked = v !== "";
      const lab = document.createElement("label"); lab.htmlFor = cb.id; lab.textContent = label;
      const inp = document.createElement("input"); inp.type = "text"; inp.id = "ri-w-" + id; inp.dataset.feld = id; inp.dataset.typ = typ;
      inp.inputMode = typ === "euro" ? "decimal" : "numeric";
      inp.value = v === "" ? "" : typ === "euro" ? geld(v) : U.datumText(v);
      inp.placeholder = v === "" ? "nicht gefunden" : "";
      inp.setAttribute("aria-label", label + " übernehmen als");
      inp.addEventListener("input", () => { cb.checked = inp.value.trim() !== ""; });
      // Rentenwert nur vorab anhaken, wenn er zum Datum des Schreibens passt (sonst setzt die App ihn selbst)
      if (id === "ri_rentenwert") cb.checked = v !== "" && rentenwertPasst(erg.werte);
      zeile.append(cb, lab, inp);
      liste.append(zeile);
      if (v !== "") gefunden++;
    }
    const hinweise = [...erg.hinweise];
    const rw = erg.werte.ri_rentenwert, d = erg.werte.ri_datum;
    const rwSoll = rwZumDatum(d);
    if (d && !rwSoll) hinweise.push(rw !== "" ? `Für dieses Datum ist in der App kein Rentenwert hinterlegt. Sie rechnet mit dem Wert aus dem Schreiben (${geld(rw)} €).` : "Für dieses Datum ist in der App kein Rentenwert hinterlegt. Bitte den aktuellen Rentenwert aus dem Schreiben eintragen.");
    else if (rw !== "" && rwSoll && Math.abs(rwSoll.wert - rw) > 0.005) hinweise.push(`Der gefundene Rentenwert (${geld(rw)} €) passt nicht zum Datum (laut Verordnung ${geld(rwSoll.wert)} €). Bitte prüfen.`);
    const k = erg.kontrolle || {};
    const extra = [];
    if (k.entgeltpunkte !== "" && k.entgeltpunkte != null) {
      const rwEp = erg.werte.ri_rentenwert !== "" ? erg.werte.ri_rentenwert : (rwSoll || {}).wert;
      const ok = erg.werte.ri_anwartschaft !== "" && rwEp ? Math.abs(k.entgeltpunkte * rwEp - erg.werte.ri_anwartschaft) <= 1 : null;
      extra.push(`Entgeltpunkte bisher: ${k.entgeltpunkte.toLocaleString("de-DE", { minimumFractionDigits: 4 })}${ok === true ? " (passt zur Rentenanwartschaft ✓)" : ok === false ? " (passt nicht zur Rentenanwartschaft, bitte prüfen)" : ""}`);
    }
    if (k.erwerbsminderung !== "" && k.erwerbsminderung != null) extra.push(`Rente wegen voller Erwerbsminderung: ${geld(k.erwerbsminderung)} € (nur zur Information, die App rechnet damit nicht)`);
    if (k.beginn) {
      // Beginn laut Brief mit der eigenen Rechnung vergleichen (Geburtsdatum aus dem Brief oder aus dem Formular)
      const geb = erg.werte.geburtsdatum || U.datumLesen(window.DP_APP.eigenerWert("geburtsdatum"));
      let vergleich = "";
      if (geb && U.gueltigesDatum(geb) && C && C.grenzen) {
        const b = C.parse(k.beginn), eigen = C.grenzen(geb).regel.monat;
        vergleich = C.mIdx(b.y, b.m) === eigen ? " (stimmt mit der Rechnung der App überein ✓)" : ` (die App rechnet mit ${C.mStr(eigen)}, bitte Geburtsdatum prüfen)`;
      }
      extra.push(`Beginn der Regelaltersrente laut Schreiben: ${U.datumText(k.beginn)}${vergleich}`);
    }
    if (k.beitragSelbst !== "" && k.beitragSelbst != null && k.beitragArbeitgeber !== "" && k.beitragArbeitgeber != null) {
      extra.push(`Bisher eingezahlte Beiträge: ${geld(k.beitragSelbst + k.beitragArbeitgeber)} € (Sie ${geld(k.beitragSelbst)} €, Arbeitgeber ${geld(k.beitragArbeitgeber)} €; nur zur Information)`);
    }
    $("ri-info").textContent = !erg.werte.geburtsdatum && !window.DP_APP.eigenerWert("geburtsdatum") ? "Das Geburtsdatum steht nicht im Brief. Bitte tragen Sie es selbst ein." : "";
    // Kontrollangaben aufklappbar, damit der Vorschlag kurz bleibt
    $("ri-kontrolle").replaceChildren(...extra.map((t) => Object.assign(document.createElement("li"), { textContent: t })));
    $("ri-betraege").textContent = erg.betraege.length ? "Alle gefundenen Beträge: " + erg.betraege.map((b) => geld(b) + " €").join(" · ") : "";
    $("ri-mehr").hidden = !extra.length && !erg.betraege.length;
    $("ri-hinweise").textContent = hinweise.join(" ");
    $("ri-hinweise").hidden = !hinweise.length;
    status(`${art}: ${gefunden} von ${zeilen} Werten gefunden. Bitte mit Ihrem Schreiben vergleichen und dann übernehmen.`);
    box.hidden = false;
  }

  $("ri-datei").addEventListener("change", async (e) => {
    const datei = e.target.files && e.target.files[0];
    $("ri-vorschlag").hidden = true;
    if (!datei) return;
    if (datei.size > MAX_BYTES) { status("Die Datei ist größer als 25 MB."); return; }
    try {
      let erg;
      if (datei.type === "application/pdf" || /\.pdf$/i.test(datei.name)) erg = await pdfLesen(datei);
      else if (/^image\//.test(datei.type)) erg = { text: await erkennen([datei]), art: "Texterkennung (Foto)" };
      else { status("Bitte ein PDF oder ein Foto wählen."); return; }
      // Leerzeichen als Tausender-Trenner nur bei Texterkennung (im PDF-Text verbindet pdf.js Textstücke mit Leerzeichen)
      vorschlagZeigen(U.riLesen(erg.text, { leerTrenner: erg.art !== "PDF-Text" }), erg.art);
    } catch (err) {
      status("Einlesen hat nicht geklappt: " + (err && err.message ? err.message : "unbekannter Fehler") + ". Bitte die Werte von Hand eintragen.");
    } finally { e.target.value = ""; }
  });

  $("ri-uebernehmen").addEventListener("click", () => {
    const werte = {};
    for (const inp of $("ri-felder").querySelectorAll("input[type=text]")) {
      if ($("ri-cb-" + inp.dataset.feld).checked) werte[inp.dataset.feld] = inp.value;
    }
    const n = U.uebernahmeFelder(werte).length;
    window.DP_APP.uebernehmen(werte);
    for (const id of ["ri_datum", "ri_rentenwert"]) if ($(id).value) $("optional").open = true;
    $("ri-vorschlag").hidden = true;
    status(n ? `${n} Werte übernommen. Die Versicherungsjahre stehen nicht in der Renteninformation, bitte prüfen Sie sie selbst.` : "Nichts übernommen.");
    // Zum ersten noch leeren Pflichtfeld springen
    const leer = ["geburtsdatum", "ri_datum", "ri_anwartschaft", "ri_prognose", "wartezeit_heute"].map($).find((el) => !el.value.trim());
    if (leer) { leer.scrollIntoView({ block: "center" }); leer.focus({ preventScroll: true }); }
  });
  $("ri-verwerfen").addEventListener("click", () => { $("ri-vorschlag").hidden = true; status("Verworfen. Es wurde nichts übernommen."); });
})();
