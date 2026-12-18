/* app.js — Mette insieme tutto: passaggio tra le sezioni, finestre, avvisi, voce, impostazioni. */

function $(sel) { return document.querySelector(sel); }
// Trasforma il testo scritto dall'utente in testo sicuro da mettere nella pagina
function esc(t) {
  return String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
const ICONA_MIC = '<svg class="icona" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/></svg>';

/* ---------- Avvisi brevi in basso ---------- */
let tempoAvviso;
function avviso(testo, durata = 2600) {
  const a = $("#avviso");
  a.textContent = testo;
  a.classList.add("visibile");
  clearTimeout(tempoAvviso);
  tempoAvviso = setTimeout(() => a.classList.remove("visibile"), durata);
}
// Una piccola vibrazione del telefono (se si può)
function vibra(schema = 10) { try { if (navigator.vibrate) navigator.vibrate(schema); } catch { /* niente */ } }

/* ---------- La voce: dettare e leggere ad alta voce ---------- */
let ascoltoAttivo = null;
function detta(bottone, lingua = "it-IT", continuo = false) {
  const Riconosci = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Riconosci) { avviso("Qui il microfono non va: usa quello della tastiera", 3500); return Promise.resolve(""); }
  if (ascoltoAttivo) { ascoltoAttivo.stop(); return Promise.resolve(""); }   // secondo tocco = basta
  return new Promise((risolvi) => {
    const r = new Riconosci();
    r.lang = lingua; r.interimResults = false; r.continuous = continuo; r.maxAlternatives = 1;
    let testo = "";
    ascoltoAttivo = r;
    if (bottone) bottone.classList.add("ascolto");
    r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) testo += (testo ? " " : "") + e.results[i][0].transcript; };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") avviso("Chrome non ha il permesso del microfono", 3500);
      else if (e.error === "no-speech") avviso("Non ho sentito niente");
    };
    r.onend = () => { ascoltoAttivo = null; if (bottone) bottone.classList.remove("ascolto"); risolvi(testo.trim()); };
    try { r.start(); avviso(continuo ? "Ti ascolto… tocca di nuovo il microfono per finire" : "Ti ascolto…", 2000); }
    catch { ascoltoAttivo = null; if (bottone) bottone.classList.remove("ascolto"); risolvi(""); }
  });
}
function vocePer(codice) {
  const tag = (LINGUE[codice] || LINGUE.it).voce;
  const voci = window.speechSynthesis ? speechSynthesis.getVoices() : [];
  return voci.find((v) => v.lang.replace("_", "-") === tag) || voci.find((v) => v.lang.toLowerCase().startsWith(tag.slice(0, 2))) || null;
}
// Legge un testo; la promessa finisce quando ha finito di parlare
function parla(testo, lingua = "it", velocita = 1) {
  return new Promise((fatto) => {
    const stima = 900 + String(testo).length * 70 / velocita;
    if (!window.speechSynthesis || !testo) return setTimeout(fatto, window.speechSynthesis ? 0 : stima);
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(testo));
    u.lang = (LINGUE[lingua] || LINGUE.it).voce;
    const v = vocePer(lingua);
    if (v) u.voice = v;
    u.rate = velocita;
    let finito = false;
    const chiudi = () => { if (!finito) { finito = true; clearTimeout(scorta); fatto(); } };
    const scorta = setTimeout(chiudi, stima * 2 + 4000);   // se il telefono non avvisa la fine
    u.onend = chiudi; u.onerror = chiudi;
    setTimeout(() => speechSynthesis.speak(u), 60);
  });
}
if (window.speechSynthesis) speechSynthesis.getVoices();

/* ---------- Finestra per scrivere o confermare ----------
   Restituisce { valore: "ok" | "altro" | "elimina" | "togli" | "", corpo } */
function chiedi({ titolo, html = "", ok = "OK", rosso = false, altro = null, prima = null }) {
  return new Promise((risolvi) => {
    const f = $("#finestra");
    if (f.open) f.close("");
    $("#finestra-titolo").textContent = titolo;
    const corpo = $("#finestra-corpo");
    corpo.innerHTML = html;
    const bOk = $("#finestra-ok");
    bOk.textContent = ok;
    bOk.className = "bottone pieno" + (rosso ? " rosso" : "");
    const bAltro = $("#finestra-altro");
    bAltro.hidden = !altro;
    bAltro.textContent = altro || "";
    f.returnValue = "";
    if (prima) prima(corpo);
    f.addEventListener("close", () => risolvi({ valore: f.returnValue, corpo }), { once: true });
    // la tastiera si apre subito solo se c'è un campo vuoto da scrivere; altrimenti il fuoco va sul titolo
    const primo = corpo.querySelector("input:not([type=radio]):not([type=checkbox]):not([type=date]), textarea");
    const scrivi = primo && !primo.value && !primo.classList.contains("chiave");
    $("#finestra-titolo").toggleAttribute("autofocus", !scrivi);
    if (primo) primo.toggleAttribute("autofocus", scrivi);
    f.showModal();
  });
}

