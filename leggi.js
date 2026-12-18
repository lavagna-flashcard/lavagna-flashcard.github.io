/* leggi.js — Trasforma quello che mi dai (foto, PDF, libri, documenti, audio, video, link, testo)
   in "fonti" pronte per il cervello. Quello che si può leggere qui sul telefono (libri EPUB, Word,
   PowerPoint, Excel, testi, sottotitoli) lo leggo qui; foto, PDF, audio e video vanno a Google così come sono. */

const TESTO_MASSIMO = 300000;  // caratteri mandati in una volta (più o meno un libro di 150 pagine)
const PEZZO = 40000;           // grandezza delle "parti" in cui divido un testo lungo

const ESTENSIONI = {
  foto: ["jpg", "jpeg", "png", "webp", "heic", "heif", "gif", "bmp", "avif"],
  office: ["docx", "pptx", "xlsx", "odt", "odp", "ods"],
  testo: ["txt", "md", "markdown", "csv", "tsv", "srt", "vtt", "sbv", "json", "html", "htm", "xhtml", "xml", "tex", "rtf", "log"],
  audio: ["mp3", "m4a", "wav", "ogg", "oga", "opus", "aac", "flac", "amr", "weba"],
  video: ["mp4", "mov", "webm", "mkv", "avi", "3gp", "m4v", "mpeg", "mpg", "wmv"],
};
const TIPI_MIME = {
  mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", aac: "audio/aac",
  flac: "audio/flac", amr: "audio/amr", weba: "audio/webm", mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm",
  mkv: "video/x-matroska", avi: "video/x-msvideo", "3gp": "video/3gpp", m4v: "video/mp4", mpeg: "video/mpeg", mpg: "video/mpeg",
  wmv: "video/x-ms-wmv", pdf: "application/pdf", heic: "image/heic", heif: "image/heif", jpg: "image/jpeg", jpeg: "image/jpeg",
  png: "image/png", webp: "image/webp", doc: "application/msword", ppt: "application/vnd.ms-powerpoint", xls: "application/vnd.ms-excel",
};

function estensione(nome) { const m = /\.([a-z0-9]+)$/i.exec(nome || ""); return m ? m[1].toLowerCase() : ""; }

function tipoDi(file) {
  const t = (file.type || "").toLowerCase(), e = estensione(file.name);
  if (t.startsWith("image/") || ESTENSIONI.foto.includes(e)) return "foto";
  if (t === "application/pdf" || e === "pdf") return "pdf";
  if (t === "application/epub+zip" || e === "epub") return "libro";
  if (ESTENSIONI.office.includes(e) || /officedocument|opendocument/.test(t)) return "office";
  if (ESTENSIONI.video.includes(e) || t.startsWith("video/")) return "video";
  if (ESTENSIONI.audio.includes(e) || t.startsWith("audio/")) return "audio";
  if (t.startsWith("text/") || ESTENSIONI.testo.includes(e) || t === "application/json") return "testo";
  if (["doc", "ppt", "xls"].includes(e) || /msword|ms-powerpoint|ms-excel/.test(t)) return "vecchio";
  return "sconosciuto";
}
// Un Blob con il tipo giusto anche quando il telefono non lo dice
function conTipo(file) {
  if (file.type) return file;
  const tipo = TIPI_MIME[estensione(file.name)];
  return tipo ? new Blob([file], { type: tipo }) : file;
}

function pesoLeggibile(byte) {
  if (byte < 1024) return `${byte} byte`;
  if (byte < 1048576) return `${Math.round(byte / 1024)} KB`;
  return `${(byte / 1048576).toFixed(byte < 10485760 ? 1 : 0).replace(".", ",")} MB`;
}

/* ---------- Da un file a una "fonte" ---------- */
async function fonteDaFile(file) {
  const tipo = tipoDi(file);
  const base = { id: nuovoId(), nome: file.name || "senza nome", peso: file.size };
  if (tipo === "foto") {
    const r = await riduciFoto(file);
    return { ...base, tipo: "foto", blob: r.blob, miniatura: r.miniatura };
  }
  if (tipo === "pdf") return { ...base, tipo: "pdf", blob: conTipo(file), pagine: await contaPagine(file) };
  if (tipo === "audio" || tipo === "video") return { ...base, tipo, blob: conTipo(file) };
  if (tipo === "vecchio") return { ...base, tipo: "vecchio", blob: conTipo(file) };
  if (tipo === "libro") {
    const l = await leggiEpub(file);
    return fonteTesto({ ...base, tipo: "libro", nome: l.titolo || base.nome }, null, l.pezzi);
  }
  if (tipo === "office") return fonteTesto({ ...base, tipo: "documento" }, await leggiOffice(file));
  if (tipo === "testo") return fonteTesto({ ...base, tipo: "documento" }, pulisciTesto(await file.text(), estensione(file.name)));
  // sconosciuto: provo a leggerlo come testo
  const t = await file.slice(0, 5e6).text();
  if (!sembraTesto(t)) throw new Error(`Non so leggere «${base.nome}». Prova a salvarlo come PDF.`);
  return fonteTesto({ ...base, tipo: "documento" }, pulisciTesto(t));
}

