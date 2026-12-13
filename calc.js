/*
 * dpRente – Rechenkern. Reine Funktionen, keine DOM-Zugriffe.
 * Jede Regel verweist auf ihre Norm in params.js. Keine Prognosen über Gesetzesänderungen.
 * Datumsrechnung als Monatsindex (Jahr*12 + Monat-1), damit keine Zeitzonenfehler entstehen.
 */
(function (root) {
  const P = root.DP_PARAMS || (typeof require !== "undefined" ? require("./params.js") : null);

  const r2 = (x) => Math.round(x * 100) / 100;
  const parse = (s) => { const [y, m, d] = String(s).split("-").map(Number); return { y, m, d }; };
  const mIdx = (y, m) => y * 12 + (m - 1);
  const mStr = (mi) => `${String((mi % 12) + 1).padStart(2, "0")}.${Math.floor(mi / 12)}`;
  const monthFirst = (mi) => `${Math.floor(mi / 12)}-${String((mi % 12) + 1).padStart(2, "0")}-01`;

  /** Rentenbeginn nach § 99 SGB VI: Kalendermonat, zu dessen Beginn das Alter vollendet ist.
   *  Ein Lebensjahr ist mit Ablauf des Vortags des Geburtstags vollendet; wer am 1. geboren ist,
   *  erfüllt die Voraussetzung daher schon zu Beginn des Geburtsmonats. */
  function beginnMonat(geb, [J, M]) {
    const target = mIdx(geb.y + J, geb.m) + M;
    return geb.d === 1 ? target : target + 1;
  }

  function grenzen(gebStr) {
    const g = parse(gebStr);
    const y = g.y;
    const ra = P.regelalter;
    const regel = y < ra.vorJahr ? ra.vor : y >= 1964 ? ra.ab1964 : ra.tabelle[y];

    const lj = P.langjaehrig;
    let ljG;
    if (y < lj.vorJahr) ljG = lj.vor;
    else if (y === 1949) ljG = lj.tabelle1949[g.m] || lj.tabelle1949.rest;
    else if (y >= 1964) ljG = lj.ab1964;
    else ljG = lj.tabelle[y];

    const sb = P.schwerbehindert;
    let sbG, sbF;
    if (y < sb.vorJahr) { sbG = sb.vor.grenze; sbF = sb.vor.frueh; }
    else if (y === 1952) { const t = sb.tabelle1952[g.m] || sb.tabelle1952.rest; sbG = [t[0], t[1]]; sbF = [t[2], t[3]]; }
    else if (y >= 1964) { sbG = sb.ab1964.grenze; sbF = sb.ab1964.frueh; }
    else { const t = sb.tabelle[y]; sbG = [t[0], t[1]]; sbF = [t[2], t[3]]; }

    const bl = P.besondersLangjaehrig;
    const blG = y < bl.vorJahr ? bl.vor : y >= 1964 ? bl.ab1964 : bl.tabelle[y];

    return {
      geb: g,
      regel: { alter: regel, monat: beginnMonat(g, regel) },
      langjaehrig: { alter: ljG, monat: beginnMonat(g, ljG), frueh: lj.fruehestens, fruehMonat: beginnMonat(g, lj.fruehestens) },
      schwerbehindert: { alter: sbG, monat: beginnMonat(g, sbG), frueh: sbF, fruehMonat: beginnMonat(g, sbF) },
      besondersLangjaehrig: { alter: blG, monat: beginnMonat(g, blG) },
    };
  }

  function rentenwertAm(dateStr) {
    const list = P.rentenwerte.filter((r) => r.ab <= dateStr && (!r.bis || dateStr <= r.bis));
    return list.length ? list[list.length - 1] : null;
  }

  function besteuerungsanteil(jahr) {
    const b = P.steuer.besteuerungsanteil;
    if (jahr < b.basisJahr) return null; // vor 2023 nicht hinterlegt
    return Math.min(1, r2((b.basisWert + b.schritt * (jahr - b.basisJahr)) * 1000) / 1000);
  }

  /** § 32a EStG ab VZ 2026, Grundtarif. */
  function est2026(zvE) {
    const t = P.steuer.tarif2026;
    const x = Math.floor(Math.max(0, zvE));
    let s;
    if (x <= t.grundfreibetrag) s = 0;
    else if (x <= t.zone2bis) { const y = (x - t.grundfreibetrag) / 10000; s = (914.51 * y + 1400) * y; }
    else if (x <= t.zone3bis) { const z = (x - t.zone2bis) / 10000; s = (173.10 * z + 2397) * z + 1034.87; }
    else if (x <= t.zone4bis) s = 0.42 * x - 11135.63;
    else s = 0.45 * x - 19470.38;
    return Math.floor(s);
  }

  function pvSatz(profil, beginnJahr) {
    const pv = P.pv;
    const kinder = (profil.kinder || []).map(Number).filter((k) => k > 1900).sort((a, b) => a - b);
    if (!kinder.length) return { satz: pv.satz.wert + pv.kinderlosZuschlag.wert, text: "kinderlos: 3,6 % + 0,6 Punkte" };
    let abz = 0;
    kinder.forEach((k, i) => {
      const nr = i + 1;
      if (nr >= pv.abschlagJeKind.abKind && nr <= pv.abschlagJeKind.bisKind && beginnJahr - k < pv.abschlagJeKind.unterAlter) abz++;
    });
    return { satz: pv.satz.wert - abz * pv.abschlagJeKind.wert, text: abz ? `3,6 % − ${abz} × 0,25 Punkte (Kinder unter 25)` : "mit Kind: 3,6 %" };
  }

  /**
   * Hauptrechnung für einen Rentenbeginn-Monat.
   * profil: { geburtsdatum, ri_datum, ri_anwartschaft, ri_prognose, ri_rentenwert?, wartezeit_heute,
   *           heute, schwerbehindert, kinder[], kv_zusatz (Prozent), kirchensteuer (Prozent), weitere_einkuenfte }
   */
  function rechne(profil, beginnMi) {
    const G = grenzen(profil.geburtsdatum);
    const ri = parse(profil.ri_datum);
    const riMi = mIdx(ri.y, ri.m);
    const heute = parse(profil.heute);
    const heuteMi = mIdx(heute.y, heute.m);
    const rwRi = Number(profil.ri_rentenwert) || (rentenwertAm(profil.ri_datum) || {}).wert;
    const rwAkt = rentenwertAm(profil.heute);
    if (!rwRi || !rwAkt) return { fehler: "Für das Datum der Renteninformation ist kein Rentenwert hinterlegt. Bitte den Rentenwert aus dem Schreiben eintragen." };

    // Entgeltpunkte (Regel 2)
    const epHeute = profil.ri_anwartschaft / rwRi;
    const monateBisRegel = Math.max(1, G.regel.monat - riMi);
    const epProMonat = Math.max(0, (profil.ri_prognose - profil.ri_anwartschaft) / rwRi / monateBisRegel);
    const epBei = (mi) => epHeute + epProMonat * Math.max(0, mi - riMi);
    const ep = epBei(beginnMi);
    const epRegel = epBei(G.regel.monat);

    // Wartezeit bei Beginn (Annahme: weiter versichert bis Rentenbeginn)
    const wz = Number(profil.wartezeit_heute) + Math.max(0, beginnMi - heuteMi) / 12;

    // Rentenarten prüfen (Regel 4) und Zugangsfaktor (Regel 3)
    const zf = P.zugangsfaktor;
    const arten = [];
    const add = (name, ok, grund, grenzeMi, quelle) => {
      let faktor = 1, monateFrueh = 0;
      if (beginnMi < grenzeMi) { monateFrueh = grenzeMi - beginnMi; faktor = 1 - zf.proMonatFrueher * monateFrueh; }
      arten.push({ name, moeglich: ok, grund, faktor: r2(faktor * 1000) / 1000, monateFrueh, quelle });
    };
    const reg = beginnMi >= G.regel.monat;
    add("Regelaltersrente", reg && wz >= P.allgemeineWartezeit.jahre,
      reg ? (wz >= 5 ? "Regelaltersgrenze erreicht, 5 Jahre Wartezeit erfüllt" : "allgemeine Wartezeit von 5 Jahren nicht erfüllt") : `erst ab ${mStr(G.regel.monat)}`,
      G.regel.monat, P.regelalter.quelle);
    add("Besonders langjährig Versicherte", beginnMi >= G.besondersLangjaehrig.monat && wz >= 45,
      wz < 45 ? `nur ${wz.toFixed(1).replace(".", ",")} von 45 Jahren Wartezeit` : beginnMi < G.besondersLangjaehrig.monat ? `erst ab ${mStr(G.besondersLangjaehrig.monat)}, keine vorzeitige Inanspruchnahme` : "45 Jahre erfüllt, abschlagsfrei",
      G.besondersLangjaehrig.monat, P.besondersLangjaehrig.quelle);
    add("Langjährig Versicherte", beginnMi >= G.langjaehrig.fruehMonat && wz >= 35,
      wz < 35 ? `nur ${wz.toFixed(1).replace(".", ",")} von 35 Jahren Wartezeit` : beginnMi < G.langjaehrig.fruehMonat ? `frühestens ab ${mStr(G.langjaehrig.fruehMonat)}` : "35 Jahre erfüllt",
      G.langjaehrig.monat, P.langjaehrig.quelle);
    add("Schwerbehinderte Menschen", !!profil.schwerbehindert && beginnMi >= G.schwerbehindert.fruehMonat && wz >= 35,
      !profil.schwerbehindert ? "keine Schwerbehinderung angegeben" : wz < 35 ? "35 Jahre Wartezeit nicht erfüllt" : beginnMi < G.schwerbehindert.fruehMonat ? `frühestens ab ${mStr(G.schwerbehindert.fruehMonat)}` : "Schwerbehinderung und 35 Jahre",
      G.schwerbehindert.monat, P.schwerbehindert.quelle);

    const moegliche = arten.filter((a) => a.moeglich);
    let beste = moegliche.sort((a, b) => b.faktor - a.faktor)[0] || null;
    let zuschlagMonate = 0;
    if (beste && beginnMi > G.regel.monat) {
      zuschlagMonate = beginnMi - G.regel.monat;
      beste = { ...beste, name: "Regelaltersrente (später)", faktor: r2((1 + zf.proMonatSpaeter * zuschlagMonate) * 1000) / 1000 };
    }

    const res = {
      beginn: monthFirst(beginnMi), beginnMi, beginnText: mStr(beginnMi),
      grenzen: G, arten, moeglich: !!beste, rentenart: beste ? beste.name : null,
      zugangsfaktor: beste ? beste.faktor : null, monateFrueh: beste ? beste.monateFrueh : 0, zuschlagMonate,
      epHeute: r2(epHeute * 1e4) / 1e4, epProJahr: r2(epProMonat * 12 * 1e4) / 1e4,
      ep: r2(ep * 1e4) / 1e4, epRegel: r2(epRegel * 1e4) / 1e4, epEntgangen: r2(Math.max(0, epRegel - ep) * 1e4) / 1e4,
      wartezeit: r2(wz * 10) / 10, rwRi, rwAkt: rwAkt.wert,
    };
    if (!beste) return res;

    // Bruttorente (Regel 1)
    const brutto = ep * beste.faktor * P.rentenartfaktor.wert * rwAkt.wert;

    // KV/PV (Regel 5)
    const zus = Math.round((profil.kv_zusatz != null && profil.kv_zusatz !== "" ? Number(profil.kv_zusatz) : 2.9) * 1e4) / 1e6;
    const kvSatzRentner = (P.kv.allgemein.wert + zus) * P.kv.anteilRentner.wert;
    const kv = brutto * kvSatzRentner;
    const jahr = Math.floor(beginnMi / 12);
    const pvI = pvSatz(profil, jahr);
    const pv = brutto * pvI.satz;

    // Steuer (Regel 6): Mehrsteuer durch die Rente, erstes volles Rentenjahr, Tarif 2026
    const ba = besteuerungsanteil(jahr);
    const jahresbrutto = brutto * 12;
    const weitere = Number(profil.weitere_einkuenfte) || 0;
    const zveMit = jahresbrutto * ba - P.steuer.werbungskostenPauschale.wert - P.steuer.sonderausgabenPauschale.wert - (kv + pv) * 12 + weitere;
    const zveOhne = Math.max(0, weitere - P.steuer.sonderausgabenPauschale.wert);
    const estMit = est2026(zveMit), estOhne = est2026(zveOhne);
    const kiSt = (Number(profil.kirchensteuer) || 0) / 100;
    const steuerJahr = (estMit - estOhne) * (1 + kiSt);
    const soliHinweis = estMit > P.steuer.soliFreigrenze.wert ? "Einkommensteuer über der Soli-Freigrenze: Solidaritätszuschlag ist nicht eingerechnet." : null;
    const steuer = steuerJahr / 12;

    Object.assign(res, {
      brutto: r2(brutto), kv: r2(kv), pv: r2(pv), steuer: r2(steuer), netto: r2(brutto - kv - pv - steuer),
      kvSatz: kvSatzRentner, kvZusatz: zus, pvSatz: pvI.satz, pvText: pvI.text,
      besteuerungsanteil: ba, zvE: Math.floor(Math.max(0, zveMit)), estJahr: estMit - estOhne, soliHinweis,
      jahresbrutto: r2(jahresbrutto),
    });
    res.rechenweg = rechenweg(res, profil);
    return res;
  }

  const eur = (x) => x.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
  const pct = (x, d = 2) => (x * 100).toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: d }) + " %";
  const num = (x, d = 4) => x.toLocaleString("de-DE", { maximumFractionDigits: d });

  function rechenweg(r, p) {
    return [
      { schritt: "Entgeltpunkte heute", formel: `${eur(p.ri_anwartschaft)} ÷ ${eur(r.rwRi)}`, ergebnis: num(r.epHeute), quelle: P.datenquellen.renteninformation },
      { schritt: "Entgeltpunkte je weiterem Jahr", formel: `(${eur(p.ri_prognose)} − ${eur(p.ri_anwartschaft)}) ÷ ${eur(r.rwRi)} ÷ Jahre bis Regelaltersgrenze`, ergebnis: num(r.epProJahr), quelle: P.datenquellen.renteninformation },
      { schritt: "Entgeltpunkte bei Rentenbeginn", formel: `${num(r.epHeute)} + ${num(r.epProJahr)} × Jahre bis ${r.beginnText}`, ergebnis: num(r.ep), quelle: P.datenquellen.renteninformation },
      { schritt: "Zugangsfaktor", formel: r.zuschlagMonate ? `1 + 0,005 × ${r.zuschlagMonate} Monate` : r.monateFrueh ? `1 − 0,003 × ${r.monateFrueh} Monate` : "abschlagsfrei", ergebnis: num(r.zugangsfaktor, 3), quelle: P.zugangsfaktor.quelle },
      { schritt: "Bruttorente", formel: `${num(r.ep)} EP × ${num(r.zugangsfaktor, 3)} × 1,0 × ${eur(r.rwAkt)}`, ergebnis: eur(r.brutto), quelle: { titel: "§ 64 SGB VI", url: "https://www.gesetze-im-internet.de/sgb_6/__64.html" } },
      { schritt: "Krankenversicherung (Ihr Anteil)", formel: `${eur(r.brutto)} × (14,6 % + ${pct(r.kvZusatz)}) ÷ 2`, ergebnis: "− " + eur(r.kv), quelle: P.kv.anteilRentner.quelle },
      { schritt: "Pflegeversicherung", formel: `${eur(r.brutto)} × ${pct(r.pvSatz)} (${r.pvText})`, ergebnis: "− " + eur(r.pv), quelle: P.pv.satz.quelle },
      { schritt: "Besteuerungsanteil", formel: `Rentenbeginn ${Math.floor(r.beginnMi / 12)}`, ergebnis: pct(r.besteuerungsanteil, 1), quelle: P.steuer.besteuerungsanteil.quelle },
      { schritt: "Zu versteuerndes Einkommen", formel: `${eur(r.jahresbrutto)} × ${pct(r.besteuerungsanteil, 1)} − 102 € − 36 € − KV/PV im Jahr${p.weitere_einkuenfte ? " + weitere Einkünfte" : ""}`, ergebnis: eur(r.zvE), quelle: P.steuer.vorsorgeKvPv.quelle },
      { schritt: "Einkommensteuer durch die Rente", formel: `Tarif § 32a EStG 2026${p.kirchensteuer ? `, plus ${p.kirchensteuer} % Kirchensteuer` : ""}, ÷ 12`, ergebnis: "− " + eur(r.steuer), quelle: P.steuer.tarif2026.quelle },
      { schritt: "Nettorente", formel: "Brutto − KV − PV − Steuer", ergebnis: eur(r.netto), quelle: null },
    ];
  }

  /** Alle Monate vom frühestmöglichen Beginn bis 36 Monate nach der Regelaltersgrenze. */
  function szenarien(profil) {
    const G = grenzen(profil.geburtsdatum);
    const heute = parse(profil.heute);
    const start = Math.max(mIdx(heute.y, heute.m) + 1, Math.min(G.schwerbehindert.fruehMonat, G.langjaehrig.fruehMonat, G.besondersLangjaehrig.monat));
    const ende = G.regel.monat + 36;
    const out = [];
    for (let mi = start; mi <= ende; mi++) out.push(rechne(profil, mi));
    return out;
  }

  /** Ab welchem Alter hat der spätere (Regel-)Beginn insgesamt mehr netto ausgezahlt? Ohne Anpassungen. */
  function breakEven(frueh, regel) {
    if (!frueh.moeglich || !regel.moeglich || frueh.beginnMi >= regel.beginnMi || frueh.netto >= regel.netto) return null;
    const n = regel.beginnMi - frueh.beginnMi;
    const monate = Math.ceil((n * frueh.netto) / (regel.netto - frueh.netto));
    return { monateNachRegel: monate, mi: regel.beginnMi + monate };
  }

  const api = { grenzen, rechne, szenarien, breakEven, est2026, besteuerungsanteil, rentenwertAm, beginnMonat, parse, mIdx, mStr, eur, pct, num };
  root.DP_CALC = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
