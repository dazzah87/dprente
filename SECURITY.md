# Sicherheit

## Eine Sicherheitslücke melden
Bitte **nicht** als öffentliches Issue. Nutzen Sie stattdessen „Report a vulnerability“ unter dem Reiter **Security** dieses Repositorys (private Meldung an den Betreiber). Wir antworten so schnell wie möglich und nennen Sie auf Wunsch in der Commit-Nachricht der Korrektur.

## Was dpRente schützt
- **Keine Server-Seite.** Die App ist eine statische Seite. Es gibt keine Datenbank, kein Konto und keine API, an die Eingaben geschickt werden.
- **Daten nur im Browser.** Eingaben liegen im `localStorage` des Geräts. Beim Laden prüft `profilPruefen()` (util.js) jeden Wert: nur bekannte Felder, feste Wertebereiche, sonst wird verworfen. Das Farbschema (`dprente.thema`) wird nur übernommen, wenn es genau „hell“ oder „dunkel“ ist (theme.js).
- **Content-Security-Policy** in `index.html`: nur eigene Dateien (`'self'`), kein `unsafe-inline`, kein `unsafe-eval`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`.
- **Keine Fremd-Hosts.** Schrift, Icons und Skripte liegen im Repository. Es gibt kein CDN, keine Analyse und keine Werbung.
- **Ausgaben werden maskiert.** Dynamische Werte gehen über `esc()` oder `textContent`. Externe Links nur über `link()`: nur https, `rel="noopener noreferrer"`.
- **Sicherung als Datei** entsteht und bleibt auf dem Gerät, unverschlüsselt. Beim Laden (höchstens 100 KB) prüft `sicherungLesen()` Kennung und Format, danach läuft jede Person durch `profilPruefen()`. Vorhandene Angaben werden erst nach Rückfrage ersetzt.
- **CSV-Import** bleibt lokal, ist auf 2 MB, 200 Zeilen und 30 Spalten begrenzt und übernimmt nur Zahlen in zwei feste Felder.
- **Renteninformation einlesen** läuft komplett im Browser: pdf.js (mit `isEvalSupported: false`) und Tesseract.js liegen unverändert in `vendor/` (Versionen und Lizenzen in `vendor/README.md`) und werden erst beim ersten Einlesen geladen. Kein CDN, kein Blob-Worker, kein IndexedDB-Cache. Dateien bis 25 MB, PDF bis 6 Seiten. Erkannte Werte werden nur nach Bestätigung übernommen und laufen dann wie alle Eingaben durch `profilPruefen()`.
- **Service Worker** cacht nur Dateien derselben Herkunft, je Datei ohne Abfrage in der Adresse; die Bibliotheken in `vendor/` in einem eigenen Cache, dessen Name die Bibliotheksversionen aus `vendor/README.md` enthält (Test), damit ein Sicherheitsupdate die Geräte erreicht.
- **Aktualisieren:** Service Worker und App-Cache werden nur verworfen, wenn der Knopf „Jetzt aktualisieren“ in diesem Tab eine Marke gesetzt hat (`sessionStorage` `dprente.update`, `U.nachUpdate()`); ein fremder Link mit `?aktualisiert=` säubert nur die Adresse.
- **Quellen-Wächter:** Seitentext steht in Issues als Code (keine Erwähnungen oder Links), eine Weiterleitung auf einen anderen Host ist ein Fund, und die Prüfung auf doppelte Befunde zählt nur Einträge von `github-actions`. GitHub-Actions-Versionen sind per Commit-SHA festgelegt und werden von Dependabot aktuell gehalten.
- **Gemeinsame Adresse (bewusst so belassen):** Die App liegt unter `dazzah87.github.io`. Der Browser trennt gespeicherte Daten nach dieser Adresse, nicht nach dem Pfad `/dprente/`. Eine andere Website desselben GitHub-Kontos unter `dazzah87.github.io/…` könnte deshalb technisch die in dpRente gespeicherten Angaben lesen.
- **Automatische Prüfungen** bei jedem Pull Request und jedem Push auf `main` (`.github/workflows/tests.yml`): `tests/sicherheit.test.js` prüft CSP, Inline-Code, Fremd-Hosts, Eingabeprüfung und Links.
- **Quellen-Wächter** (`.github/workflows/quellen-waechter.yml`) hat nur Leserechte auf den Code und darf Issues anlegen. Er meldet außerdem neue Versionen und bekannte Sicherheitslücken der Bibliotheken in `vendor/` (npm-Registry und GitHub Advisory Database), denn Dependabot sieht diese Kopien nicht. Dasselbe gilt für die Testwerkzeuge Playwright und axe-core. Er ändert keine Dateien.

## Grenzen
- Wer Zugriff auf das entsperrte Gerät hat, kann die gespeicherten Werte sehen. „Meine Angaben löschen“ (mit Rückfrage, kurz rückgängig zu machen) löscht Ihre eingegebenen Werte und die der Partnerin oder des Partners; es bleiben: Farbschema, „Assistent erledigt“, der ausgeblendete Safari-Hinweis und welchen Rentenwert (amtlicher Stand) Sie zuletzt gesehen haben. Alles entfernt das Löschen der Website-Daten im Browser.
- Die Content Security Policy steht im `<meta>`-Tag, weil GitHub Pages keine eigenen HTTP-Header erlaubt. Damit lässt sich `frame-ancestors` nicht setzen: Die Seite kann in fremde Seiten eingebettet werden (Clickjacking). Das Risiko ist gering, weil die App keine Aktionen mit Folgen außerhalb Ihres Geräts hat.
- dpRente ist eine Orientierung, keine Rentenauskunft (siehe README).
