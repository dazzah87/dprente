// Tests für den Quellen-Wächter mit nachgebildeten Seiten (kein Netzwerk).
const test = require("node:test");
const assert = require("node:assert/strict");
const W = require("../scripts/quellen-waechter.js");

test("text(): Tags, Entities, geschützte Leerzeichen und Anführungszeichen werden normalisiert", () => {
  const t = W.text('<p>bis 12&nbsp;348 Euro</p><script>x()</script><b>&bdquo;Zitat&ldquo;</b> &#8211; &#x20AC; &unbekannt;');
  assert.equal(t, 'bis 12 348 euro "zitat" - € &unbekannt;');
});
test("pruefe(): ok, nur Zahl, fehlt", () => {
  const b = { zitat: "Der aktuelle Rentenwert beträgt ab dem 1. Juli 2025 40,79 Euro.", zahlImZitat: "40,79" };
  assert.equal(W.pruefe(b, W.text("<p>Der aktuelle Rentenwert beträgt ab dem 1. Juli 2025 40,79&nbsp;Euro.</p>")), "ok");
  assert.equal(W.pruefe(b, W.text("<p>Rentenwert: 40,79 Euro</p>")), "zahl");
  assert.equal(W.pruefe(b, W.text("<p>Rentenwert: 41,00 Euro</p>")), "fehlt");
});
test("pruefe(): Inline-Tags und Tabellenzeilen", () => {
  const b = { zitat: "In der Pflegeversicherung (PV) ist der gesamte Bezug beitragspflichtig.", zahlImZitat: "PV" };
  assert.equal(W.pruefe(b, W.text("<p>In der Pflegeversicherung (<abbr>PV</abbr>) ist der <strong>gesamte</strong> Bezug beitragspflichtig.</p>")), "ok");
  const t = { zitat: "KV/PV/RV/ALV | 4.130 | 3.955", zahlImZitat: "4.130" };
  assert.equal(W.pruefe(t, W.text("<table><tr><td>KV/PV/RV/ALV</td><td>4.130</td><td>3.955</td></tr></table>")), "ok");
  assert.equal(W.pruefe(t, W.text("<table><tr><td>KV/PV/RV/ALV</td><td>3.955</td><td>4.130</td></tr></table>")), "zahl", "andere Reihenfolge ist kein Treffer");
});
test("grund(): Ursache aus e.cause", () => {
  assert.equal(W.grund(new Error("fetch failed", { cause: { code: "ECONNRESET" } })), "fetch failed: ECONNRESET");
  assert.equal(W.grund(new Error("fetch failed", { cause: new Error("certificate has expired") })), "fetch failed: certificate has expired");
  assert.equal(W.grund(new Error("offline")), "offline");
});
test("umfeld(): zeigt höchstens zwei Stellen um die Zahl", () => {
  const u = W.umfeld(W.text("<p>Ab 2027 gilt 1/20 neu.</p><p>Auch 1/20 hier.</p><p>Und 1/20 dort.</p>"), "1/20", 8);
  assert.equal((u.match(/Jetzt auf der Seite/g) || []).length, 2);
  assert.match(u, /gilt 1\/20 neu/);
  assert.equal(W.umfeld("nichts", "1/20"), "");
});
test("lauf(): meldet geänderte Werte, HTTP-Fehler, neue Verordnung; Bericht ist Markdown-Checkliste", async () => {
  const belege = { werte: [
    { id: "a", url: "https://x/a", zitat: "Wert ist 1,0", zahlImZitat: "1,0" },
    { id: "b", url: "https://x/b", zitat: "Wert ist 2,0", zahlImZitat: "2,0" },
    { id: "c", url: "https://x/c", zitat: "Wert ist 3,0", zahlImZitat: "3,0" },
    { id: "d", url: "https://x/d", zitat: "Wert ist 4,0", zahlImZitat: "4,0" },
    { id: "rw", url: "https://www.gesetze-im-internet.de/rwbestv_2026/", zitat: "x", zahlImZitat: "x" },
  ] };
  const seiten = { "https://x/a": [200, "Wert ist 1,0"], "https://x/b": [200, "Neuer Wert ist 2,5"], "https://x/c": [404, ""], "https://x/d": [200, "Wert: 4,0"], "https://www.gesetze-im-internet.de/rwbestv_2026/": [200, "x"], "https://www.gesetze-im-internet.de/rwbestv_2027/": [200, "neu"] };
  const signale = [];
  const fetchFn = async (url, opt) => { signale.push(opt.signal); if (url.includes("kaputt")) throw new Error("offline"); const [status, body] = seiten[url] || [404, ""]; return { status, ok: status === 200, text: async () => body }; };
  const erg = await W.lauf({ belege, jahr: 2026, fetchFn });
  assert.equal(erg.funde.length, 4, erg.funde.join("\n"));
  assert.ok(erg.funde.some((f) => f.includes("**d**") && f.includes("Wortlaut geändert")), "geänderter Wortlaut ist ein Fund, kein Hinweis");
  assert.ok(signale.every((s) => s instanceof AbortSignal), "jeder Abruf hat ein Zeitlimit");
  assert.ok(erg.funde.some((f) => f.includes("**b**")));
  assert.ok(erg.funde.some((f) => f.includes("HTTP 404")));
  assert.ok(erg.funde.some((f) => f.includes("Rentenwertbestimmungsverordnung 2027")));
  const sv = await W.lauf({ belege: { werte: [{ id: "m", url: "https://x/p.pdf", zitat: "z", zahlImZitat: "z", manuell: "PDF" }] }, jahr: 2026, fetchFn: async (url) => ({ status: url.includes("svbezgrv_2027") ? 200 : 404, ok: url.includes("svbezgrv_2027"), text: async () => "" }) });
  assert.ok(sv.funde.some((f) => f.includes("Sozialversicherungs-Rechengrößenverordnung 2027")), "neue Bezugsgröße wird gemeldet");
  assert.ok(sv.hinweise.some((h) => h.includes("von Hand") && h.includes("**m**")), "PDF-Beleg wird zur Handprüfung gemeldet");
  const md = W.bericht(erg, "2026-12-14");
  assert.match(md, /^# Quellen-Wächter 2026-12-14/);
  assert.match(md, /- \[ \] /);
  const leer = W.bericht({ funde: [], hinweise: [] }, "x");
  assert.match(leer, /Alle belegten Werte/);
});
test("lauf(): Netzwerkfehler werden als Hinweis gemeldet, nicht als Absturz", async () => {
  const erg = await W.lauf({ belege: { werte: [{ id: "a", url: "https://kaputt/a", zitat: "x", zahlImZitat: "x" }] }, jahr: 2026, fetchFn: async (u) => { throw new Error("offline"); } });
  assert.equal(erg.funde.length, 0);
  assert.equal(erg.hinweise.length, 5); // Quelle + je 2 Jahre Rentenwert- und Rechengrößenverordnung
});
test("lauf(): wiederholt nicht erreichbarer Host wird nach GRENZE_AUSFAELLE Läufen ein Fund", async () => {
  const belege = { werte: [{ id: "a", url: "https://www.gesetze-im-internet.de/x/", zitat: "Wert 1,0", zahlImZitat: "1,0" }, { id: "b", url: "https://ok.example/b", zitat: "Wert 2,0", zahlImZitat: "2,0" }] };
  const fetchFn = async (url) => { if (url.includes("gesetze-im-internet")) throw new Error("fetch failed", { cause: { code: "UND_ERR_CONNECT_TIMEOUT" } }); return { status: 200, ok: true, text: async () => "Wert 2,0" }; };
  let vorher = {};
  for (let n = 1; n < W.GRENZE_AUSFAELLE; n++) {
    const erg = await W.lauf({ belege, jahr: 2026, fetchFn, vorher });
    assert.equal(erg.funde.length, 0, `Lauf ${n}: noch kein Fund`);
    assert.equal(erg.stand["www.gesetze-im-internet.de"], n);
    assert.equal(erg.stand["ok.example"], undefined, "erreichbarer Host wird nicht gezählt");
    vorher = erg.stand;
  }
  const erg = await W.lauf({ belege, jahr: 2026, fetchFn, vorher });
  assert.equal(erg.funde.length, 1);
  assert.match(erg.funde[0], /\*\*www\.gesetze-im-internet\.de\*\* ist seit 3 Läufen in Folge nicht erreichbar/);
  assert.match(erg.funde[0], /UND_ERR_CONNECT_TIMEOUT/);
  // Antwortet der Host wieder (auch mit 404 für eine noch nicht erschienene Verordnung), beginnt die Zählung neu
  const wieder = await W.lauf({ belege, jahr: 2026, vorher: erg.stand, fetchFn: async (url) => ({ status: url.endsWith("/x/") || url.includes("ok.example") ? 200 : 404, ok: url.endsWith("/x/") || url.includes("ok.example"), text: async () => (url.includes("ok.example") ? "Wert 2,0" : "Wert 1,0") }) });
  assert.deepEqual(wieder.stand, {});
  assert.equal(wieder.funde.length, 0);
  // Ein einzelner Abruf, der scheitert, während andere Seiten desselben Hosts antworten, zählt nicht als Ausfall
  const teil = await W.lauf({ belege, jahr: 2026, vorher: { "www.gesetze-im-internet.de": 5 }, fetchFn: async (url) => { if (url.includes("svbezgrv")) throw new Error("offline"); return { status: url.includes("rwbestv") ? 404 : 200, ok: !url.includes("rwbestv"), text: async () => (url.includes("ok.example") ? "Wert 2,0" : "Wert 1,0") }; } });
  assert.deepEqual(teil.stand, {});
  assert.equal(teil.funde.length, 0);
});
test("belege.json enthält für jede Rentenwertbestimmungsverordnung, die params.js nutzt, einen Beleg", () => {
  const B = require("../belege.json");
  assert.ok(B.werte.some((b) => b.url.includes("rwbestv_2025")));
});

// Phase 4 (SEC-008, SEC-009)
test("SEC-008: fremder Seitentext steht im Issue als Code, Weiterleitung auf anderen Host ist ein Fund", async () => {
  const u = W.umfeld(W.text("<p>Neu: 1/20 @jemand [x](https://boese.example) ![b](https://boese.example/b.png)</p>"), "1/20", 80);
  assert.match(u, /Jetzt auf der Seite: `…[^`]*@jemand[^`]*…`$/);
  const belege = { werte: [{ id: "a", url: "https://quelle.example/a", zitat: "Wert 1,0", zahlImZitat: "1,0" }] };
  const fetchFn = async (url) => ({ status: 200, ok: true, url: url.includes("quelle.example") ? "https://anders.example/a" : url, text: async () => "Wert 1,0" });
  const erg = await W.lauf({ belege, jahr: 2026, fetchFn });
  assert.ok(erg.funde.some((f) => /leitet auf einen anderen Host um: https:\/\/quelle\.example\/a → anders\.example/.test(f)));
  const gleich = await W.lauf({ belege, jahr: 2026, fetchFn: async (url) => ({ status: url.includes("quelle") ? 200 : 404, ok: url.includes("quelle"), url: url.replace("/a", "/a/"), text: async () => "Wert 1,0" }) });
  assert.deepEqual(gleich.funde, [], "Weiterleitung auf demselben Host bleibt erlaubt");
});
test("SEC-009: Doppelte-Befunde-Prüfung zählt nur Einträge von github-actions", () => {
  const yml = require("fs").readFileSync(require("path").join(__dirname, "..", ".github/workflows/quellen-waechter.yml"), "utf8");
  assert.match(yml, /\.comments\[\] \| select\(\.author\.login == "github-actions"/);
  assert.ok(!/\[\.comments\[\]\.body\]/.test(yml));
});

// Bibliotheken in vendor/: neue Versionen und Sicherheitslücken melden (nur melden, nichts ändern)
test("vendorPakete(): liest Paket und Version aus vendor/README.md", () => {
  const P = W.vendorPakete(require("fs").readFileSync(require("path").join(__dirname, "..", "vendor/README.md"), "utf8"));
  assert.deepEqual(P.map((p) => p.paket), ["pdfjs-dist", "tesseract.js", "tesseract.js-core", "@tesseract.js-data/deu"]);
  assert.ok(P.every((p) => /^\d+\.\d+\.\d+$/.test(p.version)));
  const sw = require("fs").readFileSync(require("path").join(__dirname, "..", "sw.js"), "utf8");
  for (const p of P) assert.ok(sw.includes(p.version), `Version ${p.version} steht im Cache-Namen`);
});
test("neuer(): vergleicht Versionen numerisch", () => {
  assert.equal(W.neuer("7.0.1", "7.0.0"), true);
  assert.equal(W.neuer("10.0.0", "9.9.9"), true, "nicht als Text vergleichen");
  assert.equal(W.neuer("6.1.2", "7.0.0"), false, "ältere latest-Marke ist kein Fund");
  assert.equal(W.neuer("7.0.0", "7.0.0"), false);
  assert.equal(W.neuer("7.0.0", "7.0.0-beta.1"), true);
  assert.equal(W.neuer("7.0.0-beta.1", "7.0.0"), false);
});
test("lauf(): Bibliotheken – neue Version und Sicherheitslücke sind Funde, Token nur an api.github.com", async () => {
  const vendor = [{ ordner: "pdfjs", paket: "pdfjs-dist", version: "6.5.438" }, { ordner: "tessdata", paket: "@tesseract.js-data/deu", version: "1.0.0" }];
  const aufrufe = [];
  const antwort = (status, daten) => ({ status, ok: status === 200, text: async () => JSON.stringify(daten) });
  const fetchFn = async (url, opt) => {
    aufrufe.push([url, opt.headers.authorization]);
    if (url.startsWith("https://registry.npmjs.org/pdfjs-dist/")) return antwort(200, { version: "6.6.0" });
    if (url.startsWith("https://registry.npmjs.org/")) return antwort(200, { version: "1.0.0" });
    if (url.includes("pdfjs-dist%406.5.438")) return antwort(200, [
      { ghsa_id: "GHSA-wgrm-67xf-hhpq", severity: "high", summary: "Code `@jemand` [x](https://boese.example)\nzweite Zeile", withdrawn_at: null },
      { ghsa_id: "GHSA-aaaa-bbbb-cccc", severity: "low", summary: "zurückgezogen", withdrawn_at: "2026-01-01T00:00:00Z" },
    ]);
    if (url.startsWith("https://api.github.com/advisories")) return antwort(200, []);
    return antwort(404, null);
  };
  const erg = await W.lauf({ belege: { werte: [] }, jahr: 2026, fetchFn, vendor, token: "geheim" });
  const lib = erg.funde.filter((f) => f.includes("vendor/"));
  assert.equal(lib.length, 2, lib.join("\n"));
  assert.ok(lib.some((f) => /Neue Version von \*\*pdfjs-dist\*\*.*`6\.6\.0`, eingebaut ist 6\.5\.438/.test(f)));
  const luecke = lib.find((f) => f.includes("Sicherheitslücke"));
  assert.match(luecke, /GHSA-wgrm-67xf-hhpq, Schweregrad `high`: `Code  @jemand  \[x\]\(https:\/\/boese\.example\) zweite Zeile`/, "fremder Text als Code, ohne Backticks und Umbrüche");
  assert.ok(!lib.some((f) => f.includes("zurückgezogen")), "zurückgezogene Meldungen zählen nicht");
  assert.ok(aufrufe.some(([u]) => u === "https://registry.npmjs.org/@tesseract.js-data/deu/latest"));
  for (const [u, auth] of aufrufe) assert.equal(auth, u.startsWith("https://api.github.com/") ? "Bearer geheim" : undefined, u);
  // Fehler und HTTP-Fehler: Hinweise, kein Absturz; Host-Ausfälle zählen wie bei den Quellen
  const kaputt = await W.lauf({ belege: { werte: [] }, jahr: 2026, vendor, fetchFn: async (url) => {
    const h = new URL(url).host;
    if (h === "registry.npmjs.org") throw new Error("fetch failed", { cause: { code: "ENOTFOUND" } });
    if (h === "api.github.com") return antwort(403, null);
    return antwort(404, null);
  } });
  assert.equal(kaputt.funde.length, 0);
  assert.ok(kaputt.hinweise.some((h) => /Version von pdfjs-dist nicht prüfbar \(fetch failed: ENOTFOUND\)/.test(h)));
  assert.ok(kaputt.hinweise.some((h) => /Advisory Database liefert HTTP 403 für pdfjs-dist/.test(h)));
  assert.equal(kaputt.stand["registry.npmjs.org"], 1);
  const npm404 = await W.lauf({ belege: { werte: [] }, jahr: 2026, vendor: vendor.slice(0, 1), fetchFn: async (url) => (url.includes("advisories") ? antwort(200, []) : antwort(404, null)) });
  assert.ok(npm404.hinweise.some((h) => h.includes("npm-Registry liefert HTTP 404")));
  assert.equal(npm404.funde.length, 0);
});
test("Testwerkzeuge: Versionen aus tests.yml; Sicherheitslücke ist ein Fund, neue Version nur ein Hinweis", async () => {
  const yml = require("fs").readFileSync(require("path").join(__dirname, "..", ".github/workflows/tests.yml"), "utf8");
  const werkzeuge = W.testWerkzeuge(yml);
  assert.deepEqual(werkzeuge.map((w) => w.paket), ["playwright", "axe-core"]);
  assert.ok(werkzeuge.every((w) => w.werkzeug && /^\d+\.\d+\.\d+$/.test(w.version)));
  // Die Anleitungen nennen dieselben Versionen wie CI
  for (const datei of ["README.md", "CLAUDE.md"]) {
    const t = require("fs").readFileSync(require("path").join(__dirname, "..", datei), "utf8");
    for (const w of werkzeuge) for (const m of t.matchAll(new RegExp(`${w.paket}@([\\d.]+\\d)`, "g"))) assert.equal(m[1], w.version, `${datei}: ${w.paket}`);
  }
  const antwort = (status, daten) => ({ status, ok: status === 200, text: async () => JSON.stringify(daten) });
  const erg = await W.lauf({ belege: { werte: [] }, jahr: 2026, vendor: [{ paket: "axe-core", version: "4.0.0", werkzeug: true }], fetchFn: async (url) => {
    if (url.startsWith("https://registry.npmjs.org/")) return antwort(200, { version: "4.1.0" });
    if (url.startsWith("https://api.github.com/")) return antwort(200, [{ ghsa_id: "GHSA-wgrm-67xf-hhpq", severity: "high", summary: "Lücke" }]);
    return antwort(404, null);
  } });
  assert.equal(erg.funde.length, 1, erg.funde.join("\n"));
  assert.match(erg.funde[0], /Sicherheitslücke in \*\*axe-core 4\.0\.0\*\* \(Testwerkzeug, \.github\/workflows\/tests\.yml\)/);
  assert.ok(erg.hinweise.some((h) => /Neue Version von \*\*axe-core\*\* \(Testwerkzeug.*`4\.1\.0`, eingebaut ist 4\.0\.0/.test(h)));
});
test("Workflow: Token für den Wächter nur mit Leserechten", () => {
  const yml = require("fs").readFileSync(require("path").join(__dirname, "..", ".github/workflows/quellen-waechter.yml"), "utf8");
  assert.match(yml, /permissions:\n  contents: read\n  issues: write\n/);
  assert.match(yml, /GITHUB_TOKEN: \$\{\{ secrets\.GITHUB_TOKEN \}\}\n        run: \|\n          set \+e\n          node scripts\/quellen-waechter\.js/);
});

// Verlässlichkeit: keine falsche Entwarnung, HTTP-Fehler zählen als Ausfall, Absturz ist kein Fund
const fs = require("fs"), os = require("os"), path = require("path"), { spawnSync } = require("child_process");
const ANTWORT = (status, body = "") => ({ status, ok: status === 200, text: async () => body });
const ZWEI_BELEGE = { werte: [
  { id: "a", url: "https://tot.example/a", zitat: "Wert 1,0", zahlImZitat: "1,0" },
  { id: "b", url: "https://ok.example/b", zitat: "Wert 2,0", zahlImZitat: "2,0" },
  { id: "m", url: "https://ok.example/m.pdf", zitat: "z", zahlImZitat: "z", manuell: "PDF" },
] };
test("bericht(): keine Entwarnung, wenn Quellen nicht erreichbar waren", async () => {
  const erg = await W.lauf({ belege: ZWEI_BELEGE, jahr: 2026, fetchFn: async (url) => { if (url.includes("tot.example")) throw new Error("offline"); return url.includes("ok.example") ? ANTWORT(200, "Wert 2,0") : ANTWORT(404); } });
  assert.deepEqual(erg.funde, []);
  const md = W.bericht(erg, "x");
  assert.doesNotMatch(md, /Alle belegten Werte/);
  assert.match(md, /Keine Abweichung gefunden, aber die Prüfung ist unvollständig/);
  assert.match(md, /Geprüft: 1 von 3 Belegen, 1 nicht prüfbar, 1 nur von Hand/);
});
test("bericht(): Entwarnung, wenn alle automatisch prüfbaren Belege gefunden wurden", async () => {
  const erg = await W.lauf({ belege: ZWEI_BELEGE, jahr: 2026, fetchFn: async (url) => (url.includes(".example") ? ANTWORT(200, "Wert 1,0 Wert 2,0") : ANTWORT(404)) });
  const md = W.bericht(erg, "x");
  assert.match(md, /Alle belegten Werte, die sich automatisch prüfen lassen/);
  assert.match(md, /Geprüft: 2 von 3 Belegen, 0 nicht prüfbar, 1 nur von Hand/);
});
test("lauf(): HTTP-Fehler bei neuen Verordnungen stehen als Hinweis im Bericht, 404 heißt nur „noch nicht erschienen“", async () => {
  const f503 = await W.lauf({ belege: { werte: [] }, jahr: 2026, fetchFn: async () => ANTWORT(503) });
  assert.equal(f503.hinweise.filter((h) => /Prüfung .*verordnung 202[67] nicht möglich \(HTTP 503\)/.test(h)).length, 4);
  const f404 = await W.lauf({ belege: { werte: [] }, jahr: 2026, fetchFn: async () => ANTWORT(404) });
  assert.deepEqual(f404.hinweise, []);
  assert.deepEqual(f404.stand, {});
});
test("lauf(): dauerhafte HTTP-Fehler und unlesbare Antworten zählen als Ausfall und werden ein Fund", async () => {
  const vendor = [{ ordner: "pdfjs", paket: "pdfjs-dist", version: "6.5.438" }];
  const hosts = ["www.gesetze-im-internet.de", "registry.npmjs.org", "api.github.com"];
  for (const [name, antwort] of [["403", ANTWORT(403)], ["503", ANTWORT(503)]]) {
    const erg = await W.lauf({ belege: { werte: [] }, jahr: 2026, vendor, vorher: Object.fromEntries(hosts.map((h) => [h, 2])), fetchFn: async () => antwort });
    assert.deepEqual(erg.stand, Object.fromEntries(hosts.map((h) => [h, 3])), name);
    for (const h of hosts) assert.ok(erg.funde.some((f) => f.startsWith(`**${h}**`) && f.includes(`HTTP ${name}`)), `${h} ${name}`);
  }
  const html = await W.lauf({ belege: { werte: [] }, jahr: 2026, vendor, fetchFn: async (url) => (url.includes("gesetze-im-internet") ? ANTWORT(404) : ANTWORT(200, "<html>")) });
  assert.deepEqual(html.stand, { "registry.npmjs.org": 1, "api.github.com": 1 });
});
test("text(): ungültige Zeichennummern führen nicht zum Absturz", () => {
  assert.equal(W.text("a&#1114112;b&#x110000;c"), "a\ufffdb\ufffdc");
});

/** Startet den Wächter wie im Workflow, mit eigener belege.json und nachgebildetem fetch. */
function starte(belegeText, fetchCode) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "waechter-"));
  try {
    fs.mkdirSync(path.join(dir, "scripts")); fs.mkdirSync(path.join(dir, "vendor"));
    fs.copyFileSync(path.join(__dirname, "../scripts/quellen-waechter.js"), path.join(dir, "scripts/quellen-waechter.js"));
    fs.writeFileSync(path.join(dir, "vendor/README.md"), "");
    fs.mkdirSync(path.join(dir, ".github/workflows"), { recursive: true }); fs.writeFileSync(path.join(dir, ".github/workflows/tests.yml"), "");
    fs.writeFileSync(path.join(dir, "belege.json"), belegeText);
    fs.writeFileSync(path.join(dir, "fetch.js"), `globalThis.fetch = ${fetchCode};`);
    return spawnSync(process.execPath, ["-r", path.join(dir, "fetch.js"), path.join(dir, "scripts/quellen-waechter.js"), "--jahr", "2026"], { encoding: "utf8" });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
test("Exit-Code: 0 ohne Fund, 10 bei Fund, 1 nur bei Absturz", () => {
  const seite = (text) => `async (u) => ({ status: u.includes("x.example") ? 200 : 404, ok: u.includes("x.example"), text: async () => "${text}" })`;
  const belege = JSON.stringify({ werte: [{ id: "a", url: "https://x.example/a", zitat: "Wert 1,0", zahlImZitat: "1,0" }] });
  assert.equal(starte(belege, seite("Wert 1,0")).status, 0);
  const fund = starte(belege, seite("Wert 9,9"));
  assert.equal(fund.status, 10);
  assert.match(fund.stdout, /## Bitte prüfen/);
  assert.equal(starte("{kaputt", seite("")).status, 1);
});
test("Workflow: Issue nur bei Code 10, Absturz lässt den Lauf scheitern", () => {
  const yml = fs.readFileSync(path.join(__dirname, "../.github/workflows/quellen-waechter.yml"), "utf8");
  assert.match(yml, /name: Issue anlegen oder ergänzen\n        if: steps\.check\.outputs\.code == '10'/);
  const skript = yml.match(/id: check\n[\s\S]*?run: \|\n((?: {10}.*\n)+)/)[1].replace(/^ {10}/gm, "");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "waechter-yml-"));
  try {
    fs.writeFileSync(path.join(dir, "node"), "#!/bin/sh\necho Bericht\nexit $FAKE_CODE\n", { mode: 0o755 });
    for (const [code, erwartet] of [[0, 0], [10, 0], [1, 1], [134, 134]]) {
      const out = path.join(dir, `out${code}`), summary = path.join(dir, `summary${code}`);
      const r = spawnSync("bash", ["-e", "-c", skript], { cwd: dir, encoding: "utf8", env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, FAKE_CODE: String(code), GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: summary } });
      assert.equal(r.status, erwartet, `Code ${code}: ${r.stderr}`);
      assert.equal(fs.readFileSync(out, "utf8"), `code=${code}\n`);
      assert.match(fs.readFileSync(summary, "utf8"), /Bericht/);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// Zweitquellen: gesetze-im-internet.de ist von GitHub aus oft nicht erreichbar
const GII = "https://www.gesetze-im-internet.de/x/", DRV = "https://rvrecht.example/x_2021.html";
const mitZweit = (zweit) => ({ werte: [{ id: "a", url: GII, zitat: "Wert 1,0", zahlImZitat: "1,0", zweit }, { id: "ohne", url: GII, zitat: "Wert 3,0", zahlImZitat: "3,0" }] });
const nurZweit = (seite, abrufe = []) => async (url) => { abrufe.push(url); if (url.includes("gesetze-im-internet")) throw new Error("offline"); return { ...ANTWORT(200, seite), url }; };
test("Zweitquelle: wird geprüft, wenn die erste Quelle nicht erreichbar ist, und zählt als geprüft", async () => {
  const erg = await W.lauf({ belege: mitZweit({ url: DRV }), jahr: 2026, fetchFn: nurZweit("Wert 1,0") });
  assert.deepEqual(erg.funde, []);
  assert.deepEqual(erg.umfang, { gesamt: 2, geprueft: 1, manuell: 0, zweit: 1 });
  assert.match(W.bericht(erg, "x"), /Geprüft: 1 von 2 Belegen, 1 nicht prüfbar, 0 nur von Hand\. Über eine Zweitquelle geprüft: 1\./);
});
test("Zweitquelle: eigenes Zitat gilt, Abweichung ist ein Fund mit der Adresse der Zweitquelle", async () => {
  const belege = mitZweit({ url: DRV, zitat: "Betrag | 1,00 EUR", zahlImZitat: "1,00" });
  assert.deepEqual((await W.lauf({ belege, jahr: 2026, fetchFn: nurZweit("<td>Betrag</td><td>1,00 EUR</td>") })).funde, []);
  const neu = await W.lauf({ belege, jahr: 2026, fetchFn: nurZweit("<td>Betrag</td><td>2,00 EUR</td>") });
  assert.equal(neu.funde.length, 1);
  assert.match(neu.funde[0], /\*\*a\*\*.*1,00.*rvrecht\.example/);
});
test("Zweitquelle: kein Abruf, solange die erste Quelle antwortet", async () => {
  const abrufe = [];
  await W.lauf({ belege: mitZweit({ url: DRV }), jahr: 2026, fetchFn: async (url) => { abrufe.push(url); return url === GII ? ANTWORT(200, "Wert 1,0 Wert 3,0") : ANTWORT(404); } });
  assert.ok(!abrufe.includes(DRV));
});
test("Zweitquelle: ebenfalls nicht erreichbar heißt nicht geprüft", async () => {
  const erg = await W.lauf({ belege: mitZweit({ url: DRV }), jahr: 2026, fetchFn: async () => { throw new Error("offline"); } });
  assert.equal(erg.umfang.geprueft, 0);
  assert.equal(erg.stand["rvrecht.example"], 1);
});
test("Zweitquelle: neuerer Rechtsstand in Kraft ist ein Fund, ein künftiger nicht", async () => {
  const seite = "Inkrafttreten 01.01.2021 Version 001.00 Wert 1,0 Zusatzinformationen Rechtsstände ab 01.01.2027 01.01.2021 01.01.1992 Notizen";
  const lauf = (heute) => W.lauf({ belege: mitZweit({ url: DRV }), jahr: 2026, heute, fetchFn: nurZweit(seite) });
  assert.deepEqual((await lauf("2026-12-31")).funde, []);
  const jan = await lauf("2027-01-01");
  assert.equal(jan.funde.length, 1);
  assert.match(jan.funde[0], /Neuer Rechtsstand ab 01\.01\.2027.*rvrecht\.example.*betrifft a\)/);
});
test("Ausfall-Fund nennt ungeprüfte Belege und bleibt von Lauf zu Lauf gleich", async () => {
  const lauf = (n) => W.lauf({ belege: mitZweit({ url: DRV }), jahr: 2026, vorher: { "www.gesetze-im-internet.de": n }, fetchFn: nurZweit("Wert 1,0") });
  const a = await lauf(2), b = await lauf(7);
  assert.deepEqual(a.funde, b.funde, "sonst entsteht jede Woche ein neuer Kommentar");
  assert.match(a.funde[0], /Ohne Prüfung: ohne\./);
});
test("Workflow: Issue nur auf main, Bericht steht auch im Log", () => {
  const yml = fs.readFileSync(path.join(__dirname, "../.github/workflows/quellen-waechter.yml"), "utf8");
  assert.match(yml, /if: steps\.check\.outputs\.code == '10' && github\.ref == 'refs\/heads\/main'/);
  assert.match(yml, /tee -a "\$GITHUB_STEP_SUMMARY"/);
});
test("norm(): zerlegte Umlaute (u + Trema) gelten als derselbe Buchstabe", () => {
  assert.equal(W.norm("fu\u0308nften Kind"), W.norm("fünften Kind"));
});

// Ausfall ohne Lücke: alles über Zweitquellen geprüft, neue Verordnungen über die Wertetabellen der rvRecht
const RV = "https://rvrecht.deutsche-rentenversicherung.de/SharedDocs/rvRecht/07_AktuelleWerte/A-C/";
const mitTabellen = (...namen) => ({ werte: namen.map((n) => ({ id: n, url: GII + n, zitat: "Wert 1,0", zahlImZitat: "1,0", zweit: { url: `${RV}${n}.html` } })) });
test("Ausfall ist nur ein Hinweis, wenn Zweitquellen alles abdecken, auch neue Verordnungen", async () => {
  const lauf = (belege) => W.lauf({ belege, jahr: 2026, vorher: { "www.gesetze-im-internet.de": 5 }, fetchFn: nurZweit("Wert 1,0") });
  const voll = await lauf(mitTabellen("awert_aktrtwt", "awert_bzgr"));
  assert.deepEqual(voll.funde, []);
  assert.ok(voll.hinweise.some((h) => /www\.gesetze-im-internet\.de.*Zweitquellen/.test(h)));
  assert.equal(voll.stand["www.gesetze-im-internet.de"], 6, "Zähler läuft weiter");
  const luecke = await lauf(mitTabellen("awert_aktrtwt"));
  assert.equal(luecke.funde.length, 1, "Bezugsgröße nicht abgedeckt: weiter ein Fund");
  assert.match(luecke.funde[0], /neue Verordnungen/);
  const beideWeg = await W.lauf({ belege: mitTabellen("awert_aktrtwt", "awert_bzgr"), jahr: 2026, vorher: { "www.gesetze-im-internet.de": 5 }, fetchFn: async () => { throw new Error("offline"); } });
  assert.match(beideWeg.funde[0], /Ohne Prüfung: awert_aktrtwt, awert_bzgr\./);
});
test("Beleg mit manuell und Zweitquelle wird automatisch über die Zweitquelle geprüft", async () => {
  const werte = [{ id: "m", url: "https://a.example/m.pdf", zitat: "Wert 1,0", zahlImZitat: "1,0", manuell: "PDF", zweit: { url: DRV } }];
  const erg = await W.lauf({ belege: { werte }, jahr: 2026, fetchFn: async (url) => (url === DRV ? ANTWORT(200, "Wert 1,0") : ANTWORT(404)) });
  assert.deepEqual(erg.umfang, { gesamt: 1, geprueft: 1, manuell: 0, zweit: 1 });
  assert.deepEqual([erg.funde, erg.hinweise], [[], []]);
});
test("Workflow: Läufe höchstens 5 Tage auseinander, sonst löscht GitHub den Ausfall-Zähler im Cache (nach 7 Tagen ohne Zugriff)", () => {
  const yml = require("fs").readFileSync(require("path").join(__dirname, "../.github/workflows/quellen-waechter.yml"), "utf8");
  const tage = yml.match(/cron: "\d+ \d+ \* \* ([\d,]+)"/)[1].split(",").map(Number).sort();
  const abstaende = tage.map((t, i) => (i + 1 < tage.length ? tage[i + 1] : tage[0] + 7) - t);
  assert.ok(Math.max(...abstaende) <= 5, `Abstände in Tagen: ${abstaende.join(", ")}`);
});
