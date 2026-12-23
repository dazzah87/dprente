<img src="icon.svg" width="88" alt="dpRente Logo">

# dpRente

Gesetzliche Rente auf einen Blick: Brutto und Netto bei Regelaltersgrenze, früherer Rentenbeginn mit Abschlag und entgangenen Entgeltpunkten. Jeder Rechenschritt mit Gesetzesquelle.

**App:** https://dazzah87.github.io/dprente/

## Starten
- iPhone/iPad: Link in Safari öffnen, Teilen → „Zum Home-Bildschirm“. Läuft danach offline.
- Lokal: `python3 -m http.server` in diesem Ordner, dann http://localhost:8000 öffnen.
- Tests: `node --test --experimental-test-coverage tests/*.test.js` und `node tests/e2e.js` (Browser). Beide laufen bei jedem Push automatisch (GitHub Actions, Browser-Test mit Chromium und Barrierefreiheits-Prüfung mit axe-core für WCAG 2.1 AA, hell und dunkel). Lokal braucht der Browser-Test `playwright` und `axe-core`. Die Actions sind auf Commit-SHAs festgelegt.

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
`.github/workflows/quellen-waechter.yml` läuft jeden Montag. Er öffnet jede Quelle aus `belege.json`, prüft, ob die zitierten Sätze noch dort stehen, und sucht nach einer neuen Rentenwertbestimmungsverordnung und Rechengrößenverordnung (Bezugsgröße). Außerdem prüft er die Bibliotheken in `vendor/` (pdf.js, Tesseract.js) auf neuere Versionen und bekannte Sicherheitslücken. Findet er etwas, öffnet er ein GitHub-Issue. Der Bericht nennt, wie viele Belege wirklich geprüft wurden; stürzt der Wächter ab, scheitert der Lauf. gesetze-im-internet.de ist von GitHub aus oft nicht erreichbar; dann prüft er eine amtliche Zweitquelle (Rechtsportal der Deutschen Rentenversicherung oder Bundesgesundheitsministerium). Für die Freigrenzen des Solidaritätszuschlags gibt es keine, sie werden dann nicht geprüft. Er ändert **nie** selbst Werte: neue Werte erst mit geöffneter Quelle in `belege.json`, dann in `params.js` eintragen.

Orientierung, keine Rentenauskunft. Verbindlich ist die Rentenauskunft der DRV.

## Lizenz
Code: [MIT](LICENSE). Bibliotheken zum Einlesen in `vendor/` (pdf.js, Tesseract.js, deutsches Sprachmodell): Apache-2.0, siehe [vendor/README.md](vendor/README.md). Schrift Hanken Grotesk: SIL Open Font License, siehe [fonts/OFL-LICENSE.txt](fonts/OFL-LICENSE.txt). Gesetzestexte und Zitate in `belege.json` stammen aus den jeweils verlinkten amtlichen Quellen.
