// Sicherheits-Tests: Eingabeprüfung, Links, CSP, keine Inline-Skripte, keine Fremd-Hosts.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const U = require("../util.js");
const { FAQ, WEGE } = require("../faq.js");
const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const HEUTE = "2026-12-13";

// Teile der Oberfläche (app/*.js, seit Phase 3): werden wie app.js geprüft
const APP_TEILE = fs.readdirSync(path.join(root, "app")).map((d) => "app/" + d);

test("profilPruefen: unbekannte Felder fallen weg (kein __proto__ o. Ä.)", () => {
  const roh = JSON.parse('{"geburtsdatum":"1968-03-15","__proto__":{"x":1},"boese":"<img onerror=1>","ri_prognose":"1.780,00"}');
  const { profil } = U.profilPruefen(roh, HEUTE);
  assert.deepEqual(Object.keys(profil).sort(), ["geburtsdatum", "ri_anwartschaft", "ri_datum", "ri_prognose", "ri_rentenwert", "wartezeit_heute", "kv_zusatz", "kirchensteuer", "weitere_einkuenfte", "kinder", "schwerbehindert", "betriebsrenten", "kv_art", "pkv_beitrag", "ppv_beitrag"].sort());
  assert.equal(profil.ri_prognose, 1780);
  assert.equal({}.x, undefined);
});
test("profilPruefen: Datum muss echt und plausibel sein", () => {
  for (const d of ["1968-02-30", "9999-01-01", "1800-01-01", "2020-01-01", "15.03.1968", "<script>"]) {
    const r = U.profilPruefen({ geburtsdatum: d }, HEUTE);
    assert.equal(r.profil.geburtsdatum, "", d);
    assert.equal(r.fehler.length, 1, d);
  }
  assert.equal(U.profilPruefen({ ri_datum: "2027-01-01" }, HEUTE).profil.ri_datum, "", "Renteninformation in der Zukunft");
  assert.equal(U.profilPruefen({ ri_datum: "2026-08-01" }, HEUTE).profil.ri_datum, "2026-08-01");
});
test("profilPruefen: Zahlen nur in plausiblen Bereichen", () => {
  const r = U.profilPruefen({ ri_anwartschaft: -5, ri_prognose: 1e9, wartezeit_heute: "abc", kv_zusatz: "2,5", kirchensteuer: 9 }, HEUTE);
  assert.equal(r.profil.ri_anwartschaft, "");
  assert.equal(r.profil.ri_prognose, "");
  assert.equal(r.profil.wartezeit_heute, "");
  assert.equal(r.profil.kv_zusatz, 2.5);
  assert.equal(r.profil.kirchensteuer, 9);
  assert.equal(r.fehler.length, 3);
});
test("profilPruefen: Kinder nur als Jahreszahlen, höchstens 20; schwerbehindert nur bei true", () => {
  const r = U.profilPruefen({ kinder: "1998, 2001, 12, 3000", schwerbehindert: "ja" }, HEUTE);
  assert.equal(r.profil.kinder, "1998, 2001");
  assert.equal(r.profil.schwerbehindert, false);
  assert.equal(r.fehler.length, 1);
  assert.equal(U.profilPruefen({ kinder: Array(30).fill(2000).join(",") }, HEUTE).profil.kinder.split(",").length, 20);
  assert.deepEqual(U.profilPruefen(null, HEUTE).fehler, []);
  assert.deepEqual(U.profilPruefen([1, 2], HEUTE).fehler, []);
});
test("link(): nur https, escaped, rel=noopener noreferrer", () => {
  assert.equal(U.link("https://a.de/?x=1&y=2", "A<b>"), '<a href="https://a.de/?x=1&amp;y=2" rel="noopener noreferrer external">A&lt;b&gt;</a>');
  assert.equal(U.link("javascript:alert(1)", "x"), "x");
  assert.equal(U.link("http://a.de", "y"), "y");
});
test("gueltigesDatum()", () => {
  assert.equal(U.gueltigesDatum("2024-02-29"), true);
  assert.equal(U.gueltigesDatum("2023-02-29"), false);
});

