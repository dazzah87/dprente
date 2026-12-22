/* dpRente – Oberfläche, Teil „FAQ und Quellen“. Klassisches Skript ohne Build-Schritt: alle Teile in app/ teilen sich
 * den globalen Gültigkeitsbereich (Reihenfolge in index.html), app.js startet am Ende. Rechnet nichts selbst. */
// ---- FAQ: jede Antwort mit Quelle ----
// Werte und FAQ für das Jahr von „heute“ (Freibetrag Betriebsrenten u. a. wechseln am 1. Januar), gebaut in faq.js
const FW = window.DP_FAQ_BAUEN(Number(heute.slice(0, 4)));
function faq() {
  const L = (q) => link(q.url, q.titel);
  // Direktlinks in den „Wo steht das?“-Hinweisen: nur feste Quellen aus faq.js, über link()
  // Zahlen in festen Texten aus params.js (über faq.js), Vorgabe im HTML nur als Rückfall
  document.querySelectorAll("[data-wert]").forEach((e) => { const w = FW.W[e.dataset.wert]; if (w != null) e.textContent = String(w).replace(/ %/g, "\u00a0%"); });
  document.querySelectorAll("[data-quelle]").forEach((e) => { const q = (window.DP_QUELLEN || {})[e.dataset.quelle]; if (q) e.innerHTML = link(q.url, q.titel); });
  $("faq-list").className = "faq";
  // Nach Thema gruppiert, kompakt: nur die Fragen sichtbar, Antwort per Antippen
  const themen = [...new Set(FW.FAQ.map((f) => f.thema))];
  $("faq-list").innerHTML = themen.map((t) => `<div class="thema"><h3>${esc(t)}</h3>${FW.FAQ.filter((f) => f.thema === t).map((f) => `<details><summary>${esc(f.frage)}</summary><div class="a"><p>${f.antwort}</p><p class="q">Quelle: ${f.quellen.map(L).join(", ")}</p></div></details>`).join("")}</div>`).join("");
}

