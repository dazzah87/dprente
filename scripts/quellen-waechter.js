#!/usr/bin/env node
/*
 * dpRente Quellen-Wächter: prüft wöchentlich (GitHub Actions), ob jede Quelle in belege.json
 * noch den belegten Wert enthält, und ob neue Rechtsgrundlagen erschienen sind.
 * Er ÄNDERT KEINE WERTE. Bei Abweichungen entsteht ein GitHub-Issue zur menschlichen Prüfung.
 * Aufruf: node scripts/quellen-waechter.js [--jahr 2027] > bericht.md ; Exit-Code 1 bei Funden.
 */
const fs = require("fs"), path = require("path");
const TIMEOUT_MS = 20000; // eine hängende Quelle darf den Lauf nicht blockieren

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", shy: "", ndash: "–", mdash: "—", bdquo: "„", ldquo: "“", rdquo: "”", sect: "§", euro: "€", bull: "•", auml: "ä", ouml: "ö", uuml: "ü", Auml: "Ä", Ouml: "Ö", Uuml: "Ü", szlig: "ß" };
/** HTML → reiner, normalisierter Text (Leerzeichen, Anführungszeichen, Bindestriche vereinheitlicht). */
function text(html) {
  return norm(String(html)
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => (n in ENT ? ENT[n] : m)));
}
function norm(s) {
  return String(s).replace(/[   \s]+/g, " ").replace(/­/g, "").replace(/[„“”"]/g, '"').replace(/[‚‘’']/g, "'").replace(/[–—−-]/g, "-").replace(/[•·]/g, "•").trim().toLowerCase();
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
  return stellen.map((x) => `\n  - Jetzt auf der Seite: „…${x}…“`).join("");
}

async function holen(url, fetchFn) {
  const res = await fetchFn(url, { headers: { "user-agent": "dpRente-Quellenwaechter (+https://github.com/dazzah87/dprente)", accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS) });
  return { status: res.status, body: res.ok ? await res.text() : "" };
}

async function lauf({ belege, jahr, fetchFn = fetch }) {
  const funde = [], hinweise = [];
  const nachUrl = new Map();
  for (const b of belege.werte) {
    // PDF-Quellen kann der Wächter nicht als Text lesen: nur als Hinweis zur Handprüfung melden
    if (b.manuell) { hinweise.push(`Bitte von Hand prüfen (${b.manuell}): **${b.id}** „${b.zitat}“ – ${b.url}`); continue; }
    if (!nachUrl.has(b.url)) nachUrl.set(b.url, []); nachUrl.get(b.url).push(b); }
  for (const [url, liste] of nachUrl) {
    let seite;
    try { seite = await holen(url, fetchFn); } catch (e) { hinweise.push(`Quelle nicht erreichbar: ${url} (${grund(e)})`); continue; }
    if (seite.status !== 200) { funde.push(`Quelle liefert HTTP ${seite.status}: ${url} (betrifft ${liste.map((b) => b.id).join(", ")})`); continue; }
    const t = text(seite.body);
    for (const b of liste) {
      const r = pruefe(b, t);
      if (r === "fehlt") funde.push(`**${b.id}**: Wert „${b.zahlImZitat}“ nicht mehr auf der Seite gefunden. Bisheriges Zitat: „${b.zitat}“ – ${url}`);
      // Kurze Zahlen („35“, „1,0“) stehen fast immer irgendwo auf der Seite: geänderter Wortlaut ist deshalb immer ein Fund.
      else if (r === "zahl") funde.push(`**${b.id}**: Wortlaut geändert, „${b.zahlImZitat}“ steht noch auf der Seite. Bisheriges Zitat: „${b.zitat}“ – ${url}${umfeld(t, b.zahlImZitat)}`);
    }
  }
  // Neue Verordnungen: Rentenwert (jährlich vor dem 1. Juli) und Bezugsgröße (jährlich zum 1. Januar)
  const VERORDNUNGEN = [["rwbestv", "Rentenwertbestimmungsverordnung", "Rentenwert"], ["svbezgrv", "Sozialversicherungs-Rechengrößenverordnung", "Bezugsgröße (und Freibetrag für Betriebsrenten)"]];
  for (const [kurz, name, wert] of VERORDNUNGEN) {
    for (const j of [jahr, jahr + 1]) {
      const url = `https://www.gesetze-im-internet.de/${kurz}_${j}/`;
      if (belege.werte.some((b) => b.url.includes(`${kurz}_${j}`))) continue;
      try {
        const s = await holen(url, fetchFn);
        if (s.status === 200) funde.push(`Neue ${name} ${j} veröffentlicht: ${url} – ${wert} in belege.json und params.js nachtragen.`);
      } catch (e) { hinweise.push(`Prüfung ${name} ${j} nicht möglich (${grund(e)})`); }
    }
  }
  return { funde, hinweise };
}

function bericht({ funde, hinweise }, datum) {
  const z = [`# Quellen-Wächter ${datum}`, ""];
  z.push(funde.length ? "## Bitte prüfen" : "Alle belegten Werte wurden in ihren Quellen gefunden.");
  for (const f of funde) z.push(`- [ ] ${f}`);
  if (hinweise.length) { z.push("", "## Hinweise"); for (const h of hinweise) z.push(`- ${h}`); }
  z.push("", "Vorgehen: Quelle öffnen, neuen Wortlaut in belege.json eintragen, dann params.js anpassen und Tests laufen lassen (siehe CLAUDE.md). Der Wächter ändert selbst keine Werte.");
  return z.join("\n");
}

module.exports = { text, norm, pruefe, grund, umfeld, lauf, bericht };

if (require.main === module) {
  (async () => {
    const belege = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "belege.json"), "utf8"));
    const i = process.argv.indexOf("--jahr");
    const jahr = i > 0 ? Number(process.argv[i + 1]) : new Date().getFullYear();
    const erg = await lauf({ belege, jahr });
    process.stdout.write(bericht(erg, new Date().toISOString().slice(0, 10)) + "\n");
    process.exitCode = erg.funde.length ? 1 : 0;
  })();
}
