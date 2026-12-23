# Fremdbibliotheken (selbst gehostet, keine CDN)

Nur für „Renteninformation einlesen“. Werden erst beim ersten Einlesen geladen, laufen vollständig im Browser.

| Ordner | Paket (npm) | Version | Lizenz |
|---|---|---|---|
| `pdfjs/` | pdfjs-dist (`build/pdf.min.mjs`, `build/pdf.worker.min.mjs`) | 6.5.438 | Apache-2.0 |
| `tesseract/` | tesseract.js (`dist/tesseract.min.js`, `dist/worker.min.js`) | 7.0.0 | Apache-2.0 |
| `tesseract-core/` | tesseract.js-core (nur LSTM-Varianten `*-lstm.wasm.js`) | 7.0.0 | Apache-2.0 |
| `tessdata/` | @tesseract.js-data/deu (`4.0.0_best_int/deu.traineddata.gz`, nur LSTM) | 1.0.0 | Apache-2.0 |

Die Dateien sind unverändert aus den npm-Paketen kopiert. Aktualisieren: Pakete mit `npm pack` holen, Dateien ersetzen, dann die Version in der Tabelle oben und im Cache-Namen `VENDOR` in `sw.js` eintragen, die Prüfsummen unten erneuern und die App-Version in `version.js` erhöhen. Der Quellen-Wächter (`scripts/quellen-waechter.js`) liest die Tabelle oben und meldet wöchentlich neuere Versionen auf npm und Sicherheitsmeldungen zur eingebauten Version; die Spalte „Version“ muss deshalb stimmen.

## Prüfsummen (SHA-256)

Gegen die npm-Pakete der oben genannten Versionen geprüft. `tests/sicherheit.test.js` vergleicht die Dateien mit dieser Liste; nach einem Update die Liste neu erzeugen (`sha256sum`) und wieder gegen `npm pack` prüfen.

- `0d542e0c8804e39aa7f37eb00da5a762149dc682d7829451287e11b938e94594` vendor/pdfjs/LICENSE
- `3a88402882cfa3e7e72c2c9b5149f52f0f88baf1c5b62aa11a41abdbc2072440` vendor/pdfjs/pdf.min.mjs
- `1e64c8240e54735ec5913b37acd5134747799cb8c6bb3777c70adbc01232d2aa` vendor/pdfjs/pdf.worker.min.mjs
- `306c4280d0cbed46fbff727486bd43b92730181bae80f56941a091f363bdf28b` vendor/tessdata/deu.traineddata.gz
- `c6596eb7be8581c18be736c846fb9173b69eccf6ef94c5135893ec56bd92ba08` vendor/tesseract-core/LICENSE
- `eef5f8b2f8e20e150680b20adaec4a60babafee3adbe8a94583c81fee46e8680` vendor/tesseract-core/tesseract-core-lstm.wasm.js
- `861a536cf9ef8e63cb644d57bab39c388f37f7d6b6f60024b741c5f6b39a59b3` vendor/tesseract-core/tesseract-core-relaxedsimd-lstm.wasm.js
- `c58b46a4c796c0b8afccf77591d5b875b6896b45d402bbce8caa6f5362447b38` vendor/tesseract-core/tesseract-core-simd-lstm.wasm.js
- `b40930bbcf80744c86c46a12bc9da056641d722716c378f5659b9e555ef833e1` vendor/tesseract/LICENSE.md
- `000c27d9cd0def655f77b36c72a389c0ab13793aa31cb4d7aab56d09c0afbc7e` vendor/tesseract/tesseract.min.js
- `576b7df7e3393e137e51849357c9adb53fe7ac1bb69bfa06cf3d61520f182c6d` vendor/tesseract/worker.min.js
