// ============================================================================
// app.js — avvio dell'app e collegamento dei pulsanti
// ----------------------------------------------------------------------------
// Qui non si disegna nulla direttamente: si leggono i tocchi sui pulsanti,
// si cambia lo Stato e si chiama ridisegnaTutto().
// ============================================================================

// Ridisegna campo e pezzi, aggiorna i pulsanti e salva.
function ridisegnaTutto() {
  // Alcune dimensioni di campo obbligano il tipo di campo
  // (il campo piccoli è sempre PallanuotoItalia, vedi "tipoCampo" in dati.js)
  const tipoObbligato = campoScelto().tipoCampo;
  if (tipoObbligato) Stato.impostazioni.tipoCampo = tipoObbligato;
  aggiornaVista();
  disegnaCampo();
  disegnaDisegni();
  disegnaPezzi();
  aggiornaInterfaccia();
  salvaStato();
}

// Evidenzia le opzioni scelte nei pannelli e nelle barre.
function aggiornaInterfaccia() {
  document.querySelectorAll("[data-imposta]").forEach(bottone => {
    const chiave = bottone.dataset.imposta;
    bottone.classList.toggle("scelto", String(Stato.impostazioni[chiave]) === bottone.dataset.valore);
  });
  // Tipo di campo obbligato (campo piccoli): l'altra scelta è spenta
  const tipoObbligato = campoScelto().tipoCampo;
  document.querySelectorAll('[data-imposta="tipoCampo"]').forEach(b => {
    b.disabled = !!tipoObbligato && b.dataset.valore !== tipoObbligato;
  });
  document.getElementById("nota-tipo-campo").hidden = !tipoObbligato;
  // Pulsante Linee: barrato quando le linee sono nascoste
  const lineeNascoste = Stato.impostazioni.linee === "no";
  const pulsanteLinee = document.getElementById("pulsante-linee");
  pulsanteLinee.classList.toggle("linee-nascoste", lineeNascoste);
  pulsanteLinee.title = lineeNascoste ? "Mostra le linee in acqua" : "Nascondi le linee in acqua";
  // Pulsante Vista: il titolo dice cosa succede toccandolo
  document.getElementById("pulsante-vista").title =
    Stato.impostazioni.vista === "meta" ? "Passa al campo intero" : "Passa a metà campo";
  document.querySelector('[data-azione="numeri"]').classList.toggle("attivo", modalitaNumeri);
  document.getElementById("testo-nome-schema").textContent = Stato.nomeSchema;
  coloraTagAutore(document.getElementById("tag-autore-schema"), inSchema() ? Stato.autoreSchema : "");
  const nomi = { rossa: "rossi", blu: "blu" };
  document.getElementById("info-attacco").textContent =
    `Attaccano i ${nomi[Stato.squadraInAttacco]}, difendono i ${nomi[squadraInDifesa()]}. Per scambiarli usa "Inverti squadre".`;
  document.getElementById("info-superiorita").textContent =
    `I ${nomi[Stato.squadraInAttacco]} attaccano con un uomo in più: un difensore dei ${nomi[squadraInDifesa()]} viene tolto (espulso).`;
  // Uomo in più / in meno: solo sul campo regolamentare (per i piccoli non esiste)
  document.getElementById("pulsante-superiorita").hidden = !campoScelto().superiorita;

  // Disegno: matita accesa se c'è uno strumento attivo, strumento e colore scelti,
  // annulla/ripeti spenti se non c'è niente da annullare/ripetere
  document.getElementById("pulsante-disegno").classList.toggle("attivo", !!strumento);
  document.querySelectorAll("[data-strumento]").forEach(b => {
    b.classList.toggle("scelto", (b.dataset.strumento === "sposta" ? null : b.dataset.strumento) === strumento);
  });
  document.querySelectorAll("[data-colore]").forEach(b => b.classList.toggle("scelto", b.dataset.colore === coloreDisegno));
  document.querySelector('[data-azione="annulla"]').disabled = Storia.passati.length === 0;
  document.querySelector('[data-azione="ripeti"]').disabled = Storia.futuri.length === 0;

  // Schemi animati: barra dei fotogrammi in basso
  aggiornaBarraFotogrammi();
}

