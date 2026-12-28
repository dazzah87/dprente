/*
 * dpRente – FAQ und Schritt-für-Schritt-Anleitungen.
 * REGEL: jede Antwort mit geöffneter Quelle. Antworten dürfen festes HTML (Links) enthalten,
 * aber keine Nutzerdaten. Stand der Quellen: 2026-12-13.
 */
(function (root) {
  const Q = {
    rueStart: { titel: "rentenuebersicht.de", url: "https://www.rentenuebersicht.de/" },
    rueApp: { titel: "Anmeldung Digitale Rentenübersicht", url: "https://app.rentenuebersicht.de" },
    rueFaq: { titel: "Digitale Rentenübersicht: Häufige Fragen", url: "https://www.rentenuebersicht.de/DE/05_haeufig_gestellte_fragen/haeufig_gestellte_fragen_node" },
    rueWie: { titel: "Digitale Rentenübersicht: So funktioniert es", url: "https://www.rentenuebersicht.de/DE/02_funktionsweise/wie_funktioniert_es_node" },
    pa: { titel: "Personalausweisportal: Online ausweisen", url: "https://www.personalausweisportal.de/Webs/PA/DE/buergerinnen-und-buerger/online-ausweisen/online-ausweisen-node.html" },
    pin: { titel: "PIN-Rücksetzbrief bestellen", url: "https://www.pin-ruecksetzbrief-bestellen.de/" },
    drvPost: { titel: "DRV: Meine Post von der Rente", url: "https://www.deutsche-rentenversicherung.de/DRV/DE/Rente/Allgemeine-Informationen/Meine-Post-von-der-Rente/Meine_Post_von_der_Rente" },
    vbl: { titel: "VBL: Produktbroschüre VBLklassik", url: "https://www.vbl.de/documents/20142/131446/Produktbrosch%C3%BCre+VBLklassik.pdf/12d65cd3-3267-f193-8666-9bfd64831854" },
    drvRi: { titel: "DRV Rentenlexikon: Renteninformation", url: "https://www.deutsche-rentenversicherung.de/SharedDocs/Glossareintraege/DE/R/renteninformation" },
    vblSatzung: { titel: "VBL-Satzung (Mai 2026), § 35 Abs. 3", url: "https://www.vbl.de/documents/d/vbl/vbl-satzung-35" },
    estg22: { titel: "§ 22 EStG", url: "https://www.gesetze-im-internet.de/estg/__22.html" },
    s109: { titel: "§ 109 SGB VI", url: "https://www.gesetze-im-internet.de/sgb_6/__109.html" },
    s187a: { titel: "§ 187a SGB VI", url: "https://www.gesetze-im-internet.de/sgb_6/__187a.html" },
    drvAusgleich: { titel: "DRV: Rentenminderung mit Sonderzahlungen ausgleichen (05.10.2026)", url: "https://www.deutsche-rentenversicherung.de/DRV/DE/Ueber-uns-und-Presse/Presse/Meldungen/2026/261005-rentenminderung-ausgleichen" },
    drvHinzu: { titel: "DRV: Altersrentner können unbegrenzt hinzuverdienen", url: "https://www.deutsche-rentenversicherung.de/DRV/DE/Ueber-uns-und-Presse/Presse/Meldungen/2023/231002-altersrentner-unbegrenzt-hinzuverdienen" },
    s106: { titel: "§ 106 SGB VI: Zuschuss zur Krankenversicherung", url: "https://www.gesetze-im-internet.de/sgb_6/__106.html" },
    s229: { titel: "§ 229 SGB V: Versorgungsbezüge", url: "https://www.gesetze-im-internet.de/sgb_5/__229.html" },
    tkVb: { titel: "TK: Beitragspflichtige Versorgungsbezüge", url: "https://www.tk.de/firmenkunden/versicherung/beitraege-faq-und-mehr/zahlen-und-grenzwerte/versorgungsbezuege-beitragspflichtig-2033042" },
    tkBav: { titel: "TK: Betriebsrente – Freibetrag für Pflichtversicherte", url: "https://www.tk.de/techniker/leistungen-und-mitgliedschaft/informationen-versicherte/veraenderung-berufliche-situation/versichert-rentner/rente-beitraege-krankenversicherung/rentner-betriebsrente-freibetrag-pflichtversichert-2076770" },
    svbezgrv26: { titel: "§ 1 Sozialversicherungs-Rechengrößenverordnung 2026", url: "https://www.gesetze-im-internet.de/svbezgrv_2026/BJNR1160A0025.html" },
    svbezgrv27: { titel: "§ 1 Sozialversicherungsrechengrößen-Verordnung 2027 (BGBl. 2026 I Nr. 387)", url: "https://www.recht.bund.de/bgbl/1/2026/387/regelungstext.pdf?__blob=publicationFile&v=1" },
    drvOd: { titel: "DRV: Online-Services", url: "https://kundenportal.deutsche-rentenversicherung.de/od/" },
    drvAnp: { titel: "DRV: FAQ Rentenanpassung 2026", url: "https://www.deutsche-rentenversicherung.de/SharedDocs/FAQ/Gesetzesaenderungen/Rentenanpassung/FAQ-Rentenanpassung-2026/Rentenanpassung-2026.html" },
    rentUeG: { titel: "Rentenübersichtsgesetz", url: "https://www.gesetze-im-internet.de/rent_g/BJNR015410021.html" },
    s64: { titel: "§ 64 SGB VI", url: "https://www.gesetze-im-internet.de/sgb_6/__64.html" },
    s77: { titel: "§ 77 SGB VI", url: "https://www.gesetze-im-internet.de/sgb_6/__77.html" },
    s36: { titel: "§ 36 SGB VI", url: "https://www.gesetze-im-internet.de/sgb_6/__36.html" },
    s37: { titel: "§ 37 SGB VI", url: "https://www.gesetze-im-internet.de/sgb_6/__37.html" },
    s38: { titel: "§ 38 SGB VI", url: "https://www.gesetze-im-internet.de/sgb_6/__38.html" },
    s50: { titel: "§ 50 SGB VI", url: "https://www.gesetze-im-internet.de/sgb_6/__50.html" },
    s99: { titel: "§ 99 SGB VI", url: "https://www.gesetze-im-internet.de/sgb_6/__99.html" },
    bmg: { titel: "BMG: Beiträge", url: "https://www.bundesgesundheitsministerium.de/beitraege.html" },
    sgb11_59: { titel: "§ 59 SGB XI", url: "https://www.gesetze-im-internet.de/sgb_11/__59.html" },
    e22: { titel: "§ 22 EStG", url: "https://www.gesetze-im-internet.de/estg/__22.html" },
  };
  const a = (q, text) => `<a href="${q.url}">${text || q.titel}</a>`;

  // Schritt-für-Schritt: Daten besorgen (im Assistenten und unter „Meine Daten“)
  const WEGE = [
    {
      titel: "Weg A: Brief einlesen (am schnellsten)",
      schritte: [
        `Suchen Sie Ihre letzte Renteninformation. Die Rentenversicherung schickt sie ab dem 27. Geburtstag jedes Jahr automatisch, wenn Sie mindestens fünf Jahre Beitragszeiten haben (${a(Q.drvPost, "Quelle")}); ab 55 kommt stattdessen alle drei Jahre eine ausführlichere Rentenauskunft (${a(Q.s109)}).`,
        "Im nächsten Schritt „PDF oder Foto wählen“: Die App liest Rentenanwartschaft, Hochrechnung und Datum selbst und zeigt sie Ihnen zur Kontrolle.",
        "Kein PDF und kein Foto zur Hand? Dann abtippen: im Abschnitt „Höhe Ihrer künftigen Regelaltersrente“ die Rentenanwartschaft (kleiner) und die Hochrechnung (größer), dazu das Datum des Schreibens. Die Rente wegen voller Erwerbsminderung brauchen Sie nicht.",
      ],
    },
    {
      titel: "Weg B: Digitale Rentenübersicht (online, mit CSV-Export)",
      schritte: [
        `Online-Ausweis bereithalten: Personalausweis mit freigeschalteter Online-Funktion und PIN (${a(Q.pa, "Personalausweisportal")}). PIN vergessen? ${a(Q.pin, "PIN-Rücksetzbrief bestellen")}, kostenfrei.`,
        "Steuer-ID bereitlegen. Sie steht ganz oben auf Ihrem Einkommensteuerbescheid.",
        `${a(Q.rueApp, "app.rentenuebersicht.de öffnen")} und anmelden.`,
        "Anbieter in der Liste auswählen oder alle mit einem Klick anfragen, dann die Anfrage starten.",
        "Warten: Die Ansprüche liegen nach höchstens 5 Tagen vor.",
        "In der Gesamtübersicht nach unten scrollen und „Gesamtübersicht als CSV-Datei herunterladen“ wählen.",
        "Die CSV im nächsten Schritt laden und die zwei Beträge antippen.",
      ],
      fuss: `Hilfe der Digitalen Rentenübersicht: 0800 1000 787, digitalerentenuebersicht@drv-bund.de (${a(Q.rueFaq, "Quelle")}).`,
    },
    {
      titel: "Für die Versicherungsjahre: Versicherungsverlauf",
      schritte: [
        `Die Renteninformation nennt keine Versicherungsjahre. Der Versicherungsverlauf listet Ihre Zeiten. Sie bekommen ihn mit der ersten Renteninformation und können ihn jederzeit bei der Rentenversicherung anfordern (${a(Q.drvPost, "Quelle")}).`,
        `Online geht das über die ${a(Q.drvOd, "Online-Services der DRV")}.`,
        "Zählen Sie die Jahre grob zusammen. Für die App reicht eine halbjährliche Genauigkeit. Am Feld „Versicherungsjahre“ hilft eine Schätzhilfe.",
      ],
    },
  ];

  // Zahlen in den Antworten kommen aus params.js, damit sie bei einer Wertänderung nicht still veralten
  const P = root.DP_PARAMS || (typeof require !== "undefined" ? require("./params.js") : null);
  const de = (x, d = 2) => x.toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: d });
  const proz = (x, d = 2) => de(x * 100, d) + " %";
  const euro = (x) => x.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
  const C = root.DP_CALC || (typeof require !== "undefined" ? require("./calc.js") : null);
  const rwNeu = P.rentenwerte[P.rentenwerte.length - 1];
  /**
   * Werte (W) und FAQ für ein Jahr. app.js ruft das mit dem Jahr von „heute“ auf; ohne App (Tests, Rückfall) gilt das Jahr
   * von params.js „stand“. Jahresabhängige Werte nur über calc.js (dieselbe Regel wie in der Rechnung, Entwürfe zählen nie).
   */
  function bauen(jahr) {
    // Freibetrag/Grenze für Versorgungsbezüge: 1/20 der Bezugsgröße des Jahres
    const V = P.versorgung, bg = C.jahresWert(V.bezugsgroessen, jahr);
    const W = {
      fb: euro(C.bezugsgroesse(jahr) / V.anteilBezugsgroesse.wert),
      fbJahr: String(bg.jahr),
      zf: proz(P.zugangsfaktor.proMonatFrueher, 1),
      vblMax: proz(P.versorgung.vblAbschlagHoechstens.wert, 1),
      rw: euro(rwNeu.wert),
      rwAb: `${Number(rwNeu.ab.slice(8))}. ${["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"][Number(rwNeu.ab.slice(5, 7)) - 1]} ${rwNeu.ab.slice(0, 4)}`,
      abschlag48: proz(48 * P.zugangsfaktor.proMonatFrueher, 1),
      kv: proz(P.kv.allgemein.wert, 1),
      pv: proz(P.pv.satz.wert, 1),
      pvOhne: proz(P.pv.satz.wert + C.kinderlosZuschlag(jahr).wert, 1),
      ba: proz(C.besteuerungsanteil(jahr), 1),
      baSchritt: de(P.steuer.besteuerungsanteil.schritt * 100) + " Punkte",
      baVoll: String(P.steuer.besteuerungsanteil.vollAb),
      ea63: P.steuer.ertragsanteil.tabelle[63] + " %",
      ea67: P.steuer.ertragsanteil.tabelle[67] + " %",
      vblJe: proz(P.versorgung.vblAbschlagJeMonat.wert, 1),
    };

    const FAQ = [
      { thema: "Daten besorgen", frage: "Woher kommen die Zahlen, mit denen die App rechnet?", antwort: "Zwei Quellen. <b>Ihre Angaben</b> stammen aus Ihren Unterlagen, vor allem der Renteninformation; sie bleiben auf Ihrem Gerät. <b>Die Rechenwerte</b> (aktueller Rentenwert, Altersgrenzen, Abschläge, Beiträge zur Kranken- und Pflegeversicherung, Steuer) stammen aus Gesetzen und amtlichen Bekanntmachungen: gesetze-im-internet.de, Bundesgesetzblatt, Deutsche Rentenversicherung, Bundesgesundheitsministerium, Bundesregierung. Wo der Gesetzestext eine Regel nicht direkt nennt, belegen Angaben von Krankenkassen (Techniker Krankenkasse, AOK) und die VBL-Satzung den Wert. Jeder Wert steht mit Link unter Hilfe › Rechenwerte und Quellen. Ein automatischer Wächter prüft zweimal pro Woche, ob die Quellen noch dasselbe sagen.", quellen: [Q.s64, Q.drvAnp] },
      { thema: "Daten besorgen", frage: "Woher bekomme ich meine Rentendaten?", antwort: `Am einfachsten aus der Renteninformation, die die Rentenversicherung ab dem 27. Geburtstag jedes Jahr schickt, wenn Sie mindestens fünf Jahre Beitragszeiten haben. Ab 55 ersetzt sie die Renteninformation alle drei Jahre durch eine ausführlichere Rentenauskunft. Online zeigt die Digitale Rentenübersicht dieselben Werte und dazu angebundene Betriebs- und Privatrenten. Anleitung unter „Meine Daten“.`, quellen: [Q.s109, Q.drvPost, Q.rueStart] },
      { thema: "Daten besorgen", frage: "Kann die App meine Daten automatisch abrufen?", antwort: "Nein. Es gibt keine öffentliche Schnittstelle, über die eine App Ihre Rentendaten abrufen darf. Das Rentenübersichtsgesetz regelt den Datenaustausch nur zwischen der Zentralen Stelle und den Vorsorgeeinrichtungen. Der kürzeste Weg ist der CSV-Export der Digitalen Rentenübersicht.", quellen: [Q.rentUeG, Q.rueFaq] },
      { thema: "Daten besorgen", frage: "Was brauche ich für die Digitale Rentenübersicht?", antwort: "Einen Personalausweis mit freigeschalteter Online-Ausweisfunktion (alternativ eID-Karte, eIDAS oder BundID) und Ihre Steuer-ID. Ohne Online-Ausweis ist keine Anmeldung möglich.", quellen: [Q.rueFaq, Q.rueWie] },
      { thema: "Daten besorgen", frage: "Ich habe meine PIN für den Online-Ausweis vergessen. Was nun?", antwort: `Über den ${a(Q.pin, "PIN-Rücksetzbrief")} bekommen Sie kostenfrei eine neue PIN per Post.`, quellen: [Q.rueFaq, Q.pin] },
      { thema: "Daten besorgen", frage: "Wie bekomme ich die CSV-Datei?", antwort: "Nach der Anfrage liegen die Daten nach höchstens 5 Tagen vor. In der Gesamtübersicht ganz nach unten scrollen. Dort gibt es PDF, ZIP und „Gesamtübersicht als CSV-Datei herunterladen“.", quellen: [Q.rueFaq] },
      { thema: "Daten besorgen", frage: "Aktualisiert sich die Rentenübersicht von selbst?", antwort: "Nicht bei jedem Login. Sie können auf der Seite „Meine Anfragen“ eine automatische jährliche Aktualisierung einschalten.", quellen: [Q.rueFaq] },
      { thema: "Daten besorgen", frage: "Welche Zahlen aus der Renteninformation trage ich wo ein?", antwort: "Im Abschnitt „Höhe Ihrer künftigen Regelaltersrente“ stehen zwei Beträge. Der kleinere ist die Rentenanwartschaft aus den bisher gezahlten Beiträgen: in das Feld „Rentenanwartschaft“. Der größere ist die Hochrechnung, wenn Sie bis zur Regelaltersgrenze weiter so einzahlen wie im Durchschnitt der letzten fünf Kalenderjahre: in das Feld „Hochrechnung“. Die „Rente wegen voller Erwerbsminderung“ braucht die App nicht. Ihre Versicherungsjahre stehen nicht in der Renteninformation, sondern im Versicherungsverlauf, den Sie mit der ersten Renteninformation bekommen haben.", quellen: [Q.drvPost] },
      { thema: "Früher in Rente", frage: "Kann ich den Abschlag mit einer Einzahlung ausgleichen?", antwort: "Ja. Ab 50 Jahren können Sie zusätzliche Beiträge einzahlen, die den Abschlag ganz oder teilweise ausgleichen. Dafür müssen Sie die Voraussetzungen für eine vorgezogene Altersrente erfüllen. Zuerst beantragen Sie bei der Rentenversicherung eine Auskunft, wie hoch die Zahlung höchstens sein darf; diese Auskunft verpflichtet Sie zu nichts. Zahlen können Sie einmal oder in Teilbeträgen, bis zur Regelaltersgrenze. Gezahlte Beiträge werden nicht erstattet. Den Betrag rechnet die App nicht aus, weil er von den Rechengrößen des Zahlungsjahres abhängt: Er steht in der Auskunft.", quellen: [Q.drvAusgleich, Q.s187a] },
      { thema: "Früher in Rente", frage: "Darf ich neben einer früheren Altersrente arbeiten?", antwort: "Ja. Seit dem 1. Januar 2023 können Sie unbegrenzt zu Ihrer Altersrente hinzuverdienen, auch zu einer vorgezogenen Altersrente. Die Rente wird deshalb nicht gekürzt. Der Lohn erhöht aber Ihre Steuer; die App rechnet ihn nicht ein. Wenn Sie ihn berücksichtigen möchten, tragen Sie ihn unter „Weitere Einkünfte“ ein.", quellen: [Q.drvHinzu] },
      { thema: "Abzüge und Genauigkeit", frage: "Wie werden Betriebsrenten und die VBL berechnet?", antwort: "Betriebsrenten und die Zusatzversorgung im öffentlichen Dienst (zum Beispiel VBL) sind Versorgungsbezüge. Krankenversicherung: allgemeiner Beitragssatz plus Zusatzbeitrag, voll von Ihnen, aber nur auf den Teil über dem Freibetrag von " + W.fb + " im Monat (" + W.fbJahr + "). Der Freibetrag gilt einmal für alle Verträge zusammen und nur für Pflichtversicherte. Pflegeversicherung: auf den ganzen Betrag, sobald er 1/20 der Bezugsgröße (" + W.fb + ") übersteigt. Steuer: Sie wählen je Vertrag „voll“, „nur Ertragsanteil“ (z. B. " + W.ea63 + " bei Beginn mit 63, " + W.ea67 + " mit 67) oder „teils“. Welcher Teil wie besteuert wird, steht in der Mitteilung Ihres Versorgungsträgers nach § 22 Nr. 5 Satz 7 EStG. Früher in Rente: Die VBL kürzt um " + W.vblJe + " je Monat, für den der Zugangsfaktor der gesetzlichen Rente gemindert ist, höchstens um " + W.vblMax + ". Für andere Verträge tragen Sie die Kürzung aus Ihren Vertragsbedingungen ein.", quellen: [Q.tkVb, Q.tkBav, Q.svbezgrv26, Q.svbezgrv27, Q.vblSatzung, Q.estg22] },
      { thema: "Daten besorgen", frage: "Wo finde ich die Höhe meiner Betriebsrenten und der VBL?", antwort: "Die VBL schickt einen jährlichen Kontoauszug, im Kundenportal „Meine VBL“ ist er jederzeit abrufbar. Alle Verträge zusammen zeigt die Digitale Rentenübersicht: Sie enthält neben der gesetzlichen Rente auch betriebliche und private Ansprüche. Sonst hilft die jährliche Mitteilung Ihrer Pensionskasse oder Direktversicherung.", quellen: [Q.vbl, Q.drvRi] },
      { thema: "Begriffe", frage: "Was bedeutet „Rentenanwartschaft“?", antwort: "Die monatliche Rente, die Sie bekämen, wenn ab heute keine Beiträge mehr gezahlt würden. Es ist ein Bruttobetrag.", quellen: [Q.drvPost] },
      { thema: "Begriffe", frage: "Was bedeutet die Hochrechnung der Regelaltersrente?", antwort: "Die voraussichtliche Rente bei Regelaltersgrenze, wenn Sie weiter so einzahlen wie im Durchschnitt der letzten fünf Kalenderjahre. Auch das ist ein Bruttobetrag, Krankenversicherung, Pflegeversicherung und Steuern gehen noch ab.", quellen: [Q.drvPost] },
      { thema: "Begriffe", frage: "Was sind Entgeltpunkte?", antwort: "Die Rente ist Entgeltpunkte × Zugangsfaktor × Rentenartfaktor × aktueller Rentenwert. Ein Entgeltpunkt ist seit " + W.rwAb + " " + W.rw + " Monatsrente wert. Wer ein Jahr lang genau den Durchschnittsverdienst hat, bekommt einen Punkt.", quellen: [Q.s64, Q.drvAnp] },
      { thema: "Früher in Rente", frage: "Wie viel kostet es, früher in Rente zu gehen?", antwort: "Für jeden Monat vor der Altersgrenze sinkt die Rente um " + W.zf + ", lebenslang. Mit 63 statt 67 sind das 48 Monate, also " + W.abschlag48 + ". Dazu kommen die Entgeltpunkte, die Sie in den fehlenden Jahren nicht mehr sammeln.", quellen: [Q.s77] },
      { thema: "Früher in Rente", frage: "Wann kann ich frühestens in Rente gehen?", antwort: "Ab Jahrgang 1964: mit 35 Versicherungsjahren ab 63 mit Abschlag, mit 45 Jahren ab 65 ohne Abschlag, bei Schwerbehinderung und 35 Jahren ab 62 mit Abschlag oder ab 65 ohne. Ältere Jahrgänge haben Übergangswerte, die App berücksichtigt sie.", quellen: [Q.s36, Q.s38, Q.s37, Q.s50, P.langjaehrig.quelle[1], P.besondersLangjaehrig.quelle[1], P.schwerbehindert.quelle[1]] },
      { thema: "Früher in Rente", frage: "Ab wann wird die Rente gezahlt?", antwort: "Ab dem Kalendermonat, zu dessen Beginn alle Voraussetzungen erfüllt sind, wenn Sie den Antrag bis zum Ende des dritten Kalendermonats danach stellen. Später beantragt, beginnt die Rente erst im Antragsmonat.", quellen: [Q.s99] },
      { thema: "Abzüge und Genauigkeit", frage: "Was geht von der Bruttorente ab?", antwort: "Die Hälfte des Krankenkassenbeitrags (" + W.kv + " plus Zusatzbeitrag), die andere Hälfte zahlt die Rentenversicherung. Die Pflegeversicherung (" + W.pv + ", kinderlos " + W.pvOhne + ") zahlen Rentner allein. Dazu kommt gegebenenfalls Einkommensteuer.", quellen: [Q.bmg, P.kv.allgemein.quelle, P.pv.satz.quelle, C.kinderlosZuschlag(jahr).quelle, Q.sgb11_59] },
      { thema: "Abzüge und Genauigkeit", frage: "Muss ich auf die Rente Steuern zahlen?", antwort: "Ein Teil der Rente ist steuerpflichtig. Bei Rentenbeginn " + jahr + " sind es " + W.ba + ", für jeden späteren Jahrgang " + W.baSchritt + " mehr, ab " + W.baVoll + " 100 %. Der steuerfreie Betrag bleibt danach in Euro fest. Steuer fällt nur an, wenn das zu versteuernde Einkommen über dem Grundfreibetrag liegt.", quellen: [Q.e22, P.steuer.besteuerungsanteil.quelle2, P.steuer.tarife[0].quelle] },
      { thema: "Abzüge und Genauigkeit", frage: "Wie genau ist das Ergebnis?", antwort: "Es ist eine Orientierung mit heutigen Werten. Künftige Rentenerhöhungen, Beitrags- und Steueränderungen sind nicht eingerechnet. <b>Inflation:</b> Alle Beträge sind in heutigen Euro, also mit der Kaufkraft von heute. Bis zum Rentenbeginn steigen meist Preise und Renten; wie stark, weiß heute niemand. Deshalb rechnet die App keine geschätzte Inflation ein. Verbindlich ist nur die Rentenauskunft der Deutschen Rentenversicherung.", quellen: [Q.drvPost] },
    ];
    return { W, FAQ };
  }
  const { W, FAQ } = bauen(Number(P.stand.slice(0, 4)));

  root.DP_FAQ_BAUEN = bauen;
  root.DP_FAQ = FAQ;
  root.DP_WERTE = W;
  root.DP_WEGE = WEGE;
  root.DP_QUELLEN = Q;
  if (typeof module !== "undefined") module.exports = { FAQ, WEGE, Q, W, bauen };
})(typeof globalThis !== "undefined" ? globalThis : this);
