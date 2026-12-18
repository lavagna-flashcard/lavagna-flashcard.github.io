/* gemini.js — Il "cervello": parla con Gemini di Google per leggere i documenti e scrivere le carte.
   Serve una chiave gratuita (aistudio.google.com/apikey). La chiave resta SOLO su questo telefono:
   non finisce nella copia di sicurezza e sullo schermo se ne vede solo un pezzetto.
   Se un modello non c'è più o le richieste gratuite finiscono, provo da solo il modello successivo. */

const CHIAVE_IA = "flashcard.chiave";
const MODELLI_IA = "flashcard.modelli";
const API = "https://generativelanguage.googleapis.com";
// In ordine di preferenza: veloci e gratuiti. "-latest" segue da solo l'ultima versione di Google.
const PREFERITI = ["gemini-flash-latest", "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3-flash-preview", "gemini-2.5-flash"];
const LEGGERI = ["gemini-flash-lite-latest", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-2.5-flash-lite"];
const INLINE_MASSIMO = 14e6;   // oltre questi byte (in tutto) i file si caricano a parte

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
  if (r.status === 429) return new ErroreIA("limite", "Per adesso hai finito le richieste gratuite di Google. Riprova tra un minuto; se non basta, domani.");
  if (r.status === 404) return new ErroreIA("modello", msg || "Modello non trovato");
  if (r.status === 413) return new ErroreIA("grande", "Il file è troppo grande per Google.");
  if (r.status === 400 && /location is not supported|user location/i.test(tutto)) return new ErroreIA("chiave", "Google dice che il servizio gratuito non è disponibile dove ti trovi.");
  if (r.status === 400) return new ErroreIA("richiesta", msg || "Richiesta non valida");
  if (r.status >= 500) return new ErroreIA("server", "Il cervello di Google è sovraccarico. Riprova tra poco.");
  return new ErroreIA("altro", msg || `Errore ${r.status}`);
}

