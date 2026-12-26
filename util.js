/* dpRente – reine Hilfsfunktionen (Zahlen, CSV, Escaping). Ohne DOM, damit testbar. */
(function (root) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /** Deutsche und englische Schreibweise: "1.234,56", "1234,56", "1234.56", "1.250" → Zahl oder "" */
  function zahl(v) {
    let t = String(v ?? "").trim().replace(/euro?|eur|jahre?|[€%\s]/gi, "");
    if (!t) return "";
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
    const n = Number(t);
    return Number.isFinite(n) ? n : "";
  }
  const zahlText = (n) => (n === "" || n == null ? "" : Number(n).toLocaleString("de-DE", { maximumFractionDigits: 2 }));

  /** CSV mit ; oder , als Trenner, Anführungszeichen und "" als Escape. Leere Zeilen entfallen. */
  function csvParse(text) {
    const first = String(text).split(/\r?\n/)[0] || "";
    const d = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ";" : ",";
    const rows = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === d) { row.push(cell); cell = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((c) => c.trim()));
  }

  // ---- Eingaben prüfen: nur bekannte Felder, Typen und plausible Bereiche ----
  const DATUM = /^\d{4}-\d{2}-\d{2}$/;
  const gueltigesDatum = (s) => { if (!DATUM.test(s)) return false; const [y, m, d] = s.split("-").map(Number); const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
  const GRENZEN = {
    ri_anwartschaft: [0, 10000], ri_prognose: [0, 10000], ri_rentenwert: [1, 100], wartezeit_heute: [0, 60],
    kv_zusatz: [0, 10], kirchensteuer: [0, 10], weitere_einkuenfte: [0, 10000000], pkv_beitrag: [0, 5000], ppv_beitrag: [0, 1000],
  };
  const LABEL = { geburtsdatum: "Geburtsdatum", ri_datum: "Datum der Renteninformation", ri_anwartschaft: "Anwartschaft", ri_prognose: "Hochrechnung", ri_rentenwert: "Rentenwert", wartezeit_heute: "Versicherungsjahre", kv_zusatz: "Zusatzbeitrag", kirchensteuer: "Kirchensteuer", weitere_einkuenfte: "weitere Einkünfte", kinder: "Kinder", pkv_beitrag: "Beitrag private Krankenversicherung", ppv_beitrag: "Beitrag private Pflegeversicherung" };

  /**
   * Bereinigt ein Profil (aus Formular oder Speicher). Unbekannte Felder fallen weg.
   * heute: "YYYY-MM-DD". Gibt { profil, fehler[] } zurück; ungültige Felder werden geleert.
   */
  function profilPruefen(roh, heute) {
    const p = {}, fehler = [];
    const r = roh && typeof roh === "object" && !Array.isArray(roh) ? roh : {};
    const hj = Number(String(heute).slice(0, 4));
    for (const f of ["geburtsdatum", "ri_datum"]) {
      const v = typeof r[f] === "string" ? r[f].trim() : "";
      if (!v) { p[f] = ""; continue; }
      const y = Number(v.slice(0, 4));
      const ok = gueltigesDatum(v) && (f === "geburtsdatum" ? y >= 1940 && y <= hj - 15 : y >= 2000 && v <= heute);
      if (!ok) fehler.push(`${LABEL[f]} ist ungültig. Bitte als TT.MM.JJJJ eingeben, zum Beispiel 15.03.1968.`);
      p[f] = ok ? v : "";
    }
    for (const [f, [lo, hi]] of Object.entries(GRENZEN)) {
      const leer = r[f] == null || String(r[f]).trim() === "";
      const v = leer ? "" : typeof r[f] === "number" ? r[f] : zahl(r[f]);
      if (leer) { p[f] = ""; continue; }
      const ok = v !== "" && Number.isFinite(v) && v >= lo && v <= hi;
      if (!ok) fehler.push(`${LABEL[f]} muss zwischen ${lo} und ${hi.toLocaleString("de-DE")} liegen.`);
      p[f] = ok ? v : "";
    }
    // Kinder: Geburtsjahr („1998“) oder Monat und Jahr („03.1998“), getrennt durch Komma, Semikolon oder Leerzeichen
    const kinder = String(r.kinder ?? "").split(/[,;\s]+/).filter(Boolean);
    const kOk = kinder.map((k) => {
      const m = /^(?:(\d{1,2})[./])?(\d{4})$/.exec(k);
      if (!m || +m[2] < 1940 || +m[2] > hj + 1 || (m[1] && (+m[1] < 1 || +m[1] > 12))) return null;
      return m[1] ? `${m[1].padStart(2, "0")}.${m[2]}` : m[2];
    }).filter(Boolean);
    if (kOk.length !== kinder.length) fehler.push("Kinder: bitte das Geburtsjahr (z. B. 1998) oder Monat und Jahr (z. B. 03.1998) angeben.");
    p.kinder = kOk.slice(0, 20).join(", ");
    p.schwerbehindert = r.schwerbehindert === true;
    // Krankenversicherung im Ruhestand: gesetzlich pflichtversichert (KVdR) oder privat
    p.kv_art = r.kv_art === "pkv" ? "pkv" : "gkv";
    if (p.kv_art === "pkv" && p.pkv_beitrag === "") fehler.push("Privat versichert: bitte den Monatsbeitrag Ihrer Krankenversicherung eintragen.");
    // Betriebsrenten / Zusatzversorgung: bis zu 10 Einträge { name, betrag (€ brutto im Monat) }
    const br = Array.isArray(r.betriebsrenten) ? r.betriebsrenten : [];
    if (br.length > 10) fehler.push("Höchstens 10 Betriebsrenten eintragen.");
    p.betriebsrenten = [];
    for (const e of br.slice(0, 10)) {
      if (!e || typeof e !== "object") continue;
      const name = String(e.name ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 60);
      const leer = e.betrag == null || String(e.betrag).trim() === "";
      const v = leer ? "" : typeof e.betrag === "number" ? e.betrag : zahl(e.betrag);
      const art = ["vbl", "riester", "ruerup", "privat"].includes(e.art) ? e.art : "andere";
      const steuer = art !== "vbl" && art !== "andere" ? "voll" : ["voll", "ertrag", "teil"].includes(e.steuer) ? e.steuer : "voll";
      const zw = (x, lo, hi) => { const n = x == null || String(x).trim() === "" ? "" : typeof x === "number" ? x : zahl(x); return n !== "" && Number.isFinite(n) && n >= lo && n <= hi ? n : ""; };
      const anteilVoll = steuer === "teil" ? zw(e.anteilVoll, 0, 100) : "";
      const kuerzung = art !== "vbl" ? zw(e.kuerzung, 0, 2) : "";
      if (steuer === "teil" && anteilVoll === "") fehler.push(`Betriebsrente „${name || "ohne Name"}“: steuerpflichtigen Anteil in Prozent (0 bis 100) angeben.`);
      if (art !== "vbl" && e.kuerzung != null && String(e.kuerzung).trim() !== "" && kuerzung === "") fehler.push(`Betriebsrente „${name || "ohne Name"}“: Kürzung je Monat muss zwischen 0 und 2 % liegen.`);
      const rest = { art, steuer, anteilVoll, kuerzung };
      if (leer) { if (name) p.betriebsrenten.push({ name, betrag: "", ...rest }); continue; }
      if (Number.isFinite(v) && v >= 0 && v <= 20000) p.betriebsrenten.push({ name, betrag: v, ...rest });
      else fehler.push(`Betriebsrente „${name || "ohne Name"}“: Betrag muss zwischen 0 und 20.000 € im Monat liegen.`);
    }
    return { profil: p, fehler };
  }

  /**
   * Schätzhilfe Versicherungsjahre: Jahre seit Beginn der ersten Ausbildung oder Arbeit bis heute, minus Jahre ohne Beiträge.
   * seit: Jahr (z. B. 1987), luecken: Jahre (leer = 0), heute: "YYYY-MM-DD". Ungültig → "".
   */
  function jahreSchaetzen(seit, luecken, heute) {
    const hj = Number(String(heute).slice(0, 4)), s = Number(seit), l = luecken === "" || luecken == null ? 0 : Number(luecken);
    if (!Number.isInteger(s) || s < 1950 || s > hj || !Number.isFinite(l) || l < 0) return "";
    return Math.max(0, hj - s - l);
  }

  /** Externe Links: nur https, öffnen ohne Referrer und ohne Zugriff auf diese Seite. */
  const link = (url, text) => (/^https:\/\//.test(url) ? `<a href="${esc(url)}" rel="noopener noreferrer external">${esc(text).replace(/(§§?) /g, "$1\u00a0")}</a>` : esc(text));

  /**
   * Datum aus Nutzereingabe: „15.03.1968“, „15.3.1968“, „15031968“ oder ISO „1968-03-15“ → ISO.
   * Unvollständig → "" (noch offen). Vollständig, aber kein echtes Datum → Rohtext (wird als Fehler gemeldet).
   */
  /** Eingabehilfe für Datumsfelder: setzt beim Tippen die Punkte („18111987“ → „18.11.1987“).
   *  Wer selbst Punkte an anderer Stelle tippt („1.3.1968“), wird nicht korrigiert. */
  function datumMaske(v) {
    const s = String(v == null ? "" : v).replace(/\.{2,}/g, ".");
    if (!/^[\d.]*$/.test(s) || [...s].some((c, i) => c === "." && i !== 2 && i !== 5)) return s;
    const d = s.replace(/\./g, "").slice(0, 8);
    return d.slice(0, 2) + (d.length >= 2 ? "." : "") + d.slice(2, 4) + (d.length >= 4 ? "." : "") + d.slice(4);
  }

  function datumLesen(s) {
    const t = String(s == null ? "" : s).trim();
    if (!t) return "";
    let m;
    if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t))) return t;
    m = /^(\d{1,2})[.\/ -](\d{1,2})[.\/ -](\d{4})$/.exec(t) || /^(\d{2})(\d{2})(\d{4})$/.exec(t);
    if (!m) return ""; // unvollständig (z. B. während der Eingabe oder zweistelliges Jahr): noch offen
    const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    return gueltigesDatum(iso) ? iso : t;
  }
  /** ISO → „15.03.1968“ für die Anzeige im Formular. */
  const datumText = (iso) => (DATUM.test(String(iso || "")) ? iso.split("-").reverse().join(".") : String(iso || ""));
  const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  /** ISO → „1. April 2035“ */
  const datumLang = (iso) => { const [y, m, d] = String(iso).split("-").map(Number); return `${d}. ${MONATE[m - 1]} ${y}`; };

  // ---- Renteninformation einlesen: Text (aus PDF oder Texterkennung) nach bekannten Stellen durchsuchen ----
  // Liefert nur Vorschläge; die Oberfläche zeigt sie zur Bestätigung. Nichts wird geraten, wenn das Stichwort fehlt.
  // Tausender-Trenner: im PDF-Text nur der Punkt (pdf.js verbindet Textstücke mit Leerzeichen, sonst klebt „Anlage 3 876,54“ zu 3.876,54).
  // Nur bei Texterkennung (Foto, Scan) auch Leerzeichen, geschütztes oder schmales Leerzeichen; nie ein Zeilenumbruch.
  const BETRAG = /(?<![\d.,])(\d{1,3}(?:\.\d{3})+|\d{1,4}),(\d{2})(?!\d)/g;
  const BETRAG_OCR = /(?<![\d.,])(\d{1,3}(?:[. \u00a0\u202f]\d{3})+|\d{1,4}),(\d{2})(?!\d)/g;
  const DATUM_T = /\b(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})\b/g;
  function riLesen(roh, { leerTrenner = false } = {}) {
    const text = String(roh || "").replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").slice(0, 200000);
    const klein = text.toLowerCase();
    const betraege = [];
    for (const m of text.matchAll(leerTrenner ? BETRAG_OCR : BETRAG)) {
      const v = Number(m[1].replace(/[.\s]/g, "") + "." + m[2]);
      if (v > 0 && v < 1000000) betraege.push({ wert: v, pos: m.index });
    }
    const daten = [];
    for (const m of text.matchAll(DATUM_T)) {
      const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
      if (gueltigesDatum(iso)) daten.push({ wert: iso, pos: m.index });
    }
    // erster Betrag nach dem ersten Vorkommen eines Stichworts (innerhalb von 400 Zeichen), Grenzen optional
    const nach = (liste, stichworte, max = 400, filter = () => true) => {
      for (const w of stichworte) {
        const i = klein.indexOf(w);
        if (i < 0) continue;
        const t = liste.find((b) => b.pos > i && b.pos - i <= max && filter(b));
        if (t) return t.wert;
      }
      return "";
    };
    // Erstes Vorkommen des ersten passenden Stichworts
    const stelle = (stichworte, ab = 0) => {
      for (const w of stichworte) { const i = klein.indexOf(w, ab); if (i >= 0) return i; }
      return -1;
    };
    // Kasten der Renteninformation: Erwerbsminderung, Anwartschaft, Hochrechnung. Je nach PDF stehen die Beträge
    // direkt hinter ihrem Text oder gesammelt dahinter. Darum der Reihe nach: jede Beschriftung bekommt den ersten
    // noch nicht vergebenen Betrag dahinter (höchstens 900 Zeichen entfernt).
    const reihe = (beschriftungen, liste, filter, max = 900) => {
      const gefunden = beschriftungen.map((b) => ({ ...b, pos: stelle(b.worte, b.ab || 0) })).filter((b) => b.pos >= 0).sort((a, b) => a.pos - b.pos);
      const vergeben = new Set(), aus = {};
      for (const b of gefunden) {
        const t = liste.find((x) => !vergeben.has(x) && x.pos > b.pos && x.pos - b.pos <= max && filter(x));
        if (t) { vergeben.add(t); aus[b.key] = t.wert; }
      }
      return aus;
    };
    const monatsrente = (b) => b.wert >= 1 && b.wert < 10000;
    const kasten = reihe([
      { key: "em", worte: ["rente wegen voller erwerbsminderung", "voller erwerbsminderung"] },
      { key: "anw", worte: ["bislang erreichte rentenanwartschaft", "bereits erreichte rentenanwartschaft", "erreichte rentenanwartschaft", "rentenanwartschaft"] },
      { key: "hoch", worte: ["sollten bis zum", "im durchschnitt der letzten fünf", "hochrechnung", "höhe ihrer künftigen regelaltersrente", "künftigen regelaltersrente"] },
    ], betraege, monatsrente);
    const datumNach = (re, max) => { const m = re.exec(klein); return m ? (daten.find((d) => d.pos >= m.index && d.pos - m.index <= max) || { wert: "" }).wert : ""; };
    const werte = {
      ri_anwartschaft: kasten.anw ?? "",
      ri_prognose: kasten.hoch ?? "",
      ri_rentenwert: nach(betraege, ["aktuelle rentenwert", "aktuellen rentenwert", "aktueller rentenwert"], 200, (b) => b.wert >= 20 && b.wert < 100),
      geburtsdatum: nach(daten, ["geburtsdatum", "geboren am", "geb."], 60),
      // „Datum 02.06.2026“ im Briefkopf (nicht „Geburtsdatum“), sonst das erste Datum im Text
      ri_datum: datumNach(/(?<![a-zäöüß])datum\b/, 30) || (daten.length ? daten[0].wert : ""),
    };
    // Nur zur Kontrolle (nicht gespeichert): Entgeltpunkte bisher (Zahl mit 4 Nachkommastellen), Rente wegen voller
    // Erwerbsminderung, Beginn der Regelaltersrente laut Brief und die bisher gezahlten Beiträge
    const ep = [];
    for (const m of text.matchAll(/(\d{1,3}),(\d{4})(?!\d)/g)) ep.push({ wert: Number(m[1] + "." + m[2]), pos: m.index });
    const erhalten = stelle(["beiträge erhalten"]);
    const beitr = erhalten < 0 ? {} : reihe([
      { key: "selbst", worte: ["von ihnen"], ab: erhalten },
      { key: "ag", worte: ["von ihrem/n arbeitgeber", "von ihrem arbeitgeber", "von ihren arbeitgeber", "arbeitgeber"], ab: erhalten },
    ], betraege, (b) => b.wert > 0, 600);
    const kontrolle = {
      entgeltpunkte: nach(ep, ["insgesamt entgeltpunkte", "entgeltpunkte in folgender höhe", "entgeltpunkte"], 300, (b) => b.wert > 0 && b.wert < 200),
      erwerbsminderung: kasten.em ?? "",
      beginn: datumNach(/regelaltersrente (?:würde|wird) am/, 40),
      beitragSelbst: beitr.selbst ?? "",
      beitragArbeitgeber: beitr.ag ?? "",
    };
    // Datum des Schreibens: nicht das Geburtsdatum
    if (werte.ri_datum && werte.ri_datum === werte.geburtsdatum) werte.ri_datum = (daten.find((d) => d.wert !== werte.geburtsdatum) || { wert: "" }).wert;
    const hinweise = [];
    if (werte.ri_anwartschaft !== "" && werte.ri_prognose !== "" && werte.ri_anwartschaft > werte.ri_prognose) hinweise.push("Die Rentenanwartschaft ist größer als die Hochrechnung. Bitte beide Beträge prüfen.");
    if (werte.ri_anwartschaft !== "" && werte.ri_anwartschaft === werte.ri_prognose) hinweise.push("Rentenanwartschaft und Hochrechnung sind gleich. Bitte beide Beträge prüfen.");
    if (werte.ri_anwartschaft !== "" && werte.ri_anwartschaft === kontrolle.erwerbsminderung) hinweise.push("Die Rentenanwartschaft ist so hoch wie die Erwerbsminderungsrente. Bitte prüfen.");
    if (!betraege.length) hinweise.push("Im Text wurden keine Eurobeträge gefunden.");
    if (kontrolle.entgeltpunkte !== "" && werte.ri_anwartschaft !== "" && werte.ri_rentenwert !== "" && Math.abs(kontrolle.entgeltpunkte * werte.ri_rentenwert - werte.ri_anwartschaft) > 1) hinweise.push("Entgeltpunkte × aktueller Rentenwert ergibt nicht die Rentenanwartschaft. Bitte die Werte prüfen.");
    return { werte, kontrolle, betraege: [...new Set(betraege.map((b) => b.wert))], daten: [...new Set(daten.map((d) => d.wert))], hinweise };
  }

  /**
   * Pflichtangaben (RULE-040, RULE-043): eine Prüfung für Ergebnis, Assistent und Paare.
   * fehlt: Texte für die Meldung, ids: Felder, die rot markiert werden (gleiche Reihenfolge).
   * vertauscht: Hochrechnung kleiner als Anwartschaft (RULE-038). ok: nichts fehlt und nichts vertauscht.
   * geburtText: Text für ein fehlendes Geburtsdatum (die Oberfläche sagt bei halbem Datum, wie es aussehen soll).
   */
  function pflichtPruefen(p, geburtText = "Geburtsdatum") {
    const fehlt = [], ids = [];
    const f = (id, t) => { fehlt.push(t); ids.push(id); };
    if (!p.geburtsdatum) f("geburtsdatum", geburtText);
    if (!p.ri_datum) f("ri_datum", "Datum der Renteninformation");
    if (p.ri_anwartschaft === "" || !(p.ri_anwartschaft >= 0)) f("ri_anwartschaft", "Rentenanwartschaft");
    if (!(p.ri_prognose > 0)) f("ri_prognose", "Hochrechnung");
    if (p.wartezeit_heute === "") f("wartezeit_heute", "Versicherungsjahre");
    const vertauscht = !ids.length && p.ri_prognose < p.ri_anwartschaft;
    return { fehlt, ids, vertauscht, ok: !ids.length && !vertauscht };
  }

  /**
   * Übergabe von Werten an das Formular (Renteninformation einlesen, CSV, Schätzhilfe Versicherungsjahre):
   * nur diese Felder, nur nicht leere Texte, ohne Leerzeichen am Rand. Ergebnis: [[Feld-id, Text], …].
   */
  const UEBERNAHME = ["geburtsdatum", "ri_datum", "ri_anwartschaft", "ri_prognose", "ri_rentenwert", "wartezeit_heute"];
  function uebernahmeFelder(werte) {
    return Object.entries(werte || {}).filter(([id, t]) => UEBERNAHME.includes(id) && t != null && String(t).trim() !== "").map(([id, t]) => [id, String(t).trim()]);
  }

  /**
   * Nach „Jetzt aktualisieren“ (Adresse ?aktualisiert=N): was ist zu tun? Nur wenn der Knopf in diesem Tab
   * die Marke N gesetzt hat (marke), werden Service Worker und App-Cache verworfen (hart); ein fremder Link
   * säubert nur die Adresse. nichts | hart | hinweis (Update hat nicht geklappt) | aufraeumen
   */
  function nachUpdate(suche, marke, nummer) {
    const q = new URLSearchParams(suche), ziel = Number(q.get("aktualisiert"));
    if (!ziel) return "nichts";
    if (marke !== String(ziel)) return "aufraeumen";
    if (nummer < ziel && !q.has("hart")) return "hart";
    return nummer < ziel ? "hinweis" : "aufraeumen";
  }

  // ---- Sicherung als Datei: dieselben Profile wie im Browser-Speicher, gelesen nur durch profilPruefen() ----
  const SICHERUNG_FORMAT = 1;
  /** Text der Sicherungsdatei. personen: [Sie, Partner/in oder null], heute: "YYYY-MM-DD". */
  const sicherungText = (personen, verheiratet, heute) => JSON.stringify({ app: "dpRente", format: SICHERUNG_FORMAT, erstellt: heute, personen: personen.filter(Boolean), verheiratet: !!verheiratet }, null, 2) + "\n";
  /** Sicherungsdatei lesen: { personen: [Sie, Partner/in|null], verheiratet, erstellt, hinweise[] } oder { fehler }. */
  function sicherungLesen(text, heute) {
    let s;
    try { s = JSON.parse(text); } catch { s = null; }
    if (!s || s.app !== "dpRente" || !Array.isArray(s.personen) || !s.personen.length) return { fehler: "Das ist keine Sicherung von dpRente. Bitte die Datei „dprente-sicherung-….json“ wählen." };
    const defekt = { fehler: "Diese Sicherung ist beschädigt oder leer. Bitte eine andere Datei wählen." };
    if (typeof s.format === "number" && s.format > SICHERUNG_FORMAT) return { fehler: "Diese Sicherung stammt aus einer neueren Version. Bitte dpRente zuerst unter „Hilfe“ aktualisieren." };
    if (s.format !== SICHERUNG_FORMAT) return defekt;
    const gelesen = s.personen.slice(0, 2).map((p) => profilPruefen(p, heute));
    // Ohne eine einzige Angabe würde das Laden nur alles löschen
    const leer = JSON.stringify(profilPruefen({}, heute).profil);
    if (gelesen.every((g) => !g.fehler.length && JSON.stringify(g.profil) === leer)) return defekt;
    return {
      personen: [gelesen[0].profil, gelesen[1] ? gelesen[1].profil : null],
      verheiratet: !!gelesen[1] && s.verheiratet === true,
      erstellt: gueltigesDatum(String(s.erstellt)) ? s.erstellt : "",
      hinweise: gelesen.flatMap((g) => g.fehler),
    };
  }
  /** Safari, das Angaben nach 7 Tagen ohne Nutzung löscht: "ios" (iPhone, iPad), "mac" oder "" (anderer Browser oder vom Home-Bildschirm geöffnet).
   *  Das iPad meldet sich als Mac, hat aber einen Touchscreen. */
  function safariArt(kennung, touchpunkte, eigenstaendig) {
    if (eigenstaendig || !/Version\/[\d.]+.* Safari\//.test(kennung) || /Android|Chrom|CriOS|FxiOS|Edg|OPR|OPT/.test(kennung)) return "";
    return /iPhone|iPad|iPod/.test(kennung) || touchpunkte > 1 ? "ios" : /Macintosh/.test(kennung) ? "mac" : "";
  }

  const api = { sicherungText, sicherungLesen, safariArt, esc, pflichtPruefen, uebernahmeFelder, nachUpdate, zahl, zahlText, csvParse, profilPruefen, jahreSchaetzen, gueltigesDatum, link, datumLesen, datumText, datumLang, datumMaske, riLesen };
  root.DP_UTIL = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
