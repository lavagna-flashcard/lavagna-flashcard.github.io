/* modi.js — "Allenati": tanti modi diversi di ripassare (quiz, scrivi, lampo, abbina, ascolta,
   speedrun, prova di verifica) e i programmi dei mazzi (verifica in una data, argomento ricorrente). */

const A = { mazzo: "", filtro: "tutte", contrario: false };   // cosa ripassare
let G = null;          // il gioco in corso
let ultimoGioco = null; // per "Ancora" e "Ripassa gli errori"
let bloccoSchermo = null;

const IC = (d) => `<svg class="icona" viewBox="0 0 24 24">${d}</svg>`;
const MODI = [
  { k: "libero", nome: "Carte", spiega: "Gira e rispondi, come sempre", min: 1, colore: "#f2efe6", icona: IC('<rect x="3" y="6" width="11" height="14" rx="2"/><path d="M17 8l3 3-3 3M14 11h6"/>') },
  { k: "quiz", nome: "Quiz", spiega: "Scegli la risposta giusta tra 4", min: 4, colore: "#8fd0ee", icona: IC('<rect x="3" y="4" width="18" height="5" rx="1.5"/><rect x="3" y="11" width="18" height="5" rx="1.5"/><path d="M6 20h4"/><path d="M15 6.5l1.5 1.5 3-3"/>') },
  { k: "scrivi", nome: "Scrivi o detta", spiega: "Scrivi la risposta, io la controllo", min: 1, colore: "#a6e3a1", icona: IC('<path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/>') },
  { k: "lampo", nome: "Lampo 60\"", spiega: "Giusto o sbagliato? Più che puoi in un minuto", min: 4, colore: "#f3d469", icona: IC('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>') },
  { k: "abbina", nome: "Abbina", spiega: "Unisci ogni domanda alla sua risposta", min: 3, colore: "#f5b27a", icona: IC('<rect x="3" y="4" width="7" height="6" rx="1"/><rect x="14" y="14" width="7" height="6" rx="1"/><path d="M10 7h4a2 2 0 0 1 2 2v5"/>') },
  { k: "ascolta", nome: "Ascolta", spiega: "Te le leggo ad alta voce, mani libere", min: 1, colore: "#f29bb8", icona: IC('<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>') },
  { k: "speedrun", nome: "Speedrun", spiega: "Tutto il mazzo oggi, finché le sai tutte", min: 1, colore: "#f3d469", icona: IC('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>') },
  { k: "prova", nome: "Prova di verifica", spiega: "20 domande, il voto alla fine", min: 4, colore: "#a6e3a1", icona: IC('<path d="M6 3h9l4 4v14H6z"/><path d="M9 12l2 2 4-4M9 17h6"/>') },
];

function contaArgomenti(carte) {
  const m = new Map();
  carte.forEach((c) => { if (c.argomento) m.set(c.argomento, (m.get(c.argomento) || 0) + 1); });
  return m;
}
function carteSelezionate() {
  let carte = A.mazzo ? carteDel(A.mazzo) : D.carte.slice();
  if (A.filtro === "difficili") carte = carte.filter(difficile);
  else if (A.filtro.startsWith("arg:")) carte = carte.filter((c) => c.argomento === A.filtro.slice(4));
  return carte;
}
function testoRecord(k) {
  const chiave = A.mazzo || "tutti", r = D.record;
  if (k === "lampo" && r.lampo) return `Record: ${r.lampo} giuste`;
  if (k === "abbina" && r.abbina) return `Record: ${(r.abbina / 10).toFixed(1).replace(".", ",")} s a coppia`;
  if (k === "speedrun" && r["speedrun:" + chiave]) return `Record: ${tempo(r["speedrun:" + chiave])}`;
  if (k === "prova" && r["prova:" + chiave]) return `Miglior voto: ${testoVoto(r["prova:" + chiave] / 2)}`;
  return "";
}
function testoVoto(v) { return Number.isInteger(v) ? String(v) : `${Math.floor(v)}½`; }

