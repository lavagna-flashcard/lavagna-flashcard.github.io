/* ripasso.js — Le regole del ripasso: quando torna una carta, i programmi dei mazzi e la serie dei giorni.
   Idea di base: ogni carta ha un "intervallo" (quanti giorni aspettare) e una "facilità".
   - Difficile  → torna tra poche carte e domani; la carta diventa un po' più "difficile".
   - Così così  → l'intervallo cresce poco.
   - Facile     → l'intervallo si moltiplica: 3 giorni, poi 7, 18, 45...
   I programmi cambiano il calendario di un mazzo:
   - Verifica    → tutte le carte imparate entro la vigilia, ripasso finale e "ripasso lampo" la mattina.
   - Ricorrente  → il mazzo torna solo nei giorni scelti, con circa N carte ogni volta.              */

const SICURA = 21;            // da 21 giorni in su una carta è "sicura"
const MASSIMO = 365;          // una carta non sparisce mai per più di un anno
const MASSIMO_RICORRENTE = 30; // nei mazzi ricorrenti, mai più di un mese
const RITORNO = 3;            // una carta difficile ritorna dopo 3 carte

const NOMI_GIORNI = ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"];
const SIGLE_GIORNI = ["L", "M", "M", "G", "V", "S", "D"];

function stato(c) {
  if (!c.ripetizioni) return "nuova";
  return c.intervallo >= SICURA ? "sicura" : "in corso";
}
function scaduta(c, g = oggi()) { return c.ripetizioni > 0 && (!c.scadenza || c.scadenza <= g); }
// Una carta "difficile": l'ultima volta l'hai sbagliata, oppure la sbagli spesso
function difficile(c) { return c.ripetizioni > 0 && (c.ultimoVoto === 1 || c.facilita < 2.1 || c.errori >= 2); }
function giornoSett(g = oggi()) { return (inData(g).getDay() + 6) % 7; }   // 0 = lunedì … 6 = domenica
const perScadenza = (a, b) => (a.scadenza || "").localeCompare(b.scadenza || "");

// Il programma di un mazzo; una verifica già passata fa tornare il mazzo normale
function piano(m) {
  const p = (m && m.piano) || { tipo: "normale" };
  if (p.tipo === "verifica" && p.data < oggi()) return { tipo: "normale", passata: p.data };
  return p;
}
// Il primo giorno, a partire da "da", che è uno dei giorni scelti del mazzo ricorrente
function prossimoGiornoDi(p, da) {
  let g = da;
  for (let i = 0; i < 7; i++) { if (p.giorni.includes(giornoSett(g))) return g; g = piuGiorni(g, 1); }
  return da;
}

// Quante carte nuove posso ancora aggiungere oggi nei mazzi "normali" (il limite vale per tutti insieme)
function nuoveRimaste(g = oggi()) {
  const x = D.giorni[g];
  if (!x) return D.impostazioni.nuoveAlGiorno;
  let usate = 0;
  if (x.nuoveMazzo && Object.keys(x.nuoveMazzo).length) {
    for (const [id, n] of Object.entries(x.nuoveMazzo)) { const m = mazzo(id); if (!m || piano(m).tipo === "normale") usate += n; }
  } else usate = x.nuove || 0;
  return Math.max(0, D.impostazioni.nuoveAlGiorno - usate);
}

