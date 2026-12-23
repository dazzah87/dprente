/*
 * dpRente – belegte Rechenwerte.
 * REGEL: Jeder Wert hat Quelle, Stand und Status. Kein Wert ohne Beleg.
 * status: "gesetz" (geltender Normtext), "festgelegt" (amtlich bekanntgegeben),
 *         "entwurf" (nur Anzeige, wird NICHT verrechnet).
 * Recherchiert und geöffnet am 2026-12-13.
 */
(function (root) {
  const Q = {
    sgb6: (p) => ({ titel: `§ ${p} SGB VI`, url: `https://www.gesetze-im-internet.de/sgb_6/__${p}.html` }),
    estg: (p) => ({ titel: `§ ${p} EStG`, url: `https://www.gesetze-im-internet.de/estg/__${p}.html` }),
    drvAnp: { titel: "DRV: FAQ Rentenanpassung 2026", url: "https://www.deutsche-rentenversicherung.de/SharedDocs/FAQ/Gesetzesaenderungen/Rentenanpassung/FAQ-Rentenanpassung-2026/Rentenanpassung-2026.html" },
    bmg: { titel: "BMG: Beiträge", url: "https://www.bundesgesundheitsministerium.de/beitraege.html" },
    bmg27: { titel: "BMG: Zusatzbeitragssatz 2027 festgelegt", url: "https://www.bundesgesundheitsministerium.de/presse/pressemitteilungen/zusatzbeitragssatz-gkv-2027-festgelegt.html" },
    tk: { titel: "TK: Beiträge für Rentner", url: "https://www.tk.de/techniker/leistungen-und-mitgliedschaft/informationen-versicherte/veraenderung-berufliche-situation/versichert-rentner/rente-beitraege-krankenversicherung/rente-krankenversicherung-beitraege-hoehe-2007644" },
    sgb11_59: { titel: "§ 59 SGB XI", url: "https://www.gesetze-im-internet.de/sgb_11/__59.html" },
    sgb11: { titel: "§ 55 SGB XI", url: "https://www.gesetze-im-internet.de/sgb_11/__55.html" },
    sgb5: { titel: "§ 241 SGB V", url: "https://www.gesetze-im-internet.de/sgb_5/__241.html" },
    aok: { titel: "AOK: Pflegeversicherung Jahreswechsel (PNOG)", url: "https://www.aok.de/fk/jahreswechsel/pflegeversicherung/" },
    breg: { titel: "Bundesregierung: Einkommensteuerreform 2027 (Entwurf)", url: "https://www.bundesregierung.de/breg-de/aktuelles/einkommensteuerreform-2027-2451192" },
    solz: { titel: "§ 3 SolZG", url: "https://www.gesetze-im-internet.de/solzg_1995/__3.html" },
    rwv26: { titel: "Rentenwertbestimmungsverordnung 2026, § 1", url: "https://www.gesetze-im-internet.de/rwbestv_2026/BJNR0B20A0026.html" },
    rwv25: { titel: "Rentenwertbestimmungsverordnung 2025, § 1", url: "https://www.gesetze-im-internet.de/rwbestv_2025/BJNR0940A0025.html" },
    bmgPv: { titel: "BMG: Finanzierung der Pflegeversicherung", url: "https://www.bundesgesundheitsministerium.de/themen/pflege/online-ratgeber-pflege/die-pflegeversicherung/finanzierung/?L=1" },
    drvSteuer: { titel: "DRV: Steueranteil für Neu-Rentner 2026", url: "https://www.deutsche-rentenversicherung.de/DRV/DE/Ueber-uns-und-Presse/Presse/Meldungen/2026/20260216-steueranteil-neurentner.html" },
    ri: { titel: "DRV: Meine Post von der Rente", url: "https://www.deutsche-rentenversicherung.de/DRV/DE/Rente/Allgemeine-Informationen/Meine-Post-von-der-Rente/Meine_Post_von_der_Rente" },
    svbezgrv26: { titel: "§ 1 Sozialversicherungs-Rechengrößenverordnung 2026 (Bezugsgröße)", url: "https://www.gesetze-im-internet.de/svbezgrv_2026/BJNR1160A0025.html" },
    svbezgrv27: { titel: "§ 1 Sozialversicherungsrechengrößen-Verordnung 2027 (BGBl. 2026 I Nr. 387 vom 18.12.2026)", url: "https://www.recht.bund.de/bgbl/1/2026/387/regelungstext.pdf?__blob=publicationFile&v=1" },
    tk27: { titel: "TK: SV-Rechengrößen 2027", url: "https://www.tk.de/firmenkunden/versicherung/jahreswechsel/jw-beitraege-und-rechengroessen/sv-rechengroessen-2027-2227000" },
    tkVb: { titel: "TK: Beitragspflichtige Versorgungsbezüge", url: "https://www.tk.de/firmenkunden/versicherung/beitraege-faq-und-mehr/zahlen-und-grenzwerte/versorgungsbezuege-beitragspflichtig-2033042" },
    tkBav: { titel: "TK: Betriebsrente – Freibetrag für Pflichtversicherte", url: "https://www.tk.de/techniker/leistungen-und-mitgliedschaft/informationen-versicherte/veraenderung-berufliche-situation/versichert-rentner/rente-beitraege-krankenversicherung/rentner-betriebsrente-freibetrag-pflichtversichert-2076770" },
    vbl: { titel: "VBL: Produktbroschüre VBLklassik", url: "https://www.vbl.de/documents/20142/131446/Produktbrosch%C3%BCre+VBLklassik.pdf/12d65cd3-3267-f193-8666-9bfd64831854" },
    vblSatzung: { titel: "VBL-Satzung (Mai 2026), § 35 Abs. 3", url: "https://www.vbl.de/documents/d/vbl/vbl-satzung-35" },
    drvRi: { titel: "DRV Rentenlexikon: Renteninformation", url: "https://www.deutsche-rentenversicherung.de/SharedDocs/Glossareintraege/DE/R/renteninformation" },
    rue: { titel: "Digitale Rentenübersicht: FAQ", url: "https://www.rentenuebersicht.de/DE/05_haeufig_gestellte_fragen/haeufig_gestellte_fragen_node" },
  };

  const P = {
    stand: "2026-12-19",

    // Aktueller Rentenwert (Euro je Entgeltpunkt), nach Gültigkeitsbeginn
    rentenwerte: [
      { ab: "2025-07-01", bis: "2026-06-30", wert: 40.79, status: "gesetz", quelle: Q.rwv25 },
      { ab: "2026-07-01", bis: null, wert: 42.52, status: "gesetz", quelle: Q.rwv26, quelle2: Q.drvAnp, hinweis: "Rentenwertbestimmungsverordnung 2026 vom 16. Juni 2026 (BGBl. 2026 I Nr. 178), § 1." },
    ],
    rentenartfaktor: { wert: 1.0, status: "gesetz", quelle: Q.sgb6(67) },
    zugangsfaktor: { proMonatFrueher: 0.003, proMonatSpaeter: 0.005, status: "gesetz", quelle: Q.sgb6(77) },
    rentenbeginn: { regel: "Kalendermonat, zu dessen Beginn die Voraussetzungen erfüllt sind (Antrag innerhalb 3 Monaten)", status: "gesetz", quelle: Q.sgb6(99) },

    // Altersgrenzen. Werte als [Jahre, Monate].
    // Regelaltersgrenze: § 35 (ab Jg. 1964: 67), § 235 Abs. 2 (Jg. 1947–1963), vor 1947: 65
    regelalter: {
      quelle: [Q.sgb6(35), Q.sgb6(235)], status: "gesetz",
      vor: [65, 0], vorJahr: 1947,
      tabelle: { 1947: [65, 1], 1948: [65, 2], 1949: [65, 3], 1950: [65, 4], 1951: [65, 5], 1952: [65, 6], 1953: [65, 7], 1954: [65, 8], 1955: [65, 9], 1956: [65, 10], 1957: [65, 11], 1958: [66, 0], 1959: [66, 2], 1960: [66, 4], 1961: [66, 6], 1962: [66, 8], 1963: [66, 10] },
      ab1964: [67, 0],
    },
    // Langjährig Versicherte: § 36 (ab 1964: 67, vorzeitig ab 63), § 236 (vor 1964: Tabelle, vorzeitig ab 63)
    langjaehrig: {
      quelle: [Q.sgb6(36), Q.sgb6(236)], status: "gesetz", wartezeit: 35,
      vor: [65, 0], vorJahr: 1949,
      // 1949: Jan 65/1, Feb 65/2, März–Dez 65/3 (Monatsauflösung)
      tabelle1949: { 1: [65, 1], 2: [65, 2], rest: [65, 3] },
      tabelle: { 1950: [65, 4], 1951: [65, 5], 1952: [65, 6], 1953: [65, 7], 1954: [65, 8], 1955: [65, 9], 1956: [65, 10], 1957: [65, 11], 1958: [66, 0], 1959: [66, 2], 1960: [66, 4], 1961: [66, 6], 1962: [66, 8], 1963: [66, 10] },
      ab1964: [67, 0],
      fruehestens: [63, 0],
    },
    // Schwerbehinderte: § 37 (ab 1964: 65, vorzeitig ab 62), § 236a (vor 1964)
    schwerbehindert: {
      quelle: [Q.sgb6(37), Q.sgb6("236a")], status: "gesetz", wartezeit: 35,
      vor: { grenze: [63, 0], frueh: [60, 0] }, vorJahr: 1952,
      tabelle1952: { 1: [63, 1, 60, 1], 2: [63, 2, 60, 2], 3: [63, 3, 60, 3], 4: [63, 4, 60, 4], 5: [63, 5, 60, 5], rest: [63, 6, 60, 6] },
      tabelle: { 1953: [63, 7, 60, 7], 1954: [63, 8, 60, 8], 1955: [63, 9, 60, 9], 1956: [63, 10, 60, 10], 1957: [63, 11, 60, 11], 1958: [64, 0, 61, 0], 1959: [64, 2, 61, 2], 1960: [64, 4, 61, 4], 1961: [64, 6, 61, 6], 1962: [64, 8, 61, 8], 1963: [64, 10, 61, 10] },
      ab1964: { grenze: [65, 0], frueh: [62, 0] },
    },
    // Besonders langjährig: § 38 (ab 1964: 65), § 236b (vor 1964). Keine vorzeitige Inanspruchnahme.
    besondersLangjaehrig: {
      quelle: [Q.sgb6(38), Q.sgb6("236b")], status: "gesetz", wartezeit: 45,
      vor: [63, 0], vorJahr: 1953,
      tabelle: { 1953: [63, 2], 1954: [63, 4], 1955: [63, 6], 1956: [63, 8], 1957: [63, 10], 1958: [64, 0], 1959: [64, 2], 1960: [64, 4], 1961: [64, 6], 1962: [64, 8], 1963: [64, 10] },
      ab1964: [65, 0],
    },
    allgemeineWartezeit: { jahre: 5, status: "gesetz", quelle: Q.sgb6(50) },

    // Kranken- und Pflegeversicherung der Rentner
    kv: {
      allgemein: { wert: 0.146, status: "gesetz", quelle: Q.sgb5 },
      anteilRentner: { wert: 0.5, status: "gesetz", quelle: Q.bmg, hinweis: "Rentner und Rentenversicherung tragen KV-Beiträge je zur Hälfte, auch den Zusatzbeitrag." },
      zusatzDurchschnitt: [
        { jahr: 2026, wert: 0.029, status: "festgelegt", quelle: Q.bmg },
        { jahr: 2027, wert: 0.029, status: "festgelegt", quelle: Q.bmg27 },
      ],
      // Privat Krankenversicherte: Zuschuss der Rentenversicherung (§ 106 Abs. 3 SGB VI), gedeckelt auf die Hälfte des Beitrags
      pkvZuschuss: { regel: "halber allgemeiner Beitragssatz plus halber durchschnittlicher Zusatzbeitrag auf den Zahlbetrag der Rente, höchstens die Hälfte der tatsächlichen Aufwendungen", status: "gesetz", quelle: Q.sgb6(106) },
    },
    // Betriebsrenten und Zusatzversorgung (z. B. VBL) sind Versorgungsbezüge (KVdR-Pflichtversicherte)
    versorgung: {
      // Bezugsgröße je Monat nach Jahr: gilt ab 1.1. des Jahres, sobald nicht mehr Entwurf (calc.js jahresWert).
      // Freibetrag KV und PV-Grenze = 1/20 davon, wird errechnet. Neues Jahr: Eintrag anhängen, erst mit Beleg.
      bezugsgroessen: [
        { jahr: 2026, wert: 3955, status: "gesetz", quelle: Q.svbezgrv26 },
        { jahr: 2027, wert: 4130, status: "gesetz", quelle: Q.svbezgrv27, quelle2: Q.tk27, hinweis: "Verkündet im BGBl. 2026 I Nr. 387 vom 18.12.2026. Ab 1.1.2027 Freibetrag/Grenze 4.130 € ÷ 20 = 206,50 €." },
      ],
      anteilBezugsgroesse: { wert: 20, status: "festgelegt", quelle: Q.tkVb, hinweis: "Grenze = 1/20 der monatlichen Bezugsgröße." },
      freibetragKV: { status: "festgelegt", quelle: Q.tkVb, quelle2: Q.tkBav, hinweis: "Freibetrag = 1/20 der Bezugsgröße des Jahres (wird errechnet): nur der Teil darüber ist KV-pflichtig; einmal für alle Versorgungsbezüge zusammen; nur für Pflichtversicherte." },
      kvVollerSatz: { status: "festgelegt", quelle: Q.tkVb, hinweis: "„Gezahlt wird davon der allgemeine Beitragssatz und der kassenindividuelle Zusatzbeitragssatz.“" },
      pvGanzUeberGrenze: { status: "festgelegt", quelle: Q.tkVb, quelle2: Q.tkBav, hinweis: "PV: ganzer Versorgungsbezug, wenn er 1/20 der Bezugsgröße übersteigt; den PV-Beitrag zahlen Sie komplett." },
      zusatzversorgungZaehlt: { status: "festgelegt", quelle: Q.tkBav, hinweis: "Liste der Einkommen mit Freibetrag enthält „die Zusatzversorgung im öffentlichen Dienst“." },
      // VBL: Minderung je Monat, für den der Zugangsfaktor nach § 77 SGB VI herabgesetzt ist; kein Zuschlag bei späterem Beginn
      vblAbschlagJeMonat: { wert: 0.003, status: "festgelegt", quelle: Q.vblSatzung },
      vblAbschlagHoechstens: { wert: 0.108, status: "festgelegt", quelle: Q.vblSatzung },
      // Besteuerung § 22 Nr. 5 EStG: soweit auf geförderten/steuerfreien Beiträgen beruhend voll, sonst Ertragsanteil (Satz 2 Buchst. a)
      besteuerung: { status: "gesetz", quelle: Q.estg(22), hinweis: "Die Aufteilung steht in der Mitteilung des Anbieters nach § 22 Nr. 5 Satz 7 EStG." },
    },
    pv: {
      satz: { wert: 0.036, status: "festgelegt", quelle: Q.bmgPv, hinweis: "Seit 1.1.2025 3,6 % (BMG). Normtext § 55 Abs. 1 SGB XI nennt noch 3,4 %." },
      rentnerTraegtAllein: { status: "gesetz", quelle: Q.sgb11_59, quelle2: Q.tk, hinweis: "§ 59 Abs. 1 Satz 1 SGB XI: „die Beiträge aus der Rente der gesetzlichen Rentenversicherung sind von dem Mitglied allein zu tragen“." },
      // Zuschlag für Kinderlose nach Jahr (calc.js jahresWert): gilt ab 1.1. des Jahres, sobald nicht mehr Entwurf.
      // Nach der Verkündung im BGBl.: Beleg mit neuem Zitat eintragen, dann hier Status und Quelle ändern.
      kinderlosZuschlaege: [
        { jahr: 2026, wert: 0.006, abAlter: 23, status: "gesetz", quelle: Q.sgb11 },
        { jahr: 2027, wert: 0.009, status: "entwurf", quelle: Q.aok, hinweis: "Pflegeneuordnungsgesetz (PNOG): Bundestag 11.12.2026 beschlossen; bis zur Verkündung im Bundesgesetzblatt Entwurf, wird nicht verrechnet. Kinderlose dann 4,5 % statt 4,2 %." },
      ],
      abschlagJeKind: { wert: 0.0025, abKind: 2, bisKind: 5, unterAlter: 25, status: "gesetz", quelle: Q.sgb11 },
    },

    // Einkommensteuer
    steuer: {
      // Ertragsanteil § 22 Nr. 1 Satz 3 Buchst. a Doppelbuchst. bb EStG, nach vollendetem Lebensjahr bei Rentenbeginn (vollständig 0 bis „ab 97“)
      ertragsanteil: { tabelle: { 0: 59, 1: 59, 2: 58, 3: 58, 4: 57, 5: 57, 6: 56, 7: 56, 8: 56, 9: 55, 10: 55, 11: 54, 12: 54, 13: 53, 14: 53, 15: 52, 16: 52, 17: 51, 18: 51, 19: 50, 20: 50, 21: 49, 22: 49, 23: 48, 24: 48, 25: 47, 26: 47, 27: 46, 28: 45, 29: 45, 30: 44, 31: 44, 32: 43, 33: 42, 34: 42, 35: 41, 36: 40, 37: 40, 38: 39, 39: 38, 40: 38, 41: 37, 42: 36, 43: 35, 44: 35, 45: 34, 46: 33, 47: 33, 48: 32, 49: 31, 50: 30, 51: 29, 52: 29, 53: 28, 54: 27, 55: 26, 56: 26, 57: 25, 58: 24, 59: 23, 60: 22, 61: 22, 62: 21, 63: 20, 64: 19, 65: 18, 66: 18, 67: 17, 68: 16, 69: 15, 70: 15, 71: 14, 72: 13, 73: 13, 74: 12, 75: 11, 76: 10, 77: 10, 78: 9, 79: 9, 80: 8, 81: 7, 82: 7, 83: 6, 84: 6, 85: 5, 86: 5, 87: 5, 88: 4, 89: 4, 90: 4, 91: 4, 92: 3, 93: 3, 94: 2, 95: 2, 96: 2, 97: 1 }, ab: 97, status: "gesetz", quelle: Q.estg(22) },
      besteuerungsanteil: { basisJahr: 2023, basisWert: 0.825, schritt: 0.005, vollAb: 2058, status: "gesetz", quelle: Q.estg(22), quelle2: Q.drvSteuer },
      werbungskostenPauschale: { wert: 102, status: "gesetz", quelle: Q.estg("9a") },
      sonderausgabenPauschale: { wert: 36, status: "gesetz", quelle: Q.estg("10c") },
      vorsorgeKvPv: { status: "gesetz", quelle: Q.estg(10), hinweis: "Basis-KV und PV als Sonderausgaben (§ 10 Abs. 1 Nr. 3, Abs. 4 S. 4). Keine 4%-Kürzung, da Rentner keinen Krankengeldanspruch aus der KVdR haben." },
      // Tarife nach Veranlagungszeitraum (calc.js jahresWert): gerechnet wird mit dem neuesten Tarif, der kein Entwurf ist.
      // Ist das heutige Jahr später als dieser Tarif, zeigt die App einen Hinweis. Neues Jahr: Eintrag anhängen, erst mit Beleg.
      tarife: [
        {
          jahr: 2026,
          status: "gesetz", quelle: Q.estg("32a"),
          grundfreibetrag: 12348, zone2bis: 17799, zone3bis: 69878, zone4bis: 277825,
          // Formeln § 32a Abs. 1 Satz 2 Nr. 2–5, wörtlich in belege.json (zone2_bis … zone5_ab)
          zone2: [914.51, 1400], zone3: [173.10, 2397, 1034.87], zone4: [0.42, 11135.63], zone5: [0.45, 19470.38],
        },
      ],
      grundfreibetragEntwurf: { jahr: 2027, wert: 12564, status: "entwurf", quelle: Q.breg },
      soliFreigrenze: { wert: 20350, status: "gesetz", quelle: Q.solz },
      // Ehegatten/Lebenspartner bei Zusammenveranlagung (§ 26 Abs. 1, § 26b, § 2 Abs. 8 EStG): Splitting-Verfahren § 32a Abs. 5,
      // Sonderausgaben-Pauschbetrag verdoppelt (§ 10c Satz 2, je Person einmal), Soli-Freigrenze § 3 Abs. 3 Nr. 1 SolZG
      splitting: { wert: 2, status: "gesetz", quelle: Q.estg("32a") },
      soliFreigrenzeSplitting: { wert: 40700, status: "gesetz", quelle: Q.solz },
    },

    datenquellen: { renteninformation: Q.ri, rentenuebersicht: Q.rue },
  };

  root.DP_PARAMS = P;
  if (typeof module !== "undefined") module.exports = P;
})(typeof globalThis !== "undefined" ? globalThis : this);
