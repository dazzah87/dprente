#!/usr/bin/env node
/*
 * dpRente Quellen-Wächter: prüft zweimal pro Woche (GitHub Actions), ob jede Quelle in belege.json
 * noch den belegten Wert enthält, und ob neue Rechtsgrundlagen erschienen sind.
 * Er ÄNDERT KEINE WERTE. Bei Abweichungen entsteht ein GitHub-Issue zur menschlichen Prüfung.
 * Aufruf: node scripts/quellen-waechter.js [--jahr 2027] [--stand waechter-stand.json] > bericht.md ; Exit-Code 0 ohne Fund, 10 bei Funden,
 * jeder andere Code (Node meldet 1) heißt Absturz: der Workflow scheitert dann, statt ein Issue anzulegen.
 * --stand: Datei mit der Zahl der Läufe in Folge, in denen ein Host keine brauchbare Antwort gab (keine
 * Verbindung, HTTP-Fehler, unlesbar; wird gelesen und fortgeschrieben). Ab GRENZE_AUSFAELLE Läufen in Folge wird der Ausfall ein Fund statt eines Hinweises.
 * Zweitquelle: Ist eine Seite nicht erreichbar, prüft er den Beleg an der Stelle in „zweit“ (belege.json: url, bei anderem Wortlaut
 * auch zitat und zahlImZitat). Führt die Seite Rechtsstände (rvRecht der DRV), ist ein neuerer, schon geltender Rechtsstand ein Fund.
 * Außerdem: Bibliotheken in vendor/ (Tabelle in vendor/README.md) gegen die npm-Registry (neuere Version) und die
 * GitHub Advisory Database (bekannte Sicherheitslücke in der eingebauten Version) prüfen. Auch hier: nur melden.
 * Dasselbe für die Testwerkzeuge aus .github/workflows/tests.yml; dort ist eine neuere Version nur ein Hinweis, kein Fund.
 */