function quellen() {
  $("q-stand").textContent = `Stand der Werte: ${P.stand.split("-").reverse().join(".")}. Entwürfe werden angezeigt, aber nicht verrechnet.`;
  const pr = (x) => C.pct(x, 2);
  const pk = (x) => (x * 100).toLocaleString("de-DE", { maximumFractionDigits: 2 }) + " Punkte";
  const ganz = (x) => x.toLocaleString("de-DE") + " €";
  const z = [
    ...P.rentenwerte.map((r) => ["Aktueller Rentenwert ab " + r.ab.split("-").reverse().join("."), eur2(r.wert), r.status, [r.quelle, r.quelle2].filter(Boolean)]),
    ["Rentenartfaktor Altersrente", C.num(P.rentenartfaktor.wert, 1), P.rentenartfaktor.status, P.rentenartfaktor.quelle],
    ["Zugangsfaktor je Monat früher / später", `− ${C.num(P.zugangsfaktor.proMonatFrueher, 3)} / + ${C.num(P.zugangsfaktor.proMonatSpaeter, 3)}`, P.zugangsfaktor.status, P.zugangsfaktor.quelle],
    ["Rentenbeginn", "Monat, zu dessen Beginn das Alter erreicht ist", P.rentenbeginn.status, P.rentenbeginn.quelle],
    ["Regelaltersgrenze ab Jahrgang 1964", `${P.regelalter.ab1964[0]} Jahre`, P.regelalter.status, P.regelalter.quelle],
    ["Langjährig Versicherte (35 J.)", `abschlagsfrei ${P.langjaehrig.ab1964[0]}, frühestens ${P.langjaehrig.fruehestens[0]}`, P.langjaehrig.status, P.langjaehrig.quelle],
    ["Schwerbehinderte (35 J.)", `abschlagsfrei ${P.schwerbehindert.ab1964.grenze[0]}, frühestens ${P.schwerbehindert.ab1964.frueh[0]}`, P.schwerbehindert.status, P.schwerbehindert.quelle],
    ["Besonders langjährig (45 J.)", `abschlagsfrei ${P.besondersLangjaehrig.ab1964[0]}, nicht früher`, P.besondersLangjaehrig.status, P.besondersLangjaehrig.quelle],
    ["KV allgemeiner Beitragssatz", pr(P.kv.allgemein.wert), P.kv.allgemein.status, P.kv.allgemein.quelle],
    ["KV Anteil Rentner", "Hälfte inkl. Zusatzbeitrag", P.kv.anteilRentner.status, P.kv.anteilRentner.quelle],
    ...P.kv.zusatzDurchschnitt.map((zb) => [`KV durchschnittlicher Zusatzbeitrag ${zb.jahr}`, pr(zb.wert), zb.status, zb.quelle]),
    ...P.versorgung.bezugsgroessen.map((b) => [`Bezugsgröße ${b.jahr} je Monat (ab 1. Januar ${b.jahr})`, eur2(b.wert), b.status, [b.quelle, b.quelle2].filter(Boolean)]),
    // Wert wie in der Rechnung (Anteil der Bezugsgröße des Jahres), damit Tabelle und Rechnung nie auseinanderlaufen
    ["Betriebsrenten: KV-Freibetrag (einmal für alle)", eur2(C.freibetragKV(Number(heute.slice(0, 4)))), P.versorgung.freibetragKV.status, [P.versorgung.freibetragKV.quelle, P.versorgung.freibetragKV.quelle2]],
    ["Betriebsrenten: KV-Satz", "allgemeiner Satz + Zusatzbeitrag, voll", P.versorgung.kvVollerSatz.status, P.versorgung.kvVollerSatz.quelle],
    ["Betriebsrenten: PV", "ganzer Betrag über 1/20 der Bezugsgröße", P.versorgung.pvGanzUeberGrenze.status, P.versorgung.pvGanzUeberGrenze.quelle],
    ["VBL / Zusatzversorgung öffentlicher Dienst", "zählt wie Betriebsrente", P.versorgung.zusatzversorgungZaehlt.status, P.versorgung.zusatzversorgungZaehlt.quelle],
    ["Privat krankenversichert: Zuschuss der Rentenversicherung", "halber allg. Satz + halber Ø-Zusatzbeitrag, höchstens ½ Beitrag", P.kv.pkvZuschuss.status, P.kv.pkvZuschuss.quelle],
    ["VBL: Kürzung bei früherem Beginn", pr(P.versorgung.vblAbschlagJeMonat.wert) + " je Monat, höchstens " + pr(P.versorgung.vblAbschlagHoechstens.wert), P.versorgung.vblAbschlagJeMonat.status, P.versorgung.vblAbschlagJeMonat.quelle],
    ["Ertragsanteil (§ 22 EStG), Beginn mit 60 / 63 / 67 / 70 / 75", [60, 63, 67, 70, 75].map(a => P.steuer.ertragsanteil.tabelle[a] + " %").join(" / "), P.steuer.ertragsanteil.status, P.steuer.ertragsanteil.quelle],
    ["PV Beitragssatz (Rentner allein)", pr(P.pv.satz.wert), P.pv.satz.status, P.pv.satz.quelle],
    ["PV Zuschlag kinderlos", "+ " + pk(P.pv.kinderlosZuschlag.wert), P.pv.kinderlosZuschlag.status, P.pv.kinderlosZuschlag.quelle],
    [`PV Zuschlag kinderlos ab ${P.pv.kinderlosZuschlagEntwurf.jahr}`, "+ " + pk(P.pv.kinderlosZuschlagEntwurf.wert), P.pv.kinderlosZuschlagEntwurf.status, P.pv.kinderlosZuschlagEntwurf.quelle],
    [`PV Abschlag je Kind (${P.pv.abschlagJeKind.abKind}.–${P.pv.abschlagJeKind.bisKind}., unter ${P.pv.abschlagJeKind.unterAlter})`, "− " + pk(P.pv.abschlagJeKind.wert), P.pv.abschlagJeKind.status, P.pv.abschlagJeKind.quelle],
    ["Besteuerungsanteil", `${pr(C.besteuerungsanteil(2026))} (2026), + ${pk(P.steuer.besteuerungsanteil.schritt)} je Jahr, 100 % ab ${P.steuer.besteuerungsanteil.vollAb}`, P.steuer.besteuerungsanteil.status, [P.steuer.besteuerungsanteil.quelle, P.steuer.besteuerungsanteil.quelle2]],
    ["Werbungskosten-Pauschbetrag", ganz(P.steuer.werbungskostenPauschale.wert), P.steuer.werbungskostenPauschale.status, P.steuer.werbungskostenPauschale.quelle],
    ["Sonderausgaben-Pauschbetrag", ganz(P.steuer.sonderausgabenPauschale.wert), P.steuer.sonderausgabenPauschale.status, P.steuer.sonderausgabenPauschale.quelle],
    ["KV/PV als Sonderausgaben", "voll", P.steuer.vorsorgeKvPv.status, P.steuer.vorsorgeKvPv.quelle],
    ...P.steuer.tarife.map((t) => [`Grundfreibetrag ${t.jahr}`, ganz(t.grundfreibetrag), t.status, t.quelle]),
    // Entwurf nur zeigen, solange für sein Jahr noch kein gültiger Tarif eingetragen ist (sonst doppelte Zeile)
    ...(P.steuer.tarife.some((t) => t.jahr === P.steuer.grundfreibetragEntwurf.jahr && t.status !== "entwurf") ? [] :
      [[`Grundfreibetrag ${P.steuer.grundfreibetragEntwurf.jahr}`, ganz(P.steuer.grundfreibetragEntwurf.wert), P.steuer.grundfreibetragEntwurf.status, P.steuer.grundfreibetragEntwurf.quelle]]),
    ["Soli-Freigrenze", ganz(P.steuer.soliFreigrenze.wert) + " Einkommensteuer", P.steuer.soliFreigrenze.status, P.steuer.soliFreigrenze.quelle],
    ["Paare, gemeinsame Steuererklärung: Splitting-Verfahren", `${P.steuer.splitting.wert} × Steuer auf die Hälfte des gemeinsamen zu versteuernden Einkommens`, P.steuer.splitting.status, P.steuer.splitting.quelle],
    ["Soli-Freigrenze bei Splitting", ganz(P.steuer.soliFreigrenzeSplitting.wert) + " Einkommensteuer", P.steuer.soliFreigrenzeSplitting.status, P.steuer.soliFreigrenzeSplitting.quelle],
  ];
  const label = { gesetz: "Gesetz", festgelegt: "festgelegt", entwurf: "Entwurf, nicht verrechnet" };
  $("q-tab").tBodies[0].innerHTML = z.map(([n, v, s, q]) => `<tr><td>${esc(n)}</td><td class="n">${esc(v)}</td><td>${esc(label[s] || s)}</td><td>${[].concat(q).map((x) => link(x.url, x.titel)).join(", ")}</td></tr>`).join("");
}

// Bei Eingaben den gewählten Rentenbeginn behalten, wenn es ihn noch gibt (wunschMi)
