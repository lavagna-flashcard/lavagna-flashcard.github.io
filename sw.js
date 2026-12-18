/* Fa funzionare l'app senza internet e la apre subito.
   IMPORTANTE: a ogni modifica dei file aumentare il numero di COPIA,
   altrimenti il telefono continua a usare la versione vecchia. */
const COPIA = "flashcard-v1";
const FILE = [
  "./", "index.html", "style.css", "manifest.json", "icona-192.png", "icona-512.png", "icona-piena-512.png",
  "dati.js", "ripasso.js", "mazzi.js", "studio.js", "progressi.js", "app.js",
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
  if (r.method !== "GET" || !r.url.startsWith(self.registration.scope)) return;
  e.respondWith(conCopia(r));
});
// Prima la copia nel telefono, poi internet
async function conCopia(richiesta) {
  const c = await caches.open(COPIA);
  const gia = await c.match(richiesta, { ignoreSearch: true });
  return gia || fetch(richiesta);
}
