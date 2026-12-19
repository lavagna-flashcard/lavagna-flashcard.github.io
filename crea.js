/* crea.js — "Crea": mi dai una foto, un PDF, un libro, un video, un link o del testo (o solo l'argomento),
   il cervello (Gemini) scrive le carte, tu le guardi e le salvi. Niente da scrivere a mano:
   la richiesta è facoltativa, si può dettare, e se il cervello ha dubbi te li chiede. */

const BOZZA = "flashcard.bozza";
let C = nuovoCrea();
function nuovoCrea(dove = "nuovo") { return { fonti: [], richiesta: "", quante: "auto", dove, stato: "scegli", risultato: null, lavoro: null, errore: "", fontiPerse: false }; }

const SUGGERIMENTI = ["Parole nuove con la traduzione", "Le date e gli eventi", "Le definizioni", "Domande come in una verifica", "Risposte brevi", "Risposte lunghe, da interrogazione", "Le formule", "Personaggi e opere"];
const QUANTE = [["auto", "Decidi tu"], ["15", "15"], ["30", "30"], ["50", "50"], ["80", "80"]];
const ICONE_FONTE = {
  foto: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  pdf: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  libro: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7"/>',
  documento: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  testo: '<path d="M4 6h16M4 10h16M4 14h10M4 18h7"/>',
  audio: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  video: '<rect x="3" y="5" width="13" height="14" rx="2"/><path d="M16 10l5-3v10l-5-3"/>',
  youtube: '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z"/>',
  link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  vecchio: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
};
const iconaFonte = (t) => `<svg class="icona" viewBox="0 0 24 24">${ICONE_FONTE[t] || ICONE_FONTE.documento}</svg>`;

/* ---------- Le istruzioni per il cervello ---------- */
const ISTRUZIONI = `Sei il "cervello" di Flashcard, un'app italiana per studiare con le carte (domanda davanti, risposta dietro) e la ripetizione dilazionata. Lo studente ti dà del materiale (foto, PDF, libri, video, audio, pagine web, testo) e/o una richiesta, e tu scrivi le carte.

COME LAVORI
1. Capisci cosa vuole lo studente dalla richiesta. Se la richiesta manca, scegli tu le cose più utili da memorizzare nel materiale: definizioni, concetti chiave, date, nomi, formule, parole nuove, cause ed effetti. Ignora indici, numeri di pagina, intestazioni, pubblicità, esercizi senza soluzione.
2. Se non c'è materiale, crea le carte con le tue conoscenze sull'argomento richiesto: solo cose sicure e corrette, al livello giusto per uno studente.
3. Se il materiale c'è, le risposte devono venire dal materiale: non inventare.
4. Foto e scritte a mano: leggi con attenzione; se una parola è illeggibile scrivi la tua ipotesi e segnala il dubbio sulla carta.

LINGUE STRANIERE: LA DIREZIONE DELLE CARTE
- "flashcard di inglese", "vocaboli inglesi", "parole inglesi con traduzione", "traduci queste parole", "cosa vuol dire": DAVANTI la parola straniera, DIETRO la traduzione italiana.
- "devo imparare nuove parole", "come si dice", "voglio imparare a dirle", "dall'italiano all'inglese", "per parlare": DAVANTI l'italiano, DIETRO la lingua straniera.
- Se la richiesta non lo dice chiaramente, metti davanti la lingua straniera e aggiungi un dubbio di tipo "direzione" con le opzioni ["<straniera> → italiano", "italiano → <straniera>"].
- Parole singole: davanti solo la parola o l'espressione (verbi inglesi con "to", sostantivi con l'articolo nelle lingue che lo vogliono); dietro la traduzione (più significati separati da virgola); in "nota" una breve frase d'esempio nella lingua straniera.

COME È FATTA UNA BUONA CARTA
- Una sola cosa da ricordare per carta.
- Davanti: una domanda chiara e breve (al massimo 20 parole), che si capisce da sola, senza "secondo il testo" o "nel documento".
- Niente domande sì/no, niente carte doppie.

QUANTO È LUNGA LA RISPOSTA (dietro): decidila carta per carta, guardando cosa chiede la domanda
- Chi, quando, dove, quanto, quale, una traduzione, una formula: solo il dato, da 1 a 8 parole. "Quando esce I Malavoglia?" → "Nel 1881."
- Che cos'è, cosa significa, chi era: una frase completa, da 10 a 25 parole. "Che cos'è il ciclo dei Vinti?" → "Un progetto di cinque romanzi sugli sconfitti dalla lotta per il progresso; Verga ne completa solo due."
- Perché, come, spiega, descrivi, che differenza c'è, che conseguenze ha: spiegazione vera, da 25 a 60 parole, in 2-3 frasi brevi, con i passaggi o le cause che servono per capire. Mai solo due parole.
- Elenca, quali sono: tutti gli elementi, brevi, separati da punto e virgola.
- La lunghezza serve a rispondere bene: non allungare un dato semplice e non tagliare una spiegazione. Se una spiegazione supera 60 parole, dividila in due carte.
- Se il materiale lo permette, mescola i tipi di domanda: dati precisi, definizioni e qualche perché o come.
- Se lo studente chiede una lunghezza (es. "risposte brevi", "risposte lunghe", "come all'interrogazione"), vale quella.
- Scrivi in italiano, tranne le parole straniere da imparare.
- "argomento": un'etichetta di 1-3 parole che raggruppa le carte simili (es. "Verbi irregolari", "Rivoluzione francese"). Usa poche etichette diverse.
- "dubbio": solo se la carta potrebbe essere sbagliata (scritta illeggibile, foto sfocata, informazione incerta): il motivo in poche parole. Altrimenti non metterlo.

DUBBI SUL MAZZO
- "dubbi": al massimo 3 domande davvero utili quando la richiesta è ambigua (direzione, livello, cosa includere). Ogni dubbio ha 2-4 opzioni brevi; la PRIMA opzione è quella che hai già applicato. Se è tutto chiaro, lista vuota.

ALTRO
- "capito": una frase (max 25 parole) rivolta allo studente col "tu" che dice cosa hai fatto. Esempio: "Ho preso le parole del capitolo 3: davanti l'inglese, dietro l'italiano."
- "mazzo.nome": breve (max 40 caratteri), es. "Inglese – verbi irregolari". "mazzo.colore": uno tra bianco, giallo, rosa, azzurro, verde, arancio.
- "lingue": i codici di 2 lettere della lingua davanti e dietro (it, en, fr, es, de, la...). Se le carte sono tutte in italiano: "it" e "it".

FORMATO: niente introduzioni e niente blocchi di codice. Scrivi un oggetto JSON per riga.
Prima riga, la presentazione (in "capito" non dire il numero di carte):
{"capito":"...","mazzo":{"nome":"...","colore":"..."},"lingue":{"fronte":"en","retro":"it"},"dubbi":[{"tipo":"direzione","domanda":"...","opzioni":["...","..."]}]}
Poi una riga per ogni carta, fino all'ultima:
{"fronte":"...","retro":"...","argomento":"..."}
Aggiungi "nota" e "dubbio" alla carta solo quando servono.`;