/* ---------- La chiave e i modelli ---------- */
async function elencoModelli(chiave) {
  const nomi = [];
  let pagina = "";
  for (let i = 0; i < 5; i++) {
    const r = await rete(`${API}/v1beta/models?pageSize=200${pagina ? "&pageToken=" + encodeURIComponent(pagina) : ""}`, { headers: { "x-goog-api-key": chiave } });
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
  const principale = PREFERITI.find((n) => nomi.includes(n)) || veloci[0] || nomi.filter(adatto).sort(perVersione)[0] || null;
  const leggero = LEGGERI.find((n) => nomi.includes(n)) || leggeri[0] || null;
  // una riserva in più: un altro modello veloce, nel caso il primo dia problemi
  const riserva = PREFERITI.concat(veloci).find((n) => nomi.includes(n) && n !== principale) || null;
  return { principale, riserva, leggero };
}

// Controlla la chiave e sceglie i modelli migliori disponibili
async function collegaChiave(chiave) {
  chiave = String(chiave || "").trim().replace(/\s+/g, "").replace(/^["']|["']$/g, "");
  if (!/^[\w-]{20,}$/.test(chiave)) throw new ErroreIA("chiave", "Questa non sembra una chiave: di solito comincia con «AIza» ed è lunga circa 39 caratteri.");
  const scelti = scegliModelli(await elencoModelli(chiave));
  if (!scelti.principale) throw new ErroreIA("modello", "Con questa chiave non trovo un modello Gemini adatto.");
  localStorage.setItem(CHIAVE_IA, chiave);
  salvaInfoModelli({ ...scelti, aggiornato: Date.now(), livelli: {} });
  return scelti;
}

/* ---------- La domanda vera e propria ----------
   Restituisce { dati, modello }: "dati" è l'oggetto JSON scritto dal cervello. */
async function chiamaGemini({ parti, sistema, schema = null, strumenti = null, extra = {}, segnale, fase = () => {} }) {
  const chiave = chiaveIA();
  if (!chiave) throw new ErroreIA("chiave", "Prima collega il cervello: serve la chiave gratuita di Google.");
  let info = infoModelli();
  // una volta a settimana ricontrollo quali modelli ci sono (Google li cambia spesso)
  if (!info.principale || Date.now() - (info.aggiornato || 0) > 7 * 864e5) {
    try { info = { ...info, ...scegliModelli(await elencoModelli(chiave)), aggiornato: Date.now() }; salvaInfoModelli(info); }
    catch (e) { if (e.tipo === "chiave" || !info.principale) throw e; }
  }
  const modelli = [info.principale, info.riserva, info.leggero].filter((m, i, a) => m && a.indexOf(m) === i);
  let ultimo = null;
  for (let i = 0; i < modelli.length; i++) {
    const modello = modelli[i];
    // tempo massimo per ogni modello: se Google si "incanta", passo al successivo (più veloce)
    const ultimoModello = i === modelli.length - 1;
    const tempo = ultimoModello ? 150e3 : 70e3;
    const mio = new AbortController();
    let scaduto = false;
    const timer = setTimeout(() => { scaduto = true; mio.abort(); }, tempo);
    const passa = () => mio.abort();
    if (segnale) { if (segnale.aborted) mio.abort(); else segnale.addEventListener("abort", passa, { once: true }); }
    try {
      return await conModello(modello, chiave, { parti, sistema, schema, strumenti, extra, segnale: mio.signal });
    } catch (e) {
      if (e.tipo === "annullato" && scaduto) e = new ErroreIA("lento", "Google ci sta mettendo troppo. Riprova tra poco, oppure con meno pagine o meno carte.");
      ultimo = e;
      if (!["limite", "modello", "server", "lento"].includes(e.tipo)) throw e;
      if (e.tipo === "limite") fase("Limite raggiunto: provo con un altro modello di Google…");
      if (e.tipo === "lento") fase("Google è lento: provo con un modello più veloce…");
    } finally {
      clearTimeout(timer);
      if (segnale) segnale.removeEventListener("abort", passa);
    }
  }
  throw ultimo;
}

// Prova un modello: se Google rifiuta qualche opzione (le API cambiano), riprova con una richiesta più semplice.
// Il livello che funziona viene ricordato, così la volta dopo non spreco richieste.
async function conModello(modello, chiave, { parti, sistema, schema, strumenti, extra, segnale }) {
  const info = infoModelli();
  const livelli = info.livelli || {};
  for (let livello = livelli[modello] || 0; livello < 4; livello++) {
    const config = { temperature: 0.4, maxOutputTokens: 32768 };
    if (schema && livello <= 1) { config.responseMimeType = "application/json"; config.responseSchema = schema; }
    else if (schema && livello === 2) config.responseMimeType = "application/json";
    if (livello === 0) Object.assign(config, extra);
    // livello 1: modelli che non conoscono "thinkingLevel" (es. 2.5) → spengo il "ragionamento" lungo
    else if (livello === 1 && extra.thinkingConfig) config.thinkingConfig = { thinkingBudget: /pro/.test(modello) ? 128 : 0 };
    const corpo = { contents: [{ role: "user", parts: parti }], generationConfig: config };
    if (sistema) corpo.systemInstruction = { parts: [{ text: sistema }] };
    if (strumenti) corpo.tools = strumenti;
    const invia = () => rete(`${API}/v1beta/models/${encodeURIComponent(modello)}:generateContent`, {
      method: "POST", signal: segnale,
      headers: { "x-goog-api-key": chiave, "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    });
    let r = await invia();
    if (r.status >= 500) { await pausa(3000, segnale); r = await invia(); }   // un secondo tentativo
    if (!r.ok) {
      const e = await erroreDa(r);
      // un'opzione non accettata? provo il livello più semplice (ma non per errori sui file o sui link)
      if (e.tipo === "richiesta" && livello < 3 && !/file|uri|youtube|video|url|mime|document|pdf|image/i.test(e.message)) continue;
      if (e.tipo === "richiesta") throw new ErroreIA("richiesta", "Google non riesce a leggere uno dei materiali. Se è un file particolare, prova a salvarlo come PDF. (" + e.message.slice(0, 160) + ")");
      throw e;
    }
    const j = await r.json();
    if (livelli[modello] !== livello) { livelli[modello] = livello; salvaInfoModelli({ ...infoModelli(), livelli }); }
    return { dati: leggiRisposta(j), modello };
  }
  throw new ErroreIA("richiesta", "Google non accetta la richiesta.");
}

function leggiRisposta(j) {
  const c = j && j.candidates && j.candidates[0];
  if (!c) {
    const b = j && j.promptFeedback && j.promptFeedback.blockReason;
    throw new ErroreIA("bloccato", b ? "Google ha rifiutato questo contenuto." : "Google non ha risposto niente. Riprova.");
  }
  const t = ((c.content && c.content.parts) || []).filter((p) => p.text && !p.thought).map((p) => p.text).join("");
  if (!t.trim()) {
    if (["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII"].includes(c.finishReason)) throw new ErroreIA("bloccato", "Google ha rifiutato questo contenuto.");
    if (c.finishReason === "RECITATION") throw new ErroreIA("bloccato", "Google non vuole ricopiare questo testo (diritti d'autore). Scegli meno pagine o chiedi carte con parole tue.");
    throw new ErroreIA("vuoto", "Google non ha scritto niente. Riprova.");
  }
  return jsonDa(t);
}

function jsonDa(t) {
  t = t.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  const i = t.indexOf("{");
  if (i > 0) t = t.slice(i);
  try { return JSON.parse(t); } catch { /* forse è incompleto */ }
  try { return JSON.parse(riparaJson(t)); } catch { /* proprio rotto */ }
  throw new ErroreIA("formato", "La risposta di Google era incompleta. Riprova, magari chiedendo meno carte.");
}

// Se la risposta si è interrotta a metà, la taglio all'ultima carta completa e chiudo le parentesi
function riparaJson(t) {
  const pila = [];
  let inStringa = false, salto = false, buono = -1, pilaBuona = [];
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (inStringa) {
      if (salto) salto = false;
      else if (ch === "\\") salto = true;
      else if (ch === '"') inStringa = false;
      continue;
    }
    if (ch === '"') inStringa = true;
    else if (ch === "{" || ch === "[") pila.push(ch === "{" ? "}" : "]");
    else if (ch === "}" || ch === "]") { pila.pop(); buono = i; pilaBuona = pila.slice(); }
  }
  if (buono < 0) throw new Error("niente da riparare");
  return t.slice(0, buono + 1) + pilaBuona.reverse().join("");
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
    await pausa(i < 5 ? 2000 : 4000, segnale);
    const r = await rete(`${API}/v1beta/${file.name}`, { headers: { "x-goog-api-key": chiave }, signal: segnale });
    if (!r.ok) throw await erroreDa(r);
    file = await r.json();
  }
  if (!file || file.state === "FAILED") throw new ErroreIA("richiesta", `Google non è riuscito a leggere «${nome}».`);
  return { fileUri: file.uri, mimeType: file.mimeType || tipo };
}
