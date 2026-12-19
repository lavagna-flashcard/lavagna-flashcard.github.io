/* gemini.js — Il "cervello": parla con Gemini di Google per leggere i documenti e scrivere le carte.
   Serve una chiave gratuita (aistudio.google.com/apikey). La chiave resta SOLO su questo telefono:
   non finisce nella copia di sicurezza e sullo schermo se ne vede solo un pezzetto.
   Se un modello non c'è più o le richieste gratuite finiscono, provo da solo il modello successivo. */

const CHIAVE_IA = "flashcard.chiave";
const MODELLI_IA = "flashcard.modelli";
const API = "https://generativelanguage.googleapis.com";
// Prima i modelli leggeri: sono gratuiti e i più rapidi. Gli altri sono di riserva.
const LEGGERI = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-3.1-flash-lite"];
const PREFERITI = ["gemini-3.6-flash", "gemini-3.8-flash", "gemini-flash-latest", "gemini-3-flash-preview"];
const VERSIONE_SCELTA = 5;     // se cambio le preferenze qui sopra, aumentare: il telefono risceglie
const INLINE_MASSIMO = 4e6;    // oltre questi byte (in tutto) i file si caricano a parte, una volta sola
const LIMITE = "Per adesso hai finito le richieste gratuite di Google. Riprova tra un minuto; se non basta, domani.";

class ErroreIA extends Error {
  constructor(tipo, messaggio) { super(messaggio); this.tipo = tipo; }
}

function chiaveIA() { try { return localStorage.getItem(CHIAVE_IA) || ""; } catch { return ""; } }
function chiaveCorta() { const k = chiaveIA(); return k ? `${k.slice(0, 4)}…${k.slice(-4)}` : ""; }
function infoModelli() { try { return JSON.parse(localStorage.getItem(MODELLI_IA)) || {}; } catch { return {}; } }
function salvaInfoModelli(info) { try { localStorage.setItem(MODELLI_IA, JSON.stringify(info)); } catch { /* pazienza */ } }
function togliChiaveIA() { localStorage.removeItem(CHIAVE_IA); localStorage.removeItem(MODELLI_IA); }
function nomeModello(m) { return String(m || "").replace(/^gemini-/, "Gemini ").replace(/-/g, " ").replace(/\bflash\b/i, "Flash").replace(/\blite\b/i, "Lite").replace(/\blatest\b/i, "(ultima versione)"); }

function pausa(ms, segnale) {
  return new Promise((ok, ko) => {
    const t = setTimeout(ok, ms);
    if (segnale) segnale.addEventListener("abort", () => { clearTimeout(t); ko(new ErroreIA("annullato", "Annullato")); }, { once: true });
  });
}

async function rete(url, opzioni = {}) {
  try { return await fetch(url, opzioni); }
  catch (e) {
    if (e.name === "AbortError") throw new ErroreIA("annullato", "Annullato");
    throw new ErroreIA("rete", "Serve internet per usare il cervello. Controlla la connessione e riprova.");
  }
}

async function erroreDa(r) {
  let j = null;
  try { j = await r.json(); } catch { /* risposta senza testo */ }
  const msg = (j && j.error && j.error.message) || "";
  const tutto = msg + JSON.stringify((j && j.error && j.error.details) || "");
  if (/API_KEY_INVALID|API key not valid|API key expired/i.test(tutto)) return new ErroreIA("chiave", "La chiave non funziona: controlla di averla copiata tutta, oppure creane una nuova.");
  if (r.status === 401 || r.status === 403) return new ErroreIA("chiave", "Questa chiave non ha il permesso di usare Gemini. Creane una nuova su aistudio.google.com/apikey.");
  if (r.status === 429) {
    const e = new ErroreIA("limite", LIMITE);
    const s = /"retryDelay":"(\d+)/.exec(tutto);
    if (s) e.attesa = +s[1] + 1;
    return e;
  }
  if (r.status === 404) return new ErroreIA("modello", msg || "Modello non trovato");
  if (r.status === 413) return new ErroreIA("grande", "Il file è troppo grande per Google.");
  if (r.status === 400 && /location is not supported|user location/i.test(tutto)) return new ErroreIA("chiave", "Google dice che il servizio gratuito non è disponibile dove ti trovi.");
  if (r.status === 400) return new ErroreIA("richiesta", msg || "Richiesta non valida");
  if (r.status >= 500) return new ErroreIA("server", "Il cervello di Google è sovraccarico. Riprova tra poco.");
  return new ErroreIA("altro", msg || `Errore ${r.status}`);
}