/* ---------- La bozza: le carte pronte restano anche se chiudi l'app ---------- */
function salvaBozza() {
  if (!C.risultato) return;
  try { localStorage.setItem(BOZZA, JSON.stringify({ risultato: C.risultato, dove: C.dove, richiesta: C.richiesta, fonti: C.fonti.map((f) => f.nome) })); } catch { /* troppo grande: pazienza */ }
}
function caricaBozza() {
  try {
    const b = JSON.parse(localStorage.getItem(BOZZA));
    if (!b || !b.risultato || !Array.isArray(b.risultato.carte)) return;
    C = { ...nuovoCrea(b.dove && mazzo(b.dove) ? b.dove : "nuovo"), richiesta: b.richiesta || "", risultato: b.risultato, stato: "anteprima", fontiPerse: (b.fonti || []).length > 0 };
  } catch { /* niente bozza */ }
}
function buttaBozza() { localStorage.removeItem(BOZZA); }

function apriCrea(idMazzo) {
  if (C.stato === "scegli") C.dove = idMazzo && mazzo(idMazzo) ? idMazzo : "nuovo";
  vai("crea");
}

/* ---------- Disegnare la schermata ---------- */
let secondiTimer = null;
function disegnaCrea() {
  const box = $("#crea-contenuto");
  if (!box) return;
  if (C.dove !== "nuovo" && !mazzo(C.dove)) C.dove = "nuovo";
  if (C.stato === "lavoro" && C.lavoro) box.innerHTML = disegnaLavoro();
  else if (C.stato === "anteprima" && C.risultato) box.innerHTML = disegnaAnteprima();
  else { C.stato = "scegli"; box.innerHTML = disegnaScegli(); }
  aggiornaBollino();
}

function disegnaScegli() {
  const collegato = !!chiaveIA();
  const tile = (contenuto, etichetta, sotto) => `${contenuto}<span class="presa-icona">${etichetta.icona}</span><b>${etichetta.nome}</b>${sotto ? `<small>${sotto}</small>` : ""}`;
  return `
    ${C.errore ? `<div class="riquadro errore-box" role="alert"><b class="gesso">Non ci sono riuscito</b><p>${esc(C.errore)}</p></div>` : ""}
    <p class="intro">Dammi qualcosa da cui imparare: <b>io leggo e scrivo le carte</b>. Puoi anche mettere più cose insieme.</p>
    <div class="prese">
      <label class="presa">${tile('<input type="file" accept="image/*" capture="environment" data-prendi class="nascosto">', { nome: "Fotocamera", icona: iconaFonte("foto") }, "una pagina")}</label>
      <label class="presa">${tile('<input type="file" accept="image/*" multiple data-prendi class="nascosto">', { nome: "Galleria", icona: '<svg class="icona" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/></svg>' }, "foto e screenshot")}</label>
      <label class="presa">${tile('<input type="file" multiple data-prendi class="nascosto">', { nome: "File", icona: iconaFonte("pdf") }, "PDF, libri, video…")}</label>
      <button class="presa" data-azione="link">${tile("", { nome: "Link", icona: iconaFonte("link") }, "YouTube, siti")}</button>
      <button class="presa" data-azione="incolla">${tile("", { nome: "Incolla", icona: '<svg class="icona" viewBox="0 0 24 24"><path d="M9 4h6v3H9zM7 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-1M9 12h6M9 16h4"/></svg>' }, "testo copiato")}</button>
      <button class="presa" data-azione="testo">${tile("", { nome: "Detta o scrivi", icona: ICONA_MIC }, "appunti a voce")}</button>
    </div>
    ${C.fonti.length ? `<ul class="fonti">${C.fonti.map(rigaFonte).join("")}</ul>` : ""}
    <div class="riquadro richiesta-box">
      <label class="etichetta" for="richiesta">Cosa vuoi imparare? <span class="tenue">${C.fonti.length ? "(facoltativo: se non dici niente, scelgo io)" : ""}</span></label>
      <div class="campo-voce">
        <textarea class="campo" id="richiesta" rows="2" placeholder="${C.fonti.length ? "Es. solo le date · oppure: parole inglesi con traduzione" : "Es. flashcard di inglese: i 30 verbi irregolari più usati"}">${esc(C.richiesta)}</textarea>
        <button class="tondo microfono" data-azione="detta-richiesta" aria-label="Detta cosa vuoi imparare">${ICONA_MIC}</button>
      </div>
      <div class="spunti">${SUGGERIMENTI.map((s) => `<button class="spunto" data-spunto="${esc(s)}">${esc(s)}</button>`).join("")}</div>
      <p class="etichetta">Quante carte</p>
      <div class="scelte" role="radiogroup" aria-label="Quante carte">${QUANTE.map(([v, n]) => `<button class="scelta ${C.quante === v ? "scelta-attiva" : ""}" data-quante="${v}" role="radio" aria-checked="${C.quante === v}">${n}</button>`).join("")}</div>
      <label class="etichetta" for="dove">Dove le metto</label>
      <select class="campo" id="dove"><option value="nuovo">In un mazzo nuovo (il nome lo scelgo io)</option>${D.mazzi.map((m) => `<option value="${m.id}" ${C.dove === m.id ? "selected" : ""}>Nel mazzo «${esc(m.nome)}»</option>`).join("")}</select>
    </div>
    <button class="bottone pieno grosso" data-azione="crea">${ICONA_MAGIA} Crea le carte</button>
    <p class="tenue piccolo centro">${collegato ? `Cervello collegato · ${esc(nomeModello(infoModelli().principale))}` : "La prima volta ti chiedo di collegare il cervello gratuito di Google: ci vuole un minuto."}</p>`;
}

