<img src="icon.svg" width="88" alt="dpRente Logo">

# dpRente

Gesetzliche Rente auf einen Blick: Brutto und Netto bei Regelaltersgrenze, früherer Rentenbeginn mit Abschlag und entgangenen Entgeltpunkten. Jeder Rechenschritt mit Gesetzesquelle.

**App:** https://dazzah87.github.io/dprente/

## Was die App kann
- Netto und Brutto bei Regelaltersgrenze, mit Kranken- und Pflegeversicherung (gesetzlich oder privat) und Steuer.
- Früher oder später in Rente: ab wann möglich, Abschlag oder Zuschlag, Unterschied im Monat.
- Betriebsrenten, VBL, Riester, Rürup und private Renten mitrechnen.
- Paare: gemeinsames Netto, auf Wunsch mit gemeinsamer Steuererklärung.
- Renteninformation einlesen (PDF oder Foto), Zusammenfassung drucken, Erinnerung in den Kalender.
- Angaben als Datei sichern und wieder laden, auch auf einem anderen Gerät.
- Hinweis, wenn für das laufende Jahr noch ein Wert fehlt (z. B. der neue Steuertarif) und die App deshalb mit dem bisherigen rechnet.

Nicht berechnet werden künftige Rentenerhöhungen, Inflation, freiwillige gesetzliche Krankenversicherung und die Höhe des Solidaritätszuschlags.

## Starten
- iPhone/iPad: Link in Safari öffnen, Teilen → „Zum Home-Bildschirm“. So löscht Safari die Angaben nicht nach 7 Tagen ohne Nutzung. Die App vom Home-Bildschirm startet leer: vorher „Angaben sichern“, dort „Sicherung laden“. Läuft danach offline; das Einlesen erst, wenn es für PDF bzw. Foto einmal mit Internet benutzt wurde.
- Lokal: `python3 -m http.server` in diesem Ordner, dann http://localhost:8000 öffnen. Es gibt keinen Build-Schritt.

## Aufbau
| Datei | Aufgabe |
|---|---|
| `params.js` | alle Rechenwerte, jeder mit Status und Quelle |
| `belege.json` | wörtliches Zitat und Adresse zu jedem Rechenwert |
| `calc.js` | reine Rechenfunktionen, ohne Oberfläche |
| `util.js` | Eingaben prüfen, Zahlen, Datum, CSV |
| `index.html`, `styles.css`, `app/`, `app.js` | Oberfläche; rechnet nichts selbst |
| `einlesen.js`, `vendor/` | Renteninformation einlesen, Bibliotheken selbst gehostet |
| `.claude/skills/impeccable/` | Design-Skill für die Entwicklung mit Claude, nicht Teil der App |
| `faq.js` | Fragen und Antworten, Schritt-für-Schritt-Wege |
| `sw.js`, `version.js` | Offline-Betrieb und Updates |
| `scripts/quellen-waechter.js` | Prüfung der Quellen zweimal pro Woche |
| `tests/` | Rechen-, Beleg-, Sicherheits- und Browser-Tests |

Alle Regeln im Einzelnen (Rechenannahmen, Oberfläche, Versionierung, jährliche Pflege) stehen in [CLAUDE.md](CLAUDE.md) und [.claude/rules/](.claude/rules/).

## Testen
Node.js 20 oder neuer (GitHub Actions nutzt 26).

```sh
# Rechnung, Belege, Sicherheit, Quellen-Wächter
node --test tests/*.test.js

# Browser-Test (iPhone und Desktop, Barrierefreiheit nach WCAG 2.1 AA)
npm install --no-save --no-package-lock playwright@1.66.1 axe-core@4.14.1
npx playwright install chromium
node tests/e2e.js
# iPhone-Teil mit der Safari-Engine (vorher: npx playwright install webkit)
DP_BROWSER=webkit node tests/e2e.js
```

Beide laufen automatisch bei jedem Pull Request und bei jedem Push auf `main`, der Browser-Test in Chromium und mit der Safari-Engine. `calc.js` und `util.js` müssen dabei zu 100 % der Zeilen und mindestens 95 % der Zweige abgedeckt sein.

