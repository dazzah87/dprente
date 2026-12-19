/* dpRente Version. Angezeigt wird „version (commit)“, z. B. 0.1 (a1b2c3d).
 * Bei jeder Veröffentlichung: „version“ erhöhen (0.1, 0.2, …), „datum“ setzen, „nummer“ um 1 erhöhen.
 * „nummer“ ist nur intern: Cache-Name des Service Workers und Update-Erkennung (muss immer steigen).
 * „commit“: Kurz-Hash des Commits mit den Änderungen, im zweiten Commit nachgetragen. */
self.DP_VERSION = { version: "0.19", commit: "07e993b", nummer: 38, datum: "2026-12-19" };