function rigaFonte(f) {
  const icona = f.miniatura ? `<img class="mini" src="${esc(f.miniatura)}" alt="">` : `<span class="mini">${iconaFonte(f.tipo)}</span>`;
  let info = "";
  if (f.tipo === "foto") info = `Foto · ${pesoLeggibile(f.blob.size)}`;
  else if (f.tipo === "pdf") info = `PDF${f.pagine ? ` · ${f.pagine} ${f.pagine === 1 ? "pagina" : "pagine"}` : ""} · ${pesoLeggibile(f.peso)}`;
  else if (f.tipo === "audio") info = `Audio · ${pesoLeggibile(f.peso)}`;
  else if (f.tipo === "video") info = `Video · ${pesoLeggibile(f.peso)}`;
  else if (f.tipo === "youtube") info = "Video di YouTube (deve essere pubblico)";
  else if (f.tipo === "link") info = "Pagina web";
  else if (f.tipo === "vecchio") info = `Documento · ${pesoLeggibile(f.peso)}`;
  else if (f.pezzi) {
    const parole = Math.round(f.pezzi.filter((p) => p.scelto).reduce((s, p) => s + p.testo.length, 0) / 6);
    info = `${f.tipo === "libro" ? "Libro" : "Testo"} · circa ${parole.toLocaleString("it-IT")} parole${coppieDa(f.pezzi[0].testo.slice(0, 20000)) ? " · è già una lista" : ""}`;
  }
  const parti = f.pezzi && f.pezzi.length > 1
    ? `<button class="bottone piccolo stretto" data-parti="${f.id}">${f.tipo === "libro" ? "Capitoli" : "Parti"} ${f.pezzi.filter((p) => p.scelto).length}/${f.pezzi.length}</button>` : "";
  return `<li class="fonte">${icona}<span class="nome">${esc(f.nome)}<small>${info}</small></span>${parti}
    <button class="tondo piccolo" data-togli="${f.id}" aria-label="Togli ${esc(f.nome)}"><svg class="icona" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></li>`;
}

function disegnaLavoro() {
  const L = C.lavoro;
  return `
    <div class="lavoro">
      <div class="officina" aria-hidden="true">
        <div class="foglio"><i></i><i></i><i></i><i></i><i></i></div>
        <div class="mucchio"><b></b><b></b><b></b></div>
        <span class="polvere"></span>
      </div>
      <p class="gesso fase" id="fase-lavoro" role="status">${esc(L.fase)}</p>
      <div class="avanzamento" ${L.parte === null ? "hidden" : ""} id="barra-lavoro-box"><span id="barra-lavoro" style="width:${Math.round((L.parte || 0) * 100)}%"></span></div>
      <p class="tenue piccolo" id="tempo-lavoro">${tempo(Date.now() - L.inizio)}</p>
      <ul class="carte-vive" id="carte-vive">${carteVive()}</ul>
      <button class="bottone pieno" id="bastano" data-azione="bastano" ${L.carte.length ? "" : "hidden"}>Mi bastano queste</button>
      <button class="bottone" data-azione="annulla">Annulla</button>
    </div>`;
}
// Le ultime carte scritte, mentre arrivano
function carteVive() {
  return C.lavoro.carte.slice(-3).reverse().map((x) => `<li class="cartellino"><span class="f">${esc(x.fronte)}</span><span class="r">${esc(x.retro)}</span></li>`).join("");
}
function aggiornaLavoro() {
  const L = C.lavoro;
  if (!L || vistaAttuale !== "crea") return;
  const f = $("#fase-lavoro"), b = $("#barra-lavoro"), bb = $("#barra-lavoro-box"), t = $("#tempo-lavoro");
  if (f) f.textContent = L.fase;
  if (bb) bb.hidden = L.parte === null;
  if (b && L.parte !== null) b.style.width = Math.round(L.parte * 100) + "%";
  if (t) t.textContent = tempo(Date.now() - L.inizio);
  const v = $("#carte-vive"), q = $("#bastano");
  if (v && +v.dataset.n !== L.carte.length) { v.dataset.n = L.carte.length; v.innerHTML = carteVive(); }
  if (q) q.hidden = !L.carte.length;
}

