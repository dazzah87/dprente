/* dpRente – Oberfläche, Teil „Ergebnis, früher in Rente, Rechenweg, Diagramm“. Klassisches Skript ohne Build-Schritt: alle Teile in app/ teilen sich
 * den globalen Gültigkeitsbereich (Reihenfolge in index.html), app.js startet am Ende. Rechnet nichts selbst. */
// Hinweis, wenn Rechenwerte inzwischen abgelöst sein müssten (Bildschirm #h-veraltet und Druck)
function veraltetHinweis(r) {
  return `Noch gerechnet mit: ${r.veraltet.join(", ")}. Neuere Werte sind hier noch nicht eingetragen.`;
}
function render() {
  const p = fuerRechnung(profil);
  $("fehler").hidden = true;
  kurz(profil);
  $("beispiel").hidden = !istBeispiel || aktiv !== 0;
  personWahl();
  paar();
  safariHinweis();
  const { fehlt, ids, vertauscht } = offen(profil);
  markieren(istBeispiel && aktiv === 0 ? [] : ids);
  if (letzteFehler.length) { ohneErgebnis(letzteFehler.join(" ")); return; }
  if (fehlt.length) { ohneErgebnis("Noch offen: " + fehlt.join(", ") + "."); return; }
  if (vertauscht) { ohneErgebnis("Die Hochrechnung ist kleiner als die Rentenanwartschaft. Bitte prüfen: die Rentenanwartschaft ist der kleinere Betrag, die Hochrechnung der größere."); return; }
  const rw = C.rentenwertAm(p.ri_datum);
  // Rentenwert des Briefs und heutiger Wert klar trennen: die Erhöhung seit dem Brief rechnet die App selbst dazu
  const rwHeute = C.rentenwertAm(heute), eigenRw = profil.ri_rentenwert !== "" && profil.ri_rentenwert != null;
  const seit = rwHeute && (eigenRw ? Number(profil.ri_rentenwert) : rw && rw.wert) !== rwHeute.wert ? ` Heute gilt ${eur2(rwHeute.wert)}; die Erhöhung seit dem Schreiben rechnet die App selbst dazu.` : "";
  $("rw-hint").textContent = eigenRw ? `Wert zum Datum Ihres Schreibens.${seit}` : rw ? `Leer lassen: die App setzt ${eur2(rw.wert)} ein, den Wert zum Datum Ihres Schreibens.${seit}` : "Für dieses Datum ist kein Rentenwert hinterlegt: bitte aus dem Schreiben eintragen.";
  liste = C.szenarien(p);
  if (liste[0] && liste[0].fehler) { ohneErgebnis(liste[0].fehler); return; }
  const G = C.grenzen(p.geburtsdatum);
  regelIdx = liste.findIndex((r) => r.beginnMi === G.regel.monat);
  if (regelIdx < 0) { ohneErgebnis("Die Regelaltersgrenze liegt in der Vergangenheit. dpRente rechnet für künftige Rentenbeginne."); return; }
  if (!liste[regelIdx].moeglich) { ohneErgebnis(`Eine Altersrente ist nicht möglich: ${liste[regelIdx].arten[0].grund}. Bitte die Versicherungsjahre prüfen.`); return; }
  $("h-offen").hidden = true;
  const sl = $("f-slider");
  sl.disabled = false;
  sl.max = liste.length - 1;
  // Markierungen am Regler: frühestmöglich, frühestens ohne Abschlag, Regelaltersgrenze
  $("f-marken").innerHTML = ziele().map(([t, i]) => `<option value="${i}" label="${esc(t)}"></option>`).join("");
  const wunsch = wunschMi == null ? -1 : liste.findIndex((r) => r.beginnMi === wunschMi);
  if (wunsch >= 0) idx = wunsch;
  else if (idx > liste.length - 1 || idx === 0) idx = firstPossible();
  sl.value = idx;
  hero(liste[regelIdx], p);
  frueher();
}
// Fehlende Pflichtangaben: Texte für die Meldung und die Felder, die rot umrandet werden
// (eine Prüfung für Ergebnis, Assistent und Paare: pflichtPruefen in util.js)
const offen = (p) => pflichtPruefen(p, datumHinweis("geburtsdatum"));
function markieren(ids) {
  for (const id of ["geburtsdatum", "ri_datum", "ri_anwartschaft", "ri_prognose", "wartezeit_heute"]) {
    if (ids.includes(id)) $(id).setAttribute("aria-invalid", "true"); else $(id).removeAttribute("aria-invalid");
  }
}
function firstPossible() { const i = liste.findIndex((r) => r.moeglich); return i < 0 ? regelIdx : i; }
// Kurzfassung der Angaben, damit das Formular zugeklappt bleiben kann
function kurz(p) {
  const teile = [];
  if (p.geburtsdatum) teile.push(`geboren ${datumText(p.geburtsdatum)}`);
  if (p.ri_anwartschaft !== "") teile.push(`Anwartschaft ${eur(Number(p.ri_anwartschaft))}`);
  if (p.ri_prognose !== "") teile.push(`Hochrechnung ${eur(Number(p.ri_prognose))}`);
  if (p.wartezeit_heute !== "") teile.push(`${zahlText(p.wartezeit_heute)} Versicherungsjahre`);
  const bavN = (p.betriebsrenten || []).filter((e) => e.betrag !== "").length;
  if (bavN) teile.push(`${bavN} weitere Rente${bavN > 1 ? "n" : ""}`);
  if (p.kv_art === "pkv") teile.push("privat krankenversichert");
  $("d-kurz").textContent = istBeispiel && aktiv === 0 ? "Beispielwerte. Tragen Sie Ihre eigenen Werte ein." : teile.length ? `${aktiv ? "Angaben Partner/in" : "Ihre Angaben"}: ${teile.join(" · ")}` : aktiv ? "Noch keine Angaben für Partner/in." : "Noch keine Angaben.";
}

