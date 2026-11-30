// ============================================================================
// schemi.js — schemi della società: salva, apri, elimina, esporta, importa
// ----------------------------------------------------------------------------
// Uno schema è sempre ANIMATO (almeno 2 fotogrammi, vedi animazione.js):
//   { id, nome, categoria, aggiornato (data),
//     impostazioni: { dimensione, tipoCampo },
//     squadraInAttacco,
//     fotogrammi: [ { pezzi: [...], disegni: [...] }, ... ] }
// La categoria è una delle tre di dati.js ("categorieSchemi") e decide la
// vista: Schierati e Superiorità/inferiorità → metà campo,
// Transizione e controfughe → campo intero.
//
// DOVE STANNO GLI SCHEMI — due modi di funzionare:
//
// 1) APP SUL DISPOSITIVO (doppio clic su index.html):
//    - quelli salvati con l'app: nel browser (localStorage, chiave sotto);
//    - quelli "fissi" della società: in dati.js → "schemiSocieta"
//      (non si cancellano dall'app, hanno l'etichetta "società").
//    Per passarli a un altro allenatore: "Scarica tutti gli schemi" (file
//    .json) e, sull'altro dispositivo, "Carica schemi da file".
//
// 2) APP ONLINE (il link pubblicato su claude.ai):
//    gli schemi stanno in un ARCHIVIO CONDIVISO della pagina (la capacità
//    "db" di claude.ai, collezione "schemi"). Tutti gli allenatori con il
//    link vedono gli stessi schemi e, se hanno il permesso, possono
//    modificarli e aggiungerne: le modifiche arrivano subito a tutti.
//    Il modo 2 si accende da solo quando la pagina gira dentro claude.ai.
// ============================================================================

const CHIAVE_SCHEMI = "lavagna-pallanuoto-schemi-v1";
const FOTOGRAMMI_MINIMI = 2;
const COLLEZIONE_CONDIVISA = "schemi";

let schemiPersonali = []; // modo 1: gli schemi salvati su questo dispositivo

// Modo 2 (online): archivio condiviso
let archivio = null;          // la capacità "db" di claude.ai (null = modo 1)
let schemiCondivisi = null;   // gli schemi dell'archivio (null = non ancora arrivati)
let puoModificare = true;     // false se chi guarda può solo vedere gli schemi

function inCondivisione() {
  return archivio !== null;
}

// ---------------------------------------------------------------------------
// MEMORIA DEL DISPOSITIVO (modo 1)
// ---------------------------------------------------------------------------
function caricaSchemi() {
  try {
    const testo = localStorage.getItem(CHIAVE_SCHEMI);
    if (testo) schemiPersonali = JSON.parse(testo).filter(schemaValido);
  } catch (errore) {
    console.warn("Schemi non letti:", errore);
  }
  // Uno schema personale diventato schema della società (stesso id in dati.js)
  // viene tolto dagli schemi personali, così non compare due volte.
  const idSocieta = new Set((DATI.schemiSocieta || []).map(s => s.id));
  const prima = schemiPersonali.length;
  schemiPersonali = schemiPersonali.filter(s => !idSocieta.has(s.id));
  if (schemiPersonali.length !== prima) salvaSchemi();
}

function salvaSchemi() {
  try {
    localStorage.setItem(CHIAVE_SCHEMI, JSON.stringify(schemiPersonali));
  } catch (errore) {
    console.warn("Schemi non salvati:", errore);
    mostraAvviso("Attenzione: memoria del dispositivo piena o non disponibile");
  }
}

// ---------------------------------------------------------------------------
// ARCHIVIO CONDIVISO (modo 2, solo online)
// window.claude esiste solo quando la pagina gira dentro claude.ai:
// sul dispositivo questa funzione non fa niente.
// ---------------------------------------------------------------------------
async function avviaCondivisione() {
  if (!window.claude || typeof window.claude.use !== "function") return;
  const db = await window.claude.use("db");
  if (!db) return; // es. chi non ha fatto l'accesso: resta il modo 1
  archivio = db;

  // Chi guarda può modificare gli schemi? (null = non si sa: si prova)
  const utente = await window.claude.use("user");
  const permesso = utente ? await utente.can("data.write") : null;
  puoModificare = permesso !== false;

  // Se l'archivio non risponde entro 10 secondi, si avvisa
  const attesa = setTimeout(() => mostraAvviso("Schemi condivisi non raggiungibili per ora"), 10000);
  archivio.collection(COLLEZIONE_CONDIVISA).onSnapshot(
    istantanea => {
      if (!istantanea.metadata.fromCache) clearTimeout(attesa);
      schemiCondivisi = istantanea.docs
        .map(d => ({ ...d.data(), id: d.id }))
        .filter(schemaValido);
      // Se il pannello degli schemi è aperto, si aggiorna da solo
      if (document.getElementById("pannello-schemi").classList.contains("aperto")) riempiElencoSchemi();
    },
    errore => {
      clearTimeout(attesa);
      console.warn("Archivio schemi:", errore);
      mostraAvviso("Schemi condivisi non disponibili");
    }
  );
}

