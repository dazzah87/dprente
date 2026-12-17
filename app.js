/* dpRente – Oberfläche. Rechnet nichts selbst: alle Zahlen kommen aus calc.js. */
{
  const C = window.DP_CALC, P = window.DP_PARAMS;
  const $ = (id) => document.getElementById(id);
  const { esc, zahl, zahlText, csvParse, profilPruefen, link, datumLesen, datumText, datumLang, datumMaske } = window.DP_UTIL;
  const CSV_MAX_BYTES = 2 * 1024 * 1024, CSV_MAX_ROWS = 200, CSV_MAX_COLS = 30;
  const KEY = "dprente.profil.v1", KEY2 = "dprente.profil2.v1";

  const heute = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();

  // Beispielwerte (erfunden, als solche markiert)
  const BEISPIEL = {
    geburtsdatum: "1968-03-15", ri_datum: "2026-08-01", ri_anwartschaft: 1250, ri_prognose: 1780, ri_rentenwert: "", betriebsrenten: [],
    wartezeit_heute: 38, kinder: "1998, 2001", kv_zusatz: 2.9, kirchensteuer: 0, weitere_einkuenfte: 0, schwerbehindert: false, kv_art: "gkv", pkv_beitrag: "", ppv_beitrag: "",
  };
  const FELDER = Object.keys(BEISPIEL).filter((f) => f !== "betriebsrenten");
  const EURO = ["ri_anwartschaft", "ri_prognose", "ri_rentenwert", "pkv_beitrag", "ppv_beitrag"];
  const feldText = (f, n) => (EURO.includes(f) && n !== "" && n != null ? Number(n).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : zahlText(n));
  const ZAHLEN = ["ri_anwartschaft", "ri_prognose", "ri_rentenwert", "wartezeit_heute", "kv_zusatz", "kirchensteuer", "weitere_einkuenfte", "pkv_beitrag", "ppv_beitrag"];
  const DATEN = ["geburtsdatum", "ri_datum"];

  let letzteFehler = [];
  let profil, istBeispiel = false, liste = [], idx = 0, regelIdx = 0;
  // Paare: personen[0] = Sie, personen[1] = Partner/in (oder null). „profil“ ist immer die gerade gezeigte Person.
  const personen = [null, null];
  let aktiv = 0, wunschMi = null;
  // Verheiratet oder eingetragene Lebenspartnerschaft: nur „1“ zählt (§ 26 Abs. 1, § 2 Abs. 8 EStG)
  const VKEY = "dprente.paar.verheiratet";
  let verheiratet = false;
  try { verheiratet = localStorage.getItem(VKEY) === "1"; } catch { /* */ }

  function laden(k = KEY) {
    try { const s = localStorage.getItem(k); if (s && s.length < 10000) return profilPruefen(JSON.parse(s), heute).profil; } catch { /* kein Speicher oder ungültig */ }
    return null;
  }
  function speichern() {
    personen[aktiv] = profil;
    try { localStorage.setItem(aktiv ? KEY2 : KEY, JSON.stringify(profil)); } catch { /* ignorieren */ }
  }

  function formFuellen() {
    bavFuellen(profil.betriebsrenten);
    for (const f of FELDER) {
      const el = $(f);
      if (el.type === "checkbox") el.checked = !!profil[f]; else el.value = ZAHLEN.includes(f) ? feldText(f, profil[f]) : DATEN.includes(f) ? datumText(profil[f]) : profil[f] ?? "";
    }
    kvArtZeigen();
  }
  // Privat versichert: Beitragsfelder zeigen, Zusatzbeitrag der Kasse ausblenden
  function kvArtZeigen() {
    const privat = $("kv_art").value === "pkv";
    for (const id of ["pkv-felder"]) $(id).hidden = !privat;
    $("kv_zusatz").closest(".feld").hidden = privat;
  }
  // Betriebsrenten: Zeilen mit Name und Monatsbetrag, per DOM erzeugt (kein innerHTML mit Nutzertext)
  // Je Zeile sichtbare Beschriftungen; „Entfernen“ am Ende, damit man es nicht versehentlich trifft
  let bavNr = 0;
  function bavZeile(e) {
    const el = (tag, cls, props = {}) => Object.assign(document.createElement(tag), { className: cls }, props);
    const geld = (x) => Number(x).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const nr = ++bavNr;
    const z = el("div", "bav-zeile");
    const feld = (control, text, cls = "") => { control.id = `bav-${nr}-${control.className.split(" ")[0]}`; const w = el("div", "bav-feld " + cls); w.append(el("label", "", { htmlFor: control.id, textContent: text }), control._huelle || control); return w; };
    const mitEinheit = (input, einheit) => { const w = el("div", "eingabe mit zahl"); const u = el("span", "einheit", { textContent: einheit }); u.setAttribute("aria-hidden", "true"); w.append(input, u); input._huelle = w; return input; };
    const n = el("input", "bav-name", { type: "text", maxLength: 60, placeholder: "z. B. VBL", value: (e && e.name) || "" });
    const b = mitEinheit(el("input", "bav-betrag", { type: "text", inputMode: "decimal", placeholder: "0,00", value: e && e.betrag !== "" && e.betrag != null ? geld(e.betrag) : "" }), "€ / Monat");
    b.addEventListener("change", () => { const v = zahl(b.value); if (v !== "" && !Number.isNaN(v)) b.value = geld(v); });
    const x = el("button", "ghost bav-weg", { type: "button", textContent: "Entfernen" }); x.setAttribute("aria-label", "Diesen Vertrag entfernen");
    x.addEventListener("click", () => { z.remove(); bavKnopf(); formGeaendert(); });
    const auswahl = (cls, opts, wert) => { const s = el("select", cls); for (const [v, t] of opts) s.append(el("option", "", { value: v, textContent: t })); s.value = wert; return s; };
    const art = auswahl("bav-art", [["andere", "Betriebsrente"], ["vbl", "VBL / Zusatzversorgung öff. Dienst"], ["riester", "Riester-Rente"], ["ruerup", "Rürup-Rente (Basisrente)"], ["privat", "Private Rentenversicherung"]], (e && e.art) || "andere");
    const st = auswahl("bav-steuer", [["voll", "voll (im Zweifel)"], ["ertrag", "nur mit dem Ertragsanteil (kleiner Teil)"], ["teil", "teils voll, teils Ertragsanteil"]], (e && e.steuer) || "voll");
    const anteil = mitEinheit(el("input", "bav-anteil", { type: "text", inputMode: "decimal", placeholder: "z. B. 40", value: e && e.anteilVoll !== "" && e.anteilVoll != null ? zahlText(e.anteilVoll) : "" }), "% voll");
    const kz = mitEinheit(el("input", "bav-kuerzung", { type: "text", inputMode: "decimal", placeholder: "unbekannt", value: e && e.kuerzung !== "" && e.kuerzung != null ? zahlText(e.kuerzung) : "" }), "% je Monat");
    const fName = feld(n, "Name"), fBetrag = feld(b, "Betrag ab Regelaltersgrenze, brutto"), fArt = feld(art, "Art");
    const fSt = feld(st, "Wie wird sie versteuert?"), fAnteil = feld(anteil, "Davon voll versteuert", "bav-extra"), fKz = feld(kz, "Kürzung je Monat früher (laut Vertrag)", "bav-extra");
    const zeigen = () => { const bav = art.value === "andere" || art.value === "vbl"; fSt.hidden = !bav; fAnteil.hidden = !bav || st.value !== "teil"; fKz.hidden = art.value === "vbl"; };
    art.addEventListener("change", zeigen); st.addEventListener("change", zeigen); zeigen();
    const fuss = el("div", "bav-fuss"); fuss.append(x);
    z.append(fName, fBetrag, fArt, fSt, fAnteil, fKz, fuss);
    return z;
  }
  function bavKnopf() { $("bav-neu").hidden = $("bav-liste").children.length >= 10; }
  function bavFuellen(eintraege) { $("bav-liste").replaceChildren(...(eintraege || []).map(bavZeile)); bavKnopf(); }
  function bavLesen() {
    const w = (z, c) => z.querySelector(c).value;
    return [...$("bav-liste").children].map((z) => ({ name: w(z, ".bav-name"), betrag: w(z, ".bav-betrag"), art: w(z, ".bav-art"), steuer: w(z, ".bav-steuer"), anteilVoll: w(z, ".bav-anteil"), kuerzung: w(z, ".bav-kuerzung") }))
      .filter((e) => e.name.trim() || e.betrag.trim());
  }

  function formLesen() {
    const p = { betriebsrenten: bavLesen() };
    for (const f of FELDER) {
      const el = $(f);
      p[f] = el.type === "checkbox" ? el.checked : ZAHLEN.includes(f) ? zahl(el.value) : DATEN.includes(f) ? datumLesen(el.value) : el.value;
    }
    const { profil: sauber, fehler: pruefFehler } = profilPruefen(p, heute);
    letzteFehler = pruefFehler;
    return sauber;
  }
  // Text im Datumsfeld, aber kein vollständiges Datum: sagen, wie es aussehen soll
  const datumHinweis = (id) => ($(id).value.trim() ? "Geburtsdatum vollständig als TT.MM.JJJJ (vierstelliges Jahr)" : "Geburtsdatum");
  function fuerRechnung(p) {
    return { ...p, heute, ri_datum: p.ri_datum || heute, kinder: String(p.kinder || "").split(/[,;\s]+/).filter(Boolean) };
  }

  const eur = (x) => x.toLocaleString("de-DE", { maximumFractionDigits: 0 }) + " €";
  const eur2 = C.eur;
  const alterMit = ([j, m]) => `${j} Jahren` + (m ? ` und ${m} ${m === 1 ? "Monat" : "Monaten"}` : "");
  const artText = (n) => (n.startsWith("Regelalters") ? "Regelaltersrente" : "Rente für " + n.charAt(0).toLowerCase() + n.slice(1));
  const alterBei = (geb, mi) => { const g = C.parse(geb); const mon = mi - C.mIdx(g.y, g.m) - (g.d === 1 ? 0 : 1); return [Math.floor(mon / 12), mon % 12]; };

  // Durchschnittlicher Zusatzbeitrag aus params.js (BMG), nicht fest im Markup
  function kvHinweis() {
    const z = C.zusatzDurchschnitt(Number(heute.slice(0, 4)));
    const t = C.num(z.wert * 100, 1);
    $("kv_zusatz").placeholder = t;
    $("kv-hint").textContent = `Leer: Durchschnitt ${t} % (${z.jahr}). Ihr Satz steht auf der Website Ihrer Kasse.`;
  }

  function render() {
    const p = fuerRechnung(profil);
    $("fehler").hidden = true;
    kurz(profil);
    $("beispiel").hidden = !istBeispiel || aktiv !== 0;
    personWahl();
    paar();
    const { fehlt, ids } = offen(profil);
    markieren(istBeispiel && aktiv === 0 ? [] : ids);
    if (letzteFehler.length) { fehler(letzteFehler.join(" ")); return; }
    if (fehlt.length) { fehler("Noch offen: " + fehlt.join(", ") + "."); return; }
    if (p.ri_prognose < p.ri_anwartschaft) { fehler("Die Hochrechnung ist kleiner als die Rentenanwartschaft. Bitte prüfen: die Rentenanwartschaft ist der kleinere Betrag, die Hochrechnung der größere."); return; }
    const rw = C.rentenwertAm(p.ri_datum);
    // Rentenwert des Briefs und heutiger Wert klar trennen: die Erhöhung seit dem Brief rechnet die App selbst dazu
    const rwHeute = C.rentenwertAm(heute), eigenRw = profil.ri_rentenwert !== "" && profil.ri_rentenwert != null;
    const seit = rwHeute && (eigenRw ? Number(profil.ri_rentenwert) : rw && rw.wert) !== rwHeute.wert ? ` Heute gilt ${eur2(rwHeute.wert)}; die Erhöhung seit dem Schreiben rechnet die App selbst dazu.` : "";
    $("rw-hint").textContent = eigenRw ? `Wert zum Datum Ihres Schreibens.${seit}` : rw ? `Leer lassen: die App setzt ${eur2(rw.wert)} ein, den Wert zum Datum Ihres Schreibens.${seit}` : "Für dieses Datum ist kein Rentenwert hinterlegt: bitte aus dem Schreiben eintragen.";
    liste = C.szenarien(p);
    if (liste[0] && liste[0].fehler) { fehler(liste[0].fehler); return; }
    const G = C.grenzen(p.geburtsdatum);
    regelIdx = liste.findIndex((r) => r.beginnMi === G.regel.monat);
    if (regelIdx < 0) { fehler("Die Regelaltersgrenze liegt in der Vergangenheit. dpRente rechnet für künftige Rentenbeginne."); return; }
    if (!liste[regelIdx].moeglich) { fehler(`Eine Altersrente ist nicht möglich: ${liste[regelIdx].arten[0].grund}. Bitte die Versicherungsjahre prüfen.`); return; }
    const sl = $("f-slider");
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
  function offen(p) {
    const fehlt = [], ids = [];
    const f = (id, t) => { fehlt.push(t); ids.push(id); };
    if (!p.geburtsdatum) f("geburtsdatum", datumHinweis("geburtsdatum"));
    if (!p.ri_datum) f("ri_datum", "Datum der Renteninformation");
    if (p.ri_anwartschaft === "" || !(p.ri_anwartschaft >= 0)) f("ri_anwartschaft", "Rentenanwartschaft");
    if (!(p.ri_prognose > 0)) f("ri_prognose", "Hochrechnung");
    if (p.wartezeit_heute === "") f("wartezeit_heute", "Versicherungsjahre");
    return { fehlt, ids };
  }
  function markieren(ids) {
    for (const id of ["geburtsdatum", "ri_datum", "ri_anwartschaft", "ri_prognose", "wartezeit_heute"]) {
      if (ids.includes(id)) $(id).setAttribute("aria-invalid", "true"); else $(id).removeAttribute("aria-invalid");
    }
  }
  function firstPossible() { const i = liste.findIndex((r) => r.moeglich); return i < 0 ? regelIdx : i; }
  function fehler(t) { const e = $("fehler"); e.textContent = t; e.hidden = false; $("d-box").open = true; }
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
  const zaehler = new WeakMap();
  function zaehle(el, ziel) {
    if (ziel == null) { zaehler.set(el, null); el.textContent = "nicht möglich"; return; }
    const von = zaehler.get(el) ?? (ruhig() ? ziel : 0);
    // (null nach „nicht möglich“ → von 0 an zählen)
    zaehler.set(el, ziel);
    if (ruhig() || von === ziel) { el.textContent = eur(ziel); return; }
    const t0 = performance.now(), dauer = 700;
    const schritt = (t) => {
      if (zaehler.get(el) !== ziel) return; // neuer Wert kam dazwischen
      const k = Math.min(1, (t - t0) / dauer), e = 1 - Math.pow(1 - k, 3);
      el.textContent = eur(Math.round(von + (ziel - von) * e));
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
    // Ab dem 1. Januar, solange der neue Einkommensteuertarif noch nicht belegt eingetragen ist
    const ht = $("h-tarif");
    ht.hidden = !r.tarifVeraltet;
    ht.textContent = ht.hidden ? "" : `Steuer mit dem Einkommensteuertarif ${r.tarifJahr} gerechnet: Der Tarif für ${r.heuteJahr} ist hier noch nicht eingetragen.`;
    $("h-beginn").textContent = datumLang(r.beginn);
    $("h-alter").textContent = alterMit(r.grenzen.regel.alter);
    $("h-ep").textContent = C.num(r.ep, 2);
    // Gestapelter Balken: was vom Brutto bleibt (Netto) und was abgeht
    const teile = [["s-netto", r.netto, "Netto"], ["s-kv", r.kvGesamt, "Krankenvers."], ["s-pv", r.pvGesamt, "Pflegevers."], ["s-st", r.steuer, "Steuer"]];
    $("h-stapel").innerHTML = teile.map(([k, v]) => `<i class="${k}" data-w="${Math.max(0, (v / r.bruttoGesamt) * 100).toFixed(2)}"></i>`).join("");
    for (const i of $("h-stapel").querySelectorAll("i[data-w]")) i.style.width = i.dataset.w + "%";
    $("h-leg").innerHTML = teile.map(([k, v, l]) => `<li><i class="${k}"></i>${esc(l)} <b>${esc(eur(v))}</b></li>`).join("") + `<li class="summe">= Brutto <b>${esc(eur(r.bruttoGesamt))}</b>${r.bav ? ` (gesetzliche Rente ${esc(eur(r.brutto))} + ${r.bavListe.some((e) => e.privat) ? "weitere Renten" : "Betriebsrenten"} ${esc(eur(r.bav))})` : ""}</li>`;
  }

  function frueher() {
    const r = liste[idx], reg = liste[regelIdx];
    const st = $("f-status");
    st.textContent = r.moeglich ? "✓ möglich" : "✕ nicht möglich";
    st.className = "status " + (r.moeglich ? "ja" : "nein");
    const alter = alterBei(profil.geburtsdatum, r.beginnMi);
    $("f-beginn").textContent = datumLang(r.beginn);
    $("f-wann").textContent = `Mit ${alterMit(alter)}, ab ${datumLang(r.beginn)}${r.moeglich ? ` · ${artText(r.rentenart)}` : ""}`;
    zaehle($("f-gross"), r.moeglich ? r.netto : null);
    const fs = $("f-satz");
    fs.innerHTML = satz(r, reg, alter);
    fs.classList.remove("neu"); void fs.offsetWidth; fs.classList.add("neu");
    $("f-wz-text").textContent = `Gerechnet mit ${zahlText(profil.wartezeit_heute)} Versicherungsjahren bis heute${istBeispiel && aktiv === 0 ? " (Beispiel)" : ""}.`;
    schnell();
    $("f-minus").disabled = idx <= 0;
    $("f-plus").disabled = idx >= liste.length - 1;
    $("f-art").textContent = r.moeglich ? `${artText(r.rentenart)}, mit ${alterMit(alter)}` : `mit ${alterMit(alter)}`;
    const diff = (a, b) => (a - b >= 0 ? "+" : "−") + " " + eur(Math.abs(a - b)) + " zur Regelaltersrente";
    if (r.moeglich) {
      $("f-netto").textContent = eur(r.netto);
      $("f-netto-d").textContent = diff(r.netto, reg.netto) + (r.netto < reg.netto ? ". Netto sinkt weniger als brutto, weil auch Beiträge und Steuer kleiner werden." : "");
      $("f-brutto").textContent = eur(r.bruttoGesamt);
      $("f-brutto-d").textContent = diff(r.bruttoGesamt, reg.bruttoGesamt);
      $("f-abschlag").innerHTML = r.monateFrueh ? `<em>${esc(C.pct(1 - r.zugangsfaktor, 1))}</em>` : r.zuschlagMonate ? `+ ${esc(C.pct(r.zugangsfaktor - 1, 1))}` : "keiner";
      $("f-abschlag-d").textContent = r.monateFrueh ? `${r.monateFrueh} Monate × ${C.pct(P.zugangsfaktor.proMonatFrueher, 1)}` : r.zuschlagMonate ? `Zuschlag: ${r.zuschlagMonate} Monate × ${C.pct(P.zugangsfaktor.proMonatSpaeter, 1)}` : "abschlagsfrei";
      const minus20 = (reg.netto - r.netto) * 240;
      $("f-20").textContent = minus20 > 0 ? eur(minus20) : "–";
      const be = C.breakEven(r, reg);
      $("f-be").textContent = be ? alterMit(alterBei(profil.geburtsdatum, be.mi)) : "–";
    } else {
      for (const id of ["f-netto", "f-brutto", "f-abschlag", "f-20", "f-be"]) $(id).textContent = "–";
      for (const id of ["f-netto-d", "f-brutto-d", "f-abschlag-d"]) $(id).textContent = "";
    }
    $("f-ep").textContent = r.epEntgangen ? C.num(r.epEntgangen, 2) : "0";
    $("f-ep-d").textContent = r.epEntgangen ? `Weil Sie kürzer einzahlen: ≈ ${eur(r.epEntgangen * r.rwAkt)} brutto im Monat weniger (Annahme: Beiträge wie bisher)` : "keine";
    $("f-slider").setAttribute("aria-valuetext", `${r.beginnText}, ${r.moeglich ? eur(r.netto) + " netto" : "nicht möglich"}`);
    $("f-arten").innerHTML = r.arten.map((a) => `<li><span>${a.moeglich ? "✓" : "✗"}</span><span><b>${esc(a.name)}</b>: ${esc(a.grund)}${a.moeglich && a.monateFrueh ? `, ${a.monateFrueh} Monate Abschlag` : ""} · ${link([].concat(a.quelle)[0].url, [].concat(a.quelle).map((q) => q.titel).join(", "))}</span></li>`).join("");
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
    const d = Math.round(r.netto - reg.netto);
    if (idx === regelIdx) return `Das ist Ihre Regelaltersgrenze: ohne Abschlag.`;
    if (d < 0) {
      // Zwei Gründe in Klartext: Abschlag und kürzere Einzahlzeit (Entgeltpunkte stehen in den Details)
      const m = reg.beginnMi - r.beginnMi, j = Math.floor(m / 12), mm = m % 12;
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
    // Tastaturfokus erhalten: der neu gebaute Knopf an derselben Stelle bekommt ihn zurück
    const box = $("f-schnell"), alt = [...box.children].indexOf(document.activeElement);
    box.innerHTML = ziele().map(([t, i]) => `<button type="button" data-i="${i}" aria-pressed="${i === idx}">${esc(t)}</button>`).join("");
    if (alt >= 0 && box.children[alt]) box.children[alt].focus();
  }
  const waehle = (i) => { idx = Math.max(0, Math.min(liste.length - 1, i)); $("f-slider").value = idx; frueher(); };
  $("f-schnell").addEventListener("click", (e) => { const b = e.target.closest("button[data-i]"); if (b) waehle(Number(b.dataset.i)); });
  $("f-minus").addEventListener("click", () => waehle(idx - 1));
  $("f-plus").addEventListener("click", () => waehle(idx + 1));

  function rechenweg(r) {
    $("r-sub").textContent = `Für Rentenbeginn ${datumLang(r.beginn)} (${r.rentenart}). Jede Zeile mit der Norm oder amtlichen Quelle.`;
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
  $("f-slider").addEventListener("input", (e) => { idx = Number(e.target.value); frueher(); });

  // ---- CSV-Import: Format nicht öffentlich dokumentiert, daher wählt der Nutzer die Werte selbst ----
  $("csv").addEventListener("change", async (e) => {
    const f = e.target.files && e.target.files[0];
    const msg = $("csv-msg"), tab = $("csv-tab");
    tab.innerHTML = "";
    if (!f) return;
    if (f.size > CSV_MAX_BYTES) { msg.textContent = "Die Datei ist größer als 2 MB. Bitte die CSV der Rentenübersicht verwenden."; return; }
    let text;
    try { text = await f.text(); } catch { msg.textContent = "Die Datei konnte nicht gelesen werden."; return; }
    const rows = csvParse(text).slice(0, CSV_MAX_ROWS).map((r) => r.slice(0, CSV_MAX_COLS));
    if (!rows.length) { msg.textContent = "In der Datei wurden keine Zeilen gefunden."; return; }
    $("csv-ziel").hidden = false;
    msg.textContent = `${rows.length} Zeilen gelesen. Wählen Sie oben das Ziel und tippen Sie dann den passenden Betrag an.`;
    tab.innerHTML = rows.map((r, ri) => `<tr>${r.map((c) => {
      const n = zahl(c);
      return ri > 0 && n !== "" && n > 0 ? `<td><button type="button" data-v="${esc(n)}">${esc(c.trim())}</button></td>` : `<td>${esc(c.trim())}</td>`;
    }).join("")}</tr>`).join("");
  });
  $("csv-tab").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-v]"); if (!b) return;
    const ziel = (document.querySelector('input[name="ziel"]:checked') || {}).value || "ri_anwartschaft";
    if (ziel !== "ri_anwartschaft" && ziel !== "ri_prognose") return;
    $(ziel).value = feldText(ziel, Number(b.dataset.v));
    $("csv-msg").textContent = `${b.textContent} übernommen als ${ziel === "ri_anwartschaft" ? "Rentenanwartschaft" : "Hochrechnung"}.`;
    if (ziel === "ri_anwartschaft") { const r = document.querySelector('input[name="ziel"][value="ri_prognose"]'); if (r) r.checked = true; }
    $("form").dispatchEvent(new Event("input"));
  });

  // ---- FAQ: jede Antwort mit Quelle ----
  function faq() {
    const L = (q) => link(q.url, q.titel);
    // Direktlinks in den „Wo steht das?“-Hinweisen: nur feste Quellen aus faq.js, über link()
    // Zahlen in festen Texten aus params.js (über faq.js), Vorgabe im HTML nur als Rückfall
    document.querySelectorAll("[data-wert]").forEach((e) => { const w = (window.DP_WERTE || {})[e.dataset.wert]; if (w != null) e.textContent = w; });
    document.querySelectorAll("[data-quelle]").forEach((e) => { const q = (window.DP_QUELLEN || {})[e.dataset.quelle]; if (q) e.innerHTML = link(q.url, q.titel); });
    $("faq-list").className = "faq";
    // Nach Thema gruppiert, kompakt: nur die Fragen sichtbar, Antwort per Antippen
    const themen = [...new Set((window.DP_FAQ || []).map((f) => f.thema))];
    $("faq-list").innerHTML = themen.map((t) => `<div class="thema"><h3>${esc(t)}</h3>${window.DP_FAQ.filter((f) => f.thema === t).map((f) => `<details><summary>${esc(f.frage)}</summary><div class="a"><p>${f.antwort}</p><p class="q">Quelle: ${f.quellen.map(L).join(", ")}</p></div></details>`).join("")}</div>`).join("");
  }

  function quellen() {
    $("q-stand").textContent = `Stand der Werte: ${P.stand.split("-").reverse().join(".")}. Entwürfe werden angezeigt, aber nicht verrechnet.`;
    const pr = (x) => C.pct(x, 2);
    const pk = (x) => (x * 100).toLocaleString("de-DE", { maximumFractionDigits: 2 }) + " Punkte";
    const ganz = (x) => x.toLocaleString("de-DE") + " €";
    const z = [
      ...P.rentenwerte.map((r) => ["Aktueller Rentenwert ab " + r.ab.split("-").reverse().join("."), eur2(r.wert), r.status, r.quelle]),
      ["Rentenartfaktor Altersrente", C.num(P.rentenartfaktor.wert, 1), P.rentenartfaktor.status, P.rentenartfaktor.quelle],
      ["Zugangsfaktor je Monat früher / später", `− ${C.num(P.zugangsfaktor.proMonatFrueher, 3)} / + ${C.num(P.zugangsfaktor.proMonatSpaeter, 3)}`, P.zugangsfaktor.status, P.zugangsfaktor.quelle],
      ["Rentenbeginn", "Monat, zu dessen Beginn das Alter erreicht ist", P.rentenbeginn.status, P.rentenbeginn.quelle],
      ["Regelaltersgrenze ab Jahrgang 1964", `${P.regelalter.ab1964[0]} Jahre`, P.regelalter.status, P.regelalter.quelle[0]],
      ["Langjährig Versicherte (35 J.)", `abschlagsfrei ${P.langjaehrig.ab1964[0]}, frühestens ${P.langjaehrig.fruehestens[0]}`, P.langjaehrig.status, P.langjaehrig.quelle[0]],
      ["Schwerbehinderte (35 J.)", `abschlagsfrei ${P.schwerbehindert.ab1964.grenze[0]}, frühestens ${P.schwerbehindert.ab1964.frueh[0]}`, P.schwerbehindert.status, P.schwerbehindert.quelle[0]],
      ["Besonders langjährig (45 J.)", `abschlagsfrei ${P.besondersLangjaehrig.ab1964[0]}, nicht früher`, P.besondersLangjaehrig.status, P.besondersLangjaehrig.quelle[0]],
      ["KV allgemeiner Beitragssatz", pr(P.kv.allgemein.wert), P.kv.allgemein.status, P.kv.allgemein.quelle],
      ["KV Anteil Rentner", "Hälfte inkl. Zusatzbeitrag", P.kv.anteilRentner.status, P.kv.anteilRentner.quelle],
      ...P.kv.zusatzDurchschnitt.map((zb) => [`KV durchschnittlicher Zusatzbeitrag ${zb.jahr}`, pr(zb.wert), zb.status, zb.quelle]),
      [`Bezugsgröße ${P.versorgung.bezugsgroesseMonat.jahr} je Monat`, eur2(P.versorgung.bezugsgroesseMonat.wert), P.versorgung.bezugsgroesseMonat.status, P.versorgung.bezugsgroesseMonat.quelle],
      ["Bezugsgröße 2027 je Monat (gilt erst nach Verkündung)", eur2(P.versorgung.bezugsgroesse2027.wert), P.versorgung.bezugsgroesse2027.status, P.versorgung.bezugsgroesse2027.quelle],
      // Wert wie in der Rechnung (Anteil der Bezugsgröße des Jahres), damit Tabelle und Rechnung nie auseinanderlaufen
      ["Betriebsrenten: KV-Freibetrag (einmal für alle)", eur2(Math.round(C.bezugsgroesse(Number(heute.slice(0, 4))) / P.versorgung.anteilBezugsgroesse.wert * 100) / 100), P.versorgung.freibetragKV.status, P.versorgung.freibetragKV.quelle],
      ["Betriebsrenten: KV-Satz", "allgemeiner Satz + Zusatzbeitrag, voll", P.versorgung.kvVollerSatz.status, P.versorgung.kvVollerSatz.quelle],
      ["Betriebsrenten: PV", "ganzer Betrag über 1/20 der Bezugsgröße", P.versorgung.pvGanzUeberGrenze.status, P.versorgung.pvGanzUeberGrenze.quelle],
      ["VBL / Zusatzversorgung öffentlicher Dienst", "zählt wie Betriebsrente", P.versorgung.zusatzversorgungZaehlt.status, P.versorgung.zusatzversorgungZaehlt.quelle],
      ["Privat krankenversichert: Zuschuss der Rentenversicherung", "halber allg. Satz + halber Ø-Zusatzbeitrag, höchstens ½ Beitrag", P.kv.pkvZuschuss.status, P.kv.pkvZuschuss.quelle],
      ["VBL: Kürzung bei früherem Beginn", pr(P.versorgung.vblAbschlagJeMonat.wert) + " je Monat, höchstens " + pr(P.versorgung.vblAbschlagHoechstens.wert), P.versorgung.vblAbschlagJeMonat.status, P.versorgung.vblAbschlagJeMonat.quelle],
      ["Ertragsanteil (§ 22 EStG), Beginn mit 60 / 63 / 67 / 70 / 75", [60, 63, 67, 70, 75].map(a => P.steuer.ertragsanteil.tabelle[a] + " %").join(" / "), P.steuer.ertragsanteil.status, P.steuer.ertragsanteil.quelle],
      ["PV Beitragssatz (Rentner allein)", pr(P.pv.satz.wert), P.pv.satz.status, P.pv.satz.quelle],
      ["PV Zuschlag kinderlos", "+ " + pk(P.pv.kinderlosZuschlag.wert), P.pv.kinderlosZuschlag.status, P.pv.kinderlosZuschlag.quelle],
      ["PV Zuschlag kinderlos ab 2027", "+ " + pk(P.pv.kinderlosZuschlagEntwurf2027.wert), P.pv.kinderlosZuschlagEntwurf2027.status, P.pv.kinderlosZuschlagEntwurf2027.quelle],
      [`PV Abschlag je Kind (${P.pv.abschlagJeKind.abKind}.–${P.pv.abschlagJeKind.bisKind}., unter ${P.pv.abschlagJeKind.unterAlter})`, "− " + pk(P.pv.abschlagJeKind.wert), P.pv.abschlagJeKind.status, P.pv.abschlagJeKind.quelle],
      ["Besteuerungsanteil", `${pr(C.besteuerungsanteil(2026))} (2026), + ${pk(P.steuer.besteuerungsanteil.schritt)} je Jahr, 100 % ab ${P.steuer.besteuerungsanteil.vollAb}`, P.steuer.besteuerungsanteil.status, P.steuer.besteuerungsanteil.quelle],
      ["Werbungskosten-Pauschbetrag", ganz(P.steuer.werbungskostenPauschale.wert), P.steuer.werbungskostenPauschale.status, P.steuer.werbungskostenPauschale.quelle],
      ["Sonderausgaben-Pauschbetrag", ganz(P.steuer.sonderausgabenPauschale.wert), P.steuer.sonderausgabenPauschale.status, P.steuer.sonderausgabenPauschale.quelle],
      ["KV/PV als Sonderausgaben", "voll", P.steuer.vorsorgeKvPv.status, P.steuer.vorsorgeKvPv.quelle],
      ["Grundfreibetrag 2026", ganz(P.steuer.tarif2026.grundfreibetrag), P.steuer.tarif2026.status, P.steuer.tarif2026.quelle],
      ["Grundfreibetrag 2027", ganz(P.steuer.grundfreibetrag2027Entwurf.wert), P.steuer.grundfreibetrag2027Entwurf.status, P.steuer.grundfreibetrag2027Entwurf.quelle],
      ["Soli-Freigrenze", ganz(P.steuer.soliFreigrenze.wert) + " Einkommensteuer", P.steuer.soliFreigrenze.status, P.steuer.soliFreigrenze.quelle],
      ["Paare, gemeinsame Steuererklärung: Splitting-Verfahren", `${P.steuer.splitting.wert} × Steuer auf die Hälfte des gemeinsamen zu versteuernden Einkommens`, P.steuer.splitting.status, P.steuer.splitting.quelle],
      ["Soli-Freigrenze bei Splitting", ganz(P.steuer.soliFreigrenzeSplitting.wert) + " Einkommensteuer", P.steuer.soliFreigrenzeSplitting.status, P.steuer.soliFreigrenzeSplitting.quelle],
    ];
    const label = { gesetz: "Gesetz", festgelegt: "festgelegt", entwurf: "Entwurf, nicht verrechnet" };
    $("q-tab").tBodies[0].innerHTML = z.map(([n, v, s, q]) => `<tr><td>${esc(n)}</td><td class="n">${esc(v)}</td><td>${esc(label[s] || s)}</td><td>${link(q.url, q.titel)}</td></tr>`).join("");
  }

  // Bei Eingaben den gewählten Rentenbeginn behalten, wenn es ihn noch gibt (wunschMi)
  function formGeaendert() { kvArtZeigen(); profil = formLesen(); if (aktiv === 0) istBeispiel = false; speichern(); wunschMi = liste[idx] ? liste[idx].beginnMi : null; idx = 0; render(); wunschMi = null; }
  // Datumsfelder: Punkte beim Tippen automatisch setzen (iPhone-Zifferntastatur hat keinen Punkt).
  // Läuft vor der Berechnung (capture); beim Löschen und beim Ändern mitten im Text bleibt die Eingabe, wie sie ist.
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (!(DATEN.includes(el.id) || (el.dataset && el.dataset.typ === "datum"))) return;
    if ((e.inputType || "").startsWith("delete") || el.selectionStart !== el.value.length) return;
    const neu = datumMaske(el.value);
    if (neu !== el.value) el.value = neu;
  }, true);
  $("form").addEventListener("input", formGeaendert);
  $("bav-neu").addEventListener("click", () => { const z = bavZeile(null); $("bav-liste").append(z); bavKnopf(); z.querySelector("input").focus(); });
  $("form").addEventListener("submit", (e) => e.preventDefault());
  // Beim Verlassen eines Feldes einheitlich anzeigen: „1250“ → „1.250“, „15031968“ → „15.03.1968“
  document.addEventListener("change", (e) => {
    const el = e.target;
    if (ZAHLEN.includes(el.id)) { const n = zahl(el.value); if (n !== "" && !Number.isNaN(n)) el.value = feldText(el.id, n); }
    if (DATEN.includes(el.id)) { const d = datumLesen(el.value); if (/^\d{4}-/.test(d)) el.value = datumText(d); }
  });
  // Meine Angaben löschen: erst nachfragen, danach einige Sekunden „Rückgängig“ anbieten
  // Schätzhilfe Versicherungsjahre (Rechnung in util.js)
  $("wz-ok").addEventListener("click", () => {
    const j = window.DP_UTIL.jahreSchaetzen($("wz-seit").value.trim(), $("wz-luecke").value.trim() === "" ? "" : zahl($("wz-luecke").value), heute);
    if (j === "") { $("wz-erg").textContent = "Bitte ein Jahr wie 1987 eintragen; Jahre ohne Beiträge leer lassen oder als Zahl."; return; }
    $("wartezeit_heute").value = zahlText(j);
    $("wz-erg").textContent = `${zahlText(j)} Jahre eingetragen.`;
    $("form").dispatchEvent(new Event("input"));
  });
  $("f-wz-aendern").addEventListener("click", () => { $("d-box").open = true; $("wartezeit_heute").scrollIntoView({ block: "center", behavior: ruhig() ? "auto" : "smooth" }); $("wartezeit_heute").focus({ preventScroll: true }); });
  $("reset").addEventListener("click", () => { $("loeschen-frage").hidden = false; $("loeschen-ja").focus(); });
  $("loeschen-nein").addEventListener("click", () => { $("loeschen-frage").hidden = true; $("reset").focus(); });
  let rueckTimer = null;
  $("loeschen-ja").addEventListener("click", () => {
    $("loeschen-frage").hidden = true;
    const vorher = {};
    try { for (const k of [KEY, KEY2, VKEY]) vorher[k] = localStorage.getItem(k); } catch { /* */ }
    personen[1] = null; aktiv = 0; profil = { ...BEISPIEL }; personen[0] = profil; istBeispiel = true;
    verheiratet = false;
    try { for (const k of [KEY, KEY2, VKEY]) localStorage.removeItem(k); } catch { /* */ }
    formFuellen(); idx = 0; render(); erinnerungen();
    const z = $("geloescht"); z.hidden = false; $("rueckgaengig").focus();
    clearTimeout(rueckTimer); rueckTimer = setTimeout(() => { z.hidden = true; }, 15000);
    $("rueckgaengig").onclick = () => {
      clearTimeout(rueckTimer); z.hidden = true;
      try { for (const [k, v] of Object.entries(vorher)) if (v != null) localStorage.setItem(k, v); } catch { /* */ }
      const p0 = laden(), p1 = laden(KEY2);
      if (p0) { profil = p0; personen[0] = p0; istBeispiel = false; }
      personen[1] = p1; verheiratet = vorher[VKEY] === "1";
      formFuellen(); idx = 0; render(); erinnerungen();
    };
  });

  const gespeichert = laden();
  profil = gespeichert || { ...BEISPIEL };
  istBeispiel = !gespeichert;
  personen[0] = profil;
  personen[1] = laden(KEY2);
  formFuellen();
  // Tabellen-Beschriftung für Handy-Ansicht (.stack) und sichere externe Links im statischen HTML
  const tabLabels = () => { for (const c of document.querySelectorAll(".stack td:not([data-l])")) { let i = 0, p = c; while ((p = p.previousElementSibling)) i += p.colSpan; c.dataset.l = c.closest("table").rows[0].cells[i]?.textContent || ""; } };
  const extLinks = () => { for (const l of document.querySelectorAll('a[href^="http"]:not([rel])')) l.rel = "noopener noreferrer external"; };
  const mo = new MutationObserver(() => { tabLabels(); extLinks(); });
  mo.observe(document.body, { childList: true, subtree: true });

  // ---- Schritt-für-Schritt-Wege (feste HTML-Texte aus faq.js) ----
  // Jeder Weg aufklappbar: man öffnet nur den, den man geht (am iPhone sonst sehr lang)
  const wegeHtml = () => (window.DP_WEGE || []).map((w) => `<details class="weg"><summary>${esc(w.titel)}</summary><ol>${w.schritte.map((t) => `<li>${t}</li>`).join("")}</ol>${w.fuss ? `<p>${w.fuss}</p>` : ""}</details>`).join("");

  // ---- Geführter Einstieg ----
  const WKEY = "dprente.assistent.fertig";
  let wStep = 1;
  const pflicht = $("pflicht"), csvBox = $("csv-box"), riBox = $("ri-box"), optional = $("optional");
  const heim = { ri: [riBox.parentNode, riBox.nextSibling], pflicht: [pflicht.parentNode, pflicht.nextSibling], csv: [csvBox.parentNode, csvBox.nextSibling], opt: [optional.parentNode, optional.nextSibling] };
  function wizShow(n) {
    wStep = n;
    document.querySelectorAll("#wiz .pane").forEach((p) => (p.hidden = Number(p.dataset.step) !== n));
    $("wiz-pos").textContent = `Schritt ${n} von 4`;
    $("wiz-bar").style.width = `${n * 25}%`;
    $("wiz-back").hidden = n === 1;
    $("wiz-next").textContent = n === 1 ? "Los geht’s" : n === 2 ? "Ich habe meine Werte" : n === 3 ? "Weiter" : "Ergebnis anzeigen";
    $("wiz-err").hidden = true;
    const h = document.querySelector(`#wiz .pane[data-step="${n}"] h1, #wiz .pane[data-step="${n}"] h2`);
    if (h) { h.tabIndex = -1; h.focus(); }
    window.scrollTo(0, 0);
  }
  function wizStart() {
    if (aktiv !== 0) wechseln(0);
    $("wiz-slot3").append(riBox, pflicht, csvBox);
    $("wiz-slot4").append(optional);
    optional.open = true;
    // Beispielwerte nicht in den Assistenten übernehmen, auch nicht die optionalen (sonst bleibt z. B. 2,9 % fest stehen)
    if (istBeispiel) { for (const f of FELDER) { const el = $(f); if (el.type === "checkbox") el.checked = false; else if (el.tagName === "SELECT") el.selectedIndex = 0; else el.value = ""; } kvArtZeigen(); }
    document.body.classList.add("wizmode");
    $("wiz").hidden = false;
    wizShow(1);
  }
  function wizEnde(beispiel) {
    heim.pflicht[0].insertBefore(pflicht, heim.pflicht[1]);
    heim.csv[0].insertBefore(csvBox, heim.csv[1]);
    heim.ri[0].insertBefore(riBox, heim.ri[1]);
    heim.opt[0].insertBefore(optional, heim.opt[1]);
    optional.open = false;
    document.body.classList.remove("wizmode");
    $("wiz").hidden = true;
    try { localStorage.setItem(WKEY, "1"); } catch { /* */ }
    if (beispiel) { profil = { ...BEISPIEL }; istBeispiel = true; formFuellen(); }
    idx = 0; render();
    location.hash = "blick";
    $("h-titel").tabIndex = -1; $("h-titel").focus({ preventScroll: true });
    // Ganz nach oben, damit der Hinweis „Sie sehen Beispielwerte“ nicht unter der Navigation verschwindet
    window.scrollTo(0, 0);
  }
  $("wiz-next").addEventListener("click", () => {
    if (wStep === 3) {
      const p = formLesen();
      if (letzteFehler.length) { const e = $("wiz-err"); e.textContent = letzteFehler.join(" "); e.hidden = false; return; }
      const { fehlt, ids } = offen(p);
      markieren(ids);
      if (fehlt.length) {
        const e = $("wiz-err"); e.textContent = "Bitte noch eintragen: " + fehlt.join(", ") + "."; e.hidden = false;
        // Zum ersten fehlenden Feld springen (am iPhone sieht man die Meldung unten sonst nicht zusammen mit dem Feld)
        const el = $(ids[0]); el.scrollIntoView({ block: "center", behavior: ruhig() ? "auto" : "smooth" }); el.focus({ preventScroll: true });
        return;
      }
      if (p.ri_prognose < p.ri_anwartschaft) { const e = $("wiz-err"); e.textContent = "Die Hochrechnung ist kleiner als die bisherige Anwartschaft. Bitte die Werte tauschen oder prüfen."; e.hidden = false; return; }
      profil = p; if (aktiv === 0) istBeispiel = false; speichern();
    }
    if (wStep === 4) { profil = formLesen(); if (aktiv === 0) istBeispiel = false; speichern(); wizEnde(false); return; }
    wizShow(wStep + 1);
  });
  $("wiz-back").addEventListener("click", () => wizShow(Math.max(1, wStep - 1)));
  $("wiz-skip").addEventListener("click", () => wizEnde(!laden()));
  $("wiz-start").addEventListener("click", wizStart);
  $("b-eigene").addEventListener("click", wizStart);
  // Einlesen als Startpunkt: im Assistenten direkt zu Schritt 3 mit Dateiauswahl, auf der Startseite ins Formular
  $("wiz-einlesen").addEventListener("click", () => { wizShow(3); $("ri-datei").click(); });
  function einlesenStarten() { $("d-box").open = true; $("ri-box").scrollIntoView({ block: "start", behavior: ruhig() ? "auto" : "smooth" }); $("ri-datei").click(); }
  $("b-einlesen").addEventListener("click", einlesenStarten);

  // ---- Paare: zwei Renten nebeneinander, gemeinsames Netto ----
  function personWahl() {
    const hat = !!personen[1];
    for (const id of ["p-wahl-blick", "p-wahl-daten"]) {
      const box = $(id);
      box.hidden = !hat;
      box.innerHTML = hat ? ["Sie", "Partner/in"].map((t, i) => `<button type="button" data-p="${i}" aria-pressed="${i === aktiv}">${t}</button>`).join("") : "";
    }
    $("partner-neu").hidden = hat || istBeispiel; // Paare erst mit eigenen Werten (sonst Beispiel + echte Werte)
    $("partner-weg").hidden = !hat || aktiv !== 1;
    $("verheiratet-zeile").hidden = !hat;
    $("verheiratet").checked = verheiratet;
    $("h-wer").textContent = aktiv ? "Rente Partner/in" : "Ihre Rente";
  }
  function wechseln(i) {
    if (i === aktiv || !personen[i]) return;
    personen[aktiv] = profil; aktiv = i; profil = personen[i];
    formFuellen(); idx = 0; render();
  }
  for (const id of ["p-wahl-blick", "p-wahl-daten"]) $(id).addEventListener("click", (e) => {
    const b = e.target.closest("button[data-p]");
    if (!b) return;
    const i = Number(b.dataset.p);
    wechseln(i);
    $(id).querySelector(`[data-p="${i}"]`).focus();
  });
  $("partner-neu").addEventListener("click", () => {
    personen[aktiv] = profil;
    personen[1] = profilPruefen({}, heute).profil;
    wechseln(1); speichern();
    $("d-box").open = true; $("geburtsdatum").focus();
  });
  $("verheiratet").addEventListener("change", () => {
    verheiratet = $("verheiratet").checked;
    try { if (verheiratet) localStorage.setItem(VKEY, "1"); else localStorage.removeItem(VKEY); } catch { /* */ }
    paar();
  });
  $("partner-weg").addEventListener("click", () => {
    personen[1] = null; verheiratet = false; try { localStorage.removeItem(KEY2); localStorage.removeItem(VKEY); } catch { /* */ }
    aktiv = 0; profil = personen[0]; formFuellen(); idx = 0; render(); $("partner-neu").focus();
  });
  // Ergebnis zur Regelaltersgrenze für eine Person, oder null, wenn Angaben fehlen
  function regelErgebnis(p0) {
    if (!p0 || !p0.geburtsdatum || !p0.ri_datum || p0.ri_anwartschaft === "" || !(p0.ri_prognose > 0) || p0.wartezeit_heute === "" || p0.ri_prognose < p0.ri_anwartschaft) return null;
    const q = fuerRechnung(p0), l = C.szenarien(q);
    if (!l.length || l[0].fehler) return null;
    const r = l.find((x) => x.beginnMi === C.grenzen(q.geburtsdatum).regel.monat);
    return r && r.moeglich ? r : null;
  }
  // Gemeinsames Netto; Splitting nur bei Verheirateten und nur, wenn es die Steuer senkt (mindestens 1 € im Monat)
  function paarWerte() {
    personen[aktiv] = profil;
    const [a, b] = personen.map(regelErgebnis);
    const w = { a, b, netto: a && b ? a.netto + b.netto : null, split: null, notiz: "Jede Rente zur eigenen Regelaltersgrenze. Steuer je Person einzeln." };
    if (a && b && verheiratet) {
      const s = C.paarSteuer(a, b);
      if (s.vorteil >= 1) {
        w.netto = s.netto; w.split = s;
        w.notiz = "Jede Rente zur eigenen Regelaltersgrenze. Steuer mit gemeinsamer Steuererklärung (Splitting, § 32a Abs. 5 EStG), sobald beide Renten laufen." + (s.soliHinweis ? " " + s.soliHinweis : "");
      } else w.notiz += " Eine gemeinsame Steuererklärung senkt die Steuer hier nicht.";
    }
    return w;
  }
  function paar() {
    const hat = !!personen[1];
    $("paar").hidden = !hat;
    if (!hat) return;
    const { a, b, split, notiz } = paarWerte();
    // Summe aus den angezeigten ganzen Euro, damit die Rechnung darunter auf den Euro aufgeht
    const ganz = a && b ? Math.round(a.netto) + Math.round(b.netto) + (split ? Math.round(split.vorteil) : 0) : null;
    $("paar-netto").textContent = ganz == null ? "–" : eur(ganz);
    // Ab wann der gemeinsame Betrag gilt: wenn beide Renten laufen (der spätere Beginn)
    const spaeter = a && b ? (a.beginnMi >= b.beginnMi ? a : b) : null;
    $("paar-ab").textContent = spaeter ? ` ab ${datumLang(spaeter.beginn)}` : "";
    // Als kleine Rechnung, damit sich der Betrag nachrechnen lässt
    $("paar-teile").textContent = a && b
      ? `Sie ${eur(a.netto)} (ab ${datumLang(a.beginn)}) + Partner/in ${eur(b.netto)} (ab ${datumLang(b.beginn)})` + (split ? ` + ${eur(split.vorteil)} weniger Steuer im Monat durch gemeinsame Steuererklärung` : "") + ` = ${eur(ganz)}`
      : `${a ? `Sie ${eur(a.netto)}` : "Sie: Angaben fehlen noch"} · ${b ? `Partner/in ${eur(b.netto)}` : "Partner/in: Angaben fehlen noch"}`;
    $("paar-notiz").textContent = notiz;
  }

  // ---- Erinnerungen, nur auf diesem Gerät ----
  const RWKEY = "dprente.rentenwert.gesehen", RIKEY = "dprente.erinnerung.ri";
  const lies = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const setze = (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } };
  function erinnerungen() {
    const box = $("erinnerungen"), liste2 = [];
    // Neuer aktueller Rentenwert seit dem letzten Besuch (kommt mit einem Update der App)
    const rw = C.rentenwertAm(heute), gesehen = lies(RWKEY);
    if (rw && !gesehen) setze(RWKEY, rw.ab);
    else if (rw && gesehen < rw.ab) liste2.push({ text: `Seit ${datumLang(rw.ab)} gilt ein neuer aktueller Rentenwert (${eur2(rw.wert)}), schon eingerechnet.`, ok: ["Verstanden", () => setze(RWKEY, rw.ab)] });
    // Renteninformation älter als ein Jahr: in der Regel kommt jedes Jahr eine neue
    const vorEinemJahr = `${Number(heute.slice(0, 4)) - 1}${heute.slice(4)}`;
    personen.forEach((p, i) => {
      if (!p || (i === 0 && istBeispiel) || !p.ri_datum || p.ri_datum > vorEinemJahr || lies(RIKEY + i) === p.ri_datum) return;
      liste2.push({
        text: `${i ? "Die Renteninformation Partner/in" : "Ihre Renteninformation"} ist vom ${datumText(p.ri_datum)}. Ist eine neuere gekommen?`,
        los: ["Neue einlesen", () => { wechseln(i); einlesenStarten(); }],
        ok: ["Ausblenden", () => setze(RIKEY + i, p.ri_datum)],
      });
    });
    box.replaceChildren(...liste2.map((e) => {
      const z = document.createElement("p"); z.className = "banner erinnerung"; z.setAttribute("role", "status");
      const t = document.createElement("span"); t.textContent = e.text; z.append(t);
      for (const [k, cls] of [["los", "btn"], ["ok", "ghost"]]) {
        if (!e[k]) continue;
        const b = document.createElement("button"); b.type = "button"; b.className = cls; b.textContent = e[k][0];
        b.addEventListener("click", () => { e[k][1](); z.remove(); });
        z.append(b);
      }
      return z;
    }));
  }
  // Kalenderdatei (.ics) mit jährlichen Erinnerungen: wird auf dem Gerät erzeugt und nur heruntergeladen
  function kalender() {
    personen[aktiv] = profil;
    const ymd = (d) => d.replace(/-/g, "");
    // 29.02. gibt es nicht in jedem Jahr: dann jährlich am 28.02.
    const naechster = (md) => { const mmdd = md === "02-29" ? "02-28" : md; return `${heute.slice(5) < mmdd ? heute.slice(0, 4) : Number(heute.slice(0, 4)) + 1}-${mmdd}`; };
    const tx = (s) => s.replace(/[\\,;]/g, (c) => "\\" + c);
    const adresse = location.href.split(/[?#]/)[0];
    const z = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//dpRente//Erinnerungen//DE", "CALSCALE:GREGORIAN"];
    const termin = (uid, datum, titel, text) => z.push("BEGIN:VEVENT", `UID:${uid}@dprente`, `DTSTAMP:${ymd(heute)}T000000Z`, `DTSTART;VALUE=DATE:${ymd(datum)}`, `SUMMARY:${tx(titel)}`, `DESCRIPTION:${tx(text)}`, "RRULE:FREQ=YEARLY", "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${tx(titel)}`, "TRIGGER:PT9H", "END:VALARM", "END:VEVENT");
    termin("rentenwert", naechster("07-01"), "dpRente: neuer Rentenwert", `Zum 1. Juli wird der aktuelle Rentenwert neu festgesetzt. dpRente öffnen und unter Hilfe auf eine neue Version prüfen: ${adresse}`);
    personen.forEach((p, i) => { if (p && p.ri_datum && !(istBeispiel && i === 0)) termin(`renteninformation-${i}`, naechster(p.ri_datum.slice(5)), i ? "dpRente: neue Renteninformation (Partner/in)?" : "dpRente: neue Renteninformation?", `Ist eine neue Renteninformation gekommen? In dpRente einlesen: ${adresse}`); });
    z.push("END:VCALENDAR");
    // Zeilen über 75 Byte falten (RFC 5545 Abschnitt 3.1): Fortsetzung beginnt mit einem Leerzeichen, keine Zeichen zerteilen
    const bytes = (c) => new TextEncoder().encode(c).length;
    const falten = (zeile) => { const teile = []; let akt = "", n = 0; for (const c of zeile) { const b = bytes(c); if (n + b > (teile.length ? 74 : 75)) { teile.push(akt); akt = ""; n = 0; } akt += c; n += b; } teile.push(akt); return teile.join("\r\n "); };
    const url = URL.createObjectURL(new Blob([z.map(falten).join("\r\n") + "\r\n"], { type: "text/calendar" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "dprente-erinnerungen.ics" });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  $("kalender").addEventListener("click", kalender);

  // ---- Zusammenfassung zum Drucken oder als PDF (eine Seite, nur im Druck sichtbar) ----
  function druckFuellen() {
    personen[aktiv] = profil;
    const zeile = (k, v) => `<tr><th>${esc(k)}</th><td class="n">${esc(v)}</td></tr>`;
    const block = (p, wer, gewaehlt) => {
      if (!p) return "";
      const r = regelErgebnis(p);
      if (!r) return `<div class="person"><h2>${esc(wer)}</h2><p>Angaben unvollständig.</p></div>`;
      let h = `<div class="person"><h2>${esc(wer)}</h2><table>` +
        zeile("Regelaltersrente ab", datumLang(r.beginn)) + zeile("Beginn mit", alterMit(r.grenzen.regel.alter)) +
        zeile("Gesetzliche Rente", eur2(r.brutto)) + (r.erhoehungSeitBrief > 0 ? zeile("davon Hochrechnung laut Brief", eur(r.briefRente)) + zeile("davon Rentenerhöhung seit dem Brief", eur(r.erhoehungSeitBrief)) : "") +
        (r.bav ? zeile("Weitere Renten", eur2(r.bav)) : "") + zeile("Brutto im Monat", eur2(r.bruttoGesamt)) +
        zeile("Krankenversicherung", "− " + eur2(r.kvGesamt)) + zeile("Pflegeversicherung", "− " + eur2(r.pvGesamt)) + zeile("Steuer", "− " + eur2(r.steuer)) +
        zeile("Netto im Monat", eur2(r.netto)) + "</table>";
      if (gewaehlt && gewaehlt.moeglich && gewaehlt.beginnMi !== r.beginnMi) {
        h += `<h3>Gewählter Beginn: ${esc(artText(gewaehlt.rentenart))}</h3><table>` + zeile("Beginn", datumLang(gewaehlt.beginn)) + zeile("Netto im Monat", eur2(gewaehlt.netto)) +
          (gewaehlt.monateFrueh ? zeile("Abschlag, lebenslang", C.pct(1 - gewaehlt.zugangsfaktor, 1)) : gewaehlt.zuschlagMonate ? zeile("Zuschlag", C.pct(gewaehlt.zugangsfaktor - 1, 1)) : zeile("Abschlag", "keiner")) +
          zeile("Unterschied netto", (gewaehlt.netto >= r.netto ? "+ " : "− ") + eur2(Math.abs(gewaehlt.netto - r.netto))) + "</table>";
      }
      h += `<h3>Angaben</h3><table>` + zeile("Geburtsdatum", datumText(p.geburtsdatum)) + zeile("Renteninformation vom", datumText(p.ri_datum)) +
        zeile("Rentenanwartschaft", eur2(Number(p.ri_anwartschaft))) + zeile("Hochrechnung", eur2(Number(p.ri_prognose))) + zeile("Versicherungsjahre", zahlText(p.wartezeit_heute)) +
        zeile("Krankenversicherung", p.kv_art === "pkv" ? "privat" : "gesetzlich") + "</table></div>";
      return h;
    };
    const sel = liste[idx];
    const pw = paarWerte();
    $("druck").innerHTML = `<h1>dpRente: Zusammenfassung</h1><p>Erstellt am ${esc(datumText(heute))} · Version ${esc(vText(V.version, V.commit))}${istBeispiel ? " · <b>Beispielwerte</b>" : ""}</p>` +
      (personen[1] ? `<p class="gemeinsam">Gemeinsam: <b>${pw.netto == null ? "–" : esc(eur2(pw.netto))}</b> netto im Monat${pw.split ? `, davon ${esc(eur2(pw.split.vorteil))} weniger Steuer durch gemeinsame Steuererklärung` : ""}.</p><p>${esc(pw.notiz)}</p>` : "") +
      `<div class="personen${personen[1] ? " zwei" : ""}">` + block(personen[0], personen[1] ? "Sie" : "Ihre Rente", personen[1] ? null : sel) + block(personen[1], "Partner/in", null) + "</div>" +
      `<p class="klein">Orientierung, keine Rentenauskunft: heutige Werte und Beitragssätze, ohne künftige Rentenerhöhungen. Verbindlich ist allein die Rentenauskunft der Deutschen Rentenversicherung. Rechenweg und Quellen: ${esc(location.href.split(/[?#]/)[0])}</p>`;
  }
  $("drucken").addEventListener("click", () => { druckFuellen(); window.print(); });
  window.addEventListener("beforeprint", druckFuellen);

  // ---- Version: installierte Nummer anzeigen und mit GitHub Pages vergleichen ----
  const V = window.DP_VERSION || { nummer: 0, datum: "" };
  const vText = (v, c) => (v || "–") + (c ? ` (${c})` : "");
  $("v-nr").textContent = vText(V.version, V.commit);
  $("v-datum").textContent = datumText(V.datum);
  let onlineNr = 0, updateHinweis = "";
  async function versionPruefen() {
    const st = $("v-status");
    st.textContent = "wird geprüft …";
    try {
      const res = await fetch(`version.js?pruefen=${Date.now()}`, { cache: "no-store" });
      const txt = res.ok ? await res.text() : "";
      const m = /nummer:\s*(\d+)/.exec(txt);
      if (!m) throw new Error("keine Versionsnummer");
      const online = Number(m[1]);
      const ov = /version:\s*"([0-9.]+)"/.exec(txt), oc = /commit:\s*"([0-9a-f]{0,40})"/.exec(txt);
      onlineNr = online;
      $("v-update").hidden = online <= V.nummer;
      st.textContent = online > V.nummer ? `Version ${ov ? vText(ov[1], oc && oc[1]) : online} ist verfügbar.${updateHinweis}` : "aktuell ✓";
    } catch {
      st.textContent = "Prüfung gerade nicht möglich (offline?).";
    }
  }
  $("v-pruefen").addEventListener("click", versionPruefen);
  // Aktualisieren: neuen Service Worker abwarten, dann frisch laden. Ist danach noch die alte Version da,
  // einmal alles Zwischengespeicherte (nur App-Dateien, nicht Ihre Eingaben) verwerfen und erneut laden.
  $("v-update").addEventListener("click", async () => {
    const b = $("v-update"); b.disabled = true; b.textContent = "Wird aktualisiert …";
    try {
      const r = await navigator.serviceWorker?.getRegistration();
      if (r) {
        await r.update();
        if (r.installing || r.waiting) await new Promise((ok) => { const t = setTimeout(ok, 8000); navigator.serviceWorker.addEventListener("controllerchange", () => { clearTimeout(t); ok(); }, { once: true }); });
      }
    } catch { /* ohne Service Worker einfach neu laden */ }
    location.replace(`./?aktualisiert=${onlineNr || V.nummer + 1}`);
  });
  (async () => {
    const q = new URLSearchParams(location.search), ziel = Number(q.get("aktualisiert"));
    if (!ziel) return;
    if (V.nummer < ziel && !q.has("hart")) {
      try { for (const r of (await navigator.serviceWorker?.getRegistrations()) || []) await r.unregister(); } catch { /* */ }
      try { for (const k of await caches.keys()) if (k.startsWith("dprente-")) await caches.delete(k); } catch { /* */ }
      location.replace(`./?aktualisiert=${ziel}&hart=1`);
      return;
    }
    history.replaceState(null, "", location.pathname + location.hash);
    if (V.nummer < ziel) updateHinweis = " Das Update hat nicht geklappt: bitte die App einmal ganz schließen und neu öffnen.";
  })();
  versionPruefen();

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
}
