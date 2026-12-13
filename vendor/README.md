# Fremdbibliotheken (selbst gehostet, keine CDN)

Nur für „Renteninformation einlesen“. Werden erst beim ersten Einlesen geladen, laufen vollständig im Browser.

| Ordner | Paket (npm) | Version | Lizenz |
|---|---|---|---|
| `pdfjs/` | pdfjs-dist (`build/pdf.min.mjs`, `build/pdf.worker.min.mjs`) | 6.5.438 | Apache-2.0 |
| `tesseract/` | tesseract.js (`dist/tesseract.min.js`, `dist/worker.min.js`) | 7.0.0 | Apache-2.0 |
| `tesseract-core/` | tesseract.js-core (nur LSTM-Varianten `*-lstm.wasm.js`) | 7.0.0 | Apache-2.0 |
| `tessdata/` | @tesseract.js-data/deu (`4.0.0_best_int/deu.traineddata.gz`, nur LSTM) | 1.0.0 | Apache-2.0 |

Die Dateien sind unverändert aus den npm-Paketen kopiert. Aktualisieren: Pakete mit `npm pack` holen, Dateien ersetzen, Version hier und in `version.js` erhöhen.
