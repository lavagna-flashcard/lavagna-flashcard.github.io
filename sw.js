/* Fa funzionare l'app senza internet e la apre subito.
   IMPORTANTE: a ogni modifica dei file aumentare il numero di COPIA,
   altrimenti il telefono continua a usare la versione vecchia. */
const COPIA = "flashcard-v2";
const CONDIVISI = "condivisi-flashcard";   // non comincia con "flashcard-": la pulizia non la tocca
const FILE = [
  "./", "index.html", "style.css", "manifest.json", "icona-192.png", "icona-512.png", "icona-piena-512.png",
  "dati.js", "ripasso.js", "zip.js", "leggi.js", "gemini.js", "mazzi.js", "studio.js", "modi.js", "crea.js", "progressi.js", "app.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(COPIA).then((c) => c.addAll(FILE.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  // cancella solo le vecchie copie di QUESTA app
  e.waitUntil(caches.keys()
    .then((nomi) => Promise.all(nomi.filter((n) => n.startsWith("flashcard-") && n !== COPIA).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (!r.url.startsWith(self.registration.scope)) return;
  // "Condividi" da un'altra app (Galleria, File, YouTube...): metto da parte e apro "Crea"
  if (r.method === "POST" && new URL(r.url).pathname.endsWith("/condividi")) { e.respondWith(riceviCondivisione(r)); return; }
  if (r.method !== "GET") return;
  e.respondWith(conCopia(r));
});
// Prima la copia nel telefono, poi internet
async function conCopia(richiesta) {
  const c = await caches.open(COPIA);
  const gia = await c.match(richiesta, { ignoreSearch: true });
  return gia || fetch(richiesta);
}
async function riceviCondivisione(richiesta) {
  try {
    const dati = await richiesta.formData();
    await caches.delete(CONDIVISI);
    const c = await caches.open(CONDIVISI);
    const meta = { title: dati.get("title") || "", text: dati.get("text") || "", url: dati.get("url") || "", file: [] };
    let i = 0;
    for (const f of dati.getAll("file")) {
      if (!f || typeof f === "string" || !f.size) continue;
      const chiave = "file-" + i++;
      await c.put(chiave, new Response(f, { headers: { "content-type": f.type || "application/octet-stream" } }));
      meta.file.push({ chiave, nome: f.name || "file", tipo: f.type || "" });
    }
    await c.put("meta", new Response(JSON.stringify(meta), { headers: { "content-type": "application/json" } }));
  } catch (e) { /* se qualcosa non va, l'app si apre lo stesso */ }
  return Response.redirect("./index.html?condiviso=1", 303);
}