/* ---------- La schermata "Allenati" ---------- */
function disegnaAllenati() {
  const box = $("#allenati-contenuto");
  if (A.mazzo && !mazzo(A.mazzo)) A.mazzo = "";
  if (!D.carte.length) {
    box.innerHTML = `<div class="riquadro centro"><h2 class="gesso">Ancora nessuna carta</h2><p class="tenue">Crea un mazzo, poi torna qui ad allenarti in tanti modi diversi.</p><button class="bottone pieno" data-vai="crea">${ICONA_MAGIA} Crea un mazzo</button></div>`;
    return;
  }
  const base = A.mazzo ? carteDel(A.mazzo) : D.carte;
  const nDiff = base.filter(difficile).length;
  const argomenti = contaArgomenti(base);
  if (A.filtro.startsWith("arg:") && !argomenti.has(A.filtro.slice(4))) A.filtro = "tutte";
  if (A.filtro === "difficili" && !nDiff) A.filtro = "tutte";
  const n = carteSelezionate().length;
  const chip = (attr, val, testo, attivo) => `<button class="scelta ${attivo ? "scelta-attiva" : ""}" ${attr}="${esc(val)}" aria-pressed="${attivo}">${testo}</button>`;
  const conPiano = D.mazzi.filter((m) => piano(m).tipo !== "normale");

  box.innerHTML = `
    <div class="riquadro">
      <h2 class="gesso">Cosa ripassi</h2>
      <div class="scelte">${chip("data-a-mazzo", "", "Tutti i mazzi", !A.mazzo)}${D.mazzi.filter((m) => carteDel(m.id).length).map((m) => chip("data-a-mazzo", m.id, esc(m.nome), A.mazzo === m.id)).join("")}</div>
      <div class="scelte">${chip("data-a-filtro", "tutte", `Tutte · ${base.length}`, A.filtro === "tutte")}${nDiff ? chip("data-a-filtro", "difficili", `Solo le difficili · ${nDiff}`, A.filtro === "difficili") : ""}${[...argomenti].slice(0, 20).map(([a, q]) => chip("data-a-filtro", "arg:" + a, `${esc(a)} · ${q}`, A.filtro === "arg:" + a)).join("")}</div>
      <label class="interruttore"><input type="checkbox" id="a-contrario" ${A.contrario ? "checked" : ""}><span>Al contrario <small class="tenue">(davanti la risposta, indovini la domanda)</small></span></label>
    </div>
    <div class="modi">${MODI.map((m) => {
      const no = n < m.min, rec = testoRecord(m.k);
      return `<button class="modo" data-modo="${m.k}" ${no ? "disabled" : ""} style="--c:${m.colore}">
        <span class="modo-icona">${m.icona}</span><b class="gesso">${m.nome}</b><small>${m.spiega}</small>
        ${no ? `<i class="record">Servono almeno ${m.min} carte</i>` : rec ? `<i class="record">${rec}</i>` : ""}
      </button>`;
    }).join("")}</div>
    <h2 class="gesso sottotitolo">Programmi</h2>
    <div class="modi due">
      <button class="modo" data-azione-a="verifica" style="--c:#8fd0ee"><span class="modo-icona">${ICONA_CALENDARIO}</span><b class="gesso">Ho una verifica</b><small>Ti preparo un piano giorno per giorno fino alla data</small></button>
      <button class="modo" data-azione-a="ricorrente" style="--c:#f29bb8"><span class="modo-icona">${ICONA_RICORRENTE}</span><b class="gesso">Argomento ricorrente</b><small>Un po' ogni settimana, nei giorni che scegli</small></button>
    </div>
    ${conPiano.length ? `<ul class="piani">${conPiano.map((m) => `<li>${puntoGesso(m.colore)}<span class="nome">${esc(m.nome)}<small>${esc(testoPiano(m))}</small></span><button class="bottone piccolo" data-cambia-piano="${m.id}">Cambia</button></li>`).join("")}</ul>` : ""}`;
}

function iniziaModo(k) {
  const carte = carteSelezionate();
  if (!carte.length) return avviso("Nessuna carta scelta");
  const r = daRipassare(A.mazzo || null);
  const scelte = new Set(carte.map((c) => c.id));
  const dovute = r.scadute.concat(r.nuove).filter((c) => scelte.has(c.id));
  const titolo = A.mazzo ? mazzo(A.mazzo).nome : "";
  const chiave = A.mazzo || "tutti";
  ultimoGioco = { modo: k, mazzo: A.mazzo, filtro: A.filtro, contrario: A.contrario };
  if (k === "libero") return iniziaStudio(nuovaSessione("libero", mescola(carte).slice(0, 60), { dovute, contrario: A.contrario, titolo }));
  if (k === "speedrun") return iniziaStudio(nuovaSessione("speedrun", mescola(carte), { dovute: carte.filter((c) => !c.ripetizioni || scaduta(c)), contrario: A.contrario, titolo, chiave: "speedrun:" + chiave }));
  iniziaGioco(k, carte, { dovute, titolo, chiave });
}
// Dalla schermata Ripassa: il ripasso di oggi, ma come quiz o scrivendo
function iniziaOggiCome(k) {
  const r = daRipassare(null);
  const carte = r.scadute.concat(r.nuove);
  if (!carte.length) return avviso("Niente da ripassare oggi");
  if (k === "quiz" && D.carte.length < 4) return avviso("Per il quiz servono almeno 4 carte");
  A.contrario = false;
  ultimoGioco = null;
  iniziaGioco(k, carte, { dovute: carte, titolo: "Ripasso di oggi", chiave: "oggi", tutte: true });
}

/* ---------- I giochi ---------- */
function iniziaGioco(modo, carte, { dovute = [], titolo = "", chiave = "tutti", tutte = false } = {}) {
  fermaGioco();
  let lista = mescola(carte);
  // nei giochi a tempo le spiegazioni lunghe non si fa in tempo a leggerle: uso le carte brevi, se bastano
  if (modo === "lampo" || modo === "abbina") {
    const brevi = lista.filter((c) => c.retro.length <= 90 && c.fronte.length <= 140);
    if (brevi.length >= 6) lista = brevi;
  }
  G = {
    modo, titolo, chiave, contrario: A.contrario, dovute: new Set(dovute.map((c) => c.id)), registrate: new Set(),
    coda: [], i: 0, giuste: 0, sbagliate: [], risposte: 0, inizio: Date.now(), timer: null, token: {},
  };
  if (modo === "quiz" || modo === "scrivi") G.coda = (tutte ? lista : lista.slice(0, 40)).map((c) => c.id);
  else if (modo === "prova") { G.coda = lista.slice(0, 20).map((c) => c.id); G.esiti = []; }
  else if (modo === "ascolta") { G.coda = lista.map((c) => c.id); G.pensa = 3; G.velocita = 1; G.ascoltate = 0; }
  else if (modo === "lampo") G.coda = lista.map((c) => c.id);
  else if (modo === "abbina") { G.coda = lista.slice(0, 18).map((c) => c.id); G.giro = 0; G.errori = 0; }
  vai("gioco");
}

function fermaGioco() {
  if (!G) return;
  clearInterval(G.timer);
  G.token = null;
  if (window.speechSynthesis) speechSynthesis.cancel();
  liberaSchermo();
  G = null;
}

