// Browser-Test für Updates (Service Worker), aufgerufen von tests/e2e.js: nie Dateien aus zwei Versionen mischen.
// Eigener kleiner Server, der eine „alte“ und eine „neue“ Version ausliefert; in der neuen braucht app/ergebnis.js eine neue Funktion aus calc.js.
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path");
const root = path.join(__dirname, "..");
const TYP = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
// nur die Dateien der App ausliefern, nichts anderes aus dem Projektordner
const DATEIEN = new Set(["./sw.js", ...[...fs.readFileSync(path.join(root, "sw.js"), "utf8").matchAll(/"(\.\/[^"]+)"/g)].map((m) => m[1])]);
globalThis.self = globalThis; require("../version.js");
const NR = globalThis.DP_VERSION.nummer;

module.exports = async function updateTest(chromium, ok) {
  const stand = { neu: false, bremse: null };
  const srv = http.createServer((q, r) => {
    const p = "." + new URL(q.url, "http://x").pathname.replace(/\/$/, "/index.html");
    if (!DATEIEN.has(p)) { r.writeHead(404); r.end(); return; }
    let inhalt = fs.readFileSync(path.join(root, p));
    if (stand.neu) {
      if (p === "./version.js") inhalt = String(inhalt).replace(/nummer: \d+/, `nummer: ${NR + 1}`);
      if (p === "./calc.js") inhalt += "\nglobalThis.NUR_NEU = () => 1;";
      if (p === "./app/ergebnis.js") inhalt = "NUR_NEU();\n" + inhalt;
    }
    const senden = () => { r.writeHead(200, { "content-type": TYP[path.extname(p)], "cache-control": "max-age=600" }); r.end(inhalt); };
    if (stand.bremse === p) setTimeout(senden, 6000); else senden();
  });
  await new Promise((fertig) => srv.listen(0, fertig));
  const url = `http://localhost:${srv.address().port}/`;
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "dprente-update-"));
  // Browser je Start neu öffnen, wie eine App, die man schließt: sonst kommen Dateien aus dem Arbeitsspeicher
  let ctx, p, fehler;
  const start = async () => {
    ctx = await chromium.launchPersistentContext(ordner);
    p = await ctx.newPage(); fehler = [];
    p.on("pageerror", (e) => fehler.push(e.message));
    await p.goto(url, { waitUntil: "load" });
  };
  const zustand = () => p.evaluate(() => ({ nummer: window.DP_VERSION.nummer, calcNeu: typeof window.NUR_NEU === "function" }));
  const caches = () => p.evaluate(async () => (await window.caches.keys()).filter((k) => /^dprente-v\d+$/.test(k)).join());
  const cacheWird = async (nr) => { for (let i = 0; i < 80 && (await caches()) !== `dprente-v${nr}`; i++) await p.waitForTimeout(250); return (await caches()) === `dprente-v${nr}`; };
  const ganz = async (nr, text) => {
    const z = await zustand();
    ok(z.nummer === nr && z.calcNeu === (nr > NR) && !fehler.length, `Update: ${text} (${JSON.stringify(z)} ${fehler.join(" | ")})`);
  };
  try {
    await start();
    // die App meldet den Service Worker nur unter https an, hier von Hand
    await p.evaluate(async () => { await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }); await navigator.serviceWorker.ready; });
    ok(await cacheWird(NR), "Update: erste Version gespeichert"); await ctx.close();

    stand.neu = true; stand.bremse = "./calc.js";
    await start();
    await ganz(NR, "während die neue Version langsam lädt, läuft die alte vollständig");
    ok(await cacheWird(NR + 1), "Update: neue Version im Hintergrund geladen, alter Cache entfernt");
    await ctx.close();
    stand.bremse = null;
    await start(); await ganz(NR + 1, "beim nächsten Start läuft die neue Version vollständig"); await ctx.close();

    srv.closeAllConnections(); await new Promise((fertig) => srv.close(fertig));
    await start(); await ganz(NR + 1, "offline startet dieselbe vollständige Version");
  } finally {
    await ctx.close().catch(() => {});
    srv.closeAllConnections(); srv.close(() => {});
    fs.rmSync(ordner, { recursive: true, force: true });
  }
};
