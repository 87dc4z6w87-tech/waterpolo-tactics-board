// ============================================================================
// materiale.js — materiale da allenamento: palle mediche, coni, porte, corsie
// ----------------------------------------------------------------------------
// Il materiale sta in Stato.pezzi insieme ai giocatori, con un "tipo" diverso:
//   { id, tipo: "pallaMedica", x, y }
//   { id, tipo: "cono", variante: "giallo" | "rosso", x, y }
//   { id, tipo: "porta", variante: "piccola" | "grande", angolo: 0|90|180|270, x, y }
//   { id, tipo: "corsia", verso: "lungo" | "largo", x, y }
// x, y = centro dell'oggetto, in metri nella vasca (come i giocatori).
// Si trascina come una pedina e si toglie portandolo fuori dal campo.
//   - Un tocco (senza trascinare) su porta o corsia la GIRA di 90°.
//   - I coni vicino al bordo della vasca si "agganciano" alla linea.
//   - La corsia va sempre da bordo a bordo: "lungo" = parallela ai lati
//     lunghi (da porta a porta), "largo" = attraversa la vasca. Si sposta
//     solo di traverso; per toglierla si trascina oltre il bordo.
// Misure e colori in dati.js → "materiale".
// ============================================================================

const TIPI_MATERIALE = ["pallaMedica", "cono", "porta", "corsia"];

function eMateriale(pezzo) {
  return TIPI_MATERIALE.includes(pezzo.tipo);
}

// Ordine di disegno: corsie sotto a tutto, poi porte, coni, palle mediche,
// giocatori, e il pallone sopra a tutto.
function livelloDisegno(pezzo) {
  return { corsia: 0, porta: 1, cono: 2, pallaMedica: 3, pallone: 5 }[pezzo.tipo] ?? 4;
}