function contaArgomentiAnteprima(carte) {
  const m = new Map();
  carte.forEach((c) => m.set(c.argomento || "", (m.get(c.argomento || "") || 0) + 1));
  return m;
}
function disegnaAnteprima() {
  const R = C.risultato;
  const visibili = R.carte.filter((c) => !R.tolti.includes(c.argomento || ""));
  const tenute = visibili.filter((c) => c.tenuta);
  const daControllare = tenute.filter((c) => c.dubbio).length;
  const argomenti = contaArgomentiAnteprima(R.carte);
  const m = C.dove !== "nuovo" ? mazzo(C.dove) : null;
  const cambiati = R.dubbi.some((d) => d.tipo !== "direzione" && d.scelta !== 0);
  const lingueDiverse = R.lingue && R.lingue.fronte !== R.lingue.retro;
  return `
    <div class="capito"><span class="gesso">Ho capito così</span><p>${esc(R.capito || "Ecco le carte che ho scritto.")}</p></div>
    ${R.dubbi.map((d, i) => `
      <div class="riquadro dubbio-box"><b class="gesso">Ho un dubbio</b><p>${esc(d.domanda)}</p>
        <div class="scelte">${d.opzioni.map((o, j) => `<button class="scelta ${d.scelta === j ? "scelta-attiva" : ""}" data-dubbio="${i}" data-opzione="${j}" aria-pressed="${d.scelta === j}">${esc(o)}</button>`).join("")}</div>
      </div>`).join("")}
    ${cambiati ? `<button class="bottone pieno" data-azione="rifai-dubbi">Rifai le carte con le tue risposte</button>` : ""}
    <div class="direzione">
      ${lingueDiverse ? `<span><small>Davanti</small><b>${LINGUE[R.lingue.fronte].nome}</b></span><span class="freccia" aria-hidden="true">→</span><span><small>Dietro</small><b>${LINGUE[R.lingue.retro].nome}</b></span>` : `<span class="tenue">Davanti la domanda, dietro la risposta</span>`}
      <button class="bottone piccolo stretto" data-azione="inverti" aria-label="Inverti davanti e dietro">⇄ Inverti</button>
    </div>
    ${m ? `<p class="dove-va">Le aggiungo al mazzo ${puntoGesso(m.colore)} <b>${esc(m.nome)}</b></p>` : `
      <div class="riquadro nuovo-mazzo-box">
        <label class="etichetta" for="nome-nuovo">Nome del nuovo mazzo</label>
        <input class="campo" id="nome-nuovo" maxlength="80" value="${esc(R.nome)}">
        ${sceltaGessetti("colore-nuovo", R.colore)}
      </div>`}
    ${argomenti.size > 1 ? `<p class="etichetta">Argomenti <span class="tenue">(tocca per togliere o rimettere)</span></p>
      <div class="scelte">${[...argomenti].map(([a, n]) => `<button class="scelta ${R.tolti.includes(a) ? "" : "scelta-attiva"}" data-argomento="${esc(a)}" aria-pressed="${!R.tolti.includes(a)}">${esc(a || "Altro")} · ${n}</button>`).join("")}</div>` : ""}
    <p class="conto-anteprima">${carteParola(tenute.length)} da salvare${daControllare ? ` · <b class="giallo">${daControllare} da controllare</b>` : ""}</p>
    <p class="tenue piccolo">Tocca una carta per correggerla, la × per toglierla.</p>
    <ul class="elenco-carte anteprima">${visibili.map(cartellinoAnteprima).join("")}</ul>
    <div class="azioni-anteprima">
      <button class="bottone" data-azione="rifai" ${C.fontiPerse && !C.fonti.length ? "disabled" : ""}>Rifai…</button>
      <button class="bottone pieno" data-azione="salva" ${tenute.length ? "" : "disabled"}>Salva ${carteParola(tenute.length)}</button>
    </div>
    ${C.fontiPerse && !C.fonti.length ? `<p class="tenue piccolo centro">Per rifarle dovresti ricaricare i file (l'app è stata chiusa nel frattempo).</p>` : ""}
    <button class="bottone piccolo leggero" data-azione="butta">Butta via e ricomincia</button>`;
}
function cartellinoAnteprima(c) {
  return `<li class="riga-anteprima ${c.tenuta ? "" : "tolta"}">
    <button class="cartellino ${c.dubbio ? "con-dubbio" : ""}" data-modifica="${c.id}">
      <span class="f">${esc(c.fronte)}</span><span class="r">${esc(c.retro)}</span>
      ${c.dubbio ? `<span class="nota-dubbio">? ${esc(c.dubbio)}</span>` : c.doppia ? `<span class="nota-dubbio">c'è già nel mazzo</span>` : ""}
    </button>
    <button class="tondo piccolo togli-carta" data-tieni="${c.id}" aria-label="${c.tenuta ? "Togli" : "Rimetti"} questa carta">${c.tenuta ? '<svg class="icona" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>' : "↺"}</button>
  </li>`;
}

/* ---------- Aggiungere materiale ---------- */
async function aggiungiFile(lista) {
  const files = [...(lista || [])];
  if (!files.length) return;
  C.errore = "";
  if (C.stato !== "scegli") C.stato = "scegli";
  avviso(files.length === 1 ? "Leggo il file…" : `Leggo ${files.length} file…`);
  for (const f of files) {
    try { C.fonti.push(await fonteDaFile(f)); }
    catch (e) { avviso(e.message || `Non riesco a leggere ${f.name}`, 4000); }
  }
  disegnaCrea();
}
function aggiungiTestoOLink(t, nome) {
  t = String(t || "").trim();
  if (!t) return false;
  const url = trovaLink(t);
  if (url && t.length < url.length + 60) { C.fonti.push(fonteDaLink(url)); avviso(idYoutube(url) ? "Video di YouTube aggiunto" : "Link aggiunto"); }
  else {
    try { C.fonti.push(fonteDaTesto(t, nome)); avviso("Testo aggiunto"); } catch (e) { avviso(e.message); return false; }
  }
  C.errore = "";
  C.stato = "scegli";
  disegnaCrea();
  return true;
}
async function incolla() {
  let t = "";
  try { t = await navigator.clipboard.readText(); } catch { /* permesso negato o appunti vuoti */ }
  if (t && t.trim()) aggiungiTestoOLink(t);
  else chiediTesto("Negli appunti non ho trovato niente: incolla qui (tieni premuto → Incolla) oppure detta.");
}
async function chiediTesto(nota = "") {
  const r = await chiedi({
    titolo: "Detta o incolla", ok: "Aggiungi",
    html: `${nota ? `<p class="tenue">${esc(nota)}</p>` : `<p class="tenue">Tocca il microfono e leggi ad alta voce i tuoi appunti, oppure incolla del testo.</p>`}
      <div class="campo-voce"><textarea class="campo" id="campo-testo" rows="7" required placeholder="Appunti, una lista di parole, un testo copiato…"></textarea>
      <button type="button" class="tondo microfono" id="detta-testo" aria-label="Detta">${ICONA_MIC}</button></div>`,
    prima: (corpo) => {
      corpo.querySelector("#detta-testo").addEventListener("click", async (e) => {
        const t = await detta(e.currentTarget, "it-IT", true);
        if (t) { const x = corpo.querySelector("#campo-testo"); x.value = (x.value ? x.value.trimEnd() + " " : "") + t; }
      });
    },
  });
  if (r.valore === "ok") aggiungiTestoOLink(r.corpo.querySelector("#campo-testo").value, "Appunti");
}
async function chiediLink() {
  const r = await chiedi({
    titolo: "Un link", ok: "Aggiungi",
    html: `<p class="tenue">Un video di YouTube (pubblico) o una pagina web: leggo io cosa c'è dentro.</p>
      <input class="campo" id="campo-link" type="url" inputmode="url" required autocomplete="off" placeholder="https://www.youtube.com/watch?v=…">
      <button type="button" class="bottone piccolo" id="incolla-link">Incolla dagli appunti</button>`,
    prima: (corpo) => {
      corpo.querySelector("#incolla-link").addEventListener("click", async () => {
        try { const t = await navigator.clipboard.readText(); if (t) corpo.querySelector("#campo-link").value = t.trim(); } catch { avviso("Tieni premuto nel riquadro e scegli Incolla"); }
      });
    },
  });
  if (r.valore !== "ok") return;
  const url = trovaLink(r.corpo.querySelector("#campo-link").value);
  if (!url) return avviso("Questo non sembra un link");
  C.fonti.push(fonteDaLink(url));
  C.stato = "scegli";
  disegnaCrea();
}
async function chiediParti(id) {
  const f = C.fonti.find((x) => x.id === id);
  if (!f) return;
  const r = await chiedi({
    titolo: f.tipo === "libro" ? "Quali capitoli?" : "Quali parti?", ok: "Fatto",
    html: `<p class="tenue">Scegli da dove prendere le carte. Più testo scegli, più ci vuole.</p>
      <div class="fila piccoli"><button type="button" class="bottone piccolo" data-tutti="1">Tutti</button><button type="button" class="bottone piccolo" data-tutti="0">Nessuno</button></div>
      <ul class="lista-parti">${f.pezzi.map((p, i) => `<li><label><input type="checkbox" name="parte" value="${i}" ${p.scelto ? "checked" : ""}><span>${esc(p.titolo)}<small>circa ${Math.round(p.testo.length / 6).toLocaleString("it-IT")} parole</small></span></label></li>`).join("")}</ul>
      <p class="tenue piccolo" id="parti-avviso"></p>`,
    prima: (corpo) => {
      const agg = () => {
        const tot = [...corpo.querySelectorAll("input[name=parte]:checked")].reduce((s, x) => s + f.pezzi[+x.value].testo.length, 0);
        corpo.querySelector("#parti-avviso").textContent = tot > TESTO_MASSIMO ? "È tanto: userò solo l'inizio (circa 50.000 parole)." : "";
      };
      corpo.addEventListener("change", agg);
      corpo.addEventListener("click", (e) => { const b = e.target.closest("[data-tutti]"); if (b) { corpo.querySelectorAll("input[name=parte]").forEach((x) => { x.checked = b.dataset.tutti === "1"; }); agg(); } });
      agg();
    },
  });
  if (r.valore !== "ok") return;
  const scelti = new Set([...r.corpo.querySelectorAll("input[name=parte]:checked")].map((x) => +x.value));
  if (!scelti.size) return avviso("Scegline almeno uno");
  f.pezzi.forEach((p, i) => { p.scelto = scelti.has(i); });
  disegnaCrea();
}

/* ---------- La chiave del cervello ---------- */
async function chiediChiave(errore = "") {
  const r = await chiedi({
    titolo: "Collega il cervello", ok: "Collega",
    html: `
      ${errore ? `<p class="errore">${esc(errore)}</p>` : ""}
      <p>Per leggere foto, PDF, libri e video uso <b>Gemini</b>, il cervello di Google. È gratis: serve solo una "chiave", che crei una volta sola.</p>
      <ol class="passi">
        <li>Tocca <b>Apri Google AI Studio</b> e accedi con il tuo account Google.</li>
        <li>Tocca <b>Create API key</b> (crea chiave), poi il tasto per copiarla.</li>
        <li>Torna qui e tocca <b>Incolla la chiave</b>, poi <b>Collega</b>.</li>
      </ol>
      <a class="bottone" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Apri Google AI Studio ↗</a>
      <button type="button" class="bottone" id="incolla-chiave">Incolla la chiave</button>
      <input class="campo mono chiave" id="campo-chiave" required autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="La chiave comincia con AIza…" aria-label="Chiave di Google">
      <p class="tenue piccolo">La chiave resta solo su questo telefono (non va nella copia di sicurezza). I documenti che usi vengono mandati a Google per scrivere le carte; con la versione gratuita Google può usarli per migliorare i suoi servizi: non usare documenti con dati personali.</p>`,
    prima: (corpo) => {
      corpo.querySelector("#incolla-chiave").addEventListener("click", async () => {
        try {
          const t = (await navigator.clipboard.readText()).trim();
          if (t) { corpo.querySelector("#campo-chiave").value = t; avviso("Chiave incollata: ora tocca Collega"); }
          else avviso("Negli appunti non c'è niente: copia prima la chiave");
        } catch { avviso("Tieni premuto nel riquadro e scegli Incolla"); corpo.querySelector("#campo-chiave").focus(); }
      });
    },
  });
  if (r.valore !== "ok") return false;
  avviso("Controllo la chiave…", 8000);
  try {
    const s = await collegaChiave(r.corpo.querySelector("#campo-chiave").value);
    avviso(`Cervello collegato ✓ (${nomeModello(s.principale)})`, 3500);
    if (vistaAttuale === "impostazioni") disegnaCervello();
    if (vistaAttuale === "crea") disegnaCrea();
    return true;
  } catch (e) {
    return chiediChiave(e.message || "Non funziona");
  }
}

/* ---------- Creare le carte ---------- */
function nomeDaFonti() {
  const f = C.fonti.find((x) => x.tipo !== "foto" && x.tipo !== "youtube" && x.tipo !== "testo");
  if (f) return f.nome.replace(/\.[a-z0-9]+$/i, "").slice(0, 60);
  if (C.richiesta.trim()) return C.richiesta.trim().replace(/^(flashcard|carte)\s+(di|su|sul|sulla|sugli|sulle)\s+/i, "").slice(0, 50);
  return "Nuovo mazzo";
}
function descriviFonti() {
  const n = {};
  C.fonti.forEach((f) => { n[f.tipo] = (n[f.tipo] || 0) + 1; });
  const nomi = { foto: ["foto", "foto"], pdf: ["PDF", "PDF"], libro: ["libro", "libri"], documento: ["documento", "documenti"], testo: ["testo", "testi"], audio: ["audio", "audio"], video: ["video", "video"], youtube: ["video di YouTube", "video di YouTube"], link: ["pagina web", "pagine web"], vecchio: ["documento", "documenti"] };
  return Object.entries(n).map(([t, q]) => `${q} ${nomi[t][q === 1 ? 0 : 1]}`).join(", ");
}

function testoRichiesta(correzione) {
  const righe = [];
  const r = C.richiesta.trim();
  righe.push(r ? `RICHIESTA DELLO STUDENTE: «${r}»` : "RICHIESTA DELLO STUDENTE: nessuna. Scegli tu le cose più importanti da memorizzare nel materiale.");
  righe.push(C.fonti.length ? `MATERIALE ALLEGATO: ${descriviFonti()}.` : "Non c'è materiale allegato: crea le carte con le tue conoscenze sull'argomento richiesto.");
  const link = C.fonti.filter((f) => f.tipo === "link").map((f) => f.url);
  if (link.length) righe.push("Apri e leggi queste pagine web, sono parte del materiale: " + link.join(" "));
  righe.push(C.quante === "auto" ? "QUANTE CARTE: decidi tu, quante servono per coprire le cose importanti (di solito tra 15 e 40, al massimo 80)." : `QUANTE CARTE: circa ${C.quante}.`);
  const m = C.dove !== "nuovo" && mazzo(C.dove);
  if (m) {
    const gia = carteDel(m.id);
    let t = `Le carte vanno AGGIUNTE al mazzo esistente «${m.nome}».`;
    if (m.lingue && m.lingue.fronte !== m.lingue.retro) t += ` In questo mazzo davanti c'è ${LINGUE[m.lingue.fronte].nome} e dietro ${LINGUE[m.lingue.retro].nome}: tieni la stessa direzione.`;
    if (gia.length) t += ` Esempi di carte già presenti: ${gia.slice(0, 4).map((c) => `«${c.fronte}» → «${c.retro}»`).join("; ")}. Non ripetere queste (davanti): ${gia.map((c) => c.fronte).join(" | ").slice(0, 6000)}`;
    righe.push(t);
  }
  if (C.risultato) {
    const risposte = C.risultato.dubbi.filter((d) => d.tipo !== "direzione" && d.scelta !== 0);
    if (risposte.length) righe.push("RISPOSTE DELLO STUDENTE AI TUOI DUBBI: " + risposte.map((d) => `«${d.domanda}» → «${d.opzioni[d.scelta]}»`).join("; ") + ". Rifai tutte le carte tenendone conto.");
    if (correzione) {
      righe.push(`Prima avevi scritto queste carte (davanti): ${C.risultato.carte.map((c) => c.fronte).join(" | ").slice(0, 4000)}`);
      righe.push(`CORREZIONE CHIESTA DALLO STUDENTE: «${correzione}». Rifai le carte tenendone conto.`);
    }
    if (C.risultato.lingue && C.risultato.lingue.fronte !== C.risultato.lingue.retro && C.risultato.dubbi.some((d) => d.tipo === "direzione" && d.scelta === 1))
      righe.push(`Lo studente vuole davanti ${LINGUE[C.risultato.lingue.fronte].nome} e dietro ${LINGUE[C.risultato.lingue.retro].nome}.`);
  }
  return righe.join("\n");
}