function preparaFinestra() {
  const f = $("#finestra");
  // Invio in un campo di una riga = OK (non "Annulla", che viene prima nella pagina)
  $("#finestra-modulo").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.tagName === "INPUT" && e.target.type !== "checkbox" && e.target.type !== "radio") {
      e.preventDefault();
      $("#finestra-modulo").requestSubmit($("#finestra-ok"));
    }
  });
  // toccare fuori dalla finestra la chiude
  f.addEventListener("click", (e) => { if (e.target === f) f.close(""); });
}

/* ---------- Le sezioni ---------- */
let vistaAttuale = "ripassa";
const SEZIONE_MENSOLA = { ripassa: "ripassa", mazzi: "mazzi", mazzo: "mazzi", progressi: "progressi", fine: "allenati", crea: "crea", allenati: "allenati", gioco: "allenati" };

function mostra(nome, dati) {
  if (nome === "studio" && !S) nome = "ripassa";        // tornando indietro a un ripasso già chiuso
  if (nome === "gioco" && !G) nome = "allenati";
  if (nome === "mazzo" && !mazzo(dati)) nome = "mazzi";
  if (nome !== "studio" && S) { S = null; fermaOrologio(); }   // uscire dal ripasso lo interrompe (le risposte date restano)
  if (nome !== "gioco" && G) fermaGioco();
  vistaAttuale = nome;
  document.querySelectorAll(".vista").forEach((v) => { v.hidden = v.id !== "v-" + nome; });
  const v = $("#v-" + nome);
  v.classList.remove("entra"); void v.offsetWidth; v.classList.add("entra");
  document.body.dataset.vista = nome;
  $("#titolo").textContent = v.dataset.titolo || "Flashcard";
  document.querySelectorAll(".mensola button").forEach((b) => b.classList.toggle("attivo", b.dataset.vai === SEZIONE_MENSOLA[nome]));

  if (nome === "ripassa") disegnaRipassa();
  else if (nome === "mazzi") disegnaMazzi();
  else if (nome === "mazzo") { $("#cerca-carte").value = ""; disegnaMazzo(dati); }
  else if (nome === "progressi") disegnaProgressi();
  else if (nome === "crea") disegnaCrea();
  else if (nome === "allenati") disegnaAllenati();
  else if (nome === "gioco") disegnaGioco();
  else if (nome === "impostazioni") { $("#nuove-al-giorno").value = D.impostazioni.nuoveAlGiorno; disegnaCervello(); }
  else if (nome === "studio") mostraCarta();
  aggiornaBollino();
  window.scrollTo(0, 0);
}

function vai(nome, { sostituisci = false, dati = null } = {}) {
  if (nome === vistaAttuale && nome !== "mazzo" && !sostituisci) return mostra(nome, dati);
  history[sostituisci ? "replaceState" : "pushState"]({ vista: nome, dati }, "");
  mostra(nome, dati);
}

function aggiornaBollino() {
  const n = D.mazzi.length ? daRipassare(null).quante : 0;
  const b = $("#bollino");
  b.hidden = !n;
  b.textContent = n > 99 ? "99+" : n;
  const bc = $("#bollino-crea");
  bc.hidden = !(C.stato === "anteprima" || C.stato === "lavoro");
  bc.classList.toggle("pulsa", C.stato === "lavoro");
}

