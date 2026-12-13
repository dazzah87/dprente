# dpRente

Gesetzliche Rente auf einen Blick: Brutto und Netto bei Regelaltersgrenze, früherer Rentenbeginn mit Abschlag und entgangenen Entgeltpunkten. Jeder Rechenschritt mit Gesetzesquelle.

## Starten
- Lokal: `python3 -m http.server` in diesem Ordner, dann http://localhost:8000 öffnen.
- iPhone/iPad: auf einem HTTPS-Webspace ablegen (z. B. GitHub Pages), in Safari öffnen, Teilen → „Zum Home-Bildschirm“. Läuft dann offline.
- Tests: `node --test --experimental-test-coverage tests/*.test.js` und `node tests/e2e.js` (Browser)

## Daten
Eingaben aus der Renteninformation der DRV oder dem CSV-Export der Digitalen Rentenübersicht (rentenuebersicht.de, Login mit Online-Ausweis + Steuer-ID). Gespeichert wird nur im Browser (localStorage).

Orientierung, keine Rentenauskunft. Verbindlich ist die Rentenauskunft der DRV.