const fs = require("fs"), path = require("path");
const TIMEOUT_MS = 20000; // eine hängende Quelle darf den Lauf nicht blockieren
const GRENZE_AUSFAELLE = 3; // zwei Läufe je Woche: rund anderthalb Wochen in Folge nicht erreichbar = Fund
const EXIT_FUND = 10; // nicht 1: damit beendet sich Node auch bei einem Absturz

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", shy: "", ndash: "–", mdash: "—", bdquo: "„", ldquo: "“", rdquo: "”", sect: "§", euro: "€", bull: "•", auml: "ä", ouml: "ö", uuml: "ü", Auml: "Ä", Ouml: "Ö", Uuml: "Ü", szlig: "ß" };
/** Zeichen zur Nummer; ungültige Nummern (fremde Seite) ergeben das Ersatzzeichen statt eines Absturzes. */
function zeichen(n) { return n <= 0x10ffff ? String.fromCodePoint(n) : "\ufffd"; }
/** HTML → reiner, normalisierter Text (Leerzeichen, Anführungszeichen, Bindestriche vereinheitlicht). */
function text(html) {
  return norm(String(html)
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => zeichen(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => zeichen(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => (n in ENT ? ENT[n] : m)));
}
function norm(s) {
  return String(s).normalize("NFC").replace(/[   \s]+/g, " ").replace(/­/g, "").replace(/[„“”"]/g, '"').replace(/[‚‘’']/g, "'").replace(/[–—−-]/g, "-").replace(/[•·]/g, "•").trim().toLowerCase();
}

/** Prüft einen Beleg gegen den Seitentext. ok | zahl (nur die Zahl gefunden) | fehlt */
function pruefe(beleg, seitentext) {
  const z = norm(beleg.zitat);
  if (seitentext.includes(z)) return "ok";
  // Inline-Tags (<abbr>, <strong>, Links) erzeugen beim Entfernen zusätzliche Leerzeichen: ohne Leerzeichen vergleichen
  const kompakt = (s) => s.replace(/ /g, "");
  if (kompakt(seitentext).includes(kompakt(z))) return "ok";
  // Tabellenzeilen sind als „Zelle | Zelle | Zelle“ zitiert: Zellen müssen in dieser Reihenfolge direkt nacheinander stehen
  if (z.includes(" | ") && seitentext.includes(z.split(" | ").join(" "))) return "ok";
  if (seitentext.includes(norm(beleg.zahlImZitat))) return "zahl";
  return "fehlt";
}

/** Fehlertext mit Ursache (Node-fetch meldet nur „fetch failed“, der Grund steht in e.cause). */
function grund(e) {
  const c = e && e.cause;
  return [e && e.message, c && (c.code || c.message)].filter(Boolean).join(": ");
}

/** Bis zu zwei Textstellen um die Zahl, damit der neue Wortlaut im Issue steht (Kleinschreibung wie im Seitentext). */
function umfeld(seitentext, zahl, breite = 120) {
  const z = norm(zahl), stellen = [];
  for (let i = seitentext.indexOf(z); i >= 0 && stellen.length < 2; i = seitentext.indexOf(z, i + z.length)) {
    stellen.push(seitentext.slice(Math.max(0, i - breite), i + z.length + breite).replace(/[`|]/g, " "));
  }
  // Als Code-Abschnitt: fremder Seitentext wird im Issue nicht als Markdown gedeutet (keine @-Erwähnungen, Links, Bilder)
  return stellen.map((x) => `\n  - Jetzt auf der Seite: \`…${x}…\``).join("");
}

async function holen(url, fetchFn, accept = "text/html", token = "") {
  const headers = { "user-agent": "dpRente-Quellenwaechter (+https://github.com/dazzah87/dprente)", accept };
  // Token nur für api.github.com (Ratenlimit geteilter Runner-Adressen), nie an andere Hosts
  if (token && host(url) === "api.github.com") headers.authorization = `Bearer ${token}`;
  const res = await fetchFn(url, { headers, redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS) });
  return { status: res.status, body: res.ok ? await res.text() : "", ziel: res.url || url };
}

/** Pakete aus der Tabelle in vendor/README.md: [{ ordner, paket, version }]. */
function vendorPakete(readme) {
  return [...String(readme).matchAll(/^\| `([^`]+)\/` \| (\S+)[^|]* \| ([0-9][0-9A-Za-z.+-]*) \|/gm)].map((m) => ({ ordner: m[1], paket: m[2], version: m[3] }));
}

/** Testwerkzeuge mit fester Version aus tests.yml („npm install … paket@x.y.z“): [{ paket, version, werkzeug: true }]. */
function testWerkzeuge(yml) {
  const zeile = (String(yml).match(/npm install [^\n&]*/) || [""])[0];
  return [...zeile.matchAll(/ (\S+)@(\d+\.\d+\.\d+)/g)].map((m) => ({ paket: m[1], version: m[2], werkzeug: true }));
}

/** Vergleicht zwei Versionen x.y.z numerisch (Vorabversionen wie 7.0.0-beta zählen als älter). */
function neuer(a, b) {
  const teile = (v) => String(v).split(/[-+]/)[0].split(".").map((n) => Number(n) || 0);
  const x = teile(a), y = teile(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); }
  return !String(a).includes("-") && String(b).includes("-");
}

/** Fremder Text (Titel einer Sicherheitsmeldung) als Code, ohne Backticks und Zeilenumbrüche. */
function code(s) { return "`" + String(s).replace(/[`\r\n|]/g, " ").slice(0, 160) + "`"; }

/** Bibliotheken in vendor/ und Testwerkzeuge: neuere Version auf npm, bekannte Sicherheitslücken der eingebauten Version. */
async function vendorPruefen(pakete, fetchFn, funde, hinweise, merke, token) {
  for (const { ordner, paket, version, werkzeug } of pakete) {
    const ort = werkzeug ? "Testwerkzeug, .github/workflows/tests.yml" : `vendor/${ordner}/`;
    const npm = `https://registry.npmjs.org/${paket}/latest`;
    try {
      const s = await holen(npm, fetchFn, "application/json");
      if (s.status !== 200) { hinweise.push(`npm-Registry liefert HTTP ${s.status} für ${paket}`); merke(npm, false, `HTTP ${s.status}`); }
      else {
        const neu = JSON.parse(s.body).version;
        merke(npm, true);
        // Testwerkzeuge erscheinen oft neu und laufen nie beim Nutzer: kein Issue allein wegen einer neuen Version
        if (typeof neu === "string" && neuer(neu, version)) (werkzeug ? hinweise : funde).push(`Neue Version von **${paket}** (${ort}): ${code(neu)}, eingebaut ist ${version}. Änderungen und Sicherheitshinweise lesen, dann ${werkzeug ? "in tests.yml, README.md und CLAUDE.md" : "nach vendor/README.md"} aktualisieren – https://www.npmjs.com/package/${paket}`);
      }
    } catch (e) { hinweise.push(`Version von ${paket} nicht prüfbar (${grund(e)})`); merke(npm, false, grund(e)); }
    const gh = `https://api.github.com/advisories?ecosystem=npm&affects=${encodeURIComponent(`${paket}@${version}`)}&per_page=100`;
    try {
      const s = await holen(gh, fetchFn, "application/vnd.github+json", token);
      if (s.status !== 200) { hinweise.push(`GitHub Advisory Database liefert HTTP ${s.status} für ${paket}`); merke(gh, false, `HTTP ${s.status}`); continue; }
      const meldungen = JSON.parse(s.body);
      merke(gh, true);
      for (const a of meldungen) {
        if (!a || a.withdrawn_at) continue;
        const id = /^GHSA(-[0-9a-z]{4}){3}$/.test(a.ghsa_id) ? a.ghsa_id : "unbekannt";
        funde.push(`Sicherheitslücke in **${paket} ${version}** (${ort}): ${id}, Schweregrad ${code(a.severity)}: ${code(a.summary)} – https://github.com/advisories/${id}`);
      }
    } catch (e) { hinweise.push(`Sicherheitsmeldungen zu ${paket} nicht prüfbar (${grund(e)})`); merke(gh, false, grund(e)); }
  }
}

function host(url) { try { return new URL(url).host; } catch { return url; } }

/** rvRecht: „TT.MM.JJJJ“ des neuesten geltenden Rechtsstands, wenn er jünger ist als der gezeigte, sonst "". */
function neuerRechtsstand(seitentext, heute) {
  const iso = (d) => d.split(".").reverse().join("-");
  const gezeigt = seitentext.match(/inkrafttreten (\d\d\.\d\d\.\d{4})/), liste = seitentext.match(/rechtsstände ab ((?:\d\d\.\d\d\.\d{4} ?)+)/);
  if (!gezeigt || !liste) return "";
  return liste[1].trim().split(" ").filter((d) => iso(d) <= heute && iso(d) > iso(gezeigt[1])).sort((a, b) => (iso(a) < iso(b) ? 1 : -1))[0] || "";
}

async function lauf({ belege, jahr, heute = new Date().toISOString().slice(0, 10), fetchFn = fetch, vorher = {}, vendor = [], token = "" }) {
  const funde = [], hinweise = [];
  // je Host: ob in diesem Lauf mindestens ein Abruf eine brauchbare Antwort bekam, und welche Abrufe scheiterten
  const erreicht = new Map(), gescheitert = new Map();
  const merke = (url, ok, grundText) => {
    const h = host(url);
    if (ok) erreicht.set(h, true);
    else { if (!gescheitert.has(h)) gescheitert.set(h, []); gescheitert.get(h).push(`${url} (${grundText})`); }
  };
  const seitenGeprueft = new Set(), ohneErsatz = new Set(), ersetzt = new Set();
  const nachUrl = new Map(), nachZweitUrl = new Map(), ungeprueft = new Map();
  const dazu = (karte, schluessel, b) => { if (!karte.has(schluessel)) karte.set(schluessel, []); karte.get(schluessel).push(b); };
  const umfang = { gesamt: belege.werte.length, geprueft: 0, manuell: belege.werte.filter((b) => b.manuell && !b.zweit).length, zweit: 0 };
  for (const b of belege.werte) {
    // PDF-Quellen kann der Wächter nicht als Text lesen: Zweitquelle nehmen, sonst als Hinweis zur Handprüfung melden
    if (b.manuell && b.zweit) { dazu(nachZweitUrl, b.zweit.url, { ...b, ...b.zweit }); continue; }
    if (b.manuell) { hinweise.push(`Bitte von Hand prüfen (${b.manuell}): **${b.id}** „${b.zitat}“ – ${b.url}`); continue; }
    dazu(nachUrl, b.url, b);
  }
  const pruefeSeite = async (url, liste, zweit) => {
    let seite;
    try { seite = await holen(url, fetchFn); merke(url, true); } catch (e) {
      hinweise.push(`${zweit ? "Zweitquelle" : "Quelle"} nicht erreichbar: ${url} (${grund(e)})`); merke(url, false, grund(e));
      for (const b of liste) {
        if (!zweit && b.zweit) { dazu(nachZweitUrl, b.zweit.url, { ...b, ...b.zweit, erst: host(url) }); ersetzt.add(host(url)); continue; }
        dazu(ungeprueft, host(url), b.id);
        // auch die Zweitquelle fiel aus: der Host der ersten Quelle ist damit nicht abgedeckt
        if (b.erst && b.erst !== host(url)) dazu(ungeprueft, b.erst, b.id);
      }
      return;
    }
    // Weiterleitung auf einen anderen Host: Inhalt nicht als Quelle werten, sondern melden
    if (host(seite.ziel) !== host(url)) { funde.push(`Quelle leitet auf einen anderen Host um: ${url} → ${host(seite.ziel)} (betrifft ${liste.map((b) => b.id).join(", ")})`); return; }
    if (seite.status !== 200) { funde.push(`Quelle liefert HTTP ${seite.status}: ${url} (betrifft ${liste.map((b) => b.id).join(", ")})`); return; }
    const t = text(seite.body);
    umfang.geprueft += liste.length;
    seitenGeprueft.add(url);
    if (zweit) umfang.zweit += liste.length;
    const neu = neuerRechtsstand(t, heute);
    if (neu) funde.push(`Neuer Rechtsstand ab ${neu}, gezeigt wird ein älterer: ${url} (betrifft ${liste.map((x) => x.id).join(", ")}). Neue Fassung öffnen, Werte vergleichen und die Adresse in belege.json nachziehen.`);
    for (const b of liste) {
      const r = pruefe(b, t);
      if (r === "fehlt") funde.push(`**${b.id}**: Wert „${b.zahlImZitat}“ nicht mehr auf der Seite gefunden. Bisheriges Zitat: „${b.zitat}“ – ${url}`);
      // Kurze Zahlen („35“, „1,0“) stehen fast immer irgendwo auf der Seite: geänderter Wortlaut ist deshalb immer ein Fund.
      else if (r === "zahl") funde.push(`**${b.id}**: Wortlaut geändert, „${b.zahlImZitat}“ steht noch auf der Seite. Bisheriges Zitat: „${b.zitat}“ – ${url}${umfeld(t, b.zahlImZitat)}`);
    }
  };
  for (const [url, liste] of nachUrl) await pruefeSeite(url, liste, false);
  for (const [url, liste] of nachZweitUrl) await pruefeSeite(url, liste, true);
  // Neue Verordnungen: Rentenwert (jährlich vor dem 1. Juli) und Bezugsgröße (jährlich zum 1. Januar)
  // Vierter Eintrag: Wertetabelle der rvRecht. Ihr Zitat beginnt mit der Kopfzeile, eine neue Zeile für ein neues Jahr fällt also dort auf.
  const TABELLEN = "https://rvrecht.deutsche-rentenversicherung.de/SharedDocs/rvRecht/07_AktuelleWerte/A-C/";
  const VERORDNUNGEN = [["rwbestv", "Rentenwertbestimmungsverordnung", "Rentenwert", `${TABELLEN}awert_aktrtwt.html`], ["svbezgrv", "Sozialversicherungs-Rechengrößenverordnung", "Bezugsgröße (und Freibetrag für Betriebsrenten)", `${TABELLEN}awert_bzgr.html`]];
  for (const [kurz, name, wert, tabelle] of VERORDNUNGEN) {
    for (const j of [jahr, jahr + 1]) {
      const url = `https://www.gesetze-im-internet.de/${kurz}_${j}/`;
      if (belege.werte.some((b) => b.url.includes(`${kurz}_${j}`))) continue;
      const ausfall = (grundText) => { hinweise.push(`Prüfung ${name} ${j} nicht möglich (${grundText})`); merke(url, false, grundText); if (!seitenGeprueft.has(tabelle)) ohneErsatz.add(host(url)); };
      try {
        const s = await holen(url, fetchFn);
        // 404 = noch nicht erschienen; alles andere sagt nichts darüber aus und zählt als Ausfall
        if (s.status !== 200 && s.status !== 404) { ausfall(`HTTP ${s.status}`); continue; }
        merke(url, true);
        if (s.status === 200) funde.push(`Neue ${name} ${j} veröffentlicht: ${url} – ${wert} in belege.json und params.js nachtragen.`);
      } catch (e) { ausfall(grund(e)); }
    }
  }
  await vendorPruefen(vendor, fetchFn, funde, hinweise, merke, token);
  // Wiederholte Ausfälle: ein Host, der Lauf für Lauf gar nicht antwortet, verdeckt geänderte Werte und neue Verordnungen
  const stand = {};
  for (const [h, liste] of gescheitert) {
    if (erreicht.has(h)) continue;
    stand[h] = (Number(vorher[h]) || 0) + 1;
    // Host mit Belegen oder Verordnungen, für die Zweitquellen in diesem Lauf alles abgedeckt haben: kein Handlungsbedarf
    const abgedeckt = !ungeprueft.has(h) && !ohneErsatz.has(h) && ersetzt.has(h);
    if (stand[h] >= GRENZE_AUSFAELLE && abgedeckt) hinweise.push(`${h} ist wiederholt nicht erreichbar, aber alle Belege und neuen Verordnungen dort wurden über Zweitquellen geprüft.`);
    else if (stand[h] >= GRENZE_AUSFAELLE) {
      // feste Zahl statt Zähler: sonst sieht jeder Lauf wie ein neuer Befund aus und das Issue bekommt jede Woche einen Kommentar
      const ohne = ungeprueft.has(h) ? ` Ohne Prüfung: ${ungeprueft.get(h).join(", ")}.` : "";
      funde.push(`**${h}** ist seit ${GRENZE_AUSFAELLE} Läufen in Folge nicht erreichbar (oder länger).${ohne} Änderungen und neue Verordnungen dort werden nicht erkannt: bitte von Hand prüfen. Zuletzt: ${liste.join("; ")}`);
    }
  }
  return { funde, hinweise, stand, umfang };
}

function bericht({ funde, hinweise, umfang = { gesamt: 0, geprueft: 0, manuell: 0, zweit: 0 } }, datum) {
  const { gesamt, geprueft, manuell, zweit } = umfang, offen = gesamt - geprueft - manuell;
  const z = [`# Quellen-Wächter ${datum}`, "", `Geprüft: ${geprueft} von ${gesamt} Belegen, ${offen} nicht prüfbar, ${manuell} nur von Hand.${zweit ? ` Über eine Zweitquelle geprüft: ${zweit}.` : ""}`, ""];
  if (funde.length) z.push("## Bitte prüfen");
  else if (offen) z.push("Keine Abweichung gefunden, aber die Prüfung ist unvollständig (siehe Hinweise).");
  else z.push("Alle belegten Werte, die sich automatisch prüfen lassen, wurden in ihren Quellen gefunden.");
  for (const f of funde) z.push(`- [ ] ${f}`);
  if (hinweise.length) { z.push("", "## Hinweise"); for (const h of hinweise) z.push(`- ${h}`); }
  z.push("", "Vorgehen bei Rechenwerten: Quelle öffnen, neuen Wortlaut in belege.json eintragen, dann params.js anpassen und Tests laufen lassen (siehe CLAUDE.md). Bei Bibliotheken: Hinweise des Projekts lesen, Dateien nach vendor/README.md ersetzen, Prüfsummen und Cache-Namen in sw.js nachziehen. Der Wächter ändert selbst nichts.");
  return z.join("\n");
}

module.exports = { text, norm, pruefe, grund, umfeld, vendorPakete, testWerkzeuge, neuer, lauf, bericht, GRENZE_AUSFAELLE };

if (require.main === module) {
  (async () => {
    const belege = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "belege.json"), "utf8"));
    const i = process.argv.indexOf("--jahr");
    const jahr = i > 0 ? Number(process.argv[i + 1]) : new Date().getFullYear();
    const k = process.argv.indexOf("--stand");
    const standDatei = k > 0 ? process.argv[k + 1] : null;
    let vorher = {};
    if (standDatei && fs.existsSync(standDatei)) { try { vorher = JSON.parse(fs.readFileSync(standDatei, "utf8")); } catch { vorher = {}; } }
    const lesen = (...teile) => fs.readFileSync(path.join(__dirname, "..", ...teile), "utf8");
    const vendor = [...vendorPakete(lesen("vendor", "README.md")), ...testWerkzeuge(lesen(".github", "workflows", "tests.yml"))];
    const erg = await lauf({ belege, jahr, vorher, vendor, token: process.env.GITHUB_TOKEN || "" });
    if (standDatei) fs.writeFileSync(standDatei, JSON.stringify(erg.stand) + "\n");
    process.stdout.write(bericht(erg, new Date().toISOString().slice(0, 10)) + "\n");
    process.exitCode = erg.funde.length ? EXIT_FUND : 0;
  })();
}