async function caricato(f, segnale, fase) {
  if (f.caricato && f.caricato.scade > Date.now()) return { fileUri: f.caricato.fileUri, mimeType: f.caricato.mimeType };
  const r = await caricaFile(f.blob, f.nome, {
    segnale,
    avanzamento: (p) => fase(`Carico «${f.nome}»… ${Math.round(p * 100)}%`, p),
    attesa: () => fase(`Google sta guardando «${f.nome}»…`),
  });
  f.caricato = { ...r, scade: Date.now() + 46 * 3600e3 };
  return r;
}
async function preparaParti(segnale, fase) {
  const parti = [];
  let inline = 0;
  for (const f of C.fonti) {
    if (f.blob) {
      const peso = f.blob.size * 1.37;
      if (f.tipo === "audio" || f.tipo === "video" || inline + peso > INLINE_MASSIMO) parti.push({ fileData: await caricato(f, segnale, fase) });
      else {
        fase(f.tipo === "foto" ? "Preparo le foto…" : `Preparo «${f.nome}»…`);
        inline += peso;
        parti.push({ inlineData: { mimeType: f.blob.type || "application/octet-stream", data: await blobBase64(f.blob) } });
      }
    } else if (f.tipo === "youtube") parti.push({ fileData: { fileUri: f.url } });
    else if (f.pezzi) parti.push({ text: `=== ${f.nome} ===\n${testoScelto(f)}` });
  }
  return parti;
}