## Mitmachen
Fehler und Ideen bitte als [Issue](https://github.com/dazzah87/dprente/issues), ohne eigene Rentendaten. Sicherheitslücken nur privat melden, siehe [SECURITY.md](SECURITY.md).

Einen Rechenwert ändern:
1. Quelle öffnen. Ein Suchergebnis reicht nicht.
2. Zitat und Adresse in `belege.json` eintragen.
3. Wert in `params.js` ändern. Entwürfe bekommen den Status `entwurf` und werden nicht verrechnet.
4. Tests laufen lassen. Sie schlagen fehl, wenn Wert und Beleg nicht zusammenpassen.

## Daten
Eingaben aus der Renteninformation der DRV (von Hand oder per „Renteninformation einlesen“: PDF-Text oder Foto mit Texterkennung, beides nur im Browser, Werte erst nach Bestätigung) oder dem CSV-Export der Digitalen Rentenübersicht (rentenuebersicht.de, Login mit Online-Ausweis + Steuer-ID). Gespeichert wird nur im Browser (localStorage), auch die Angaben einer Partnerin oder eines Partners. Zusammenfassung zum Drucken/als PDF und Kalender-Erinnerung (.ics) entstehen auf dem Gerät. Es gibt keinen Server und keine Weitergabe.

## Datenschutz
Keine Server-Seite, keine Cookies, kein Tracking, keine Fremdanbieter. Eingaben bleiben im Browser. Gehostet bei GitHub Pages, das beim Aufruf technische Daten (u. a. IP-Adresse) zu Sicherheitszwecken speichert. Details: [DATENSCHUTZ.md](DATENSCHUTZ.md).

## Entwicklung mit KI
Entwickelt mit Unterstützung von Claude (Anthropic). Wie erfundene Werte ausgeschlossen werden: [KI-HINWEIS.md](KI-HINWEIS.md).

## Sicherheit
Lücken bitte privat melden, siehe [SECURITY.md](SECURITY.md).

- Content-Security-Policy ohne `unsafe-inline`/`unsafe-eval`, kein Inline-Code, keine fremden Hosts (Schrift lokal in `fonts/`, OFL).
- Alle Eingaben und gespeicherten Daten laufen durch `profilPruefen` (nur bekannte Felder, Wertebereiche). CSV mit Größen- und Zeilenlimit.
- Externe Links nur https, mit `noopener noreferrer`. Service Worker cacht nur eigene Dateien.
- Die App teilt sich die Adresse `dazzah87.github.io` mit anderen GitHub-Pages-Seiten des Kontos; deren Skripte könnten gespeicherte Angaben lesen (siehe SECURITY.md).
- `tests/sicherheit.test.js` prüft diese Regeln.

## Aktualität: Quellen-Wächter
`.github/workflows/quellen-waechter.yml` läuft jeden Montag und Donnerstag. Er öffnet jede Quelle aus `belege.json`, prüft, ob die zitierten Sätze noch dort stehen, und sucht nach einer neuen Rentenwertbestimmungsverordnung und Rechengrößenverordnung (Bezugsgröße). Außerdem prüft er die Bibliotheken in `vendor/` (pdf.js, Tesseract.js) und die Testwerkzeuge (Playwright, axe-core) auf neuere Versionen und bekannte Sicherheitslücken. Findet er etwas, öffnet er ein GitHub-Issue. Der Bericht nennt, wie viele Belege wirklich geprüft wurden; stürzt der Wächter ab, scheitert der Lauf. gesetze-im-internet.de ist von GitHub aus oft nicht erreichbar; dann prüft er eine amtliche Zweitquelle (z. B. Rechtsportal der Deutschen Rentenversicherung, Bundesgesundheitsministerium oder Finanzverwaltung NRW). Er ändert **nie** selbst Werte: neue Werte erst mit geöffneter Quelle in `belege.json`, dann in `params.js` eintragen.

Orientierung, keine Rentenauskunft. Verbindlich ist die Rentenauskunft der DRV.

## Lizenz
Code: [MIT](LICENSE). Bibliotheken zum Einlesen in `vendor/` (pdf.js, Tesseract.js, deutsches Sprachmodell): Apache-2.0, siehe [vendor/README.md](vendor/README.md). Design-Skill Impeccable in `.claude/skills/impeccable/` (Copyright 2025 Paul Bakaus): Apache-2.0, siehe [LICENSE](.claude/skills/impeccable/LICENSE) und [NOTICE.md](.claude/skills/impeccable/NOTICE.md). Schrift Hanken Grotesk: SIL Open Font License, siehe [fonts/OFL-LICENSE.txt](fonts/OFL-LICENSE.txt). Gesetzestexte und Zitate in `belege.json` stammen aus den jeweils verlinkten Quellen.
