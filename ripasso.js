/* ripasso.js — Le regole del ripasso: quando torna una carta e la serie dei giorni di fila.
   Idea di base: ogni carta ha un "intervallo" (quanti giorni aspettare) e una "facilità".
   - Difficile  → torna tra poche carte e domani; la carta diventa un po' più "difficile".
   - Così così  → l'intervallo cresce poco.
   - Facile     → l'intervallo si moltiplica: 3 giorni, poi 7, 18, 45...                     */

const SICURA = 21;        // da 21 giorni in su una carta è "sicura"
const MASSIMO = 365;      // una carta non sparisce mai per più di un anno
const RITORNO = 3;        // una carta difficile ritorna dopo 3 carte

function stato(c) {
  if (!c.ripetizioni) return "nuova";
  return c.intervallo >= SICURA ? "sicura" : "in corso";
}
function scaduta(c, g = oggi()) { return c.ripetizioni > 0 && (!c.scadenza || c.scadenza <= g); }

// Quante carte nuove posso ancora aggiungere oggi (il limite vale per tutti i mazzi insieme)
function nuoveRimaste() {
  const g = D.giorni[oggi()];
  return Math.max(0, D.impostazioni.nuoveAlGiorno - (g ? g.nuove : 0));
}

function daRipassare(idMazzo) {
  const g = oggi();
  const tutte = carteDel(idMazzo);
  const scadute = tutte.filter((c) => scaduta(c, g)).sort((a, b) => (a.scadenza || "").localeCompare(b.scadenza || ""));
  const nuove = tutte.filter((c) => !c.ripetizioni).sort((a, b) => a.creata - b.creata);
  return { scadute, nuove, quante: scadute.length + Math.min(nuove.length, nuoveRimaste()) };
}

// Il nuovo intervallo per una risposta (senza toccare la carta): serve anche per scrivere "tra 3 giorni" sotto i tasti
function nuovoIntervallo(c, voto) {
  const nuova = !c.ripetizioni;
  if (voto === 1) return 1;
  if (voto === 2) return nuova ? 1 : Math.max(1, Math.ceil(c.intervallo * 1.2));
  return nuova ? 3 : Math.max(c.intervallo + 1, Math.round(c.intervallo * c.facilita));
}

function pianifica(c, voto) {
  let giorni = nuovoIntervallo(c, voto);
  // un po' di variazione (±10%) così le carte non scadono tutte lo stesso giorno
  if (giorni >= 4) giorni = Math.round(giorni * (0.9 + Math.random() * 0.2));
  c.intervallo = Math.min(MASSIMO, Math.max(1, giorni));
  if (voto === 1) { c.facilita = Math.max(1.3, c.facilita - 0.2); c.errori++; }
  else if (voto === 2) c.facilita = Math.max(1.3, c.facilita - 0.15);
  else c.facilita = Math.min(3, c.facilita + 0.1);
  c.facilita = Math.round(c.facilita * 100) / 100;
  c.ripetizioni++;
  c.scadenza = piuGiorni(oggi(), c.intervallo);
}

function quando(giorni) {
  if (giorni <= 0) return "tra poco";
  if (giorni === 1) return "domani";
  if (giorni < 30) return `tra ${giorni} giorni`;
  const mesi = Math.round(giorni / 30);
  return mesi === 1 ? "tra 1 mese" : `tra ${mesi} mesi`;
}

/* ---------- Una sessione di ripasso ---------- */
function mescola(lista) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function creaSessione(idMazzo, inAnticipo = false) {
  let carte;
  if (inAnticipo) {
    // niente da fare oggi: prendo le 10 carte che scadrebbero prima
    carte = carteDel(idMazzo).filter((c) => c.ripetizioni > 0)
      .sort((a, b) => (a.scadenza || "").localeCompare(b.scadenza || "")).slice(0, 10);
    carte = mescola(carte);
  } else {
    const { scadute, nuove } = daRipassare(idMazzo);
    carte = mescola(scadute).concat(nuove.slice(0, nuoveRimaste()));
  }
  return {
    mazzo: idMazzo || null, coda: carte.map((c) => c.id), totale: carte.length, fatte: 0,
    voti: { 1: 0, 2: 0, 3: 0 }, viste: new Set(), sbagliate: new Set(),
  };
}

// voto: 1 = difficile, 2 = così così, 3 = facile
function rispondi(s, c, voto) {
  const g = oggi();
  const giornata = D.giorni[g] || (D.giorni[g] = { tot: 0, viste: 0, ricordate: 0, nuove: 0 });
  giornata.tot++;
  s.coda.shift();

  if (!s.viste.has(c.id)) {
    // prima risposta di oggi su questa carta: è quella che conta per i progressi
    s.viste.add(c.id);
    s.voti[voto]++;
    if (!c.ripetizioni) giornata.nuove++;
    else { giornata.viste++; if (voto > 1) giornata.ricordate++; }
    pianifica(c, voto);
  }
  // se era già stata sbagliata in questa sessione, resta comunque per domani
  if (s.sbagliate.has(c.id)) { c.intervallo = 1; c.scadenza = piuGiorni(g, 1); }

  if (voto === 1) {
    s.sbagliate.add(c.id);
    s.coda.splice(Math.min(RITORNO, s.coda.length), 0, c.id);
  } else s.fatte++;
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
