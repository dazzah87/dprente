// Browser-Test (Playwright, Chromium): node tests/e2e.js  (startet einen lokalen Server)
// Mit der Safari-Engine, nur in iPhone-Größe: DP_BROWSER=webkit node tests/e2e.js  (braucht zusätzlich Chromium: nur das kann PDFs erzeugen)
const { chromium, webkit, devices } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const SAFARI = process.env.DP_BROWSER === "webkit";
const GROSS = SAFARI ? devices["iPhone 13"] : { viewport: { width: 1200, height: 900 } };
const types = { ".html": "text/html", ".css": "text/css", ".woff2": "font/woff2", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json", ".mjs": "text/javascript", ".gz": "application/gzip" };
// Nur Dateien unterhalb des Projektordners ausliefern (kein „../“ aus der Adresse)
const datei = (u) => { let p; try { p = decodeURIComponent(u.split("?")[0]); } catch { return null; } const f = path.resolve(root, "." + (p === "/" ? "/index.html" : p)); return f.startsWith(root + path.sep) ? f : null; };
const srv = http.createServer((q, r) => { const f = datei(q.url); if (!f) { r.writeHead(404); r.end(); return; } fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { "content-type": types[path.extname(f)] || "text/plain" }); r.end(d); } }); });
const ok = (c, m) => { if (!c) { throw new Error("FEHLER: " + m); } console.log("ok -", m); };
srv.listen(0, async () => {
  const url = `http://localhost:${srv.address().port}/index.html`;
  const b = await (SAFARI ? webkit : chromium).launch();
  const vorlagen = SAFARI ? await chromium.launch() : b; // erzeugt die Test-Briefe als PDF und Foto
  // Feste Uhr für den Browser: Stand der Rechenwerte (params.js), sonst hängen Ergebnisse und Knöpfe vom Tag des Laufs ab.
  // Zum Prüfen eines anderen Tages: DP_HEUTE=2027-01-05 node tests/e2e.js
  const heute = process.env.DP_HEUTE || require("../params.js").stand;
  const neu = b.newContext.bind(b);
  b.newContext = async (...a) => { const c = await neu(...a); await c.clock.setFixedTime(new Date(`${heute}T12:00:00`)); return c; };
  try {
    for (const [name, opts] of [["iPhone", devices["iPhone 13"]], ["Desktop", GROSS]].slice(0, SAFARI ? 1 : 2)) {
      const ctx = await b.newContext(opts); const p = await ctx.newPage();
      const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/serviceworker|service worker/i.test(m.text())) errs.push(m.text()); });
      await p.goto(url);
      ok(await p.isVisible("#wiz"), `${name}: Assistent startet beim ersten Aufruf`);
      ok(!(await p.isVisible("#blick")), `${name}: keine Zahlen vor Abschluss des Assistenten`);
      await p.click("#wiz-next");
      ok((await p.locator('#wiz-wege a[href="https://app.rentenuebersicht.de"]').count()) === 1, `${name}: Schritt 2 enthält Direktlink zur Rentenübersicht`);
      await p.click("#wiz-next");
      await p.click("#wiz-next");
      ok(await p.isVisible("#wiz-err"), `${name}: Pflichtfelder werden geprüft`);
      ok((await p.getAttribute("#geburtsdatum", "aria-invalid")) === "true" && (await p.evaluate(() => document.activeElement.id)) === "geburtsdatum", `${name}: fehlende Pflichtfelder markiert, erstes fehlendes Feld hat den Fokus`);
      await p.click("#geburtsdatum"); await p.keyboard.type("15031968");
      ok((await p.inputValue("#geburtsdatum")) === "15.03.1968", `${name}: Geburtsdatum ohne Punkte getippt, Punkte werden gesetzt`);
      await p.keyboard.press("Backspace"); await p.keyboard.press("Backspace"); await p.keyboard.press("Backspace"); await p.keyboard.press("Backspace"); await p.keyboard.press("Backspace");
      ok((await p.inputValue("#geburtsdatum")) === "15.03", `${name}: Löschen entfernt auch Punkte`);
      await p.keyboard.type("1968");
      ok((await p.inputValue("#geburtsdatum")) === "15.03.1968", `${name}: nach Löschen weiter tippen`);
      await p.click("#csv-box summary");
      await p.setInputFiles("#csv", { name: "export.csv", mimeType: "text/csv", buffer: Buffer.from("Anbieter;Art;Betrag\nDeutsche Rentenversicherung;erreicht;\"1.250,00\"\nDeutsche Rentenversicherung;Hochrechnung;\"1.780,00\"\n") });
      await p.click('#csv-tab button:has-text("1.250,00")');
      await p.click('#csv-tab button:has-text("1.780,00")');
      ok((await p.inputValue("#ri_anwartschaft")) === "1.250,00" && (await p.inputValue("#ri_prognose")) === "1.780,00", `${name}: CSV-Werte übernommen`);
      await p.fill("#wartezeit_heute", "38");
      await p.click("#wiz-next");
      ok(/Datum der Renteninformation/.test(await p.textContent("#wiz-err")), `${name}: Datum der Renteninformation ist Pflicht`);
      await p.fill("#ri_datum", "01.08.2026");
      await p.click("#wiz-next");
      ok((await p.inputValue("#kv_art")) === "gkv" && await p.isHidden("#optional > summary"), `${name}: Schritt 4 zeigt „gesetzlich“ vorausgewählt, ohne zweiten Aufklapp-Kasten`);
      await p.fill("#kinder", "1998, 2001");
      await p.click("#wiz-next");
      ok(await p.isVisible("#blick"), `${name}: Ergebnis nach Assistent sichtbar`);
      ok((await p.textContent("#h-netto")) !== "–", `${name}: Nettorente zählt sofort hoch, kein Strich mehr`);
      await p.waitForFunction(() => /[1-9]/.test(document.getElementById("h-netto").textContent));
      const netto = await p.textContent("#h-netto");
      ok(/[1-9]/.test(netto), `${name}: Nettorente angezeigt (${netto.trim()})`);
      ok((await p.textContent("#h-brutto")) === "1.780 €", `${name}: Brutto = Hochrechnung bei Regelalter`);
      ok((await p.locator("#faq-list details").count()) >= 10, `${name}: FAQ vorhanden`);
      ok((await p.locator("#faq-list .q a").count()) >= 15, `${name}: FAQ-Antworten mit Quellen`);
      ok((await p.locator("#r-tab tbody tr").count()) === 11, `${name}: Rechenweg mit 11 Schritten`);
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${name}: kein seitliches Scrollen`);
      await p.reload();
      ok(!(await p.isVisible("#wiz")) && (await p.textContent("#h-brutto")) === "1.780 €", `${name}: nach Neuladen direkt Übersicht mit gespeicherten Werten`);
      // Playwright fügt vor jedem Bild in WebKit selbst ein <style> ein. Die CSP der App blockt es, das zählte unten als Skriptfehler.
      if (!SAFARI) await p.screenshot({ path: path.join(process.env.SHOTS || "/tmp", `dprente-${name}.png`), fullPage: false });
      ok((await p.inputValue("#geburtsdatum")) === "15.03.1968", `${name}: Geburtsdatum in deutscher Schreibweise`);
      ok((await p.textContent("#h-beginn")) === "1. April 2035", `${name}: Rentenbeginn in Worten`);
      ok(!(await p.isVisible("#f-arten")) && !(await p.isVisible("#geburtsdatum")) && !(await p.isVisible("#faq-list")), `${name}: Start zeigt nur das Wichtigste, Details zugeklappt`);
      ok(/geboren 15\.03\.1968/.test(await p.textContent("#d-kurz")), `${name}: Kurzfassung der Angaben`);
      await p.click('#f-schnell button:has-text("Frühestmöglich")');
      const satz = await p.textContent("#f-satz");
      ok(/weniger/.test(satz) && /lebenslang/.test(satz), `${name}: Klartext-Satz zum früheren Beginn (${satz.slice(0, 50)})`);
      await p.click('#f-schnell button:has-text("Regelaltersgrenze")');
      ok(/Regelaltersgrenze/.test(await p.textContent("#f-satz")), `${name}: Schnellwahl Regelaltersgrenze`);
      await p.click("#f-minus");
      ok(/weniger/.test(await p.textContent("#f-satz")), `${name}: Ein Monat früher per Knopf`);
      ok(await p.evaluate(() => { scrollTo(0, 0); const r = (q) => document.querySelector(q).getBoundingClientRect(); return r("#drucken").top >= r("#frueher").bottom && r("#kalender").top >= r("#frueher").bottom && (innerWidth > 760 || r("#f-titel").bottom <= r("nav").top); }), `${name}: „Früher in Rente“ vor Drucken und Kalender${name === "iPhone" ? ", Überschrift beim Öffnen sichtbar" : ""}`);
      if (name === "iPhone") ok(await p.evaluate(() => getComputedStyle(document.querySelector("nav")).position === "fixed"), `${name}: Navigation unten am Handy`);
      if (name === "iPhone") ok((await p.locator("nav a.ziel .ic:visible").count()) === 4, `${name}: Navigation mit Symbolen`);
      // Regler: die Zahl folgt sofort, der Satz bleibt voll sichtbar, nichts verschiebt sich
      const zug = await p.evaluate(async () => {
        const s = document.querySelector("#f-slider"), y = (q) => Math.round(document.querySelector(q).getBoundingClientRect().top - s.getBoundingClientRect().top);
        const falsch = [], blass = [], lagen = new Set(), knopf = document.querySelector("#f-schnell button");
        for (let v = 0; v <= Number(s.max); v++) {
          s.value = v; s.dispatchEvent(new Event("input", { bubbles: true }));
          if (v % 8 === 0) await new Promise(requestAnimationFrame);
          const soll = document.querySelector("#f-netto").textContent, ist = document.querySelector("#f-gross").textContent;
          if (soll !== "–" && soll !== ist) falsch.push(`${ist} statt ${soll}`);
          if (getComputedStyle(document.querySelector("#f-satz")).opacity !== "1") blass.push(v);
          lagen.add(`${y("#f-gross")}/${y("#f-wz")}`);
        }
        return { falsch, blass, lagen: [...lagen], gleich: knopf.isConnected };
      });
      ok(!zug.falsch.length, `${name}: Netto folgt dem Regler sofort (${zug.falsch.slice(0, 2).join(", ") || "immer richtig"})`);
      ok(!zug.blass.length, `${name}: Satz verblasst beim Ziehen nicht`);
      ok(zug.lagen.length === 1, `${name}: beim Ziehen verschiebt sich nichts (${zug.lagen.join(", ")})`);
      ok(zug.gleich, `${name}: Schnellwahl behält ihre Knöpfe`);
      // Umentscheiden mitten im Hochzählen: weiter von der sichtbaren Zahl aus, ohne Sprung
      const sprung = await p.evaluate(async () => {
        const g = document.querySelector("#f-gross"), k = document.querySelectorAll("#f-schnell button"), bild = () => new Promise(requestAnimationFrame);
        const zahl = () => Number(g.textContent.replace(/\D/g, ""));
        k[0].click(); await new Promise((f) => setTimeout(f, 900));
        const start = zahl(); k[k.length - 1].click();
        const t0 = performance.now(); while (performance.now() - t0 < 150) await bild();
        const vorher = zahl(); k[0].click(); await bild();
        const nachher = zahl(); await new Promise((f) => setTimeout(f, 900));
        return { start, vorher, nachher, ende: zahl() };
      });
      ok(sprung.vorher > sprung.start && sprung.nachher <= sprung.vorher && sprung.ende === sprung.start, `${name}: Umentscheiden ohne Zahlensprung (${JSON.stringify(sprung)})`);
      await p.click("#quellen>summary");
      ok(await p.evaluate(() => { const s = document.querySelector("#quellen .scroll"); return s.scrollWidth <= s.clientWidth; }), `${name}: Rechenwerte vollständig lesbar, nichts abgeschnitten`);
      await p.click("#quellen>summary");
      await p.click("#d-box summary");
      await p.fill("#geburtsdatum", "15.01.1962");
      await p.fill("#wartezeit_heute", "1");
      const fe = (await p.isVisible("#fehler")) ? await p.textContent("#fehler") : "";
      ok(fe.includes("nicht möglich"), `${name}: Wartezeit unter 5 Jahren zeigt Hinweis statt Absturz (${fe.trim().slice(0, 60)})`);
      // Betriebsrenten: zwei Verträge eintragen, Brutto steigt um die Summe, Netto steigt weniger (KV/PV/Steuer), bleibt nach Neuladen
      if (!(await p.isVisible("#bav-neu"))) await p.click("#d-box summary");
      await p.fill("#geburtsdatum", "15.03.1968"); await p.fill("#wartezeit_heute", "38"); await p.waitForTimeout(900);
      const bruttoVor = await p.textContent("#h-brutto");
      await p.click("#bav-neu"); await p.fill(".bav-zeile:nth-child(1) .bav-name", "VBL Ost"); await p.fill(".bav-zeile:nth-child(1) .bav-betrag", "300");
      await p.click("#bav-neu"); await p.fill(".bav-zeile:nth-child(2) .bav-name", "Pensionskasse"); await p.fill(".bav-zeile:nth-child(2) .bav-betrag", "100");
      await p.waitForTimeout(900);
      const zahlAus = (t) => Number(t.replace(/[^0-9,]/g, "").replace(",", "."));
      const bruttoNach = await p.textContent("#h-brutto");
      ok(Math.round((zahlAus(bruttoNach) - zahlAus(bruttoVor)) * 100) === 40000, `${name}: Betriebsrenten erhöhen das Brutto um 400 € (${bruttoVor} → ${bruttoNach})`);
      ok(/Betriebsrenten 400 €/.test(await p.textContent("#h-leg")), `${name}: Zusammensetzung nennt die Betriebsrenten`);
      await p.reload(); await p.waitForTimeout(500);
      ok((await p.locator(".bav-zeile").count()) === 2 && (await p.inputValue(".bav-zeile:nth-child(1) .bav-name")) === "VBL Ost", `${name}: Betriebsrenten bleiben gespeichert`);
      if (!(await p.isVisible(".bav-weg"))) await p.click("#d-box summary");
      await p.click(".bav-zeile:nth-child(2) .bav-weg"); await p.click(".bav-zeile:nth-child(1) .bav-weg"); await p.waitForTimeout(900);
      ok((await p.textContent("#h-brutto")) === bruttoVor, `${name}: Entfernen stellt den alten Wert wieder her`);
      ok((await p.getAttribute("#kv_zusatz", "placeholder")) === "2,9", `${name}: Zusatzbeitrag-Vorgabe aus params.js`);
      ok((await p.textContent("#v-nr")).startsWith(/version: "([0-9.]+)"/.exec(fs.readFileSync(path.join(root, "version.js"), "utf8"))[1]) && /aktuell/.test(await p.textContent("#v-status")), `${name}: Version unten angezeigt und als aktuell geprüft`);
      await p.route("**/version.js?pruefen=*", (rt) => rt.fulfill({ contentType: "text/javascript", body: 'self.DP_VERSION = { version: "9.9", commit: "abc1234", nummer: 99, datum: "2030-01-01" };' }));
      await p.click("#v-pruefen");
      await p.waitForSelector("#v-update", { state: "visible" });
      ok(/Version 9\.9 \(abc1234\) ist verfügbar/.test(await p.textContent("#v-status")), `${name}: neue Version auf GitHub wird erkannt, Knopf zum Aktualisieren erscheint`);
      // Aktualisieren: lädt neu; bleibt die alte Version, wird einmal hart neu geladen und dann ehrlich gemeldet
      await Promise.all([p.waitForURL(/hart=1/, { timeout: 15000 }).catch(() => {}), p.click("#v-update")]);
      await p.waitForFunction(() => !location.search && /nicht geklappt/.test(document.getElementById("v-status").textContent), null, { timeout: 15000 }).catch(() => {});
      ok(/nicht geklappt/.test(await p.textContent("#v-status")) && !(await p.evaluate(() => location.search)), `${name}: Aktualisieren lädt neu, Fehlschlag wird gemeldet, Adresse wieder sauber`);
      await p.unroute("**/version.js?pruefen=*");
      // SEC-005: ein fremder Link mit ?aktualisiert löscht nichts und meldet keinen Fehlschlag, er säubert nur die Adresse
      await p.evaluate(() => sessionStorage.clear());
      await p.goto(url.replace("index.html", "") + "?aktualisiert=9999"); await p.waitForTimeout(500);
      ok(!/hart=1/.test(p.url()) && !(await p.evaluate(() => location.search)) && !/nicht geklappt/.test(await p.textContent("#v-status")), `${name}: fremder Aktualisieren-Link verwirft nichts`);
      // Farbschema: Umschalter wechselt hell/dunkel, Wahl bleibt nach Neuladen erhalten
      const bg = () => p.evaluate(() => getComputedStyle(document.body).backgroundColor);
      const vorher = await bg();
      await p.locator("button.thema:visible").first().click();
      const nachher = await bg();
      ok(vorher !== nachher, `${name}: Umschalter ändert das Farbschema (${vorher} → ${nachher})`);
      await p.reload(); await p.waitForTimeout(300);
      ok((await bg()) === nachher, `${name}: Farbschema bleibt nach Neuladen`);
      await p.locator("button.thema:visible").first().click();
      ok((await bg()) === vorher, `${name}: zurück zum System-Schema`);
      ok(errs.length === 0, `${name}: keine Skriptfehler ${errs.join(" | ")}`);
      await ctx.close();
    }
    // Renteninformation einlesen: PDF mit Textebene und Foto (Texterkennung), alles lokal
    {
      const brief = `<html><body style="font:16px Arial;padding:40px;width:700px;background:#fff;color:#000"><p>Deutsche Rentenversicherung Bund · Berlin, 01.08.2026</p><h2>Renteninformation</h2>
        <h3>Rente wegen voller Erwerbsminderung</h3><p>Wären Sie heute voll erwerbsgemindert, bekämen Sie eine monatliche Rente von 1.402,17 EUR.</p>
        <h3>Höhe Ihrer künftigen Regelaltersrente</h3><p>Sollten bis zum Erreichen der Regelaltersgrenze Beiträge wie im Durchschnitt der letzten fünf Kalenderjahre gezahlt werden, bekämen Sie eine monatliche Rente von 1.780,45 EUR.</p>
        <p>Ihre bereits erreichte Rentenanwartschaft entspräche einer monatlichen Rente von 1.250,10 EUR.</p></body></html>`;
      const hilf = await vorlagen.newPage(); await hilf.setContent(brief);
      const pdf = await hilf.pdf({ format: "A4" }); const png = await hilf.screenshot({ fullPage: true }); await hilf.close();
      const ctx = await b.newContext(GROSS); const p = await ctx.newPage();
      const errs = []; p.on("pageerror", (e) => errs.push(e.message));
      const fremd = []; p.on("request", (r) => { if (!r.url().startsWith("http://localhost") && !r.url().startsWith("data:") && !r.url().startsWith("blob:")) fremd.push(r.url()); });
      await p.goto(url); await p.click("#wiz-skip"); await p.click("#d-box summary");
      await p.setInputFiles("#ri-datei", { name: "brief.pdf", mimeType: "application/pdf", buffer: pdf });
      await p.waitForSelector("#ri-vorschlag:not([hidden])", { timeout: 30000 });
      ok((await p.inputValue("#ri-w-ri_anwartschaft")) === "1.250,10" && (await p.inputValue("#ri-w-ri_prognose")) === "1.780,45" && (await p.inputValue("#ri-w-ri_datum")) === "01.08.2026", "Einlesen PDF: Anwartschaft, Hochrechnung und Datum gefunden, Erwerbsminderungsrente nicht verwechselt");
      ok((await p.inputValue("#ri_anwartschaft")) !== "1.250,10", "Einlesen: nichts wird vor „Übernehmen“ ins Formular geschrieben");
      await p.click("#ri-uebernehmen"); await p.waitForTimeout(200);
      ok((await p.inputValue("#ri_anwartschaft")).startsWith("1.250,1") && (await p.inputValue("#ri_prognose")).startsWith("1.780,45"), "Einlesen: nach „Übernehmen“ stehen die Werte im Formular");
      await p.setInputFiles("#ri-datei", { name: "foto.png", mimeType: "image/png", buffer: png });
      await p.waitForSelector("#ri-vorschlag:not([hidden])", { timeout: 120000 });
      const a = await p.inputValue("#ri-w-ri_anwartschaft"), h = await p.inputValue("#ri-w-ri_prognose");
      console.log("  Texterkennung Foto:", a, "/", h, "/", await p.inputValue("#ri-w-ri_datum"));
      ok(a === "1.250,10" && h === "1.780,45", "Einlesen Foto: Texterkennung findet beide Beträge");
      // Großes Foto (über 3000 px): wird vor der Texterkennung verkleinert und trotzdem gelesen
      {
        const gctx = await vorlagen.newContext({ deviceScaleFactor: 5 }); const g = await gctx.newPage(); await g.setContent(brief);
        const gross = await g.screenshot({ fullPage: true }); await gctx.close();
        const breite = gross.readUInt32BE(16);
        await p.click("#ri-verwerfen"); await p.waitForSelector("#ri-vorschlag", { state: "hidden" });
        await p.setInputFiles("#ri-datei", { name: "gross.png", mimeType: "image/png", buffer: gross });
        await p.waitForSelector("#ri-vorschlag:not([hidden])", { timeout: 120000 });
        ok(breite > 3000 && (await p.inputValue("#ri-w-ri_anwartschaft")) === "1.250,10", `Einlesen großes Foto (${breite} px breit): verkleinert und gelesen`);
      }
      // Layout wie im echten Brief (anonymisiert): Beträge im Kasten rechts, im PDF-Text gesammelt hinter den Beschriftungen
      const brief2 = `<html><body style="font:14px Arial;padding:40px;width:700px;background:#fff;color:#000"><p>Datum 03.06.2026</p><h2>Ihre Renteninformation</h2>
        <p>Ihre Regelaltersrente würde am 01.04.2035 beginnen.</p>
        <div style="display:grid;grid-template-columns:480px 160px"><div><b>Rente wegen voller Erwerbsminderung</b><br>bekämen Sie von uns eine monatliche Rente von:<br><b>Höhe Ihrer künftigen Regelaltersrente</b><br>Ihre bislang erreichte Rentenanwartschaft entspräche nach heutigem Stand<br>einer monatlichen Rente von:<br>Sollten bis zum Rentenbeginn Beiträge wie im Durchschnitt der letzten fünf<br>Kalenderjahre gezahlt werden, bekämen Sie eine monatliche Rente von:</div>
        <div style="border:1px solid #000;text-align:right;padding-top:18px;line-height:2.2">1.512,40 EUR<br><br>1.223,73 EUR<br><br>1.498,02 EUR</div></div>
        <p>Der aktuelle Rentenwert beträgt zurzeit 40,79 EUR.</p><p>Bisher haben wir folgende Beiträge erhalten: Von Ihnen 101.234,56 EUR, Von Ihrem/n Arbeitgeber/n 99.876,54 EUR. Entgeltpunkte insgesamt 30,0007</p></body></html>`;
      const hilf2 = await vorlagen.newPage(); await hilf2.setContent(brief2);
      const pdf2 = await hilf2.pdf({ format: "A4" }); await hilf2.close();
      await p.fill("#geburtsdatum", "15.03.1968");
      await p.setInputFiles("#ri-datei", { name: "brief2.pdf", mimeType: "application/pdf", buffer: pdf2 });
      await p.waitForSelector("#ri-vorschlag:not([hidden])", { timeout: 30000 });
      ok((await p.inputValue("#ri-w-ri_anwartschaft")) === "1.223,73" && (await p.inputValue("#ri-w-ri_prognose")) === "1.498,02", "Einlesen PDF (Kasten-Layout): Anwartschaft und Hochrechnung richtig zugeordnet");
      ok(await p.isChecked("#ri-cb-ri_rentenwert"), "Einlesen: Rentenwert passend zum Datum ist angehakt");
      const kt = await p.textContent("#ri-kontrolle");
      ok(/Beginn der Regelaltersrente laut Schreiben: 01\.04\.2035 \(stimmt/.test(kt) && /Bisher eingezahlte Beiträge: 201\.111,10/.test(kt), "Einlesen: Beginn mit eigener Rechnung verglichen, Beiträge angezeigt");
      await p.click("#ri-verwerfen");
      // Renteninformation von vor Juli 2025: kein Rentenwert hinterlegt, Einlesen darf nicht abbrechen
      const alt = brief2.replace("Datum 03.06.2026", "Datum 15.03.2025").replace("40,79 EUR", "39,32 EUR");
      const hilf3 = await vorlagen.newPage(); await hilf3.setContent(alt);
      const pdf3 = await hilf3.pdf({ format: "A4" }); await hilf3.close();
      await p.setInputFiles("#ri-datei", { name: "alt.pdf", mimeType: "application/pdf", buffer: pdf3 });
      await p.waitForSelector("#ri-vorschlag:not([hidden])", { timeout: 30000 });
      ok((await p.inputValue("#ri-w-ri_anwartschaft")) === "1.223,73" && (await p.inputValue("#ri-w-ri_datum")) === "15.03.2025", "Einlesen: Renteninformation von vor Juli 2025 wird gelesen");
      ok(await p.isChecked("#ri-cb-ri_rentenwert") && /kein Rentenwert hinterlegt/.test(await p.textContent("#ri-hinweise")), "Einlesen: ohne hinterlegten Rentenwert wird der aus dem Schreiben angehakt, mit Hinweis");
      await p.click("#ri-verwerfen");
      ok(fremd.length === 0, "Einlesen: keine Anfrage an fremde Hosts " + fremd.join(" "));
      ok(errs.length === 0, "Einlesen: keine Skriptfehler " + errs.join(" | "));
      await ctx.close();
    }
    // Einlesen als Startpunkt: im Assistenten gleich auf der ersten Seite
    {
      const ctx = await b.newContext(GROSS); const p = await ctx.newPage();
      await p.goto(url);
      const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click("#wiz-einlesen")]);
      ok(!!fc && await p.isVisible("#ri-box") && /Schritt 3/.test(await p.textContent("#wiz-pos")), "Einlesen von der ersten Seite: Dateiauswahl öffnet sich, Schritt 3 mit Einlesen");
      await p.goto(url); await p.click("#wiz-skip");
      ok(await p.isHidden("#partner-neu"), "Paare: mit Beispielwerten keine Partnerin oder kein Partner anlegbar");
      await ctx.close();
    }
    // Erinnerungen, Paare, Drucken, Kalender
    {
      const ctx = await b.newContext({ ...GROSS, reducedMotion: "reduce", acceptDownloads: true }); const p = await ctx.newPage();
      const errs = []; p.on("pageerror", (e) => errs.push(e.message));
      await p.goto(url);
      await p.evaluate(() => { localStorage.clear(); localStorage.setItem("dprente.assistent.fertig", "1"); localStorage.setItem("dprente.rentenwert.gesehen", "2025-07-01");
        localStorage.setItem("dprente.profil.v1", JSON.stringify({ geburtsdatum: "1968-03-15", ri_datum: "2025-08-01", ri_anwartschaft: 1250, ri_prognose: 1780, wartezeit_heute: 38, kinder: "1998", kv_art: "gkv", betriebsrenten: [{ name: "VBL", betrag: 300, art: "vbl", steuer: "voll" }] })); });
      await p.reload();
      const hb = await p.textContent("#h-brief");
      ok(/1\.780 € Hochrechnung laut Brief \+ \d+ € Rentenerhöhung seit dem Brief/.test(hb) && /40,79 € → 42,52 €/.test(hb), "Ergebnis: Unterschied zum Brief wird erklärt (" + hb + ")");
      const er = await p.textContent("#erinnerungen");
      ok(/neuer aktueller Rentenwert/.test(er) && /Ihre Renteninformation ist vom 01\.08\.2025/.test(er), "Erinnerungen: neuer Rentenwert und alte Renteninformation werden gemeldet");
      await p.click('#erinnerungen button:has-text("Verstanden")');
      ok(!/neuer aktueller Rentenwert/.test(await p.textContent("#erinnerungen")) && (await p.evaluate(() => localStorage.getItem("dprente.rentenwert.gesehen"))) > "2025-07-01", "Erinnerungen: „Verstanden“ blendet den Hinweis dauerhaft aus");
      const eur = (t) => Number(t.replace(/[^\d]/g, ""));
      await p.click('#f-schnell button:has-text("Regelaltersgrenze")');
      const wann = await p.textContent("#f-wann");
      await p.click("#d-box summary"); await p.fill("#wartezeit_heute", "39"); await p.waitForTimeout(200);
      ok((await p.textContent("#f-wann")) === wann, "Früher in Rente: gewählter Beginn bleibt bei Eingaben erhalten");
      const sie = eur(await p.textContent("#h-netto"));
      ok(await p.isHidden("#paar") && await p.isHidden("#p-wahl-blick"), "Paare: ohne Partner/in nur eine Rente");
      await p.click("#partner-neu");
      ok((await p.textContent("#h-wer")) === "Rente Partner/in" && await p.isVisible("#p-wahl-blick"), "Paare: Umschalter erscheint, Ansicht Partner/in");
      for (const [f, v] of [["geburtsdatum", "01.06.1970"], ["ri_datum", "01.08.2026"], ["ri_anwartschaft", "900"], ["ri_prognose", "1100"], ["wartezeit_heute", "30"]]) await p.fill("#" + f, v);
      await p.waitForTimeout(300);
      const partner = eur(await p.textContent("#h-netto"));
      const gemeinsam = eur(await p.textContent("#paar-netto"));
      ok(partner > 0 && partner !== sie && Math.abs(gemeinsam - (sie + partner)) <= 1, `Paare: gemeinsames Netto = Summe (${sie} + ${partner} ≈ ${gemeinsam})`);
      await p.click('#p-wahl-daten button[data-p="0"]');
      ok(eur(await p.textContent("#h-netto")) === sie && (await p.inputValue("#ri_anwartschaft")).startsWith("1.250"), "Paare: Umschalten zeigt wieder die eigenen Angaben");
      await p.reload();
      ok(await p.isVisible("#paar") && eur(await p.textContent("#paar-netto")) === gemeinsam, "Paare: Partner/in bleibt nach Neuladen gespeichert");
      ok(!/Steuererklärung|Splitting/.test(await p.textContent("#paar")), "Paare: ohne Ehe kein Wort zum Splitting");
      await p.check("#verheiratet");
      const mitSplit = eur(await p.textContent("#paar-netto"));
      ok(mitSplit > gemeinsam && /weniger Steuer im Monat/.test(await p.textContent("#paar-teile")) && /Splitting/.test(await p.textContent("#paar-notiz")), `Paare verheiratet: Splitting senkt die Steuer und wird gezeigt (${gemeinsam} → ${mitSplit})`);
      const teile = await p.textContent("#paar-teile");
      const zahlen = (teile.match(/[\d.]+ €/g) || []).map((t) => Number(t.replace(/[^\d]/g, "")));
      ok(zahlen.length === 4 && zahlen[0] + zahlen[1] + zahlen[2] === zahlen[3] && zahlen[3] === mitSplit && /ab \d+\. \w+ \d{4}/.test(await p.textContent("#paar-ab")), `Paare: gemeinsames Netto als nachrechenbare Rechnung mit „ab …“ (${teile})`);
      await p.evaluate(() => { window.print = () => { window.gedruckt = true; }; });
      await p.click("#drucken");
      const dr = await p.textContent("#druck");
      ok(await p.evaluate(() => window.gedruckt === true) && /Zusammenfassung/.test(dr) && /Partner\/in/.test(dr) && /Gemeinsam/.test(dr), "Drucken: Zusammenfassung mit beiden Renten und gemeinsamem Netto");
      await p.emulateMedia({ media: "print" });
      ok(await p.isVisible("#druck") && await p.isHidden("#blick") && await p.isHidden("nav"), "Drucken: im Druck nur die Zusammenfassung");
      if (!SAFARI) await p.pdf({ format: "A4" }).then((buf) => ok((buf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length === 1, "Drucken: Zusammenfassung passt auf eine Seite"));
      await p.emulateMedia({ media: "screen" });
      ok(await p.isHidden("#druck"), "Drucken: am Bildschirm unsichtbar");
      const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#kalender")]);
      const ics = fs.readFileSync(await dl.path(), "utf8");
      // nach der Browser-Uhr (heute), nicht nach der Uhr des Testrechners
      const jetzt = heute.slice(5, 7) + heute.slice(8, 10), jahr = Number(heute.slice(0, 4));
      const juli = `${jetzt < "0701" ? jahr : jahr + 1}0701`;
      ok(ics.split("\r\n").every((z) => Buffer.byteLength(z) <= 75) && /\r\n /.test(ics), "Kalender: lange Zeilen nach RFC 5545 gefaltet");
      ok(dl.suggestedFilename() === "dprente-erinnerungen.ics" && (ics.match(/BEGIN:VEVENT/g) || []).length === 3 && ics.includes(`DTSTART;VALUE=DATE:${juli}`) && ics.includes("RRULE:FREQ=YEARLY") && ics.includes("\r\n"), "Kalender: .ics mit Rentenwert-Termin und je Person einem Termin für die Renteninformation");
      await p.click('#p-wahl-blick button[data-p="1"]');
      await p.evaluate(() => localStorage.setItem("dprente.erinnerung.ri1", "2025-01-15"));
      await p.click("#partner-weg");
      ok((await p.evaluate(() => localStorage.getItem("dprente.erinnerung.ri1"))) === null, "Paare: Partner/in entfernen löscht auch das Datum der ausgeblendeten Erinnerung");
      ok(await p.isHidden("#paar") && (await p.textContent("#h-wer")) === "Ihre Rente" && (await p.evaluate(() => localStorage.getItem("dprente.profil2.v1") || localStorage.getItem("dprente.paar.verheiratet"))) === null, "Paare: Partner/in entfernen löscht die Angaben");
      // Meine Angaben löschen: erst Rückfrage, dann löschen, „Rückgängig“ holt alles zurück
      await p.evaluate(() => { document.getElementById("d-box").open = true; });
      const vorLoeschen = await p.evaluate(() => localStorage.getItem("dprente.profil.v1"));
      await p.click("#reset");
      ok(await p.isVisible("#loeschen-frage") && (await p.evaluate(() => localStorage.getItem("dprente.profil.v1"))) === vorLoeschen, "Löschen: erst eine Rückfrage, noch nichts gelöscht");
      await p.click("#loeschen-nein");
      ok(await p.isHidden("#loeschen-frage") && (await p.evaluate(() => localStorage.getItem("dprente.profil.v1"))) === vorLoeschen, "Löschen: Abbrechen lässt alles stehen");
      const riDaten = () => p.evaluate(() => [0, 1].map((i) => localStorage.getItem("dprente.erinnerung.ri" + i)).join());
      await p.evaluate(() => { localStorage.setItem("dprente.erinnerung.ri0", "2025-01-15"); localStorage.setItem("dprente.erinnerung.ri1", "2025-02-15"); });
      await p.click("#reset"); await p.click("#loeschen-ja");
      ok((await riDaten()) === ",", "Löschen: auch das Datum ausgeblendeter Erinnerungen ist weg");
      ok((await p.evaluate(() => localStorage.getItem("dprente.profil.v1"))) === null && await p.isVisible("#geloescht") && await p.isVisible("#beispiel"), "Löschen: nach „Ja, löschen“ weg, Beispielwerte und „Rückgängig“ sichtbar");
      await p.click("#rueckgaengig");
      ok((await riDaten()) === "2025-01-15,2025-02-15", "Löschen: „Rückgängig“ stellt auch ausgeblendete Erinnerungen wieder her");
      ok((await p.evaluate(() => localStorage.getItem("dprente.profil.v1"))) === vorLoeschen && await p.isHidden("#geloescht") && await p.isHidden("#beispiel") && (await p.inputValue("#ri_anwartschaft")).startsWith("1.250"), "Löschen: „Rückgängig“ stellt die Angaben wieder her");
      ok(errs.length === 0, "Erweiterungen: keine Skriptfehler " + errs.join(" | "));
      await ctx.close();
    }
    // Druck: früherer Beginn ohne Abschlag (45 Versicherungsjahre) zeigt „Abschlag: keiner“, nicht „Zuschlag 0 %“.
    // Jahrgang 1964: abschlagsfrei erst mit 65 (2029), frühestmöglich mit 63 – beide Knöpfe gibt es auch noch, wenn die Uhr in 2027 steht
    // (beim früheren Jahrgang 1962 lag „ohne Abschlag“ ab 2027 schon in der Vergangenheit und fiel mit „Frühestmöglich“ zusammen).
    {
      const ctx = await b.newContext({ ...GROSS, reducedMotion: "reduce" }); const p = await ctx.newPage();
      await p.goto(url);
      await p.evaluate(() => { localStorage.clear(); localStorage.setItem("dprente.assistent.fertig", "1");
        localStorage.setItem("dprente.profil.v1", JSON.stringify({ geburtsdatum: "1964-05-10", ri_datum: "2026-08-01", ri_anwartschaft: 1700, ri_prognose: 1800, wartezeit_heute: 45, kv_art: "gkv" })); });
      await p.reload();
      await p.click('#f-schnell button:has-text("Frühestens ohne Abschlag")');
      await p.evaluate(() => { window.print = () => {}; }); await p.click("#drucken");
      const dr = await p.textContent("#druck");
      ok(/Gewählter Beginn/.test(dr) && /Abschlagkeiner/.test(dr) && !/Zuschlag/.test(dr), "Drucken: früherer Beginn ohne Abschlag zeigt „Abschlag: keiner“");
      // Veraltete Werte (bis der neue Wert eingetragen ist): Druck sagt es wie #h-veraltet, sonst kein Wort
      const alt = await p.isVisible("#h-veraltet"), altText = await p.textContent("#h-veraltet");
      ok(/Neuere Werte sind hier noch nicht eingetragen/.test(dr) === alt && (!alt || dr.includes(altText)), `Drucken: Hinweis auf veraltete Werte nur, wenn er auch oben steht (${alt ? "angezeigt" : "keiner"})`);
      // Weit nach jedem Stand: der Hinweis nennt Rentenwert und Tarif, FAQ und Quellentabelle nennen das heutige Jahr
      await ctx.clock.setFixedTime(new Date("2028-07-02T12:00:00"));
      await p.reload();
      const { rentenwerte, steuer } = require("../params.js");
      if (rentenwerte.at(-1).ab < "2028-01-01" && steuer.tarife.at(-1).jahr < 2028) {
        const h = await p.isVisible("#h-veraltet") ? await p.textContent("#h-veraltet") : "";
        ok(/Rentenwert vom 01\.07\.\d{4}/.test(h) && /Einkommensteuertarif \d{4}/.test(h), `Veraltete Werte: Hinweis nennt Rentenwert und Tarif (${h})`);
      }
      ok(/Rentenbeginn 2028/.test(await p.textContent("#faq-list")) && /\(2028\)/.test(await p.textContent("#q-tab")), "Besteuerungsanteil: FAQ und Quellentabelle nennen das heutige Jahr");
      await ctx.close();
    }
    // Sicherung als Datei und Hinweis in Safari (die iPhone-Kennung meldet Safari, auch in Chromium)
    {
      const ctx = await b.newContext({ ...devices["iPhone 13"], acceptDownloads: true }); const p = await ctx.newPage();
      const errs = []; p.on("pageerror", (e) => errs.push(e.message));
      const p0 = { geburtsdatum: "1968-03-15", ri_datum: "2026-08-01", ri_anwartschaft: 1250, ri_prognose: 1780, wartezeit_heute: 38, kv_art: "gkv" };
      const p1 = { ...p0, geburtsdatum: "1970-06-01", ri_anwartschaft: 900, ri_prognose: 1100 };
      await p.goto(url); await p.click("#wiz-skip");
      ok(await p.isHidden("#safari-hinweis"), "Safari-Hinweis: nicht bei Beispielwerten");
      for (const id of ["#sicherung-datei", "#csv"]) await p.setInputFiles(id, { name: "leer.txt", mimeType: "text/plain", buffer: Buffer.from("x") });
      ok((await p.evaluate(() => localStorage.getItem("dprente.profil.v1"))) === null && await p.isVisible("#beispiel"), "Datei wählen: Beispielwerte werden nicht als eigene Angaben gespeichert");
      await p.evaluate(([a, c]) => { localStorage.setItem("dprente.profil.v1", JSON.stringify(a)); localStorage.setItem("dprente.profil2.v1", JSON.stringify(c)); localStorage.setItem("dprente.paar.verheiratet", "1"); }, [p0, p1]);
      await p.reload();
      ok(await p.isVisible("#safari-hinweis"), "Safari-Hinweis: erscheint mit eigenen Angaben");
      await p.locator("#safari-hinweis").scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(process.env.SHOTS || "/tmp", "dprente-safari-hinweis.png") });
      await p.click("#safari-schutz");
      ok(await p.isVisible("#safari-schritte") && (await p.evaluate(() => document.activeElement.id)) === "sichern", "Safari-Hinweis: führt zu den Schritten und zu „Angaben sichern“");
      const vorher = await p.textContent("#paar-netto");
      const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#sichern")]);
      const inhalt = fs.readFileSync(await dl.path());
      ok(/^dprente-sicherung-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()) && JSON.parse(inhalt).personen.length === 2, `Sicherung: Datei mit beiden Personen (${dl.suggestedFilename()})`);
      await p.waitForTimeout(600); await p.screenshot({ path: path.join(process.env.SHOTS || "/tmp", "dprente-sicherung.png") });
      const datei = (buffer) => p.setInputFiles("#sicherung-datei", { name: "s.json", mimeType: "application/json", buffer });
      // Laden über vorhandene Angaben: erst Rückfrage
      await p.fill("#ri_prognose", "2.000,00"); await datei(inhalt); await p.waitForSelector("#sicherung-frage:not([hidden])");
      await p.click("#sicherung-nein");
      ok((await p.inputValue("#ri_prognose")) === "2.000,00", "Sicherung laden: Abbrechen lässt alles stehen");
      await datei(inhalt); await p.click("#sicherung-ja");
      ok((await p.inputValue("#ri_prognose")) === "1.780,00" && (await p.textContent("#paar-netto")) === vorher, "Sicherung laden: ersetzt die Angaben beider Personen");
      await p.evaluate(() => { document.getElementById("safari-ok").click(); }); await p.reload();
      ok(await p.isHidden("#safari-hinweis"), "Safari-Hinweis: bleibt nach „Ausblenden“ weg");
      // Neues Gerät (oder Home-Bildschirm): im Assistenten laden, falsche Datei wird erklärt
      await p.evaluate(() => localStorage.clear()); await p.reload();
      ok(await p.isHidden("#safari-hinweis"), "Safari-Hinweis: nicht ohne Angaben");
      await datei(Buffer.from("{}"));
      await p.waitForSelector("#wiz-err:not([hidden])");
      ok(/keine Sicherung von dpRente/.test(await p.textContent("#wiz-err")), "Sicherung laden: fremde Datei wird abgelehnt");
      const [wahl] = await Promise.all([p.waitForEvent("filechooser"), p.click("#wiz-sicherung")]);
      await wahl.setFiles({ name: "s.json", mimeType: "application/json", buffer: inhalt });
      await p.waitForSelector("#wiz", { state: "hidden" });
      ok((await p.textContent("#paar-netto")) === vorher && await p.isHidden("#beispiel"), "Sicherung laden: im Assistenten, beide Renten sofort da");
      await p.reload();
      ok((await p.textContent("#paar-netto")) === vorher, "Sicherung laden: nach Neuladen noch gespeichert");
      ok(errs.length === 0, "Sicherung: keine Skriptfehler " + errs.join(" | "));
      await ctx.close();
    }
    // Nie fremde oder erfundene Beträge als eigene zeigen: unvollständige Angaben, Hilfsfelder, Einlesen über das Beispiel
    {
      const gut = { geburtsdatum: "1968-03-15", ri_datum: "2026-08-01", ri_anwartschaft: 1250, ri_prognose: 1780, wartezeit_heute: 38, kv_art: "gkv" };
      const halb = { ...gut, ri_prognose: "" };
      const sicherung = (...personen) => ({ name: "s.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ app: "dpRente", format: 1, erstellt: "2026-12-20", personen })) });
      const seite = async (start) => {
        const ctx = await b.newContext(devices["iPhone 13"]); const p = await ctx.newPage();
        const errs = []; p.on("pageerror", (e) => errs.push(e.message));
        await p.goto(url);
        if (start) { await p.evaluate((x) => x.forEach((q, i) => localStorage.setItem(["dprente.profil.v1", "dprente.profil2.v1"][i], JSON.stringify(q))), start); await p.reload(); } else await p.click("#wiz-skip");
        return { p, ende: async (m) => { ok(errs.length === 0, `${m}: keine Skriptfehler ${errs.join(" | ")}`); await ctx.close(); } };
      };
      const profil = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("dprente.profil.v1")));
      const leer = async (p) => (await p.waitForTimeout(800), await p.evaluate(() => ["h-netto", "h-brutto", "h-beginn", "f-gross", "f-netto"].every((id) => document.getElementById(id).textContent === "–") && !document.querySelector("#r-tab tbody tr") && !/\d/.test(document.getElementById("h-leg").textContent)) && await p.isVisible("#h-offen") && await p.isDisabled("#f-slider"));

      let { p, ende } = await seite();
      await p.setInputFiles("#sicherung-datei", sicherung(halb)); await p.waitForSelector("#beispiel", { state: "hidden" });
      ok(await leer(p), "Unvollständige Sicherung über dem Beispiel: keine Beträge des Beispiels");
      await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: path.join(process.env.SHOTS || "/tmp", "dprente-offen.png") });
      await p.click("#h-offen-los");
      ok((await p.evaluate(() => document.activeElement.id)) === "ri_prognose", "„Angaben ergänzen“ führt zum fehlenden Feld");
      await p.fill("#ri_prognose", "1.780,00");
      ok(await p.isHidden("#h-offen") && (await p.textContent("#h-brutto")) === "1.780 €" && await p.isEnabled("#f-slider"), "Nach dem Ergänzen ist das Ergebnis da");
      await ende("Unvollständige Sicherung");

      ({ p, ende } = await seite([gut, halb]));
      const eigen = await p.textContent("#h-brutto"); await p.click('#p-wahl-blick [data-p="1"]');
      ok(eigen === "1.780 €" && await leer(p), "Unvollständige Angaben Partner/in: nicht der eigene Betrag unter „Partner/in“");
      await p.click('#p-wahl-blick [data-p="0"]');
      ok((await p.textContent("#h-brutto")) === eigen && await p.isHidden("#h-offen"), "Zurück zu „Sie“: Ergebnis wieder da");
      // Gewählter Beginn bleibt, auch wenn ein Feld zwischendurch leer ist
      await p.click("#f-plus"); const wann = await p.textContent("#f-wann");
      await p.fill("#ri_prognose", ""); ok(await leer(p), "Pflichtfeld geleert: kein altes Ergebnis");
      await p.fill("#ri_prognose", "1.800,00");
      ok((await p.textContent("#f-wann")) === wann, "Gewählter Beginn bleibt über ein leeres Feld hinweg");
      // Ungültiger Wert: nicht stillschweigend aus der Sicherung lassen
      await p.fill("#ri_prognose", "1500000"); await p.evaluate(() => { document.getElementById("sicherung-box").open = true; });
      await Promise.all([p.waitForEvent("download"), p.click("#sichern")]);
      ok(/Nicht enthalten/.test(await p.textContent("#sicherung-msg")), "Sichern mit ungültigem Feld: wird gesagt");
      await ende("Paar unvollständig");

      ({ p, ende } = await seite());
      await p.evaluate(() => { for (const id of ["d-box", "wz-hilfe"]) document.getElementById(id).open = true; });
      await p.fill("#wz-seit", "1990");
      ok((await profil(p)) === null && await p.isVisible("#beispiel"), "Schätzhilfe ausfüllen macht das Beispiel nicht zu eigenen Angaben");
      const hilf = await vorlagen.newPage(); await hilf.setContent("<p>Datum 01.08.2026</p><p>Höhe Ihrer künftigen Regelaltersrente</p><p>Ihre bislang erreichte Rentenanwartschaft entspräche einer monatlichen Rente von: 1.111,11 EUR</p><p>Sollten bis zur Regelaltersgrenze Beiträge wie im Durchschnitt der letzten fünf Kalenderjahre gezahlt werden, bekämen Sie eine monatliche Rente von: 2.222,22 EUR</p>");
      const brief = { name: "b.pdf", mimeType: "application/pdf", buffer: await hilf.pdf() }; await hilf.close();
      await p.setInputFiles("#ri-datei", brief); await p.waitForSelector("#ri-vorschlag:not([hidden])", { timeout: 30000 });
      ok(/Geburtsdatum/.test(await p.textContent("#ri-info")), "Einlesen über dem Beispiel: Geburtsdatum gilt als fehlend");
      await p.click("#ri-cb-ri_datum"); await p.click("#ri-verwerfen");
      ok((await profil(p)) === null && await p.isVisible("#beispiel"), "Einlesen verworfen: Beispiel bleibt Beispiel");
      await p.setInputFiles("#ri-datei", brief); await p.waitForSelector("#ri-vorschlag:not([hidden])", { timeout: 30000 });
      await p.click("#ri-uebernehmen");
      const q = await profil(p);
      ok(q.ri_prognose === 2222.22 && ["geburtsdatum", "wartezeit_heute", "kinder", "kv_zusatz"].every((f) => q[f] === "") && await leer(p), "Einlesen über dem Beispiel: keine erfundenen Werte dazugemischt");
      await ende("Beispiel");

      // Ein Schreibvorgang scheitert: nicht als Erfolg melden; Hinweise nach dem Laden im Assistenten sind zu sehen
      ({ p, ende } = await seite([gut]));
      await p.evaluate(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === "dprente.profil2.v1") throw new DOMException("voll", "QuotaExceededError"); return o.call(this, k, v); }; });
      await p.setInputFiles("#sicherung-datei", sicherung(gut, gut)); await p.waitForSelector("#sicherung-frage", { state: "attached" });
      await p.waitForFunction(() => !document.getElementById("sicherung-frage").hidden); await p.evaluate(() => document.getElementById("sicherung-ja").click());
      ok(await p.isVisible("#nicht-gespeichert"), "Sicherung laden: gescheitertes Speichern wird gemeldet");
      await p.evaluate(() => localStorage.clear()); await p.reload();
      await p.setInputFiles("#sicherung-datei", sicherung({ ...gut, kv_zusatz: 55 })); await p.waitForSelector("#wiz", { state: "hidden" });
      await p.waitForTimeout(900); // sanftes Scrollen abwarten
      ok(await p.evaluate(() => { const r = document.getElementById("sicherung-msg").getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && /Bitte prüfen/.test(document.activeElement.textContent); }), "Sicherung laden im Assistenten: Hinweis auf ungültige Werte ist im Bild");
      await ende("Sicherung mit Hinweisen");
    }
    // Browser-Speicher gesperrt: App läuft, sagt es einmal, und „Rückgängig“ geht trotzdem
    {
      const ctx = await b.newContext({ ...devices["iPhone 13"] }); const p = await ctx.newPage();
      const errs = []; p.on("pageerror", (e) => errs.push(e.message));
      await p.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new DOMException("gesperrt", "SecurityError"); } }));
      await p.goto(url); await p.click("#wiz-skip");
      ok(await p.isHidden("#nicht-gespeichert"), "Speicher gesperrt: mit Beispielwerten noch kein Hinweis");
      await p.click("#d-box summary"); await p.fill("#ri_anwartschaft", "1.300,00"); await p.fill("#ri_prognose", "1.900,00");
      ok(await p.isVisible("#nicht-gespeichert") && (await p.textContent("#h-brutto")) === "1.900 €", "Speicher gesperrt: Hinweis erscheint, Rechnung läuft");
      await p.evaluate(() => scrollTo(0, 0));
      await p.screenshot({ path: path.join(process.env.SHOTS || "/tmp", "dprente-speicher.png") });
      await p.click("#ng-ok"); await p.fill("#ri_prognose", "2.000,00");
      ok(await p.isHidden("#nicht-gespeichert"), "Speicher gesperrt: nach „Verstanden“ kein zweiter Hinweis");
      await p.click("#wiz-start"); await p.click("#wiz-skip");
      ok((await p.inputValue("#ri_prognose")) === "2.000,00" && await p.isHidden("#beispiel"), "Speicher gesperrt: Assistent überspringen verwirft die eigenen Angaben nicht");
      await p.click("#reset"); await p.click("#loeschen-ja"); await p.click("#rueckgaengig");
      ok((await p.inputValue("#ri_prognose")) === "2.000,00" && await p.isHidden("#beispiel"), "Speicher gesperrt: „Rückgängig“ stellt die Angaben wieder her");
      ok(errs.length === 0, "Speicher gesperrt: keine Skriptfehler " + errs.join(" | "));
      await ctx.close();
    }
    // Updates: alte und neue Dateien nie gemischt, auch bei langsamer Verbindung und offline
    if (!SAFARI) await require("./e2e-update.js")(chromium, ok);
    // Barrierefreiheit (WCAG 2.1 A/AA) mit axe-core, hell und dunkel, Handy und Desktop, alle Aufklapp-Bereiche offen
    {
      const axeQuelle = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
      const alle = [];
      for (const [name, opts] of [["iPhone", devices["iPhone 13"]], ["Desktop", { viewport: { width: 1280, height: 900 } }]].slice(0, SAFARI ? 1 : 2)) {
        for (const schema of ["light", "dark"]) {
          const ctx = await b.newContext({ ...opts, colorScheme: schema, bypassCSP: true }); const p = await ctx.newPage();
          await p.goto(url); await p.click("#wiz-skip");
          await p.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = true; }));
          await p.waitForTimeout(900); // Übergänge abwarten (Farben, Balken)
          await p.evaluate(axeQuelle);
          const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }, rules: { "heading-order": { enabled: true } } })).violations.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(", ")}`));
          if (v.length) alle.push(`${name} ${schema}: ${v.join(" | ")}`); else console.log(`ok - Barrierefreiheit ${name} ${schema === "light" ? "hell" : "dunkel"}: keine axe-Verstöße`);
          await ctx.close();
        }
      }
      ok(alle.length === 0, "Barrierefreiheit (axe): " + alle.join(" || "));
    }
  } catch (e) { console.error(e.message); process.exitCode = 1; }
  await b.close(); if (vorlagen !== b) await vorlagen.close(); srv.close();
});