// Zahl weich hochzählen (nur Anzeige; ohne Animation sofort der Endwert)
const ruhig = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const zaehler = new WeakMap(); // Element → { ziel, wert }; wert = Zahl, die gerade auf dem Bildschirm steht
function zaehle(el, ziel, sofort) {
  if (ziel == null) { zaehler.delete(el); el.textContent = "nicht möglich"; return; }
  const alt = zaehler.get(el);
  if (alt && alt.ziel === ziel && !sofort) return; // läuft schon dorthin oder steht dort
  // Von der sichtbaren Zahl aus weiterzählen, nicht vom alten Ziel (sonst springt sie beim Umentscheiden)
  const von = alt ? alt.wert : 0, lauf = { ziel, wert: ziel };
  zaehler.set(el, lauf);
  if (sofort || ruhig() || Math.round(von) === Math.round(ziel)) { el.textContent = eur(ziel); return; }
  lauf.wert = von;
  el.textContent = eur(Math.round(von)); // sofort, nicht erst im nächsten Bild: sonst steht dort noch „–“
  const t0 = performance.now(), dauer = 700;
  const schritt = (t) => {
    if (zaehler.get(el) !== lauf) return; // neuer Wert kam dazwischen
    const k = Math.min(1, Math.max(0, (t - t0) / dauer)), e = 1 - Math.pow(1 - k, 3);
    lauf.wert = k < 1 ? von + (ziel - von) * e : ziel;
    el.textContent = eur(Math.round(lauf.wert));
    if (k < 1) requestAnimationFrame(schritt);
  };
  requestAnimationFrame(schritt);
}

function hero(r, p) {
  zaehle($("h-netto"), r.netto);
  $("h-brutto").textContent = eur(r.bruttoGesamt);
  // Warum mehr als im Brief: die Rentenerhöhungen seit dem Datum des Schreibens sind eingerechnet
  const hb = $("h-brief");
  hb.hidden = !(r.erhoehungSeitBrief > 0);
  hb.textContent = hb.hidden ? "" : `Gesetzliche Rente ${eur(r.brutto)} = ${eur(r.briefRente)} Hochrechnung laut Brief + ${eur(r.erhoehungSeitBrief)} Rentenerhöhung seit dem Brief (Rentenwert ${eur2(r.rwRi)} → ${eur2(r.rwAkt)}).`;
  // Ab dem 1. Januar oder 1. Juli, solange die neuen Werte noch nicht belegt eingetragen sind
  const hv = $("h-veraltet");
  hv.hidden = !r.veraltet.length;
  hv.textContent = hv.hidden ? "" : veraltetHinweis(r);
  $("h-beginn").textContent = datumLang(r.beginn);
  $("h-alter").textContent = alterMit(r.grenzen.regel.alter);
  $("h-ep").textContent = C.num(r.ep, 2);
  // Gestapelter Balken: was vom Brutto bleibt (Netto) und was abgeht
  const teile = [["s-netto", r.netto, "Netto"], ["s-kv", r.kvGesamt, "Krankenvers."], ["s-pv", r.pvGesamt, "Pflegevers."], ["s-st", r.steuer, "Steuer"]];
  $("h-stapel").innerHTML = teile.map(([k, v]) => `<i class="${k}" data-w="${Math.max(0, (v / r.bruttoGesamt) * 100).toFixed(2)}"></i>`).join("");
  for (const i of $("h-stapel").querySelectorAll("i[data-w]")) i.style.width = i.dataset.w + "%";
  $("h-leg").innerHTML = teile.map(([k, v, l]) => `<li><i class="${k}"></i>${esc(l)} <b>${esc(eur(v))}</b></li>`).join("") + `<li class="summe">= Brutto <b>${esc(eur(r.bruttoGesamt))}</b>${r.bav ? ` (gesetzliche Rente ${esc(eur(r.brutto))} + ${r.bavListe.some((e) => e.privat) ? "weitere Renten" : "Betriebsrenten"} ${esc(eur(r.bav))})` : ""}</li>`;
}

