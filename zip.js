/* zip.js — Apre i file "zip": i libri EPUB e i documenti Word, PowerPoint, Excel e OpenOffice
   sono in realtà cartelle compresse piene di testo. Usa il decompressore già dentro Chrome. */

async function apriZip(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  // la "fine dell'indice" sta negli ultimi byte del file
  let fine = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { fine = i; break; }
  }
  if (fine < 0) throw new Error("Il file è rovinato o non è un documento compresso");
  const quanti = dv.getUint16(fine + 10, true);
  let p = dv.getUint32(fine + 16, true);
  const voci = new Map();
  const leggiNome = new TextDecoder();
  for (let i = 0; i < quanti && p + 46 <= buf.length; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const metodo = dv.getUint16(p + 10, true);
    const compresso = dv.getUint32(p + 20, true);
    const lNome = dv.getUint16(p + 28, true), lExtra = dv.getUint16(p + 30, true), lNota = dv.getUint16(p + 32, true);
    const locale = dv.getUint32(p + 42, true);
    const nome = leggiNome.decode(buf.subarray(p + 46, p + 46 + lNome));
    voci.set(nome.toLowerCase(), { nome, metodo, compresso, locale });
    p += 46 + lNome + lExtra + lNota;
  }

  async function byte(nome) {
    const v = voci.get(String(nome).replace(/^\.?\//, "").toLowerCase());
    if (!v) return null;
    const q = v.locale;
    const inizio = q + 30 + dv.getUint16(q + 26, true) + dv.getUint16(q + 28, true);
    const dati = buf.subarray(inizio, inizio + v.compresso);
    if (v.metodo === 0) return dati;
    if (v.metodo === 8) {
      const flusso = new Blob([dati]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return new Uint8Array(await new Response(flusso).arrayBuffer());
    }
    throw new Error("Compressione non supportata");
  }
  return {
    nomi: [...voci.values()].map((v) => v.nome),
    ha: (nome) => voci.has(String(nome).toLowerCase()),
    byte,
    async testo(nome) { const b = await byte(nome); return b ? new TextDecoder().decode(b) : null; },
  };
}
