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

  /**
   * Eintrag einer nach Jahr geordneten Liste, der im Jahr gilt: der neueste mit jahr <= Jahr, der kein Entwurf ist
   * (Entwürfe werden nie verrechnet). Vor dem ersten Eintrag gilt der erste.
   */
  function jahresWert(liste, jahr) {
    const gueltig = liste.filter((e) => e.status !== "entwurf");
    return gueltig.filter((e) => e.jahr <= jahr).pop() || gueltig[0];
  }
  // Bezugsgröße je Monat für ein Kalenderjahr
  function bezugsgroesse(jahr) {
    return jahresWert(P.versorgung.bezugsgroessen, jahr).wert;
  }
  function besteuerungsanteil(jahr) {
    const b = P.steuer.besteuerungsanteil;
    if (jahr < b.basisJahr) return null; // vor 2023 nicht hinterlegt
    return Math.min(1, r2((b.basisWert + b.schritt * (jahr - b.basisJahr)) * 1000) / 1000);
  }

  /** Einkommensteuertarif § 32a EStG für ein Jahr: der neueste belegte Tarif, der kein Entwurf ist. */
  const tarif = (jahr) => jahresWert(P.steuer.tarife, jahr);
  /** § 32a EStG, Grundtarif, nach dem Tarif des Jahres. */
  function est(zvE, jahr) {
    const t = tarif(jahr);
    const x = Math.floor(Math.max(0, zvE));
    let s;
    if (x <= t.grundfreibetrag) s = 0;
    else if (x <= t.zone2bis) { const y = (x - t.grundfreibetrag) / 10000; s = (t.zone2[0] * y + t.zone2[1]) * y; }
    else if (x <= t.zone3bis) { const z = (x - t.zone2bis) / 10000; s = (t.zone3[0] * z + t.zone3[1]) * z + t.zone3[2]; }
    else if (x <= t.zone4bis) s = t.zone4[0] * x - t.zone4[1];
    else s = t.zone5[0] * x - t.zone5[1];
    return Math.floor(s);
  }
  /** Durchschnittlicher KV-Zusatzbeitrag (BMG) für das Jahr, sonst der letzte bekannte (Entwürfe zählen nie). */
  const zusatzDurchschnitt = (jahr) => jahresWert(P.kv.zusatzDurchschnitt, jahr);
  /** PV-Zuschlag für Kinderlose (§ 55 Abs. 3 SGB XI) für das Jahr, dieselbe Regel. */
  const kinderlosZuschlag = (jahr) => jahresWert(P.pv.kinderlosZuschlaege, jahr);

  /**
   * Welche Rechenwerte am Tag heute schon abgelöst sein müssten, weil hier noch kein neuerer belegter Eintrag steht.
   * Rentenwert: neu zum 1. Juli jedes Jahres; Tarif, Zusatzbeitrag und Bezugsgröße: neu zum 1. Januar.
   * mitZusatz/mitFreibetrag: nur nennen, was in die Rechnung eingeht. Der Zuschlag für Kinderlose fehlt hier: er gilt, bis das Gesetz sich ändert.
   */
  function veralteteWerte(heute, mitZusatz, mitFreibetrag) {
    const jahr = parse(heute).y, ab = rentenwertAm(heute).ab, rw = parse(ab);
    const out = heute >= `${rw.y + 1}${ab.slice(4)}` ? [`Rentenwert vom ${ab.split("-").reverse().join(".")}`] : [];
    const pruefen = (name, eintrag) => { if (eintrag.jahr < jahr) out.push(`${name} ${eintrag.jahr}`); };
    pruefen("Einkommensteuertarif", tarif(jahr));
    if (mitZusatz) pruefen("durchschnittlicher Zusatzbeitrag", zusatzDurchschnitt(jahr));
    if (mitFreibetrag) pruefen("Freibetrag für Betriebsrenten", jahresWert(P.versorgung.bezugsgroessen, jahr));
    return out;
  }

  /** Kind als Geburtsjahr (1998) oder Monat und Jahr („03.1998“ bzw. „1998-03“) → { y, m } (m = 0: Monat unbekannt). */
  function kindLesen(k) {
    const s = String(k).trim();
    let m;
    if ((m = /^(\d{1,2})[./](\d{4})$/.exec(s))) return { y: +m[2], m: +m[1] };
    if ((m = /^(\d{4})-(\d{1,2})$/.exec(s))) return { y: +m[1], m: +m[2] };
    return { y: Number(s), m: 0 };
  }
  const punkte = (x) => (x * 100).toLocaleString("de-DE", { maximumFractionDigits: 2 }) + " Punkte";

  /** PV-Satz bei Rentenbeginn (§ 55 SGB XI), Zuschlag für Kinderlose nach dem heutigen Jahr. Abschlag für das 2. bis 5. Kind „bis zum Ablauf des Monats, in dem das
   *  jeweilige Kind das 25. Lebensjahr vollendet hat“; gezählt werden nur Kinder unter 25, ältere sind „nicht berücksichtigungsfähig“ (Abs. 3). Ohne Geburtsmonat vorsichtig: nur bis Januar des Jahres mit 25. */
  function pvSatz(profil, beginnMi) {
    const pv = P.pv, aj = pv.abschlagJeKind;
    const kinder = (profil.kinder || []).map(kindLesen).filter((k) => k.y > 1900 && k.m >= 0 && k.m <= 12).sort((a, b) => a.y - b.y || a.m - b.m);
    if (!kinder.length) {
      const zuschlag = kinderlosZuschlag(parse(profil.heute).y).wert;
      return { satz: pv.satz.wert + zuschlag, text: `kinderlos: ${pct(pv.satz.wert, 1)} + ${punkte(zuschlag)}`, abschlagBis: null };
    }
    // Letzter Monat mit Abschlag je Kind, das bei Beginn noch zählt (ältestes zuerst)
    const enden = kinder.map((k) => mIdx(k.y + aj.unterAlter, k.m || 1)).filter((ende) => beginnMi <= ende);
    const abz = Math.max(0, Math.min(enden.length, aj.bisKind) - aj.abKind + 1);
    // Der erste Abschlag entfällt, sobald weniger als bisKind Kinder zählen: beim ältesten, bei mehr Kindern entsprechend später
    const bis = abz ? enden[Math.max(0, enden.length - aj.bisKind)] : null;
    const text = abz ? `${pct(pv.satz.wert, 1)} − ${abz} × ${punkte(aj.wert)} (Kinder unter ${aj.unterAlter}; ab ${mStr(bis + 1)} entfällt ein Abschlag, der Beitrag steigt dann)` : `mit Kind: ${pct(pv.satz.wert, 1)}`;
    return { satz: pv.satz.wert - abz * aj.wert, text, abschlagBis: bis };
  }

  /**
   * Hauptrechnung für einen Rentenbeginn-Monat.
   * profil: { geburtsdatum, ri_datum, ri_anwartschaft, ri_prognose, ri_rentenwert?, wartezeit_heute,
   *           heute, schwerbehindert, kinder[], kv_zusatz (Prozent), kirchensteuer (Prozent), weitere_einkuenfte,
   *           betriebsrenten: [{ name, betrag }] (€ brutto im Monat, Versorgungsbezüge) }
   * netto = gesetzliche Rente + Betriebsrenten − KV − PV − Steuer (Betriebsrenten zu jedem Beginn unverändert angenommen).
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
    const WZ5 = P.allgemeineWartezeit.jahre, WZ35L = P.langjaehrig.wartezeit, WZ35S = P.schwerbehindert.wartezeit, WZ45 = P.besondersLangjaehrig.wartezeit;
    add("Regelaltersrente", reg && wz >= P.allgemeineWartezeit.jahre,
      reg ? (wz >= WZ5 ? `Regelaltersgrenze erreicht, ${WZ5} Jahre Wartezeit erfüllt` : `allgemeine Wartezeit von ${WZ5} Jahren nicht erfüllt`) : `erst ab ${mStr(G.regel.monat)}`,
      G.regel.monat, P.regelalter.quelle);
    add("Besonders langjährig Versicherte", beginnMi >= G.besondersLangjaehrig.monat && wz >= WZ45,
      wz < WZ45 ? `nur ${wz.toFixed(1).replace(".", ",")} von ${WZ45} Jahren Wartezeit` : beginnMi < G.besondersLangjaehrig.monat ? `erst ab ${mStr(G.besondersLangjaehrig.monat)}, keine vorzeitige Inanspruchnahme` : `${WZ45} Jahre erfüllt, abschlagsfrei`,
      G.besondersLangjaehrig.monat, P.besondersLangjaehrig.quelle);
    add("Langjährig Versicherte", beginnMi >= G.langjaehrig.fruehMonat && wz >= WZ35L,
      wz < WZ35L ? `nur ${wz.toFixed(1).replace(".", ",")} von ${WZ35L} Jahren Wartezeit` : beginnMi < G.langjaehrig.fruehMonat ? `frühestens ab ${mStr(G.langjaehrig.fruehMonat)}` : `${WZ35L} Jahre erfüllt`,
      G.langjaehrig.monat, P.langjaehrig.quelle);
    add("Schwerbehinderte Menschen", !!profil.schwerbehindert && beginnMi >= G.schwerbehindert.fruehMonat && wz >= WZ35S,
      !profil.schwerbehindert ? "keine Schwerbehinderung angegeben" : wz < WZ35S ? `${WZ35S} Jahre Wartezeit nicht erfüllt` : beginnMi < G.schwerbehindert.fruehMonat ? `frühestens ab ${mStr(G.schwerbehindert.fruehMonat)}` : `Schwerbehinderung und ${WZ35S} Jahre`,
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
      // Zur Regelaltersgrenze: Hochrechnung zum Rentenwert des Briefs und die Rentenerhöhung seitdem (in ganzen Euro, passend zur Anzeige)
      briefRente: Math.round(epRegel * rwRi), erhoehungSeitBrief: Math.round(epRegel * rwAkt.wert) - Math.round(epRegel * rwRi),
    };
    if (!beste) return res;

    // Bruttorente (Regel 1)
    const brutto = ep * beste.faktor * P.rentenartfaktor.wert * rwAkt.wert;

    // KV/PV (Regel 5)
    const eigenerZusatz = profil.kv_zusatz != null && profil.kv_zusatz !== "";
    const zus = eigenerZusatz ? Math.round(Number(profil.kv_zusatz) * 1e4) / 1e6 : zusatzDurchschnitt(heute.y).wert; // wie alle Werte: heutiger Stand, keine Prognose
    const kvSatzRentner = (P.kv.allgemein.wert + zus) * P.kv.anteilRentner.wert;
    const pvI = pvSatz(profil, beginnMi);
    // Privat versichert: keine Beiträge von der Rente, dafür Zuschuss (§ 106 Abs. 3 SGB VI) und eigener Beitrag
    const pkv = profil.kv_art === "pkv";
    const pkvBeitrag = pkv ? Number(profil.pkv_beitrag) || 0 : 0, ppvBeitrag = pkv ? Number(profil.ppv_beitrag) || 0 : 0;
    const zusD = zusatzDurchschnitt(heute.y).wert;
    const zuschuss = pkv ? Math.min(brutto * (P.kv.allgemein.wert + zusD) * P.kv.anteilRentner.wert, pkvBeitrag / 2) : 0;
    const kv = pkv ? 0 : brutto * kvSatzRentner;
    const pv = pkv ? 0 : brutto * pvI.satz;

    // Betriebsrenten / Zusatzversorgung (Versorgungsbezüge): KV voller Satz über dem Freibetrag, PV ganz über der Freigrenze
    const V = P.versorgung;
    const monateGemindert = beste.monateFrueh || 0; // Monate, für die der Zugangsfaktor nach § 77 SGB VI herabgesetzt ist
    const geb = parse(profil.geburtsdatum);
    const alterVollendet = Math.floor((beginnMi - mIdx(geb.y, geb.m) - (geb.d > 1 ? 1 : 0)) / 12);
    const ea = (P.steuer.ertragsanteil.tabelle[Math.min(P.steuer.ertragsanteil.ab, Math.max(0, alterVollendet))] || 0) / 100;
    const ba = besteuerungsanteil(Math.floor(beginnMi / 12));
    // Private Vorsorge (§ 22 EStG): Riester voll (Nr. 5), Rürup/Basisrente wie gesetzliche Rente (Nr. 1 Satz 3 a aa), private Rente Ertragsanteil (bb).
    // Keine Versorgungsbezüge nach § 229 SGB V: keine KV/PV-Beiträge.
    const PRIVAT = ["riester", "ruerup", "privat"];
    const bavListe = (Array.isArray(profil.betriebsrenten) ? profil.betriebsrenten : []).filter((e) => e && Number(e.betrag) > 0).map((e) => {
      const kz = e.art === "vbl" ? Math.min(V.vblAbschlagJeMonat.wert * monateGemindert, V.vblAbschlagHoechstens.wert)
        : e.kuerzung !== "" && e.kuerzung != null ? Math.min(1, (Number(e.kuerzung) / 100) * monateGemindert) : 0;
      const betrag = Number(e.betrag) * (1 - kz);
      const anteilVoll = e.steuer === "ertrag" ? 0 : e.steuer === "teil" ? Number(e.anteilVoll) / 100 : 1;
      const steuerpflichtig = e.art === "riester" ? betrag : e.art === "ruerup" ? betrag * ba : e.art === "privat" ? betrag * ea : betrag * (anteilVoll + (1 - anteilVoll) * ea);
      return { name: e.name, art: e.art, privat: PRIVAT.includes(e.art), angegeben: Number(e.betrag), kuerzung: kz, betrag, steuerpflichtig };
    });
    const bav = bavListe.reduce((s, e) => s + e.betrag, 0);
    const vb = bavListe.filter((e) => !e.privat).reduce((s, e) => s + e.betrag, 0); // Versorgungsbezüge
    const bavSteuerpflichtig = bavListe.reduce((s, e) => s + e.steuerpflichtig, 0);
    const pvGrenze = bezugsgroesse(heute.y) / V.anteilBezugsgroesse.wert;
    const freibetragKV = pvGrenze; // Freibetrag = Freigrenze = 1/20 der Bezugsgröße
    const kvBav = pkv ? 0 : Math.max(0, vb - freibetragKV) * (P.kv.allgemein.wert + zus);
    const pvBav = !pkv && vb > pvGrenze ? vb * pvI.satz : 0;
    // Eigener Aufwand für KV/PV im Monat (bei privat Versicherten: Beitrag minus Zuschuss)
    const kvEigen = pkv ? pkvBeitrag - zuschuss : kv + kvBav, pvEigen = pkv ? ppvBeitrag : pv + pvBav;

    // Steuer (Regel 6): Mehrsteuer durch die Renten, erstes volles Rentenjahr, Tarif des heutigen Jahres (sonst der letzte belegte)
    const t = tarif(heute.y);
    const jahresbrutto = brutto * 12;
    const weitere = Number(profil.weitere_einkuenfte) || 0;
    const zveMit = jahresbrutto * ba + bavSteuerpflichtig * 12 - P.steuer.werbungskostenPauschale.wert - P.steuer.sonderausgabenPauschale.wert - (kvEigen + pvEigen) * 12 + weitere;
    const zveOhne = Math.max(0, weitere - P.steuer.sonderausgabenPauschale.wert);
    const estMit = est(zveMit, t.jahr), estOhne = est(zveOhne, t.jahr);
    const kiSt = (Number(profil.kirchensteuer) || 0) / 100;
    // Die Renten können die Steuer nicht senken: Mehrsteuer höchstens bis 0 (wie bei paarSteuer)
    const estJahr = Math.max(0, estMit - estOhne);
    const steuerJahr = estJahr * (1 + kiSt);
    const soliHinweis = estMit > P.steuer.soliFreigrenze.wert ? "Einkommensteuer über der Soli-Freigrenze: Solidaritätszuschlag ist nicht eingerechnet." : null;
    const steuer = steuerJahr / 12;

    Object.assign(res, {
      brutto: r2(brutto), kv: r2(kv), pv: r2(pv), steuer: r2(steuer),
      bav: r2(bav), vb: r2(vb), freibetragKV: r2(freibetragKV), kvBav: r2(kvBav), pvBav: r2(pvBav), pvGrenze: r2(pvGrenze), bavListe, bavSteuerpflichtig: r2(bavSteuerpflichtig), ertragsanteil: ea, alterVollendet,
      pkv, pkvBeitrag: r2(pkvBeitrag), ppvBeitrag: r2(ppvBeitrag), zuschuss: r2(zuschuss), kvZusatzDurchschnitt: zusD,
      bruttoGesamt: r2(brutto + bav), kvGesamt: r2(kvEigen), pvGesamt: r2(pvEigen),
      netto: r2(brutto + bav - kvEigen - pvEigen - steuer),
      kvSatz: kvSatzRentner, kvZusatz: zus, pvSatz: pvI.satz, pvText: pvI.text,
      besteuerungsanteil: ba, zvE: Math.floor(Math.max(0, zveMit)), estJahr, soliHinweis,
      zveMitRoh: zveMit, zveOhne, kiSt,
      tarifJahr: t.jahr,
      // Sichtbar machen, bis die neuen Werte belegt eingetragen sind
      veraltet: veralteteWerte(profil.heute, pkv || !eigenerZusatz, !pkv && vb > 0),
      jahresbrutto: r2(jahresbrutto),
    });
    // Texte des Rechenwegs erst beim Lesen bauen: angezeigt wird ein Monat, gerechnet werden alle (Zahlen formatieren kostet die meiste Zeit)
    Object.defineProperty(res, "rechenweg", { enumerable: true, get: () => rechenweg(res, profil) });
    return res;
  }

  const eur = (x) => x.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
  const pct = (x, d = 2) => (x * 100).toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: d }) + " %";
  const num = (x, d = 4) => x.toLocaleString("de-DE", { minimumFractionDigits: d === 1 ? 1 : 0, maximumFractionDigits: d });
  const ganz = (x) => x.toLocaleString("de-DE") + " €";

  const ART = { andere: "Betriebsrente", vbl: "VBL / Zusatzversorgung", riester: "Riester-Rente", ruerup: "Rürup-Rente", privat: "Private Rente" };
  function rechenweg(r, p) {
    return [
      { schritt: "Entgeltpunkte heute", formel: `${eur(p.ri_anwartschaft)} ÷ ${eur(r.rwRi)}`, ergebnis: num(r.epHeute), quelle: P.datenquellen.renteninformation },
      { schritt: "Entgeltpunkte je weiterem Jahr", formel: `(${eur(p.ri_prognose)} − ${eur(p.ri_anwartschaft)}) ÷ ${eur(r.rwRi)} ÷ Jahre bis Regelaltersgrenze`, ergebnis: num(r.epProJahr), quelle: P.datenquellen.renteninformation },
      { schritt: "Entgeltpunkte bei Rentenbeginn", formel: `${num(r.epHeute)} + ${num(r.epProJahr)} × Jahre bis ${r.beginnText}`, ergebnis: num(r.ep), quelle: P.datenquellen.renteninformation },
      { schritt: "Zugangsfaktor", formel: r.zuschlagMonate ? `1 + ${num(P.zugangsfaktor.proMonatSpaeter, 3)} × ${r.zuschlagMonate} Monate` : r.monateFrueh ? `1 − ${num(P.zugangsfaktor.proMonatFrueher, 3)} × ${r.monateFrueh} Monate` : "abschlagsfrei", ergebnis: num(r.zugangsfaktor, 3), quelle: P.zugangsfaktor.quelle },
      { schritt: "Bruttorente", formel: `${num(r.ep)} EP × ${num(r.zugangsfaktor, 3)} × ${num(P.rentenartfaktor.wert, 1)} × ${eur(r.rwAkt)}`, ergebnis: eur(r.brutto), quelle: { titel: "§ 64 SGB VI", url: "https://www.gesetze-im-internet.de/sgb_6/__64.html" } },
      ...(r.pkv ? [
        { schritt: "Private Krankenversicherung (Ihr Beitrag)", formel: "laut Ihrer Angabe", ergebnis: "− " + eur(r.pkvBeitrag), quelle: null },
        { schritt: "Zuschuss der Rentenversicherung", formel: `${eur(r.brutto)} × (${pct(P.kv.allgemein.wert, 1)} + ${pct(r.kvZusatzDurchschnitt)}) ÷ 2, höchstens ${eur(r.pkvBeitrag / 2)}`, ergebnis: "+ " + eur(r.zuschuss), quelle: P.kv.pkvZuschuss.quelle },
        { schritt: "Private Pflegeversicherung (Ihr Beitrag)", formel: "laut Ihrer Angabe", ergebnis: "− " + eur(r.ppvBeitrag), quelle: null },
      ] : [
        { schritt: "Krankenversicherung (Ihr Anteil)", formel: `${eur(r.brutto)} × (${pct(P.kv.allgemein.wert, 1)} + ${pct(r.kvZusatz)}) ÷ 2`, ergebnis: "− " + eur(r.kv), quelle: P.kv.anteilRentner.quelle },
        { schritt: "Pflegeversicherung", formel: `${eur(r.brutto)} × ${pct(r.pvSatz)} (${r.pvText})`, ergebnis: "− " + eur(r.pv), quelle: P.pv.satz.quelle },
      ]),
      ...(r.bav ? [
        ...r.bavListe.map((e) => ({ schritt: `${ART[e.art] || "Betriebsrente"} ${e.name || ""}`.trim(), formel: e.kuerzung ? `${eur(e.angegeben)} − ${pct(e.kuerzung, 1)} Kürzung (${e.art === "vbl" ? "VBL-Satzung § 35 Abs. 3" : "laut Ihrer Angabe"})` : `${eur(e.angegeben)}, ungekürzt`, ergebnis: eur(e.betrag), quelle: e.art === "vbl" ? P.versorgung.vblAbschlagJeMonat.quelle : null })),
        { schritt: "Betriebsrenten und private Renten zusammen", formel: `davon steuerpflichtig ${eur(r.bavSteuerpflichtig)} (Ertragsanteil mit ${r.alterVollendet} Jahren: ${pct(r.ertragsanteil, 0)}; Riester voll, Rürup ${pct(r.besteuerungsanteil, 0)}); KV/PV nur auf Betriebsrenten: ${eur(r.vb)}`, ergebnis: eur(r.bav), quelle: P.steuer.ertragsanteil.quelle },
        ...(r.pkv ? [] : [{ schritt: "Krankenversicherung auf Betriebsrenten", formel: `(${eur(r.vb)} − ${eur(r.freibetragKV)} Freibetrag) × (${pct(P.kv.allgemein.wert, 1)} + ${pct(r.kvZusatz)}), voller Satz`, ergebnis: "− " + eur(r.kvBav), quelle: P.versorgung.freibetragKV.quelle },
        { schritt: "Pflegeversicherung auf Betriebsrenten", formel: r.pvBav ? `${eur(r.vb)} × ${pct(r.pvSatz)} (über ${eur(r.pvGrenze)}: ganzer Betrag)` : `unter ${eur(r.pvGrenze)}: beitragsfrei`, ergebnis: "− " + eur(r.pvBav), quelle: P.versorgung.pvGanzUeberGrenze.quelle }]),
      ] : []),
      { schritt: "Besteuerungsanteil", formel: `Rentenbeginn ${Math.floor(r.beginnMi / 12)}`, ergebnis: pct(r.besteuerungsanteil, 1), quelle: P.steuer.besteuerungsanteil.quelle },
      { schritt: "Zu versteuerndes Einkommen", formel: `${eur(r.jahresbrutto)} × ${pct(r.besteuerungsanteil, 1)} ${r.bav ? " + steuerpflichtiger Teil der Betriebsrenten × 12" : ""} − ${ganz(P.steuer.werbungskostenPauschale.wert)} − ${ganz(P.steuer.sonderausgabenPauschale.wert)} − KV/PV im Jahr${p.weitere_einkuenfte ? " + weitere Einkünfte" : ""}`, ergebnis: eur(r.zvE), quelle: P.steuer.vorsorgeKvPv.quelle },
      { schritt: "Einkommensteuer durch die Rente", formel: `Tarif § 32a EStG ${r.tarifJahr}${p.kirchensteuer ? `, plus ${p.kirchensteuer} % Kirchensteuer` : ""}, ÷ 12`, ergebnis: "− " + eur(r.steuer), quelle: tarif(r.tarifJahr).quelle },
      { schritt: "Nettorente", formel: r.bav ? "Gesetzliche Rente + Betriebs- und private Renten − KV − PV − Steuer" : "Brutto − KV − PV − Steuer", ergebnis: eur(r.netto), quelle: null },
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

  /**
   * Paare (Regel 6b): Zusammenveranlagung von Ehegatten oder Lebenspartnern (§§ 26, 26b, § 2 Abs. 8 EStG).
   * Tarif nach dem Splitting-Verfahren (§ 32a Abs. 5): das Zweifache der Steuer auf die Hälfte des gemeinsamen
   * zu versteuernden Einkommens. Der Sonderausgaben-Pauschbetrag verdoppelt sich (§ 10c Satz 2): in a und b je einmal enthalten.
   * a, b: Ergebnisse von rechne() (jeweils möglich). Wie bei einer Person: Mehrsteuer durch die Renten, Tarif wie in der Einzelrechnung (tarifJahr).
   * Kirchensteuer: je Person mit ihrem Satz auf ihren Anteil (Anteil wie bei der Einzelrechnung).
   */
  function paarSteuer(a, b) {
    const f = P.steuer.splitting.wert;
    const split = (zve) => f * est(Math.max(0, zve) / f, a.tarifJahr);
    const estMit = split(a.zveMitRoh + b.zveMitRoh);
    const estGem = Math.max(0, estMit - split(a.zveOhne + b.zveOhne));
    const summe = a.estJahr + b.estJahr;
    const anteilA = summe > 0 ? a.estJahr / summe : 0.5;
    const gemeinsam = (estGem * (1 + anteilA * a.kiSt + (1 - anteilA) * b.kiSt)) / 12;
    const einzeln = a.steuer + b.steuer;
    return {
      einzeln: r2(einzeln), gemeinsam: r2(gemeinsam), vorteil: r2(einzeln - gemeinsam),
      netto: r2(a.netto + b.netto + einzeln - gemeinsam),
      soliHinweis: estMit > P.steuer.soliFreigrenzeSplitting.wert ? "Gemeinsame Einkommensteuer über der Soli-Freigrenze: Solidaritätszuschlag ist nicht eingerechnet." : null,
    };
  }

  // ---- Für die Oberfläche (Phase 2: vorher in app.js), damit app.js nur noch formatiert ----

  /** Profil aus dem Formular für die Rechnung: heutiger Tag, Datum des Briefs (sonst heute), Kinder als Liste. */
  function fuerRechnung(p, heute) {
    return { ...p, heute, ri_datum: p.ri_datum || heute, kinder: String(p.kinder || "").split(/[,;\s]+/).filter(Boolean) };
  }

  /** Alter [Jahre, Monate] zu Beginn des Monats mi; wer am 1. geboren ist, hat das Alter schon zu Beginn des Geburtsmonats. */
  function alterBei(geb, mi) {
    const g = parse(geb);
    const mon = mi - mIdx(g.y, g.m) - (g.d === 1 ? 0 : 1);
    return [Math.floor(mon / 12), mon % 12];
  }

  /** Freibetrag für Versorgungsbezüge in der KV im Jahr (Anteil der Bezugsgröße, auf Cent), wie in rechne(). */
  const freibetragKV = (jahr) => r2(bezugsgroesse(jahr) / P.versorgung.anteilBezugsgroesse.wert);

  /** Ergebnis zur Regelaltersgrenze für ein vollständiges Profil (Pflichtangaben prüft util.pflichtPruefen), oder null. */
  function regelErgebnis(p0, heute) {
    const q = fuerRechnung(p0, heute), h = parse(heute), regelMi = grenzen(q.geburtsdatum).regel.monat;
    if (regelMi <= mIdx(h.y, h.m)) return null; // wie szenarien(): frühester Beginn ist der nächste Monat
    const r = rechne(q, regelMi);
    return r.moeglich ? r : null;
  }

  /**
   * Gewählter Beginn r gegenüber der Regelaltersrente reg. minus20: was in 20 Jahren (240 Monaten) netto weniger
   * ausgezahlt wird (Darstellungszeitraum, kein Rechenwert). epBrutto: entgangene Entgeltpunkte × heutiger Rentenwert.
   */
  function vergleich(r, reg) {
    return {
      netto: r.netto - reg.netto, brutto: r.bruttoGesamt - reg.bruttoGesamt, rund: Math.round(r.netto - reg.netto),
      minus20: (reg.netto - r.netto) * 240, monate: reg.beginnMi - r.beginnMi, epBrutto: r.epEntgangen * r.rwAkt,
    };
  }

  /**
   * Paare (RULE-001): gemeinsames Netto = Summe beider Netto zur jeweiligen Regelaltersgrenze, Steuer je Person.
   * Nur bei Verheirateten und nur, wenn die Zusammenveranlagung mindestens 1 € im Monat spart, gilt das Splitting.
   * ganz: Summe aus den angezeigten ganzen Euro, damit die Rechnung in der Anzeige aufgeht. spaeter: der spätere Beginn.
   */
  function paarWerte(a, b, verheiratet) {
    const w = { a, b, netto: a && b ? a.netto + b.netto : null, split: null, notiz: "Jede Rente zur eigenen Regelaltersgrenze. Steuer je Person einzeln." };
    if (a && b && verheiratet) {
      const s = paarSteuer(a, b);
      if (s.vorteil >= 1) {
        w.netto = s.netto; w.split = s;
        w.notiz = "Jede Rente zur eigenen Regelaltersgrenze. Steuer mit gemeinsamer Steuererklärung (Splitting, § 32a Abs. 5 EStG), sobald beide Renten laufen." + (s.soliHinweis ? " " + s.soliHinweis : "");
      } else w.notiz += " Eine gemeinsame Steuererklärung senkt die Steuer hier nicht.";
    }
    w.ganz = a && b ? Math.round(a.netto) + Math.round(b.netto) + (w.split ? Math.round(w.split.vorteil) : 0) : null;
    w.spaeter = a && b ? (a.beginnMi >= b.beginnMi ? a : b) : null;
    return w;
  }

  const api = { grenzen, paarSteuer, paarWerte, regelErgebnis, vergleich, alterBei, fuerRechnung, freibetragKV, rechne, szenarien, breakEven, est, tarif, jahresWert, besteuerungsanteil, bezugsgroesse, rentenwertAm, zusatzDurchschnitt, kinderlosZuschlag, beginnMonat, parse, mIdx, mStr, eur, pct, num };
  root.DP_CALC = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