/* ---------- Impostazioni ---------- */
function disegnaCervello() {
  const k = chiaveIA();
  const info = infoModelli();
  $("#cervello").innerHTML = k
    ? `<p><span class="spia accesa"></span> Collegato · chiave <span class="mono">${esc(chiaveCorta(k))}</span></p>
       <p class="tenue piccolo">Uso ${esc(nomeModello(info.principale))}${info.leggero && info.leggero !== info.principale ? `, e ${esc(nomeModello(info.leggero))} quando è occupato` : ""}.</p>
       <div class="fila"><button class="bottone" id="cambia-chiave">Cambia chiave</button><button class="bottone rosso" id="togli-chiave">Scollega</button></div>`
    : `<p><span class="spia"></span> Non collegato</p>
       <p class="tenue piccolo">Serve per creare le carte da foto, PDF, libri, video e link. È gratis.</p>
       <button class="bottone pieno" id="cambia-chiave">Collega il cervello</button>`;
}
function preparaImpostazioni() {
  $("#apri-impostazioni").addEventListener("click", () => vai("impostazioni"));

  $("#nuove-al-giorno").addEventListener("change", (e) => {
    const n = Math.round(Number(e.target.value));
    if (n >= 1 && n <= 200) { D.impostazioni.nuoveAlGiorno = n; salva(); avviso(`Fino a ${n} carte nuove al giorno`); }
    else { e.target.value = D.impostazioni.nuoveAlGiorno; avviso("Scegli un numero tra 1 e 200"); }
  });

  $("#cervello").addEventListener("click", async (e) => {
    if (e.target.closest("#cambia-chiave")) chiediChiave();
    else if (e.target.closest("#togli-chiave")) {
      const r = await chiedi({ titolo: "Scollegare il cervello?", ok: "Scollega", rosso: true, html: "<p>Tolgo la chiave da questo telefono. Le carte restano tutte; per crearne di nuove da documenti dovrai ricollegarlo.</p>" });
      if (r.valore === "ok") { togliChiaveIA(); disegnaCervello(); avviso("Scollegato"); }
    }
  });

  $("#salva-copia").addEventListener("click", () => {
    const blob = new Blob([testoCopia()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `flashcard-copia-${oggi()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    avviso("Copia salvata nei Download");
  });

  $("#ripristina-copia").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    let testo;
    try { testo = await file.text(); sistema(JSON.parse(testo)); }
    catch { avviso("Questo file non è una copia di Flashcard"); return; }
    const r = await chiedi({
      titolo: "Ripristinare la copia?", ok: "Ripristina", rosso: true,
      html: "<p>Mazzi, carte e progressi di adesso verranno sostituiti da quelli della copia.</p>",
    });
    if (r.valore !== "ok") return;
    ripristina(testo);
    avviso("Copia ripristinata");
    vai("ripassa", { sostituisci: true });
  });

  $("#cancella-tutto").addEventListener("click", async () => {
    const r1 = await chiedi({ titolo: "Cancellare tutto?", ok: "Sì, cancella", rosso: true,
      html: "<p>Spariranno tutti i mazzi, le carte, la serie e i progressi. Se non hai una copia, non si possono recuperare.</p>" });
    if (r1.valore !== "ok") return;
    const r2 = await chiedi({ titolo: "Sei proprio sicuro?", ok: "Cancella per sempre", rosso: true,
      html: "<p>Ultima conferma: dopo non si torna indietro.</p>" });
    if (r2.valore !== "ok") return;
    cancellaTutto();
    C = nuovoCrea(); buttaBozza();
    avviso("Tutto cancellato");
    vai("ripassa", { sostituisci: true });
  });
}

/* ---------- Avvio ---------- */
async function avvia() {
  preparaFinestra();
  preparaMazzi();
  preparaStudio();
  preparaAllenati();
  preparaCrea();
  preparaImpostazioni();

  // tutti i bottoni con data-vai (mensola, "Torna ai mazzi"...) e data-studia
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (b.dataset.vai) vai(b.dataset.vai);
    else if (b.dataset.studia !== undefined) {
      const id = b.dataset.studia || null;
      iniziaStudio(b.dataset.anticipo === "1" ? sessioneInAnticipo(id) : sessioneDiOggi(id));
    }
  });
  window.addEventListener("popstate", (e) => {
    if (document.querySelector("dialog[open]")) $("#finestra").close("");
    mostra(e.state ? e.state.vista : "ripassa", e.state ? e.state.dati : null);
  });
  // tornando sull'app il giorno dopo, i numeri si aggiornano
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !["studio", "gioco", "crea", "fine"].includes(vistaAttuale) && !document.querySelector("dialog[open]"))
      mostra(vistaAttuale, history.state && history.state.dati);
  });

  salva();   // la prima volta salva il mazzo di esempio
  const condiviso = await riceviCondivisi();
  history.replaceState({ vista: "ripassa" }, "");
  mostra("ripassa");
  if (condiviso) vai("crea");

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}

avvia();
