/* dpRente – reine Hilfsfunktionen (Zahlen, CSV, Escaping). Ohne DOM, damit testbar. */
(function (root) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /** Deutsche und englische Schreibweise: "1.234,56", "1234,56", "1234.56", "1.250" → Zahl oder "" */
  function zahl(v) {
    let t = String(v ?? "").trim().replace(/[€%\s]/g, "");
    if (!t) return "";
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
    const n = Number(t);
    return Number.isFinite(n) ? n : "";
  }
  const zahlText = (n) => (n === "" || n == null ? "" : Number(n).toLocaleString("de-DE", { maximumFractionDigits: 2 }));

  /** CSV mit ; oder , als Trenner, Anführungszeichen und "" als Escape. Leere Zeilen entfallen. */
  function csvParse(text) {
    const first = String(text).split(/\r?\n/)[0] || "";
    const d = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ";" : ",";
    const rows = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === d) { row.push(cell); cell = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((c) => c.trim()));
  }

  const api = { esc, zahl, zahlText, csvParse };
  root.DP_UTIL = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