// Le carte di oggi di UN mazzo, secondo il suo programma
function oggiDel(m, g, libere) {
  const p = piano(m);
  const tutte = carteDel(m.id);
  const nuove = tutte.filter((c) => !c.ripetizioni).sort((a, b) => a.creata - b.creata);
  const scadute = tutte.filter((c) => scaduta(c, g)).sort(perScadenza);

  if (p.tipo === "verifica") {
    const mancano = distanza(g, p.data);
    // la mattina della verifica: solo le più difficili, per un ripasso lampo
    // (se non ce ne sono, le 10 meno sicure)
    if (mancano === 0) {
      const viste = tutte.filter((c) => c.ripetizioni && c.vista !== g);
      const diff = viste.filter(difficile);
      return { scadute: (diff.length ? diff : viste.sort((a, b) => a.facilita - b.facilita || a.intervallo - b.intervallo).slice(0, 10)).slice(0, 20), nuove: [] };
    }
    // la vigilia: tutte le carte, una volta
    if (mancano === 1) return { scadute: tutte.filter((c) => c.ripetizioni && c.vista !== g), nuove };
    // prima: le nuove divise in parti uguali fino a due giorni prima
    const giaOggi = (D.giorni[g] && D.giorni[g].nuoveMazzo && D.giorni[g].nuoveMazzo[m.id]) || 0;
    const quota = Math.ceil((nuove.length + giaOggi) / (mancano - 1)) - giaOggi;
    return { scadute, nuove: nuove.slice(0, Math.max(0, quota)) };
  }
  if (p.tipo === "ricorrente") {
    if (!p.giorni.includes(giornoSett(g))) return { scadute: [], nuove: [], riposo: true };
    const fatte = tutte.filter((c) => c.vista === g).length;
    let posti = Math.max(0, p.quante - fatte - scadute.length);
    const n = nuove.slice(0, posti);
    posti -= n.length;
    // se avanza posto, qualche carta in anticipo così ogni "lezione" ha le sue carte
    const anticipo = posti > 0 ? tutte.filter((c) => c.ripetizioni && !scaduta(c, g) && c.vista !== g).sort(perScadenza).slice(0, posti) : [];
    return { scadute: scadute.concat(anticipo), nuove: n };
  }
  return { scadute, nuove: nuove.slice(0, libere) };
}

function daRipassare(idMazzo, g = oggi()) {
  let libere = nuoveRimaste(g);
  const mazzi = idMazzo ? [mazzo(idMazzo)].filter(Boolean) : D.mazzi;
  const r = { scadute: [], nuove: [], quante: 0 };
  for (const m of mazzi) {
    const x = oggiDel(m, g, libere);
    if (piano(m).tipo === "normale") libere -= x.nuove.length;
    r.scadute.push(...x.scadute);
    r.nuove.push(...x.nuove);
  }
  r.quante = r.scadute.length + r.nuove.length;
  return r;
}

// Il nuovo intervallo per una risposta (senza toccare la carta): serve anche per scrivere "tra 3 giorni" sotto i tasti
function nuovoIntervallo(c, voto) {
  const nuova = !c.ripetizioni;
  let n;
  if (voto === 1) n = 1;
  else if (voto === 2) n = nuova ? 1 : Math.max(1, Math.ceil(c.intervallo * 1.2));
  else n = nuova ? 3 : Math.max(c.intervallo + 1, Math.round(c.intervallo * c.facilita));
  return Math.min(tettoDi(mazzo(c.mazzo)), n);
}
// Il massimo di giorni prima che una carta torni, secondo il programma del mazzo
function tettoDi(m, g = oggi()) {
  const p = piano(m);
  if (p.tipo === "ricorrente") return MASSIMO_RICORRENTE;
  if (p.tipo === "verifica") { const mancano = distanza(g, p.data); if (mancano >= 2) return mancano - 1; }
  return MASSIMO;
}

function pianifica(c, voto, g = oggi()) {
  let giorni = nuovoIntervallo(c, voto);
  // un po' di variazione (±10%) così le carte non scadono tutte lo stesso giorno
  if (giorni >= 4) giorni = Math.round(giorni * (0.9 + Math.random() * 0.2));
  const m = mazzo(c.mazzo), p = piano(m);
  c.intervallo = Math.min(tettoDi(m, g), Math.max(1, giorni));
  if (voto === 1) { c.facilita = Math.max(1.3, c.facilita - 0.2); c.errori++; }
  else if (voto === 2) c.facilita = Math.max(1.3, c.facilita - 0.15);
  else c.facilita = Math.min(3, c.facilita + 0.1);
  c.facilita = Math.round(c.facilita * 100) / 100;
  c.ripetizioni++;
  let scad = piuGiorni(g, c.intervallo);
  if (p.tipo === "ricorrente") scad = prossimoGiornoDi(p, scad);
  c.scadenza = scad;
}

function quando(giorni) {
  if (giorni <= 0) return "tra poco";
  if (giorni === 1) return "domani";
  if (giorni < 30) return `tra ${giorni} giorni`;
  const mesi = Math.round(giorni / 30);
  return mesi === 1 ? "tra 1 mese" : `tra ${mesi} mesi`;
}

/* ---------- Segnare una risposta ----------
   "dovuta" = la carta era da ripassare oggi (o nuova): allora la risposta sposta il suo calendario.
   Altrimenti è allenamento: conta per la serie, e se la sbagli torna domani nel ripasso.          */
