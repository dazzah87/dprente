// Ausführen: node --test tests/calc.test.js   (Node 18+)
const test = require("node:test");
const assert = require("node:assert/strict");
require("../params.js");
const C = require("../calc.js");

const profil = {
  geburtsdatum: "1966-04-12", heute: "2026-12-13",
  ri_datum: "2026-08-01", ri_anwartschaft: 1200, ri_prognose: 1800,
  wartezeit_heute: 39, schwerbehindert: false, kinder: [1995],
  kv_zusatz: 2.9, kirchensteuer: 0, weitere_einkuenfte: 0,
};

test("Regelaltersgrenze Jahrgang 1966 = 67, Beginn Monat nach Geburtstag (§ 35, § 99 SGB VI)", () => {
  const G = C.grenzen("1966-04-12");
  assert.deepEqual(G.regel.alter, [67, 0]);
  assert.equal(C.mStr(G.regel.monat), "05.2033");
});
test("Geboren am 1.: Beginn im Geburtsmonat", () => {
  const G = C.grenzen("1966-04-01");
  assert.equal(C.mStr(G.regel.monat), "04.2033");
});
test("Jahrgang 1960: Regelalter 66/4, besonders langjährig 64/4 (§§ 235, 236b)", () => {
  const G = C.grenzen("1960-06-15");
  assert.deepEqual(G.regel.alter, [66, 4]);
  assert.deepEqual(G.besondersLangjaehrig.alter, [64, 4]);
});
test("§ 32a EStG 2026: Grundfreibetrag steuerfrei, Zonen stetig", () => {
  assert.equal(C.est(12348, 2026), 0);
  const a = C.est(17799, 2026), b = C.est(17800, 2026);
  assert.ok(Math.abs(a - b) <= 1, `Sprung an Zonengrenze 2/3: ${a} vs ${b}`);
  const c = C.est(69878, 2026), d = C.est(69879, 2026);
  assert.ok(Math.abs(c - d) <= 1, `Sprung an Zonengrenze 3/4: ${c} vs ${d}`);
});
test("Besteuerungsanteil § 22 EStG", () => {
  assert.equal(C.besteuerungsanteil(2026), 0.84);
  assert.equal(C.besteuerungsanteil(2033), 0.875);
  assert.equal(C.besteuerungsanteil(2058), 1);
  assert.equal(C.besteuerungsanteil(2070), 1);
});
test("Regelaltersrente: Zugangsfaktor 1, Brutto = EP × 42,52", () => {
  const G = C.grenzen(profil.geburtsdatum);
  const r = C.rechne(profil, G.regel.monat);
  assert.equal(r.zugangsfaktor, 1);
  assert.equal(r.brutto, Math.round(1800 / 42.52 * 42.52 * 100) / 100);
  assert.ok(r.netto < r.brutto && r.netto > 0);
});
test("Mit 63 (langjährig, 35 J.): 48 Monate Abschlag = 0,856", () => {
  const G = C.grenzen(profil.geburtsdatum);
  const r = C.rechne(profil, G.langjaehrig.fruehMonat);
  assert.equal(r.rentenart, "Langjährig Versicherte");
  assert.equal(r.monateFrueh, 48);
  assert.equal(r.zugangsfaktor, 0.856);
  assert.ok(r.epEntgangen > 0);
});
test("Ohne 35 Jahre Wartezeit ist 63 nicht möglich", () => {
  const p = { ...profil, wartezeit_heute: 20 };
  const G = C.grenzen(p.geburtsdatum);
  const r = C.rechne(p, G.langjaehrig.fruehMonat);
  assert.equal(r.moeglich, false);
});
test("PV: kinderlos 4,2 %, mit Kind 3,6 %", () => {
  const G = C.grenzen(profil.geburtsdatum);
  assert.equal(Math.round(C.rechne({ ...profil, kinder: [] }, G.regel.monat).pvSatz * 1000) / 1000, 0.042);
  assert.equal(C.rechne(profil, G.regel.monat).pvSatz, 0.036);
});

test("Brief und heute: Hochrechnung laut Brief + Rentenerhöhung seit dem Brief = Brutto zur Regelaltersgrenze", () => {
  const p = { ...profil, ri_datum: "2025-08-01", ri_anwartschaft: 1250, ri_prognose: 1780 };
  const G = C.grenzen(p.geburtsdatum);
  const r = C.rechne(p, G.regel.monat);
  assert.equal(r.briefRente, 1780);
  assert.equal(r.erhoehungSeitBrief, Math.round(1780 * 42.52 / 40.79) - 1780);
  assert.equal(r.briefRente + r.erhoehungSeitBrief, Math.round(r.brutto));
  // Brief mit heutigem Rentenwert: keine Erhöhung
  const r2 = C.rechne({ ...p, ri_datum: "2026-08-01" }, G.regel.monat);
  assert.equal(r2.erhoehungSeitBrief, 0);
});