// Disegna il materiale dentro il gruppo g (già spostato nel centro dell'oggetto).
// Le forme si calcolano in metri nella vasca e si convertono in coordinate
// dello schermo, così sono giuste anche a metà campo e con il campo ruotato.
function disegnaMateriale(g, pezzo) {
  const M = DATI.materiale;
  // Punto (dx, dy) in metri, relativo al centro → coordinate relative sullo schermo
  const [cx, cy] = Vista.aSchermo(pezzo.x, pezzo.y);
  const relativo = (dx, dy) => {
    const [sx, sy] = Vista.aSchermo(pezzo.x + dx, pezzo.y + dy);
    return [sx - cx, sy - cy];
  };

  if (pezzo.tipo === "pallaMedica") {
    // Palla medica vista dall'alto: cuoio marrone con le cuciture,
    // un'ombra sul lato in basso e un riflesso di luce in alto a sinistra.
    const P = M.pallaMedica;
    const r = P.raggio;
    creaSVG("circle", { r: 0.7, fill: "transparent" }, g); // area più grande per il dito
    creaSVG("circle", { r, fill: P.colore }, g);
    // Ombra: una "falce" più scura sul lato in basso a destra
    creaSVG("path", {
      d: `M ${-r * 0.75} ${r * 0.66} A ${r} ${r} 0 0 0 ${r * 0.66} ${-r * 0.75}
          A ${r * 1.15} ${r * 1.15} 0 0 1 ${-r * 0.75} ${r * 0.66} Z`,
      fill: "rgba(0,0,0,0.3)", "pointer-events": "none"
    }, g);
    // Cuciture: due curve come su un pallone da basket, più una dritta
    const cucitura = { fill: "none", stroke: P.cuciture, "stroke-width": 0.035, "stroke-linecap": "round", "pointer-events": "none" };
    creaSVG("path", { d: `M ${-r} 0 L ${r} 0`, ...cucitura }, g);
    creaSVG("path", { d: `M ${-r * 0.45} ${-r * 0.89} Q ${-r * 0.05} 0 ${-r * 0.45} ${r * 0.89}`, ...cucitura }, g);
    creaSVG("path", { d: `M ${r * 0.45} ${-r * 0.89} Q ${r * 0.05} 0 ${r * 0.45} ${r * 0.89}`, ...cucitura }, g);
    // Riflesso di luce
    creaSVG("ellipse", {
      cx: -r * 0.38, cy: -r * 0.45, rx: r * 0.26, ry: r * 0.13,
      transform: `rotate(-35 ${-r * 0.38} ${-r * 0.45})`,
      fill: "rgba(255,255,255,0.28)", "pointer-events": "none"
    }, g);
    creaSVG("circle", { r, fill: "none", stroke: P.bordo, "stroke-width": 0.04, "pointer-events": "none" }, g);
    return;
  }

  if (pezzo.tipo === "cono") {
    // Cono visto di lato, sempre dritto sullo schermo:
    // base piatta, corpo che si stringe verso la punta, fascia bianca.
    const b = M.cono.lato;          // larghezza della base
    const h = b * 1.1;              // altezza del cono
    const colore = M.cono.colori[pezzo.variante] || M.cono.colori.giallo;
    creaSVG("circle", { r: Math.max(0.6, b * 0.75), fill: "transparent" }, g); // area di presa
    const yBase = h * 0.38;         // dove il corpo appoggia sulla base
    const yPunta = -h * 0.5;
    const xBase = b * 0.36;         // mezza larghezza del corpo in basso
    const xPunta = b * 0.09;        // mezza larghezza in cima
    // x del fianco del cono all'altezza y (interpolazione lineare)
    const fianco = y => xBase - (yBase - y) / (yBase - yPunta) * (xBase - xPunta);
    // Base (piatta, un po' più scura)
    creaSVG("rect", {
      x: -b / 2, y: yBase - h * 0.02, width: b, height: h * 0.14, rx: h * 0.04,
      fill: colore, stroke: "rgba(0,0,0,0.35)", "stroke-width": 0.04
    }, g);
    creaSVG("rect", {
      x: -b / 2, y: yBase - h * 0.02, width: b, height: h * 0.14, rx: h * 0.04,
      fill: "rgba(0,0,0,0.22)", "pointer-events": "none"
    }, g);
    // Corpo con la punta arrotondata
    creaSVG("path", {
      d: `M ${-xBase} ${yBase} L ${-xPunta} ${yPunta} Q 0 ${yPunta - h * 0.07} ${xPunta} ${yPunta} L ${xBase} ${yBase} Z`,
      fill: colore, stroke: "rgba(0,0,0,0.35)", "stroke-width": 0.04, "stroke-linejoin": "round"
    }, g);
    // Fascia bianca catarifrangente a metà altezza
    const y1 = -h * 0.12;
    const y2 = h * 0.06;
    creaSVG("path", {
      d: `M ${-fianco(y1)} ${y1} L ${fianco(y1)} ${y1} L ${fianco(y2)} ${y2} L ${-fianco(y2)} ${y2} Z`,
      fill: "rgba(255,255,255,0.9)", "pointer-events": "none"
    }, g);
    return;
  }

  if (pezzo.tipo === "porta") {
    // Uguale alle porte del campo (campo.js, disegnaPorte): forma a "U" con
    // tratto bianco spesso, aperta verso il campo, angoli esterni arrotondati.
    const misure = M.porte[pezzo.variante] || M.porte.grande;
    const w = misure.larghezza;
    const d = misure.profondita;
    const r = Math.min(STILE_CAMPO.portaRaggio, d / 2, w / 4);
    // La porta si disegna "dritta" (imboccatura a sinistra, rete a destra,
    // come la porta di destra del campo) e poi si gira: del suo angolo, e di
    // altri -90° se il campo è ruotato (metà campo o schermo verticale).
    const angoloSchermo = (pezzo.angolo || 0) - (campoRuotato() ? 90 : 0);
    const porta = creaSVG("g", { transform: `rotate(${angoloSchermo})` }, g);
    const u1 = -d / 2;   // imboccatura (i pali)
    const u2 = d / 2;    // fondo della rete
    const forma = `M ${u1} ${-w / 2} H ${u2 - r} A ${r} ${r} 0 0 1 ${u2} ${-w / 2 + r}
                   V ${w / 2 - r} A ${r} ${r} 0 0 1 ${u2 - r} ${w / 2} H ${u1}`;
    // Area di presa: tutto il rettangolo, un po' più grande
    creaSVG("rect", { x: u1 - 0.3, y: -w / 2 - 0.3, width: d + 0.6, height: w + 0.6, fill: "transparent" }, porta);
    creaSVG("path", {
      d: forma, ...STILE_CAMPO.porta, "stroke-linecap": "butt", "pointer-events": "none"
    }, porta);
    // Linea di porta (tratteggiata leggera) per capire dov'è l'imboccatura
    creaSVG("line", {
      x1: u1, y1: -w / 2, x2: u1, y2: w / 2,
      stroke: "rgba(255,255,255,0.45)", "stroke-width": 0.06, "stroke-dasharray": "0.15 0.12", "pointer-events": "none"
    }, porta);
    return;
  }

  if (pezzo.tipo === "corsia") {
    // Corsia vista dall'alto, come quelle vere: un cavo d'acciaio con tanti
    // galleggianti (cilindri) uno attaccato all'altro. Rossi vicino alle
    // pareti, poi a blocchi alternati blu e bianchi.
    const C = M.corsia;
    const { L, W } = dimensioniCampo();
    const lungo = pezzo.verso !== "largo";
    const meta = lungo ? L / 2 : W / 2;
    const [x1, y1] = lungo ? relativo(-meta, 0) : relativo(0, -meta);
    const [x2, y2] = lungo ? relativo(meta, 0) : relativo(0, meta);
    const lunghezza = 2 * meta;
    // Direzione della corsia sullo schermo (versore) e la sua perpendicolare
    const ux = (x2 - x1) / lunghezza, uy = (y2 - y1) / lunghezza;
    const nx = -uy, ny = ux;
    // Linea larga invisibile per prenderla col dito
    creaSVG("line", { x1, y1, x2, y2, stroke: "transparent", "stroke-width": 0.9 }, g);
    // Cavo
    creaSVG("line", { x1, y1, x2, y2, stroke: "rgba(200,210,220,0.7)", "stroke-width": 0.03, "pointer-events": "none" }, g);
    // Galleggianti: ognuno è un tratto spesso (= rettangolo) lungo la corsia
    const quanti = Math.floor(lunghezza / C.galleggiante);
    const avanzo = (lunghezza - quanti * C.galleggiante) / 2;
    const d = C.diametro;
    const spazio = C.galleggiante * 0.12; // piccolo stacco tra un galleggiante e l'altro
    for (let i = 0; i < quanti; i++) {
      const inizio = avanzo + i * C.galleggiante + spazio / 2;
      const fine = inizio + C.galleggiante - spazio;
      const centro = (inizio + fine) / 2;
      const daParete = Math.min(centro, lunghezza - centro);
      const colore = daParete < C.puntaRossa
        ? C.colori.punta
        : (Math.floor((centro - C.puntaRossa) / C.blocco) % 2 === 0 ? C.colori.a : C.colori.b);
      const ax = x1 + ux * inizio, ay = y1 + uy * inizio;
      const bx = x1 + ux * fine, by = y1 + uy * fine;
      creaSVG("line", { x1: ax, y1: ay, x2: bx, y2: by, stroke: colore, "stroke-width": d, "pointer-events": "none" }, g);
      // Ombra su un lato e riflesso sull'altro: sembra un cilindro
      const o = d * 0.3;
      creaSVG("line", {
        x1: ax + nx * o, y1: ay + ny * o, x2: bx + nx * o, y2: by + ny * o,
        stroke: "rgba(0,0,0,0.25)", "stroke-width": d * 0.35, "pointer-events": "none"
      }, g);
      creaSVG("line", {
        x1: ax - nx * o, y1: ay - ny * o, x2: bx - nx * o, y2: by - ny * o,
        stroke: "rgba(255,255,255,0.35)", "stroke-width": d * 0.18, "pointer-events": "none"
      }, g);
    }
  }
}