// direkt = Regler und ± 1 Monat: alles folgt sofort dem Finger, ohne Hochzählen und Einblenden
function frueher(direkt) {
  const r = liste[idx], reg = liste[regelIdx];
  const st = $("f-status");
  st.textContent = r.moeglich ? "✓ möglich" : "✕ nicht möglich";
  st.className = "status " + (r.moeglich ? "ja" : "nein");
  const alter = alterBei(profil.geburtsdatum, r.beginnMi);
  $("f-beginn").textContent = datumLang(r.beginn);
  $("f-wann").textContent = `Mit ${alterMit(alter)}, ab ${datumLang(r.beginn)}${r.moeglich ? ` · ${artText(r.rentenart)}` : ""}`;
  zaehle($("f-gross"), r.moeglich ? r.netto : null, direkt);
  const fs = $("f-satz");
  fs.innerHTML = satz(r, reg, alter).replace(/ %/g, "\u00a0%"); // Zahl und % nie trennen
  fs.classList.remove("neu");
  if (!direkt) { void fs.offsetWidth; fs.classList.add("neu"); }
  $("f-wz-text").textContent = `Gerechnet mit ${zahlText(profil.wartezeit_heute)} Versicherungsjahren bis heute${istBeispiel && aktiv === 0 ? " (Beispiel)" : ""}.`;
  schnell();
  $("f-minus").disabled = idx <= 0;
  $("f-plus").disabled = idx >= liste.length - 1;
  $("f-art").textContent = r.moeglich ? `${artText(r.rentenart)}, mit ${alterMit(alter)}` : `mit ${alterMit(alter)}`;
  const v = C.vergleich(r, reg);
  const diff = (d) => (d >= 0 ? "+" : "−") + " " + eur(Math.abs(d)) + " zur Regelaltersrente";
  if (r.moeglich) {
    $("f-netto").textContent = eur(r.netto);
    $("f-netto-d").textContent = diff(v.netto) + (r.netto < reg.netto ? ". Netto sinkt weniger als brutto, weil auch Beiträge und Steuer kleiner werden." : "");
    $("f-brutto").textContent = eur(r.bruttoGesamt);
    $("f-brutto-d").textContent = diff(v.brutto);
    $("f-abschlag").innerHTML = r.monateFrueh ? `<em>${esc(C.pct(1 - r.zugangsfaktor, 1))}</em>` : r.zuschlagMonate ? `+ ${esc(C.pct(r.zugangsfaktor - 1, 1))}` : "keiner";
    $("f-abschlag-d").textContent = r.monateFrueh ? `${r.monateFrueh} Monate × ${C.pct(P.zugangsfaktor.proMonatFrueher, 1)}` : r.zuschlagMonate ? `Zuschlag: ${r.zuschlagMonate} Monate × ${C.pct(P.zugangsfaktor.proMonatSpaeter, 1)}` : "abschlagsfrei";
    $("f-20").textContent = v.minus20 > 0 ? eur(v.minus20) : "–";
    const be = C.breakEven(r, reg);
    $("f-be").textContent = be ? alterMit(alterBei(profil.geburtsdatum, be.mi)) : "–";
  } else {
    for (const id of ["f-netto", "f-brutto", "f-abschlag", "f-20", "f-be"]) $(id).textContent = "–";
    for (const id of ["f-netto-d", "f-brutto-d", "f-abschlag-d"]) $(id).textContent = "";
  }
  $("f-ep").textContent = r.epEntgangen ? C.num(r.epEntgangen, 2) : "0";
  $("f-ep-d").textContent = r.epEntgangen ? `Weil Sie kürzer einzahlen: ≈ ${eur(v.epBrutto)} brutto im Monat weniger (Annahme: Beiträge wie bisher)` : "keine";
  $("f-slider").setAttribute("aria-valuetext", `${r.beginnText}, ${r.moeglich ? eur(r.netto) + " netto" : "nicht möglich"}`);
  $("f-arten").innerHTML = r.arten.map((a) => `<li><span>${a.moeglich ? "✓" : "✕"}</span><span><b>${esc(a.name)}</b>: ${esc(a.grund)}${a.moeglich && a.monateFrueh ? `, ${a.monateFrueh} Monate Abschlag` : ""} · ${link([].concat(a.quelle)[0].url, [].concat(a.quelle).map((q) => q.titel).join(", "))}</span></li>`).join("");
  rechenweg(r.moeglich ? r : reg);
  draw();
}