// Messaggio chiaro per un salvataggio rifiutato dall'archivio
function spiegaErroreArchivio(errore) {
  if (errore && errore.code === "invalid_argument") {
    puoModificare = false;
    return "Puoi vedere gli schemi ma non modificarli: chiedi a chi ti ha mandato il link di darti il permesso";
  }
  if (errore && errore.code === "quota_exceeded") return "Archivio degli schemi pieno: elimina qualche schema";
  return "Non sono riuscito a salvare nell'archivio condiviso. Riprova tra poco";
}

// ---------------------------------------------------------------------------
// ELENCO DEGLI SCHEMI
// ---------------------------------------------------------------------------

// Tutti gli schemi da mostrare.
//   Online: quelli dell'archivio condiviso (finché non arrivano, quelli di dati.js).
//   Sul dispositivo: prima quelli della società (dati.js), poi quelli personali.
function tuttiGliSchemi() {
  const societa = (DATI.schemiSocieta || []).filter(schemaValido).map(s => ({ ...s, societa: true }));
  if (inCondivisione()) {
    return schemiCondivisi === null ? societa : schemiCondivisi.map(s => ({ ...s, condiviso: true }));
  }
  return [...societa, ...schemiPersonali];
}

// Si può eliminare/modificare questo schema da qui?
function schemaModificabile(s) {
  if (inCondivisione()) return !!s.condiviso && puoModificare;
  return !s.societa;
}

// Controllo minimo: nome e almeno un fotogramma (o, per schemi vecchi, i pezzi).
function schemaValido(s) {
  return s && typeof s.nome === "string" &&
    ((Array.isArray(s.fotogrammi) && s.fotogrammi.length > 0) || Array.isArray(s.pezzi));
}

// I fotogrammi di uno schema (gli schemi vecchi, non animati, ne hanno uno solo)
function fotogrammiDi(s) {
  return Array.isArray(s.fotogrammi) ? s.fotogrammi : [{ pezzi: s.pezzi, disegni: s.disegni || [] }];
}