// Annulla o ripeti l'ultima modifica (pedine, formazioni, numeri, disegni).
function annullaORipeti(indietro) {
  if (inRiproduzione) return;
  const fatto = indietro ? annulla() : ripeti();
  if (!fatto) return;
  tracciaInCorso = null;
  ridisegnaTutto();
}

// ---------------------------------------------------------------------------
// PANNELLI (i menu che si aprono accanto alle barre)
// ---------------------------------------------------------------------------
function chiudiPannelli() {
  document.querySelectorAll(".pannello.aperto").forEach(p => p.classList.remove("aperto"));
  document.querySelectorAll(".barra button.aperto").forEach(b => b.classList.remove("aperto"));
}

function apriPannello(id, bottone) {
  const pannello = document.getElementById(id);
  const eraAperto = pannello.classList.contains("aperto");
  chiudiPannelli();
  if (eraAperto) return; // secondo tocco sulla stessa icona = chiudi

  aggiornaInterfaccia(); // es. annulla/ripeti accesi o spenti
  if (id === "pannello-schemi") riempiElencoSchemi();
  pannello.classList.add("aperto");
  bottone.classList.add("aperto");

  posizionaPannello(pannello, bottone);
}

// Mette il pannello accanto all'icona, dalla parte del campo:
//   schermo orizzontale → barre ai lati, pannello a destra o a sinistra dell'icona;
//   schermo verticale   → barre sopra e sotto, pannello sotto o sopra l'icona.
// Se il pannello è più alto dello spazio libero, si accorcia e scorre.
function posizionaPannello(pannello, bottone) {
  const r = bottone.getBoundingClientRect();
  const margine = 10;
  const barraSinistra = bottone.closest(".barra").id === "barra-sinistra";
  pannello.style.left = pannello.style.right = pannello.style.top = pannello.style.maxHeight = "";

  if (schermoVerticale) {
    // Barra sinistra = in alto (pannello sotto), barra destra = in basso (pannello sopra)
    const spazio = barraSinistra ? window.innerHeight - r.bottom - 2 * margine : r.top - 2 * margine;
    pannello.style.maxHeight = `${Math.max(160, spazio)}px`;
    const larghezza = pannello.offsetWidth;
    const altezza = pannello.offsetHeight;
    const left = Math.min(Math.max(margine, r.left + r.width / 2 - larghezza / 2), window.innerWidth - larghezza - margine);
    pannello.style.left = `${left}px`;
    pannello.style.top = `${barraSinistra ? r.bottom + margine : r.top - altezza - margine}px`;
  } else {
    pannello.style.maxHeight = `${window.innerHeight - 2 * margine}px`;
    pannello.style.left = barraSinistra ? `${r.right + margine}px` : "";
    pannello.style.right = barraSinistra ? "" : `${window.innerWidth - r.left + margine}px`;
    const altezza = pannello.offsetHeight;
    const top = Math.min(Math.max(margine, r.top + r.height / 2 - altezza / 2), window.innerHeight - altezza - margine);
    pannello.style.top = `${top}px`;
  }
}

// Schermo verticale o orizzontale? Se cambia (il tablet è stato girato),
// le barre si spostano (classe "verticale" sul body, vedi stile.css) e il
// campo si ridisegna. Pedine e frecce sono in metri: restano al loro posto.
function aggiornaOrientamento() {
  const verticale = window.innerHeight > window.innerWidth;
  document.body.classList.toggle("verticale", verticale);
  if (verticale === schermoVerticale) return false;
  schermoVerticale = verticale;
  return true;
}

