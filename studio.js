/* studio.js — Il ripasso: la carta si gira toccandola, poi si risponde con i tre tasti
   oppure trascinandola: verso destra = facile, verso sinistra = difficile. */

let S = null;           // la sessione in corso
let occupato = false;   // mentre una carta esce, i tocchi vengono ignorati

function iniziaStudio(idMazzo, inAnticipo) {
  S = creaSessione(idMazzo || null, inAnticipo);
  if (!S.totale) { S = null; avviso("Niente da ripassare qui oggi"); return; }
  vai("studio");
}

function cartaAttuale() { return S && S.coda.length ? carta(S.coda[0]) : null; }

function mostraCarta() {
  if (!S) return;
  let c = cartaAttuale();
  while (S.coda.length && !c) { S.coda.shift(); c = cartaAttuale(); }   // carta eliminata nel frattempo
  if (!c) return fine();

  const el = $("#carta");
  el.classList.remove("girata", "esce-destra", "esce-sinistra", "esce-su", "arriva");
  el.style.transform = "";
  $("#fronte").textContent = c.fronte;
  $("#retro").textContent = c.retro;
  $("#ricorda-fronte").textContent = c.fronte;
  el.setAttribute("aria-label", "Domanda: " + c.fronte + ". Tocca per vedere la risposta.");
  void el.offsetWidth;            // fa ripartire l'animazione d'entrata
  el.classList.add("arriva");

  $("#voti").hidden = true;
  $("#suggerimento").hidden = false;
  $("#suggerimento").textContent = c.ripetizioni ? "Ti ricordi la risposta? Tocca la carta per girarla" : "Carta nuova! Tocca per vedere la risposta";

  const giaSbagliata = S.sbagliate.has(c.id);
  $("#dopo-1").textContent = "torna tra poco";
  $("#dopo-2").textContent = giaSbagliata ? "domani" : quando(nuovoIntervallo(c, 2));
  $("#dopo-3").textContent = giaSbagliata ? "domani" : quando(nuovoIntervallo(c, 3));

  const pct = S.totale ? Math.round((S.fatte / S.totale) * 100) : 0;
  $("#barra-studio").style.width = pct + "%";
  $(".avanzamento").setAttribute("aria-valuenow", pct);
  $("#conta-studio").textContent = `${S.fatte}/${S.totale}`;
}

function gira() {
  if (occupato || !cartaAttuale()) return;
  const el = $("#carta");
  const girata = el.classList.toggle("girata");
  const c = cartaAttuale();
  el.setAttribute("aria-label", girata ? "Risposta: " + c.retro : "Domanda: " + c.fronte);
  if (girata) {
    $("#voti").hidden = false;
    $("#suggerimento").hidden = true;
  }
}

function vota(voto) {
  if (occupato || !$("#carta").classList.contains("girata")) return;
  const c = cartaAttuale();
  if (!c) return;
  occupato = true;
  const el = $("#carta");
  el.style.transform = "";
  el.classList.add(voto === 3 ? "esce-destra" : voto === 1 ? "esce-sinistra" : "esce-su");
  if (navigator.vibrate) navigator.vibrate(voto === 1 ? [12, 40, 12] : 10);
  setTimeout(() => {
    rispondi(S, c, voto);
    occupato = false;
    mostraCarta();
  }, 260);
}

function fine() {
  const v = S.voti;
  const s = serie();
  const rimaste = daRipassare(null).quante;
  S = null;
  history.replaceState({ vista: "fine" }, "");
  mostra("fine");
  $("#fine-contenuto").innerHTML = `
    <div class="riquadro centro festa">
      <h2 class="gesso grande-titolo">Ripasso finito!</h2>
      <div class="tre-conti">
        <div class="conto-voto facile"><b>${v[3]}</b><small>facili</small></div>
        <div class="conto-voto cosi"><b>${v[2]}</b><small>così così</small></div>
        <div class="conto-voto difficile"><b>${v[1]}</b><small>difficili</small></div>
      </div>
      <div class="striscia-serie accesa">${ICONA_FIAMMA}
        <div><b class="gesso">${s.corrente} ${s.corrente === 1 ? "giorno" : "giorni"} di fila</b>
        <small>${s.corrente >= s.record && s.corrente > 1 ? "È il tuo record!" : `Il tuo record: ${s.record}`}</small></div>
      </div>
      ${v[1] ? `<p class="tenue">Le carte difficili le rivedi domani.</p>` : ""}
      ${rimaste ? `<button class="bottone pieno" data-vai="ripassa">Ci sono altre ${rimaste} carte da ripassare</button>` : ""}
      <button class="bottone ${rimaste ? "" : "pieno"}" data-vai="progressi">Guarda i progressi</button>
    </div>`;
  const cancellino = $(".cancellino");
  cancellino.classList.remove("passa"); void cancellino.offsetWidth; cancellino.classList.add("passa");
}

/* ---------- Trascinare la carta ---------- */
function preparaTrascinamento() {
  const el = $("#carta");
  let inizio = null, dx = 0, trascinata = false;
  const sx = $(".etichetta-swipe.sinistra"), dx_ = $(".etichetta-swipe.destra");

  el.addEventListener("pointerdown", (e) => {
    if (occupato || !el.classList.contains("girata")) return;
    inizio = { x: e.clientX, y: e.clientY }; dx = 0; trascinata = false;
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener("pointermove", (e) => {
    if (!inizio) return;
    dx = e.clientX - inizio.x;
    if (!trascinata && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(e.clientY - inizio.y)) { trascinata = true; el.classList.add("trascina"); }
    if (!trascinata) return;
    el.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
    sx.style.opacity = Math.min(1, Math.max(0, -dx / 90));
    dx_.style.opacity = Math.min(1, Math.max(0, dx / 90));
  });
  const lascia = () => {
    if (!inizio) return;
    inizio = null;
    el.classList.remove("trascina");
    sx.style.opacity = dx_.style.opacity = 0;
    if (trascinata && Math.abs(dx) > 90) vota(dx > 0 ? 3 : 1);
    else el.style.transform = "";
  };
  el.addEventListener("pointerup", lascia);
  el.addEventListener("pointercancel", lascia);
  el.addEventListener("click", (e) => {
    if (trascinata) { trascinata = false; e.preventDefault(); return; }
    gira();
  });
}

function preparaStudio() {
  preparaTrascinamento();
  $("#voti").addEventListener("click", (e) => {
    const b = e.target.closest("[data-voto]");
    if (b) vota(Number(b.dataset.voto));
  });
  $("#chiudi-studio").addEventListener("click", () => { S = null; vai("ripassa", { sostituisci: true }); });
  // Dal computer: spazio per girare, 1 2 3 per rispondere
  document.addEventListener("keydown", (e) => {
    if (vistaAttuale !== "studio" || document.querySelector("dialog[open]")) return;
    if (e.key === " " || e.key === "Enter") {
      if (e.target.closest("button")) return;   // un tasto selezionato si preme da solo
      e.preventDefault(); gira();
    }
    else if (["1", "2", "3"].includes(e.key)) vota(Number(e.key));
  });
}