test("index.html: strenge Content-Security-Policy ohne unsafe-inline/eval", () => {
  const m = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
  assert.ok(m, "CSP fehlt");
  const csp = m[1];
  for (const d of ["default-src 'self'", "script-src 'self'", "style-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'"]) assert.ok(csp.includes(d), d);
  assert.ok(!/unsafe-(inline|eval)/.test(csp));
  assert.match(html, /<meta name="referrer" content="no-referrer">/);
});
test("index.html: keine Inline-Skripte, Inline-Styles oder Event-Handler", () => {
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(html), "Inline-<script>");
  assert.ok(!/<style/.test(html), "<style>-Block");
  assert.ok(!/\sstyle="/.test(html), "style-Attribut");
  assert.ok(!/\son[a-z]+="/.test(html), "on*-Handler");
});
test("Keine Fremd-Hosts für Skripte, Styles oder Schriften (Datenschutz)", () => {
  const res = [...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  for (const r of res) assert.ok(!/^https?:/.test(r), r);
  const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
  assert.ok(!/https?:\/\//.test(css), "styles.css lädt externe Ressourcen");
  for (const w of [300, 400, 600, 700]) assert.ok(fs.existsSync(path.join(root, `fonts/hanken-grotesk-latin-${w}-normal.woff2`)));
});
test("JS-Dateien: kein eval, new Function, document.write; innerHTML nur mit esc()/link() oder festen Texten", () => {
  for (const f of ["app.js", ...APP_TEILE, "calc.js", "util.js", "params.js", "faq.js", "sw.js", "einlesen.js"]) {
    const src = fs.readFileSync(path.join(root, f), "utf8");
    assert.ok(!/\beval\(|new Function|document\.write|insertAdjacentHTML|outerHTML\s*=/.test(src), f);
  }
});
test("FAQ und Wege: nur feste Links auf https, keine Skripte oder Handler", () => {
  const texte = [...FAQ.map((f) => f.antwort), ...WEGE.flatMap((w) => [...w.schritte, w.fuss || ""])];
  for (const t of texte) {
    assert.ok(!/<script|\son[a-z]+=|javascript:/i.test(t), t);
    for (const m of t.matchAll(/href="([^"]+)"/g)) assert.match(m[1], /^https:\/\//);
  }
});
test("Service Worker cacht nur eigene Dateien und listet alle App-Dateien", () => {
  const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
  assert.match(sw, /origin !== self\.location\.origin\) return/);
  for (const f of ["index.html", "styles.css", "params.js", "util.js", "faq.js", "calc.js", "app.js", ...APP_TEILE, "einlesen.js"]) assert.ok(sw.includes(`"./${f}"`), f);
  // Jeder Teil der Oberfläche wird geladen, vor app.js (Start)
  for (const f of APP_TEILE) assert.ok(html.indexOf(`src="${f}"`) > 0 && html.indexOf(`src="${f}"`) < html.indexOf('src="app.js"'), f);
});

test("datumLesen(): deutsche Schreibweisen, ISO, unvollständig, ungültig", () => {
  assert.equal(U.datumLesen("15.03.1968"), "1968-03-15");
  assert.equal(U.datumLesen("5.3.1968"), "1968-03-05");
  assert.equal(U.datumLesen("15031968"), "1968-03-15");
  assert.equal(U.datumLesen("1968-03-15"), "1968-03-15");
  assert.equal(U.datumLesen(" 15/03/1968 "), "1968-03-15");
  assert.equal(U.datumLesen("15.03.19"), "");
  assert.equal(U.datumLesen(""), "");
  assert.equal(U.datumLesen(null), "");
  assert.equal(U.datumLesen("31.02.1968"), "31.02.1968");
  assert.equal(U.profilPruefen({ geburtsdatum: U.datumLesen("31.02.1968") }, "2026-12-13").fehler.length, 1);
  assert.equal(U.datumText("1968-03-15"), "15.03.1968");
  assert.equal(U.datumText(""), "");
  assert.equal(U.datumText("abc"), "abc");
  assert.equal(U.datumLang("2035-04-01"), "1. April 2035");
});

test("Version: version.js wird zuerst geladen, vom Service Worker genutzt und gecacht", () => {
  const v = fs.readFileSync(path.join(root, "version.js"), "utf8");
  assert.match(v, /self\.DP_VERSION = \{ version: "\d+\.\d+", commit: "[0-9a-f]{0,40}", nummer: \d+, datum: "\d{4}-\d{2}-\d{2}" \};/);
  const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
  assert.match(sw, /importScripts\("\.\/version\.js"\)/);
  assert.ok(sw.includes('"./version.js"'));
  assert.match(sw, /searchParams\.has\("pruefen"\)\) return/);
  assert.ok(html.indexOf('src="version.js"') < html.indexOf('src="app.js"'));
});

test("Eingaben aus dem Alltag: Einheiten und zweistelliges Jahr", () => {
  assert.equal(U.zahl("1650 Euro"), 1650);
  assert.equal(U.zahl("1.650,00 EUR"), 1650);
  assert.equal(U.zahl("38 Jahre"), 38);
  assert.equal(U.zahl("2,9 %"), 2.9);
  assert.equal(U.datumLesen("03.07.70"), "", "zweistelliges Jahr wird nicht geraten");
  assert.match(U.profilPruefen({ geburtsdatum: "31.02.1968" }, "2026-12-13").fehler[0], /TT\.MM\.JJJJ/);
});

test("Transparenz: Datenschutz-, Sicherheits- und KI-Hinweis liegen im Repo und sind in der App verlinkt", () => {
  for (const f of ["DATENSCHUTZ.md", "SECURITY.md", "KI-HINWEIS.md"]) {
    assert.ok(fs.existsSync(path.join(root, f)), f);
    assert.ok(html.includes(`blob/main/${f}`), `${f} in index.html verlinkt`);
  }
  assert.match(html, /id="ds-box"/);
});

test("theme.js übernimmt nur „hell“ oder „dunkel“ aus localStorage", () => {
  const vm = require("vm");
  const code = fs.readFileSync(path.join(__dirname, "..", "theme.js"), "utf8");
  for (const [wert, erwartet] of [["hell", "hell"], ["dunkel", "dunkel"], ["<img onerror=x>", null], [null, null]]) {
    let gesetzt = null;
    const ctx = { localStorage: { getItem: () => wert }, document: { documentElement: { setAttribute: (k, v) => { gesetzt = v; } } } };
    vm.runInNewContext(code, ctx);
    assert.strictEqual(gesetzt, erwartet);
  }
});

test("Updates kommen zuverlässig an: Service Worker lädt am Browser-Cache vorbei", () => {
  const sw = fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8");
  const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  assert.match(sw, /cache: "reload"/, "Installation ohne HTTP-Cache");
  assert.match(sw, /cache: "no-cache"/, "Abruf fragt immer beim Server nach");
  assert.match(app, /updateViaCache: "none"/, "Service-Worker-Prüfung ohne HTTP-Cache");
});

test("profilPruefen: Betriebsrenten werden geprüft (Anzahl, Betrag, Name ohne HTML)", () => {
  const br = [{ name: "VBL <b>Ost</b>", betrag: "312,40" }, { name: "Pensionskasse", betrag: 99999 }, { name: "", betrag: "" }, "x", { name: "Direktversicherung", betrag: 85.5 }];
  const { profil, fehler } = U.profilPruefen({ betriebsrenten: br }, HEUTE);
  const rest = { art: "andere", steuer: "voll", anteilVoll: "", kuerzung: "" };
  assert.deepEqual(profil.betriebsrenten, [{ name: "VBL bOst/b", betrag: 312.4, ...rest }, { name: "Direktversicherung", betrag: 85.5, ...rest }]);
  assert.equal(fehler.length, 1);
  const elf = Array.from({ length: 11 }, () => ({ name: "a", betrag: 1 }));
  const r = U.profilPruefen({ betriebsrenten: elf }, HEUTE);
  assert.equal(r.profil.betriebsrenten.length, 10);
  assert.ok(r.fehler.some((f) => /Höchstens 10/.test(f)));
  assert.deepEqual(U.profilPruefen({ betriebsrenten: "kaputt" }, HEUTE).profil.betriebsrenten, []);
});

test("profilPruefen: Betriebsrente Art, Besteuerung und Kürzung nur in erlaubten Werten", () => {
  const { profil, fehler } = U.profilPruefen({ betriebsrenten: [
    { name: "VBL", betrag: 300, art: "vbl", steuer: "teil", anteilVoll: "40" },
    { name: "PK", betrag: 100, art: "boese", steuer: "x", kuerzung: "0,5" },
    { name: "Teil ohne Anteil", betrag: 50, steuer: "teil" },
    { name: "Kürzung zu hoch", betrag: 50, kuerzung: 5 },
  ] }, HEUTE);
  assert.deepEqual(profil.betriebsrenten[0], { name: "VBL", betrag: 300, art: "vbl", steuer: "teil", anteilVoll: 40, kuerzung: "" });
  assert.deepEqual(profil.betriebsrenten[1], { name: "PK", betrag: 100, art: "andere", steuer: "voll", anteilVoll: "", kuerzung: 0.5 });
  assert.equal(fehler.length, 2);
});

test("Einlesen: Bibliotheken nur aus vendor/ (keine CDN), Texterkennung ohne Blob-Worker und ohne IndexedDB-Cache", () => {
  const src = fs.readFileSync(path.join(root, "einlesen.js"), "utf8");
  assert.ok(!/https?:\/\//.test(src), "einlesen.js enthält eine externe Adresse");
  for (const k of ["pdf", "pdfWorker", "tesseract", "tWorker", "tCore", "tLang"]) assert.match(src, new RegExp(`${k}: "\\./vendor/`), k);
  assert.match(src, /workerBlobURL: false/); assert.match(src, /cacheMethod: "none"/); assert.match(src, /isEvalSupported: false/);
  for (const f of ["pdfjs/pdf.min.mjs", "pdfjs/pdf.worker.min.mjs", "tesseract/tesseract.min.js", "tesseract/worker.min.js", "tesseract-core/tesseract-core-lstm.wasm.js", "tesseract-core/tesseract-core-simd-lstm.wasm.js", "tesseract-core/tesseract-core-relaxedsimd-lstm.wasm.js", "tessdata/deu.traineddata.gz"]) assert.ok(fs.existsSync(path.join(root, "vendor", f)), f);
});

test("vendor/: jede Datei hat die Prüfsumme aus vendor/README.md", () => {
  const crypto = require("node:crypto");
  const readme = fs.readFileSync(path.join(root, "vendor/README.md"), "utf8");
  const liste = new Map([...readme.matchAll(/^- `([0-9a-f]{64})` (vendor\/\S+)$/gm)].map((m) => [m[2], m[1]]));
  const dateien = [];
  const lauf = (d) => { for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) {
    const p = `${d}/${e.name}`;
    if (e.isDirectory()) lauf(p); else if (p !== "vendor/README.md") dateien.push(p);
  } };
  lauf("vendor");
  assert.ok(dateien.length >= 10, "vendor-Dateien gefunden");
  assert.deepEqual([...liste.keys()].sort(), dateien.sort(), "Liste in README = Dateien in vendor/");
  for (const p of dateien) {
    const h = crypto.createHash("sha256").update(fs.readFileSync(path.join(root, p))).digest("hex");
    assert.equal(h, liste.get(p), `Prüfsumme ${p}`);
  }
});

test("index.html: mobile-web-app-capable gesetzt (apple-… allein ist veraltet)", () => {
  assert.match(html, /<meta name="mobile-web-app-capable" content="yes">/);
});

// Phase 4 (Härtung, SEC-005 bis SEC-009)
test("SEC-005 nachUpdate(): nur nach dem eigenen Knopf wird verworfen, ein fremder Link säubert nur die Adresse", () => {
  assert.equal(U.nachUpdate("", null, 38), "nichts");
  assert.equal(U.nachUpdate("?x=1", "40", 38), "nichts");
  assert.equal(U.nachUpdate("?aktualisiert=9999", null, 38), "aufraeumen", "fremder Link ohne Marke");
  assert.equal(U.nachUpdate("?aktualisiert=9999", "40", 38), "aufraeumen", "Marke passt nicht");
  assert.equal(U.nachUpdate("?aktualisiert=40", "40", 38), "hart");
  assert.equal(U.nachUpdate("?aktualisiert=40&hart=1", "40", 38), "hinweis");
  assert.equal(U.nachUpdate("?aktualisiert=40", "40", 40), "aufraeumen", "Update hat geklappt");
  assert.equal(U.nachUpdate("?aktualisiert=40&hart=1", null, 38), "aufraeumen");
  const v = fs.readFileSync(path.join(root, "app/version.js"), "utf8");
  assert.match(v, /sessionStorage\.setItem\(UKEY/);
  assert.match(v, /\/\^dprente-v\\d\+\$\/\.test\(k\)/, "nur App-Caches löschen, nicht den Bibliotheks-Cache");
});
test("SEC-006/007 Service Worker: Cache-Schlüssel ohne Abfrage, Bibliotheks-Cache trägt die Versionen aus vendor/README.md", () => {
  const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
  assert.ok(!/\.put\(req,/.test(sw), "kein Eintrag mit Abfrage im Schlüssel");
  assert.match(sw, /const schluessel = url\.origin \+ url\.pathname;/);
  const vendor = /const VENDOR = "([^"]+)"/.exec(sw)[1];
  const readme = fs.readFileSync(path.join(root, "vendor/README.md"), "utf8");
  const versionen = [...readme.matchAll(/^\| `[^`]+\/` \| [^|]+ \| ([0-9.]+) \|/gm)].map((m) => m[1]);
  assert.equal(versionen.length, 4);
  let rest = vendor;
  for (const v of versionen) { assert.ok(rest.includes(v), `${v} fehlt im Cache-Namen ${vendor}`); rest = rest.slice(rest.indexOf(v) + v.length); }
});
