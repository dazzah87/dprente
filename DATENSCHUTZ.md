# Datenschutzhinweise für dpRente

Stand: 25.12.2026

## Kurz gesagt
- dpRente hat **keinen eigenen Server**. Ihre Eingaben (Geburtsdatum, Rentenwerte, Kinder, Betriebsrenten mit den von Ihnen vergebenen Namen usw.) werden **nur in Ihrem Browser** gespeichert (`localStorage`) und **nie übertragen**. Ebenfalls nur lokal gespeichert: ob der Einrichtungs-Assistent erledigt ist, falls Sie umschalten Ihr Farbschema (hell/dunkel), welchen Rentenwert Sie zuletzt gesehen haben und für welche Renteninformation (Datum des Schreibens) Sie die Erinnerung mit „Ausblenden“ ausgeblendet haben. Tragen Sie eine Partnerin oder einen Partner ein, werden auch deren Angaben nur in Ihrem Browser gespeichert; bitte nur mit deren Einverständnis. Ebenso lokal: ob Sie „Verheiratet oder eingetragene Lebenspartnerschaft“ angehakt haben. In Safari zusätzlich, ob Sie den Hinweis auf das Löschen der Angaben ausgeblendet haben. Nach „Jetzt aktualisieren“ merkt sich der Tab kurz die erwartete Versionsnummer (`sessionStorage`, endet mit dem Tab).
- Gemeinsame Adresse: Die App liegt unter `dazzah87.github.io`. Der Browser trennt gespeicherte Daten nach dieser Adresse, nicht nach dem Pfad `/dprente/`. Eine andere Website desselben GitHub-Kontos unter `dazzah87.github.io/…` könnte deshalb technisch die in dpRente gespeicherten Angaben lesen.
- Es gibt **keine Cookies, kein Tracking, keine Analyse, keine Werbung** und keine Inhalte von Fremdanbietern (Schrift und Icons liegen in der App selbst).
- Gehostet wird die App bei **GitHub Pages**. GitHub verarbeitet beim Aufruf technische Daten (siehe unten).