function risultatoDa(d, modello) {
  const s = (x, n) => taglia(typeof x === "string" ? x : x == null ? "" : String(x), n);
  const visti = new Set();
  const gia = new Set(C.dove !== "nuovo" && mazzo(C.dove) ? carteDel(C.dove).map((c) => normalizza(c.fronte)) : []);
  const carte = [];
  for (const c of Array.isArray(d && d.carte) ? d.carte : []) {
    if (!c || typeof c !== "object") continue;
    const fronte = s(c.fronte, 2000), retro = s(c.retro, 2000);
    if (!fronte || !retro) continue;
    const k = normalizza(fronte);
    if (visti.has(k)) continue;
    visti.add(k);
    const doppia = gia.has(k);
    carte.push({ id: nuovoId(), fronte, retro, nota: s(c.nota, 600), argomento: s(c.argomento, 60), dubbio: s(c.dubbio, 300), tenuta: !doppia, doppia });
  }
  const dubbi = (Array.isArray(d && d.dubbi) ? d.dubbi : [])
    .filter((x) => x && x.domanda && Array.isArray(x.opzioni) && x.opzioni.filter(Boolean).length >= 2).slice(0, 3)
    .map((x) => ({ tipo: x.tipo === "direzione" ? "direzione" : "altro", domanda: s(x.domanda, 200), opzioni: x.opzioni.filter(Boolean).slice(0, x.tipo === "direzione" ? 2 : 4).map((o) => s(o, 80)), scelta: 0 }));
  const m = (d && d.mazzo) || {};
  return { capito: s(d && d.capito, 300), nome: s(m.nome, 60) || nomeDaFonti(), colore: GESSETTI[m.colore] ? m.colore : "giallo", lingue: sistemaLingue(d && d.lingue), dubbi, carte, tolti: [], modello };
}

// Senza cervello: se il materiale è già una lista (parola - traduzione...), la uso così com'è
function risultatoLocale() {
  if (!C.fonti.length || C.fonti.some((f) => !f.pezzi)) return null;
  const coppie = coppieDa(C.fonti.map(testoScelto).join("\n"));
  if (!coppie) return null;
  return risultatoDa({ capito: `Ho trovato una lista già pronta: ${coppie.length} coppie. Le ho messe così come sono.`, mazzo: { nome: nomeDaFonti() }, carte: coppie.map(([fronte, retro]) => ({ fronte, retro })) }, "");
}

function leggiModulo() {
  const r = $("#richiesta"), d = $("#dove");
  if (r) C.richiesta = r.value;
  if (d) C.dove = d.value;
}