// Ein Satz in Klartext zur Auswahl (alle Werte über esc)
// Unter der großen Zahl: eine Zeile mit dem, was der frühere Beginn kostet (alle Werte über esc)
function satz(r, reg, alter) {
  if (!r.moeglich) {
    const f = liste[firstPossible()];
    return `Zu diesem Termin ist mit Ihren Angaben noch keine Altersrente möglich.` + (f && f.moeglich ? ` Frühestens ab ${esc(datumLang(f.beginn))}.` : "");
  }
  const v = C.vergleich(r, reg), d = v.rund;
  if (idx === regelIdx) return `Das ist Ihre Regelaltersgrenze: ohne Abschlag.`;
  if (d < 0) {
    // Zwei Gründe in Klartext: Abschlag und kürzere Einzahlzeit (Entgeltpunkte stehen in den Details)
    const m = v.monate, j = Math.floor(m / 12), mm = m % 12;
    const dauer = [j ? `${j} ${j === 1 ? "Jahr" : "Jahre"}` : "", mm ? `${mm} ${mm === 1 ? "Monat" : "Monate"}` : ""].filter(Boolean).join(" und ");
    const abschlag = r.monateFrueh ? `${esc(C.pct(1 - r.zugangsfaktor, 1))} Abschlag` : "kein Abschlag";
    return `<em>${esc(eur(-d))} weniger</em> im Monat als mit der Regelaltersgrenze, lebenslang: ${abschlag}${r.epEntgangen ? `, und Sie zahlen ${esc(dauer)} kürzer ein` : ""}.`;
  }
  // Annahme offen sagen: nach der Regelaltersgrenze wird weiter gearbeitet und eingezahlt (wie beim früheren Beginn bis dahin)
  return d > 0 ? `<b>${esc(eur(d))} mehr</b> im Monat als mit der Regelaltersgrenze${r.zuschlagMonate ? `, ${esc(C.pct(r.zugangsfaktor - 1, 1))} Zuschlag` : ""}. Gerechnet ist, dass Sie bis dahin weiter arbeiten und Beiträge zahlen.` : "Genauso viel wie mit der Regelaltersgrenze.";
}

// Schnellauswahl: frühestmöglich, frühestens ohne Abschlag, Regelaltersgrenze
function ziele() {
  const z = [];
  const f = firstPossible();
  if (liste[f] && liste[f].moeglich && f < regelIdx) z.push(["Frühestmöglich", f]);
  const ohne = liste.findIndex((r) => r.moeglich && !r.monateFrueh);
  if (ohne >= 0 && ohne < regelIdx && ohne !== f) z.push(["Frühestens ohne Abschlag", ohne]);
  z.push(["Regelaltersgrenze", regelIdx]);
  return z;
}
function schnell() {
  const box = $("f-schnell"), z = ziele();
  // Dieselben Knöpfe behalten: nur so gleitet die Markierung, und Druck-Rückmeldung und Tastaturfokus bleiben
  if (box.children.length === z.length && z.every(([t], n) => box.children[n].textContent === t)) {
    z.forEach(([, i], n) => { const b = box.children[n]; b.dataset.i = i; b.setAttribute("aria-pressed", i === idx); });
    return;
  }
  // Tastaturfokus erhalten: der neu gebaute Knopf an derselben Stelle bekommt ihn zurück
  const alt = [...box.children].indexOf(document.activeElement);
  box.innerHTML = z.map(([t, i]) => `<button type="button" data-i="${i}" aria-pressed="${i === idx}">${esc(t)}</button>`).join("");
  if (alt >= 0 && box.children[alt]) box.children[alt].focus();
}
const waehle = (i, direkt) => { idx = Math.max(0, Math.min(liste.length - 1, i)); $("f-slider").value = idx; frueher(direkt); };
$("f-schnell").addEventListener("click", (e) => { const b = e.target.closest("button[data-i]"); if (b) waehle(Number(b.dataset.i)); });
$("f-minus").addEventListener("click", () => waehle(idx - 1, true));
$("f-plus").addEventListener("click", () => waehle(idx + 1, true));