/* ---------- La chiave e i modelli ---------- */
async function elencoModelli(chiave, segnale) {
  const nomi = [];
  let pagina = "";
  for (let i = 0; i < 5; i++) {
    const r = await rete(`${API}/v1beta/models?pageSize=200${pagina ? "&pageToken=" + encodeURIComponent(pagina) : ""}`, { headers: { "x-goog-api-key": chiave }, signal: segnale });
    if (!r.ok) throw await erroreDa(r);
    const j = await r.json();
    (j.models || []).forEach((m) => {
      if ((m.supportedGenerationMethods || []).includes("generateContent")) nomi.push(String(m.name).replace(/^models\//, ""));
    });
    if (!j.nextPageToken) break;
    pagina = j.nextPageToken;
  }
  return nomi;
}

function scegliModelli(nomi) {
  const adatto = (n) => /^gemini/.test(n) && !/image|tts|audio|live|embed|robotic|computer|exp-|native|veo|imagen/.test(n);
  const versione = (n) => parseFloat((/gemini-(\d+(?:\.\d+)?)/.exec(n) || [0, 0])[1]) || 0;
  const perVersione = (a, b) => versione(b) - versione(a);
  const veloci = nomi.filter((n) => adatto(n) && /flash/.test(n) && !/lite/.test(n)).sort(perVersione);
  const leggeri = nomi.filter((n) => adatto(n) && /lite/.test(n)).sort(perVersione);
  const leggi = [...LEGGERI.filter((n) => nomi.includes(n)), ...leggeri];
  const altri = [...PREFERITI.filter((n) => nomi.includes(n)), ...veloci];
  // i due leggeri migliori, poi due normali
  const fila = [...new Set([...new Set(leggi)].slice(0, 2).concat([...new Set(altri)].slice(0, 2)))];
  if (!fila.length) fila.push(...nomi.filter(adatto).sort(perVersione).slice(0, 2));
  return { v: VERSIONE_SCELTA, fila, principale: fila[0] || null, leggero: fila[1] || null };
}

// Controlla la chiave e sceglie i modelli migliori disponibili
async function collegaChiave(chiave) {
  chiave = String(chiave || "").trim().replace(/\s+/g, "").replace(/^["']|["']$/g, "");
  if (!/^[\w-]{20,}$/.test(chiave)) throw new ErroreIA("chiave", "Questa non sembra una chiave: di solito comincia con «AIza» ed è lunga circa 39 caratteri.");
  const scelti = scegliModelli(await elencoModelli(chiave));
  if (!scelti.principale) throw new ErroreIA("modello", "Con questa chiave non trovo un modello Gemini adatto.");
  localStorage.setItem(CHIAVE_IA, chiave);
  salvaInfoModelli({ ...scelti, aggiornato: Date.now() });
  return scelti;
}

/* ---------- La domanda vera e propria ----------
   Il cervello scrive una carta per riga e io le raccolgo MENTRE arrivano (streaming):
   - se un modello tace troppo a lungo ne faccio partire un altro, e vince il primo che scrive;
   - se la risposta si interrompe, tengo le carte arrivate e chiedo solo quelle che mancano.
   Restituisce { dati, modello }. */
const ATTESA_GARA = 9000;      // silenzio dopo cui parte anche il modello successivo
const ATTESA_PRIMA = 40000;    // silenzio massimo prima della prima parola
const ATTESA_PAUSA = 15000;    // silenzio massimo a metà risposta
const TEMPO_TOTALE = 150000;

async function chiamaGemini({ parti, testo, sistema, quante = 0, strumenti = null, lento = false, segnale, tieni = () => false, fase = () => {}, suCarte = () => {} }) {
  const chiave = chiaveIA();
  if (!chiave) throw new ErroreIA("chiave", "Prima collega il cervello: serve la chiave gratuita di Google.");
  let info = infoModelli();
  // una volta a settimana ricontrollo quali modelli ci sono (Google li cambia spesso)
  if (info.v !== VERSIONE_SCELTA || !info.fila || !info.fila.length || Date.now() - (info.aggiornato || 0) > 7 * 864e5) {
    try { info = { ...scegliModelli(await elencoModelli(chiave, segnale)), aggiornato: Date.now() }; if (info.fila.length) salvaInfoModelli(info); }
    catch (e) { if (e.tipo === "chiave" || e.tipo === "annullato" || !(info.fila && info.fila.length)) throw e; }
  }
  if (!info.fila.length) throw new ErroreIA("modello", "Con questa chiave non trovo un modello Gemini adatto.");

  const r = { testa: null, carte: [], visti: new Set(), doppie: 0 };
  const suOggetto = (o) => {
    if (Array.isArray(o.carte) || o.capito || o.mazzo) { r.testa = { ...r.testa, ...o }; return true; }
    const k = String(o.fronte).trim().toLowerCase();
    if (r.visti.has(k)) return ++r.doppie < 6;                 // si sta ripetendo: lo fermo
    r.visti.add(k); r.doppie = 0; r.carte.push(o);
    suCarte(r.carte);
    return !quante || r.carte.length < Math.ceil(quante * 1.3);
  };
  const scadenza = Date.now() + TEMPO_TOTALE + (lento ? 120000 : 0);
  let modello = "", errore = null;
  for (let giro = 0; giro < 3 && Date.now() < scadenza; giro++) {
    const mancano = quante ? quante - r.carte.length : 0;
    const seguito = r.carte.length ? `\nHAI GIÀ SCRITTO QUESTE CARTE (davanti), non ripeterle: ${r.carte.map((c) => c.fronte).join(" | ").slice(0, 8000)}\nScrivi solo ${mancano > 0 ? `altre ${mancano} carte` : "le carte importanti che mancano"}, con lo stesso formato.` : "";
    try {
      const esito = await gara(info.fila, {
        chiave, sistema, strumenti, lento, segnale, suOggetto, fase, scadenza,
        parti: [...parti, { text: testo + seguito }],
        uscita: Math.min(32768, 4000 + (quante || 80) * 300),
      });
      modello = modello || esito.modello;
      errore = null;
      const poche = quante ? r.carte.length < quante * 0.6 : esito.interrotta && r.carte.length < 10;
      if (!poche) break;
      fase(`Ne ho ${r.carte.length}: scrivo quelle che mancano…`);
    } catch (e) {
      if (e.tipo === "annullato") { if (tieni() && r.carte.length) break; throw e; }
      errore = e;
      if (r.carte.length || !["server", "limite"].includes(e.tipo) || giro === (e.tipo === "limite" ? 1 : 2)) break;
      const s = Math.min(20, e.attesa || 3);
      fase(e.tipo === "limite" ? "Google mi chiede di aspettare qualche secondo…" : "Google è affollato: riprovo tra un attimo…");
      await pausa(s * 1000, segnale);
    }
  }
  if (!r.carte.length) throw errore || new ErroreIA("vuoto", "Google non ha scritto carte. Prova a dire meglio cosa vuoi imparare.");
  return { dati: { ...r.testa, carte: r.carte }, modello };
}

// Fa correre i modelli: il primo che scrive qualcosa vince, gli altri si fermano
function gara(fila, o) {
  return new Promise((ok, ko) => {
    const corse = new Set();
    let prossimo = 0, vincitore = null, finito = false, timer = null;
    const errori = [];
    const chiudi = (fn, valore) => {
      if (finito) return;
      finito = true;
      clearTimeout(timer); clearTimeout(totale);
      if (o.segnale) o.segnale.removeEventListener("abort", annulla);
      corse.forEach((c) => c.abort());
      fn(valore);
    };
    const annulla = () => chiudi(ko, new ErroreIA("annullato", "Annullato"));
    const troppo = () => new ErroreIA("lento", "Google in questo momento è troppo lento. Riprova tra qualche minuto.");
    const totale = setTimeout(() => (vincitore ? chiudi(ok, { modello: vincitore.modello, interrotta: true }) : chiudi(ko, troppo())), Math.max(1000, o.scadenza - Date.now()));
    const lancia = () => {
      clearTimeout(timer);
      if (finito || vincitore || prossimo >= fila.length) return false;
      const modello = fila[prossimo++];
      const c = new AbortController();
      c.modello = modello;
      corse.add(c);
      if (prossimo > 1) o.fase("Google è lento: provo anche un altro modello…");
      conModello(modello, {
        ...o, segnale: c.signal,
        suOggetto: (x) => {
          if (finito || (vincitore && vincitore !== c)) return false;
          if (!vincitore) { vincitore = c; clearTimeout(timer); corse.forEach((a) => { if (a !== c) a.abort(); }); }
          return o.suOggetto(x);
        },
      }).then((r) => {
        if (vincitore === c) chiudi(ok, { modello, interrotta: r.interrotta });
      }, (e) => {
        corse.delete(c);
        if (finito || (vincitore && vincitore !== c)) return;
        if (vincitore === c) return chiudi(ok, { modello, interrotta: true });   // le carte già arrivate restano
        if (e.tipo === "chiave") return chiudi(ko, e);
        errori.push(e);
        if (!lancia() && !corse.size) chiudi(ko, errori.find((x) => x.tipo === "limite" && x.attesa) || errori.find((x) => x.tipo === "server") || e);
      });
      timer = setTimeout(lancia, ATTESA_GARA + (o.lento ? 25000 : 0));
      return true;
    };
    if (o.segnale) {
      if (o.segnale.aborted) return annulla();
      o.segnale.addEventListener("abort", annulla, { once: true });
    }
    lancia();
  });
}

// I modelli leggeri possono quasi non "ragionare": per scrivere carte basta, ed è molto più rapido
function ragionamento(modello) {
  if (/lite|3\.6|3-flash/.test(modello) && !/2\.5/.test(modello)) return { thinkingLevel: "minimal" };
  return /2\.5/.test(modello) ? null : { thinkingLevel: "low" };
}

async function conModello(modello, { chiave, parti, sistema, strumenti, lento, uscita, segnale, suOggetto }) {
  const mio = new AbortController();
  const passa = () => mio.abort();
  if (segnale.aborted) mio.abort(); else segnale.addEventListener("abort", passa, { once: true });
  let muto = false, sveglia = null;
  const aspetta = (ms) => { clearTimeout(sveglia); sveglia = setTimeout(() => { muto = true; mio.abort(); }, ms); };
  try {
    // La temperatura resta quella di Google: abbassarla può far "incantare" i Gemini 3
    const config = { maxOutputTokens: uscita };
    const pensa = ragionamento(modello);
    if (pensa && !(infoModelli().senza || []).includes(modello)) config.thinkingConfig = pensa;
    if (lento) config.mediaResolution = "MEDIA_RESOLUTION_LOW";
    const invia = () => {
      const corpo = { contents: [{ role: "user", parts: parti }], systemInstruction: { parts: [{ text: sistema }] }, generationConfig: config };
      if (strumenti) corpo.tools = strumenti;
      aspetta(ATTESA_PRIMA + (lento ? 80000 : 0));
      return rete(`${API}/v1beta/models/${encodeURIComponent(modello)}:streamGenerateContent?alt=sse`, {
        method: "POST", signal: mio.signal,
        headers: { "x-goog-api-key": chiave, "Content-Type": "application/json" },
        body: JSON.stringify(corpo),
      });
    };
    let r = await invia();
    if (!r.ok) {
      let e = await erroreDa(r);
      // il modello non accetta queste opzioni? riprovo senza, e me lo ricordo
      if (e.tipo === "richiesta" && (config.thinkingConfig || config.mediaResolution) && !/\bfile|youtube|mime|document|\bpdf/i.test(e.message)) {
        delete config.thinkingConfig; delete config.mediaResolution;
        r = await invia();
        if (r.ok) { const i = infoModelli(); salvaInfoModelli({ ...i, senza: [...new Set([...(i.senza || []), modello])] }); }
        else e = await erroreDa(r);
      }
      if (!r.ok) {
        if (e.tipo === "richiesta") throw new ErroreIA("richiesta", "Google non riesce a leggere uno dei materiali. Se è un file particolare, prova a salvarlo come PDF. (" + e.message.slice(0, 160) + ")");
        throw e;
      }
    }
    return await leggiFlusso(r, suOggetto, () => aspetta(ATTESA_PAUSA));
  } catch (e) {
    if (muto) throw new ErroreIA("lento", "Google in questo momento è troppo lento. Riprova tra qualche minuto.");
    if (e instanceof ErroreIA) throw e;
    if (e.name === "AbortError") throw new ErroreIA("annullato", "Annullato");
    throw new ErroreIA("rete", "La connessione si è interrotta. Controlla internet e riprova.");
  } finally {
    clearTimeout(sveglia);
    segnale.removeEventListener("abort", passa);
    mio.abort();   // se mi sono fermato prima della fine, chiudo il collegamento
  }
}

async function leggiFlusso(r, suOggetto, battito) {
  const lettore = r.body.getReader(), deco = new TextDecoder();
  const trova = cercaOggetti();
  let coda = "", n = 0, daUltima = 0, motivo = "", blocco = "", fine = false;
  while (!fine) {
    const { done, value } = await lettore.read();
    coda += done ? deco.decode() + "\n" : deco.decode(value, { stream: true });
    const righe = coda.split(/\r?\n/);
    coda = righe.pop();
    for (const riga of righe) {
      if (!riga.startsWith("data:")) continue;
      let j;
      try { j = JSON.parse(riga.slice(5)); } catch { continue; }
      if (j.error) throw j.error.code === 429 ? new ErroreIA("limite", LIMITE) : new ErroreIA("server", "Il cervello di Google è sovraccarico. Riprova tra poco.");
      if (j.promptFeedback && j.promptFeedback.blockReason) blocco = j.promptFeedback.blockReason;
      const c = j.candidates && j.candidates[0];
      if (!c) continue;
      if (c.finishReason) motivo = c.finishReason;
      const t = ((c.content && c.content.parts) || []).filter((p) => p.text && !p.thought).map((p) => p.text).join("");
      if (!t) continue;
      battito();
      daUltima += t.length;
      for (const o of trova(t)) { n++; daUltima = 0; if (suOggetto(o) === false) return { interrotta: false }; }
      // tante lettere e nessuna carta finita: si è incantato, inutile aspettare
      if (daUltima > 5000) throw new ErroreIA("lento", "Google si è incantato. Riprova.");
    }
    fine = done;
  }
  if (!n) {
    if (blocco || ["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII"].includes(motivo)) throw new ErroreIA("bloccato", "Google ha rifiutato questo contenuto.");
    if (motivo === "RECITATION") throw new ErroreIA("bloccato", "Google non vuole ricopiare questo testo (diritti d'autore). Scegli meno pagine o chiedi carte con parole tue.");
    throw new ErroreIA("vuoto", "Google non ha scritto niente. Riprova.");
  }
  return { interrotta: motivo !== "STOP" };
}

// Riceve il testo a pezzetti e restituisce le carte (e la riga iniziale) appena sono complete.
// Va bene una carta per riga, una lista [..] oppure un unico oggetto con dentro "carte".
function cercaOggetti() {
  let buf = "", i = 0, pila = [], inStringa = false, salto = false, prima = "";
  return (testo) => {
    const trovati = [];
    buf += testo;
    for (; i < buf.length; i++) {
      const ch = buf[i];
      if (inStringa) {
        if (salto) salto = false;
        else if (ch === "\\") salto = true;
        else if (ch === '"') { inStringa = false; prima = ch; }
        continue;
      }
      if (/\s/.test(ch)) continue;
      const sopra = pila[pila.length - 1];
      if (ch === '"') { if (sopra) inStringa = true; }
      else if (ch === "{") {
        if (sopra && sopra.ch === "{" && prima !== ":") pila = [];   // la carta prima non era chiusa: la salto
        pila.push({ ch, i });
      } else if (ch === "[") pila.push({ ch, i });
      else if ((ch === "}" || ch === "]") && sopra) {
        pila.pop();
        const padre = pila[pila.length - 1];
        if (ch === "}" && sopra.ch === "{" && (!padre || padre.ch === "[")) {
          const o = oggettoDa(buf.slice(sopra.i, i + 1));
          if (o && ((o.fronte && o.retro) || (!padre && (o.capito || o.mazzo || o.carte)))) trovati.push(o);
        }
        if (!pila.length) { buf = buf.slice(i + 1); i = -1; }
      }
      prima = ch;
    }
    return trovati;
  };
}
function oggettoDa(t) {
  try { return JSON.parse(t); } catch { /* a volte ci sono a capo o formule scritte male */ }
  try { return JSON.parse(t.replace(/[\r\n\t]+/g, " ").replace(/\\(\\|["/bfnrtu])?/g, (m, c) => (c ? m : "\\\\"))); } catch { return null; }
}

/* ---------- Caricare un file grande (video, audio, PDF pesanti) ---------- */
async function caricaFile(blob, nome, { segnale, avanzamento = () => {}, attesa = () => {} } = {}) {
  const chiave = chiaveIA();
  const tipo = blob.type || "application/octet-stream";
  const r1 = await rete(`${API}/upload/v1beta/files`, {
    method: "POST", signal: segnale,
    headers: {
      "x-goog-api-key": chiave, "X-Goog-Upload-Protocol": "resumable", "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(blob.size), "X-Goog-Upload-Header-Content-Type": tipo,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ file: { displayName: String(nome || "file").slice(0, 100) } }),
  });
  if (!r1.ok) throw await erroreDa(r1);
  const indirizzo = r1.headers.get("x-goog-upload-url");
  if (!indirizzo) throw new ErroreIA("altro", "Google non mi ha dato dove caricare il file.");

  // XMLHttpRequest al posto di fetch: così posso mostrare la percentuale
  let file = await new Promise((ok, ko) => {
    const x = new XMLHttpRequest();
    x.open("POST", indirizzo);
    x.setRequestHeader("X-Goog-Upload-Offset", "0");
    x.setRequestHeader("X-Goog-Upload-Command", "upload, finalize");
    x.upload.onprogress = (e) => { if (e.lengthComputable) avanzamento(e.loaded / e.total); };
    x.onload = () => {
      if (x.status >= 200 && x.status < 300) { try { ok(JSON.parse(x.responseText).file); } catch { ko(new ErroreIA("altro", "Risposta strana da Google")); } }
      else ko(new ErroreIA(x.status === 429 ? "limite" : "altro", `Caricamento non riuscito (errore ${x.status})`));
    };
    x.onerror = () => ko(new ErroreIA("rete", "Il caricamento si è interrotto: controlla la connessione."));
    x.onabort = () => ko(new ErroreIA("annullato", "Annullato"));
    if (segnale) segnale.addEventListener("abort", () => x.abort(), { once: true });
    x.send(blob);
  });
  // Google deve "guardare" il file prima di poterlo usare
  for (let i = 0; file && file.state === "PROCESSING" && i < 200; i++) {
    attesa();
    await pausa(i < 5 ? 1000 : 4000, segnale);
    const r = await rete(`${API}/v1beta/${file.name}`, { headers: { "x-goog-api-key": chiave }, signal: segnale });
    if (!r.ok) throw await erroreDa(r);
    file = await r.json();
  }
  if (!file || file.state === "FAILED") throw new ErroreIA("richiesta", `Google non è riuscito a leggere «${nome}».`);
  return { fileUri: file.uri, mimeType: file.mimeType || tipo };
}
