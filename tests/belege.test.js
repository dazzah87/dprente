// Beleg-Tests: jeder Rechenwert in params.js muss einem wörtlich zitierten Beleg in belege.json entsprechen.
// Eine versehentliche Änderung in params.js lässt diese Tests scheitern.
const test = require("node:test");
const assert = require("node:assert/strict");
const P = require("../params.js");
const C = require("../calc.js");
const B = require("../belege.json");

const fbKV = (jahr) => Math.round((C.bezugsgroesse(jahr) / P.versorgung.anteilBezugsgroesse.wert) * 100) / 100;
const BER = { pvKinderlos: Math.round((P.pv.satz.wert + C.jahresWert(P.pv.kinderlosZuschlaege, 2026).wert) * 1e4) / 1e4, freibetragKV2026: fbKV(2026), freibetragKV2027: fbKV(2027) };
const get0 = (o, pfad) => pfad.split(".").reduce((x, k) => (x == null ? undefined : x[k]), o);
const get = (o, pfad) => (pfad.startsWith("_berechnet.") ? BER[pfad.split(".")[1]] : get0(o, pfad));
const urls = (o, out = new Set()) => { if (o && typeof o === "object") { if (o.url) out.add(o.url); Object.values(o).forEach((v) => urls(v, out)); } return out; };
const P_URLS = urls(P);

for (const b of B.werte) {
  test(`Beleg ${b.id}: params.${b.pfad} = ${b.wert}`, () => {
    assert.equal(get(P, b.pfad), b.wert, `params.js weicht vom Beleg ab (${b.url})`);
    assert.ok(b.zitat.includes(b.zahlImZitat), `Zitat enthält „${b.zahlImZitat}“ nicht`);
    assert.ok(P_URLS.has(b.url), `Beleg-URL wird in params.js nicht als Quelle verwendet: ${b.url}`);
  });
}

test("Beleg § 22 EStG: Besteuerungsanteil für jedes Jahr 2023–2058", () => {
  for (const [j, w] of Object.entries(B.tabellen.besteuerungsanteil_22_estg.werte)) assert.equal(C.besteuerungsanteil(Number(j)), w / 100, `Jahr ${j}`);
});
test("Beleg § 235 SGB VI: Regelaltersgrenze 1947–1963", () => {
  for (const [j, w] of Object.entries(B.tabellen.regelalter_235.werte)) assert.deepEqual(P.regelalter.tabelle[j], w, `Jahrgang ${j}`);
  assert.equal(Object.keys(P.regelalter.tabelle).length, 17);
});
test("Beleg § 236 SGB VI: langjährig Versicherte 1949–1963", () => {
  const t = B.tabellen.langjaehrig_236;
  for (const [j, w] of Object.entries(t.werte)) assert.deepEqual(P.langjaehrig.tabelle[j], w, `Jahrgang ${j}`);
  assert.deepEqual(P.langjaehrig.tabelle1949, t["1949"]);
});
test("Beleg § 236b SGB VI: besonders langjährig 1953–1963", () => {
  for (const [j, w] of Object.entries(B.tabellen.besonders_langjaehrig_236b.werte)) assert.deepEqual(P.besondersLangjaehrig.tabelle[j], w, `Jahrgang ${j}`);
});
test("Beleg § 236a SGB VI: schwerbehinderte Menschen 1952–1963", () => {
  const t = B.tabellen.schwerbehindert_236a;
  for (const [j, w] of Object.entries(t.werte)) assert.deepEqual(P.schwerbehindert.tabelle[j], w, `Jahrgang ${j}`);
  assert.deepEqual(P.schwerbehindert.tabelle1952, t["1952"]);
});
test("Kein Wert in params.js ohne Beleg: jede Zahl mit status hat einen Eintrag in belege.json", () => {
  const belegt = new Set(B.werte.map((b) => b.pfad.split(".").slice(0, -1).join(".")));
  const ohne = [];
  const walk = (o, pfad) => {
    if (!o || typeof o !== "object") return;
    if (o.status && typeof o.wert === "number" && !belegt.has(pfad)) ohne.push(pfad);
    for (const [k, v] of Object.entries(o)) if (k !== "quelle") walk(v, pfad ? `${pfad}.${k}` : k);
  };
  walk(P, "");
  assert.deepEqual(ohne, [], "Werte ohne Beleg: " + ohne.join(", "));
});
test("Berechnung reproduziert Belege: 48 Monate vorzeitig = 14,4 % Abschlag (§ 77)", () => {
  assert.equal(Math.round(48 * P.zugangsfaktor.proMonatFrueher * 1000) / 10, 14.4);
});

