/* progressi.js — La serie di giorni di fila, il calendario, il grafico "quanto ricordi davvero"
   e lo stato delle carte. I grafici sono disegnati a mano in SVG: niente librerie. */

const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
const GIORNI_SETT = ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"];
function dataBreve(g) { const d = inData(g); return `${d.getDate()} ${MESI[d.getMonth()]}`; }
function dataLunga(g) { const d = inData(g); return `${GIORNI_SETT[(d.getDay() + 6) % 7]} ${d.getDate()} ${MESI[d.getMonth()]}`; }
function percento(a, b) { return b ? Math.round((a / b) * 100) : 0; }

function disegnaProgressi() {
  const s = serie();
  $("#progressi-contenuto").innerHTML = `
    <div class="riquadro eroe">
      ${ICONA_FIAMMA}
      <div>
        <p class="numero-eroe gesso">${s.corrente}</p>
        <p>${s.corrente === 1 ? "giorno" : "giorni"} di fila</p>
        <p class="tenue piccolo">${s.fattaOggi ? "Oggi fatto ✓" : s.corrente ? "Oggi non hai ancora ripassato" : "Ripassa oggi per cominciare"} · record ${s.record}</p>
      </div>
    </div>
    <div class="riquadro">
      <h2 class="gesso">I giorni di ripasso</h2>
      ${calendario()}
    </div>
    <div class="riquadro">${graficoRicordo()}</div>
    <div class="riquadro">${statoCarte()}</div>
    ${boxRecord()}`;
  preparaTocchiGrafici();
}

/* ---------- I record dei giochi ---------- */
function boxRecord() {
  const r = D.record || {}, voci = [];
  if (r.lampo) voci.push([String(r.lampo), "giuste in Lampo 60\""]);
  if (r.abbina) voci.push([`${(r.abbina / 10).toFixed(1).replace(".", ",")} s`, "a coppia in Abbina"]);
  Object.keys(r).filter((k) => k.startsWith("speedrun:")).forEach((k) => {
    const id = k.slice(9), m = mazzo(id);
    if (id === "tutti" || m) voci.push([tempo(r[k]), `Speedrun ${id === "tutti" ? "di tutto" : `«${esc(m.nome)}»`}`]);
  });
  Object.keys(r).filter((k) => k.startsWith("prova:")).forEach((k) => {
    const id = k.slice(6), m = mazzo(id);
    if (id === "tutti" || m) voci.push([testoVoto(r[k] / 2), `miglior voto nella prova ${id === "tutti" ? "su tutti i mazzi" : `di «${esc(m.nome)}»`}`]);
  });
  if (!voci.length) return "";
  return `<div class="riquadro"><h2 class="gesso">I tuoi record</h2>
    <ul class="record-lista">${voci.map(([v, t]) => `<li><b>${v}</b><small>${t}</small></li>`).join("")}</ul></div>`;
}

/* ---------- Calendario delle ultime 16 settimane ---------- */
function livello(n) { return n === 0 ? 0 : n < 10 ? 1 : n < 25 ? 2 : n < 50 ? 3 : 4; }

function calendario() {
  const SETTIMANE = 16;
  const g0 = oggi();
  const lunediQuesto = piuGiorni(g0, -((inData(g0).getDay() + 6) % 7));
  const inizio = piuGiorni(lunediQuesto, -7 * (SETTIMANE - 1));
  let mesi = "", celle = "";
  for (let w = 0; w < SETTIMANE; w++) {
    const lun = piuGiorni(inizio, 7 * w);
    const d = inData(lun);
    // il nome del mese sopra la prima settimana che lo contiene
    if ((w === 0 && d.getDate() <= 14) || (w > 0 && d.getDate() <= 7)) mesi += `<span style="grid-column:${w + 2}">${MESI[d.getMonth()]}</span>`;
    for (let i = 0; i < 7; i++) {
      const g = piuGiorni(lun, i);
      const pos = `grid-column:${w + 2};grid-row:${i + 1}`;
      if (g > g0) { celle += `<span class="cella futuro" style="${pos}"></span>`; continue; }
      const n = D.giorni[g] ? D.giorni[g].tot : 0;
      const testo = `${dataLunga(g)}: ${n ? `${n} ${n === 1 ? "risposta" : "risposte"}` : "nessun ripasso"}${D.giorni[g] && D.giorni[g].pratica ? ` (${D.giorni[g].pratica} di allenamento)` : ""}`;
      celle += `<button class="cella l${livello(n)} ${g === g0 ? "oggi" : ""}" style="${pos}" data-info="${testo}" aria-label="${testo}"></button>`;
    }
  }
  const nomi = ["L", "", "M", "", "V", "", "D"].map((x, i) => `<span style="grid-row:${i + 1}">${x}</span>`).join("");
  return `
    <div class="calendario">
      <div class="cal-mesi">${mesi}</div>
      <div class="cal-griglia">${nomi}${celle}</div>
    </div>
    <div class="cal-piede">
      <p class="info-tocco tenue piccolo" id="info-cal">Tocca un quadratino per i dettagli</p>
      <span class="cal-legenda tenue piccolo">meno <i class="cella l0"></i><i class="cella l1"></i><i class="cella l2"></i><i class="cella l3"></i><i class="cella l4"></i> più</span>
    </div>`;
}

/* ---------- "Quanto ricordi davvero": ultimi 30 giorni ----------
   Per ogni giorno: delle carte GIÀ VISTE prima, quante hai ricordato (risposta "così così" o "facile"). */
function graficoRicordo() {
  const N = 30, g0 = oggi();
  const giorni = [];
  let viste = 0, ricordate = 0;
  for (let i = N - 1; i >= 0; i--) {
    const g = piuGiorni(g0, -i);
    const x = D.giorni[g] || { viste: 0, ricordate: 0 };
    giorni.push({ g, viste: x.viste, ricordate: x.ricordate });
    viste += x.viste; ricordate += x.ricordate;
  }
  const titolo = `<h2 class="gesso">Quanto ricordi davvero</h2>`;
  if (!viste) {
    return `${titolo}<p class="tenue">Il grafico si riempie quando ripassi carte che hai già visto almeno una volta: di solito dal secondo giorno.</p>`;
  }

  // misure del disegno (in unità SVG; poi si allarga a tutta la larghezza)
  const W = 330, H = 170, SX = 34, DX = 6, SU = 10, GIU = 24;
  const larg = W - SX - DX, alt = H - SU - GIU, passo = larg / N, barra = Math.min(24, passo - 3), r = 3;
  const y = (p) => SU + alt - (p / 100) * alt;

  let griglia = "";
  [0, 50, 100].forEach((p) => {
    griglia += `<line x1="${SX}" x2="${W - DX}" y1="${y(p)}" y2="${y(p)}" class="${p ? "griglia" : "base"}"/>
      <text x="${SX - 6}" y="${y(p) + 4}" text-anchor="end" class="asse">${p}%</text>`;
  });
  let colonne = "", tocchi = "";
  giorni.forEach((d, i) => {
    const x = SX + i * passo + (passo - barra) / 2;
    if (!d.viste) return;
    const p = percento(d.ricordate, d.viste);
    const cima = y(p), base = y(0);
    const raggio = Math.min(r, base - cima);
    colonne += raggio > 0
      ? `<path class="colonna" data-i="${i}" d="M${x},${base} V${cima + raggio} Q${x},${cima} ${x + raggio},${cima} H${x + barra - raggio} Q${x + barra},${cima} ${x + barra},${cima + raggio} V${base} Z"/>`
      : `<rect class="colonna" data-i="${i}" x="${x}" y="${base - 1.5}" width="${barra}" height="1.5"/>`;
    const testo = `${dataLunga(d.g)}: ricordate ${d.ricordate} su ${d.viste} (${p}%)`;
    tocchi += `<rect class="tocco" data-i="${i}" data-info="${testo}" x="${SX + i * passo}" y="${SU}" width="${passo}" height="${alt}" tabindex="0" role="img" aria-label="${testo}"/>`;
  });
  const assex = `<text x="${SX}" y="${H - 6}" class="asse">${dataBreve(giorni[0].g)}</text>
    <text x="${W - DX}" y="${H - 6}" text-anchor="end" class="asse">oggi</text>`;

  const righe = giorni.filter((d) => d.viste).reverse()
    .map((d) => `<tr><td>${dataBreve(d.g)}</td><td>${d.ricordate} su ${d.viste}</td><td>${percento(d.ricordate, d.viste)}%</td></tr>`).join("");

  return `${titolo}
    <p class="tenue">Negli ultimi 30 giorni hai ricordato il <b class="chiaro">${percento(ricordate, viste)}%</b> delle carte già viste (${ricordate} su ${viste}).</p>
    <p class="info-tocco tenue piccolo" id="info-grafico">Tocca una colonna per i dettagli</p>
    <svg class="grafico" viewBox="0 0 ${W} ${H}" role="group" aria-label="Percentuale di carte ricordate negli ultimi 30 giorni">
      ${griglia}${colonne}${assex}${tocchi}
    </svg>
    <details class="numeri"><summary>Vedi i numeri</summary>
      <table><thead><tr><th>Giorno</th><th>Ricordate</th><th>%</th></tr></thead><tbody>${righe}</tbody></table>
    </details>`;
}