function fonteDaTesto(t, nome = "Testo incollato") {
  return fonteTesto({ id: nuovoId(), tipo: "testo", nome, peso: t.length }, pulisciTesto(t));
}

// Un testo (o i capitoli di un libro) diviso in parti: scelgo io le prime, fino al massimo
function fonteTesto(f, t, pezzi) {
  pezzi = (pezzi || dividiInPezzi(t || "")).filter((p) => p.testo.trim());
  if (!pezzi.length) throw new Error(`«${f.nome}» sembra vuoto`);
  let tot = 0;
  pezzi.forEach((p, i) => { p.scelto = i === 0 || tot + p.testo.length <= TESTO_MASSIMO; if (p.scelto) tot += p.testo.length; });
  return { ...f, pezzi, caratteri: pezzi.reduce((s, p) => s + p.testo.length, 0) };
}

function dividiInPezzi(t) {
  t = t.trim();
  if (t.length <= PEZZO * 1.5) return [{ titolo: "Tutto", testo: t }];
  const pezzi = [];
  let resto = t;
  while (resto.length) {
    let taglio = resto.length <= PEZZO * 1.3 ? resto.length : resto.lastIndexOf("\n", PEZZO);
    if (taglio < PEZZO * 0.6) taglio = resto.lastIndexOf(" ", PEZZO);
    if (taglio <= 0) taglio = PEZZO;
    const testoPezzo = resto.slice(0, taglio).trim();
    const inizio = testoPezzo.replace(/\s+/g, " ").slice(0, 38);
    pezzi.push({ titolo: `Parte ${pezzi.length + 1}: ${inizio}…`, testo: testoPezzo });
    resto = resto.slice(taglio).trim();
  }
  return pezzi;
}

// Il testo che mando a Google: solo le parti scelte
function testoScelto(f) {
  const scelti = f.pezzi.filter((p) => p.scelto);
  return scelti.map((p) => (f.pezzi.length > 1 ? `## ${p.titolo}\n` : "") + p.testo).join("\n\n").slice(0, TESTO_MASSIMO);
}

/* ---------- Foto: le rimpicciolisco (si caricano prima e consumano meno) ---------- */
async function riduciFoto(file) {
  try {
    const img = await createImageBitmap(file, { imageOrientation: "from-image" });
    const s = Math.min(1, 1800 / Math.max(img.width, img.height));
    const w = Math.round(img.width * s), h = Math.round(img.height * s);
    const tela = document.createElement("canvas");
    tela.width = w; tela.height = h;
    const ctx = tela.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);   // le parti trasparenti diventano bianche
    ctx.drawImage(img, 0, 0, w, h);
    if (img.close) img.close();
    const blob = await new Promise((ok) => tela.toBlob(ok, "image/jpeg", 0.82));
    const mini = document.createElement("canvas");
    const ms = 96 / Math.max(w, h);
    mini.width = Math.max(1, Math.round(w * ms)); mini.height = Math.max(1, Math.round(h * ms));
    mini.getContext("2d").drawImage(tela, 0, 0, mini.width, mini.height);
    return { blob: blob || conTipo(file), miniatura: mini.toDataURL("image/jpeg", 0.7) };
  } catch (e) {
    return { blob: conTipo(file), miniatura: null };   // per esempio una foto HEIC: la mando com'è
  }
}

// Conta le pagine di un PDF (circa: basta per dirlo all'utente)
async function contaPagine(file) {
  try {
    const t = new TextDecoder("latin1").decode(await file.slice(0, 30e6).arrayBuffer());
    const pagine = (t.match(/\/Type\s*\/Page(?![s\w])/g) || []).length;
    if (pagine) return pagine;
    const conti = [...t.matchAll(/\/Count\s+(\d+)/g)].map((m) => +m[1]);
    return conti.length ? Math.max(...conti) : null;
  } catch { return null; }
}