function rechenweg(r) {
  $("r-sub").textContent = `Für Rentenbeginn ${datumLang(r.beginn)} (${r.rentenart}). Die Quelle steht in der letzten Spalte; ohne Quelle sind Ihre eigenen Angaben.`;
  $("r-tab").tBodies[0].innerHTML = r.rechenweg.map((s) => `<tr><td>${esc(s.schritt)}</td><td>${esc(s.formel)}</td><td class="n">${esc(s.ergebnis)}</td><td>${s.quelle ? link(s.quelle.url, s.quelle.titel) : ""}</td></tr>`).join("");
  const soli = $("r-soli"); soli.hidden = !r.soliHinweis; soli.textContent = r.soliHinweis || "";
}

// Säulen: Netto je Beginnmonat. Regelbeginn weiß, Auswahl pink, unmöglich grau.
const svg = $("chart");
function draw() {
  if (!liste.length) return;
  const w = svg.clientWidth || 600, h = svg.clientHeight || 220, pad = 22;
  const max = Math.max(...liste.filter((r) => r.moeglich).map((r) => r.netto), 1);
  const bw = w / liste.length;
  const bars = liste.map((r, i) => {
    const v = r.moeglich ? r.netto : max * 0.08;
    const bh = (v / max) * (h - pad * 2);
    const fill = i === idx ? "var(--c-kv)" : !r.moeglich ? "var(--grau)" : i === regelIdx ? "var(--stark)" : "var(--c-netto)";
    return `<rect x="${(i * bw + bw * 0.12).toFixed(1)}" y="${(h - pad - bh).toFixed(1)}" width="${Math.max(1, bw * 0.76).toFixed(1)}" height="${bh.toFixed(1)}" fill="${fill}" data-i="${i}"/>`;
  }).join("");
  const lbl = (i, t, anchor) => `<text x="${(i * bw + bw / 2).toFixed(1)}" y="${h - 4}" fill="var(--soft)" font-size="13" text-anchor="${anchor}">${esc(t)}</text>`;
  const first = liste[0], last = liste[liste.length - 1];
  const regAnchor = regelIdx / liste.length > 0.8 ? "end" : regelIdx / liste.length < 0.2 ? "start" : "middle";
  const sel = liste[idx];
  const top = sel.moeglich ? `<text x="${Math.min(w - 4, Math.max(4, idx * bw + bw / 2)).toFixed(1)}" y="14" fill="var(--ink)" font-size="14" font-weight="600" text-anchor="${idx / liste.length > 0.7 ? "end" : idx / liste.length < 0.3 ? "start" : "middle"}">${esc(eur(sel.netto))} netto</text>` : "";
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  if (!svg.dataset.gezeigt && svg.getBoundingClientRect().top < window.innerHeight) { svg.dataset.gezeigt = "1"; svg.classList.add("wachsen"); setTimeout(() => svg.classList.remove("wachsen"), 900); }
  svg.innerHTML = bars + top +
    (regelIdx * bw > 170 ? lbl(0, first.beginnText, "start") : "") +
    lbl(regelIdx, "Regelaltersgrenze " + liste[regelIdx].beginnText, regAnchor) +
    ((liste.length - 1 - regelIdx) * bw > 170 ? lbl(liste.length - 1, last.beginnText, "end") : "");
}
const ro = new ResizeObserver(draw); ro.observe(svg);
svg.addEventListener("click", (e) => { const i = e.target.dataset && e.target.dataset.i; if (i != null) { idx = Number(i); $("f-slider").value = idx; frueher(); } });
$("f-slider").addEventListener("input", (e) => { idx = Number(e.target.value); frueher(true); });
