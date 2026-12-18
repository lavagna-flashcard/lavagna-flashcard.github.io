/* dati.js — Dove l'app tiene mazzi, carte e progressi.
   Tutto resta SOLO su questo telefono (localStorage): niente account, niente internet. */

const CHIAVE = "flashcard.dati";

// I gessetti tra cui scegliere il colore di un mazzo
const GESSETTI = {
  bianco: { nome: "Bianco", colore: "#f2efe6" },
  giallo: { nome: "Giallo", colore: "#f3d469" },
  rosa: { nome: "Rosa", colore: "#f29bb8" },
  azzurro: { nome: "Azzurro", colore: "#8fd0ee" },
  verde: { nome: "Verde", colore: "#a6e3a1" },
  arancio: { nome: "Arancio", colore: "#f5b27a" },
};

/* ---------- Le date: sempre "anno-mese-giorno" secondo l'orologio del telefono ---------- */
function giorno(d = new Date()) {
  const due = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`;
}
function oggi() { return giorno(); }
function inData(g) { const [a, m, d] = g.split("-").map(Number); return new Date(a, m - 1, d); }
function piuGiorni(g, n) { const d = inData(g); d.setDate(d.getDate() + n); return giorno(d); }
function distanza(da, a) {
  const utc = (g) => { const [y, m, d] = g.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((utc(a) - utc(da)) / 864e5);
}

/* ---------- Caricare e salvare ---------- */
function nuovoId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function datiVuoti() { return { versione: 1, mazzi: [], carte: [], giorni: {}, impostazioni: { nuoveAlGiorno: 20 } }; }

// Controlla che i dati abbiano la forma giusta e completa quello che manca
function sistema(d) {
  if (!d || typeof d !== "object" || !Array.isArray(d.mazzi) || !Array.isArray(d.carte)) throw new Error("Non è una copia di Flashcard");
  const r = datiVuoti();
  r.mazzi = d.mazzi
    .filter((m) => m && typeof m.id === "string" && typeof m.nome === "string")
    .map((m) => ({ id: m.id, nome: m.nome.slice(0, 80), colore: GESSETTI[m.colore] ? m.colore : "bianco", creato: Number(m.creato) || Date.now() }));
  const esiste = new Set(r.mazzi.map((m) => m.id));
  r.carte = d.carte
    .filter((c) => c && typeof c.id === "string" && esiste.has(c.mazzo))
    .map((c) => ({
      id: c.id, mazzo: c.mazzo,
      fronte: String(c.fronte ?? ""), retro: String(c.retro ?? ""),
      intervallo: Math.max(0, Number(c.intervallo) || 0),
      facilita: Math.min(3, Math.max(1.3, Number(c.facilita) || 2.5)),
      ripetizioni: Math.max(0, Number(c.ripetizioni) || 0),
      errori: Math.max(0, Number(c.errori) || 0),
      scadenza: /^\d{4}-\d{2}-\d{2}$/.test(c.scadenza) ? c.scadenza : null,
      creata: Number(c.creata) || Date.now(),
    }));
  if (d.giorni && typeof d.giorni === "object") {
    for (const [g, v] of Object.entries(d.giorni)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(g) && v && typeof v === "object") {
        r.giorni[g] = { tot: +v.tot || 0, viste: +v.viste || 0, ricordate: +v.ricordate || 0, nuove: +v.nuove || 0 };
      }
    }
  }
  const n = Number(d.impostazioni && d.impostazioni.nuoveAlGiorno);
  if (n >= 1 && n <= 200) r.impostazioni.nuoveAlGiorno = Math.round(n);
  return r;
}

function carica() {
  try {
    const testo = localStorage.getItem(CHIAVE);
    if (testo) return sistema(JSON.parse(testo));
  } catch (e) { console.warn("Dati illeggibili, riparto con il mazzo di esempio", e); }
  const d = datiVuoti();
  aggiungiEsempio(d);
  return d;
}

let D = carica();

function salva() {
  try { localStorage.setItem(CHIAVE, JSON.stringify(D)); return true; }
  catch (e) { avviso("Non riesco a salvare: la memoria è piena."); return false; }
}

/* ---------- Mazzi ---------- */
function mazzo(id) { return D.mazzi.find((m) => m.id === id); }
function carteDel(idMazzo) { return idMazzo ? D.carte.filter((c) => c.mazzo === idMazzo) : D.carte; }

function creaMazzo(nome, colore = "giallo") {
  const m = { id: nuovoId(), nome: nome.trim().slice(0, 80), colore, creato: Date.now() };
  D.mazzi.push(m); salva(); return m;
}
function eliminaMazzo(id) {
  D.mazzi = D.mazzi.filter((m) => m.id !== id);
  D.carte = D.carte.filter((c) => c.mazzo !== id);
  salva();
}

/* ---------- Carte ---------- */
function nuovaCarta(idMazzo, fronte, retro) {
  return { id: nuovoId(), mazzo: idMazzo, fronte: fronte.trim(), retro: retro.trim(), intervallo: 0, facilita: 2.5, ripetizioni: 0, errori: 0, scadenza: null, creata: Date.now() };
}
function aggiungiCarta(idMazzo, fronte, retro) { const c = nuovaCarta(idMazzo, fronte, retro); D.carte.push(c); salva(); return c; }
function carta(id) { return D.carte.find((c) => c.id === id); }
function eliminaCarta(id) { D.carte = D.carte.filter((c) => c.id !== id); salva(); }

// "Tante insieme": una carta per riga, domanda e risposta separate da ; oppure da un tab (copiando da un foglio di calcolo)
function leggiRighe(testo) {
  const buone = [], scartate = [];
  testo.split(/\r?\n/).forEach((riga) => {
    if (!riga.trim()) return;
    const m = riga.match(/^(.*?)\s*(?:\t|;)\s*(.*)$/);
    if (m && m[1].trim() && m[2].trim()) buone.push([m[1].trim(), m[2].trim()]);
    else scartate.push(riga.trim());
  });
  return { buone, scartate };
}

/* ---------- Il mazzo di esempio del primo avvio ---------- */
function aggiungiEsempio(d) {
  const m = { id: nuovoId(), nome: "Inglese (esempio)", colore: "azzurro", creato: Date.now() };
  d.mazzi.push(m);
  [
    ["apple", "mela"], ["to borrow", "prendere in prestito"], ["although", "sebbene, anche se"],
    ["nevertheless", "tuttavia, ciononostante"], ["to achieve", "raggiungere, ottenere"],
    ["weather", "il tempo (meteo)"], ["to look forward to", "non vedere l'ora di"], ["enough", "abbastanza"],
  ].forEach(([f, r]) => d.carte.push(nuovaCarta(m.id, f, r)));
}

/* ---------- Copia di sicurezza ---------- */
function testoCopia() { return JSON.stringify({ app: "flashcard", salvata: new Date().toISOString(), ...D }, null, 1); }
function ripristina(testo) { D = sistema(JSON.parse(testo)); salva(); }
function cancellaTutto() { D = datiVuoti(); salva(); }
