// Ausführen: node --test tests/*.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const P = require("../params.js");
const C = require("../calc.js");
const U = require("../util.js");
const { FAQ, WEGE } = require("../faq.js");

const basis = {
  geburtsdatum: "1966-04-12", heute: "2026-12-13", ri_datum: "2026-08-01",
  ri_anwartschaft: 1200, ri_prognose: 1800, wartezeit_heute: 39, schwerbehindert: false,
  kinder: [1995], kv_zusatz: 2.9, kirchensteuer: 0, weitere_einkuenfte: 0,
};
const regel = (p) => C.grenzen(p.geburtsdatum).regel.monat;

// ---------- Altersgrenzen (§§ 35–38, 235–236b SGB VI) ----------
test("vor 1947 geboren: Regelalter 65", () => assert.deepEqual(C.grenzen("1946-05-05").regel.alter, [65, 0]));
test("Jahrgang 1947: 65/1, Jahrgang 1958: 66/0, Jahrgang 1963: 66/10", () => {
  assert.deepEqual(C.grenzen("1947-05-05").regel.alter, [65, 1]);
  assert.deepEqual(C.grenzen("1958-05-05").regel.alter, [66, 0]);
  assert.deepEqual(C.grenzen("1963-12-31").regel.alter, [66, 10]);
});
test("Langjährig: vor 1949 = 65, 1949 monatsgenau, 1950–1963 Tabelle, ab 1964 = 67", () => {
  assert.deepEqual(C.grenzen("1948-03-03").langjaehrig.alter, [65, 0]);
  assert.deepEqual(C.grenzen("1949-01-10").langjaehrig.alter, [65, 1]);
  assert.deepEqual(C.grenzen("1949-02-10").langjaehrig.alter, [65, 2]);
  assert.deepEqual(C.grenzen("1949-07-10").langjaehrig.alter, [65, 3]);
  assert.deepEqual(C.grenzen("1955-07-10").langjaehrig.alter, [65, 9]);
  assert.deepEqual(C.grenzen("1970-07-10").langjaehrig.alter, [67, 0]);
  assert.deepEqual(C.grenzen("1970-07-10").langjaehrig.frueh, [63, 0]);
});
test("Schwerbehindert: vor 1952 = 63/60, 1952 monatsgenau, 1953–1963 Tabelle, ab 1964 = 65/62", () => {
  const g = (d) => C.grenzen(d).schwerbehindert;
  assert.deepEqual([g("1951-02-02").alter, g("1951-02-02").frueh], [[63, 0], [60, 0]]);
  assert.deepEqual([g("1952-03-02").alter, g("1952-03-02").frueh], [[63, 3], [60, 3]]);
  assert.deepEqual([g("1952-09-02").alter, g("1952-09-02").frueh], [[63, 6], [60, 6]]);
  assert.deepEqual([g("1960-09-02").alter, g("1960-09-02").frueh], [[64, 4], [61, 4]]);
  assert.deepEqual([g("1980-09-02").alter, g("1980-09-02").frueh], [[65, 0], [62, 0]]);
});
test("Besonders langjährig: vor 1953 = 63, 1957 = 63/10, ab 1964 = 65", () => {
  assert.deepEqual(C.grenzen("1952-01-05").besondersLangjaehrig.alter, [63, 0]);
  assert.deepEqual(C.grenzen("1957-01-05").besondersLangjaehrig.alter, [63, 10]);
  assert.deepEqual(C.grenzen("1975-01-05").besondersLangjaehrig.alter, [65, 0]);
});
test("§ 99: Beginn Monat nach Geburtstag, bei Geburt am 1. im Geburtsmonat", () => {
  const g = C.parse("1970-07-01");
  assert.equal(C.mStr(C.beginnMonat(g, [67, 0])), "07.2037");
  assert.equal(C.mStr(C.beginnMonat(C.parse("1970-07-02"), [67, 0])), "08.2037");
  assert.equal(C.mStr(C.beginnMonat(C.parse("1970-11-20"), [66, 2])), "02.2037");
});

// ---------- Rentenwert, Besteuerungsanteil, Tarif ----------
test("Rentenwert nach Datum: 40,79 bis 30.06.2026, 42,52 ab 01.07.2026, vorher keiner", () => {
  assert.equal(C.rentenwertAm("2026-06-30").wert, 40.79);
  assert.equal(C.rentenwertAm("2026-07-01").wert, 42.52);
  assert.equal(C.rentenwertAm("2024-01-01"), null);
});
test("Besteuerungsanteil vor 2023 nicht hinterlegt, 2023 = 82,5 %", () => {
  assert.equal(C.besteuerungsanteil(2022), null);
  assert.equal(C.besteuerungsanteil(2023), 0.825);
});
test("§ 32a EStG 2026: alle fünf Zonen", () => {
  assert.equal(C.est(-5, 2026), 0);
  assert.equal(C.est(15000, 2026), Math.floor((914.51 * 0.2652 + 1400) * 0.2652));
  assert.equal(C.est(40000, 2026), Math.floor((173.10 * 2.2201 + 2397) * 2.2201 + 1034.87));
  assert.equal(C.est(100000, 2026), Math.floor(0.42 * 100000 - 11135.63));
  assert.equal(C.est(300000, 2026), Math.floor(0.45 * 300000 - 19470.38));
  assert.ok(Math.abs(C.est(277825, 2026) - C.est(277826, 2026)) <= 1);
});

// ---------- Hauptrechnung ----------
test("Fehler, wenn für das Datum der Renteninformation kein Rentenwert vorliegt", () => {
  const r = C.rechne({ ...basis, ri_datum: "2024-05-01" }, regel(basis));
  assert.match(r.fehler, /Rentenwert/);
});
test("Rentenwert aus dem Schreiben überschreibt die Tabelle", () => {
  const r = C.rechne({ ...basis, ri_datum: "2024-05-01", ri_rentenwert: 39.32 }, regel(basis));
  assert.equal(r.rwRi, 39.32);
  assert.ok(r.brutto > 0);
});
test("Renteninformation mit Rentenwert 40,79 wird auf 42,52 hochgerechnet", () => {
  const r = C.rechne({ ...basis, ri_datum: "2026-03-01" }, regel(basis));
  assert.equal(r.brutto, Math.round((1800 / 40.79) * 42.52 * 100) / 100);
});
test("Später als Regelalter: Zuschlag 0,5 % je Monat", () => {
  const r = C.rechne(basis, regel(basis) + 12);
  assert.equal(r.zuschlagMonate, 12);
  assert.equal(r.zugangsfaktor, 1.06);
  assert.match(r.rentenart, /später/);
});
test("Besonders langjährig: 45 Jahre → mit 65 abschlagsfrei", () => {
  const p = { ...basis, wartezeit_heute: 44 };
  const r = C.rechne(p, C.grenzen(p.geburtsdatum).besondersLangjaehrig.monat);
  assert.equal(r.rentenart, "Besonders langjährig Versicherte");
  assert.equal(r.zugangsfaktor, 1);
  assert.ok(r.epEntgangen > 0);
});
test("Schwerbehindert: ab 62 mit 36 Monaten Abschlag (10,8 %)", () => {
  const p = { ...basis, schwerbehindert: true };
  const G = C.grenzen(p.geburtsdatum);
  const r = C.rechne(p, G.schwerbehindert.fruehMonat);
  assert.equal(r.rentenart, "Schwerbehinderte Menschen");
  assert.equal(r.monateFrueh, 36);
  assert.equal(r.zugangsfaktor, 0.892);
  const vorher = C.rechne(p, G.schwerbehindert.fruehMonat - 1);
  assert.equal(vorher.moeglich, false);
});
test("Allgemeine Wartezeit 5 Jahre nicht erfüllt → keine Regelaltersrente", () => {
  const r = C.rechne({ ...basis, wartezeit_heute: 0, geburtsdatum: "1960-12-12", heute: "2026-12-13" }, C.grenzen("1960-12-12").regel.monat);
  assert.equal(r.moeglich, false);
  assert.match(r.arten[0].grund, /5 Jahren/);
});
test("PV-Abschlag für 2. bis 5. Kind unter 25, ab dem 6. Kind kein weiterer", () => {
  const p = { ...basis, geburtsdatum: "1990-01-15", heute: "2026-12-13", ri_datum: "2026-08-01" };
  const G = C.grenzen(p.geburtsdatum);
  const r = C.rechne({ ...p, kinder: [2020, 2022, 2024, 2026, 2028, 2030] }, G.regel.monat);
  // Rentenbeginn 2057: alle Kinder über 25 → kein Abschlag
  assert.equal(r.pvSatz, 0.036);
  const r2 = C.rechne({ ...p, kinder: [2035, 2036, 2037, 2038, 2039, 2040] }, G.regel.monat);
  assert.equal(Math.round(r2.pvSatz * 10000) / 10000, 0.026);
  assert.match(r2.pvText, /4 × 0,25/);
});
test("Kirchensteuer und weitere Einkünfte erhöhen die Steuer, Soli-Hinweis bei hoher Steuer", () => {
  const G = regel(basis);
  const ohne = C.rechne(basis, G);
  const ki = C.rechne({ ...basis, kirchensteuer: 9 }, G);
  assert.ok(ki.steuer > ohne.steuer);
  const mehr = C.rechne({ ...basis, weitere_einkuenfte: 30000 }, G);
  assert.ok(mehr.steuer > ohne.steuer);
  const reich = C.rechne({ ...basis, weitere_einkuenfte: 120000 }, G);
  assert.match(reich.soliHinweis, /Solidaritätszuschlag/);
  assert.equal(ohne.soliHinweis, null);
});
test("Zusatzbeitrag leer → 2,9 %", () => {
  const r = C.rechne({ ...basis, kv_zusatz: "" }, regel(basis));
  assert.equal(r.kvZusatz, 0.029);
});
test("Rechenweg hat 11 Schritte, jeder mit Formel und Ergebnis", () => {
  const r = C.rechne({ ...basis, kirchensteuer: 8, weitere_einkuenfte: 1000 }, regel(basis) - 10);
  assert.equal(r.rechenweg.length, 11);
  for (const s of r.rechenweg) { assert.ok(s.formel); assert.ok(s.ergebnis); }
  assert.match(r.rechenweg[9].formel, /Kirchensteuer/);
  const z = C.rechne(basis, regel(basis) + 3);
  assert.match(z.rechenweg[3].formel, /0,005/);
});
test("Szenarien: von frühestens bis Regelalter + 36 Monate, Netto steigt mit späterem Beginn", () => {
  const s = C.szenarien(basis);
  assert.equal(s[s.length - 1].beginnMi, regel(basis) + 36);
  const moegl = s.filter((r) => r.moeglich);
  for (let i = 1; i < moegl.length; i++) assert.ok(moegl[i].netto >= moegl[i - 1].netto);
});
test("Break-even: früher Beginn holt der Regelbeginn nach endlicher Zeit ein; Sonderfälle null", () => {
  const s = C.szenarien(basis);
  const reg = s.find((r) => r.beginnMi === regel(basis));
  const frueh = s.find((r) => r.moeglich && r.beginnMi < reg.beginnMi);
  const be = C.breakEven(frueh, reg);
  assert.ok(be.monateNachRegel > 0);
  // Prüfung: bis zum Break-even ist die Summe gleich oder größer
  const n = reg.beginnMi - frueh.beginnMi;
  assert.ok(reg.netto * be.monateNachRegel >= frueh.netto * (n + be.monateNachRegel) - 1e-6);
  assert.equal(C.breakEven(reg, reg), null);
  assert.equal(C.breakEven({ moeglich: false }, reg), null);
});

