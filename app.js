/* app.js — Mette insieme tutto: passaggio tra le sezioni, finestre, avvisi, impostazioni. */

function $(sel) { return document.querySelector(sel); }
// Trasforma il testo scritto dall'utente in testo sicuro da mettere nella pagina
function esc(t) {
  return String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* ---------- Avvisi brevi in basso ---------- */
let tempoAvviso;
function avviso(testo) {
  const a = $("#avviso");
  a.textContent = testo;
  a.classList.add("visibile");
  clearTimeout(tempoAvviso);
  tempoAvviso = setTimeout(() => a.classList.remove("visibile"), 2600);
}

/* ---------- Finestra per scrivere o confermare ----------
   Restituisce { valore: "ok" | "altro" | "elimina" | "", corpo } */
function chiedi({ titolo, html = "", ok = "OK", rosso = false, altro = null, prima = null }) {
  return new Promise((risolvi) => {
    const f = $("#finestra");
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
    const primo = corpo.querySelector("input:not([type=radio]), textarea");
    const scrivi = primo && !primo.value;
    $("#finestra-titolo").toggleAttribute("autofocus", !scrivi);
    if (primo) primo.toggleAttribute("autofocus", scrivi);
    f.showModal();
  });
}

function preparaFinestra() {
  const f = $("#finestra");
  // Invio in un campo di una riga = OK (non "Annulla", che viene prima nella pagina)
  $("#finestra-modulo").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.tagName === "INPUT") {
      e.preventDefault();
      $("#finestra-modulo").requestSubmit($("#finestra-ok"));
    }
  });
  // toccare fuori dalla finestra la chiude
  f.addEventListener("click", (e) => { if (e.target === f) f.close(""); });
}

/* ---------- Le sezioni ---------- */
let vistaAttuale = "ripassa";
const SEZIONE_MENSOLA = { ripassa: "ripassa", mazzi: "mazzi", mazzo: "mazzi", progressi: "progressi", fine: "ripassa" };

function mostra(nome, dati) {
  if (nome === "studio" && !S) nome = "ripassa";        // tornando indietro a un ripasso già chiuso
  if (nome === "mazzo" && !mazzo(dati)) nome = "mazzi";
  if (nome !== "studio" && S) S = null;                // uscire dal ripasso lo interrompe (le risposte date restano)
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
  else if (nome === "impostazioni") $("#nuove-al-giorno").value = D.impostazioni.nuoveAlGiorno;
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
}

/* ---------- Impostazioni ---------- */
function preparaImpostazioni() {
  $("#apri-impostazioni").addEventListener("click", () => vai("impostazioni"));

  $("#nuove-al-giorno").addEventListener("change", (e) => {
    const n = Math.round(Number(e.target.value));
    if (n >= 1 && n <= 200) { D.impostazioni.nuoveAlGiorno = n; salva(); avviso(`Fino a ${n} carte nuove al giorno`); }
    else { e.target.value = D.impostazioni.nuoveAlGiorno; avviso("Scegli un numero tra 1 e 200"); }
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
    avviso("Tutto cancellato");
    vai("ripassa", { sostituisci: true });
  });
}

/* ---------- Avvio ---------- */
function avvia() {
  preparaFinestra();
  preparaMazzi();
  preparaStudio();
  preparaImpostazioni();

  // tutti i bottoni con data-vai (mensola, "Torna ai mazzi"...) e data-studia
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (b.dataset.vai) vai(b.dataset.vai);
    else if (b.dataset.studia !== undefined) iniziaStudio(b.dataset.studia, b.dataset.anticipo === "1");
  });
  window.addEventListener("popstate", (e) => {
    if (document.querySelector("dialog[open]")) $("#finestra").close("");
    mostra(e.state ? e.state.vista : "ripassa", e.state ? e.state.dati : null);
  });
  // tornando sull'app il giorno dopo, i numeri si aggiornano
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && vistaAttuale !== "studio") mostra(vistaAttuale, history.state && history.state.dati);
  });

  salva();   // la prima volta salva il mazzo di esempio
  history.replaceState({ vista: "ripassa" }, "");
  mostra("ripassa");

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}

avvia();