// Dove può stare il materiale mentre lo si trascina.
//   corsia: si muove solo di traverso (resta da bordo a bordo)
//   cono: vicino al bordo si aggancia alla linea
function vincolaMateriale(pezzo, x, y) {
  const { L, W } = dimensioniCampo();
  if (pezzo.tipo === "corsia") {
    // Si muove solo di traverso; può uscire un po' dal bordo (per toglierla)
    const fuori = 1.2;
    return pezzo.verso === "largo"
      ? [Math.min(Math.max(x, -fuori), L + fuori), W / 2]
      : [L / 2, Math.min(Math.max(y, -fuori), W + fuori)];
  }
  if (pezzo.tipo === "cono") {
    const aggancio = DATI.materiale.cono.aggancio;
    if (Math.abs(y) < aggancio) y = 0;
    else if (Math.abs(y - W) < aggancio) y = W;
    if (Math.abs(x) < aggancio) x = 0;
    else if (Math.abs(x - L) < aggancio) x = L;
  }
  return [x, y];
}

// Il materiale è "fuori" (e quindi si toglie lasciandolo lì)?
// La corsia è fuori quando la sua linea passa oltre il bordo della vasca;
// i coni possono stare sul bordo e un po' fuori.
function materialeFuori(pezzo) {
  const { L, W } = dimensioniCampo();
  if (pezzo.tipo === "corsia") {
    if (pezzo.verso === "largo") {
      if (Stato.impostazioni.vista === "meta" && pezzo.x < L / 2) return true;
      return pezzo.x < 0 || pezzo.x > L;
    }
    return pezzo.y < 0 || pezzo.y > W;
  }
  if (pezzo.tipo === "cono") {
    const oltre = 0.8;
    if (Stato.impostazioni.vista === "meta" && pezzo.x < L / 2) return true;
    return pezzo.x < -oltre || pezzo.x > L + oltre || pezzo.y < -oltre || pezzo.y > W + oltre;
  }
  return fuoriDalCampo(pezzo.x, pezzo.y);
}

