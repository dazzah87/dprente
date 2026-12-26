/* dpRente – Oberfläche, Teil „Erinnerungen und Kalender“. Klassisches Skript ohne Build-Schritt: alle Teile in app/ teilen sich
 * den globalen Gültigkeitsbereich (Reihenfolge in index.html), app.js startet am Ende. Rechnet nichts selbst. */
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
  // Renteninformation älter als ein Jahr: bis 54 kommt jedes Jahr eine neue, ab 55 alle drei Jahre stattdessen eine Rentenauskunft (§ 109 SGB VI)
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
// Datei auf dem Gerät erzeugen und herunterladen. Safari fragt vorher nach: die Adresse muss bis zur Antwort gültig bleiben
function herunterladen(text, type, name) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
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
  herunterladen(z.map(falten).join("\r\n") + "\r\n", "text/calendar", "dprente-erinnerungen.ics");
}
$("kalender").addEventListener("click", kalender);