## Verantwortlich
Betreiber des Repositorys [github.com/dazzah87/dprente](https://github.com/dazzah87/dprente). Vollständige Angaben zum Verantwortlichen werden ergänzt. Bis dahin erreichen Sie den Betreiber über die Issues dieses Repositorys oder die private Meldefunktion unter „Security“.

## Welche Daten wo verarbeitet werden

### 1. Ihre Eingaben (nur auf Ihrem Gerät)
Die Werte aus Ihrer Renteninformation und die optionalen Angaben werden im Speicher Ihres Browsers abgelegt, damit Sie sie beim nächsten Öffnen nicht neu eingeben müssen. Sie verlassen Ihr Gerät nicht. Eine CSV-Datei aus der Digitalen Rentenübersicht wird ebenfalls nur im Browser gelesen und nicht hochgeladen.

**Löschen durch Safari:** Safari kann die gespeicherten Angaben löschen, wenn Sie dpRente 7 Tage lang nicht benutzen. Das gilt nicht, wenn Sie die App vom Home-Bildschirm öffnen ([WebKit: Tracking Prevention](https://webkit.org/tracking-prevention/)).

**Sicherung:** „Angaben sichern“ erstellt auf Ihrem Gerät eine Datei (.json) mit allen Angaben, auch denen der Partnerin oder des Partners. Die Datei ist **nicht verschlüsselt** und wird nicht übertragen; wo Sie sie ablegen (z. B. in einem Cloud-Speicher), liegt bei Ihnen. „Sicherung laden“ liest die Datei nur im Browser. „Meine Angaben löschen“ löscht diese Datei nicht.

**Löschen:** „Meine Angaben löschen“ (unter „Meine Daten“, mit Rückfrage) löscht Ihre eingegebenen Werte und die der Partnerin oder des Partners; es bleiben: Farbschema, „Assistent erledigt“, der ausgeblendete Safari-Hinweis und welchen Rentenwert (amtlicher Stand) Sie zuletzt gesehen haben. Alles löschen Sie, indem Sie die Website-Daten für `dazzah87.github.io` im Browser löschen.

### 2. Hosting durch GitHub Pages
Beim Aufruf der App überträgt Ihr Browser technisch notwendige Daten an GitHub (z. B. IP-Adresse, Zeitpunkt, aufgerufene Datei, Browserkennung). Laut GitHub wird dabei „the visitor's IP address is logged and stored for security purposes“ ([GitHub Docs: Data collection](https://docs.github.com/en/pages/getting-started-with-github-pages/about-github-pages#data-collection)). Einzelheiten: [GitHub General Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). Rechtsgrundlage ist das berechtigte Interesse an einer sicheren, erreichbaren Bereitstellung (Art. 6 Abs. 1 lit. f DSGVO). GitHub ist ein Anbieter mit Sitz in den USA.

### 3. Versionsprüfung
Beim Start lädt die App die Datei `version.js` erneut von derselben Adresse, um zu prüfen, ob es eine neuere Version gibt. Dabei werden nur die unter Punkt 2 genannten technischen Daten an GitHub übertragen, keine Eingaben.

### 4. Renteninformation einlesen (PDF oder Foto)
Wenn Sie eine Renteninformation als PDF oder Foto wählen, liest die App die Datei **nur in Ihrem Browser**: den Text eines PDF mit pdf.js, ein Foto mit der Texterkennung Tesseract.js. Beide Bibliotheken und das deutsche Sprachmodell liegen in der App selbst (Ordner `vendor/`) und werden von GitHub Pages geladen, nicht von Dritten. Die Datei und der erkannte Text werden **nicht gespeichert und nicht übertragen**. Gespeichert werden nur die Werte, die Sie nach Kontrolle mit „Übernehmen“ ins Formular schreiben (wie unter Punkt 1). Zur Kontrolle zeigt die App einige weitere Angaben aus dem Schreiben an (Entgeltpunkte, Erwerbsminderungsrente, Rentenbeginn, bisher gezahlte Beiträge); diese werden nicht gespeichert. Ihr Schreiben enthält weitere persönliche Angaben (Name, Anschrift, Versicherungsnummer); die App liest sie mit, verwendet sie aber nicht.

### 5. Offline-Speicher
Ein Service Worker speichert die Dateien der App auf Ihrem Gerät, damit sie offline startet. Er speichert keine Eingaben und lädt nichts von Fremd-Hosts. Die Bibliotheken zum Einlesen werden erst beim ersten Einlesen geladen und dann ebenfalls auf dem Gerät gespeichert. Gespeichert wird jede Datei nur einmal, ohne Zusätze in der Adresse.

### 6. Drucken und Kalender-Erinnerung
„Drucken oder als PDF“ öffnet den Druckdialog Ihres Browsers mit einer Zusammenfassung. „Erinnerung in den Kalender“ erzeugt auf Ihrem Gerät eine Kalenderdatei (.ics) mit jährlichen Terminen (neuer Rentenwert zum 1. Juli, neue Renteninformation) und lädt sie herunter. Beides geschieht nur auf Ihrem Gerät; was Sie mit der PDF- oder Kalenderdatei tun (z. B. in einen Cloud-Kalender importieren), liegt bei Ihnen. Die Kalenderdatei enthält keine Rentenbeträge und kein Geburtsdatum.

### 7. Links zu anderen Seiten
Links zu Gesetzen, zur Deutschen Rentenversicherung, zur Digitalen Rentenübersicht usw. öffnen die jeweilige Seite. Dort gelten deren Datenschutzhinweise. dpRente gibt dabei keinen Referrer weiter (`no-referrer`).

## Ihre Rechte
Sie haben nach der DSGVO das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch (Art. 15 bis 21 DSGVO) sowie das Recht auf Beschwerde bei einer Datenschutz-Aufsichtsbehörde (Art. 77 DSGVO). Da dpRente selbst keine Ihrer Eingaben erhält, betreffen diese Rechte gegenüber dem Betreiber praktisch nur Daten, die Sie über GitHub (Issues) selbst mitteilen. Für die Server-Protokolle ist GitHub zuständig.

---
Diese Hinweise beschreiben die technische Funktionsweise der App. Sie sind keine Rechtsberatung.