async function creaCarte({ correzione = "" } = {}) {
  leggiModulo();
  if (C.stato === "lavoro") return;
  if (!C.fonti.length && !C.richiesta.trim()) {
    avviso("Dammi una foto, un file, un link, oppure dimmi cosa vuoi imparare", 3500);
    const x = $("#richiesta"); if (x) x.focus();
    return;
  }
  if (!chiaveIA()) {
    const locale = !correzione && risultatoLocale();
    if (locale) { C.risultato = locale; C.stato = "anteprima"; salvaBozza(); disegnaCrea(); return; }
    if (!(await chiediChiave())) return;
  }
  const prima = C.stato;
  const controllo = new AbortController();
  C.lavoro = { controllo, fase: "Comincio…", parte: null, inizio: Date.now(), carte: [], tieni: false };
  C.stato = "lavoro"; C.errore = "";
  disegnaCrea();
  const fase = (t, parte = null) => { if (!C.lavoro) return; C.lavoro.fase = t; C.lavoro.parte = parte; aggiornaLavoro(); };
  clearInterval(secondiTimer);
  secondiTimer = setInterval(aggiornaLavoro, 1000);
  // se lo schermo si spegne il telefono può interrompere il collegamento: lo tengo acceso
  let schermo = null;
  try { if (navigator.wakeLock) schermo = await navigator.wakeLock.request("screen"); } catch { /* pazienza */ }
  try {
    const parti = await preparaParti(controllo.signal, fase);
    const quante = +C.quante || 0;
    fase(C.fonti.length ? "Google sta leggendo…" : "Google sta pensando alle carte…");
    const { dati, modello } = await chiamaGemini({
      parti, testo: testoRichiesta(correzione), sistema: ISTRUZIONI, quante, segnale: controllo.signal, fase,
      strumenti: C.fonti.some((f) => f.tipo === "link") ? [{ urlContext: {} }] : null,
      lento: C.fonti.some((f) => ["video", "youtube", "audio"].includes(f.tipo)),
      tieni: () => !!(C.lavoro && C.lavoro.tieni),
      suCarte: (carte) => { if (C.lavoro) { C.lavoro.carte = carte; fase(`Scrivo le carte: ${carte.length}${quante ? ` di ${Math.max(quante, carte.length)}` : ""}`, quante ? Math.min(1, carte.length / quante) : null); } },
    });
    const r = risultatoDa(dati, modello);
    if (!r.carte.length) throw new ErroreIA("vuoto", "Non ho trovato niente da trasformare in carte. Prova a dire meglio cosa vuoi imparare.");
    C.risultato = r;
    C.stato = "anteprima";
    salvaBozza();
    vibra([10, 60, 10]);
    if (vistaAttuale !== "crea") avviso("Le carte sono pronte: guarda in «Crea»", 4000);
  } catch (e) {
    console.warn(e);
    if (e.tipo === "annullato") C.stato = prima === "anteprima" ? "anteprima" : "scegli";
    else {
      const locale = prima !== "anteprima" && risultatoLocale();
      if (locale) {
        C.risultato = locale;
        C.risultato.capito = `Il cervello non ha risposto (${e.message}), quindi ho usato la tua lista così com'è.`;
        C.stato = "anteprima"; salvaBozza();
      } else {
        C.stato = prima === "anteprima" ? "anteprima" : "scegli";
        C.errore = e.message || "Qualcosa è andato storto. Riprova.";
        if (C.stato === "anteprima") avviso(C.errore, 5000);
      }
    }
  }
  clearInterval(secondiTimer);
  if (schermo) schermo.release().catch(() => {});
  C.lavoro = null;
  if (vistaAttuale === "crea") disegnaCrea();
  else aggiornaBollino();
}

/* ---------- Anteprima: correggere e salvare ---------- */
function inverti() {
  const R = C.risultato;
  R.carte.forEach((c) => { [c.fronte, c.retro] = [c.retro, c.fronte]; });
  if (R.lingue) R.lingue = { fronte: R.lingue.retro, retro: R.lingue.fronte };
  const d = R.dubbi.find((x) => x.tipo === "direzione");
  if (d) d.scelta = d.scelta === 0 ? 1 : 0;
  salvaBozza(); disegnaCrea();
  avviso("Ho girato tutte le carte");
}
async function modificaAnteprima(id) {
  const c = C.risultato.carte.find((x) => x.id === id);
  if (!c) return;
  const r = await chiedi({
    titolo: c.dubbio ? "Controlla la carta" : "Correggi la carta", ok: c.dubbio ? "È giusta così" : "Va bene",
    html: `${c.dubbio ? `<p class="avviso-dubbio">? ${esc(c.dubbio)}</p>` : ""}
      <label class="etichetta" for="campo-fronte">Davanti</label><textarea class="campo" id="campo-fronte" rows="2" required>${esc(c.fronte)}</textarea>
      <label class="etichetta" for="campo-retro">Dietro</label><textarea class="campo" id="campo-retro" rows="2" required>${esc(c.retro)}</textarea>
      <label class="etichetta" for="campo-nota">Esempio o nota <span class="tenue">(facoltativo)</span></label><textarea class="campo" id="campo-nota" rows="2">${esc(c.nota)}</textarea>
      <button class="bottone rosso piccolo" value="elimina" formnovalidate>Togli questa carta</button>`,
  });
  if (r.valore === "elimina") c.tenuta = false;
  else if (r.valore === "ok") {
    c.fronte = r.corpo.querySelector("#campo-fronte").value.trim() || c.fronte;
    c.retro = r.corpo.querySelector("#campo-retro").value.trim() || c.retro;
    c.nota = r.corpo.querySelector("#campo-nota").value.trim();
    c.dubbio = ""; c.tenuta = true;
  } else return;
  salvaBozza(); disegnaCrea();
}
async function chiediRifai() {
  const r = await chiedi({
    titolo: "Cosa cambio?", ok: "Rifai",
    html: `<div class="spunti">${["Più corte", "Più carte", "Meno carte", "Aggiungi esempi", "Più difficili", "Più facili", "Solo le cose importanti"].map((s) => `<button type="button" class="spunto" data-cambia="${s}">${s}</button>`).join("")}</div>
      <div class="campo-voce"><textarea class="campo" id="campo-cambia" rows="2" placeholder="Es. metti davanti l'italiano · oppure: solo i verbi"></textarea>
      <button type="button" class="tondo microfono" id="detta-cambia" aria-label="Detta">${ICONA_MIC}</button></div>
      <p class="tenue piccolo">Rifare usa una richiesta a Google.</p>`,
    prima: (corpo) => {
      const x = corpo.querySelector("#campo-cambia");
      corpo.addEventListener("click", async (e) => {
        const s = e.target.closest("[data-cambia]");
        if (s) x.value = (x.value.trim() ? x.value.trim() + ", " : "") + s.dataset.cambia.toLowerCase();
        if (e.target.closest("#detta-cambia")) { const t = await detta(e.target.closest("#detta-cambia")); if (t) x.value = (x.value.trim() ? x.value.trim() + " " : "") + t; }
      });
    },
  });
  if (r.valore !== "ok") return;
  creaCarte({ correzione: r.corpo.querySelector("#campo-cambia").value.trim() || "Rifalle meglio" });
}
function salvaAnteprima() {
  const R = C.risultato;
  const tenute = R.carte.filter((c) => c.tenuta && !R.tolti.includes(c.argomento || ""));
  if (!tenute.length) return avviso("Non hai tenuto nessuna carta");
  let m = C.dove !== "nuovo" ? mazzo(C.dove) : null;
  if (!m) {
    const nome = (($("#nome-nuovo") && $("#nome-nuovo").value) || R.nome).trim() || "Nuovo mazzo";
    const scelto = $("#crea-contenuto input[name=colore-nuovo]:checked");
    m = creaMazzo(nome, scelto ? scelto.value : R.colore, { lingue: R.lingue, fonte: descriviFonti() || "un argomento" });
  } else if (!m.lingue && R.lingue) m.lingue = R.lingue;
  tenute.forEach((c) => D.carte.push(nuovaCarta(m.id, c.fronte, c.retro, { nota: c.nota, argomento: c.argomento, dubbio: c.dubbio })));
  salva();
  C = nuovoCrea();
  buttaBozza();
  avviso(`${tenute.length === 1 ? "1 carta salvata" : `${tenute.length} carte salvate`} in «${m.nome}»`, 3500);
  vai("mazzo", { dati: m.id });
}

