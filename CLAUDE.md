# dpRente – Hinweise für Claude

Kleine PWA zur deutschen gesetzlichen Rente: Brutto/Netto bei Regelaltersgrenze und Szenarien für früheren Rentenbeginn. Sprache der App und der Doku: Deutsch.

## Oberste Regel: keine Halluzinationen
- Jeder Rechenwert steht **nur** in `params.js`, mit `wert`, `status` (`gesetz` | `festgelegt` | `entwurf`) und `quelle` (Titel + URL).
- Einen Wert nur eintragen oder ändern, wenn die Quelle **geöffnet** wurde (Gesetzestext auf gesetze-im-internet.de, DRV, BMG, BMF, Bundesregierung). Ein Such-Snippet ist keine Quelle.
- `entwurf`-Werte werden angezeigt, aber nie verrechnet. Erst nach Verkündung auf `gesetz`/`festgelegt` umstellen.
- Keine Prognosen (Rentenanpassungen, künftige Beitragssätze). Alles in heutigen Werten.
- `stand` in `params.js` bei jeder Aktualisierung setzen; das Konzeptdokument (Tabelle „Rechenwerte“) mitziehen.

## Befehle
```sh
python3 -m http.server                 # App lokal: http://localhost:8000 (kein Build-Schritt)
node --test tests/*.test.js            # Rechnung, Belege, Sicherheit, Wächter
node tests/e2e.js                      # Browser-Test, vorher Pakete installieren (siehe „Tests“ unter Aufbau)
DP_HEUTE=2027-01-05 node tests/e2e.js  # Browser-Test an einem anderen Tag
```

