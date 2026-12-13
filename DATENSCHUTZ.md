# Datenschutzhinweise für dpRente

Stand: 13.12.2026

## Kurz gesagt
- dpRente hat **keinen eigenen Server**. Ihre Eingaben (Geburtsdatum, Rentenwerte, Kinder, Betriebsrenten mit den von Ihnen vergebenen Namen usw.) werden **nur in Ihrem Browser** gespeichert (`localStorage`) und **nie übertragen**. Ebenfalls nur lokal gespeichert: ob der Einrichtungs-Assistent erledigt ist und, falls Sie umschalten, Ihr Farbschema (hell/dunkel).
- Es gibt **keine Cookies, kein Tracking, keine Analyse, keine Werbung** und keine Inhalte von Fremdanbietern (Schrift und Icons liegen in der App selbst).
- Gehostet wird die App bei **GitHub Pages**. GitHub verarbeitet beim Aufruf technische Daten (siehe unten).

## Verantwortlich
Betreiber des Repositorys [github.com/dazzah87/dprente](https://github.com/dazzah87/dprente). Vollständige Angaben zum Verantwortlichen werden ergänzt. Bis dahin erreichen Sie den Betreiber über die Issues dieses Repositorys oder die private Meldefunktion unter „Security“.

## Welche Daten wo verarbeitet werden

### 1. Ihre Eingaben (nur auf Ihrem Gerät)
Die Werte aus Ihrer Renteninformation und die optionalen Angaben werden im Speicher Ihres Browsers abgelegt, damit Sie sie beim nächsten Öffnen nicht neu eingeben müssen. Sie verlassen Ihr Gerät nicht. Eine CSV-Datei aus der Digitalen Rentenübersicht wird ebenfalls nur im Browser gelesen und nicht hochgeladen.

**Löschen:** „Beispielwerte laden“ löscht Ihre eingegebenen Werte; die Einstellungen Farbschema und „Assistent erledigt“ bleiben. Alles löschen Sie, indem Sie die Website-Daten für `dazzah87.github.io` im Browser löschen.

### 2. Hosting durch GitHub Pages
Beim Aufruf der App überträgt Ihr Browser technisch notwendige Daten an GitHub (z. B. IP-Adresse, Zeitpunkt, aufgerufene Datei, Browserkennung). Laut GitHub wird dabei „the visitor's IP address is logged and stored for security purposes“ ([GitHub Docs: Data collection](https://docs.github.com/en/pages/getting-started-with-github-pages/about-github-pages#data-collection)). Einzelheiten: [GitHub General Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). Rechtsgrundlage ist das berechtigte Interesse an einer sicheren, erreichbaren Bereitstellung (Art. 6 Abs. 1 lit. f DSGVO). GitHub ist ein Anbieter mit Sitz in den USA.

### 3. Versionsprüfung
Beim Start lädt die App die Datei `version.js` erneut von derselben Adresse, um zu prüfen, ob es eine neuere Version gibt. Dabei werden nur die unter Punkt 2 genannten technischen Daten an GitHub übertragen, keine Eingaben.

### 4. Offline-Speicher
Ein Service Worker speichert die Dateien der App auf Ihrem Gerät, damit sie offline startet. Er speichert keine Eingaben und lädt nichts von Fremd-Hosts.

### 5. Links zu anderen Seiten
Links zu Gesetzen, zur Deutschen Rentenversicherung, zur Digitalen Rentenübersicht usw. öffnen die jeweilige Seite. Dort gelten deren Datenschutzhinweise. dpRente gibt dabei keinen Referrer weiter (`no-referrer`).

## Ihre Rechte
Sie haben nach der DSGVO das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch (Art. 15 bis 21 DSGVO) sowie das Recht auf Beschwerde bei einer Datenschutz-Aufsichtsbehörde (Art. 77 DSGVO). Da dpRente selbst keine Ihrer Eingaben erhält, betreffen diese Rechte gegenüber dem Betreiber praktisch nur Daten, die Sie über GitHub (Issues) selbst mitteilen. Für die Server-Protokolle ist GitHub zuständig.

---
Diese Hinweise beschreiben die technische Funktionsweise der App. Sie sind keine Rechtsberatung.
