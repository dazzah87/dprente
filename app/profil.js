/* dpRente – Oberfläche, Teil „Profil, Speicher, Formular“. Klassisches Skript ohne Build-Schritt: alle Teile in app/ teilen sich
 * den globalen Gültigkeitsbereich (Reihenfolge in index.html), app.js startet am Ende. Rechnet nichts selbst. */
const C = window.DP_CALC, P = window.DP_PARAMS;
const $ = (id) => document.getElementById(id);
const { esc, zahl, zahlText, csvParse, profilPruefen, pflichtPruefen, uebernahmeFelder, link, datumLesen, datumText, datumLang, datumMaske } = window.DP_UTIL;
const CSV_MAX_BYTES = 2 * 1024 * 1024, CSV_MAX_ROWS = 200, CSV_MAX_COLS = 30;
const KEY = "dprente.profil.v1", KEY2 = "dprente.profil2.v1";

const heute = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();

// Beispielwerte (erfunden, als solche markiert)
const BEISPIEL = {
  geburtsdatum: "1968-03-15", ri_datum: "2026-08-01", ri_anwartschaft: 1250, ri_prognose: 1780, ri_rentenwert: "", betriebsrenten: [],
  wartezeit_heute: 38, kinder: "1998, 2001", kv_zusatz: 2.9, kirchensteuer: 0, weitere_einkuenfte: 0, schwerbehindert: false, kv_art: "gkv", pkv_beitrag: "", ppv_beitrag: "",
};
const FELDER = Object.keys(BEISPIEL).filter((f) => f !== "betriebsrenten");
const EURO = ["ri_anwartschaft", "ri_prognose", "ri_rentenwert", "pkv_beitrag", "ppv_beitrag"];
const feldText = (f, n) => (EURO.includes(f) && n !== "" && n != null ? Number(n).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : zahlText(n));
const ZAHLEN = ["ri_anwartschaft", "ri_prognose", "ri_rentenwert", "wartezeit_heute", "kv_zusatz", "kirchensteuer", "weitere_einkuenfte", "pkv_beitrag", "ppv_beitrag"];
const DATEN = ["geburtsdatum", "ri_datum"];

let letzteFehler = [];
let profil, istBeispiel = false, liste = [], idx = 0, regelIdx = 0;
// Paare: personen[0] = Sie, personen[1] = Partner/in (oder null). „profil“ ist immer die gerade gezeigte Person.
const personen = [null, null];
let aktiv = 0, wunschMi = null, wunschOffen = null; // wunschMi: bei Eingaben den gewählten Rentenbeginn behalten, wenn es ihn noch gibt; wunschOffen: gemerkt, solange es kein Ergebnis gibt
// Verheiratet oder eingetragene Lebenspartnerschaft: nur „1“ zählt (§ 26 Abs. 1, § 2 Abs. 8 EStG)
const VKEY = "dprente.paar.verheiratet";
let verheiratet = false;
try { verheiratet = localStorage.getItem(VKEY) === "1"; } catch { /* */ }

function laden(k = KEY) {
  try { const s = localStorage.getItem(k); if (s && s.length < 10000) return profilPruefen(JSON.parse(s), heute).profil; } catch { /* kein Speicher oder ungültig */ }
  return null;
}
let speicherVerstanden = false;
$("ng-ok").addEventListener("click", () => { speicherVerstanden = true; $("nicht-gespeichert").hidden = true; $("h-titel").tabIndex = -1; $("h-titel").focus({ preventScroll: true }); });
// ok = false: ein anderer Schreibvorgang davor ist schon gescheitert
function speichern(ok = true) {
  personen[aktiv] = profil;
  try { localStorage.setItem(aktiv ? KEY2 : KEY, JSON.stringify(profil)); } catch { ok = false; }
  // Speicher gesperrt oder voll: sagen, dass die Angaben nach dem Schließen weg sind (nach „Verstanden“ nicht noch einmal)
  $("nicht-gespeichert").hidden = ok || speicherVerstanden;
}