/* ---------- Ricevere cose condivise da altre app (Galleria, File, YouTube…) ---------- */
async function riceviCondivisi() {
  if (!/[?&]condiviso=1/.test(location.search)) return false;
  history.replaceState(null, "", location.pathname);
  try {
    const cache = await caches.open("condivisi-flashcard");
    const r = await cache.match("meta");
    if (!r) return false;
    const meta = await r.json();
    C = nuovoCrea();
    const files = [];
    for (const f of meta.file || []) {
      const x = await cache.match(f.chiave);
      if (x) files.push(new File([await x.blob()], f.nome || "file", { type: f.tipo || "" }));
    }
    await caches.delete("condivisi-flashcard");
    for (const f of files) { try { C.fonti.push(await fonteDaFile(f)); } catch (e) { avviso(e.message, 4000); } }
    const testo = [meta.text, meta.url].filter(Boolean).join("\n").trim();
    if (testo) {
      const url = trovaLink(meta.url || meta.text);
      if (url) C.fonti.push(fonteDaLink(url));
      const resto = (meta.text || "").replace(url || "", "").trim();
      if (resto.length > 80) { try { C.fonti.push(fonteDaTesto(resto, meta.title || "Testo condiviso")); } catch { /* vuoto */ } }
    }
    return C.fonti.length > 0;
  } catch (e) { console.warn(e); return false; }
}

function preparaCrea() {
  caricaBozza();
  const box = $("#crea-contenuto");
  box.addEventListener("change", (e) => {
    if (e.target.matches("input[type=file][data-prendi]")) { aggiungiFile(e.target.files); e.target.value = ""; }
    else if (e.target.id === "dove") C.dove = e.target.value;
  });
  box.addEventListener("input", (e) => {
    if (e.target.id === "richiesta") C.richiesta = e.target.value;
    else if (e.target.id === "nome-nuovo" && C.risultato) { C.risultato.nome = e.target.value; salvaBozza(); }
  });
  box.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const a = b.dataset.azione;
    if (a === "crea") creaCarte();
    else if (a === "link") chiediLink();
    else if (a === "incolla") incolla();
    else if (a === "testo") chiediTesto();
    else if (a === "bastano" && C.lavoro) { C.lavoro.tieni = true; C.lavoro.controllo.abort(); }
    else if (a === "annulla" && C.lavoro) C.lavoro.controllo.abort();
    else if (a === "detta-richiesta") {
      const t = await detta(b, "it-IT");
      if (t) { C.richiesta = (C.richiesta.trim() ? C.richiesta.trim() + " " : "") + t; const x = $("#richiesta"); if (x) x.value = C.richiesta; }
    }
    else if (a === "inverti") inverti();
    else if (a === "rifai") chiediRifai();
    else if (a === "rifai-dubbi") creaCarte();
    else if (a === "salva") salvaAnteprima();
    else if (a === "butta") {
      const r = await chiedi({ titolo: "Buttare via queste carte?", html: "<p>Le carte che ho scritto spariscono. Il materiale che mi hai dato resta.</p>", ok: "Butta via", rosso: true });
      if (r.valore === "ok") { const fonti = C.fonti; C = nuovoCrea(C.dove); C.fonti = fonti; buttaBozza(); disegnaCrea(); }
    }
    else if (b.dataset.togli) { C.fonti = C.fonti.filter((f) => f.id !== b.dataset.togli); disegnaCrea(); }
    else if (b.dataset.parti) chiediParti(b.dataset.parti);
    else if (b.dataset.spunto) {
      const x = $("#richiesta");
      C.richiesta = x && x.value.trim() ? `${x.value.trim()}, ${b.dataset.spunto.toLowerCase()}` : b.dataset.spunto;
      if (x) { x.value = C.richiesta; }
    }
    else if (b.dataset.quante) { leggiModulo(); C.quante = b.dataset.quante; disegnaCrea(); }
    else if (b.dataset.dubbio !== undefined) {
      const d = C.risultato.dubbi[+b.dataset.dubbio], j = +b.dataset.opzione;
      if (d.scelta === j) return;
      if (d.tipo === "direzione") return inverti();
      d.scelta = j; salvaBozza(); disegnaCrea();
    }
    else if (b.dataset.argomento !== undefined) {
      const R = C.risultato, a2 = b.dataset.argomento;
      R.tolti = R.tolti.includes(a2) ? R.tolti.filter((x) => x !== a2) : R.tolti.concat(a2);
      salvaBozza(); disegnaCrea();
    }
    else if (b.dataset.modifica) modificaAnteprima(b.dataset.modifica);
    else if (b.dataset.tieni) {
      const c = C.risultato.carte.find((x) => x.id === b.dataset.tieni);
      if (c) { c.tenuta = !c.tenuta; salvaBozza(); disegnaCrea(); }
    }
  });
}