// ---------------------------------------------------------------------------
// CAMBIO DELLE IMPOSTAZIONI
// ---------------------------------------------------------------------------
async function cambiaImpostazione(chiave, valore) {
  const imp = Stato.impostazioni;

  if (chiave === "dimensione") {
    // Cambiare campo cambia anche il numero di giocatori (7 o 6):
    // i giocatori tornano nelle posizioni iniziali del nuovo campo.
    if (valore === imp.dimensione) return;
    chiudiPannelli();
    const avviso = inSchema()
      ? "Cambiando le dimensioni del campo lo schema aperto viene chiuso e i giocatori tornano nelle posizioni iniziali."
      : "Cambiando le dimensioni del campo i giocatori tornano nelle posizioni iniziali.";
    if (!(await chiediConferma(avviso, "Cambia campo"))) return;
    imp.dimensione = valore;
    creaPezziIniziali();
    Stato.disegni = []; // i disegni erano fatti per l'altro campo
    if (inSchema()) {
      // anche i fotogrammi erano fatti per l'altro campo
      Stato.fotogrammi = null;
      Stato.categoriaSchema = null;
      Stato.schemaAperto = null;
      Stato.nomeSchema = "Lavagna libera";
      Stato.autoreSchema = "";
    }
  } else {
    imp[chiave] = valore;
  }
  ridisegnaTutto();
}

