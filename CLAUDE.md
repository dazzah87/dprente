# dpRente – Hinweise für Claude

Kleine PWA zur deutschen gesetzlichen Rente: Brutto/Netto bei Regelaltersgrenze und Szenarien für früheren Rentenbeginn. Sprache der App und der Doku: Deutsch.

## Oberste Regel: keine Halluzinationen
- Jeder Rechenwert steht **nur** in `params.js`, mit `wert`, `status` (`gesetz` | `festgelegt` | `entwurf`) und `quelle` (Titel + URL).
- Einen Wert nur eintragen oder ändern, wenn die Quelle **geöffnet** wurde (Gesetzestext auf gesetze-im-internet.de, DRV, BMG, BMF, Bundesregierung). Ein Such-Snippet ist keine Quelle.
- `entwurf`-Werte werden angezeigt, aber nie verrechnet. Erst nach Verkündung auf `gesetz`/`festgelegt` umstellen.
- Keine Prognosen (Rentenanpassungen, künftige Beitragssätze). Alles in heutigen Werten.
- `stand` in `params.js` bei jeder Aktualisierung setzen; das Konzeptdokument (Tabelle „Rechenwerte“) mitziehen.

## Aufbau
- `params.js` – belegte Parameter (Rentenwert, Altersgrenzen-Tabellen §§ 35–38, 235–236b SGB VI, § 77, KV/PV, § 22/§ 32a EStG).
- `calc.js` – reine Rechenfunktionen, kein DOM. Monatsindex `Jahr*12+Monat-1`, keine `Date`-Zeitzonen.
- `app.js` – Oberfläche, rechnet nichts selbst. Dynamische Werte immer über `esc()` oder `textContent`.
- `index.html` – Markup und CSS (Farben: #0a2540, #8fd3ff, #ff5c8a; Schrift Hanken Grotesk).
- `sw.js`, `manifest.webmanifest`, Icons – PWA. Bei Dateiänderungen `VERSION` in `sw.js` erhöhen.
- `util.js` – reine Hilfsfunktionen (Zahlen mit Komma, CSV-Parser, Escaping).
- `faq.js` – FAQ und Schritt-für-Schritt-Wege mit Direktlinks; jede Antwort mit Quelle.
- `belege.json` – **wörtliche Zitate** mit URL für jeden Rechenwert und jede Tabelle (Stand 2026-12-13).
- Tests: `node --test --experimental-test-coverage tests/*.test.js` (Node 20+), Browser: `node tests/e2e.js` (Playwright).
  - `belege.test.js` prüft: jeder Wert in `params.js` = Wert in `belege.json`, Zitat enthält die Zahl, Quelle wird verwendet; jeder Wert mit `status` braucht einen Beleg. **Wert ändern = erst Beleg mit neuem Zitat eintragen, dann params.js.** Tests nie anpassen, damit sie grün werden.
  - Abdeckung: 100 % Zeilen, > 95 % Zweige für calc/util. Unter 80 % gilt als Fehler.

## Jährliche Pflege (Checkliste)
1. Rentenwert zum 1. Juli (DRV/Bundesregierung, Rentenwertbestimmungsverordnung).
2. Durchschnittlicher KV-Zusatzbeitrag (BMG, jeweils ca. Ende Oktober).
3. PV-Beitragssatz und Kinderlosenzuschlag (§ 55 SGB XI, Verordnungen; PNOG-Entwurf 2027 beobachten).
4. Einkommensteuertarif § 32a EStG (Einkommensteuerreformgesetz 2027 ist Entwurf, Grundfreibetrag 2027 geplant 12.564 €).
5. Besteuerungsanteil ist gesetzlich fix bis 2058 (§ 22 EStG).

## Oberfläche
- Erster Start: Assistent in 4 Schritten (Bedarf, Daten besorgen mit Direktlinks, 4 Pflichtwerte/CSV, optional). Überspringbar, unter „Meine Daten“ neu startbar. Flag `dprente.assistent.fertig` in localStorage.
- CSV-Import: Format der Rentenübersicht ist nicht öffentlich beschrieben; der Nutzer tippt die Beträge in der angezeigten Tabelle an. Kein Spalten-Raten.

## Offene Punkte
- CSV-Import aus der Digitalen Rentenübersicht (Spaltenformat erst mit echter Exportdatei bestimmen).
- Kirchensteuersatz ist Nutzereingabe (nicht amtlich belegt).
- Soli über der Freigrenze wird nicht berechnet, nur angezeigt.

## Arbeitsweise
- Es gibt (noch) kein Repository. Vor Push, PR oder Merge immer Daryl fragen.
- Konzept, Rechenregeln, Datenmodell: Claude Doc „dpRente: Konzept, Rechenregeln und Datenmodell“.