/* ---------- Libri EPUB: un pezzo per capitolo ---------- */
async function leggiEpub(file) {
  const z = await apriZip(file);
  const contenitore = await z.testo("META-INF/container.xml");
  const percorso = contenitore && (/full-path="([^"]+)"/.exec(contenitore) || [])[1];
  if (!percorso) throw new Error("Questo EPUB è rovinato");
  const opf = new DOMParser().parseFromString(await z.testo(percorso), "application/xml");
  const cartella = percorso.includes("/") ? percorso.replace(/[^/]+$/, "") : "";
  const titolo = (opf.getElementsByTagNameNS("*", "title")[0] || {}).textContent || "";
  const elenco = {};
  for (const it of opf.getElementsByTagNameNS("*", "item")) elenco[it.getAttribute("id")] = { href: it.getAttribute("href"), tipo: it.getAttribute("media-type") || "" };
  const ordine = [...opf.getElementsByTagNameNS("*", "itemref")].map((r) => elenco[r.getAttribute("idref")]).filter(Boolean);
  const pezzi = [];
  let avanzo = "";
  for (const it of ordine) {
    if (!/html|xml/.test(it.tipo)) continue;
    const html = await z.testo(risolviPercorso(cartella, it.href.split("#")[0]));
    if (!html) continue;
    const doc = new DOMParser().parseFromString(spezzaBlocchi(html), "text/html");
    const t = testoPulito(doc.body ? doc.body.textContent : "");
    if (t.length < 400) { avanzo += t + "\n"; continue; }   // copertine, indici, pagine quasi vuote
    const h = doc.querySelector("h1, h2, h3, title");
    const nome = ((h && h.textContent) || "").replace(/\s+/g, " ").trim().slice(0, 70);
    pezzi.push({ titolo: nome || `Capitolo ${pezzi.length + 1}`, testo: (avanzo + t).trim() });
    avanzo = "";
  }
  if (avanzo.trim()) pezzi.push({ titolo: `Capitolo ${pezzi.length + 1}`, testo: avanzo.trim() });
  return { titolo: titolo.trim().slice(0, 80), pezzi };
}
function risolviPercorso(cartella, href) {
  const parti = (cartella + decodeURIComponent(href)).split("/");
  const out = [];
  for (const p of parti) { if (p === "..") out.pop(); else if (p && p !== ".") out.push(p); }
  return out.join("/");
}
// Mette un "a capo" dopo i paragrafi, così le parole non si attaccano
function spezzaBlocchi(html) {
  return html.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|h[1-6]|li|tr|section|blockquote|dd|dt|td|th)>/gi, "$&\n");
}
function testoPulito(t) {
  return t.replace(/\r/g, "").replace(/[ \t\u00a0]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/* ---------- Word, PowerPoint, Excel e OpenOffice ---------- */
function decodifica(t) {
  return t.replace(/&(#x?[0-9a-f]+|lt|gt|amp|quot|apos);/gi, (_, x) => {
    const n = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" }[x.toLowerCase()];
    if (n) return n;
    const cod = x[1] === "x" || x[1] === "X" ? parseInt(x.slice(2), 16) : parseInt(x.slice(1), 10);
    return Number.isFinite(cod) ? String.fromCodePoint(cod) : "";
  });
}
function testoDaXml(xml) {
  return testoPulito(decodifica(xml
    .replace(/<(w|a):tab\/>/g, "\t").replace(/<text:tab\/>/g, "\t").replace(/<text:s[^>]*\/>/g, " ")
    .replace(/<(w|a):br[^>]*\/>|<text:line-break\/>/g, "\n")
    .replace(/<\/(w|a):p>|<\/text:(p|h)>|<\/table:table-row>/g, "\n")
    .replace(/<\/table:table-cell>/g, "\t")
    .replace(/<[^>]+>/g, "")));
}
const perNumero = (a, b) => +(/(\d+)\.xml$/.exec(a) || [0, 0])[1] - +(/(\d+)\.xml$/.exec(b) || [0, 0])[1];

async function leggiOffice(file) {
  const z = await apriZip(file);
  if (z.ha("word/document.xml")) return testoDaXml(await z.testo("word/document.xml"));
  const slide = z.nomi.filter((n) => /^ppt\/slides\/slide\d+\.xml$/i.test(n)).sort(perNumero);
  if (slide.length) {
    const out = [];
    for (let i = 0; i < slide.length; i++) out.push(`Slide ${i + 1}\n${testoDaXml(await z.testo(slide[i]))}`);
    return out.join("\n\n");
  }
  if (z.ha("xl/workbook.xml") || z.nomi.some((n) => /^xl\/worksheets\//i.test(n))) return leggiFoglio(z);
  if (z.ha("content.xml")) return testoDaXml(await z.testo("content.xml"));
  throw new Error(`Non riconosco il documento «${file.name}»`);
}
async function leggiFoglio(z) {
  const ss = await z.testo("xl/sharedStrings.xml");
  const stringhe = ss ? [...ss.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => decodifica(m[1].replace(/<[^>]+>/g, ""))) : [];
  const colonna = (lettere) => [...lettere].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1;
  const righe = [];
  for (const nome of z.nomi.filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(n)).sort(perNumero)) {
    const xml = await z.testo(nome);
    for (const riga of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const celle = [];
      for (const c of riga[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const attributi = c[1], dentro = c[2] || "";
        const pos = /r="([A-Z]+)\d+"/.exec(attributi);
        let v = (/<v>([\s\S]*?)<\/v>/.exec(dentro) || /<t[^>]*>([\s\S]*?)<\/t>/.exec(dentro) || [, ""])[1];
        if (/t="s"/.test(attributi)) v = stringhe[+v] || "";
        celle[pos ? colonna(pos[1]) : celle.length] = decodifica(v).trim();
      }
      const t = Array.from(celle, (x) => x || "").join("\t").trim();
      if (t) righe.push(t);
    }
  }
  return righe.join("\n");
}

/* ---------- Testi semplici, pagine web, sottotitoli ---------- */
function pulisciTesto(t, est = "") {
  t = String(t || "").replace(/^\ufeff/, "");
  if (["html", "htm", "xhtml", "xml"].includes(est) || /^\s*<(!doctype|html)/i.test(t)) {
    const doc = new DOMParser().parseFromString(spezzaBlocchi(t), "text/html");
    doc.querySelectorAll("script, style, noscript, nav, footer").forEach((x) => x.remove());
    t = doc.body ? doc.body.textContent : t;
  } else if (["srt", "vtt", "sbv"].includes(est) || /^\d+\s*\n\d\d:\d\d:\d\d[,.]\d+ -->/m.test(t)) {
    t = t.replace(/^WEBVTT.*$/m, "").replace(/^\d+\s*$/gm, "").replace(/^[\d:.,]+\s*-->.*$/gm, "").replace(/^[\d:.,]+,[\d:.,]+\s*$/gm, "")
      .replace(/<[^>]+>/g, "").replace(/\n{2,}/g, "\n");
  } else if (est === "rtf" || /^\{\\rtf/.test(t)) {
    t = t.replace(/\\par[d]?/g, "\n").replace(/\{\\\*[^{}]*\}/g, "").replace(/\\'[0-9a-f]{2}/gi, (x) => String.fromCharCode(parseInt(x.slice(2), 16)))
      .replace(/\\[a-z]+-?\d* ?/gi, "").replace(/[{}]/g, "");
  }
  return testoPulito(t);
}
function sembraTesto(t) {
  if (!t) return false;
  const strani = (t.match(/[\u0000-\u0008\u000e-\u001f\ufffd]/g) || []).length;
  return strani / t.length < 0.02;
}

/* ---------- Link: YouTube o pagina web ---------- */
function idYoutube(url) {
  const m = /(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/i.exec(url);
  return m ? m[1] : null;
}
function trovaLink(t) {
  const s = String(t || "").trim();
  const m = /https?:\/\/[^\s<>"']+/i.exec(s);
  if (m) return m[0].replace(/[).,;]+$/, "");
  if (/^(www\.)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(s)) return "https://" + s;
  return null;
}
function fonteDaLink(url) {
  const id = idYoutube(url);
  if (id) return { id: nuovoId(), tipo: "youtube", nome: "Video di YouTube", url: `https://www.youtube.com/watch?v=${id}`, miniatura: `https://i.ytimg.com/vi/${id}/default.jpg` };
  let nome = url;
  try { nome = new URL(url).hostname.replace(/^www\./, ""); } catch { /* lascio l'indirizzo com'è */ }
  return { id: nuovoId(), tipo: "link", nome, url };
}

/* ---------- Una lista già pronta? (parola - traduzione, termine: definizione...) ---------- */
function coppieDa(t) {
  const righe = String(t || "").split(/\r?\n/).map((r) => r.trim()).filter(Boolean);
  if (righe.length < 3) return null;
  const separatori = [/\t+/, /\s*;\s*/, /\s+=\s+/, /\s+[–—]\s+/, /\s+-\s+/, /\s*:\s+/];
  let migliore = null;
  for (const sep of separatori) {
    const coppie = [];
    for (const r of righe) {
      const p = r.split(sep);
      if (p.length === 2 && p[0].trim() && p[1].trim()) coppie.push([p[0].trim(), p[1].trim()]);
    }
    if (!migliore || coppie.length > migliore.length) migliore = coppie;
  }
  return migliore && migliore.length >= 3 && migliore.length >= righe.length * 0.7 ? migliore : null;
}

function blobBase64(blob) {
  return new Promise((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1] || "");
    r.onerror = () => ko(new Error("Non riesco a leggere il file"));
    r.readAsDataURL(blob);
  });
}