// Tocco su porta o corsia: la gira di 90°.
function ruotaMateriale(pezzo) {
  if (pezzo.tipo === "porta") {
    pezzo.angolo = ((pezzo.angolo || 0) + 90) % 360;
    return true;
  }
  if (pezzo.tipo === "corsia") {
    const { L, W } = dimensioniCampo();
    pezzo.verso = pezzo.verso === "largo" ? "lungo" : "largo";
    // Dopo la rotazione resta da bordo a bordo, al centro della vasca
    if (pezzo.verso === "largo") {
      pezzo.y = W / 2;
      pezzo.x = Stato.impostazioni.vista === "meta" ? L * 0.75 : L / 2;
    } else {
      pezzo.x = L / 2;
      pezzo.y = W / 2;
    }
    return true;
  }
  return false;
}

// Un nuovo oggetto di materiale nel punto (x, y)
function nuovoMateriale(tipo, variante, x, y) {
  const { L, W } = dimensioniCampo();
  const pezzo = { id: nuovoId(), tipo, x, y };
  if (tipo === "cono") pezzo.variante = variante || "giallo";
  if (tipo === "porta") {
    pezzo.variante = variante || "grande";
    pezzo.angolo = 0;
  }
  if (tipo === "corsia") {
    // In metà campo la corsia "largo" (di traverso) si vede meglio
    pezzo.verso = Stato.impostazioni.vista === "meta" ? "largo" : "lungo";
    [pezzo.x, pezzo.y] = vincolaMateriale(pezzo, x, pezzo.verso === "largo" ? W / 2 : y);
    if (pezzo.verso === "lungo") pezzo.x = L / 2;
  }
  return pezzo;
}
