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
- `index.html` – nur Markup. CSS in `styles.css` (Farben: #0a2540, #8fd3ff, #ff5c8a; nur über CSS-Variablen, Hell- und Dunkel-Schema: folgt `prefers-color-scheme`, Umschalter speichert `dprente.thema` = hell|dunkel, gesetzt vor dem Zeichnen in `theme.js`), Schrift Hanken Grotesk lokal in `fonts/` (OFL).
- `sw.js`, `manifest.webmanifest`, Icons – PWA. Service Worker: zuerst Netz mit `cache: "no-cache"`, Cache nur offline/nach 4 s; Installation mit `cache: "reload"`; Registrierung mit `updateViaCache: "none"`. „Jetzt aktualisieren“ wartet auf den neuen Worker, lädt mit `?aktualisiert=N` neu und verwirft notfalls einmal Worker und App-Cache (`&hart=1`). Versionierung: angezeigt wird `version (commit)`, z. B. „0.1 (a1b2c3d)“; je Veröffentlichung `version` um 0.1 erhöhen, `datum` setzen und die interne `nummer` um 1 erhöhen (Cache-Name des Service Workers und Update-Erkennung gegen GitHub Pages, muss immer steigen; ab 20). Den Kurz-Hash des Änderungs-Commits in einem zweiten Commit in `commit` eintragen und neue Dateien in `FILES` eintragen (Test prüft das).
- `scripts/quellen-waechter.js` + `.github/workflows/quellen-waechter.yml` – wöchentlich: Zitate aus `belege.json` an der Quelle prüfen, neue RWBestV suchen, bei Fund Issue (Label `quellen-waechter`). Ändert nie Werte.
- `util.js` – reine Hilfsfunktionen (Zahlen mit Komma, CSV-Parser, Escaping).
- `faq.js` – FAQ und Schritt-für-Schritt-Wege mit Direktlinks; jede Antwort mit Quelle.
- `belege.json` – **wörtliche Zitate** mit URL für jeden Rechenwert und jede Tabelle (Stand 2026-12-13).
- Tests: `node --test --experimental-test-coverage tests/*.test.js` (Node 20+), Browser: `node tests/e2e.js` (Playwright).
  - `belege.test.js` prüft: jeder Wert in `params.js` = Wert in `belege.json`, Zitat enthält die Zahl, Quelle wird verwendet; jeder Wert mit `status` braucht einen Beleg. **Wert ändern = erst Beleg mit neuem Zitat eintragen, dann params.js.** Tests nie anpassen, damit sie grün werden.
  - `sicherheit.test.js` prüft CSP, kein Inline-Code, keine fremden Hosts, Eingabeprüfung, https-Links. `waechter.test.js` testet den Quellen-Wächter.
  - Abdeckung: 100 % Zeilen, > 95 % Zweige für calc/util. Unter 80 % gilt als Fehler. CI erzwingt das (`--test-coverage-lines=100 --test-coverage-branches=95`, nur calc.js/util.js).
  - Keine Rechenwerte fest in Texten: Test „Anzeigetexte“ (more.test.js) sucht Werte aus params.js in calc/app/faq/util/einlesen/index.html. In index.html Zahlen nur als `<span data-wert="…">Rückfall</span>` (Werte in `W` in faq.js, app.js füllt sie); Rückfall muss = params.js sein.
  - e2e prüft Barrierefreiheit mit axe-core (WCAG 2.1 A/AA, hell und dunkel, iPhone und Desktop). Diagrammfarben über `--c-netto`, `--c-kv`, `--c-pv`, `--steuer`, `--grau` (≥ 3:1 zum Hintergrund).

## Jährliche Pflege (Checkliste)
1. Rentenwert zum 1. Juli (DRV/Bundesregierung, Rentenwertbestimmungsverordnung).
2. Durchschnittlicher KV-Zusatzbeitrag (BMG, jeweils ca. Ende Oktober).
3. PV-Beitragssatz und Kinderlosenzuschlag (§ 55 SGB XI, Verordnungen; PNOG-Entwurf 2027 beobachten).
4. Einkommensteuertarif § 32a EStG (Einkommensteuerreformgesetz 2027 ist Entwurf, Grundfreibetrag 2027 geplant 12.564 €).
5. Besteuerungsanteil ist gesetzlich fix bis 2058 (§ 22 EStG).
6. Bezugsgröße (SVBezGrV des Jahres) und Freibetrag für Versorgungsbezüge (1/20 davon, wird aus der Bezugsgröße errechnet). `versorgung.bezugsgroesse2027` (4.130 €, TK-Beleg, Bundesrat 20.11.2026) ist `entwurf`, bis die Verkündung belegt ist; danach Status umstellen, dann gilt sie automatisch ab `heute` im Jahr 2027. Der Wächter meldet neue `svbezgrv_{Jahr}`. Belege mit `manuell` (PDF) prüft der Wächter nicht automatisch.

## Sicherheit
- CSP im `<meta>` von `index.html`: kein `unsafe-inline`, kein `unsafe-eval`. Also nie Inline-`<script>`, `style=""` oder `on…=`-Attribute; Breiten über `data-w` + `el.style`.
- Keine externen Skripte, Styles oder Schriften. Externe Links nur über `link()` (https, noopener noreferrer).
- Eingaben und localStorage immer über `profilPruefen()` (util.js). Neue Felder dort mit Wertebereich eintragen.

## Oberfläche
- Erster Start: Assistent in 4 Schritten (Bedarf, Daten besorgen mit Direktlinks, 5 Pflichtwerte/CSV, optional). Pflicht: Geburtsdatum, Datum der Renteninformation (sonst fehlt die Rentenanpassung seit dem Brief), Rentenanwartschaft, Hochrechnung, Versicherungsjahre. Überspringbar, unter „Meine Daten“ neu startbar. Flag `dprente.assistent.fertig` in localStorage.
- Grundsatz: auf einen Blick nur das Hauptziel (Netto, Brutto, Beginn; früher in Rente: möglich?, Netto, Abschlag, Rentenpunkte weniger, Differenz). Alles andere aufklappbar dahinter. Nicht wieder mehr auf die Startansicht packen.
- Alle Abschnitte (Navigation, Start, Meine Daten, Hilfe) haben dieselbe Breite (`.wrap` max. 760 px; am großen Bildschirm mit Maus, `(min-width:1200px) and (pointer:fine)`, 1240 px: dann Netto links und Zusammensetzung rechts, in „Früher in Rente“ Bedienung links und Diagramm rechts, Diagramm immer offen ohne Aufklapp-Pfeil; iPhone/iPad bleiben einspaltig) und denselben Hintergrund; Trennung nur durch Linie.
- Aufbau: Start = eine Spalte (max. 760 px), klare Lesereihenfolge: oben `#blick` mit einer großen Hauptzahl (Netto), darunter Brutto, Zusammensetzung (Stapel + Legende) fest sichtbar in `#h-box` (kein Aufklappen, so gewünscht). Darunter Karte `#frueher`: Schnellwahl (am Handy als Segment-Leiste in einer Zeile), Regler, Zeile `#f-wann`, große Zahl `#f-gross`, ein Satz `#f-satz`; Diagramm eingeklappt in `#f-box`, alle Zahlen und Rentenarten in `#f-zahlen`. Keine zweite Spalte, keine konkurrierenden Kennzahlen. Dann `#daten` (Kurzfassung `#d-kurz`, Formular in `#d-box` eingeklappt), dann `#mehr` (Wege, FAQ nach Themen, Rechenweg, Quellen, Datenschutz, Version). Navigation: Ergebnis, Früher in Rente, Meine Daten, Hilfe; am Handy (≤ 760 px) unten.
- Aufklapp-Elemente zeigen nur den Pfeil, keinen Zusatztext wie „Tippen zum Aufklappen“.
- Design-Regeln (Review 0.10): Pink = Aktion (Buttons, Datei wählen), Himmelblau nur für Auswahl (`aria-pressed`). Status „✓ möglich“/„✕ nicht möglich“ als Text in der Zeile mit `#f-wann` (`#f-status`), keine Pille. Übersicht in ganzen Euro (`eur`), Details mit Cent. Fußnote `.fuss` unter der Hauptzahl („Orientierung, keine Rentenauskunft …“). Entgeltpunkte (`h-ep`) stehen in `#f-zahlen`, nicht oben. Navigation mit Symbolen, am Handy Kurzwörter (`.nm` ausgeblendet), aktiver Abschnitt mit `aria-current="location"`. Regler mit Marken (`datalist #f-marken` aus `ziele()`). Diagramm mit Legende statt Erklärsatz. Hilfetexte zu Betriebsrenten gebündelt in `#bav-hilfe`. „Wo steht das?“ steht neben der Beschriftung. Assistent max. 680 px. Beispielwerte nicht als Platzhalter in den Ergebniszahlen.
- Früher in Rente: Schnellwahl (frühestmöglich, frühestens ohne Abschlag, Regelaltersgrenze), ± 1 Monat, Klartext-Satz `#f-satz`. Eingaben behalten den gewählten Beginn (`wunschMi`), wenn es ihn noch gibt. Späterer Beginn: Entgeltpunkte wachsen weiter (Annahme: weiter arbeiten und einzahlen), plus Zuschlag; `#f-satz` sagt das.
- FAQ in `faq.js` mit Feld `thema`; Anzeige gruppiert und kompakt.
- Eingabefelder: kurze einzeilige Beschriftung im Wortlaut der Renteninformation (Rentenanwartschaft, Hochrechnung, Entgeltpunkte, aktueller Rentenwert; nie „Rentenpunkte“), Einheit im Feld, ein kurzer Hinweis, Details hinter „Wo steht das?“. Euro-Felder immer mit zwei Nachkommastellen.
- Kinder: Geburtsjahr („1998“) oder Monat und Jahr („03.1998“); PV-Abschlag bis Ablauf des Monats, in dem das Kind 25 wird, ohne Monat vorsichtig nur bis Januar; `pvText` nennt den Wegfall. Zusatzbeitrag wie alle Werte nach heutigem Jahr. Ertragsanteil: ganze Tabelle § 22 EStG (0 bis „ab 97“).
- Datumsfelder sind Textfelder „TT.MM.JJJJ“ (`datumLesen`/`datumText` in util.js), intern ISO. Kein `type=date` (iOS-Rad für Geburtsjahr ist mühsam). Punkte setzt `datumMaske()` beim Tippen (iPhone-Zifferntastatur hat keinen Punkt); beim Löschen oder Ändern mitten im Text keine Korrektur.
- Betriebsrenten/VBL: `#bav` mit bis zu 10 Zeilen (Name, € brutto im Monat), Profilfeld `betriebsrenten` (geprüft in `profilPruefen`). Rechnung: KV allgemeiner Satz + Zusatzbeitrag voll auf den Teil über dem Freibetrag (`versorgung.freibetragKV`, einmal für alle), PV ganz über 1/20 der Bezugsgröße. Je Vertrag: Art (`vbl` | `andere`), Besteuerung (`voll` § 22 Nr. 5 | `ertrag` Ertragsanteil-Tabelle § 22 nach vollendetem Lebensjahr bei Beginn | `teil` mit `anteilVoll` %). Früherer Beginn: VBL −0,3 % je Monat mit gemindertem Zugangsfaktor (§ 77), höchstens 10,8 % (VBL-Satzung § 35 Abs. 3), kein Zuschlag; andere Verträge mit eingegebener `kuerzung` % je Monat. Weniger Anwartschaft durch kürzere Einzahlung wird nicht modelliert. Private Arten in derselben Liste: `riester` (Steuer voll, § 22 Nr. 5), `ruerup` (Besteuerungsanteil wie gesetzliche Rente), `privat` (Ertragsanteil); keine KV/PV (keine Versorgungsbezüge, § 229 SGB V), Steuer-Auswahl ausgeblendet.
- Krankenversicherung: Profilfeld `kv_art` gkv|pkv. Privat: keine Abzüge von der Rente, Zuschuss § 106 Abs. 3 SGB VI (halber allg. Satz + halber Ø-Zusatzbeitrag, höchstens ½ von `pkv_beitrag`), eigene Beiträge `pkv_beitrag`/`ppv_beitrag`, keine KV/PV auf Betriebsrenten. Freiwillig gesetzlich wird nicht gerechnet.
- Abschläge ausgleichen (§ 187a) und Hinzuverdienst: nur erklärt (FAQ, Hinweis in `#f-zahlen`), kein Betrag. Keine Inflations- oder Kaufkraftschätzung (Daryl: nein). Netto/Brutto oben = gesetzliche Rente + Betriebsrenten. Jährlich: Bezugsgröße und Freibetrag aktualisieren.
- Renteninformation einlesen (`einlesen.js`, `#ri-box` oben in `#d-box`, im Assistenten Schritt 3): PDF-Text mit pdf.js, sonst/Foto Tesseract.js (deu, LSTM). Alles aus `vendor/` (siehe `vendor/README.md`), erst bei Gebrauch geladen, SW-Cache `dprente-vendor-N`. `riLesen()` (util.js) sucht nur nach Stichwörtern und rät nicht. Kasten (Erwerbsminderung, Anwartschaft, Hochrechnung): im echten PDF (Juni 2026) stehen die drei Beträge gesammelt **hinter** den Beschriftungen, darum Zuordnung der Reihe nach (jede Beschriftung nimmt den ersten freien Betrag dahinter); Hochrechnung über „Sollten bis zum …“, nicht über die Überschrift „Höhe Ihrer künftigen Regelaltersrente“ (steht vor der Anwartschaft). Tausender-Trenner: im PDF-Text nur der Punkt (pdf.js verbindet Textstücke mit Leerzeichen: „Anlage 3 876,54“), Leerzeichen nur bei Texterkennung (`riLesen(text, { leerTrenner: true })`). Datum aus „Datum TT.MM.JJJJ“. Das Geburtsdatum steht nicht im Brief. Vorschläge erst nach „Übernehmen“ ins Formular; Rentenwert nur angehakt, wenn er zum Datum passt. Nur zur Kontrolle (nicht gespeichert): Entgeltpunkte (× Rentenwert ≈ Anwartschaft), Erwerbsminderungsrente, Beginn der Regelaltersrente laut Brief (Vergleich mit `grenzen()`), bisher gezahlte Beiträge (Versicherte/Arbeitgeber). Nicht übernommen: dynamisierte Varianten 1 %/2 % und Kaufkraft-Beispiel (keine Prognosen). Testfälle nur als anonymisierter Nachbau, nie der echte Brief.
- Einlesen als Startpunkt: Knopf „Renteninformation einlesen“ im Assistenten Schritt 1 (`#wiz-einlesen`, springt zu Schritt 3 und öffnet die Dateiauswahl) und im Beispiel-Banner (`#b-einlesen`).
- Paare: `personen[0]` (Sie, `dprente.profil.v1`), `personen[1]` (Partner/in, `dprente.profil2.v1`, auch durch `profilPruefen`); `profil` ist immer die gezeigte Person (`aktiv`). Umschalter `.person-wahl` oben im Ergebnis und in Meine Daten, nur mit Partner/in sichtbar. `#paar`: gemeinsames Netto = Summe beider Netto zur jeweiligen Regelaltersgrenze; Steuer je Person einzeln (Zusammenveranlagung/Splitting wird nicht gerechnet, bräuchte Belege zu § 32a Abs. 5 EStG). Beispielwerte gelten nur für Person 1; „Partner/in hinzufügen“ erst mit eigenen Werten; der Assistent gilt immer Person 1.
- Zusammenfassung drucken/PDF: `#druck` (nur `@media print` sichtbar), gefüllt von `druckFuellen()` (auch bei `beforeprint`), eine Seite A4 (e2e prüft das).
- Erinnerungen ohne Server: Banner in `#erinnerungen` bei neuem Rentenwert seit dem letzten Besuch (`dprente.rentenwert.gesehen`) und bei Renteninformation älter als ein Jahr (`dprente.erinnerung.ri0|1` = ausgeblendet für dieses Datum). Kalenderdatei .ics (jährlich 1. Juli, je Person Jahrestag der Renteninformation, 29.02. → 28.02.; Zeilen nach RFC 5545 auf 75 Byte gefaltet), ohne Beträge. Knopf „Ausblenden“ blendet die Erinnerung für diesen Brief aus. Keine Aussage, dass die Rente steigt („neu festgesetzt“).
- CSV-Import: Format der Rentenübersicht ist nicht öffentlich beschrieben; der Nutzer tippt die Beträge in der angezeigten Tabelle an. Kein Spalten-Raten.

## Offene Punkte
- CSV-Import aus der Digitalen Rentenübersicht (Spaltenformat erst mit echter Exportdatei bestimmen).
- Kirchensteuersatz ist Nutzereingabe (nicht amtlich belegt).
- Soli über der Freigrenze wird nicht berechnet, nur angezeigt.
- DATENSCHUTZ.md: Verantwortlicher bisher generisch (GitHub-Konto). Name/Anschrift und ggf. Impressum trägt Daryl später nach.

## Öffentlichkeit und Transparenz
- Repo und App sind öffentlich. Jede Änderung, die Datenverarbeitung, Hosting, Sicherheit oder Fremd-Hosts berührt, in `DATENSCHUTZ.md`, `SECURITY.md`, README und dem Abschnitt `#ds-box` in `index.html` nachziehen.
- KI-Beteiligung offenlegen: `KI-HINWEIS.md`, Commits mit `Co-Authored-By: Claude`.
- Keine personenbezogenen Daten (Name, E-Mail) ins Repo schreiben, außer Daryl gibt sie ausdrücklich frei.

## Arbeitsweise
- Repository: https://github.com/dazzah87/dprente (öffentlich), App: https://dazzah87.github.io/dprente/ (GitHub Pages, Branch main). Vor Push, PR oder Merge Daryl fragen, wenn es nicht schon freigegeben ist.
- Claude-Artifact (Vorschau): ohne CSP-Meta veröffentlichen, der Viewer erlaubt keinen Service Worker.
- Konzept, Rechenregeln, Datenmodell: Claude Doc „dpRente: Konzept, Rechenregeln und Datenmodell“.
