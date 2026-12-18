/* dati.js — Dove l'app tiene mazzi, carte e progressi.
   Tutto resta SOLO su questo telefono (localStorage). Solo quando crei carte da un documento,
   quel documento viene mandato a Google (Gemini) per essere letto: vedi gemini.js. */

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

// Le lingue che l'app riconosce: servono alla voce che legge le carte e alla dettatura
const LINGUE = {
  it: { nome: "italiano", voce: "it-IT" }, en: { nome: "inglese", voce: "en-GB" },
  fr: { nome: "francese", voce: "fr-FR" }, es: { nome: "spagnolo", voce: "es-ES" },
  de: { nome: "tedesco", voce: "de-DE" }, pt: { nome: "portoghese", voce: "pt-PT" },
  la: { nome: "latino", voce: "it-IT" }, el: { nome: "greco", voce: "el-GR" },
  ru: { nome: "russo", voce: "ru-RU" }, zh: { nome: "cinese", voce: "zh-CN" },
  ja: { nome: "giapponese", voce: "ja-JP" }, ko: { nome: "coreano", voce: "ko-KR" },
  ar: { nome: "arabo", voce: "ar-SA" }, nl: { nome: "olandese", voce: "nl-NL" },
  pl: { nome: "polacco", voce: "pl-PL" }, ro: { nome: "rumeno", voce: "ro-RO" },
  tr: { nome: "turco", voce: "tr-TR" }, sv: { nome: "svedese", voce: "sv-SE" },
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
const DATA_OK = /^\d{4}-\d{2}-\d{2}$/;

// Per confrontare due testi senza badare a maiuscole, accenti e punteggiatura
function normalizza(t) {
  return String(t ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/* ---------- Caricare e salvare ---------- */
function nuovoId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function datiVuoti() { return { versione: 2, mazzi: [], carte: [], giorni: {}, record: {}, impostazioni: { nuoveAlGiorno: 20 } }; }

function taglia(x, max) { return String(x ?? "").trim().slice(0, max); }

function sistemaLingue(l) {
  if (!l || typeof l !== "object") return null;
  const f = String(l.fronte || "").toLowerCase().slice(0, 2), r = String(l.retro || "").toLowerCase().slice(0, 2);
  if (!LINGUE[f] && !LINGUE[r]) return null;
  return { fronte: LINGUE[f] ? f : "it", retro: LINGUE[r] ? r : "it" };
}

// Il "programma" di un mazzo: normale, verifica in una data, oppure ricorrente in certi giorni
function sistemaPiano(p) {
  if (p && p.tipo === "verifica" && DATA_OK.test(p.data)) return { tipo: "verifica", data: p.data };
  if (p && p.tipo === "ricorrente" && Array.isArray(p.giorni)) {
    const giorni = [...new Set(p.giorni.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort();
    if (giorni.length) return { tipo: "ricorrente", giorni, quante: Math.min(100, Math.max(5, Math.round(Number(p.quante) || 20))) };
  }
  return { tipo: "normale" };
}

// Controlla che i dati abbiano la forma giusta e completa quello che manca (va bene anche per le copie della versione 1)
function sistema(d) {
  if (!d || typeof d !== "object" || !Array.isArray(d.mazzi) || !Array.isArray(d.carte)) throw new Error("Non è una copia di Flashcard");
  const r = datiVuoti();
  r.mazzi = d.mazzi
    .filter((m) => m && typeof m.id === "string" && typeof m.nome === "string")
    .map((m) => ({
      id: m.id, nome: taglia(m.nome, 80) || "Mazzo", colore: GESSETTI[m.colore] ? m.colore : "bianco",
      creato: Number(m.creato) || Date.now(), lingue: sistemaLingue(m.lingue), piano: sistemaPiano(m.piano), fonte: taglia(m.fonte, 120),
    }));
  const esiste = new Set(r.mazzi.map((m) => m.id));
  r.carte = d.carte
    .filter((c) => c && typeof c.id === "string" && esiste.has(c.mazzo))
    .map((c) => ({
      id: c.id, mazzo: c.mazzo,
      fronte: taglia(c.fronte, 2000), retro: taglia(c.retro, 2000),
      nota: taglia(c.nota, 600), argomento: taglia(c.argomento, 60), dubbio: taglia(c.dubbio, 300),
      intervallo: Math.max(0, Number(c.intervallo) || 0),
      facilita: Math.min(3, Math.max(1.3, Number(c.facilita) || 2.5)),
      ripetizioni: Math.max(0, Number(c.ripetizioni) || 0),
      errori: Math.max(0, Number(c.errori) || 0),
      scadenza: DATA_OK.test(c.scadenza) ? c.scadenza : null,
      vista: DATA_OK.test(c.vista) ? c.vista : null,
      ultimoVoto: [1, 2, 3].includes(c.ultimoVoto) ? c.ultimoVoto : 0,
      creata: Number(c.creata) || Date.now(),
    }));
  if (d.giorni && typeof d.giorni === "object") {
    for (const [g, v] of Object.entries(d.giorni)) {
      if (!DATA_OK.test(g) || !v || typeof v !== "object") continue;
      const nuoveMazzo = {};
      if (v.nuoveMazzo && typeof v.nuoveMazzo === "object") {
        for (const [id, n] of Object.entries(v.nuoveMazzo)) if (+n > 0) nuoveMazzo[id] = +n;
      }
      r.giorni[g] = { tot: +v.tot || 0, viste: +v.viste || 0, ricordate: +v.ricordate || 0, nuove: +v.nuove || 0, pratica: +v.pratica || 0, nuoveMazzo };
    }
  }
  if (d.record && typeof d.record === "object") {
    for (const [k, v] of Object.entries(d.record)) if (k.length < 90 && Number.isFinite(+v) && +v > 0) r.record[k] = +v;
  }
  const n = Number(d.impostazioni && d.impostazioni.nuoveAlGiorno);
  if (n >= 1 && n <= 200) r.impostazioni.nuoveAlGiorno = Math.round(n);
  return r;
}

function carica() {
  try {
    const t = localStorage.getItem(CHIAVE);
    if (t) return sistema(JSON.parse(t));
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

// Il resoconto di un giorno (lo crea se non c'è)
function giornata(g = oggi()) {
  return D.giorni[g] || (D.giorni[g] = { tot: 0, viste: 0, ricordate: 0, nuove: 0, pratica: 0, nuoveMazzo: {} });
}

/* ---------- Mazzi ---------- */
function mazzo(id) { return D.mazzi.find((m) => m.id === id); }
function carteDel(idMazzo) { return idMazzo ? D.carte.filter((c) => c.mazzo === idMazzo) : D.carte; }

function creaMazzo(nome, colore = "giallo", extra = {}) {
  const m = {
    id: nuovoId(), nome: taglia(nome, 80) || "Nuovo mazzo", colore: GESSETTI[colore] ? colore : "giallo", creato: Date.now(),
    lingue: sistemaLingue(extra.lingue), piano: { tipo: "normale" }, fonte: taglia(extra.fonte, 120),
  };
  D.mazzi.push(m); salva(); return m;
}
function eliminaMazzo(id) {
  D.mazzi = D.mazzi.filter((m) => m.id !== id);
  D.carte = D.carte.filter((c) => c.mazzo !== id);
  salva();
}

/* ---------- Carte ---------- */
function nuovaCarta(idMazzo, fronte, retro, extra = {}) {
  return {
    id: nuovoId(), mazzo: idMazzo, fronte: taglia(fronte, 2000), retro: taglia(retro, 2000),
    nota: taglia(extra.nota, 600), argomento: taglia(extra.argomento, 60), dubbio: taglia(extra.dubbio, 300),
    intervallo: 0, facilita: 2.5, ripetizioni: 0, errori: 0, scadenza: null, vista: null, ultimoVoto: 0, creata: Date.now(),
  };
}
function aggiungiCarta(idMazzo, fronte, retro, extra) { const c = nuovaCarta(idMazzo, fronte, retro, extra); D.carte.push(c); salva(); return c; }
function carta(id) { return D.carte.find((c) => c.id === id); }
function eliminaCarta(id) { D.carte = D.carte.filter((c) => c.id !== id); salva(); }

// "Incolla lista": una carta per riga, domanda e risposta separate da ; oppure da un tab (copiando da un foglio di calcolo)
function leggiRighe(t) {
  const buone = [], scartate = [];
  t.split(/\r?\n/).forEach((riga) => {
    if (!riga.trim()) return;
    const m = riga.match(/^(.*?)\s*(?:\t|;)\s*(.*)$/);
    if (m && m[1].trim() && m[2].trim()) buone.push([m[1].trim(), m[2].trim()]);
    else scartate.push(riga.trim());
  });
  return { buone, scartate };
}

/* ---------- Il mazzo di esempio del primo avvio ---------- */
function aggiungiEsempio(d) {
  const m = { id: nuovoId(), nome: "Inglese (esempio)", colore: "azzurro", creato: Date.now(), lingue: { fronte: "en", retro: "it" }, piano: { tipo: "normale" }, fonte: "" };
  d.mazzi.push(m);
  [
    ["apple", "mela"], ["to borrow", "prendere in prestito"], ["although", "sebbene, anche se"],
    ["nevertheless", "tuttavia, ciononostante"], ["to achieve", "raggiungere, ottenere"],
    ["weather", "il tempo (meteo)"], ["to look forward to", "non vedere l'ora di"], ["enough", "abbastanza"],
  ].forEach(([f, r]) => d.carte.push(nuovaCarta(m.id, f, r, { argomento: "Parole utili" })));
}

/* ---------- Copia di sicurezza (la chiave di Google NON ci finisce mai) ---------- */
function testoCopia() { return JSON.stringify({ app: "flashcard", salvata: new Date().toISOString(), ...D }, null, 1); }
function ripristina(t) { D = sistema(JSON.parse(t)); salva(); }
function cancellaTutto() { D = datiVuoti(); salva(); }
