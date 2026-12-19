/* studio.js — Il ripasso a carte: la carta si gira toccandola, poi si risponde con i tre tasti
   oppure trascinandola: verso destra = facile, verso sinistra = difficile.
   Serve per il ripasso di oggi, per l'allenamento libero e per lo speedrun (tutto il mazzo, a tempo). */

let S = null;           // la sessione in corso
let occupato = false;   // mentre una carta esce, i tocchi vengono ignorati
let orologio = null;    // il cronometro dello speedrun

// Le due facce di una carta, con la lingua di ciascuna ("al contrario" = si parte dalla risposta)
function facce(c, contrario = false) {
  const m = mazzo(c.mazzo);
  const l = (m && m.lingue) || { fronte: "it", retro: "it" };
  return contrario ? { d: c.retro, r: c.fronte, ld: l.retro, lr: l.fronte } : { d: c.fronte, r: c.retro, ld: l.fronte, lr: l.retro };
}

function iniziaStudio(sessione) {
  if (!sessione || !sessione.totale) { avviso("Niente da ripassare qui oggi"); return; }
  S = sessione;
  vai("studio");
}

function cartaAttuale() { return S && S.coda.length ? carta(S.coda[0]) : null; }

const NOMI_MODO = { oggi: "Ripasso di oggi", anticipo: "Ripasso in anticipo", libero: "Allenamento", speedrun: "Speedrun" };

function mostraCarta() {
  if (!S) return;
  let c = cartaAttuale();
  while (S.coda.length && !c) { S.coda.shift(); c = cartaAttuale(); }   // carta eliminata nel frattempo
  if (!c) return fine();

  const f = facce(c, S.contrario);
  const el = $("#carta");
  el.classList.remove("girata", "esce-destra", "esce-sinistra", "esce-su", "arriva");
  el.style.transform = "";
  $("#fronte").textContent = f.d;
  $("#retro").textContent = f.r;
  $("#fronte").classList.toggle("lungo", f.d.length > 110);   // testi lunghi: scritta più piccola
  $("#retro").classList.toggle("lungo", f.r.length > 110);
  el.classList.toggle("alta", Math.max(f.d.length, f.r.length) > 180);
  $("#ricorda-fronte").textContent = f.d;
  $("#nota-carta").textContent = c.nota || "";
  $("#nota-carta").hidden = !c.nota || S.contrario;
  $("#argomento-carta").textContent = c.argomento || "";
  $("#argomento-carta").hidden = !c.argomento;
  $("#lato-fronte").textContent = S.contrario ? "Risposta → domanda" : "Domanda";
  el.setAttribute("aria-label", "Domanda: " + f.d + ". Tocca per vedere la risposta.");
  void el.offsetWidth;            // fa ripartire l'animazione d'entrata
  el.classList.add("arriva");

  $("#voti").hidden = true;
  $("#suggerimento").hidden = false;
  $("#suggerimento").textContent = c.ripetizioni ? "Ti ricordi la risposta? Tocca la carta per girarla" : "Carta nuova! Tocca per vedere la risposta";

  const dovuta = S.dovute.has(c.id);
  const giaSbagliata = S.sbagliate.has(c.id);
  $("#dopo-1").textContent = "torna tra poco";
  $("#dopo-2").textContent = !dovuta ? (S.modo === "speedrun" ? "torna dopo" : "allenamento") : giaSbagliata ? "domani" : quando(nuovoIntervallo(c, 2));
  $("#dopo-3").textContent = !dovuta ? "via" : giaSbagliata ? "domani" : quando(nuovoIntervallo(c, 3));

  const pct = S.totale ? Math.round((S.fatte / S.totale) * 100) : 0;
  $("#barra-studio").style.width = pct + "%";
  $(".studio .avanzamento").setAttribute("aria-valuenow", pct);
  $("#conta-studio").textContent = S.modo === "speedrun" ? `${new Set(S.coda).size} rimaste` : `${S.fatte}/${S.totale}`;
  $("#modo-studio").textContent = [NOMI_MODO[S.modo], S.titolo, S.contrario ? "al contrario" : ""].filter(Boolean).join(" · ");
  $("#tempo-studio").hidden = S.modo !== "speedrun";
  if (S.modo === "speedrun" && !orologio) {
    const batti = () => { if (S && S.modo === "speedrun") $("#tempo-studio").textContent = tempo(Date.now() - S.inizio); else fermaOrologio(); };
    batti();
    orologio = setInterval(batti, 1000);
  }
}
function fermaOrologio() { clearInterval(orologio); orologio = null; }

function gira() {
  if (occupato || !cartaAttuale()) return;
  const el = $("#carta");
  const girata = el.classList.toggle("girata");
  const f = facce(cartaAttuale(), S.contrario);
  el.setAttribute("aria-label", girata ? "Risposta: " + f.r : "Domanda: " + f.d);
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
  speechSynthesis && speechSynthesis.cancel && speechSynthesis.cancel();
  const el = $("#carta");
  el.style.transform = "";
  el.classList.add(voto === 3 ? "esce-destra" : voto === 1 ? "esce-sinistra" : "esce-su");
  vibra(voto === 1 ? [12, 40, 12] : 10);
  setTimeout(() => {
    rispondi(S, c, voto);
    occupato = false;
    mostraCarta();
  }, 260);
}

// Legge ad alta voce il lato che si vede
function parlaCarta() {
  const c = cartaAttuale();
  if (!c) return;
  const f = facce(c, S.contrario);
  const girata = $("#carta").classList.contains("girata");
  parla(girata ? f.r : f.d, girata ? f.lr : f.ld);
}

function fine() {
  fermaOrologio();
  const s0 = S;
  const v = s0.voti;
  const s = serie();
  const rimaste = daRipassare(null).quante;
  S = null;
  history.replaceState({ vista: "fine" }, "");
  mostra("fine");
  let titolo = "Ripasso finito!", extra = "";
  if (s0.modo === "speedrun") {
    const ms = Date.now() - s0.inizio;
    const rec = nuovoRecord(s0.chiave, ms, true);
    titolo = "Speedrun finito!";
    extra = `<p class="tempo-grande gesso">${tempo(ms)}</p>
      <p class="tenue">${carteParola(s0.totale)} ${s0.totale === 1 ? "imparata" : "imparate"} in una volta.
      ${rec.battuto ? "<b class='giallo'>Nuovo record!</b>" : rec.primo ? "È il tuo primo record su questo mazzo." : `Il record è ${tempo(rec.prima)}.`}</p>`;
  } else if (s0.modo === "libero") titolo = "Allenamento finito!";
  $("#fine-contenuto").innerHTML = `
    <div class="riquadro centro festa">
      <h2 class="gesso grande-titolo">${titolo}</h2>
      ${extra}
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
      <button class="bottone ${rimaste ? "" : "pieno"}" data-vai="${s0.modo === "oggi" || s0.modo === "anticipo" ? "progressi" : "allenati"}">${s0.modo === "oggi" || s0.modo === "anticipo" ? "Guarda i progressi" : "Allenati in un altro modo"}</button>
    </div>`;
  passaCancellino();
}

function passaCancellino() {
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
  $("#parla-carta").addEventListener("click", parlaCarta);
  $("#chiudi-studio").addEventListener("click", () => {
    const eraAllenamento = S && (S.modo === "libero" || S.modo === "speedrun");
    S = null; fermaOrologio();
    vai(eraAllenamento ? "allenati" : "ripassa", { sostituisci: true });
  });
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