// ---------- Hilfsfunktionen ----------
test("zahl(): deutsche und englische Schreibweisen", () => {
  assert.equal(U.zahl("1.234,56"), 1234.56);
  assert.equal(U.zahl("1234,5"), 1234.5);
  assert.equal(U.zahl("1234.56"), 1234.56);
  assert.equal(U.zahl("1.250"), 1250);
  assert.equal(U.zahl(" 2,9 % "), 2.9);
  assert.equal(U.zahl("1.780,00 €"), 1780);
  assert.equal(U.zahl(""), "");
  assert.equal(U.zahl(null), "");
  assert.equal(U.zahl("abc"), "");
});
test("zahlText(): deutsch formatiert, leer bleibt leer", () => {
  assert.equal(U.zahlText(1234.5), "1.234,5");
  assert.equal(U.zahlText(""), "");
  assert.equal(U.zahlText(null), "");
});
test("esc(): HTML-Sonderzeichen", () => assert.equal(U.esc(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;"));
test("csvParse(): Semikolon, Anführungszeichen, CRLF, leere Zeilen", () => {
  const t = 'Anbieter;Betrag\r\n"DRV; gesetzlich";"1.250,00"\r\n\r\n"Mit ""Zitat""";12\n';
  assert.deepEqual(U.csvParse(t), [["Anbieter", "Betrag"], ["DRV; gesetzlich", "1.250,00"], ['Mit "Zitat"', "12"]]);
});
test("csvParse(): Komma als Trenner, letzte Zeile ohne Umbruch", () => {
  assert.deepEqual(U.csvParse("a,b\n1,2"), [["a", "b"], ["1", "2"]]);
});

// ---------- Belegpflicht: jeder Wert und jede FAQ-Antwort hat eine Quelle ----------
function quellenIn(o, pfad, out) {
  if (o && typeof o === "object") {
    if (o.url && o.titel) out.push([pfad, o.url]);
    for (const [k, v] of Object.entries(o)) quellenIn(v, pfad + "." + k, out);
  }
  return out;
}
test("params.js: jede Quelle ist eine https-URL einer amtlichen oder benannten Stelle", () => {
  const q = quellenIn(P, "P", []);
  assert.ok(q.length > 20);
  for (const [pfad, url] of q) assert.match(url, /^https:\/\/(www\.)?(gesetze-im-internet|recht\.bund|deutsche-rentenversicherung|bundesgesundheitsministerium|bundesregierung|tk|aok|rentenuebersicht|vbl)\./, pfad);
});
test("params.js: jeder Wert mit Status hat eine Quelle, Entwürfe sind markiert", () => {
  const walk = (o, pfad) => {
    if (!o || typeof o !== "object") return;
    if (o.status) { assert.ok(["gesetz", "festgelegt", "entwurf"].includes(o.status), pfad); assert.ok(o.quelle, pfad + " ohne Quelle"); }
    for (const [k, v] of Object.entries(o)) if (k !== "quelle") walk(v, pfad + "." + k);
  };
  walk(P, "P");
  assert.equal(P.steuer.grundfreibetragEntwurf.status, "entwurf");
});
test("params.js: Jahreslisten (Tarife, Bezugsgrößen, Zusatzbeitrag, Zuschlag für Kinderlose) aufsteigend nach Jahr, je mindestens ein gültiger Eintrag", () => {
  // jahresWert() nimmt den letzten passenden Eintrag der Liste: das stimmt nur bei aufsteigender Reihenfolge
  for (const [name, liste] of [["steuer.tarife", P.steuer.tarife], ["versorgung.bezugsgroessen", P.versorgung.bezugsgroessen], ["kv.zusatzDurchschnitt", P.kv.zusatzDurchschnitt], ["pv.kinderlosZuschlaege", P.pv.kinderlosZuschlaege]]) {
    assert.ok(liste.length >= 1 && liste.some((e) => e.status !== "entwurf"), name + ": kein gültiger Eintrag");
    for (let i = 1; i < liste.length; i++) assert.ok(liste[i].jahr > liste[i - 1].jahr, `${name}.${i}: Jahr ${liste[i].jahr} nicht nach ${liste[i - 1].jahr}`);
  }
});
test("faq.js: jede Antwort hat mindestens eine Quelle, Wege haben nummerierte Schritte mit Links", () => {
  assert.ok(FAQ.length >= 10);
  for (const f of FAQ) { assert.ok(f.frage.endsWith("?"), f.frage); assert.ok(f.quellen.length >= 1, f.frage); for (const q of f.quellen) assert.match(q.url, /^https:\/\//); }
  assert.ok(WEGE.every((w) => w.schritte.length >= 3));
  assert.ok(WEGE.flatMap((w) => w.schritte).flatMap((s) => s.match(/https:\/\/[^\s"<>)]+/g) || []).some((u) => new URL(u).hostname === "app.rentenuebersicht.de"));
});

test("Wartezeit unter 5 Jahren bei Regelalter: Regelaltersrente nicht möglich, keine Beträge", () => {
  const r = C.rechne({ geburtsdatum: "1962-01-15", heute: "2026-12-13", ri_datum: "2026-08-01", ri_anwartschaft: 50, ri_prognose: 80, wartezeit_heute: 1, kinder: [] }, C.grenzen("1962-01-15").regel.monat);
  assert.equal(r.moeglich, false);
  assert.equal(r.netto, undefined);
  assert.match(r.arten[0].grund, /5 Jahren nicht erfüllt/);
});
test("Zusatzbeitrag leer: Durchschnitt aus params.js (BMG) für das Beginnjahr", () => {
  assert.equal(C.zusatzDurchschnitt(2027).wert, P.kv.zusatzDurchschnitt.find((z) => z.jahr === 2027).wert);
  assert.equal(C.zusatzDurchschnitt(2040).jahr, 2027);
  assert.equal(C.zusatzDurchschnitt(2020).jahr, 2026);
  const fall = { geburtsdatum: "1968-03-15", heute: "2026-12-13", ri_datum: "2026-08-01", ri_anwartschaft: 1250, ri_prognose: 1780, wartezeit_heute: 38, kinder: [] };
  const mi = C.grenzen("1968-03-15").regel.monat;
  assert.equal(C.rechne({ ...fall, kv_zusatz: "" }, mi).kv, C.rechne({ ...fall, kv_zusatz: 2.9 }, mi).kv);
});

test("Betriebsrenten: KV voller Satz über Freibetrag 197,75 €, PV ganz über 1/20 der Bezugsgröße, Freibetrag nur einmal", () => {
  const fall = { geburtsdatum: "1968-03-15", heute: "2026-12-13", ri_datum: "2026-08-01", ri_anwartschaft: 1250, ri_prognose: 1780, wartezeit_heute: 38, kinder: [1998, 2001], kv_zusatz: 2.9 };
  const G = C.grenzen(fall.geburtsdatum).regel.monat;
  const ohne = C.rechne(fall, G);
  const mit = C.rechne({ ...fall, betriebsrenten: [{ name: "VBL", betrag: 300 }, { name: "Pensionskasse", betrag: 100 }] }, G);
  assert.equal(C.bezugsgroesse(2026) / P.versorgung.anteilBezugsgroesse.wert, 197.75, "3.955 € ÷ 20 = 197,75 €");
  assert.equal(mit.bav, 400);
  assert.equal(mit.kvBav, Math.round((400 - 197.75) * (0.146 + 0.029) * 100) / 100);
  assert.equal(mit.pvBav, Math.round(400 * ohne.pvSatz * 100) / 100);
  assert.equal(mit.brutto, ohne.brutto, "gesetzliche Rente unverändert");
  assert.ok(mit.steuer > ohne.steuer, "Betriebsrente erhöht die Steuer");
  assert.equal(mit.netto, Math.round((mit.brutto + 400 - mit.kv - mit.pv - mit.kvBav - mit.pvBav - mit.steuer) * 100) / 100);
  const klein = C.rechne({ ...fall, betriebsrenten: [{ name: "klein", betrag: 150 }] }, G);
  assert.equal(klein.kvBav, 0); assert.equal(klein.pvBav, 0);
  const genau = C.rechne({ ...fall, betriebsrenten: [{ name: "Grenze", betrag: 197.75 }] }, G);
  assert.equal(genau.pvBav, 0, "Freigrenze: genau 197,75 € bleibt frei");
  assert.ok(mit.rechenweg.some((s) => /Betriebsrenten/.test(s.schritt)));
});

test("Betriebsrenten: VBL-Abschlag 0,3 % je Monat höchstens 10,8 %, Ertragsanteil nach Alter, andere Verträge mit eigener Kürzung", () => {
  const fall = { geburtsdatum: "1968-03-15", heute: "2026-12-13", ri_datum: "2026-08-01", ri_anwartschaft: 1250, ri_prognose: 1780, wartezeit_heute: 38, kinder: [1998, 2001], kv_zusatz: 2.9 };
  const G = C.grenzen(fall.geburtsdatum);
  const frueh = G.langjaehrig.fruehMonat; // 48 Monate vor Regelaltersgrenze
  const br = [{ name: "VBL", betrag: 400, art: "vbl", steuer: "ertrag", anteilVoll: "", kuerzung: "" }, { name: "PK", betrag: 100, art: "andere", steuer: "voll", anteilVoll: "", kuerzung: 0.5 }, { name: "DV", betrag: 100, art: "andere", steuer: "teil", anteilVoll: 50, kuerzung: "" }];
  const r = C.rechne({ ...fall, betriebsrenten: br }, frueh);
  assert.equal(r.monateFrueh, 48);
  assert.ok(Math.abs(r.bavListe[0].kuerzung - 0.108) < 1e-12, "VBL: 48 × 0,3 % = 14,4 %, gedeckelt auf 10,8 %");
  assert.ok(Math.abs(r.bavListe[1].kuerzung - 0.24) < 1e-12, "eigene Kürzung 0,5 % × 48");
  assert.equal(r.bavListe[2].kuerzung, 0, "ohne Angabe ungekürzt");
  assert.equal(r.alterVollendet, 63); assert.equal(r.ertragsanteil, 0.2);
  const erwartet = 400 * 0.892 * 0.2 + 100 * 0.76 + 100 * (0.5 + 0.5 * 0.2);
  assert.ok(Math.abs(r.bavSteuerpflichtig - Math.round(erwartet * 100) / 100) < 0.011);
  const rRegel = C.rechne({ ...fall, betriebsrenten: br }, G.regel.monat);
  assert.equal(rRegel.bavListe[0].kuerzung, 0); assert.equal(rRegel.alterVollendet, 67); assert.equal(rRegel.ertragsanteil, 0.17);
  const spaet = C.rechne({ ...fall, betriebsrenten: br }, G.regel.monat + 12);
  assert.equal(spaet.bavListe[0].betrag, 400, "VBL: kein Zuschlag bei späterem Beginn");
  const nurVbl = [{ name: "VBL", betrag: 400, art: "vbl", steuer: "voll", anteilVoll: "", kuerzung: "" }];
  const kurz = C.rechne({ ...fall, wartezeit_heute: 30, betriebsrenten: nurVbl }, G.regel.monat - 10);
  assert.ok(Math.abs(kurz.bavListe[0].kuerzung - 0.03) < 1e-12, "10 Monate × 0,3 %");
  const bl = C.rechne({ ...fall, betriebsrenten: nurVbl }, G.regel.monat - 10);
  assert.equal(bl.monateFrueh, 0); assert.equal(bl.bavListe[0].kuerzung, 0, "abschlagsfreie Rente (45 Jahre): auch VBL ungekürzt, da Zugangsfaktor nicht herabgesetzt");
  const geb1 = C.rechne({ ...fall, geburtsdatum: "1968-03-01", betriebsrenten: br }, C.grenzen("1968-03-01").regel.monat);
  assert.equal(geb1.alterVollendet, 67);
});

test("Jedes Eingabefeld erklärt, wo der Wert steht; Direktlinks nur auf bekannte Quellen", () => {
  const fs = require("fs"), path = require("path");
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const form = html.slice(html.indexOf('id="pflicht"'), html.indexOf('id="csv-box"'));
  const felder = form.split('<div class="feld">').slice(1);
  assert.ok(felder.length >= 11, "erwartet mindestens 11 Felder, gefunden " + felder.length);
  for (const f of felder) {
    const id = (f.match(/for="([a-z_]+)"/) || [])[1];
    assert.match(f, /<details class="info"><summary>[^<]+<\/summary>/, "Feld ohne Erklärung: " + id);
  }
  const { Q } = require("../faq.js");
  for (const [, k] of html.matchAll(/data-quelle="([a-zA-Z0-9]+)"/g)) assert.ok(Q[k] && /^https:\/\//.test(Q[k].url), "unbekannte Quelle " + k);
});

test("Privat versichert: kein Abzug von der Rente, Zuschuss § 106 Abs. 3 SGB VI höchstens halber Beitrag, keine Beiträge auf Betriebsrenten", () => {
  const fall = { geburtsdatum: "1968-03-15", heute: "2026-12-13", ri_datum: "2026-08-01", ri_anwartschaft: 1250, ri_prognose: 1780, wartezeit_heute: 38, kinder: [], kv_art: "pkv", pkv_beitrag: 600, ppv_beitrag: 80, betriebsrenten: [{ name: "VBL", betrag: 300 }] };
  const mi = C.grenzen(fall.geburtsdatum).regel.monat;
  const r = C.rechne(fall, mi);
  assert.equal(r.kv, 0); assert.equal(r.pv, 0); assert.equal(r.kvBav, 0); assert.equal(r.pvBav, 0);
  const halberSatz = (P.kv.allgemein.wert + r.kvZusatzDurchschnitt) / 2;
  assert.ok(Math.abs(r.zuschuss - Math.min(r.brutto * halberSatz, 300)) < 0.01);
  assert.ok(Math.abs(r.netto - (r.brutto + r.bav - (600 - r.zuschuss) - 80 - r.steuer)) < 0.02);
  // Deckel: kleiner Beitrag → Zuschuss = halber Beitrag
  const klein = C.rechne({ ...fall, pkv_beitrag: 100 }, mi);
  assert.equal(klein.zuschuss, 50);
  assert.ok(klein.rechenweg.some((s) => /Zuschuss/.test(s.schritt)));
  assert.ok(!klein.rechenweg.some((s) => /Krankenversicherung auf Betriebsrenten/.test(s.schritt)));
  // Validierung: privat ohne Beitrag ist ein Fehler, unbekannte Art wird gesetzlich
  assert.equal(U.profilPruefen({ kv_art: "pkv" }, "2026-12-13").fehler.some((f) => /Monatsbeitrag/.test(f)), true);
  assert.equal(U.profilPruefen({ kv_art: "xyz" }, "2026-12-13").profil.kv_art, "gkv");
});

test("Private Renten: Riester voll, Rürup mit Besteuerungsanteil, private Rente mit Ertragsanteil; keine KV/PV (§ 229 SGB V)", () => {
  const fall = { geburtsdatum: "1968-03-15", heute: "2026-12-13", ri_datum: "2026-08-01", ri_anwartschaft: 1250, ri_prognose: 1780, wartezeit_heute: 38, kinder: [], kv_zusatz: 2.9 };
  const mi = C.grenzen(fall.geburtsdatum).regel.monat;
  const r = C.rechne({ ...fall, betriebsrenten: [{ name: "R", betrag: 100, art: "riester" }, { name: "B", betrag: 100, art: "ruerup" }, { name: "P", betrag: 100, art: "privat" }] }, mi);
  assert.equal(r.vb, 0); assert.equal(r.kvBav, 0); assert.equal(r.pvBav, 0);
  assert.ok(Math.abs(r.bavSteuerpflichtig - (100 + 100 * r.besteuerungsanteil + 100 * 0.17)) < 0.01);
  assert.ok(r.rechenweg.some((s) => /Riester-Rente R/.test(s.schritt)));
  // gemischt: KV nur auf die Betriebsrente
  const m = C.rechne({ ...fall, betriebsrenten: [{ name: "BAV", betrag: 400, art: "andere" }, { name: "P", betrag: 300, art: "privat" }] }, mi);
  assert.equal(m.vb, 400);
  assert.ok(Math.abs(m.kvBav - (400 - C.bezugsgroesse(2026) / P.versorgung.anteilBezugsgroesse.wert) * (P.kv.allgemein.wert + 0.029)) < 0.01);
  // Validierung: private Art erzwingt Steuer „voll“ (vom Gesetz festgelegt), Kürzung erlaubt
  const v = U.profilPruefen({ betriebsrenten: [{ name: "P", betrag: 100, art: "privat", steuer: "teil", kuerzung: "0,5" }] }, "2026-12-13");
  assert.deepEqual(v.fehler, []); assert.equal(v.profil.betriebsrenten[0].steuer, "voll"); assert.equal(v.profil.betriebsrenten[0].kuerzung, 0.5);
});

test("Bezugsgröße 2027 (4.130 €) gilt erst, wenn sie nicht mehr Entwurf ist; Freibetrag dann 206,50 €", () => {
  const b27 = P.versorgung.bezugsgroessen.find((b) => b.jahr === 2027);
  assert.equal(b27.status, "gesetz", "verkündet im BGBl. 2026 I Nr. 387");
  const fall = { geburtsdatum: "1968-03-15", heute: "2027-01-05", ri_datum: "2026-08-01", ri_anwartschaft: 1250, ri_prognose: 1780, wartezeit_heute: 38, kinder: [], kv_zusatz: 2.9, betriebsrenten: [{ name: "B", betrag: 300 }] };
  const mi = C.grenzen(fall.geburtsdatum).regel.monat;
  assert.equal(C.bezugsgroesse(2026), 3955);
  assert.equal(C.bezugsgroesse(2027), 4130);
  assert.equal(C.rechne(fall, mi).freibetragKV, 206.5);
  assert.equal(C.rechne({ ...fall, heute: "2026-12-13" }, mi).freibetragKV, 197.75);
  // Ein Entwurf würde nie verrechnet
  b27.status = "entwurf";
  try {
    assert.equal(C.bezugsgroesse(2027), 3955);
    assert.equal(C.rechne(fall, mi).freibetragKV, 197.75);
  } finally { b27.status = "gesetz"; }
});

test("riLesen(): findet Anwartschaft, Hochrechnung, Datum, Rentenwert, Geburtsdatum; Erwerbsminderungsrente wird nicht verwechselt", () => {
  const t = `Berlin, 01.08.2026\nRenteninformation\nGeburtsdatum 15.03.1968\nRente wegen voller Erwerbsminderung … eine monatliche Rente von 1.402,17 EUR.\nHöhe Ihrer künftigen Regelaltersrente\n… eine monatliche Rente von 1.780,45 EUR.\nIhre bereits erreichte Rentenanwartschaft entspräche einer monatlichen Rente von 1.250,10 EUR.\nDer aktuelle Rentenwert beträgt 42,52 EUR.`;
  const r = U.riLesen(t);
  assert.deepEqual(r.werte, { ri_anwartschaft: 1250.1, ri_prognose: 1780.45, ri_rentenwert: 42.52, geburtsdatum: "1968-03-15", ri_datum: "2026-08-01" });
  assert.deepEqual(r.hinweise, []);
  // Texterkennung: Leerzeichen als Tausendertrenner, geschütztes Leerzeichen
  assert.equal(U.riLesen("Rentenanwartschaft\u00a0von 1 250,10 €", { leerTrenner: true }).werte.ri_anwartschaft, 1250.1);
  // Im PDF-Text gilt das Leerzeichen nicht als Tausender-Trenner: „Anlage 3 876,54“ in einer Zeile
  assert.equal(U.riLesen("Ihre Rentenanwartschaft entspräche nach Anlage 3 876,54 EUR").werte.ri_anwartschaft, 876.54);
  assert.equal(U.riLesen("Rentenanwartschaft 2.057,24 EUR").werte.ri_anwartschaft, 2057.24);
  // Eine Zahl vor dem Zeilenumbruch (Anlage, Fußnote, Seitenzahl) gehört nicht zum Betrag
  assert.equal(U.riLesen("Ihre Rentenanwartschaft entspräche nach Anlage 3\n876,54 EUR").werte.ri_anwartschaft, 876.54);
  // Geburtsdatum zuerst im Text: Datum des Schreibens ist das nächste Datum
  assert.equal(U.riLesen("geboren am 15.03.1968, Schreiben vom 01.08.2026").werte.ri_datum, "2026-08-01");
  // Fehlt das Stichwort, wird nichts geraten
  const leer = U.riLesen("Betrag 1.250,10 EUR");
  assert.equal(leer.werte.ri_anwartschaft, ""); assert.equal(leer.werte.ri_prognose, "");
  assert.deepEqual(U.riLesen("").hinweise, ["Im Text wurden keine Eurobeträge gefunden."]);
  assert.equal(U.riLesen(null).werte.ri_datum, "");
  // Unplausibel: Anwartschaft größer als Hochrechnung → Hinweis
  assert.equal(U.riLesen("künftigen Regelaltersrente 900,00 EUR. Rentenanwartschaft 1.250,10 EUR").hinweise.length, 1);
  // ungültige Daten und zu große Beträge werden ignoriert
  assert.deepEqual(U.riLesen("31.02.2026 und 123.456,00").daten, []);
});

test("riLesen(): Entgeltpunkte und Erwerbsminderungsrente nur zur Kontrolle, mit Plausibilitätsprüfung", () => {
  const t = "Rente wegen voller Erwerbsminderung … 1.402,17 EUR. Ihre bereits erreichte Rentenanwartschaft … 1.250,10 EUR. Entgeltpunkte bisher 29,4003. Der aktuelle Rentenwert beträgt 42,52 EUR.";
  const r = U.riLesen(t);
  assert.deepEqual(r.kontrolle, { entgeltpunkte: 29.4003, erwerbsminderung: 1402.17, beginn: "", beitragSelbst: "", beitragArbeitgeber: "" });
  assert.deepEqual(r.hinweise, []);
  const falsch = U.riLesen(t.replace("29,4003", "39,4003"));
  assert.ok(falsch.hinweise.some((h) => /Entgeltpunkte/.test(h)));
  assert.equal(U.riLesen("ohne Punkte").kontrolle.entgeltpunkte, "");
});

// Anonymisierter Nachbau einer echten Renteninformation (2026): Die Beträge im Kasten stehen im PDF-Text
// gesammelt HINTER den drei Beschriftungen. Name, Anschrift und Versicherungsnummer sind erfunden bzw. entfernt.
const NACHBAU_BLOCK = `Versicherungsnummer, Kennzeichen
00 000000 X 000
Datum 03.06.2026
Deutsche Rentenversicherung Bund 10704 Berlin
DV 06.26 0,95 Deutsche Post
*09.06.26*
Frau
Erika Muster
Ihre Renteninformation
in dieser Renteninformation haben wir die für Sie vom 01.09.1990 bis zum 31.12.2025 gespeicherten
Daten und das geltende Rentenrecht berücksichtigt. Ihre Regelaltersrente würde am 01.04.2035 beginnen.
Rente wegen voller Erwerbsminderung
Wären Sie heute wegen gesundheitlicher Einschränkungen voll
erwerbsgemindert, bekämen Sie von uns eine monatliche Rente von:
Höhe Ihrer künftigen Regelaltersrente
Ihre bislang erreichte Rentenanwartschaft entspräche nach heutigem Stand
einer monatlichen Rente von:
Sollten bis zum Rentenbeginn Beiträge wie im Durchschnitt der letzten fünf
Kalenderjahre gezahlt werden, bekämen Sie ohne Berücksichtigung von
Rentenanpassungen von uns eine monatliche Rente von:
Rentenanpassung
1.512,40 EUR
1.223,73 EUR
1.498,02 EUR
Aufgrund zukünftiger Rentenanpassungen kann die errechnete Rente in Höhe von 1.498,02 EUR
tatsächlich höher ausfallen.
monatliche Rente von etwa 1.650 EUR.
aktuellen Rentenwert vervielfältigt. Der aktuelle Rentenwert beträgt zurzeit 40,79 EUR.
Rentenbeiträge und Entgeltpunkte
Bisher haben wir für Ihr Rentenkonto folgende Beiträge erhalten:
Von Ihnen
Von Ihrem/n Arbeitgeber/n
Aus den erhaltenen Beiträgen und Ihren sonstigen
Versicherungszeiten haben Sie bisher insgesamt Entgeltpunkte in
folgender Höhe erworben:
Rente wegen voller Erwerbsminderung
101.234,56 EUR
99.876,54 EUR
30,0007`;

test("riLesen(): Kasten mit gesammelten Beträgen (echtes Layout, anonymisiert) wird der Reihe nach zugeordnet", () => {
  const r = U.riLesen(NACHBAU_BLOCK);
  assert.deepEqual(r.werte, { ri_anwartschaft: 1223.73, ri_prognose: 1498.02, ri_rentenwert: 40.79, geburtsdatum: "", ri_datum: "2026-06-03" });
  assert.deepEqual(r.kontrolle, { entgeltpunkte: 30.0007, erwerbsminderung: 1512.4, beginn: "2035-04-01", beitragSelbst: 101234.56, beitragArbeitgeber: 99876.54 });
  assert.deepEqual(r.hinweise, []);
  // Dieselben Angaben, Beträge direkt hinter der Beschriftung (z. B. Texterkennung eines Fotos)
  const zeilen = NACHBAU_BLOCK.replace(/\n1\.512,40 EUR\n1\.223,73 EUR\n1\.498,02 EUR/, "")
    .replace("eine monatliche Rente von:\nHöhe", "eine monatliche Rente von: 1.512,40 EUR\nHöhe")
    .replace("einer monatlichen Rente von:", "einer monatlichen Rente von: 1.223,73 EUR")
    .replace("Rentenanpassungen von uns eine monatliche Rente von:", "Rentenanpassungen von uns eine monatliche Rente von: 1.498,02 EUR");
  const z = U.riLesen(zeilen);
  assert.equal(z.werte.ri_anwartschaft, 1223.73);
  assert.equal(z.werte.ri_prognose, 1498.02);
  assert.equal(z.kontrolle.erwerbsminderung, 1512.4);
  // Beträge über 100.000 € werden vollständig gelesen, nicht abgeschnitten
  assert.ok(r.betraege.includes(101234.56));
  assert.ok(!r.betraege.includes(1234.56));
  // Verdächtig: Anwartschaft = Erwerbsminderungsrente bzw. = Hochrechnung → Hinweis
  assert.ok(U.riLesen("Rente wegen voller Erwerbsminderung 900,00 EUR").hinweise.length === 0);
  assert.ok(U.riLesen("Rentenanwartschaft 900,00 EUR. Hochrechnung 900,00 EUR").hinweise.some((h) => /gleich/.test(h)));
});

test("datumMaske(): Punkte werden beim Tippen gesetzt, eigene Punkte bleiben", () => {
  const schritte = []; let v = "";
  for (const z of "18111987") { v = U.datumMaske(v + z); schritte.push(v); }
  assert.deepEqual(schritte, ["1", "18.", "18.1", "18.11.", "18.11.1", "18.11.19", "18.11.198", "18.11.1987"]);
  assert.equal(U.datumMaske("18111987"), "18.11.1987");       // eingefügt
  assert.equal(U.datumMaske("181119870"), "18.11.1987");      // höchstens 8 Ziffern
  assert.equal(U.datumMaske("18.."), "18.");                   // Punkt doppelt getippt
  assert.equal(U.datumMaske("1.3.1968"), "1.3.1968");          // eigene Punkte an anderer Stelle
  assert.equal(U.datumMaske("15.3.1968"), "15.3.1968");
  assert.equal(U.datumMaske("1968-03-15"), "1968-03-15");      // ISO bleibt
  assert.equal(U.datumMaske(null), "");
  assert.equal(U.datumLesen(U.datumMaske("18111987")), "1987-11-18");
});

// Audit #8: Zahlen aus params.js dürfen in Anzeigetexten nicht fest eingetippt sein (sonst veralten sie still).
test("Anzeigetexte: keine fest eingetippten Rechenwerte außerhalb von params.js; Rückfallwerte im HTML = params.js", () => {
  const fs = require("fs"), path = require("path");
  
  const { W } = require("../faq.js");
  const de = (x, d = 2) => x.toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: d });
  const proz = (x) => de(x * 100) + " %", pkt = (x) => de(x * 100) + " Punkte", euro2 = (x) => x.toLocaleString("de-DE", { minimumFractionDigits: 2 });
  const verboten = new Set([
    proz(P.kv.allgemein.wert), proz(P.pv.satz.wert), ...P.pv.kinderlosZuschlaege.flatMap((z) => [proz(P.pv.satz.wert + z.wert), pkt(z.wert)]), pkt(P.pv.abschlagJeKind.wert),
    proz(P.zugangsfaktor.proMonatFrueher), proz(P.zugangsfaktor.proMonatSpaeter), de(P.zugangsfaktor.proMonatFrueher, 3), de(P.zugangsfaktor.proMonatSpaeter, 3),
    proz(P.versorgung.vblAbschlagHoechstens.wert), ...P.versorgung.bezugsgroessen.map((b) => euro2(b.wert / P.versorgung.anteilBezugsgroesse.wert)),
    ...P.rentenwerte.map((r) => euro2(r.wert)), ...P.kv.zusatzDurchschnitt.map((z) => proz(z.wert)),
    de(P.steuer.werbungskostenPauschale.wert) + " €", de(P.steuer.sonderausgabenPauschale.wert) + " €",
    ...P.steuer.tarife.map((t) => de(t.grundfreibetrag)), de(P.steuer.grundfreibetragEntwurf.wert), de(P.steuer.soliFreigrenze.wert), de(P.steuer.soliFreigrenzeSplitting.wert),
    ...P.versorgung.bezugsgroessen.map((b) => de(b.wert)),
  ]);
  const ohneKommentare = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
  const funde = [];
  for (const f of ["calc.js", "app.js", ...fs.readdirSync(path.join(__dirname, "..", "app")).map((d) => "app/" + d), "faq.js", "util.js", "einlesen.js", "index.html"]) {
    let t = fs.readFileSync(path.join(__dirname, "..", f), "utf8");
    if (f.endsWith(".js")) t = ohneKommentare(t);
    else {
      // Rückfallwerte in <span data-wert="…"> müssen dem Wert aus params.js entsprechen, danach zählen sie nicht
      for (const m of t.matchAll(/<span data-wert="(\w+)">([^<]*)<\/span>/g)) assert.equal(m[2], W[m[1]], `index.html data-wert="${m[1]}"`);
      t = t.replace(/<span data-wert="\w+">[^<]*<\/span>/g, "");
    }
    for (const v of verboten) if (t.includes(v)) funde.push(`${f}: „${v}“`);
  }
  assert.deepEqual(funde, []);
});

test("PV-Abschlag für Kinder unter 25: nach Monat genau, ohne Monat vorsichtig; Wegfall wird genannt (Audit #14)", () => {
  // Beginn Regelaltersgrenze 1968-03-15 → 01.04.2035. Zwei Kinder: Abschlag nur, solange beide unter 25 sind (§ 55 Abs. 3 SGB XI).
  const fall = { geburtsdatum: "1968-03-15", heute: "2026-12-13", ri_datum: "2026-08-01", ri_anwartschaft: 1250, ri_prognose: 1780, wartezeit_heute: 38, kv_zusatz: 2.9 };
  const G = C.grenzen(fall.geburtsdatum);
  assert.equal(C.mStr(G.regel.monat), "04.2035");
  const satz = (kinder) => Math.round(C.rechne({ ...fall, kinder }, G.regel.monat).pvSatz * 1e4) / 1e4;
  const voll = Math.round(P.pv.satz.wert * 1e4) / 1e4, mitAbschlag = Math.round((P.pv.satz.wert - P.pv.abschlagJeKind.wert) * 1e4) / 1e4;
  assert.equal(satz(["2012", "05.2010"]), mitAbschlag);   // wird 25 im Mai 2035: Abschlag im April noch da
  assert.equal(satz(["2012", "03.2010"]), voll);          // wurde 25 im März 2035: im April kein Abschlag mehr
  assert.equal(satz(["2012", "04.2010"]), mitAbschlag);   // Monat der Vollendung zählt noch („bis zum Ablauf des Monats“)
  assert.equal(satz(["2012", "2010"]), voll);              // nur Jahr: vorsichtig bis Januar 2035
  assert.equal(satz(["2012", "2011"]), mitAbschlag);
  assert.equal(satz(["2012", "2010-05"]), mitAbschlag);    // ISO-Schreibweise
  const r = C.rechne({ ...fall, kinder: ["2012", "05.2010"] }, G.regel.monat);
  assert.match(r.pvText, /ab 06\.2035 entfällt/);
  // Eingabeprüfung: Jahr oder Monat.Jahr, ungültige Monate werden gemeldet
  assert.equal(U.profilPruefen({ ...fall, kinder: "1998; 3.2001 2004" }).profil.kinder, "1998, 03.2001, 2004");
  assert.ok(U.profilPruefen({ ...fall, kinder: "13.2001" }).fehler.some((f) => /Kinder/.test(f)));
});

test("PV-Abschlag: Kinder ab 25 zählen nicht mit (§ 55 Abs. 3 SGB XI), Beispiele von GKV-Spitzenverband und TK", () => {
  // Beginn 01.07.2031. Alter der Kinder zu diesem Tag, Beispiele aus den Quellen: GKV-Spitzenverband (28.03.2024) Nr. 3.1, TK „Welcher PV-Beitragssatz“
  const fall = { geburtsdatum: "1964-06-15", heute: "2026-12-26", ri_datum: "2026-08-01", ri_anwartschaft: 1600, ri_prognose: 1900, wartezeit_heute: 38 };
  const mi = C.grenzen(fall.geburtsdatum).regel.monat;
  assert.equal(C.mStr(mi), "07.2031");
  const r = (kinder) => C.rechne({ ...fall, kinder }, mi), abschlaege = (kinder) => Math.round((P.pv.satz.wert - r(kinder).pvSatz) / P.pv.abschlagJeKind.wert);
  const alter = (...a) => a.map((x) => `03.${2031 - x}`);
  assert.equal(abschlaege(alter(13, 11, 7, 5)), 3);       // GKV-SV Beispiel a)
  assert.equal(abschlaege(alter(27, 25, 19, 18)), 1);     // GKV-SV Beispiel b)
  assert.equal(abschlaege(alter(22)), 0);                 // TK Beispiel 1
  assert.equal(abschlaege(alter(26, 24, 22, 19)), 2);     // TK Beispiel 2
  assert.equal(abschlaege(alter(26, 25)), 0);             // TK Beispiel 3
  assert.equal(abschlaege(alter(30, 20)), 0);             // nur ein Kind unter 25
  assert.equal(abschlaege(alter(30, 28, 20, 19, 18, 17, 16)), 4); // fünf unter 25: volle Entlastung trotz älterer Kinder
  // Wegfall: sobald das älteste der zählenden Kinder 25 wird; bei sechs Kindern unter 25 erst mit dem zweitältesten
  assert.match(r(alter(24, 20)).pvText, /ab 04\.2032 entfällt/);
  assert.match(r(alter(24, 23, 20, 19, 18, 17)).pvText, /4 × 0,25.*ab 04\.2033 entfällt/);
});

test("Ertragsanteil: ganze Tabelle § 22 EStG, auch nach 70 (Audit #13)", () => {
  const T = P.steuer.ertragsanteil.tabelle;
  assert.equal(T[71], 14); assert.equal(T[75], 11); assert.equal(T[97], 1); assert.equal(T[0], 59);
  assert.equal(Object.keys(T).length, 98);
});

test("Jahreswechsel: Werte gelten nach Datum; Zusatzbeitrag nach heutigem Jahr, nicht nach Beginnjahr (Audit #16, #22)", () => {
  assert.equal(C.rentenwertAm("2026-06-30").wert, 40.79);
  assert.equal(C.rentenwertAm("2026-07-01").wert, 42.52);
  const fall = { geburtsdatum: "1968-03-15", heute: "2026-12-13", ri_datum: "2026-08-01", ri_anwartschaft: 1250, ri_prognose: 1780, wartezeit_heute: 38, kinder: [], kv_zusatz: "" };
  const G = C.grenzen(fall.geburtsdatum);
  assert.equal(C.rechne(fall, G.regel.monat).kvZusatz, C.zusatzDurchschnitt(2026).wert);
  // Bezugsgröße: 2027 erst nach Verkündung (Entwurf zählt nicht)
  const [b26, b27] = P.versorgung.bezugsgroessen;
  assert.equal(C.bezugsgroesse(2027), b27.status === "entwurf" ? b26.wert : b27.wert);
});

// Paare: Zusammenveranlagung mit Splitting (§ 32a Abs. 5 EStG, Beleg in belege.json)
test("paarSteuer(): Splitting senkt die Steuer bei ungleichen Renten, bei gleichen kaum; Kirchensteuer und Soli-Hinweis", () => {
  const pBasis = { heute: "2026-12-13", ri_datum: "2026-08-01", kinder: [], kv_zusatz: 2.9, kv_art: "gkv" };
  const regelR = (p) => { const l = C.szenarien({ ...pBasis, ...p }); const g = C.grenzen(p.geburtsdatum).regel.monat; return l.find((r) => r.beginnMi === g); };
  const hoch = regelR({ geburtsdatum: "1968-03-15", ri_anwartschaft: 1800, ri_prognose: 2600, wartezeit_heute: 38 });
  const klein = regelR({ geburtsdatum: "1970-06-01", ri_anwartschaft: 400, ri_prognose: 600, wartezeit_heute: 20 });
  const gleich = regelR({ geburtsdatum: "1970-06-01", ri_anwartschaft: 1800, ri_prognose: 2600, wartezeit_heute: 38 });
  const u = C.paarSteuer(hoch, klein);
  // Nachgerechnet: Zweifaches der Steuer auf die Hälfte des gemeinsamen zvE, minus Steuer ohne Renten
  const f = P.steuer.splitting.wert;
  const soll = (f * C.est((hoch.zveMitRoh + klein.zveMitRoh) / f, 2026) - f * C.est((hoch.zveOhne + klein.zveOhne) / f, 2026)) / 12;
  assert.ok(Math.abs(u.gemeinsam - soll) < 0.01, `${u.gemeinsam} ≈ ${soll}`);
  assert.ok(u.vorteil > 50 && u.gemeinsam < u.einzeln, JSON.stringify(u));
  assert.equal(u.netto, Math.round((hoch.netto + klein.netto + u.vorteil) * 100) / 100);
  assert.ok(Math.abs(C.paarSteuer(hoch, gleich).vorteil) < 1, "gleich hohe Renten: Splitting bringt (fast) nichts");
  // Kirchensteuer: je Person mit eigenem Satz
  const mitKi = C.paarSteuer({ ...hoch, kiSt: 0.09 }, klein);
  assert.ok(mitKi.gemeinsam > u.gemeinsam);
  // Beide ohne Steuer: kein Fehler, Anteil je zur Hälfte
  const null2 = C.paarSteuer({ ...klein, kiSt: 0.08 }, klein);
  assert.equal(null2.gemeinsam, 0); assert.equal(null2.vorteil, 0);
  // Gemeinsame Steuer über der verdoppelten Soli-Freigrenze → Hinweis
  const reich = { ...hoch, zveMitRoh: 400000, zveOhne: 0, estJahr: 150000, steuer: 12500 };
  assert.match(C.paarSteuer(reich, reich).soliHinweis, /Soli/);
  assert.equal(u.soliHinweis, null);
});

test("jahreSchaetzen(): Jahre seit Beginn minus Lücken, ungültige Eingaben leer", () => {
  assert.equal(U.jahreSchaetzen(1987, 3, "2026-12-13"), 36);
  assert.equal(U.jahreSchaetzen("1987", "", "2026-12-13"), 39);
  assert.equal(U.jahreSchaetzen(2020, 10, "2026-12-13"), 0);
  assert.equal(U.jahreSchaetzen(1949, 0, "2026-12-13"), "");
  assert.equal(U.jahreSchaetzen(2027, 0, "2026-12-13"), "");
  assert.equal(U.jahreSchaetzen("abc", 0, "2026-12-13"), "");
  assert.equal(U.jahreSchaetzen(1990, -1, "2026-12-13"), "");
  assert.equal(U.jahreSchaetzen(1990, null, "2026-12-13"), 36);
});

test("Einkommensteuertarif: ab dem Jahr nach dem Tarifjahr Hinweis, Rechenweg nennt das Tarifjahr", () => {
  const fall = { geburtsdatum: "1960-06-15", ri_datum: "2026-08-01", ri_anwartschaft: 1500, ri_prognose: 1600, wartezeit_heute: 45, kv_zusatz: 2.9 };
  const mi = C.grenzen(fall.geburtsdatum).regel.monat;
  const jahr = P.steuer.tarife[P.steuer.tarife.length - 1].jahr;
  const imJahr = C.rechne({ ...fall, heute: `${jahr}-12-31` }, Math.max(mi, C.mIdx(jahr + 1, 2)));
  assert.ok(!imJahr.veraltet.some((v) => v.includes("Einkommensteuertarif")));
  assert.equal(imJahr.tarifJahr, jahr);
  const danach = C.rechne({ ...fall, heute: `${jahr + 1}-01-01` }, Math.max(mi, C.mIdx(jahr + 1, 2)));
  assert.ok(danach.veraltet.includes(`Einkommensteuertarif ${jahr}`));
  assert.ok(danach.rechenweg.some((s) => s.formel.includes(`§ 32a EStG ${jahr}`)));
});

test("Veraltete Werte: Rentenwert ab dem 1. Juli danach, Jahreswerte ab dem 1. Januar danach, nur was in die Rechnung eingeht", () => {
  const rw = P.rentenwerte, tarife = P.steuer.tarife, zb = P.kv.zusatzDurchschnitt, bg = P.versorgung.bezugsgroessen;
  const sichern = [rw, tarife, zb, bg].map((l) => [l, [...l]]);
  const setzen = (l, neu) => l.splice(0, l.length, ...neu);
  try {
    setzen(rw, [{ ...rw[0], ab: "2026-07-01", bis: null }]);
    for (const l of [tarife, zb, bg]) setzen(l, [{ ...l[0], jahr: 2026 }, { ...l[0], jahr: 2027 }]);
    const fall = { geburtsdatum: "1968-03-15", ri_datum: "2026-08-01", ri_anwartschaft: 1250, ri_prognose: 1780, wartezeit_heute: 38, kinder: [], kv_zusatz: "", betriebsrenten: [{ name: "B", betrag: 300 }] };
    const mi = C.grenzen(fall.geburtsdatum).regel.monat;
    const alt = (heute, mehr) => C.rechne({ ...fall, heute, ...mehr }, mi).veraltet;
    const RW = "Rentenwert vom 01.07.2026", T = "Einkommensteuertarif 2027", Z = "durchschnittlicher Zusatzbeitrag 2027", F = "Freibetrag für Betriebsrenten 2027";
    assert.deepEqual(alt("2027-06-30"), []);
    assert.deepEqual(alt("2027-07-01"), [RW]);
    assert.deepEqual(alt("2027-12-31"), [RW]);
    assert.deepEqual(alt("2028-01-01"), [RW, T, Z, F]);
    assert.deepEqual(alt("2028-01-01", { kv_zusatz: 2.9 }), [RW, T, F], "eigener Zusatzbeitrag: der Durchschnitt zählt nicht");
    assert.deepEqual(alt("2028-01-01", { betriebsrenten: [] }), [RW, T, Z]);
    assert.deepEqual(alt("2028-01-01", { betriebsrenten: [{ name: "R", betrag: 100, art: "riester" }] }), [RW, T, Z], "private Rente: kein Freibetrag");
    assert.deepEqual(alt("2028-01-01", { kv_art: "pkv", pkv_beitrag: 600, kv_zusatz: 2.9 }), [RW, T, Z], "privat versichert: Zuschuss nutzt den Durchschnitt, Freibetrag entfällt");
    zb.push({ ...zb[0], jahr: 2028, status: "entwurf" });
    assert.ok(alt("2028-01-01").includes(Z), "Entwurf gilt nicht als neuer Wert");
  } finally { for (const [l, alt] of sichern) l.splice(0, l.length, ...alt); }
});

// Phase 1 (Jahreswechsel): Werte als Listen nach Jahr, eine Regel für alle, Entwürfe nie verrechnet
test("jahresWert(): neuester Eintrag bis zum Jahr, Entwurf zählt nie, vor dem ersten gilt der erste", () => {
  const liste = [{ jahr: 2026, wert: 1, status: "gesetz" }, { jahr: 2027, wert: 2, status: "festgelegt" }, { jahr: 2028, wert: 3, status: "entwurf" }];
  assert.equal(C.jahresWert(liste, 2025).wert, 1);
  assert.equal(C.jahresWert(liste, 2026).wert, 1);
  assert.equal(C.jahresWert(liste, 2027).wert, 2);
  assert.equal(C.jahresWert(liste, 2030).wert, 2, "Entwurf 2028 wird nicht verrechnet");
  // Ein Tarif im Entwurf ändert die Steuer nicht
  const t = P.steuer.tarife;
  t.push({ ...t[0], jahr: 2027, status: "entwurf", grundfreibetrag: 99999 });
  try {
    assert.equal(C.tarif(2027).jahr, 2026);
    assert.equal(C.est(20000, 2027), C.est(20000, 2026));
  } finally { t.pop(); }
});

test("Zusatzbeitrag im Entwurf wird nicht verrechnet", () => {
  const l = P.kv.zusatzDurchschnitt;
  l.push({ jahr: 2028, wert: 0.05, status: "entwurf" });
  try { assert.equal(C.zusatzDurchschnitt(2028).jahr, 2027); } finally { l.pop(); }
});
test("Zuschlag für Kinderlose nach Jahr: Entwurf zählt nie, nach der Verkündung genügt der Status, vorher gilt der alte Wert", () => {
  const { bauen } = require("../faq.js");
  const fall = { geburtsdatum: "1968-03-15", ri_datum: "2026-08-01", ri_anwartschaft: 1250, ri_prognose: 1780, wartezeit_heute: 38, kinder: [] };
  const mi = C.grenzen(fall.geburtsdatum).regel.monat;
  const satz = (heute) => Math.round(C.rechne({ ...fall, heute }, mi).pvSatz * 1e4) / 1e4;
  const neu = P.pv.kinderlosZuschlaege.find((z) => z.jahr === 2027), status = neu.status;
  assert.equal(status, "festgelegt", "verkündet im BGBl. 2026 I Nr. 438");
  try {
    neu.status = "entwurf";
    assert.equal(satz("2027-01-01"), 0.042);
    assert.equal(bauen(2027).W.pvOhne, "4,2 %");
    neu.status = "gesetz";
    assert.equal(satz("2026-12-31"), 0.042);
    assert.equal(satz("2027-01-01"), 0.045);
    assert.match(C.rechne({ ...fall, heute: "2027-01-01" }, mi).pvText, /kinderlos: 3,6 % \+ 0,9 Punkte/);
    assert.equal(C.rechne({ ...fall, heute: "2027-01-01", kinder: ["1998"] }, mi).pvSatz, P.pv.satz.wert);
    assert.equal(bauen(2027).W.pvOhne, "4,5 %", "FAQ und Hinweis rechnen mit demselben Jahr");
  } finally { neu.status = status; }
});

test("Hilfetexte nach Jahr: Freibetrag Betriebsrenten 2026 = 197,75 €, ab 2027 = 206,50 € (gleiche Regel wie die Rechnung)", () => {
  const { bauen, W } = require("../faq.js");
  assert.equal(bauen(2026).W.fb, "197,75 €");
  assert.equal(bauen(2026).W.fbJahr, "2026");
  assert.equal(bauen(2027).W.fb, "206,50 €");
  assert.equal(bauen(2027).W.fbJahr, "2027");
  assert.ok(bauen(2027).FAQ.some((f) => f.antwort.includes("206,50 €")));
  // Besteuerungsanteil: Jahr und Satz gehören zusammen (§ 22 EStG, ab 2058 100 %)
  const steuer = (jahr) => bauen(jahr).FAQ.find((f) => /Steuern zahlen/.test(f.frage)).antwort;
  assert.match(steuer(2026), /Rentenbeginn 2026 sind es 84 %/);
  assert.match(steuer(2027), /Rentenbeginn 2027 sind es 84,5 %/);
  assert.match(steuer(2058), /Rentenbeginn 2058 sind es 100 %/);
  // Ohne App (Tests, Rückfallwerte im HTML) gilt das Jahr von params.js „stand“, nicht die Uhr des Rechners
  assert.equal(W.fb, bauen(Number(P.stand.slice(0, 4))).W.fb);
});

test("Mehrsteuer durch die Renten ist nie negativ (Q1 im Brief): hohe private KV, kleine Rente, andere Einkünfte", () => {
  const fall = { geburtsdatum: "1960-06-15", heute: "2026-12-13", ri_datum: "2026-08-01", ri_anwartschaft: 280, ri_prognose: 300, wartezeit_heute: 45, kinder: [], kv_art: "pkv", pkv_beitrag: 800, ppv_beitrag: 120, weitere_einkuenfte: 30000 };
  const r = C.rechne(fall, C.grenzen(fall.geburtsdatum).regel.monat);
  assert.ok(r.zveMitRoh < r.zveOhne, "Fall muss das zu versteuernde Einkommen senken");
  assert.equal(r.estJahr, 0);
  assert.equal(r.steuer, 0);
  assert.equal(r.netto, Math.round((r.bruttoGesamt - r.kvGesamt - r.pvGesamt) * 100) / 100);
});

// Phase 2: Rechnungen aus app.js in calc.js/util.js. Erwartete Werte = vorher in der App angezeigte Werte (analysis BASELINE, Phase 2).
const HEUTE2 = "2026-12-19";
const e2eProfil = { geburtsdatum: "1968-03-15", ri_datum: "2026-08-01", ri_anwartschaft: 1250, ri_prognose: 1780, wartezeit_heute: 38, kinder: "1998, 2001", kv_art: "gkv" };
const partnerProfil = { geburtsdatum: "1964-01-01", ri_datum: "2026-08-01", ri_anwartschaft: 500, ri_prognose: 700, wartezeit_heute: 30, kv_art: "gkv" };

test("pflichtPruefen() (RULE-040, RULE-043, RULE-038): fehlende Angaben der Reihe nach, vertauschte Beträge", () => {
  const leer = U.pflichtPruefen({ geburtsdatum: "", ri_datum: "", ri_anwartschaft: "", ri_prognose: "", wartezeit_heute: "" });
  assert.deepEqual(leer.ids, ["geburtsdatum", "ri_datum", "ri_anwartschaft", "ri_prognose", "wartezeit_heute"]);
  assert.deepEqual(leer.fehlt, ["Geburtsdatum", "Datum der Renteninformation", "Rentenanwartschaft", "Hochrechnung", "Versicherungsjahre"]);
  assert.equal(leer.ok, false); assert.equal(leer.vertauscht, false);
  assert.equal(U.pflichtPruefen({}, "Geburtsdatum vollständig").fehlt[0], "Geburtsdatum vollständig");
  const voll = { geburtsdatum: "1968-03-15", ri_datum: "2026-08-01", ri_anwartschaft: 1250, ri_prognose: 1780, wartezeit_heute: 38 };
  assert.deepEqual(U.pflichtPruefen(voll), { fehlt: [], ids: [], vertauscht: false, ok: true });
  assert.deepEqual(U.pflichtPruefen({ ...voll, ri_prognose: "" }).fehlt, ["Hochrechnung"]);
  assert.deepEqual(U.pflichtPruefen({ ...voll, ri_prognose: 0 }).ids, ["ri_prognose"], "Hochrechnung 0 fehlt");
  assert.equal(U.pflichtPruefen({ ...voll, ri_anwartschaft: 0 }).ok, true, "Anwartschaft 0 ist erlaubt");
  assert.deepEqual(U.pflichtPruefen({ ...voll, ri_anwartschaft: -1 }).ids, ["ri_anwartschaft"]);
  const tausch = U.pflichtPruefen({ ...voll, ri_anwartschaft: 1780, ri_prognose: 1250 });
  assert.equal(tausch.vertauscht, true); assert.equal(tausch.ok, false); assert.deepEqual(tausch.ids, []);
  assert.equal(U.pflichtPruefen({ ...voll, ri_anwartschaft: 1780, ri_prognose: 1780 }).ok, true, "gleiche Beträge sind erlaubt");
  assert.equal(U.pflichtPruefen({ ...voll, wartezeit_heute: "", ri_anwartschaft: 1780, ri_prognose: 1250 }).vertauscht, false, "erst fehlende Angaben");
});

test("alterBei(): Alter zu Beginn des Monats, Geburtstag am 1. zählt schon im Geburtsmonat", () => {
  assert.deepEqual(C.alterBei("1968-03-15", C.mIdx(2035, 4)), [67, 0]);
  assert.deepEqual(C.alterBei("1968-03-15", C.mIdx(2035, 3)), [66, 11]);
  assert.deepEqual(C.alterBei("1964-01-01", C.mIdx(2031, 1)), [67, 0]);
  assert.deepEqual(C.alterBei("1964-06-15", C.mIdx(2027, 1)), [62, 6]);
});

test("fuerRechnung(): heute setzen, Brief-Datum sonst heute, Kinder als Liste", () => {
  assert.deepEqual(C.fuerRechnung({ ri_datum: "", kinder: "1998, 2001;2003" }, HEUTE2), { ri_datum: HEUTE2, heute: HEUTE2, kinder: ["1998", "2001", "2003"] });
  assert.deepEqual(C.fuerRechnung({ ri_datum: "2026-08-01" }, HEUTE2).kinder, []);
});

test("freibetragKV(jahr): Anteil der Bezugsgröße des Jahres, wie in rechne()", () => {
  for (const j of [2026, 2027]) {
    assert.equal(C.freibetragKV(j), Math.round((C.bezugsgroesse(j) / P.versorgung.anteilBezugsgroesse.wert) * 100) / 100);
    const r = C.rechne({ ...basis, heute: `${j}-06-01`, betriebsrenten: [{ name: "B", betrag: 300 }] }, C.grenzen(basis.geburtsdatum).regel.monat);
    assert.equal(r.freibetragKV, C.freibetragKV(j));
  }
});

test("regelErgebnis(): Ergebnis zur Regelaltersgrenze oder null", () => {
  const r = C.regelErgebnis(e2eProfil, HEUTE2);
  assert.equal(r.beginnMi, C.grenzen("1968-03-15").regel.monat);
  assert.equal(r.moeglich, true);
  assert.equal(C.regelErgebnis({ ...e2eProfil, ri_datum: "1990-01-01" }, HEUTE2), null, "kein Rentenwert zum Brief-Datum");
  assert.equal(C.regelErgebnis({ ...e2eProfil, geburtsdatum: "1950-01-01" }, HEUTE2), null, "Regelaltersgrenze lange vorbei");
  assert.equal(C.regelErgebnis({ ...e2eProfil, geburtsdatum: "1960-06-15" }, HEUTE2), null, "Regelaltersgrenze schon vorbei, aber Liste noch da");
});

test("vergleich(): Differenzen zur Regelaltersrente, 20 Jahre, entgangene Entgeltpunkte", () => {
  const l = C.szenarien(C.fuerRechnung(e2eProfil, HEUTE2));
  const reg = l.find((x) => x.beginnMi === C.grenzen("1968-03-15").regel.monat);
  const frueh = l.find((x) => x.moeglich);
  const v = C.vergleich(frueh, reg);
  assert.equal(v.netto, frueh.netto - reg.netto);
  assert.equal(v.brutto, frueh.bruttoGesamt - reg.bruttoGesamt);
  assert.equal(v.rund, Math.round(frueh.netto - reg.netto));
  assert.equal(v.minus20, (reg.netto - frueh.netto) * 240);
  assert.equal(v.monate, reg.beginnMi - frueh.beginnMi);
  assert.equal(v.epBrutto, frueh.epEntgangen * frueh.rwAkt);
  assert.ok(v.minus20 > 0 && v.netto < 0);
  assert.equal(C.vergleich(reg, reg).minus20, 0);
});

test("paarWerte() (RULE-001): Summe je Person, Splitting nur verheiratet und ab 1 € Ersparnis; Werte wie vorher angezeigt", () => {
  const a = C.regelErgebnis(e2eProfil, HEUTE2), b = C.regelErgebnis(partnerProfil, HEUTE2);
  const ledig = C.paarWerte(a, b, false);
  assert.equal(ledig.netto, a.netto + b.netto); assert.equal(ledig.split, null);
  assert.equal(ledig.ganz, 2114, "angezeigt vorher: 2.114 €");
  assert.equal(ledig.notiz, "Jede Rente zur eigenen Regelaltersgrenze. Steuer je Person einzeln.");
  assert.equal(ledig.spaeter, a.beginnMi >= b.beginnMi ? a : b);
  const verh = C.paarWerte(a, b, true);
  const s = C.paarSteuer(a, b);
  assert.ok(s.vorteil >= 1);
  assert.equal(verh.netto, s.netto); assert.equal(verh.split.vorteil, s.vorteil);
  assert.equal(verh.ganz, Math.round(a.netto) + Math.round(b.netto) + Math.round(s.vorteil));
  assert.equal(verh.ganz, 2169, "angezeigt vorher: 2.169 €");
  assert.match(verh.notiz, /Splitting, § 32a Abs\. 5 EStG/);
  // Zwei gleiche Personen: Splitting spart nichts → Summe, Hinweis
  const k = { ...e2eProfil, kinder: "", kirchensteuer: 9, weitere_einkuenfte: 12000, geburtsdatum: "1962-11-30", ri_anwartschaft: 1600, ri_prognose: 2100, wartezeit_heute: 40 };
  const g = C.regelErgebnis(k, HEUTE2), gleich = C.paarWerte(g, g, true);
  assert.ok(C.paarSteuer(g, g).vorteil < 1);
  assert.equal(gleich.split, null); assert.equal(gleich.netto, 2 * g.netto);
  assert.match(gleich.notiz, /senkt die Steuer hier nicht/);
  // Eine Person ohne Ergebnis
  const halb = C.paarWerte(a, null, true);
  assert.equal(halb.netto, null); assert.equal(halb.ganz, null); assert.equal(halb.spaeter, null);
  // Soli-Hinweis nur über der Freigrenze
  const reich = C.regelErgebnis({ ...e2eProfil, kinder: "", ri_prognose: 2900, weitere_einkuenfte: 200000 }, HEUTE2);
  const klein = C.regelErgebnis({ ...partnerProfil, ri_anwartschaft: 0, ri_prognose: 1 }, HEUTE2);
  const mitSoli = C.paarWerte(reich, klein, true);
  assert.ok(mitSoli.split && C.paarSteuer(reich, klein).soliHinweis);
  assert.ok(mitSoli.notiz.endsWith(" " + C.paarSteuer(reich, klein).soliHinweis));
});

// Phase 3: eine Übergabe für Werte von außen (einlesen.js, CSV, Schätzhilfe) → DP_APP.uebernehmen()
test("uebernahmeFelder(): nur Formularfelder für Pflicht- und Briefwerte, nur nicht leer, getrimmt", () => {
  assert.deepEqual(U.uebernahmeFelder({ ri_anwartschaft: " 1.250,00 ", ri_prognose: "", ri_datum: "01.08.2026", wartezeit_heute: "38" }),
    [["ri_anwartschaft", "1.250,00"], ["ri_datum", "01.08.2026"], ["wartezeit_heute", "38"]]);
  assert.deepEqual(U.uebernahmeFelder({ geburtsdatum: "15.03.1968", ri_rentenwert: "40,79" }), [["geburtsdatum", "15.03.1968"], ["ri_rentenwert", "40,79"]]);
  assert.deepEqual(U.uebernahmeFelder({ kirchensteuer: "9", form: "x", "ri-datei": "y", ri_prognose: null, ri_datum: undefined }), [], "andere Felder werden nie gesetzt");
  assert.deepEqual(U.uebernahmeFelder(null), []);
  assert.deepEqual(U.uebernahmeFelder({ ri_prognose: 1780 }), [["ri_prognose", "1780"]]);
});

test("Oberfläche: Werte von außen nur über DP_APP.uebernehmen(), kein künstliches input-Ereignis", () => {
  const fs = require("node:fs"), path = require("node:path");
  const dateien = ["app.js", "einlesen.js", ...fs.readdirSync(path.join(__dirname, "..", "app")).map((d) => "app/" + d)];
  for (const f of dateien) assert.ok(!/dispatchEvent\(new Event\("input"\)\)/.test(fs.readFileSync(path.join(__dirname, "..", f), "utf8")), f);
  assert.match(fs.readFileSync(path.join(__dirname, "..", "einlesen.js"), "utf8"), /window\.DP_APP\.uebernehmen\(werte\)/);
  for (const f of ["app.js", ...fs.readdirSync(path.join(__dirname, "..", "app")).map((d) => "app/" + d)]) assert.ok(fs.readFileSync(path.join(__dirname, "..", f), "utf8").split("\n").length <= 250, `${f} unter 250 Zeilen`);
});

test("Rechenweg entsteht erst beim Lesen, regelErgebnis() rechnet dasselbe wie szenarien()", () => {
  const q = C.fuerRechnung(e2eProfil, HEUTE2), liste = C.szenarien(q);
  for (const r of liste.filter((x) => x.moeglich)) assert.equal(typeof Object.getOwnPropertyDescriptor(r, "rechenweg").get, "function");
  const regel = liste.find((x) => x.beginnMi === C.grenzen(q.geburtsdatum).regel.monat);
  assert.ok(regel.rechenweg.length > 0);
  assert.deepEqual(JSON.parse(JSON.stringify(C.regelErgebnis(e2eProfil, HEUTE2))), JSON.parse(JSON.stringify(regel)));
});

test("Sicherung: schreiben und lesen ergibt dieselben Angaben, fremde Dateien werden abgelehnt", () => {
  const H = "2026-12-25";
  const a = U.profilPruefen({ geburtsdatum: "1968-03-15", ri_datum: "2026-08-01", ri_anwartschaft: 1250.5, ri_prognose: 1780, wartezeit_heute: 38, kinder: "1998, 03.2001", betriebsrenten: [{ name: "VBL", betrag: 312.4, art: "vbl" }] }, H).profil;
  const b = U.profilPruefen({ geburtsdatum: "1970-06-01", ri_anwartschaft: 900 }, H).profil;
  assert.deepEqual(U.sicherungLesen(U.sicherungText([a, b], true, H), H), { personen: [a, b], verheiratet: true, erstellt: H, hinweise: [] });
  assert.deepEqual(U.sicherungLesen(U.sicherungText([a, null], true, H), H), { personen: [a, null], verheiratet: false, erstellt: H, hinweise: [] }, "ohne Partner/in nie verheiratet");
  for (const t of ["", "kein JSON", "null", "[]", "{}", '{"app":"dpRente","format":1,"personen":[]}', '{"app":"andere","format":1,"personen":[{}]}']) assert.match(U.sicherungLesen(t, H).fehler, /keine Sicherung/, t);
  assert.match(U.sicherungLesen('{"app":"dpRente","format":2,"personen":[{}]}', H).fehler, /neueren Version/);
  for (const t of ['{"app":"dpRente","personen":[{}]}', '{"app":"dpRente","format":0,"personen":[{}]}', '{"app":"dpRente","format":"1","personen":[{}]}']) assert.match(U.sicherungLesen(t, H).fehler, /beschädigt/, t);
  for (const t of ["[null]", "[{}]", "[{},null]"]) assert.match(U.sicherungLesen(`{"app":"dpRente","format":1,"personen":${t}}`, H).fehler, /leer/, "leere Sicherung darf nichts löschen: " + t);
  assert.deepEqual(U.sicherungLesen(JSON.stringify({ app: "dpRente", format: 1, personen: [{}, b] }), H).personen[1], b, "nur Partner/in ausgefüllt ist erlaubt");
  const boese = U.sicherungLesen(JSON.stringify({ app: "dpRente", format: 1, erstellt: "<b>", verheiratet: "ja", personen: [{ ri_prognose: 99999, x: "<img>" }, null, { a: 1 }] }), H);
  assert.equal(boese.erstellt, ""); assert.equal(boese.verheiratet, false); assert.equal(boese.personen.length, 2);
  assert.equal(boese.personen[0].ri_prognose, ""); assert.ok(!("x" in boese.personen[0])); assert.equal(boese.hinweise.length, 1);
});
test("safariArt(): nur Safari im Browser, nicht vom Home-Bildschirm, nicht Chrome und Co.", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15";
  assert.equal(U.safariArt(iphone, 5, false), "ios");
  assert.equal(U.safariArt(iphone, 5, true), "", "Home-Bildschirm");
  assert.equal(U.safariArt(mac, 5, false), "ios", "iPad meldet sich als Mac");
  assert.equal(U.safariArt(mac, 0, false), "mac");
  assert.equal(U.safariArt(iphone.replace("Version/18.5", "CriOS/140.0"), 5, false), "");
  assert.equal(U.safariArt("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36", 0, false), "");
  assert.equal(U.safariArt("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15", 0, false), "");
});

test("Überschriften: keine Ebene übersprungen (Screenreader)", () => {
  const html = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "index.html"), "utf8");
  const ebenen = [...html.matchAll(/<h([1-6])\b[^>]*>(.*?)<\/h\1>/g)].map((m) => ({ ebene: Number(m[1]), text: m[2] }));
  assert.ok(ebenen.length > 5, "Überschriften gefunden");
  ebenen.forEach((h, i) => assert.ok(h.ebene <= (i ? ebenen[i - 1].ebene : 0) + 1, `„${h.text}“ (h${h.ebene}) überspringt eine Ebene`));
});