function nuovoIdSchema() {
  return "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// Uno schema "pulito" per il salvataggio (senza le etichette usate solo nel menu)
function schemaDaSalvare(s) {
  const pulito = copia(s);
  delete pulito.societa;
  delete pulito.condiviso;
  return pulito;
}

// ---------------------------------------------------------------------------
// SALVA / APRI / ELIMINA
// ---------------------------------------------------------------------------

// Salva lo schema in lavorazione (pulsante "Salva" nella barra dei fotogrammi)
// con il nome e la categoria scelti nella finestra.
//   Online: aggiorna lo schema condiviso aperto (anche uno di base), oppure
//           ne aggiunge uno nuovo all'archivio.
//   Sul dispositivo: aggiorna lo schema personale aperto, altrimenti ne crea
//           uno nuovo (partendo da uno della società, quello resta com'è).
async function salvaSchema() {
  if (!inSchema()) return;
  const nome = (Stato.nomeSchema || "").trim();
  if (!nome || !categoriaSchema(Stato.categoriaSchema)) {
    apriFinestraSchema("dettagli");
    mostraAvviso("Scegli il nome e la tipologia dello schema");
    return;
  }
  sincronizzaFotogramma();
  if (Stato.fotogrammi.length < FOTOGRAMMI_MINIMI) {
    mostraAvviso("Uno schema è animato: aggiungi almeno un secondo fotogramma con +");
    return;
  }
  const condiviso = inCondivisione();
  if (condiviso && !puoModificare) {
    mostraAvviso("Puoi vedere gli schemi ma non modificarli: chiedi a chi ti ha mandato il link di darti il permesso");
    return;
  }
  const esistenti = condiviso ? (schemiCondivisi || []) : schemiPersonali;
  const esistente = esistenti.find(s => s.id === Stato.schemaAperto);
  const daSocieta = !condiviso && !esistente && (DATI.schemiSocieta || []).some(s => s.id === Stato.schemaAperto);
  const schema = {
    id: esistente ? esistente.id : nuovoIdSchema(),
    nome,
    categoria: Stato.categoriaSchema,
    autore: (Stato.autoreSchema || "").trim(),
    aggiornato: new Date().toISOString(),
    impostazioni: {
      dimensione: Stato.impostazioni.dimensione,
      tipoCampo: Stato.impostazioni.tipoCampo
    },
    squadraInAttacco: Stato.squadraInAttacco,
    fotogrammi: copia(Stato.fotogrammi)
  };

  if (condiviso) {
    try {
      await archivio.collection(COLLEZIONE_CONDIVISA).doc(schema.id).set(schemaDaSalvare(schema));
    } catch (errore) {
      console.warn("Salvataggio condiviso non riuscito:", errore);
      mostraAvviso(spiegaErroreArchivio(errore));
      return;
    }
  } else {
    if (esistente) schemiPersonali[schemiPersonali.indexOf(esistente)] = schema;
    else schemiPersonali.push(schema);
    salvaSchemi();
  }

  Stato.schemaAperto = schema.id;
  Stato.nomeSchema = nome;
  salvaStato();
  aggiornaInterfaccia();
  chiudiPannelli();
  mostraAvviso(
    esistente ? `Schema aggiornato: ${nome}`
    : daSocieta ? `Salvato come tuo schema: ${nome} (quello della società resta uguale)`
    : condiviso ? `Schema salvato per tutti: ${nome}`
    : `Schema salvato: ${nome}`
  );
}

// Apre uno schema sul fotogramma 1, con la vista della sua categoria
// (si può annullare).
function apriSchema(id) {
  if (inRiproduzione) return;
  const s = tuttiGliSchemi().find(x => x.id === id);
  if (!s) return;
  const imp = s.impostazioni || {};
  if (DATI.campo.dimensioni.some(d => d.id === imp.dimensione)) Stato.impostazioni.dimensione = imp.dimensione;
  if (imp.tipoCampo) Stato.impostazioni.tipoCampo = imp.tipoCampo;
  const categoria = categoriaSchema(s.categoria);
  Stato.impostazioni.vista = categoria ? categoria.vista : (imp.vista || "intero");
  Stato.fotogrammi = copia(fotogrammiDi(s));
  Stato.categoriaSchema = categoria ? categoria.id : DATI.categorieSchemi[0].id;
  caricaFotogramma(0);
  Stato.squadraInAttacco = s.squadraInAttacco === "blu" ? "blu" : "rossa";
  Stato.difesaAttiva = null;
  Stato.schemaAperto = s.id;
  Stato.nomeSchema = s.nome;
  Stato.autoreSchema = typeof s.autore === "string" ? s.autore : "";
  if (strumento) scegliStrumento(null);
  chiudiPannelli();
  ridisegnaTutto();
  mostraAvviso(`Aperto: ${s.nome} · tocca ▶ per vederlo`);
}

async function eliminaSchema(id) {
  const s = tuttiGliSchemi().find(x => x.id === id);
  if (!s || !schemaModificabile(s)) return;
  const condiviso = inCondivisione();
  chiudiPannelli();
  const domanda = condiviso
    ? `Eliminare lo schema "${s.nome}" per tutti gli allenatori?`
    : `Eliminare lo schema "${s.nome}" da questo dispositivo?`;
  if (!(await chiediConferma(domanda, "Elimina"))) return;

  if (condiviso) {
    try {
      await archivio.collection(COLLEZIONE_CONDIVISA).doc(id).delete();
    } catch (errore) {
      console.warn("Eliminazione condivisa non riuscita:", errore);
      mostraAvviso(spiegaErroreArchivio(errore));
      return;
    }
  } else {
    schemiPersonali = schemiPersonali.filter(x => x.id !== id);
    salvaSchemi();
  }
  if (Stato.schemaAperto === id) {
    // Lo schema resta sulla lavagna, ma come schema nuovo non ancora salvato
    Stato.schemaAperto = null;
    salvaStato();
    aggiornaInterfaccia();
  }
  mostraAvviso(`Eliminato: ${s.nome}`);
}

// Lavagna nuova: niente schema, giocatori nelle posizioni iniziali,
// niente disegni (si può annullare). (Al momento nessun pulsante la usa.)
function nuovaLavagna() {
  if (inRiproduzione) return;
  Stato.fotogrammi = null;
  Stato.fotogrammaAttivo = 0;
  Stato.categoriaSchema = null;
  creaPezziIniziali();
  Stato.disegni = [];
  Stato.schemaAperto = null;
  Stato.nomeSchema = "Lavagna libera";
  Stato.autoreSchema = "";
  if (strumento) scegliStrumento(null);
  chiudiPannelli();
  ridisegnaTutto();
  mostraAvviso("Nuova lavagna (puoi annullare)");
}

// ---------------------------------------------------------------------------
// ESPORTA / IMPORTA (file .json)
//   Sul dispositivo: per passare gli schemi personali a un altro allenatore.
//   Online: una copia di sicurezza degli schemi condivisi, o per caricarne
//   di nuovi nell'archivio da un file.
// ---------------------------------------------------------------------------
async function esportaSchemi() {
  const daEsportare = inCondivisione() ? tuttiGliSchemi() : schemiPersonali;
  if (daEsportare.length === 0) {
    mostraAvviso("Non ci sono schemi salvati da scaricare");
    return;
  }
  const contenuto = {
    app: "lavagna-pallanuoto",
    versione: 2,
    esportato: new Date().toISOString(),
    schemi: daEsportare.map(schemaDaSalvare)
  };
  const blob = new Blob([JSON.stringify(contenuto, null, 2)], { type: "application/json" });
  const oggi = new Date().toISOString().slice(0, 10);
  await condividiOScarica(blob, `schemi-pallanuoto-${oggi}.json`, "application/json");
}

// Legge un file .json e aggiunge gli schemi: quelli con lo stesso id di uno
// già presente lo sostituiscono, gli altri vengono aggiunti.
function importaSchemi(file) {
  const lettore = new FileReader();
  lettore.onload = async () => {
    let elenco;
    try {
      const dati = JSON.parse(lettore.result);
      elenco = (Array.isArray(dati) ? dati : dati.schemi || []).filter(schemaValido);
      if (elenco.length === 0) throw new Error("nessuno schema");
    } catch (errore) {
      console.warn("Importazione non riuscita:", errore);
      mostraAvviso("Questo file non contiene schemi della lavagna");
      return;
    }
    let nuovi = 0;
    let aggiornati = 0;
    for (const s of elenco) {
      if (!s.id) s.id = nuovoIdSchema();
      const pulito = schemaDaSalvare(s);
      if (inCondivisione()) {
        // Online: ogni schema va nell'archivio condiviso, uno alla volta
        const giaPresente = (schemiCondivisi || []).some(x => x.id === pulito.id);
        try {
          await archivio.collection(COLLEZIONE_CONDIVISA).doc(pulito.id).set(pulito);
        } catch (errore) {
          console.warn("Importazione condivisa non riuscita:", errore);
          mostraAvviso(spiegaErroreArchivio(errore));
          return;
        }
        if (giaPresente) aggiornati++;
        else nuovi++;
      } else {
        const i = schemiPersonali.findIndex(x => x.id === pulito.id);
        if (i >= 0) {
          schemiPersonali[i] = pulito;
          aggiornati++;
        } else {
          schemiPersonali.push(pulito);
          nuovi++;
        }
      }
    }
    if (!inCondivisione()) salvaSchemi();
    riempiElencoSchemi();
    mostraAvviso(`Schemi caricati: ${nuovi} nuovi, ${aggiornati} aggiornati`);
  };
  lettore.readAsText(file);
}


// ---------------------------------------------------------------------------
// PANNELLI
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// FINESTRA "NUOVO SCHEMA" (nome + tipologia + partenza)
// Si usa in due modi:
//   "nuovo"    → dal pulsante Nuovo schema della cartella: crea lo schema e
//                mette i giocatori nella posizione di partenza della tipologia
//                (es. Schierati, oppure 4-2 / 3-3 per la superiorità)
//   "dettagli" → dalla matita nella barra dei fotogrammi: cambia solo nome e
//                tipologia dello schema aperto (i giocatori restano dove sono)
// ---------------------------------------------------------------------------
let modoFinestra = "nuovo";
let sezioneFinestra = "schemi"; // "schemi" oppure "esercizi"
let tipologiaScelta = null;
let partenzaScelta = 0; // indice in "partenze" della tipologia scelta

// In quale sezione del menu sta una categoria: "schemi" o "esercizi"
// (vedi "sezione" in dati.js → categorieSchemi)
function sezioneDi(idCategoria) {
  return (categoriaSchema(idCategoria) || {}).sezione || "schemi";
}
function categorieDellaSezione(sezione) {
  return DATI.categorieSchemi.filter(c => (c.sezione || "schemi") === sezione);
}

// modo: "nuovo" (Nuovo schema), "nuovo-esercizio" (Nuovo esercizio)
// oppure "dettagli" (matita della barra: nome e tipologia dello schema aperto)
function apriFinestraSchema(modo) {
  if (inRiproduzione) return;
  const esercizio = modo === "nuovo-esercizio";
  modoFinestra = modo === "dettagli" ? "dettagli" : "nuovo";
  sezioneFinestra = esercizio ? "esercizi" : modo === "dettagli" ? sezioneDi(Stato.categoriaSchema) : "schemi";
  const nuovo = modoFinestra === "nuovo";
  const perEsercizi = sezioneFinestra === "esercizi";
  chiudiPannelli();
  document.getElementById("titolo-finestra-schema").textContent =
    nuovo ? (perEsercizi ? "Nuovo esercizio" : "Nuovo schema") : (perEsercizi ? "Nome dell'esercizio" : "Nome e tipologia");
  document.getElementById("etichetta-nome-schema").textContent =
    perEsercizi ? (nuovo ? "Nome nuovo esercizio" : "Nome dell'esercizio") : (nuovo ? "Nome nuovo schema" : "Nome dello schema");
  document.getElementById("conferma-finestra-schema").textContent =
    nuovo ? (perEsercizi ? "Crea esercizio" : "Crea schema") : "Applica";
  document.getElementById("nota-finestra-schema").hidden = !nuovo;
  document.getElementById("nota-finestra-schema").textContent = perEsercizi
    ? "Si parte con la vasca vuota a campo intero: aggiungi giocatori e materiale, poi i fotogrammi con + nella barra in basso."
    : "I giocatori si mettono nella posizione di partenza (fotogramma 1): poi aggiungi i fotogrammi con + nella barra in basso.";
  const campoNome = document.getElementById("nome-nuovo-schema");
  campoNome.placeholder = perEsercizi ? "Es. Passaggi a triangolo con 3 coni" : "Es. Superiorità con tiro dal palo";
  campoNome.value = nuovo ? "" : Stato.nomeSchema;
  // Allenatore: per uno schema nuovo si propone l'ultimo nome scritto
  document.getElementById("autore-schema").value = nuovo ? ultimoAutore() : (Stato.autoreSchema || "");
  // Se nella sezione c'è una sola categoria (Esercizi) è già scelta e non si mostra
  const categorie = categorieDellaSezione(sezioneFinestra);
  tipologiaScelta = nuovo ? (categorie.length === 1 ? categorie[0].id : null) : Stato.categoriaSchema;
  partenzaScelta = 0;
  document.getElementById("sezione-tipologia").hidden = categorie.length < 2;
  disegnaTipologie();
  document.getElementById("finestra-schema").hidden = false;
  campoNome.focus();
}

function chiudiFinestraSchema() {
  document.getElementById("finestra-schema").hidden = true;
  document.getElementById("nome-nuovo-schema").blur();
}

function scegliTipologia(id) {
  tipologiaScelta = id;
  partenzaScelta = 0; // la prima partenza è quella proposta
  disegnaTipologie();
}

function scegliPartenza(indice) {
  partenzaScelta = indice;
  disegnaTipologie();
}

// I tre pulsanti delle tipologie (le categorie di dati.js) e, sotto,
// i pulsanti della partenza se la tipologia ne ha più di una.
function disegnaTipologie() {
  const contenitore = document.getElementById("tipologie-schema");
  contenitore.replaceChildren();
  for (const c of categorieDellaSezione(sezioneFinestra)) {
    const b = document.createElement("button");
    b.dataset.tipologia = c.id;
    b.classList.toggle("scelto", c.id === tipologiaScelta);
    b.innerHTML = `<span class="voce">${c.nome}<small>${c.vista === "meta" ? "metà campo" : "campo intero"}</small></span>`;
    contenitore.appendChild(b);
  }

  // Partenza: solo quando si crea uno schema e la tipologia ha più scelte
  const partenze = (categoriaSchema(tipologiaScelta) || {}).partenze || [];
  const sezione = document.getElementById("sezione-partenza");
  sezione.hidden = modoFinestra !== "nuovo" || partenze.length < 2;
  const pulsanti = document.getElementById("partenze-schema");
  pulsanti.replaceChildren();
  partenze.forEach((p, i) => {
    const b = document.createElement("button");
    b.dataset.partenza = i;
    b.textContent = p.nome;
    b.classList.toggle("scelto", i === partenzaScelta);
    pulsanti.appendChild(b);
  });
}

// Mette i giocatori nella partenza scelta (una formazione di dati.js, con la
// sua difesa) senza animazione: diventerà il fotogramma 1 del nuovo schema.
function preparaPartenza(categoria) {
  const partenza = (categoria.partenze || [])[partenzaScelta];
  if (!partenza) return true; // nessuna partenza: si usa la lavagna com'è
  if (partenza.vuota) {
    // Esercizi: si parte con la vasca vuota (solo il pallone)
    Stato.pezzi = Stato.pezzi.filter(p => p.tipo === "pallone");
    Stato.difesaAttiva = null;
  } else if (!applicaFormazioneSubito(partenza.formazione)) {
    mostraAvviso(`${partenza.nome}: non disponibile su questo campo`);
    return false;
  }
  Stato.disegni = []; // si parte puliti, senza frecce
  return true;
}

// "Crea schema" / "Applica"
function confermaFinestraSchema() {
  const campoNome = document.getElementById("nome-nuovo-schema");
  const nome = campoNome.value.trim();
  if (!nome) {
    mostraAvviso("Scrivi il nome dello schema");
    campoNome.focus();
    return;
  }
  if (!categoriaSchema(tipologiaScelta)) {
    mostraAvviso("Scegli la tipologia");
    return;
  }
  const autore = document.getElementById("autore-schema").value.trim();
  ricordaAutore(autore);
  if (modoFinestra === "nuovo") {
    if (!preparaPartenza(categoriaSchema(tipologiaScelta))) return;
    chiudiFinestraSchema();
    iniziaSchema(tipologiaScelta, nome, autore);
  } else {
    chiudiFinestraSchema();
    Stato.nomeSchema = nome;
    Stato.autoreSchema = autore;
    cambiaCategoriaSchema(tipologiaScelta); // ridisegna e salva
    mostraAvviso("Ricordati di salvare lo schema");
  }
}

// ---------------------------------------------------------------------------
// ALLENATORE che ha creato lo schema: etichetta ("tag") colorata
// ---------------------------------------------------------------------------

// L'ultimo nome scritto si ricorda nel browser, così non va riscritto ogni volta
const CHIAVE_AUTORE = "lavagna-pallanuoto-allenatore";
function ultimoAutore() {
  try { return localStorage.getItem(CHIAVE_AUTORE) || ""; } catch (errore) { return ""; }
}
function ricordaAutore(nome) {
  try { if (nome) localStorage.setItem(CHIAVE_AUTORE, nome); } catch (errore) { /* niente */ }
}

// Ogni allenatore ha sempre lo stesso colore: si calcola dal nome
// (stesso nome → stesso numero → stesso colore della lista).
const COLORI_AUTORI = ["#f59e0b", "#10b981", "#a78bfa", "#ec4899", "#06b6d4", "#f97316", "#84cc16", "#60a5fa"];
function coloreAutore(nome) {
  const chiave = nome.trim().toLowerCase();
  let numero = 0;
  for (const lettera of chiave) numero = (numero * 31 + lettera.codePointAt(0)) % 100003;
  return COLORI_AUTORI[numero % COLORI_AUTORI.length];
}

// Riempie un'etichetta con il nome dell'allenatore e il suo colore
// (se il nome manca l'etichetta si nasconde)
function coloraTagAutore(elemento, nome) {
  const testo = (nome || "").trim();
  elemento.hidden = !testo;
  if (!testo) return;
  const colore = coloreAutore(testo);
  elemento.textContent = testo;
  elemento.style.color = colore;
  elemento.style.borderColor = colore;
  elemento.style.background = colore + "26"; // stesso colore, quasi trasparente
}

// Cartelle aperte nel pannello Schemi (si ricordano finché l'app è aperta)
const cartelleAperte = new Set();
function ricordaCartella(id, aperta) {
  if (aperta) cartelleAperte.add(id);
  else cartelleAperte.delete(id);
}

// Pannello "Schemi" (barra destra): una CARTELLA per categoria (si apre e si
// chiude toccandola) con dentro i suoi schemi, della società e personali.
// Due sezioni: Schemi (Schierati, Superiorità o inferiorità, Transizione)
// ed Esercizi (cartella Esercizi), ognuna con il suo pulsante "Nuovo".
function riempiElencoSchemi() {
  const schemi = tuttiGliSchemi();
  // Una cartella per categoria della sezione, con i suoi schemi
  const cartelleDi = sezione => categorieDellaSezione(sezione)
    .map(c => ({ id: c.id, nome: c.nome, schemi: schemi.filter(s => s.categoria === c.id) }));

  // Sezione Schemi: le sue categorie, più "Altri" solo se serve
  const cartelleSchemi = cartelleDi("schemi");
  const altri = schemi.filter(s => !categoriaSchema(s.categoria));
  if (altri.length > 0) cartelleSchemi.push({ id: "altri", nome: "Altri", schemi: altri });

  // La cartella dello schema aperto si apre da sola
  const aperto = schemi.find(s => s.id === Stato.schemaAperto);
  if (aperto) cartelleAperte.add(categoriaSchema(aperto.categoria) ? aperto.categoria : "altri");

  disegnaCartelle(document.getElementById("elenco-schemi"), cartelleSchemi);
  disegnaCartelle(document.getElementById("elenco-esercizi"), cartelleDi("esercizi"));
}

// Disegna le cartelle (che si aprono e chiudono) dentro "contenitore"
function disegnaCartelle(contenitore, cartelle) {
  contenitore.replaceChildren();
  for (const cartella of cartelle) {
    const intestazione = document.createElement("button");
    intestazione.dataset.tendina = cartella.id;
    intestazione.dataset.cartella = cartella.id;
    intestazione.className = "cartella";
    intestazione.classList.toggle("aperta", cartelleAperte.has(cartella.id));
    intestazione.innerHTML =
      '<svg class="icona" viewBox="0 0 24 24"><path d="M4 6.5h6l2 2h8V19H4z"/></svg>' +
      `<span class="nome-cartella"></span><small>${cartella.schemi.length}</small>` +
      '<svg class="freccia" viewBox="0 0 24 24" width="18" height="18"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    intestazione.querySelector(".nome-cartella").textContent = cartella.nome;
    const dentro = document.createElement("div");
    dentro.className = "tendina";
    contenitore.append(intestazione, dentro);

    if (cartella.schemi.length === 0) {
      const vuota = document.createElement("p");
      vuota.className = "nota";
      vuota.textContent = "Nessuno schema in questa cartella.";
      dentro.appendChild(vuota);
      continue;
    }
    cartella.schemi.sort((a, b) => a.nome.localeCompare(b.nome, "it"));
    for (const s of cartella.schemi) {
      const riga = document.createElement("div");
      riga.className = "riga-schema";
      const apri = document.createElement("button");
      apri.dataset.apriSchema = s.id;
      apri.classList.toggle("scelto", s.id === Stato.schemaAperto);
      apri.innerHTML = `<span class="voce"></span><span class="tag-autore" hidden></span><small></small>`;
      apri.querySelector(".voce").textContent = s.nome;
      coloraTagAutore(apri.querySelector(".tag-autore"), s.autore);
      apri.querySelector("small").textContent = (s.societa ? "società · " : "") + `${fotogrammiDi(s).length} fot.`;
      riga.appendChild(apri);
      if (schemaModificabile(s)) {
        const elimina = document.createElement("button");
        elimina.dataset.eliminaSchema = s.id;
        elimina.className = "elimina";
        elimina.title = "Elimina";
        elimina.innerHTML = '<svg class="icona" viewBox="0 0 24 24"><path d="M4.5 7h15M10 7V4.5h4V7M6.5 7l1 13h9l1-13"/></svg>';
        riga.appendChild(elimina);
      }
      dentro.appendChild(riga);
    }
  }
}
