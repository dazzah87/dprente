# Sicherheit

## Eine Sicherheitslücke melden
Bitte **nicht** als öffentliches Issue. Nutzen Sie stattdessen „Report a vulnerability“ unter dem Reiter **Security** dieses Repositorys (private Meldung an den Betreiber). Wir antworten so schnell wie möglich und nennen Sie auf Wunsch im Changelog.

## Was dpRente schützt
- **Keine Server-Seite.** Die App ist eine statische Seite. Es gibt keine Datenbank, kein Konto und keine API, an die Eingaben geschickt werden.
- **Daten nur im Browser.** Eingaben liegen im `localStorage` des Geräts. Beim Laden prüft `profilPruefen()` (util.js) jeden Wert: nur bekannte Felder, feste Wertebereiche, sonst wird verworfen. Das Farbschema (`dprente.thema`) wird nur übernommen, wenn es genau „hell“ oder „dunkel“ ist (theme.js).
- **Content-Security-Policy** in `index.html`: nur eigene Dateien (`'self'`), kein `unsafe-inline`, kein `unsafe-eval`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`.
- **Keine Fremd-Hosts.** Schrift, Icons und Skripte liegen im Repository. Es gibt kein CDN, keine Analyse und keine Werbung.
- **Ausgaben werden maskiert.** Dynamische Werte gehen über `esc()` oder `textContent`. Externe Links nur über `link()`: nur https, `rel="noopener noreferrer"`.
- **CSV-Import** bleibt lokal, ist auf 2 MB, 200 Zeilen und 30 Spalten begrenzt und übernimmt nur Zahlen in zwei feste Felder.
- **Service Worker** cacht nur Dateien derselben Herkunft.
- **Automatische Prüfungen** bei jedem Push (`.github/workflows/tests.yml`): `tests/sicherheit.test.js` prüft CSP, Inline-Code, Fremd-Hosts, Eingabeprüfung und Links.
- **Quellen-Wächter** (`.github/workflows/quellen-waechter.yml`) hat nur Leserechte auf den Code und darf Issues anlegen. Er ändert keine Dateien.

## Grenzen
- Wer Zugriff auf das entsperrte Gerät hat, kann die gespeicherten Werte sehen. „Beispielwerte laden“ löscht sie, ebenso das Löschen der Website-Daten im Browser.
- dpRente ist eine Orientierung, keine Rentenauskunft (siehe README).