function registra(c, voto, dovuta, prima = true) {
  const g = oggi();
  const x = giornata(g);
  x.tot++;
  if (prima) {
    if (dovuta) {
      if (!c.ripetizioni) { x.nuove++; x.nuoveMazzo[c.mazzo] = (x.nuoveMazzo[c.mazzo] || 0) + 1; }
      else { x.viste++; if (voto > 1) x.ricordate++; }
      pianifica(c, voto, g);
    } else {
      x.pratica++;
      const domani = piuGiorni(g, 1);
      if (voto === 1 && c.ripetizioni && (!c.scadenza || c.scadenza > domani)) c.scadenza = domani;
    }
  }
  c.vista = g;
  c.ultimoVoto = voto;
}
// Allenamento "leggero" (lampo, abbina, ascolta): conta solo per la serie
function registraPratica(quante = 1) { const x = giornata(); x.tot += quante; x.pratica += quante; }

/* ---------- Una sessione di ripasso a carte ---------- */
function mescola(lista) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// modo: "oggi", "anticipo", "libero" (allenamento), "speedrun"
function nuovaSessione(modo, carte, { dovute = [], contrario = false, titolo = "", chiave = "" } = {}) {
  return {
    modo, titolo, contrario, chiave,
    coda: carte.map((c) => c.id), totale: carte.length, fatte: 0,
    voti: { 1: 0, 2: 0, 3: 0 }, viste: new Set(), sbagliate: new Set(), cosi: new Set(),
    dovute: new Set(dovute.map((c) => c.id)), inizio: Date.now(),
  };
}
function sessioneDiOggi(idMazzo) {
  const { scadute, nuove } = daRipassare(idMazzo || null);
  const carte = mescola(scadute).concat(nuove);
  return nuovaSessione("oggi", carte, { dovute: carte });
}
function sessioneInAnticipo(idMazzo) {
  // niente da fare oggi: prendo le 10 carte che scadrebbero prima
  const carte = mescola(carteDel(idMazzo || null).filter((c) => c.ripetizioni > 0).sort(perScadenza).slice(0, 10));
  return nuovaSessione("anticipo", carte, { dovute: carte });
}

// voto: 1 = difficile, 2 = così così, 3 = facile
function rispondi(s, c, voto) {
  s.coda.shift();
  const prima = !s.viste.has(c.id);
  if (prima) { s.viste.add(c.id); s.voti[voto]++; }
  registra(c, voto, s.dovute.has(c.id), prima);
  // se era già stata sbagliata in questa sessione, resta comunque per domani
  if (s.sbagliate.has(c.id) && s.dovute.has(c.id)) {
    c.intervallo = 1;
    const p = piano(mazzo(c.mazzo));
    c.scadenza = p.tipo === "ricorrente" ? prossimoGiornoDi(p, piuGiorni(oggi(), 1)) : piuGiorni(oggi(), 1);
  }
  let torna = false, dove = RITORNO;
  if (voto === 1) { s.sbagliate.add(c.id); torna = true; }
  else if (voto === 2 && s.modo === "speedrun" && !s.cosi.has(c.id)) { s.cosi.add(c.id); torna = true; dove = s.coda.length; }
  if (torna) s.coda.splice(Math.min(dove, s.coda.length), 0, c.id);
  else s.fatte++;
  salva();
}

/* ---------- La serie di giorni di fila ---------- */
function serie() {
  const attivi = new Set(Object.keys(D.giorni).filter((g) => D.giorni[g].tot > 0));
  const fattaOggi = attivi.has(oggi());
  let g = fattaOggi ? oggi() : piuGiorni(oggi(), -1);
  let corrente = 0;
  while (attivi.has(g)) { corrente++; g = piuGiorni(g, -1); }
  let record = 0, fila = 0, prima = null;
  [...attivi].sort().forEach((x) => {
    fila = prima && distanza(prima, x) === 1 ? fila + 1 : 1;
    record = Math.max(record, fila);
    prima = x;
  });
  return { corrente, record: Math.max(record, corrente), fattaOggi };
}

// I record (lampo, abbina, speedrun, prova): "meglio" se più alto o più basso
function nuovoRecord(chiave, valore, piuBasso = false) {
  const prima = D.record[chiave];
  const battuto = !prima || (piuBasso ? valore < prima : valore > prima);
  if (battuto) { D.record[chiave] = valore; salva(); }
  return { battuto: battuto && !!prima, primo: !prima, prima };
}
function tempo(ms) { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }
