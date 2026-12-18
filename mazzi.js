/* mazzi.js — Le schermate "Ripassa" (cosa c'è da fare oggi), "Mazzi" e "Un mazzo" (le sue carte). */

const ICONA_FIAMMA = '<svg class="icona fiamma" viewBox="0 0 24 24"><path d="M12 22c4 0 7-2.7 7-6.8 0-3.6-2.4-5.6-3.6-8.7-.4 1.9-1.3 3-2.6 3.6.3-3.2-1-6.3-4.3-8.1.4 3-1 5-2.6 6.9C4.5 10.6 5 12 5 15.2 5 19.3 8 22 12 22z"/><path d="M12 22c-1.9 0-3.2-1.3-3.2-3.1 0-1.9 1.4-2.7 2.1-4.4.8 1.2 1.3 1.6 2.2 1.9.1-.8.4-1.4 1-2 .6 1.4 1.1 2.4 1.1 3.9 0 2.2-1.3 3.7-3.2 3.7z"/></svg>';
const ICONA_MAGIA = '<svg class="icona" viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>';
const ICONA_CALENDARIO = '<svg class="icona" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h3v3H8z"/></svg>';
const ICONA_RICORRENTE = '<svg class="icona" viewBox="0 0 24 24"><path d="M7 9a3.2 3.2 0 1 0 0 6c1.9 0 3.3-1.5 5-3s3.1-3 5-3a3.2 3.2 0 1 1 0 6c-1.9 0-3.3-1.5-5-3S8.9 9 7 9z"/></svg>';
const ICONA_PARLA = '<svg class="icona" viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/></svg>';

function puntoGesso(colore) { return `<i class="punto-gesso" style="--gesso-mazzo:${(GESSETTI[colore] || GESSETTI.bianco).colore}"></i>`; }
function carteParola(n) { return n === 1 ? "1 carta" : `${n} carte`; }

// Una riga che spiega il programma di un mazzo
function testoPiano(m) {
  const p = piano(m);
  if (p.tipo === "verifica") {
    const mancano = distanza(oggi(), p.data);
    if (mancano === 0) return "Verifica OGGI: ripasso lampo delle più difficili";
    if (mancano === 1) return "Verifica domani: oggi ripasso finale di tutto";
    return `Verifica ${dataLunga(p.data)}, tra ${mancano} giorni`;
  }
  if (p.tipo === "ricorrente") {
    const giorni = p.giorni.map((g) => NOMI_GIORNI[g].slice(0, 3)).join(", ");
    const oggiSi = p.giorni.includes(giornoSett());
    return `Ricorrente: ${giorni} · ${p.quante} carte${oggiSi ? " · oggi tocca a lui" : ""}`;
  }
  return "";
}
function iconaPiano(m) {
  const t = piano(m).tipo;
  return t === "verifica" ? ICONA_CALENDARIO : t === "ricorrente" ? ICONA_RICORRENTE : "";
}

/* ---------- RIPASSA ---------- */
function disegnaRipassa() {
  const s = serie();
  let frase;
  if (s.fattaOggi) frase = "Oggi hai già ripassato: serie al sicuro.";
  else if (s.corrente > 0) frase = "Ripassa almeno una carta oggi per non spezzarla!";
  else frase = "Ripassa una carta per cominciare la serie.";
  $("#ripassa-serie").innerHTML = `
    <div class="striscia-serie ${s.fattaOggi ? "accesa" : ""}">
      ${ICONA_FIAMMA}
      <div><b class="gesso">${s.corrente} ${s.corrente === 1 ? "giorno" : "giorni"} di fila</b><small>${frase}</small></div>
    </div>`;

  if (!D.mazzi.length) {
    $("#ripassa-scelta").innerHTML = `
      <div class="riquadro centro">
        <h2 class="gesso">La lavagna è vuota</h2>
        <p class="tenue">Fotografa una pagina, carica un PDF o un video, oppure scrivi l'argomento: le carte le scrivo io.</p>
        <button class="bottone pieno grosso" data-vai="crea">${ICONA_MAGIA} Crea il primo mazzo</button>
      </div>`;
    return;
  }

  // i programmi attivi (verifiche e mazzi ricorrenti) in cima, perché sono la cosa più urgente
  const conPiano = D.mazzi.filter((m) => piano(m).tipo !== "normale");
  const avvisiPiani = conPiano.map((m) => {
    const r = daRipassare(m.id);
    return `<li><button class="piano-oggi" data-studia="${m.id}" ${r.quante ? "" : "disabled"}>
        <span class="icona-piano">${iconaPiano(m)}</span>
        <span class="nome">${esc(m.nome)}<small>${esc(testoPiano(m))}</small></span>
        <span class="conto ${r.quante ? "" : "zero"}">${r.quante || "✓"}</span>
      </button></li>`;
  }).join("");

  const tutti = daRipassare(null);
  const viste = D.carte.some((c) => c.ripetizioni > 0);
  let principale;
  if (tutti.quante) {
    principale = `
      <p class="grande-numero gesso">${tutti.quante}</p>
      <p class="tenue">${tutti.quante === 1 ? "carta da ripassare" : "carte da ripassare"} oggi${tutti.nuove.length && tutti.scadute.length ? ` <span class="spezzato">(${tutti.nuove.length} nuove)</span>` : ""}</p>
      <button class="bottone pieno grosso" data-studia="">Ripassa tutto</button>
      <div class="fila altri-modi">
        <button class="bottone piccolo" data-oggi-come="quiz">Come quiz</button>
        <button class="bottone piccolo" data-oggi-come="scrivi">Scrivendo</button>
      </div>`;
  } else {
    principale = `
      <p class="gesso fatto">Tutto fatto per oggi!</p>
      <p class="tenue">${D.carte.length ? "Le prossime carte tornano domani o più avanti. Se vuoi, allenati in un altro modo." : "Aggiungi qualche carta ai tuoi mazzi."}</p>
      ${viste ? '<div class="fila"><button class="bottone" data-studia="" data-anticipo="1">Ripassa in anticipo</button><button class="bottone" data-vai="allenati">Allenati</button></div>' : ""}`;
  }

  const righe = D.mazzi.filter((m) => piano(m).tipo === "normale").map((m) => {
    const r = daRipassare(m.id);
    const tot = carteDel(m.id).length;
    return `<li><button class="riga-mazzo" data-studia="${m.id}" ${r.quante ? "" : "disabled"}>
        ${puntoGesso(m.colore)}
        <span class="nome">${esc(m.nome)}<small>${carteParola(tot)}</small></span>
        <span class="conto ${r.quante ? "" : "zero"}">${r.quante ? r.quante : "✓"}</span>
      </button></li>`;
  }).join("");

  $("#ripassa-scelta").innerHTML = `
    ${avvisiPiani ? `<ul class="lista-mazzi piani-oggi">${avvisiPiani}</ul>` : ""}
    <div class="riquadro centro">${principale}</div>
    ${righe ? `<h2 class="gesso sottotitolo">Oppure un mazzo solo</h2><ul class="lista-mazzi">${righe}</ul>` : ""}`;
}

/* ---------- MAZZI ---------- */
function disegnaMazzi() {
  if (!D.mazzi.length) {
    $("#elenco-mazzi").innerHTML = '<p class="vuoto tenue">Nessun mazzo. Creane uno da una foto, un PDF, un video o semplicemente da un argomento.</p>';
    return;
  }
  $("#elenco-mazzi").innerHTML = '<ul class="lista-mazzi">' + D.mazzi.map((m) => {
    const tot = carteDel(m.id).length;
    const r = daRipassare(m.id);
    const p = testoPiano(m);
    return `<li><button class="riga-mazzo" data-apri-mazzo="${m.id}">
        ${puntoGesso(m.colore)}
        <span class="nome">${esc(m.nome)}<small>${carteParola(tot)}${r.quante ? ` · ${r.quante} da ripassare` : ""}${p ? ` · ${esc(p)}` : ""}</small></span>
        <svg class="icona" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>
      </button></li>`;
  }).join("") + "</ul>";
}

function moduloMazzo(m) {
  const scelto = m ? m.colore : "giallo";
  return `
    <label class="etichetta" for="campo-nome">Nome del mazzo</label>
    <input class="campo" id="campo-nome" name="nome" required maxlength="80" autocomplete="off" placeholder="Es. Storia: il Novecento" value="${m ? esc(m.nome) : ""}">
    <p class="etichetta">Colore del gessetto</p>
    ${sceltaGessetti("colore", scelto)}`;
}
function sceltaGessetti(nome, scelto) {
  return `<div class="gessetti" role="radiogroup" aria-label="Colore del gessetto">
      ${Object.entries(GESSETTI).map(([k, g]) => `
        <label class="gessetto" style="--gesso-mazzo:${g.colore}">
          <input type="radio" name="${nome}" value="${k}" ${k === scelto ? "checked" : ""}><span class="solo-voce">${g.nome}</span>
        </label>`).join("")}
    </div>`;
}

async function chiediNuovoMazzo() {
  const r = await chiedi({ titolo: "Mazzo vuoto", html: moduloMazzo(null), ok: "Crea" });
  if (r.valore !== "ok") return;
  const nome = r.corpo.querySelector("#campo-nome").value.trim();
  if (!nome) return;
  const m = creaMazzo(nome, r.corpo.querySelector("input[name=colore]:checked").value);
  avviso(`Mazzo "${m.nome}" creato`);
  vai("mazzo", { dati: m.id });
}

/* ---------- UN MAZZO ---------- */
let mazzoAperto = null;

function disegnaMazzo(id) {
  const m = mazzo(id);
  if (!m) return vai("mazzi", { sostituisci: true });
  mazzoAperto = id;
  const carte = carteDel(id);
  const conta = { nuova: 0, "in corso": 0, sicura: 0 };
  carte.forEach((c) => conta[stato(c)]++);
  const r = daRipassare(id);
  const p = piano(m);
  const dubbi = carte.filter((c) => c.dubbio).length;
  const lingue = m.lingue && m.lingue.fronte !== m.lingue.retro ? `${LINGUE[m.lingue.fronte].nome} → ${LINGUE[m.lingue.retro].nome}` : "";
  let oggiRiga;
  if (r.quante) oggiRiga = `<button class="bottone pieno" data-studia="${m.id}">Ripassa (${r.quante})</button>`;
  else if (p.tipo === "ricorrente" && !p.giorni.includes(giornoSett())) oggiRiga = `<p class="nulla-oggi">Oggi riposa: torna ${NOMI_GIORNI[giornoSett(prossimoGiornoDi(p, oggi()))]}</p>`;
  else oggiRiga = carte.length ? `<p class="nulla-oggi">✓ Niente da ripassare oggi</p>` : `<span class="nulla-oggi"></span>`;

  $("#mazzo-testa").innerHTML = `
    <div class="testa-mazzo" style="--gesso-mazzo:${GESSETTI[m.colore].colore}">
      <h2 class="gesso">${esc(m.nome)}</h2>
      <p class="tenue">${carteParola(carte.length)} · ${conta.nuova} nuove · ${conta["in corso"]} in corso · ${conta.sicura} sicure${lingue ? ` · ${lingue}` : ""}</p>
      <div class="fila piccoli">
        ${oggiRiga}
        <button class="tondo" id="modifica-mazzo" aria-label="Rinomina o cambia colore"><svg class="icona" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/></svg></button>
        <button class="tondo" id="elimina-mazzo" aria-label="Elimina il mazzo"><svg class="icona" viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>
      </div>
      <div class="programma">
        ${p.tipo !== "normale"
          ? `<span class="icona-piano">${iconaPiano(m)}</span><span class="testo-piano">${esc(testoPiano(m))}</span><button class="bottone piccolo" data-cambia-piano="${m.id}">Cambia</button>`
          : `<span class="testo-piano tenue">Programma: ripasso normale</span><button class="bottone piccolo" data-piano-verifica="${m.id}">${ICONA_CALENDARIO} Verifica</button><button class="bottone piccolo" data-piano-ricorrente="${m.id}">${ICONA_RICORRENTE} Ricorrente</button>`}
      </div>
      ${dubbi ? `<p class="da-controllare">? ${dubbi === 1 ? "1 carta da controllare" : `${dubbi} carte da controllare`}: tocca quelle con il punto di domanda</p>` : ""}
    </div>`;
  $("#cerca-carte").hidden = carte.length < 8;
  $("#allena-mazzo").hidden = !carte.length;
  disegnaCarte();
  aggiornaBollino();
}