// ---------------------------------------------------------------------------
// ELENCO DELLE FORMAZIONI in un pannello
// Prende da dati.js le formazioni che passano il "filtro", le raggruppa per
// categoria e poi Attacco/Difesa. Quelle con lo stesso "gruppo" vanno in un
// menu a tendina (un pulsante che apre/chiude un contenitore con le varianti).
// ---------------------------------------------------------------------------
function riempiElencoFormazioni(contenitore, filtro) {
  const formazioni = DATI.formazioni.filter(f => !f.nascosta && filtro(f));
  const categorie = [...new Set(formazioni.map(f => f.categoria))];
  for (const categoria of categorie) {
    for (const parte of ["attacco", "difesa"]) {
      const gruppo = formazioni.filter(f => f.categoria === categoria && f.squadra === parte);
      if (gruppo.length === 0) continue;
      const titolo = document.createElement("h3");
      titolo.textContent = `${categoria} · ${parte === "attacco" ? "Attacco" : "Difesa"}`;
      contenitore.appendChild(titolo);
      const tendine = new Map(); // nome del gruppo → contenitore della tendina
      for (const f of gruppo) {
        let genitore = contenitore;
        if (f.gruppo) {
          if (!tendine.has(f.gruppo)) {
            const apri = document.createElement("button");
            apri.dataset.tendina = f.gruppo;
            apri.innerHTML = `${f.gruppo}<svg class="freccia" viewBox="0 0 24 24" width="18" height="18">` +
              `<path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
            const tendina = document.createElement("div");
            tendina.className = "tendina";
            contenitore.append(apri, tendina);
            tendine.set(f.gruppo, tendina);
          }
          genitore = tendine.get(f.gruppo);
        }
        const b = document.createElement("button");
        b.dataset.formazione = f.id;
        b.textContent = f.nome;
        genitore.appendChild(b);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// USO OFFLINE
// Sul sito (https://…) registra sw.js, che salva una copia dell'app nel
// browser: dopo la prima apertura la lavagna funziona anche senza internet.
// Con il doppio clic (file://) e dentro claude.ai non serve e non si può.
// ---------------------------------------------------------------------------
function attivaUsoOffline() {
  if (!("serviceWorker" in navigator)) return;
  if (!location.protocol.startsWith("http") || window.claude) return;
  navigator.serviceWorker.register("sw.js").catch(errore => {
    console.warn("Uso offline non disponibile:", errore);
  });
}

// ---------------------------------------------------------------------------
// AVVIO
// ---------------------------------------------------------------------------
function avvia() {
  caricaStato();
  caricaSchemi();
  avviaCondivisione(); // solo online (dentro claude.ai): schemi condivisi tra allenatori
  attivaUsoOffline();

  // Elenco delle dimensioni del campo, preso da dati.js
  // (nome in grande, misure e giocatori in piccolo sotto)
  const elenco = document.getElementById("elenco-dimensioni");
  for (const d of DATI.campo.dimensioni) {
    const b = document.createElement("button");
    b.dataset.imposta = "dimensione";
    b.dataset.valore = d.id;
    b.innerHTML = `<span class="voce">${d.nome}<small>${d.lunghezza} × ${d.larghezza} m · ${d.giocatori} contro ${d.giocatori}</small></span>`;
    elenco.appendChild(b);
  }

  // Elenco delle formazioni, preso da dati.js (vedi riempiElencoFormazioni).
  // Le formazioni "Superiorità" vanno nel pannello Uomo in più, le altre in Formazioni.
  // Quelle con "nascosta": true non compaiono in nessun menu.
  riempiElencoFormazioni(document.getElementById("elenco-formazioni"), f => f.categoria !== "Superiorità");
  riempiElencoFormazioni(document.getElementById("elenco-superiorita"), f => f.categoria === "Superiorità");

  // Pallini dei colori per i disegni, presi da disegno.js
  const colori = document.getElementById("colori-disegno");
  for (const colore of COLORI_DISEGNO) {
    const b = document.createElement("button");
    b.dataset.colore = colore;
    b.style.background = colore;
    b.title = "Colore";
    colori.appendChild(b);
  }

  // Frecce e penna: ascolta il dito sul campo quando uno strumento è attivo
  attivaDisegno();

  // Un solo "ascoltatore" per tutti i clic: guarda quale pulsante è stato toccato
  document.addEventListener("click", evento => {
    const bottone = evento.target.closest("button");
    if (!bottone) return;
    const d = bottone.dataset;

    // Durante la riproduzione di uno schema si può solo fermarla
    if (inRiproduzione && d.azione !== "riproduci") {
      mostraAvviso("Ferma prima la riproduzione (■)");
      return;
    }

    if (d.numero) scegliNumero(d.numero);
    else if (d.formazione) applicaFormazione(d.formazione);
    else if (d.tendina) {
      // apre/chiude il menu a tendina (o la cartella degli schemi)
      bottone.classList.toggle("aperta");
      if (d.cartella) ricordaCartella(d.cartella, bottone.classList.contains("aperta"));
    }
    else if (d.pannello) apriPannello(d.pannello, bottone);
    else if (d.imposta) cambiaImpostazione(d.imposta, d.valore);
    else if (d.aggiungi) { aggiungiPezzo(d.aggiungi, d.squadra, d.variante); chiudiPannelli(); }
    else if (d.arrivo) mostraAvviso(`${d.arrivo}: in arrivo nei prossimi passi`);
    else if (d.azione === "inverti") { invertiSquadre(); aggiornaInterfaccia(); mostraAvviso("Squadre invertite"); }
    else if (d.azione === "vista") {
      // Un tocco: da campo intero a metà campo e viceversa
      const nuova = Stato.impostazioni.vista === "meta" ? "intero" : "meta";
      cambiaImpostazione("vista", nuova);
      mostraAvviso(nuova === "meta" ? "Metà campo" : "Campo intero");
    }
    else if (d.azione === "linee") {
      // Un tocco: nasconde o rimostra metà campo, linee dei 2 m e linea verde
      const nuove = Stato.impostazioni.linee === "no" ? "si" : "no";
      cambiaImpostazione("linee", nuove);
      salvaStato();
      mostraAvviso(nuove === "no" ? "Linee in acqua nascoste" : "Linee in acqua visibili");
    }
    else if (d.azione === "numeri") {
      if (!modalitaNumeri && strumento) scegliStrumento(null); // numeri e disegno non insieme
      attivaModalitaNumeri(!modalitaNumeri);
      aggiornaInterfaccia();
    }
    else if (d.strumento) { scegliStrumento(d.strumento === "sposta" ? null : d.strumento); chiudiPannelli(); }
    else if (d.colore) { coloreDisegno = d.colore; aggiornaInterfaccia(); }
    else if (d.azione === "annulla") annullaORipeti(true);
    else if (d.azione === "ripeti") annullaORipeti(false);
    else if (d.azione === "cancella-disegni") { cancellaTuttiDisegni(); aggiornaInterfaccia(); }
    else if (d.azione === "esporta") esportaPNG();
    // Schemi della società (schemi.js)
    else if (d.apriSchema) apriSchema(d.apriSchema);
    else if (d.eliminaSchema) eliminaSchema(d.eliminaSchema);
    // Finestra "Nuovo schema" / "Nome e tipologia"
    else if (d.azione === "apri-nuovo-schema") apriFinestraSchema("nuovo");
    else if (d.azione === "apri-nuovo-esercizio") apriFinestraSchema("nuovo-esercizio");
    else if (d.azione === "dettagli-schema") apriFinestraSchema("dettagli");
    else if (d.tipologia) scegliTipologia(d.tipologia);
    else if (d.partenza !== undefined) scegliPartenza(Number(d.partenza));
    else if (d.azione === "conferma-finestra") confermaFinestraSchema();
    else if (d.azione === "chiudi-finestra") chiudiFinestraSchema();
    else if (d.conferma) rispondiConferma(d.conferma === "si");
    // Barra dei fotogrammi: salva e chiudi lo schema
    else if (d.azione === "salva-schema") salvaSchema();
    else if (d.azione === "chiudi-schema") chiudiSchema();
    else if (d.azione === "nuova-lavagna") nuovaLavagna();
    // Schemi animati: barra dei fotogrammi (animazione.js)
    else if (d.fotogramma !== undefined) vaiAFotogramma(Number(d.fotogramma));
    else if (d.azione === "riproduci") riproduci();
    else if (d.azione === "aggiungi-fotogramma") aggiungiFotogramma();
    else if (d.azione === "elimina-fotogramma") eliminaFotogramma();
    // Commento del fotogramma
    else if (d.azione === "commento-fotogramma") apriCommento();
    else if (d.azione === "salva-commento") salvaCommento();
    else if (d.azione === "chiudi-commento") chiudiCommento();
    else if (d.azione === "esporta-schemi") esportaSchemi();
    else if (d.azione === "importa-schemi") document.getElementById("file-schemi").click();
  });

  // File scelto con "Carica schemi da file"
  const sceltaFile = document.getElementById("file-schemi");
  sceltaFile.addEventListener("change", () => {
    if (sceltaFile.files[0]) importaSchemi(sceltaFile.files[0]);
    sceltaFile.value = ""; // così si può ricaricare lo stesso file
  });

  // Invio nella casella del nome = conferma la finestra
  document.getElementById("nome-nuovo-schema").addEventListener("keydown", evento => {
    if (evento.key === "Enter") confermaFinestraSchema();
  });

  // Tocco sullo sfondo scuro fuori dalla finestra = chiudi la finestra
  document.getElementById("finestra-schema").addEventListener("click", evento => {
    if (evento.target.id === "finestra-schema") chiudiFinestraSchema();
  });
  document.getElementById("finestra-commento").addEventListener("click", evento => {
    if (evento.target.id === "finestra-commento") chiudiCommento();
  });
  document.getElementById("finestra-conferma").addEventListener("click", evento => {
    if (evento.target.id === "finestra-conferma") rispondiConferma(false);
  });

  // Tastiera (sul computer): Esc chiude il pannello, Cmd/Ctrl+Z annulla,
  // Cmd/Ctrl+Maiusc+Z ripete
  document.addEventListener("keydown", evento => {
    if (evento.key === "Escape") {
      chiudiCommento();
      chiudiPannelli();
      chiudiFinestraSchema();
      if (!document.getElementById("finestra-conferma").hidden) rispondiConferma(false);
    }
    const scrivendo = evento.target.closest("input, textarea");
    if (!scrivendo && (evento.metaKey || evento.ctrlKey) && evento.key.toLowerCase() === "z") {
      evento.preventDefault();
      annullaORipeti(!evento.shiftKey);
    }
  });

  // Tocco fuori da un pannello = chiudi il pannello
  document.addEventListener("pointerdown", evento => {
    if (!evento.target.closest(".pannello, [data-pannello]")) chiudiPannelli();
  });
  // Rotazione del dispositivo o finestra ridimensionata
  window.addEventListener("resize", () => {
    chiudiPannelli();
    if (aggiornaOrientamento() && !inRiproduzione) {
      aggiornaVista();
      disegnaCampo();
      disegnaDisegni();
      disegnaPezzi();
    }
  });
  aggiornaOrientamento();

  ridisegnaTutto();
}

avvia();