/* ---------- Lo stato delle carte: nuove, in corso, sicure ---------- */
const STATI = [
  { k: "sicura", nome: "Sicure", spiega: "tornano tra 3 settimane o più" },
  { k: "in corso", nome: "In corso", spiega: "le stai imparando" },
  { k: "nuova", nome: "Nuove", spiega: "mai ripassate" },
];
function contaStati(carte) {
  const c = { nuova: 0, "in corso": 0, sicura: 0 };
  carte.forEach((x) => c[stato(x)]++);
  return c;
}
function barraStati(c, classe) {
  const tot = c.nuova + c["in corso"] + c.sicura;
  if (!tot) return `<div class="barra-stati ${classe} vuota"></div>`;
  return `<div class="barra-stati ${classe}" role="img" aria-label="${STATI.map((s) => `${s.nome}: ${c[s.k]}`).join(", ")}">` +
    STATI.filter((s) => c[s.k]).map((s) => `<i class="parte ${s.k.replace(" ", "-")}" style="flex-grow:${c[s.k]}" title="${s.nome}: ${c[s.k]} (${percento(c[s.k], tot)}%)"></i>`).join("") +
    "</div>";
}
function statoCarte() {
  const c = contaStati(D.carte);
  if (!D.carte.length) return `<h2 class="gesso">Le tue carte</h2><p class="tenue">Ancora nessuna carta.</p>`;
  const legenda = STATI.map((s) => `
    <li><i class="parte ${s.k.replace(" ", "-")}"></i><span><b>${s.nome}</b> ${c[s.k]}<small class="tenue">${s.spiega}</small></span></li>`).join("");
  const perMazzo = D.mazzi.map((m) => {
    const cm = contaStati(carteDel(m.id));
    const tot = cm.nuova + cm["in corso"] + cm.sicura;
    return `<li><span class="nome-mazzo">${puntoGesso(m.colore)}${esc(m.nome)}</span><span class="tenue piccolo">${percento(cm.sicura, tot)}% sicure</span>${barraStati(cm, "sottile")}</li>`;
  }).join("");
  return `<h2 class="gesso">Le tue carte</h2>
    <p class="tenue">${carteParola(D.carte.length)} in tutto, ${c.sicura} già sicure.</p>
    ${barraStati(c, "spessa")}
    <ul class="legenda-stati">${legenda}</ul>
    ${D.mazzi.length > 1 ? `<h3 class="gesso">Mazzo per mazzo</h3><ul class="stati-mazzi">${perMazzo}</ul>` : ""}`;
}

/* ---------- Toccare un quadratino o una colonna mostra i dettagli ---------- */
function preparaTocchiGrafici() {
  const box = $("#progressi-contenuto");
  if (box.dataset.pronto) return;   // gli ascoltatori si aggiungono una volta sola
  box.dataset.pronto = "1";
  const scegli = (el) => {
    if (!el) return;
    if (el.classList.contains("cella")) {
      box.querySelectorAll(".cella.scelta").forEach((x) => x.classList.remove("scelta"));
      el.classList.add("scelta");
      $("#info-cal").textContent = el.dataset.info;
    } else if (el.classList.contains("tocco")) {
      box.querySelectorAll(".colonna.scelta").forEach((x) => x.classList.remove("scelta"));
      const col = box.querySelector(`.colonna[data-i="${el.dataset.i}"]`);
      if (col) col.classList.add("scelta");
      $("#info-grafico").textContent = el.dataset.info;
    }
  };
  box.addEventListener("click", (e) => scegli(e.target.closest(".cella[data-info], .tocco")));
  box.addEventListener("pointerover", (e) => { if (e.pointerType === "mouse") scegli(e.target.closest(".cella[data-info], .tocco")); });
  box.addEventListener("focusin", (e) => scegli(e.target.closest(".cella[data-info], .tocco")));
}
