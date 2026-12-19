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
test("Workflow: Token für den Wächter nur mit Leserechten", () => {
  const yml = require("fs").readFileSync(require("path").join(__dirname, "..", ".github/workflows/quellen-waechter.yml"), "utf8");
  assert.match(yml, /permissions:\n  contents: read\n  issues: write\n/);
  assert.match(yml, /GITHUB_TOKEN: \$\{\{ secrets\.GITHUB_TOKEN \}\}\n        run: \|\n          set \+e\n          node scripts\/quellen-waechter\.js/);
});
