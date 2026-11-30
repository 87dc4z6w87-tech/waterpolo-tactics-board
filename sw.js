// ============================================================================
// sw.js — "service worker": fa funzionare la lavagna anche SENZA INTERNET
// ----------------------------------------------------------------------------
// Che cos'è: un piccolo programma che il browser tiene da parte per il sito.
// Alla prima apertura (con internet) salva una copia di tutti i file
// dell'app; dopo, se internet non c'è, la lavagna si apre dalla copia.
//
// Come si aggiorna: con internet ogni file viene chiesto al sito (così si
// vede subito la versione nuova) e la copia viene aggiornata. Se internet
// non c'è, o risponde dopo più di 3 secondi (bordo vasca!), si usa la copia.
//
// Funziona solo dal sito (https://… o http://localhost), non con il doppio
// clic sul file: lì non serve, i file sono già sul computer.
// Gli schemi salvati restano nel browser (localStorage), quindi ci sono
// anche offline.
// ============================================================================

// Cambiando questo nome si butta la vecchia copia (di solito non serve:
// i file si aggiornano da soli)
const NOME_COPIA = "lavagna-pallanuoto-v2";

// I file dell'app da salvare subito alla prima apertura
const FILE_APP = [
  "./",
  "index.html",
  "stile.css",
  "dati.js",
  "manifest.webmanifest",
  "icone/icona-180.png",
  "icone/icona-192.png",
  "icone/icona-512.png",
  "js/utilita.js",
  "js/stato.js",
  "js/campo.js",
  "js/giocatori.js",
  "js/materiale.js",
  "js/formazioni.js",
  "js/disegno.js",
  "js/esporta.js",
  "js/animazione.js",
  "js/schemi.js",
  "js/app.js"
];

// Installazione: salva la copia di tutti i file
self.addEventListener("install", evento => {
  evento.waitUntil(
    caches.open(NOME_COPIA).then(copia => copia.addAll(FILE_APP)).then(() => self.skipWaiting())
  );
});

// Attivazione: cancella le copie con un nome vecchio
self.addEventListener("activate", evento => {
  evento.waitUntil(
    caches.keys()
      .then(nomi => Promise.all(nomi.filter(n => n !== NOME_COPIA).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

const ATTESA_MASSIMA = 3000; // millisecondi prima di arrendersi e usare la copia

// Ogni richiesta di un file dell'app: prima internet (con un limite di tempo),
// poi la copia salvata.
self.addEventListener("fetch", evento => {
  const richiesta = evento.request;
  if (richiesta.method !== "GET" || new URL(richiesta.url).origin !== self.location.origin) return;

  evento.respondWith(
    caches.open(NOME_COPIA).then(async copia => {
      const daInternet = fetch(richiesta).then(risposta => {
        if (risposta.ok) copia.put(richiesta, risposta.clone()); // aggiorna la copia
        return risposta;
      });
      const troppoLento = new Promise(risolvi => setTimeout(risolvi, ATTESA_MASSIMA, null));
      try {
        const risposta = await Promise.race([daInternet, troppoLento]);
        if (risposta) return risposta;
      } catch (errore) {
        // niente internet: si usa la copia qui sotto
      }
      const salvata = await copia.match(richiesta, { ignoreSearch: true });
      return salvata || daInternet; // senza copia si aspetta comunque internet
    })
  );
});
