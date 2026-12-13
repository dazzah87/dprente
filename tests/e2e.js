// Browser-Test (Playwright, Chromium): node tests/e2e.js  (startet einen lokalen Server)
const { chromium, devices } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const types = { ".html": "text/html", ".css": "text/css", ".woff2": "font/woff2", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0]) === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { "content-type": types[path.extname(f)] || "text/plain" }); r.end(d); } }); });
const ok = (c, m) => { if (!c) { throw new Error("FEHLER: " + m); } console.log("ok -", m); };
srv.listen(0, async () => {
  const url = `http://localhost:${srv.address().port}/index.html`;
  const b = await chromium.launch();
  try {
    for (const [name, opts] of [["iPhone", devices["iPhone 13"]], ["Desktop", { viewport: { width: 1200, height: 900 } }]]) {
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
      await p.fill("#geburtsdatum", "15.03.1968");
      await p.click("#csv-box summary");
      await p.setInputFiles("#csv", { name: "export.csv", mimeType: "text/csv", buffer: Buffer.from("Anbieter;Art;Betrag\nDeutsche Rentenversicherung;erreicht;\"1.250,00\"\nDeutsche Rentenversicherung;Hochrechnung;\"1.780,00\"\n") });
      await p.click('#csv-tab button:has-text("1.250,00")');
      await p.click('#csv-tab button:has-text("1.780,00")');
      ok((await p.inputValue("#ri_anwartschaft")) === "1.250,00" && (await p.inputValue("#ri_prognose")) === "1.780,00", `${name}: CSV-Werte übernommen`);
      await p.fill("#wartezeit_heute", "38");
      await p.click("#wiz-next");
      await p.fill("#kinder", "1998, 2001");
      await p.click("#wiz-next");
      ok(await p.isVisible("#blick"), `${name}: Ergebnis nach Assistent sichtbar`);
      const netto = await p.textContent("#h-netto");
      ok(/\d/.test(netto), `${name}: Nettorente angezeigt (${netto.trim()})`);
      ok((await p.textContent("#h-brutto")).includes("1.780,00"), `${name}: Brutto = Hochrechnung bei Regelalter`);
      ok((await p.locator("#faq-list details").count()) >= 10, `${name}: FAQ vorhanden`);
      ok((await p.locator("#faq-list .q a").count()) >= 15, `${name}: FAQ-Antworten mit Quellen`);
      ok((await p.locator("#r-tab tbody tr").count()) === 11, `${name}: Rechenweg mit 11 Schritten`);
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${name}: kein seitliches Scrollen`);
      await p.reload();
      ok(!(await p.isVisible("#wiz")) && (await p.textContent("#h-brutto")).includes("1.780,00"), `${name}: nach Neuladen direkt Übersicht mit gespeicherten Werten`);
      await p.screenshot({ path: path.join(process.env.SHOTS || "/tmp", `dprente-${name}.png`), fullPage: false });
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
      if (name === "iPhone") ok(await p.evaluate(() => getComputedStyle(document.querySelector("nav")).position === "fixed"), `${name}: Navigation unten am Handy`);
      await p.click("#d-box summary");
      await p.fill("#geburtsdatum", "15.01.1962");
      await p.fill("#wartezeit_heute", "1");
      const fe = (await p.isVisible("#fehler")) ? await p.textContent("#fehler") : "";
      ok(fe.includes("nicht möglich"), `${name}: Wartezeit unter 5 Jahren zeigt Hinweis statt Absturz (${fe.trim().slice(0, 60)})`);
      ok((await p.getAttribute("#kv_zusatz", "placeholder")) === "2,9", `${name}: Zusatzbeitrag-Vorgabe aus params.js`);
      ok((await p.textContent("#v-nr")) === /nummer: (\d+)/.exec(fs.readFileSync(path.join(root, "version.js"), "utf8"))[1] && /aktuell/.test(await p.textContent("#v-status")), `${name}: Version unten angezeigt und als aktuell geprüft`);
      await p.route("**/version.js?pruefen=*", (rt) => rt.fulfill({ contentType: "text/javascript", body: 'self.DP_VERSION = { nummer: 99, datum: "2030-01-01" };' }));
      await p.click("#v-pruefen");
      await p.waitForSelector("#v-update", { state: "visible" });
      ok(/Version 99 ist verfügbar/.test(await p.textContent("#v-status")), `${name}: neue Version auf GitHub wird erkannt, Knopf zum Aktualisieren erscheint`);
      // Aktualisieren: lädt neu; bleibt die alte Version, wird einmal hart neu geladen und dann ehrlich gemeldet
      await Promise.all([p.waitForURL(/hart=1/, { timeout: 15000 }).catch(() => {}), p.click("#v-update")]);
      await p.waitForFunction(() => !location.search && /nicht geklappt/.test(document.getElementById("v-status").textContent), null, { timeout: 15000 }).catch(() => {});
      ok(/nicht geklappt/.test(await p.textContent("#v-status")) && !(await p.evaluate(() => location.search)), `${name}: Aktualisieren lädt neu, Fehlschlag wird gemeldet, Adresse wieder sauber`);
      await p.unroute("**/version.js?pruefen=*");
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
  } catch (e) { console.error(e.message); process.exitCode = 1; }
  await b.close(); srv.close();
});