test("Beleg BMG: PV-Sätze seit 1.1.2025 je Kinderzahl (alle Kinder unter 25) stimmen mit der Rechnung überein", () => {
  const t = require("../belege.json").tabellen.pv_saetze_bmg.werte;
  const basis = { geburtsdatum: "1990-01-15", heute: "2026-12-13", ri_datum: "2026-08-01", ri_anwartschaft: 500, ri_prognose: 2000, wartezeit_heute: 10, kinder: [], kv_zusatz: 2.9 };
  const G = C.grenzen(basis.geburtsdatum).regel.monat;
  for (const [n, satz] of Object.entries(t)) {
    const kinder = Array.from({ length: Number(n) }, (_, i) => 2040 + i); // alle bei Rentenbeginn 2057 unter 25
    const r = C.rechne({ ...basis, kinder }, G);
    assert.equal(Math.round(r.pvSatz * 10000) / 100, satz, `${n} Kinder`);
  }
});

test("Beleg § 32a EStG: jede Tarif-Formelzahl in params.js steht wörtlich im zitierten Gesetzestext", () => {
  const de = (x) => { const [g, k] = String(x).split("."); return g.replace(/\B(?=(\d{3})+(?!\d))/g, " ") + (k ? "," + k.padEnd(2, "0") : ""); };
  const zitat = (id) => B.werte.find((b) => b.id === id).zitat;
  const t = P.steuer.tarife[0];
  for (const [zone, id] of [["zone2", "zone2_bis"], ["zone3", "zone3_bis"], ["zone4", "zone4_bis"], ["zone5", "zone5_ab"]]) {
    for (const k of t[zone]) assert.ok(zitat(id).includes(de(k)), `${zone}: ${de(k)} fehlt im Zitat „${zitat(id)}“`);
  }
});

test("Beleg § 22 EStG: Ertragsanteil nach vollendetem Lebensjahr 60–70", () => {
  for (const [a, w] of Object.entries(B.tabellen.ertragsanteil_22_estg.werte)) assert.equal(P.steuer.ertragsanteil.tabelle[a], w, `Alter ${a}`);
  assert.equal(Object.keys(P.steuer.ertragsanteil.tabelle).length, Object.keys(B.tabellen.ertragsanteil_22_estg.werte).length);
});

test("Zweitquellen: amtlich, anderer Host als die erste Quelle, Zitat enthält die Zahl", () => {
  const AMTLICH = new Set(["rvrecht.deutsche-rentenversicherung.de", "www.bundesgesundheitsministerium.de", "www.finanzamt.nrw.de", "www.vbl.de"]);
  // Das Bundesgesetzblatt gibt es nur als PDF; die Wertetabelle der rvRecht führt 2027 noch nicht
  const AUSNAHME = { bezugsgroesse_2027_monat_bgbl: "www.tk.de" };
  for (const b of B.werte.filter((x) => x.zweit)) {
    const u = new URL(b.zweit.url);
    assert.equal(u.protocol, "https:", b.id);
    assert.ok(AMTLICH.has(u.host) || AUSNAHME[b.id] === u.host, `${b.id}: ${u.host}`);
    // PDF-Belege: hier geht es um ein lesbares Format, nicht um einen Ausfall, derselbe Host ist in Ordnung
    if (!b.manuell) assert.notEqual(u.host, new URL(b.url).host, b.id);
    assert.ok((b.zweit.zitat || b.zitat).includes(b.zweit.zahlImZitat || b.zahlImZitat), b.id);
  }
});
test("Belege auf gesetze-im-internet.de und PDF-Belege haben eine Zweitquelle", () => {
  const ohne = B.werte.filter((b) => (b.manuell || new URL(b.url).host === "www.gesetze-im-internet.de") && !b.zweit).map((b) => b.id);
  assert.deepEqual(ohne, []);
});
test("Zitate der Wertetabellen beginnen mit der Kopfzeile, damit eine Zeile für ein neues Jahr auffällt", () => {
  const zitat = (id) => B.werte.find((b) => b.id === id).zweit.zitat;
  assert.match(zitat("rentenwert_2026_verordnung"), /^Zeitraum \| Aktueller Rentenwert \| 01\.07\.2026/);
  assert.match(zitat("bezugsgroesse_2026_monat"), /^20 vom Hundert vom monatlichen Wert \| 2026/);
});