function disegnaCarte() {
  const filtro = $("#cerca-carte").value.trim().toLowerCase();
  const carte = carteDel(mazzoAperto)
    .filter((c) => !filtro || (c.fronte + " " + c.retro + " " + c.argomento).toLowerCase().includes(filtro))
    .sort((a, b) => (b.dubbio ? 1 : 0) - (a.dubbio ? 1 : 0) || b.creata - a.creata);
  const g = oggi();
  if (!carte.length) {
    $("#elenco-carte").innerHTML = `<li class="vuoto tenue">${filtro ? "Nessuna carta trovata." : 'Ancora nessuna carta. Tocca "Aggiungi carte": le scrivo io da una foto, un file o un argomento.'}</li>`;
    return;
  }
  $("#elenco-carte").innerHTML = carte.map((c) => {
    const st = stato(c);
    let quandoTorna = "nuova";
    if (st !== "nuova") quandoTorna = scaduta(c, g) ? "da ripassare" : quando(distanza(g, c.scadenza));
    return `<li><button class="cartellino ${c.dubbio ? "con-dubbio" : ""}" data-carta="${c.id}">
        <span class="f">${esc(c.fronte)}</span><span class="r">${esc(c.retro)}</span>
        <span class="stato ${c.dubbio ? "dubbio" : st.replace(" ", "-")}">${c.dubbio ? "? controlla" : quandoTorna}</span>
      </button></li>`;
  }).join("");
}

function moduloCarta(c) {
  return `
    ${c && c.dubbio ? `<p class="avviso-dubbio">? Il cervello non era sicuro: ${esc(c.dubbio)}</p>` : ""}
    <label class="etichetta" for="campo-fronte">Davanti (la domanda)</label>
    <textarea class="campo" id="campo-fronte" rows="3" required maxlength="2000" placeholder="Es. Anno della scoperta dell'America">${c ? esc(c.fronte) : ""}</textarea>
    <label class="etichetta" for="campo-retro">Dietro (la risposta)</label>
    <textarea class="campo" id="campo-retro" rows="3" required maxlength="2000" placeholder="Es. 1492">${c ? esc(c.retro) : ""}</textarea>
    <label class="etichetta" for="campo-nota">Esempio o nota <span class="tenue">(facoltativo, si vede dietro)</span></label>
    <textarea class="campo" id="campo-nota" rows="2" maxlength="600">${c ? esc(c.nota) : ""}</textarea>
    ${c && c.ripetizioni ? `<p class="tenue piccolo">Ripassata ${c.ripetizioni} ${c.ripetizioni === 1 ? "volta" : "volte"}${c.errori ? `, difficile ${c.errori} ${c.errori === 1 ? "volta" : "volte"}` : ""}.</p>` : ""}
    ${c ? `<button class="bottone rosso piccolo" value="elimina" formnovalidate>Elimina questa carta</button>` : ""}`;
}

async function chiediCarta(id) {
  const c = id ? carta(id) : null;
  const r = await chiedi({
    titolo: c ? (c.dubbio ? "Controlla la carta" : "Modifica carta") : "Nuova carta", html: moduloCarta(c), ok: c && c.dubbio ? "È giusta così" : "Salva",
    altro: c ? null : "Salva e un'altra",
  });
  if (r.valore === "elimina") {
    const sicuro = await chiedi({ titolo: "Eliminare la carta?", html: `<p>"${esc(c.fronte)}" sparirà insieme ai suoi progressi.</p>`, ok: "Elimina", rosso: true });
    if (sicuro.valore === "ok") { eliminaCarta(c.id); avviso("Carta eliminata"); disegnaMazzo(mazzoAperto); }
    return;
  }
  if (r.valore !== "ok" && r.valore !== "altro") return;
  const fronte = r.corpo.querySelector("#campo-fronte").value.trim();
  const retro = r.corpo.querySelector("#campo-retro").value.trim();
  const nota = r.corpo.querySelector("#campo-nota").value.trim();
  if (!fronte || !retro) return;
  if (c) { c.fronte = fronte; c.retro = retro; c.nota = nota; c.dubbio = ""; salva(); avviso("Carta salvata"); }
  else { aggiungiCarta(mazzoAperto, fronte, retro, { nota }); avviso("Carta aggiunta"); }
  disegnaMazzo(mazzoAperto);
  if (r.valore === "altro") chiediCarta(null);
}