function formFuellen() {
  letzteFehler = []; // gehören zu den Eingaben, die hier ersetzt werden
  bavFuellen(profil.betriebsrenten);
  for (const f of FELDER) {
    const el = $(f);
    if (el.type === "checkbox") el.checked = !!profil[f]; else el.value = ZAHLEN.includes(f) ? feldText(f, profil[f]) : DATEN.includes(f) ? datumText(profil[f]) : profil[f] ?? "";
  }
  kvArtZeigen();
}
// Privat versichert: Beitragsfelder zeigen, Zusatzbeitrag der Kasse ausblenden
function kvArtZeigen() {
  const privat = $("kv_art").value === "pkv";
  for (const id of ["pkv-felder"]) $(id).hidden = !privat;
  $("kv_zusatz").closest(".feld").hidden = privat;
}
// Betriebsrenten: Zeilen mit Name und Monatsbetrag, per DOM erzeugt (kein innerHTML mit Nutzertext)
// Je Zeile sichtbare Beschriftungen; „Entfernen“ am Ende, damit man es nicht versehentlich trifft
let bavNr = 0;
function bavZeile(e) {
  const el = (tag, cls, props = {}) => Object.assign(document.createElement(tag), { className: cls }, props);
  const geld = (x) => Number(x).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const nr = ++bavNr;
  const z = el("div", "bav-zeile");
  const feld = (control, text, cls = "") => { control.id = `bav-${nr}-${control.className.split(" ")[0]}`; const w = el("div", "bav-feld " + cls); w.append(el("label", "", { htmlFor: control.id, textContent: text }), control._huelle || control); return w; };
  const mitEinheit = (input, einheit) => { const w = el("div", "eingabe mit zahl"); const u = el("span", "einheit", { textContent: einheit }); u.setAttribute("aria-hidden", "true"); w.append(input, u); input._huelle = w; return input; };
  const n = el("input", "bav-name", { type: "text", maxLength: 60, placeholder: "z. B. VBL", value: (e && e.name) || "" });
  const b = mitEinheit(el("input", "bav-betrag", { type: "text", inputMode: "decimal", placeholder: "0,00", value: e && e.betrag !== "" && e.betrag != null ? geld(e.betrag) : "" }), "€ / Monat");
  b.addEventListener("change", () => { const v = zahl(b.value); if (v !== "" && !Number.isNaN(v)) b.value = geld(v); });
  const x = el("button", "ghost bav-weg", { type: "button", textContent: "Entfernen" }); x.setAttribute("aria-label", "Diesen Vertrag entfernen");
  x.addEventListener("click", () => { z.remove(); bavKnopf(); formGeaendert(); });
  const auswahl = (cls, opts, wert) => { const s = el("select", cls); for (const [v, t] of opts) s.append(el("option", "", { value: v, textContent: t })); s.value = wert; return s; };
  const art = auswahl("bav-art", [["andere", "Betriebsrente"], ["vbl", "VBL / Zusatzversorgung öff. Dienst"], ["riester", "Riester-Rente"], ["ruerup", "Rürup-Rente (Basisrente)"], ["privat", "Private Rentenversicherung"]], (e && e.art) || "andere");
  const st = auswahl("bav-steuer", [["voll", "voll (im Zweifel)"], ["ertrag", "nur mit dem Ertragsanteil (kleiner Teil)"], ["teil", "teils voll, teils Ertragsanteil"]], (e && e.steuer) || "voll");
  const anteil = mitEinheit(el("input", "bav-anteil", { type: "text", inputMode: "decimal", placeholder: "z. B. 40", value: e && e.anteilVoll !== "" && e.anteilVoll != null ? zahlText(e.anteilVoll) : "" }), "% voll");
  const kz = mitEinheit(el("input", "bav-kuerzung", { type: "text", inputMode: "decimal", placeholder: "unbekannt", value: e && e.kuerzung !== "" && e.kuerzung != null ? zahlText(e.kuerzung) : "" }), "% je Monat");
  const fName = feld(n, "Name"), fBetrag = feld(b, "Betrag ab Regelaltersgrenze, brutto"), fArt = feld(art, "Art");
  const fSt = feld(st, "Wie wird sie versteuert?"), fAnteil = feld(anteil, "Davon voll versteuert", "bav-extra"), fKz = feld(kz, "Kürzung je Monat früher (laut Vertrag)", "bav-extra");
  const zeigen = () => { const bav = art.value === "andere" || art.value === "vbl"; fSt.hidden = !bav; fAnteil.hidden = !bav || st.value !== "teil"; fKz.hidden = art.value === "vbl"; };
  art.addEventListener("change", zeigen); st.addEventListener("change", zeigen); zeigen();
  const fuss = el("div", "bav-fuss"); fuss.append(x);
  z.append(fName, fBetrag, fArt, fSt, fAnteil, fKz, fuss);
  return z;
}
function bavKnopf() { $("bav-neu").hidden = $("bav-liste").children.length >= 10; }
function bavFuellen(eintraege) { $("bav-liste").replaceChildren(...(eintraege || []).map(bavZeile)); bavKnopf(); }
function bavLesen() {
  const w = (z, c) => z.querySelector(c).value;
  return [...$("bav-liste").children].map((z) => ({ name: w(z, ".bav-name"), betrag: w(z, ".bav-betrag"), art: w(z, ".bav-art"), steuer: w(z, ".bav-steuer"), anteilVoll: w(z, ".bav-anteil"), kuerzung: w(z, ".bav-kuerzung") }))
    .filter((e) => e.name.trim() || e.betrag.trim());
}

function formLesen() {
  const p = { betriebsrenten: bavLesen() };
  for (const f of FELDER) {
    const el = $(f);
    p[f] = el.type === "checkbox" ? el.checked : ZAHLEN.includes(f) ? zahl(el.value) : DATEN.includes(f) ? datumLesen(el.value) : el.value;
  }
  const { profil: sauber, fehler: pruefFehler } = profilPruefen(p, heute);
  letzteFehler = pruefFehler;
  return sauber;
}
// Text im Datumsfeld, aber kein vollständiges Datum: sagen, wie es aussehen soll
const datumHinweis = (id) => ($(id).value.trim() ? "Geburtsdatum vollständig als TT.MM.JJJJ (vierstelliges Jahr)" : "Geburtsdatum");
const fuerRechnung = (p) => C.fuerRechnung(p, heute);

const eur = (x) => x.toLocaleString("de-DE", { maximumFractionDigits: 0 }) + " €";
const eur2 = C.eur;
const alterMit = ([j, m]) => `${j} Jahren` + (m ? ` und ${m} ${m === 1 ? "Monat" : "Monaten"}` : "");
const artText = (n) => (n.startsWith("Regelalters") ? "Regelaltersrente" : "Rente für " + n.charAt(0).toLowerCase() + n.slice(1));
const alterBei = C.alterBei;

// Durchschnittlicher Zusatzbeitrag aus params.js (BMG), nicht fest im Markup
function kvHinweis() {
  const z = C.zusatzDurchschnitt(Number(heute.slice(0, 4)));
  const t = C.num(z.wert * 100, 1);
  $("kv_zusatz").placeholder = t;
  $("kv-hint").textContent = `Leer: Durchschnitt ${t} % (${z.jahr}). Ihr Satz steht auf der Website Ihrer Kasse.`;
}