## Aufbau
- `params.js` – belegte Parameter (Rentenwert, Altersgrenzen-Tabellen §§ 35–38, 235–236b SGB VI, § 77, KV/PV, § 22/§ 32a EStG).
- `calc.js` – reine Rechenfunktionen, kein DOM. Monatsindex `Jahr*12+Monat-1`, keine `Date`-Zeitzonen.
- `app/*.js` + `app.js` – Oberfläche, aufgeteilt nach Bereichen (profil, ergebnis, offen, csv, hilfe, eingabe, assistent, paare, erinnerungen, sicherung, druck, version; je höchstens 250 Zeilen, Test prüft das), klassische Skripte ohne Build-Schritt, die sich den globalen Gültigkeitsbereich teilen: Reihenfolge in index.html zählt, `app.js` (Navigation, Farbschema, Start, Service Worker) kommt zuletzt. Neue Teile in index.html vor `app.js` und in `FILES` (sw.js) eintragen. Werte von außen (einlesen.js, CSV, Schätzhilfe) nur über `DP_APP.uebernehmen({ feld: text })` (Felder aus `U.uebernahmeFelder`), kein künstliches `input`-Ereignis. `rechne()` liefert `rechenweg` als Getter: die Texte entstehen erst beim Lesen (sonst kostet jede Eingabe ein Vielfaches). Die Oberfläche rechnet nichts selbst (Beträge, Alter, Differenzen, Paar-Summe kommen aus calc.js: `regelErgebnis`, `paarWerte`, `vergleich`, `alterBei`, `freibetragKV`, `fuerRechnung`; Pflichtangaben aus `pflichtPruefen` in util.js). Nur Darstellung (Hochzählen, Balkenbreiten, Diagramm) bleibt dort. Dynamische Werte immer über `esc()` oder `textContent`.
- `index.html` – nur Markup. CSS in `styles.css` (Farben: #0a2540, #8fd3ff, #ff5c8a; nur über CSS-Variablen, Hell- und Dunkel-Schema: folgt `prefers-color-scheme`, Umschalter speichert `dprente.thema` = hell|dunkel, gesetzt vor dem Zeichnen in `theme.js`), Schrift Hanken Grotesk lokal in `fonts/` (OFL).
- `sw.js`, `manifest.webmanifest`, Icons – PWA. Service Worker: App-Dateien immer aus dem Cache genau einer Version (nie je Datei zwischen Netz und Cache wählen, sonst mischen sich nach einem Update zwei Versionen; `tests/e2e-update.js` prüft das). Eine neue Version wird im Hintergrund vollständig installiert (`?v=<Nummer>`, `cache: "reload"`) und wartet; `freigeben()` in app/version.js schickt nach dem Laden der Seite `aktivieren`, sie gilt ab dem nächsten Start oder über „Jetzt aktualisieren“. Kein `skipWaiting()` beim Installieren. Registrierung mit `updateViaCache: "none"`. „Jetzt aktualisieren“ setzt die Marke `dprente.update` (sessionStorage), wartet auf den neuen Worker, lädt mit `?aktualisiert=N` neu und verwirft notfalls einmal Worker und App-Caches `dprente-v<Nummer>` (`&hart=1`), nur mit passender Marke (`U.nachUpdate`); ein fremder Link säubert nur die Adresse. Cache-Schlüssel ohne Abfrage. Bibliotheks-Cache `VENDOR` in sw.js enthält die Versionen aus `vendor/README.md` (Test): bei einem Bibliotheks-Update beide ändern. Versionierung: angezeigt wird `version (commit)`, z. B. „0.1 (a1b2c3d)“; je Veröffentlichung die Zahl hinter dem Punkt in `version` um 1 erhöhen (0.34 → 0.35), `datum` setzen und die interne `nummer` um 1 erhöhen (Cache-Name des Service Workers und Update-Erkennung gegen GitHub Pages, muss immer steigen, nie zurücksetzen). Veröffentlichung = Merge nach main: mehrere Commits auf einem Branch teilen `version`/`nummer`, nur `commit` wird nach jedem Änderungs-Commit nachgetragen. Commit-Nachrichten: `0.NN: Was sich ändert`, danach `Version 0.NN: Commit-Hash eintragen`. Nur Doku, Tests oder Quellen-Wächter geändert: keine neue Version, kein Hash-Commit. Den Kurz-Hash des Änderungs-Commits in einem zweiten Commit in `commit` eintragen und neue Dateien in `FILES` eintragen (Test prüft das).
- `scripts/quellen-waechter.js` + `.github/workflows/quellen-waechter.yml` – prüft montags und donnerstags Zitate, neue Verordnungen, Bibliotheken und Testwerkzeuge; bei Fund Issue, ändert nie Werte. Vor Änderungen daran oder an Zitaten und Zweitquellen in `belege.json` `.claude/rules/quellen-waechter.md` lesen.
- `.claude/skills/impeccable/` – Design-Skill Impeccable 4.13.21 (Apache-2.0, https://github.com/pbakaus/impeccable, Tag `skill-v4.13.21`), unveränderte Kopie plus `LICENSE` und `NOTICE.md` von dort. Nur Entwicklungswerkzeug, nicht Teil der App (nicht in `FILES`). Aktualisieren: `.claude/skills/impeccable/` aus dem neuen Tag übernehmen, danach `LICENSE` und `NOTICE.md` aus dessen Wurzelverzeichnis wieder dazulegen (sie liegen dort nicht im Skill-Ordner) und Version und Tag hier anpassen; nichts von Hand ändern. Bewusst ohne Hooks und Hilfsagenten; `.impeccable/config.json` schaltet Telemetrie und Hook ab. Der Starter lädt beim ersten Aufruf einmal die Programmdatei von GitHub nach `~/.impeccable/` und prüft sie gegen `scripts/engine-checksums.txt`. Nie bei Impeccable anmelden: Mit Konto kann der Skill Berichte hochladen; hier verhindert das zusätzlich `"telemetry": false`, die Einstellung nicht entfernen.
- `util.js` – reine Hilfsfunktionen (Zahlen mit Komma, CSV-Parser, Escaping).
- `faq.js` – FAQ und Schritt-für-Schritt-Wege mit Direktlinks; jede Antwort mit Quelle.
- `belege.json` – **wörtliche Zitate** mit URL für jeden Rechenwert und jede Tabelle.
- Tests: `node --test --experimental-test-coverage tests/*.test.js` (Node 20+, CI auf Node 26 LTS, Playwright 1.66.1; Actions per SHA, Dependabot hält sie aktuell), Browser: `node tests/e2e.js` (Playwright). e2e läuft mit fester Browser-Uhr = `stand` aus params.js (Ergebnisse und Schnellwahl hängen vom Tag ab); anderen Tag prüfen mit `DP_HEUTE=JJJJ-MM-TT node tests/e2e.js`. Lokal vorher `npm install --no-save --no-package-lock playwright@1.66.1 axe-core@4.14.1` (wie CI; kein package.json, `node_modules/` ist ignoriert). In der Claude-Cloud nur `npm install --no-save --no-package-lock axe-core@4.14.1`: Playwright und Chromium sind vorinstalliert, 1.66.1 findet dort keinen Browser.
  - CI lässt e2e zusätzlich mit der Safari-Engine laufen (`DP_BROWSER=webkit node tests/e2e.js`, nur iPhone-Größe; ohne Update-Test und PDF-Seitenzahl, die gehen nur in Chromium). In der Claude-Cloud fehlt WebKit: dort nur über CI prüfbar.
  - `belege.test.js` prüft: jeder Wert in `params.js` = Wert in `belege.json`, Zitat enthält die Zahl, Quelle wird verwendet; jeder Wert mit `status` braucht einen Beleg. **Wert ändern = erst Beleg mit neuem Zitat eintragen, dann params.js.** Tests nie anpassen, damit sie grün werden.
  - `sicherheit.test.js` prüft CSP, kein Inline-Code, keine fremden Hosts, Eingabeprüfung, https-Links. `waechter.test.js` testet den Quellen-Wächter.
  - Abdeckung: 100 % Zeilen, mindestens 95 % Zweige für calc/util. CI erzwingt das (`--test-coverage-lines=100 --test-coverage-branches=95`, nur calc.js/util.js).
  - Keine Rechenwerte fest in Texten: Test „Anzeigetexte“ (more.test.js) sucht Werte aus params.js in calc/app/faq/util/einlesen/index.html. In index.html Zahlen nur als `<span data-wert="…">Rückfall</span>` (Werte in `W` in faq.js, app/hilfe.js füllt sie); Rückfall muss = params.js sein.
  - e2e prüft Barrierefreiheit mit axe-core (WCAG 2.1 A/AA und Überschriftenfolge `heading-order`, hell und dunkel, iPhone und Desktop). Diagrammfarben über `--c-netto`, `--c-kv`, `--c-pv`, `--steuer`, `--grau` (≥ 3:1 zum Hintergrund).

## Jährliche Pflege (Checkliste)
1. Rentenwert zum 1. Juli (DRV/Bundesregierung, Rentenwertbestimmungsverordnung).
2. Durchschnittlicher KV-Zusatzbeitrag (BMG, jeweils ca. Ende Oktober).
3. PV-Beitragssatz und Kinderlosenzuschlag (§ 55 SGB XI, Verordnungen; Zuschläge als Liste `pv.kinderlosZuschlaege` (je Eintrag `jahr`, gewählt über `jahresWert()`). Der Eintrag 2027 (0,9 %) ist seit 0.35 `festgelegt`: PNOG, BGBl. 2026 I Nr. 438 vom 30.12.2026 (https://www.recht.bund.de/eli/bund/bgbl-1/2026/438), Zitat vom BMG; sobald § 55 SGB XI auf gesetze-im-internet.de die 0,9 nennt, Beleg dorthin umstellen und Status `gesetz`).
4. Einkommensteuertarif § 32a EStG (Einkommensteuerreformgesetz 2027 ist am 1. Januar 2027 noch Entwurf, Beratung geht Anfang 2027 weiter; Grundfreibetrag 2027 geplant 12.564 €). Tarife stehen als Liste `steuer.tarife` (je Eintrag `jahr`); `est(zvE, jahr)` in calc.js rechnet mit dem Tarif, den `tarif(jahr)` = `jahresWert()` liefert (neuester Eintrag mit `jahr` ≤ heutigem Jahr, nie `entwurf`), auch für Splitting. **Nach der Verkündung:** neuen Tarif erst mit Beleg in belege.json als neuen Listeneintrag in params.js eintragen (Pfade `steuer.tarife.N.*`), sonst rechnet die App mit dem Vorjahrestarif und zeigt das an (siehe unten „Veraltete Werte“). Der Entwurfswert steht getrennt in `steuer.grundfreibetragEntwurf`. Die Steuer durch die Rente ist nie negativ (`Math.max(0, …)`, wie beim Paar).
5. Besteuerungsanteil ist gesetzlich fix bis 2058 (§ 22 EStG); FAQ (`W.ba`) und Quellentabelle nennen den Satz für das heutige Jahr.
6. Bezugsgröße (SVBezGrV des Jahres) und Freibetrag für Versorgungsbezüge (1/20 davon, wird aus der Bezugsgröße errechnet). Liste `versorgung.bezugsgroessen` (je Eintrag `jahr`, gewählt über `jahresWert()`); der Eintrag 2027 (4.130 €) ist seit 0.18 `gesetz`: § 1 SVBezGrV 2027, BGBl. 2026 I Nr. 387 vom 18.12.2026 (https://www.recht.bund.de/bgbl/1/2026/387/VO.html); gilt automatisch ab `heute` im Jahr 2027 (Freibetrag 206,50 €). Für 2028 neuer Listeneintrag mit Beleg (Pfad `versorgung.bezugsgroessen.N.wert`); der Freibetrag hat keinen eigenen Wert mehr, Belege dafür zeigen auf `_berechnet.freibetragKV{Jahr}` (in belege.test.js nachrechnen). FAQ und `data-wert` werden mit `DP_FAQ_BAUEN(Jahr)` für das heutige Jahr gebaut. Der Wächter meldet neue `svbezgrv_{Jahr}` auf gesetze-im-internet.de, das dem BGBl. hinterherhinkt: neue Verordnungen zuerst über die Suche auf recht.bund.de prüfen (das BGBl-PDF ist ein `manuell`-Beleg). Der `manuell`-Beleg dazu wird über die TK-Zeile geprüft; sobald rvRecht 2027 führt, `zweit` dorthin umstellen.

Veraltete Werte: `veralteteWerte()` in calc.js nennt Rentenwert (ab dem 1. Juli nach `ab`), Einkommensteuertarif, durchschnittlichen Zusatzbeitrag und Freibetrag für Betriebsrenten (ab dem 1. Januar nach `jahr`), wenn kein neuerer belegter Eintrag da ist, und nur, was in die Rechnung eingeht. `rechne()` liefert die Liste als `veraltet`, die App zeigt sie unter Brutto (`#h-veraltet`) und im Druck (`veraltetHinweis()`). Der Zuschlag für Kinderlose gehört nicht dazu, er gilt bis zur Gesetzesänderung.

## Sicherheit
- CSP im `<meta>` von `index.html`: kein `unsafe-inline`, kein `unsafe-eval`. Also nie Inline-`<script>`, `style=""` oder `on…=`-Attribute; Breiten über `data-w` + `el.style`.
- Keine externen Skripte, Styles oder Schriften. Externe Links nur über `link()` (https, noopener noreferrer).
- Eingaben und localStorage immer über `profilPruefen()` (util.js). Neue Felder dort mit Wertebereich eintragen.

## Oberfläche
- **Vor Änderungen an der Oberfläche, an Eingabefeldern oder an der Rechnung zu Kindern, Kranken- und Pflegeversicherung, Betriebsrenten und Paaren `.claude/rules/oberflaeche.md` lesen.** Die Datei lädt beim Lesen oder Bearbeiten passender Dateien von selbst, nicht bei Änderungen nur per Shell (`sed -i`). Neue Regeln dazu dort eintragen, nicht hier.
- Grundsatz: auf einen Blick nur das Hauptziel (Netto, Brutto, Beginn; früher in Rente: möglich?, Netto, Abschlag, Rentenpunkte weniger, Differenz). Alles andere aufklappbar dahinter. Nicht wieder mehr auf die Startansicht packen.

## Offene Punkte
- CSV-Import aus der Digitalen Rentenübersicht (Spaltenformat erst mit echter Exportdatei bestimmen).
- Kirchensteuersatz ist Nutzereingabe (nicht amtlich belegt).
- Soli über der Freigrenze wird nicht berechnet, nur angezeigt.
- DATENSCHUTZ.md: Verantwortlicher bisher generisch (GitHub-Konto). Name/Anschrift und ggf. Impressum trägt der Betreiber später nach.

## Öffentlichkeit und Transparenz
- Repo und App sind öffentlich. Jede Änderung, die Datenverarbeitung, Hosting, Sicherheit oder Fremd-Hosts berührt, in `DATENSCHUTZ.md`, `SECURITY.md`, README und dem Abschnitt `#ds-box` in `index.html` nachziehen.
- KI-Beteiligung offenlegen: `KI-HINWEIS.md`, Commits mit `Co-Authored-By: Claude`.
- Keine personenbezogenen Daten (Name, E-Mail) ins Repo schreiben, außer der Betreiber gibt sie ausdrücklich frei.

## Arbeitsweise
- Repository: https://github.com/dazzah87/dprente (öffentlich), App: https://dazzah87.github.io/dprente/ (GitHub Pages, Branch main). Änderungen über einen PR von einem `claude/…`-Branch, Claude merged. Dependabot-PRs (Actions per SHA) merged der Betreiber selbst.
- main verlangt `unit`, `browser` und CodeQL. Code-Scanning-Warnungen sind für Claude nicht lesbar (403): CodeQL lokal laufen lassen. Hosts immer über `new URL(…).host` vergleichen, nie als Textstück, auch in Tests.
- Nach jedem Merge nach main prüfen, dass der Lauf „pages build and deployment“ erfolgreich war (`gh api repos/dazzah87/dprente/actions/runs`). Schlägt das Deployment fehl („Deployment failed, try again later“, Störung bei GitHub), bleibt die alte Version live und die App meldet zu Recht „aktuell“; dann den Lauf neu starten (`…/runs/{id}/rerun`) oder neu pushen.
- Claude-Artifact (Vorschau): ohne CSP-Meta veröffentlichen, der Viewer erlaubt keinen Service Worker.
- Konzept, Rechenregeln, Datenmodell: Claude Doc „dpRente: Konzept, Rechenregeln und Datenmodell“.

## Skill-Vorrang
- Prozess (Reihenfolge, Planung, Verifikation): Superpowers.
- Kleine Änderungen (ein bis zwei Dateien, klarer Auftrag, kein neues Verhalten):
  ohne Brainstorming und Plan direkt umsetzen, danach verifizieren.
- Backend-Inhalte (Schema, Queries, Migrationen, Auth, Fehlerpfade): Backend Design,
  aufgerufen innerhalb des Superpowers-Ablaufs, nicht davor.
- Tests: TDD für neue Logik und Bugfixes; was getestet wird, entscheidet
  testing-with-discernment.
- Debugging: systematic-debugging; debugging-discipline nur bei Prod-/Staging-Vorfällen.
- Frontend: Impeccable für Gestaltung und Prüfung (critique, audit, polish),
  Modern Web Guidance für Technik.
- UI-Prüfung und Screenshots: Playwright. Andere Browser nur, wenn ein Login nötig ist.
- Apple design nur für Gestenphysik heranziehen, wenn ich es verlange;
  die Stilrichtung bestimmt Impeccable.
- Die Regeln in `.claude/rules/oberflaeche.md` und die Farben unter „Aufbau“ gehen jedem Skill vor.