async function chiediIncolla() {
  const r = await chiedi({
    titolo: "Incolla una lista", ok: "Aggiungi",
    html: `
      <p class="tenue">Una carta per riga: prima la domanda, poi un punto e virgola, poi la risposta. Va bene anche copiare due colonne da un foglio di calcolo.</p>
      <textarea class="campo mono" id="campo-righe" rows="8" required placeholder="cat ; gatto&#10;dog ; cane&#10;Capitale della Francia ; Parigi"></textarea>
      <p class="tenue piccolo" id="anteprima-righe">0 carte pronte</p>`,
    prima: (corpo) => {
      const t = corpo.querySelector("#campo-righe");
      t.addEventListener("input", () => {
        const { buone, scartate } = leggiRighe(t.value);
        corpo.querySelector("#anteprima-righe").textContent =
          `${carteParola(buone.length)} ${buone.length === 1 ? "pronta" : "pronte"}` + (scartate.length ? ` · ${scartate.length} ${scartate.length === 1 ? "riga senza" : "righe senza"} punto e virgola (saltate)` : "");
      });
    },
  });
  if (r.valore !== "ok") return;
  const { buone, scartate } = leggiRighe(r.corpo.querySelector("#campo-righe").value);
  buone.forEach(([f, re]) => D.carte.push(nuovaCarta(mazzoAperto, f, re)));
  salva();
  const saltate = scartate.length === 1 ? ", 1 riga saltata" : scartate.length ? `, ${scartate.length} righe saltate` : "";
  avviso(buone.length ? `${buone.length === 1 ? "Aggiunta 1 carta" : `Aggiunte ${buone.length} carte`}${saltate}` : "Nessuna carta: manca il punto e virgola");
  disegnaMazzo(mazzoAperto);
}

async function chiediModificaMazzo() {
  const m = mazzo(mazzoAperto);
  const r = await chiedi({ titolo: "Modifica mazzo", html: moduloMazzo(m), ok: "Salva" });
  if (r.valore !== "ok") return;
  const nome = r.corpo.querySelector("#campo-nome").value.trim();
  if (nome) m.nome = nome.slice(0, 80);
  m.colore = r.corpo.querySelector("input[name=colore]:checked").value;
  salva();
  disegnaMazzo(m.id);
}

async function chiediEliminaMazzo() {
  const m = mazzo(mazzoAperto);
  const n = carteDel(m.id).length;
  const r = await chiedi({
    titolo: "Eliminare il mazzo?", ok: "Elimina", rosso: true,
    html: n
      ? `<p>Il mazzo "<b>${esc(m.nome)}</b>" e ${n === 1 ? "la sua carta spariranno" : `le sue ${n} carte spariranno`} per sempre, con i progressi.</p>`
      : `<p>Il mazzo "<b>${esc(m.nome)}</b>" è vuoto: sparirà dall'elenco.</p>`,
  });
  if (r.valore !== "ok") return;
  eliminaMazzo(m.id);
  avviso("Mazzo eliminato");
  vai("mazzi", { sostituisci: true });
}

function preparaMazzi() {
  $("#nuovo-mazzo").addEventListener("click", chiediNuovoMazzo);
  $("#nuova-carta").addEventListener("click", () => chiediCarta(null));
  $("#incolla-carte").addEventListener("click", chiediIncolla);
  $("#aggiungi-carte").addEventListener("click", () => apriCrea(mazzoAperto));
  $("#allena-mazzo").addEventListener("click", () => { A.mazzo = mazzoAperto; A.filtro = "tutte"; vai("allenati"); });
  $("#cerca-carte").addEventListener("input", disegnaCarte);
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.apriMazzo) vai("mazzo", { dati: b.dataset.apriMazzo });
    else if (b.dataset.carta) chiediCarta(b.dataset.carta);
    else if (b.id === "modifica-mazzo") chiediModificaMazzo();
    else if (b.id === "elimina-mazzo") chiediEliminaMazzo();
    else if (b.dataset.pianoVerifica) chiediVerifica(b.dataset.pianoVerifica);
    else if (b.dataset.pianoRicorrente) chiediRicorrente(b.dataset.pianoRicorrente);
    else if (b.dataset.cambiaPiano) chiediCambiaPiano(b.dataset.cambiaPiano);
    else if (b.dataset.oggiCome) iniziaOggiCome(b.dataset.oggiCome);
  });
}
