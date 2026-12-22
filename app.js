/* dpRente – Oberfläche: Start. Die Teile stehen in app/ (vorher geladen, siehe index.html). Rechnet nichts selbst: alle Zahlen kommen aus calc.js. */
// Navigation: den Bereich markieren, in dem man gerade liest
const navZiele = [...document.querySelectorAll("nav a.ziel")];
let navPlan = 0;
function navMarkieren() {
  navPlan = 0;
  const grenze = window.innerHeight * 0.35;
  let aktuell = navZiele[0];
  for (const a of navZiele) { const s = document.querySelector(a.getAttribute("href")); if (s && s.getBoundingClientRect().top <= grenze) aktuell = a; }
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) aktuell = navZiele[navZiele.length - 1];
  for (const a of navZiele) if (a === aktuell) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current");
}
window.addEventListener("scroll", () => { if (!navPlan) navPlan = requestAnimationFrame(navMarkieren); }, { passive: true });
navMarkieren();

// Abschnitte beim Scrollen sanft einblenden; Diagramm wächst, sobald es sichtbar wird
if ("IntersectionObserver" in window && !ruhig()) {
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add("sichtbar"); io.unobserve(e.target); if (e.target.id === "frueher") draw(); } }, { threshold: 0.08 });
  for (const s of document.querySelectorAll("#daten, #mehr")) { s.classList.add("einblenden"); io.observe(s); }
}

// Farbschema: Umschalter Hell/Dunkel. Entspricht die Wahl dem System, wird nichts gespeichert (folgt dann wieder dem System).
const TKEY = "dprente.thema";
const sysHell = window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : null;
const istHell = () => { const t = document.documentElement.getAttribute("data-thema"); return t ? t === "hell" : !!(sysHell && sysHell.matches); };
function themaKnopf() {
  const hell = istHell();
  for (const b of document.querySelectorAll("button.thema")) {
    b.textContent = hell ? "☾ Dunkel" : "☀ Hell";
    b.setAttribute("aria-label", hell ? "Dunkel: zum dunklen Farbschema wechseln" : "Hell: zum hellen Farbschema wechseln");
  }
  draw();
}
for (const b of document.querySelectorAll("button.thema")) b.addEventListener("click", () => {
  const ziel = istHell() ? "dunkel" : "hell";
  const sys = sysHell && sysHell.matches ? "hell" : "dunkel";
  try { if (ziel === sys) localStorage.removeItem(TKEY); else localStorage.setItem(TKEY, ziel); } catch { /* */ }
  if (ziel === sys) document.documentElement.removeAttribute("data-thema"); else document.documentElement.setAttribute("data-thema", ziel);
  themaKnopf();
});
if (sysHell && sysHell.addEventListener) sysHell.addEventListener("change", themaKnopf);

// Großer Bildschirm mit Maus: Diagramm gleich offen zeigen (Platz ist da)
// Am großen Bildschirm mit Maus ist das Diagramm immer offen (auch nach Größenänderung des Fensters)
const breit = window.matchMedia ? window.matchMedia("(min-width:1200px) and (pointer:fine)") : null;
const diagrammOffen = () => { if (breit && breit.matches) $("f-box").open = true; };
diagrammOffen();
if (breit && breit.addEventListener) breit.addEventListener("change", diagrammOffen);
$("f-box").addEventListener("toggle", () => { if ($("f-box").open) draw(); else diagrammOffen(); });
let rz = 0; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(draw, 150); });

// Fokusrahmen um Aufklapp-Kästen nur bei Tastaturbedienung (Safari zeigt ihn sonst auch nach Klick)
document.addEventListener("keydown", (e) => { if (e.key === "Tab") document.documentElement.classList.add("tastatur"); });
// iOS zeigt den gedrückten Zustand (:active) nur, wenn es einen touchstart-Empfänger gibt
document.addEventListener("touchstart", () => {}, { passive: true });
document.addEventListener("pointerdown", () => document.documentElement.classList.remove("tastatur"));

extLinks();
$("wege").innerHTML = wegeHtml();
$("wiz-wege").innerHTML = wegeHtml();
quellen();
faq();
kvHinweis();
render();
themaKnopf();
erinnerungen();
let fertig = false; try { fertig = !!localStorage.getItem(WKEY); } catch { /* */ }
if (!gespeichert && !fertig) wizStart();

// Offline-Fähigkeit, wenn selbst gehostet (im Artefakt-Viewer nicht erlaubt)
if ("serviceWorker" in navigator && location.protocol === "https:") {
  try { navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {}); } catch { /* nicht erlaubt */ }
}