function disegnaGioco() {
  if (!G) return vai("allenati", { sostituisci: true });
  if (G.modo === "quiz" || (G.modo === "prova" && tipoDomandaProva() === "quiz")) domandaQuiz();
  else if (G.modo === "scrivi" || G.modo === "prova") domandaScrivi();
  else if (G.modo === "lampo") { if (!G.fine) { G.fine = Date.now() + 60000; G.timer = setInterval(tickLampo, 200); } nuovaLampo(); }
  else if (G.modo === "abbina") { G.timer = setInterval(tickAbbina, 500); giroAbbina(); }
  else if (G.modo === "ascolta") { disegnaAscolta(); cicloAscolta(); }
}

const NOMI_GIOCO = { quiz: "Quiz", scrivi: "Scrivi", lampo: "Lampo", abbina: "Abbina", ascolta: "Ascolta", prova: "Prova di verifica" };
function testaGioco(pct, destra) {
  return `<div class="studio-testa">
      <button class="tondo" data-gioco="esci" aria-label="Esci"><svg class="icona" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <div class="avanzamento" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}"><span id="barra-gioco" style="width:${pct}%"></span></div>
      <span class="conta" id="conta-gioco">${destra}</span>
    </div>
    <p class="modo-studio">${[NOMI_GIOCO[G.modo], G.titolo, G.contrario ? "al contrario" : ""].filter(Boolean).join(" · ")}</p>`;
}
function cartaFerma(c, testo, lingua) {
  return `<div class="tavolo basso"><div class="carta-ferma">${c.argomento ? `<small class="argomento-tag">${esc(c.argomento)}</small>` : ""}<span class="testo ${testo.length > 110 ? "lungo" : ""}">${esc(testo)}</span></div>
    <button class="tondo parla" data-gioco="parla" data-testo="${esc(testo)}" data-lingua="${lingua}" aria-label="Ascolta">${ICONA_PARLA}</button></div>`;
}
function cartaDiTurno() {
  while (G.i < G.coda.length && !carta(G.coda[G.i])) G.i++;
  return G.i < G.coda.length ? carta(G.coda[G.i]) : null;
}
function avantiGioco() {
  if (!G) return;
  G.i++;
  if (G.i >= G.coda.length) return fineGioco();
  disegnaGioco();
}
// Segna la risposta: se la carta era da ripassare oggi, sposta il suo calendario
function esitoGioco(c, voto) {
  const prima = !G.registrate.has(c.id);
  registra(c, voto, G.dovute.has(c.id), prima);
  G.registrate.add(c.id);
  G.risposte++;
  if (voto > 1) G.giuste++; else G.sbagliate.push(c.id);
  salva();
}

// Risposte sbagliate credibili: dallo stesso mazzo, meglio se dello stesso argomento e lunghe uguali
function distrattori(c, giusta, n, contrario = false) {
  const lato = (x) => (contrario ? x.fronte : x.retro);
  const visti = new Set([normalizza(giusta)]);
  const candidati = [];
  const aggiungi = (lista, peso) => {
    for (const x of lista) {
      const v = lato(x), k = normalizza(v);
      if (!k || visti.has(k)) continue;
      visti.add(k);
      candidati.push({ v, p: peso + (x.argomento && x.argomento === c.argomento ? 0 : 0.6) + Math.abs(v.length - giusta.length) / Math.max(v.length, giusta.length, 1) + Math.random() * 0.8 });
    }
  };
  aggiungi(carteDel(c.mazzo).filter((x) => x.id !== c.id), 0);
  if (candidati.length < n) aggiungi(D.carte.filter((x) => x.mazzo !== c.mazzo), 2);
  return candidati.sort((a, b) => a.p - b.p).slice(0, n).map((x) => x.v);
}

/* QUIZ */
function tipoDomandaProva() {
  const c = carta(G.coda[G.i]);
  if (!c) return "quiz";
  const r = facce(c, G.contrario).r;
  return r.length <= 30 && G.i % 2 === 1 ? "scrivi" : "quiz";
}
function domandaQuiz() {
  const c = cartaDiTurno();
  if (!c) return fineGioco();
  const f = facce(c, G.contrario);
  G.risposta = f.r;
  G.opzioni = mescola([f.r, ...distrattori(c, f.r, 3, G.contrario)]);
  G.risposto = false;
  $("#gioco-contenuto").innerHTML = testaGioco((G.i / G.coda.length) * 100, `${G.i + 1}/${G.coda.length}`) +
    cartaFerma(c, f.d, f.ld) +
    `<div class="opzioni">${G.opzioni.map((o, i) => `<button class="opzione ${o.length > 110 ? "lunga" : ""}" data-opzione="${i}"><i>${"ABCD"[i]}</i><span>${esc(o)}</span></button>`).join("")}</div>
    <div id="dopo-risposta" class="dopo-risposta"></div>`;
}
function rispondiQuiz(i) {
  if (!G || G.risposto) return;
  G.risposto = true;
  const c = carta(G.coda[G.i]);
  const giusta = normalizza(G.opzioni[i]) === normalizza(G.risposta);
  esitoGioco(c, giusta ? 2 : 1);
  if (G.modo === "prova") { G.esiti.push({ id: c.id, giusta, data: G.opzioni[i] }); return setTimeout(avantiGioco, 220); }
  document.querySelectorAll(".opzione").forEach((b, j) => {
    b.disabled = true;
    if (normalizza(G.opzioni[j]) === normalizza(G.risposta)) b.classList.add("giusta");
    else if (j === i) b.classList.add("sbagliata");
  });
  if (giusta) { vibra(10); setTimeout(avantiGioco, 800); }
  else { vibra([12, 40, 12]); $("#dopo-risposta").innerHTML = `<button class="bottone pieno" data-gioco="avanti">Avanti</button>`; }
}

