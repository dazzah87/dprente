# dpRente

Gesetzliche Rente auf einen Blick: Brutto und Netto bei Regelaltersgrenze, früherer Rentenbeginn mit Abschlag und entgangenen Entgeltpunkten. Jeder Rechenschritt mit Gesetzesquelle.

**App:** https://dazzah87.github.io/dprente/

## Starten
- iPhone/iPad: Link in Safari öffnen, Teilen → „Zum Home-Bildschirm“. Läuft danach offline.
- Lokal: `python3 -m http.server` in diesem Ordner, dann http://localhost:8000 öffnen.
- Tests: `node --test --experimental-test-coverage tests/*.test.js` und `node tests/e2e.js` (Browser). Laufen bei jedem Push automatisch (GitHub Actions).

## Daten
Eingaben aus der Renteninformation der DRV oder dem CSV-Export der Digitalen Rentenübersicht (rentenuebersicht.de, Login mit Online-Ausweis + Steuer-ID). Gespeichert wird nur im Browser (localStorage). Es gibt keinen Server und keine Weitergabe.

## Sicherheit
- Content-Security-Policy ohne `unsafe-inline`/`unsafe-eval`, kein Inline-Code, keine fremden Hosts (Schrift lokal in `fonts/`, OFL).
- Alle Eingaben und gespeicherten Daten laufen durch `profilPruefen` (nur bekannte Felder, Wertebereiche). CSV mit Größen- und Zeilenlimit.
- Externe Links nur https, mit `noopener noreferrer`. Service Worker cacht nur eigene Dateien.
- `tests/sicherheit.test.js` prüft diese Regeln.

## Aktualität: Quellen-Wächter
`.github/workflows/quellen-waechter.yml` läuft jeden Montag. Er öffnet jede Quelle aus `belege.json`, prüft, ob die zitierten Sätze noch dort stehen, und sucht nach einer neuen Rentenwertbestimmungsverordnung. Findet er etwas, öffnet er ein GitHub-Issue. Er ändert **nie** selbst Werte: neue Werte erst mit geöffneter Quelle in `belege.json`, dann in `params.js` eintragen.

Orientierung, keine Rentenauskunft. Verbindlich ist die Rentenauskunft der DRV.
