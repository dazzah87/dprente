// Farbschema vor dem ersten Zeichnen setzen (kein Flackern). Erlaubt sind nur "hell" und "dunkel";
// ohne gespeicherte Wahl folgt die App der Systemeinstellung (prefers-color-scheme).
(function () {
  let t = null;
  try { t = localStorage.getItem("dprente.thema"); } catch { /* kein Speicher */ }
  if (t === "hell" || t === "dunkel") document.documentElement.setAttribute("data-thema", t);
})();