/* SCRIVI */
function domandaScrivi() {
  const c = cartaDiTurno();
  if (!c) return fineGioco();
  const f = facce(c, G.contrario);
  G.risposta = f.r; G.esito = null;
  G.lunga = f.r.length > 45 && G.modo !== "prova";
  $("#gioco-contenuto").innerHTML = testaGioco((G.i / G.coda.length) * 100, `${G.i + 1}/${G.coda.length}`) +
    cartaFerma(c, f.d, f.ld) + `
    <div class="campo-voce">
      <input class="campo" id="risposta-scritta" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="${G.lunga ? "Scrivi la risposta con parole tue" : "Scrivi la risposta"}" aria-label="La tua risposta">
      <button class="tondo microfono" data-gioco="detta" data-lingua="${f.lr}" aria-label="Detta la risposta">${ICONA_MIC}</button>
    </div>
    <div id="dopo-risposta" class="dopo-risposta">
      <div class="fila"><button class="bottone" data-gioco="non-so">Non lo so</button><button class="bottone pieno" data-gioco="controlla">Controlla</button></div>
    </div>`;
  setTimeout(() => { const x = $("#risposta-scritta"); if (x) x.focus(); }, 60);
}

const ARTICOLI = /^(il|lo|la|i|gli|le|l|un|uno|una|the|a|an|to|der|die|das|les|el|los|las)\s+/;
function pulisciRisposta(t) { return normalizza(t).replace(ARTICOLI, "").trim(); }
function alternative(t) {
  const senza = t.replace(/\([^)]*\)/g, " ");
  return [t, senza, ...senza.split(/[,;/]| oppure | o | or /i)].map(pulisciRisposta).filter(Boolean);
}
function levenshtein(a, b) {
  a = a.slice(0, 200); b = b.slice(0, 200);
  let prima = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const ora = [i];
    for (let j = 1; j <= b.length; j++) ora[j] = Math.min(prima[j] + 1, ora[j - 1] + 1, prima[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prima = ora;
  }
  return prima[b.length];
}
function confronta(scritta, giusta) {
  const s = pulisciRisposta(scritta);
  if (!s) return "sbagliato";
  let meglio = "sbagliato";
  for (const a of alternative(giusta)) {
    if (s === a) return "giusto";
    if (levenshtein(s, a) <= Math.max(1, Math.round(a.length * 0.2))) meglio = "quasi";
    else if (a.length > 12 && ((a.includes(s) && s.length >= a.length * 0.6) || s.includes(a))) meglio = "quasi";
  }
  return meglio;
}
function controllaScrivi(nonSo = false) {
  if (!G || G.esito) return;
  const campo = $("#risposta-scritta");
  const scritta = nonSo ? "" : campo.value;
  if (!nonSo && !scritta.trim()) { campo.focus(); return; }
  campo.disabled = true;
  const c = carta(G.coda[G.i]);
  if (G.modo === "prova") {
    const e = nonSo ? "sbagliato" : confronta(scritta, G.risposta);
    G.esito = e;
    esitoGioco(c, e === "giusto" ? 3 : e === "quasi" ? 2 : 1);
    G.esiti.push({ id: c.id, giusta: e !== "sbagliato", data: scritta });
    return avantiGioco();
  }
  if (G.lunga && !nonSo) {
    // risposta lunga: la confronti tu, come con le carte
    G.esito = "tu";
    $("#dopo-risposta").innerHTML = `<div class="esito tu"><small>La risposta della carta</small><p>${esc(G.risposta)}</p></div>
      <p class="tenue centro">Com'è andata?</p>
      <div class="voti"><button class="voto difficile" data-gioco="voto" data-v="1"><b>Difficile</b></button><button class="voto cosi" data-gioco="voto" data-v="2"><b>Così così</b></button><button class="voto facile" data-gioco="voto" data-v="3"><b>Facile</b></button></div>`;
    return;
  }
  const e = nonSo ? "sbagliato" : confronta(scritta, G.risposta);
  G.esito = e;
  const titolo = { giusto: "✓ Giusto!", quasi: "≈ Quasi giusto", sbagliato: nonSo ? "Ecco la risposta" : "✗ Non è questa" }[e];
  vibra(e === "sbagliato" ? [12, 40, 12] : 10);
  $("#dopo-risposta").innerHTML = `<div class="esito ${e}"><b class="gesso">${titolo}</b>${e === "giusto" && normalizza(scritta) === normalizza(G.risposta) ? "" : `<p>${esc(G.risposta)}</p>`}</div>
    <div class="fila">${e !== "giusto" && !nonSo ? `<button class="bottone" data-gioco="ragione">Avevo ragione io</button>` : ""}<button class="bottone pieno" data-gioco="avanti-scrivi" id="avanti-scrivi">Avanti</button></div>`;
  $("#avanti-scrivi").focus();
}
function avantiScrivi(voto) {
  const c = carta(G.coda[G.i]);
  if (voto === undefined) voto = G.esito === "giusto" ? 3 : G.esito === "quasi" ? 2 : 1;
  esitoGioco(c, voto);
  avantiGioco();
}

/* LAMPO 60" */
function nuovaLampo() {
  if (!G || !G.coda.length) return;
  if (G.i >= G.coda.length) { G.coda = mescola(G.coda); G.i = 0; }
  const c = carta(G.coda[G.i++]);
  if (!c) return nuovaLampo();
  const f = facce(c, G.contrario);
  const altra = distrattori(c, f.r, 1, G.contrario)[0];
  G.vero = !altra || Math.random() < 0.5;
  G.lampo = { c, giusta: f.r, mostrata: G.vero ? f.r : altra };
  G.attesa = false;
  const resto = Math.max(0, G.fine - Date.now());
  $("#gioco-contenuto").innerHTML = testaGioco((resto / 60000) * 100, `${Math.ceil(resto / 1000)}"`) + `
    <p class="punti-lampo gesso"><b id="punti-lampo">${G.giuste}</b> giuste</p>
    <div class="tavolo basso"><div class="carta-ferma lampo" id="carta-lampo">
      <span class="testo">${esc(f.d)}</span><span class="uguale">=</span><span class="proposta">${esc(G.lampo.mostrata)}</span>
    </div></div>
    <div class="fila lampo-tasti">
      <button class="bottone grosso no" data-gioco="lampo" data-dice="0">✗ Sbagliato</button>
      <button class="bottone grosso si" data-gioco="lampo" data-dice="1">✓ Giusto</button>
    </div>
    <p class="tenue centro piccolo">Puoi anche trascinare la carta: a destra giusto, a sinistra sbagliato</p>`;
  preparaSwipeSemplice($("#carta-lampo"), (destra) => rispondiLampo(destra));
}
function rispondiLampo(diceVero) {
  if (!G || G.attesa || Date.now() > G.fine) return;
  G.attesa = true;
  const ok = diceVero === G.vero;
  G.risposte++;
  if (ok) G.giuste++; else G.sbagliate.push(G.lampo.c.id);
  const el = $("#carta-lampo");
  el.classList.add(ok ? "flash-si" : "flash-no");
  vibra(ok ? 8 : [12, 40, 12]);
  if (!ok) el.querySelector(".proposta").innerHTML = `<s>${esc(G.lampo.mostrata)}</s><br>${esc(G.lampo.giusta)}`;
  setTimeout(() => { if (G && G.modo === "lampo" && Date.now() < G.fine) nuovaLampo(); }, ok ? 220 : 900);
}
function tickLampo() {
  if (!G || G.modo !== "lampo") return;
  const resto = G.fine - Date.now();
  const b = $("#barra-gioco"), t = $("#conta-gioco");
  if (b) b.style.width = Math.max(0, (resto / 60000) * 100) + "%";
  if (t) t.textContent = `${Math.max(0, Math.ceil(resto / 1000))}"`;
  if (resto <= 0) { clearInterval(G.timer); fineGioco(); }
}
// Trascinare a destra/sinistra (per Lampo)
function preparaSwipeSemplice(el, fatto) {
  let x0 = null, dx = 0;
  el.addEventListener("pointerdown", (e) => { x0 = e.clientX; dx = 0; el.setPointerCapture(e.pointerId); });
  el.addEventListener("pointermove", (e) => { if (x0 === null) return; dx = e.clientX - x0; el.style.transform = `translateX(${dx}px) rotate(${dx / 20}deg)`; });
  const lascia = () => { if (x0 === null) return; x0 = null; el.style.transform = ""; if (Math.abs(dx) > 80) fatto(dx > 0); };
  el.addEventListener("pointerup", lascia);
  el.addEventListener("pointercancel", lascia);
}

/* ABBINA */
function giroAbbina() {
  const ids = G.coda.slice(G.giro * 6, G.giro * 6 + 6).filter((id) => carta(id));
  if (!ids.length) return fineGioco();
  G.tessere = ids; G.prese = new Set(); G.scelta = null;
  const fatte = G.giro * 6;
  const tessera = (lato, id) => {
    const f = facce(carta(id), G.contrario);
    return `<button class="tessera ${lato}" data-abbina="${lato}" data-id="${id}">${esc(lato === "sx" ? f.d : f.r)}</button>`;
  };
  $("#gioco-contenuto").innerHTML = testaGioco((fatte / G.coda.length) * 100, tempo(Date.now() - G.inizio)) + `
    <p class="tenue centro">Tocca una domanda e poi la sua risposta</p>
    <div class="abbina">
      <div class="colonna-abbina">${mescola(ids).map((id) => tessera("sx", id)).join("")}</div>
      <div class="colonna-abbina">${mescola(ids).map((id) => tessera("dx", id)).join("")}</div>
    </div>`;
}
function toccaTessera(b) {
  if (!G || b.classList.contains("presa")) return;
  const lato = b.dataset.abbina, id = b.dataset.id;
  if (!G.scelta || G.scelta.lato === lato) {
    document.querySelectorAll(".tessera.scelta-t").forEach((x) => x.classList.remove("scelta-t"));
    b.classList.add("scelta-t");
    G.scelta = { lato, id, el: b };
    return;
  }
  const altro = G.scelta.el;
  altro.classList.remove("scelta-t");
  if (G.scelta.id === id) {
    b.classList.add("presa"); altro.classList.add("presa");
    G.prese.add(id); G.risposte++;
    vibra(8);
    if (G.prese.size === G.tessere.length) { G.giro++; setTimeout(() => { if (G && G.modo === "abbina") giroAbbina(); }, 550); }
  } else {
    G.errori++;
    [b, altro].forEach((x) => { x.classList.remove("scossa"); void x.offsetWidth; x.classList.add("scossa"); });
    vibra([12, 40, 12]);
  }
  G.scelta = null;
}
function tickAbbina() { const t = $("#conta-gioco"); if (G && G.modo === "abbina" && t) t.textContent = tempo(Date.now() - G.inizio); }

/* ASCOLTA (mani libere) */
function disegnaAscolta(girata = false) {
  const c = carta(G.coda[G.i]);
  if (!c) return;
  const f = facce(c, G.contrario);
  $("#gioco-contenuto").innerHTML = testaGioco((G.i / G.coda.length) * 100, `${G.i + 1}/${G.coda.length}`) + `
    <div class="tavolo basso"><div class="carta-ferma ascolto ${girata ? "mostra" : ""}">
      ${c.argomento ? `<small class="argomento-tag">${esc(c.argomento)}</small>` : ""}
      <span class="testo">${esc(f.d)}</span>
      <span class="risposta-ascolto">${esc(f.r)}</span>
      <span class="onde ${G.pausa ? "" : "vive"}" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
    </div></div>
    <div class="fila comandi-ascolto">
      <button class="bottone" data-gioco="velocita">${G.velocita < 1 ? "Voce lenta" : "Voce normale"}</button>
      <button class="tondo grande-tondo" data-gioco="pausa" aria-label="${G.pausa ? "Riprendi" : "Pausa"}">${G.pausa
        ? '<svg class="icona" viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>'
        : '<svg class="icona" viewBox="0 0 24 24"><path d="M7 4h3v16H7zM14 4h3v16h-3z"/></svg>'}</button>
      <button class="bottone" data-gioco="salta">Salta ›</button>
    </div>
    <div class="scelte centro">${[3, 6].map((s) => `<button class="scelta ${G.pensa === s ? "scelta-attiva" : ""}" data-gioco="pensa" data-s="${s}">Pensa ${s} s</button>`).join("")}</div>
    <p class="tenue centro piccolo">Lascia lo schermo acceso: leggo la domanda, ti lascio pensare, poi leggo la risposta.</p>`;
}
async function cicloAscolta() {
  const token = G.token = {};
  const vivo = () => G && G.token === token && !G.pausa;
  attivaSchermo();
  while (vivo() && G.i < G.coda.length) {
    const c = carta(G.coda[G.i]);
    if (!c) { G.i++; continue; }
    const f = facce(c, G.contrario);
    disegnaAscolta(false);
    await parla(f.d, f.ld, G.velocita);
    if (!vivo()) return;
    await new Promise((ok) => setTimeout(ok, G.pensa * 1000));
    if (!vivo()) return;
    disegnaAscolta(true);
    await parla(f.r, f.lr, G.velocita);
    if (!vivo()) return;
    await new Promise((ok) => setTimeout(ok, 1600));
    if (!vivo()) return;
    G.i++; G.ascoltate++;
  }
  if (vivo()) fineGioco();
}
function riavviaAscolta() { if (window.speechSynthesis) speechSynthesis.cancel(); G.token = {}; if (G.pausa) disegnaAscolta(); else cicloAscolta(); }
async function attivaSchermo() {
  try { if ("wakeLock" in navigator && !bloccoSchermo) { bloccoSchermo = await navigator.wakeLock.request("screen"); bloccoSchermo.addEventListener("release", () => { bloccoSchermo = null; }); } }
  catch { /* non disponibile */ }
}
function liberaSchermo() { if (bloccoSchermo) { bloccoSchermo.release().catch(() => {}); bloccoSchermo = null; } }

/* ---------- Fine di un gioco ---------- */
function fineGioco() {
  if (!G) return;
  const g = G;
  clearInterval(g.timer);
  if (g.modo === "lampo" || g.modo === "abbina") registraPratica(g.risposte);
  if (g.modo === "ascolta") registraPratica(g.ascoltate);
  salva();
  let corpo = "";
  const errori = [...new Set(g.sbagliate)].map(carta).filter(Boolean);
  const elencoErrori = errori.length ? `<h3 class="gesso">Da rivedere</h3><ul class="elenco-carte">${errori.slice(0, 30).map((c) => {
    const f = facce(c, g.contrario);
    return `<li><div class="cartellino fermo"><span class="f">${esc(f.d)}</span><span class="r">${esc(f.r)}</span></div></li>`;
  }).join("")}</ul>` : "";
  if (g.modo === "quiz" || g.modo === "scrivi") {
    corpo = `<h2 class="gesso grande-titolo">${g.giuste === g.risposte ? "Tutte giuste!" : "Finito!"}</h2>
      <p class="tempo-grande gesso">${g.giuste}<small>/${g.risposte}</small></p><p class="tenue">risposte giuste</p>`;
  } else if (g.modo === "prova") {
    const tot = g.esiti.length || 1;
    const voto = Math.max(1, Math.round((g.giuste / tot) * 20) / 2);
    const rec = nuovoRecord("prova:" + g.chiave, voto * 2);
    const giudizio = voto >= 9 ? "Ottimo!" : voto >= 7 ? "Bene!" : voto >= 6 ? "Sufficiente" : "Da ripassare ancora un po'";
    corpo = `<h2 class="gesso grande-titolo">Il tuo voto</h2>
      <p class="voto-grande gesso">${testoVoto(voto)}</p><p><b>${giudizio}</b> · ${g.giuste} giuste su ${g.esiti.length}</p>
      <p class="tenue">${rec.battuto ? "È il tuo voto migliore!" : rec.prima ? `Il tuo voto migliore: ${testoVoto(rec.prima / 2)}` : ""}</p>`;
  } else if (g.modo === "lampo") {
    const rec = g.giuste ? nuovoRecord("lampo", g.giuste) : { battuto: false };
    corpo = `<h2 class="gesso grande-titolo">Tempo scaduto!</h2>
      <p class="tempo-grande gesso">${g.giuste}</p><p class="tenue">giuste su ${g.risposte} in un minuto. ${rec.battuto ? "<b class='giallo'>Nuovo record!</b>" : D.record.lampo ? `Record: ${D.record.lampo}` : ""}</p>`;
  } else if (g.modo === "abbina") {
    const ms = Date.now() - g.inizio, coppie = Math.max(1, g.risposte);
    const decimi = Math.round(ms / 100 / coppie);
    const rec = nuovoRecord("abbina", decimi, true);
    corpo = `<h2 class="gesso grande-titolo">Tutte abbinate!</h2>
      <p class="tempo-grande gesso">${tempo(ms)}</p><p class="tenue">${coppie} coppie, ${g.errori} ${g.errori === 1 ? "errore" : "errori"} · ${(decimi / 10).toFixed(1).replace(".", ",")} s a coppia. ${rec.battuto ? "<b class='giallo'>Nuovo record!</b>" : ""}</p>`;
  } else if (g.modo === "ascolta") {
    corpo = `<h2 class="gesso grande-titolo">Ascolto finito</h2><p class="tempo-grande gesso">${g.ascoltate}</p><p class="tenue">carte ascoltate</p>`;
  }
  ultimoGioco = ultimoGioco ? { ...ultimoGioco, errori: errori.map((c) => c.id) } : null;
  G = null;
  history.replaceState({ vista: "fine" }, "");
  mostra("fine");
  $("#fine-contenuto").innerHTML = `<div class="riquadro centro festa">${corpo}
      ${errori.length ? `<button class="bottone pieno" data-fine="errori">Ripassa gli errori (${errori.length})</button>` : ""}
      ${ultimoGioco ? `<button class="bottone ${errori.length ? "" : "pieno"}" data-fine="ancora">Ancora</button>` : ""}
      <button class="bottone" data-vai="allenati">Allenati in un altro modo</button>
    </div>${elencoErrori}`;
  ultimiErrori = errori;
  passaCancellino();
}
let ultimiErrori = [];

/* ---------- Programmi: verifica e ricorrente ---------- */
function anteprimaVerifica(idMazzo, data) {
  if (!idMazzo || !DATA_OK.test(data) || data <= oggi()) return "Scegli una data da domani in poi.";
  const carte = carteDel(idMazzo), nuove = carte.filter((c) => !c.ripetizioni).length;
  const mancano = distanza(oggi(), data);
  if (mancano === 1) return `È domani: oggi ripassi tutte le ${carte.length} carte, domattina un ripasso lampo delle più difficili.`;
  const alGiorno = Math.ceil(nuove / (mancano - 1));
  return `${dataLunga(data)}, tra ${mancano} giorni. ${nuove ? `Ogni giorno circa ${alGiorno === 1 ? "1 carta nuova" : `${alGiorno} carte nuove`} (in tutto ${nuove}) più quelle da ripassare` : "Ogni giorno le carte da ripassare"}; la vigilia ripassi tutto, la mattina un ripasso lampo delle più difficili.`;
}
async function chiediVerifica(id) {
  if (!D.mazzi.length) return avviso("Prima crea un mazzo");
  const m0 = mazzo(id) || mazzo(A.mazzo) || D.mazzi[0];
  const p = piano(m0);
  const r = await chiedi({
    titolo: "Ho una verifica", ok: "Prepara il piano",
    html: `
      <label class="etichetta" for="v-mazzo">Su quale mazzo?</label>
      <select class="campo" id="v-mazzo">${D.mazzi.map((m) => `<option value="${m.id}" ${m.id === m0.id ? "selected" : ""}>${esc(m.nome)}</option>`).join("")}</select>
      <p class="etichetta">Quando?</p>
      <div class="scelte">${[1, 3, 7, 8, 14].map((n) => `<button type="button" class="scelta" data-tra="${n}">${n === 1 ? "Domani" : `Tra ${n} giorni`}</button>`).join("")}</div>
      <input class="campo" type="date" id="v-data" required min="${piuGiorni(oggi(), 1)}" value="${p.tipo === "verifica" ? p.data : piuGiorni(oggi(), 8)}" aria-label="Data della verifica">
      <p class="tenue piccolo piano-anteprima" id="v-piano"></p>`,
    prima: (corpo) => {
      const agg = () => { corpo.querySelector("#v-piano").textContent = anteprimaVerifica(corpo.querySelector("#v-mazzo").value, corpo.querySelector("#v-data").value); };
      corpo.addEventListener("click", (e) => { const b = e.target.closest("[data-tra]"); if (b) { corpo.querySelectorAll("[data-tra]").forEach((x) => x.classList.toggle("scelta-attiva", x === b)); corpo.querySelector("#v-data").value = piuGiorni(oggi(), +b.dataset.tra); agg(); } });
      corpo.addEventListener("input", agg); corpo.addEventListener("change", agg);
      agg();
    },
  });
  if (r.valore !== "ok") return;
  const m = mazzo(r.corpo.querySelector("#v-mazzo").value), data = r.corpo.querySelector("#v-data").value;
  if (!m || !DATA_OK.test(data) || data <= oggi()) return avviso("Scegli una data da domani in poi");
  m.piano = { tipo: "verifica", data };
  salva();
  avviso(`Piano pronto: verifica ${dataLunga(data)}`);
  mostra(vistaAttuale, history.state && history.state.dati);
}
async function chiediRicorrente(id) {
  if (!D.mazzi.length) return avviso("Prima crea un mazzo");
  const m0 = mazzo(id) || mazzo(A.mazzo) || D.mazzi[0];
  const p = piano(m0);
  const giorni = p.tipo === "ricorrente" ? p.giorni : [giornoSett()];
  const quante = p.tipo === "ricorrente" ? p.quante : 20;
  const r = await chiedi({
    titolo: "Argomento ricorrente", ok: "Salva",
    html: `
      <label class="etichetta" for="r-mazzo">Quale mazzo?</label>
      <select class="campo" id="r-mazzo">${D.mazzi.map((m) => `<option value="${m.id}" ${m.id === m0.id ? "selected" : ""}>${esc(m.nome)}</option>`).join("")}</select>
      <p class="etichetta">In quali giorni della settimana?</p>
      <div class="giorni-sett">${SIGLE_GIORNI.map((s, i) => `<label class="giorno-sett"><input type="checkbox" name="giorno" value="${i}" ${giorni.includes(i) ? "checked" : ""}><span aria-hidden="true">${s}</span><span class="solo-voce">${NOMI_GIORNI[i]}</span></label>`).join("")}</div>
      <p class="etichetta">Quante carte ogni volta?</p>
      <div class="scelte">${[10, 20, 30, 50].map((n) => `<label class="scelta-radio"><input type="radio" name="quante" value="${n}" ${n === quante ? "checked" : ""}><span>${n}</span></label>`).join("")}</div>
      <p class="tenue piccolo">Nei giorni scelti il mazzo compare in «Ripassa» con circa quelle carte: prima le scadute, poi le nuove, poi qualcuna in anticipo. Gli altri giorni riposa. Le carte non spariscono mai per più di un mese.</p>`,
  });
  if (r.valore !== "ok") return;
  const m = mazzo(r.corpo.querySelector("#r-mazzo").value);
  const scelti = [...r.corpo.querySelectorAll("input[name=giorno]:checked")].map((x) => +x.value);
  if (!m || !scelti.length) return avviso("Scegli almeno un giorno");
  m.piano = sistemaPiano({ tipo: "ricorrente", giorni: scelti, quante: +r.corpo.querySelector("input[name=quante]:checked").value });
  salva();
  avviso(`«${m.nome}» ora torna ${scelti.map((g) => NOMI_GIORNI[g]).join(", ")}`);
  mostra(vistaAttuale, history.state && history.state.dati);
}
async function chiediCambiaPiano(id) {
  const m = mazzo(id);
  if (!m) return;
  const tipo = piano(m).tipo;
  const r = await chiedi({
    titolo: "Programma del mazzo", ok: tipo === "verifica" ? "Cambia la data" : "Cambia i giorni", altro: tipo === "verifica" ? "Fallo diventare ricorrente" : "Ho una verifica",
    html: `<p><b>${esc(m.nome)}</b>: ${esc(testoPiano(m))}.</p>
      <button class="bottone rosso piccolo" value="togli" formnovalidate>Torna al ripasso normale</button>`,
  });
  if (r.valore === "togli") { m.piano = { tipo: "normale" }; salva(); avviso("Ripasso normale"); mostra(vistaAttuale, history.state && history.state.dati); }
  else if (r.valore === "ok") (tipo === "verifica" ? chiediVerifica : chiediRicorrente)(id);
  else if (r.valore === "altro") (tipo === "verifica" ? chiediRicorrente : chiediVerifica)(id);
}

function preparaAllenati() {
  $("#allenati-contenuto").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.aMazzo !== undefined) { A.mazzo = b.dataset.aMazzo; A.filtro = "tutte"; disegnaAllenati(); }
    else if (b.dataset.aFiltro) { A.filtro = b.dataset.aFiltro; disegnaAllenati(); }
    else if (b.dataset.modo) iniziaModo(b.dataset.modo);
    else if (b.dataset.azioneA === "verifica") chiediVerifica(A.mazzo);
    else if (b.dataset.azioneA === "ricorrente") chiediRicorrente(A.mazzo);
  });
  $("#allenati-contenuto").addEventListener("change", (e) => { if (e.target.id === "a-contrario") A.contrario = e.target.checked; });

  const box = $("#gioco-contenuto");
  box.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b || !G) return;
    if (b.dataset.opzione !== undefined) return rispondiQuiz(+b.dataset.opzione);
    if (b.dataset.abbina) return toccaTessera(b);
    const a = b.dataset.gioco;
    if (a === "esci") { fermaGioco(); vai("allenati", { sostituisci: true }); }
    else if (a === "avanti") avantiGioco();
    else if (a === "parla") parla(b.dataset.testo, b.dataset.lingua);
    else if (a === "controlla") controllaScrivi(false);
    else if (a === "non-so") controllaScrivi(true);
    else if (a === "ragione") avantiScrivi(3);
    else if (a === "avanti-scrivi") avantiScrivi();
    else if (a === "voto") avantiScrivi(+b.dataset.v);
    else if (a === "detta") { const t = await detta(b, (LINGUE[b.dataset.lingua] || LINGUE.it).voce); if (t && $("#risposta-scritta")) { $("#risposta-scritta").value = t; controllaScrivi(false); } }
    else if (a === "lampo") rispondiLampo(b.dataset.dice === "1");
    else if (a === "pausa") { G.pausa = !G.pausa; riavviaAscolta(); if (G.pausa) liberaSchermo(); }
    else if (a === "salta") { G.i++; if (G.i >= G.coda.length) fineGioco(); else riavviaAscolta(); }
    else if (a === "velocita") { G.velocita = G.velocita < 1 ? 1 : 0.75; riavviaAscolta(); }
    else if (a === "pensa") { G.pensa = +b.dataset.s; riavviaAscolta(); }
  });
  document.addEventListener("keydown", (e) => {
    if (vistaAttuale !== "gioco" || !G || document.querySelector("dialog[open]")) return;
    if (e.key === "Enter" && (G.modo === "scrivi" || G.modo === "prova") && e.target.id === "risposta-scritta") { e.preventDefault(); controllaScrivi(false); }
    else if (G.modo === "quiz" && ["1", "2", "3", "4"].includes(e.key)) rispondiQuiz(+e.key - 1);
    else if (G.modo === "lampo" && (e.key === "ArrowRight" || e.key === "ArrowLeft")) rispondiLampo(e.key === "ArrowRight");
  });
  // i bottoni della schermata finale
  $("#fine-contenuto").addEventListener("click", (e) => {
    const b = e.target.closest("[data-fine]");
    if (!b) return;
    if (b.dataset.fine === "errori" && ultimiErrori.length) {
      iniziaStudio(nuovaSessione("libero", mescola(ultimiErrori.filter((c) => carta(c.id))), { titolo: "Gli errori", contrario: ultimoGioco ? ultimoGioco.contrario : false }));
    } else if (b.dataset.fine === "ancora" && ultimoGioco) {
      Object.assign(A, { mazzo: ultimoGioco.mazzo, filtro: ultimoGioco.filtro, contrario: ultimoGioco.contrario });
      iniziaModo(ultimoGioco.modo);
    }
  });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && G && G.modo === "ascolta" && !G.pausa) attivaSchermo(); });
}
