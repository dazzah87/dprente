# Entwicklung mit KI (Claude)

dpRente wurde mit Unterstützung von **Claude**, einem KI-Modell von Anthropic, entwickelt. Code, Tests, Texte, Logo und Dokumentation sind im Dialog mit dem Betreiber entstanden. Commits, an denen Claude beteiligt war, tragen die Zeile `Co-Authored-By: Claude …`.

## Wie Fehler durch KI vermieden werden
- **Keine erfundenen Werte.** Jeder Rechenwert steht nur in `params.js`, mit Status und Quelle. Für jeden Wert gibt es in `belege.json` ein **wörtliches Zitat** aus einer geöffneten Quelle: Gesetz oder Behörde, vereinzelt eine Krankenkasse (AOK, TK) oder die VBL-Satzung.
- **Tests erzwingen das.** `tests/belege.test.js` schlägt fehl, wenn ein Wert in `params.js` vom Beleg abweicht, ein Zitat die Zahl nicht enthält oder ein Wert ohne Beleg dasteht.
- **Entwürfe werden nicht verrechnet.** Geplante Gesetzesänderungen werden nur angezeigt.
- **Quellen-Wächter.** Eine GitHub Action prüft zweimal pro Woche, ob die Zitate noch an der Quelle stehen, und meldet Abweichungen als Issue. Sie ändert keine Werte.
- **Regeln für die KI** stehen in `CLAUDE.md` und `.claude/rules/`.

## Was die KI nicht bekommt
Die App sendet keine Nutzerdaten an Claude, Anthropic oder sonst jemanden. Die KI wurde nur beim Entwickeln eingesetzt, nicht im Betrieb der App.

dpRente ist eine Orientierung, keine Rentenauskunft. Verbindlich ist allein die Rentenauskunft der Deutschen Rentenversicherung.
