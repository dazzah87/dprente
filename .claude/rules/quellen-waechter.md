---
paths:
  - "scripts/quellen-waechter.js"
  - ".github/workflows/*.yml"
  - "belege.json"
  - "vendor/README.md"
  - "tests/waechter.test.js"
---

# Quellen-Wächter
- `scripts/quellen-waechter.js` + `.github/workflows/quellen-waechter.yml` – montags und donnerstags (nicht seltener: GitHub löscht den Zähler im Cache nach 7 Tagen ohne Zugriff): Zitate aus `belege.json` an der Quelle prüfen, neue RWBestV suchen, bei Fund Issue (Label `quellen-waechter`).
- Prüft auch die Bibliotheken aus der Tabelle in `vendor/README.md`: neuere Version auf registry.npmjs.org (`/latest`) und Sicherheitsmeldungen der eingebauten Version in der GitHub Advisory Database (`api.github.com/advisories`, `GITHUB_TOKEN` nur an diesen Host); beides ist ein Fund.
- Ebenso die Testwerkzeuge aus `tests.yml` (Playwright, axe-core): Sicherheitslücke = Fund, neuere Version nur Hinweis im Bericht.
- Exit-Code 0 = kein Fund, 10 = Fund (Issue), alles andere = Absturz (Lauf scheitert).
- Der Bericht nennt den Umfang („Geprüft: x von y Belegen“) und gibt nur Entwarnung, wenn alles automatisch Prüfbare geprüft wurde.
- Zweitquelle `zweit` je Beleg (`url`, bei anderem Wortlaut `zitat`/`zahlImZitat`): wird nur geprüft, wenn die erste Quelle nicht erreichbar ist (gesetze-im-internet.de antwortet GitHub nur zeitweise: im Dezember 2026 meist Timeout, am 23.12. einmal vollständig).
- rvRecht-Normseiten sind je Rechtsstand eigene Seiten: ein neuerer geltender Rechtsstand ist ein Fund, dann neue Fassung öffnen und die Adresse nachziehen.
- In den Wertetabellen der rvRecht ist die neueste Zeile (Rentenwert, Bezugsgröße) bewusst mit der Tabellenüberschrift zitiert, damit eine neue Zeile auffällt; das ersetzt bei einem Ausfall die Suche nach neuen Verordnungen (`awert_*.html` in `VERORDNUNGEN`). Bei einer neuen Zeile dieses Zitat auf das neue Jahr umstellen.
- Soli-Freigrenzen: Zweitquelle finanzamt.nrw.de, Zitat bis zum Satz nach der Tabelle (neue Jahre stehen dort unten).
- Belege mit `manuell` (PDF) werden über `zweit` geprüft, ohne `zweit` nur als Hinweis gemeldet; esth/lsth.bundesfinanzministerium.de sperrt automatische Abrufe.
- Probelauf: Workflow auf einem Zweig starten (Bericht im Log, kein Issue).
- Ein Host, der 3 Läufe in Folge keine brauchbare Antwort gibt (keine Verbindung, HTTP-Fehler, unlesbar; bei Verordnungen ist 404 brauchbar), wird ein Fund (Zähler `waechter-stand.json` über actions/cache), außer Zweitquellen haben in diesem Lauf alles abgedeckt (dann nur Hinweis).
- Ändert nie Werte.
