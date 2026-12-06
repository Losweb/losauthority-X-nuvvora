/**
 * Stile «retention» per il regista di Los-editors (04/12/2026, Wesley: «voglio che creiamo già la possibilità di usare
 * quello stile con le logiche inserite, così da testare e usare con un video dal pc del cliente»).
 * Entra: le parole del montato con i tempi. Esce: il piano creativo (battute, fondi, elementi, titolo, parole chiave),
 * che la CLI `los` completa con le parti tecniche (file della voce, presenter, parole) e Remotion disegna con la
 * composizione `Retention-Piano` del repository los-video (src/retention/piano.ts = lo stesso schema).
 * I clip il regista non li ha: per ognuno scrive `cerca` (cosa deve mostrare), il Claude del cliente li trova dopo.
 */
import { HttpError } from "../_shared/http.ts";

export type Parola = { t: string; s: number; e: number };

const ELEMENTI = [
  "contatore", "carte", "freccia", "views", "profilo", "sagome", "icone", "scheda", "segui", "notifiche", "episodi",
  "variabili", "campioni", "scontrino", "risposta", "celebrita", "prima_dopo", "direct", "mazzo", "pillola", "oggetto",
  "parola", "pillole", "logo", "oggetto3d", "polaroid", "cornice", "verticali",
] as const;
/** Regia per scene (05/12/2026, analisi del riferimento «giselly»): set, passaggi e ingressi. */
const SET = ["archi", "punte", "quaderno", "nuvole", "scrivania", "filo", "scuro", "vuoto"];
const PASSAGGI = ["continua", "colpisce", "riassume", "cambia", "elenca", "taglio"];
const INGRESSI = ["sale", "rotola", "scivola", "cade", "apre"];
/**
 * Gli oggetti 3D costruiti a codice nel motore (los-video, src/retention/oggetti3d.tsx, 05/12/2026): gratis e animati,
 * ognuno FA il suo concetto. Questa lista va tenuta uguale a MODELLI di quel file.
 */
export const MODELLI_3D: Record<string, string> = {
  clessidra: "il tempo che passa, le ore di lavoro, l'attesa (la sabbia scende davvero)",
  bilancia: "scegliere, confrontare, costare più o meno (un peso la fa pendere)",
  monete: "soldi, guadagno, il doppio o il triplo (le pile crescono moneta per moneta)",
  cartellino: "il prezzo, quanto costa (oscilla appeso al filo)",
  carta: "pagare, spendere, il budget (si gira e si mostra)",
  agenda: "prenotare, l'appuntamento, organizzarsi (si apre)",
  grafico: "crescita, risultati, numeri che salgono (le barre crescono, l'ultima molto di più)",
  podio: "il migliore, il primo posto, distinguersi (una sfera si posa sul gradino più alto)",
  leva: "fare la differenza, l'effetto leva, risultato grande con poco (un piccolo peso solleva il blocco)",
  lente: "cercare, controllare, il dettaglio, analizzare (scorre cercando)",
  casa: "la casa, la famiglia, un immobile, il cliente privato (si costruisce, il tetto si posa)",
  chiave: "il lavoro manuale, aggiustare, smontare, il mestiere (svita un bullone)",
  lampadina: "l'idea, la soluzione, capire (si accende)",
  campanello: "il servizio, chiamare, il cliente che arriva (viene premuto e trema)",
  messaggio: "scrivere, i DM, contattare, la comunicazione (compare il fumetto con i puntini)",
  scacchi: "la strategia, la mossa giusta (il re scende sulla scacchiera)",
  razzo: "il lancio, partire, crescere in fretta (decolla ed esce in alto)",
};
const MOVIMENTI = ["oscilla", "ruota", "capovolgi", "sale", "pulsa", "inclina"];
/** Gli effetti che il regista può scegliere: profondi o click di mouse veri. Niente pop morbidi, swish, ding, tick, glitch:
 * suonano digitali (Wesley, 05/12/2026: «quando sono troppo digitali… fai piuttosto più profondi o dei click»). */
const SUONI = ["pop_deep", "whoosh_deep", "thump", "click_mouse"];
const FONDI = ["clip", "sfondo", "girato", "girato_con_video", "diviso", "pieno", "pannello"] as const;
const FORME = ["clessidra", "pera", "mela", "rettangolo", "triangolo"];
const ICONE = ["palette", "giacca", "vestito"];
const SEGNI = ["commento", "stella", "persona"];

/** Le parole dell'ingresso: [{t, s, e}] con tempi in secondi; al massimo 4000 parole e 300 s. */
export function leggiParole(v: unknown): Parola[] {
  if (!Array.isArray(v) || v.length < 5 || v.length > 4000) throw new HttpError(400, "parole: da 5 a 4000 parole [{t, s, e}]");
  const out: Parola[] = [];
  for (const p of v) {
    const o = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
    const t = typeof o.t === "string" ? o.t.trim().slice(0, 40) : "";
    const s = Number(o.s), e = Number(o.e);
    if (!t || !Number.isFinite(s) || !Number.isFinite(e) || s < 0 || e < s || e > 300) continue;
    out.push({ t, s: Math.round(s * 100) / 100, e: Math.round(e * 100) / 100 });
  }
  if (out.length < 5) throw new HttpError(400, "parole: servono almeno 5 parole valide con i tempi");
  return out;
}

/** Le parole nel prompt: una riga per frase, col secondo d'inizio di ogni parola. */
export function paroleInTesto(parole: Parola[]): string {
  const righe: string[] = [];
  let riga: string[] = [];
  for (const p of parole) {
    riga.push(`[${p.s.toFixed(2)}] ${p.t}`);
    if (/[.!?]$/.test(p.t) || riga.length >= 14) {
      righe.push(riga.join(" "));
      riga = [];
    }
  }
  if (riga.length) righe.push(riga.join(" "));
  return righe.join("\n");
}

/**
 * Cosa uno stile permette (05/12/2026, Wesley: «non ha niente a che vedere con lo stile che ho inserito»: lo stile da un
 * video senza clip aveva avuto 14 clip, perché la logica comune dice «azione → clip» e il catalogo li offriva tutti).
 * Scritto dall'analista (`los_stili.permessi`), è un VINCOLO: il catalogo mostrato al regista ha solo queste voci e il
 * piano che ne usa altre viene rifiutato. Senza permessi (stili di Wesley) = tutto.
 */
export type Permessi = { fondi?: string[]; elementi?: string[]; sottotitoli?: boolean };

export function validaPermessi(v: unknown): Permessi | null {
  const o = (v && typeof v === "object" ? v : null) as Record<string, unknown> | null;
  if (!o) return null;
  const fondi = (Array.isArray(o.fondi) ? o.fondi : []).filter((x) => FONDI.includes(x as (typeof FONDI)[number])) as string[];
  const elementi = (Array.isArray(o.elementi) ? o.elementi : []).filter((x) => ELEMENTI.includes(x as (typeof ELEMENTI)[number])) as string[];
  if (!fondi.length) return null;
  return { fondi: [...new Set(fondi)], elementi: [...new Set(elementi)], ...(o.sottotitoli === false ? { sottotitoli: false } : {}) };
}

const ok = (lista: string[] | undefined, tipo: string) => !lista || lista.includes(tipo);

export function formaRetention(durata: number, avatar: boolean, conTitolo = true, permessi?: Permessi | null, regia = false): string {
  const pf = permessi?.fondi, pe = permessi?.elementi;
  const conClip = ok(pf, "clip");
  const fondiTxt = ([
    ["clip", '- {"tipo":"clip","cerca":"<cosa deve vedersi, preciso>","zoom":[1,1.06],"oy":<0–1 facoltativo>,"sfoca":<facoltativo 14–18>,"scuro":<facoltativo 0.35–0.55>,"frusta":<true|false, di base true>}'],
    ["sfondo", '- {"tipo":"sfondo"}'],
    ["girato", '- {"tipo":"girato","zoom":<facoltativo, 1.18 sul colpo>,"dal_basso":<facoltativo true>}'],
    ["girato_con_video", '- {"tipo":"girato_con_video","video":[{"cerca":"…"},{"cerca":"…"},{"cerca":"…"}]}'],
    ["diviso", '- {"tipo":"diviso","sopra":{"cerca":"…PRIMA"},"sotto":{"cerca":"…DOPO"},"etichette":["PRIMA","DOPO"]}'],
    ["pieno", '- {"tipo":"pieno","colore":"#rrggbb"}  (fondo di un solo colore, solo i sottotitoli e gli elementi: per una rottura o una frase da far pesare, se lo stile lo prevede)'],
    ["pannello", '- {"tipo":"pannello"}  (scheda illustrata dello stile nella metà alta, nei colori dello stile, con nuvole e stelle; chi parla resta sotto. La camera scorre in giù per aprirla e in su per chiuderla, senza tagli. Si apre per UN PUNTO del discorso e resta per tutte le sue battute (battute di pannello consecutive = la scheda resta ferma e cambia solo il contenuto); tra due punti si torna al girato intero. Dentro: in alto la "parola" (posto "alto") e sotto un "oggetto" (posizione "alto", dimensione 0.3–0.4) = un\'illustrazione piatta nei colori dello stile; un oggetto principale per volta)'],
  ] as const).filter(([t]) => ok(pf, t) && (avatar || (t !== "girato" && t !== "girato_con_video" && t !== "pannello"))).map(([, l]) => l).join("\n");
  const elementiTxt = ([
    ["contatore", '- {"tipo":"contatore","n":1,"di":3,"entra":<true solo la prima volta>}'],
    ["carte", '- {"tipo":"carte","stati":["ok"|"su"|"?", …]}'],
    ["freccia", '- {"tipo":"freccia","testo":"<1–2 parole>"}'],
    ["views", '- {"tipo":"views","testo":"<es. 1,2 mln>","dal":<s>}'],
    ["profilo", '- {"tipo":"profilo","foto":"","nome":"<nome.utente>","follower":[<da, in migliaia>,<a>],"post":"<n>","seguiti":"<n>"}'],
    ["segui", '- {"tipo":"segui"}'],
    ["scheda", '- {"tipo":"scheda","clip":{"cerca":"…"}}'],
    ["notifiche", '- {"tipo":"notifiche","titolo":"<max 32>","sotto":"<max 32>","quante":3}'],
    ["episodi", '- {"tipo":"episodi","copertine":["","",""],"prezzo":"<facoltativo>","segni":<facoltativo ["commento","stella","persona"]>,"primo":1}'],
    ["variabili", '- {"tipo":"variabili","titolo":"<max 24>","righe":[["<VOCE>","<valore>"],…],"dal":[<s>,…]}'],
    ["campioni", '- {"tipo":"campioni","colori":["#rrggbb",…],"giusto":<indice>}'],
    ["scontrino", '- {"tipo":"scontrino","voci":[["<voce>",<prezzo>],…],"budget":<n>,"dal":<s>}'],
    ["risposta", '- {"tipo":"risposta","utente":"<nome.utente>","testo":"<max 60>"}'],
    ["celebrita", '- {"tipo":"celebrita","foto":"","etichetta":"<max 18>"}'],
    ["prima_dopo", '- {"tipo":"prima_dopo","foto":""}'],
    ["direct", '- {"tipo":"direct","messaggi":[["<utente>","<messaggio max 36>"],…]}'],
    ["mazzo", '- {"tipo":"mazzo","carte":["<mestiere>",…,"<il mestiere del video, ultimo>"]}'],
    ["pillola", '- {"tipo":"pillola","handle":"@<handle>","avatar":""}'],
    ["oggetto", '- {"tipo":"oggetto","genera":"<l\'oggetto o la scena da generare, preciso, con il materiale e la luce dello stile; niente fondo né ombra a terra; niente oggetti con scritte o numeri>","dimensione":<0.35–0.9 della larghezza>,"posizione":"centro"|"alto"|"basso","ingresso":<"sale"|"rotola"|"scivola"|"cade">,"movimento":<facoltativo: "oscilla"|"ruota"|"capovolgi"|"sale"|"pulsa"|"inclina">}  (immagine generata e ritagliata con ombra morbida: oggetti isolati, simboli concreti, illustrazioni; costa 1 credito, usala solo se lo stile la prevede; «basso» = davanti alla parola gigante, solo negli stili senza sottotitoli; "movimento" solo quando il movimento È il senso della frase: la bilancia che pende oscilla, la clessidra del tempo che passa si capovolge, il grafico che cresce sale, la lente che cerca ruota, la cosa che crolla o perde si inclina; sugli oggetti che stanno e basta, niente movimento)'],
    ["oggetto3d", `- {"tipo":"oggetto3d","modello":<uno di: ${Object.keys(MODELLI_3D).join(", ")}>,"dimensione":<0.5–0.75>,"posizione":"basso"|"centro","ingresso":<"sale"|"rotola"|"scivola"|"cade">}  (oggetto 3D animato costruito a codice: GRATIS e si muove facendo la cosa detta. Modelli: ${Object.entries(MODELLI_3D).map(([k, v]) => `${k} = ${v}`).join("; ")}. Se un modello corrisponde alla frase, usa questo e NON un "oggetto" generato; il generato solo per ciò che nessun modello dice. Mai lo stesso modello in due battute di fila e non più di 2 volte per video. Entra presto nella battuta, "da" ≤ durata−1 s: deve avere il tempo di fare la sua azione)`],
    ["cornice", '- {"tipo":"cornice","forma":"scheda"|"cerchio","genera":"<la foto da generare, una scena intera e concreta>","cambi":[{"genera":"…","dal":<s>},…],"ingresso":<"sale"|"scivola"|"apre"…>,"posizione":"centro"|"basso"}  (immagine vera dentro una cornice con ombra: per gli esempi concreti. "cambi" = il contenuto cambia nella stessa cornice per ogni voce di un elenco, la camera ferma; "apre" = una linea nera che si apre nella scheda. Ogni immagine costa 1 credito)'],
    ["verticali", '- {"tipo":"verticali","voci":["<voce dell\'elenco, max 30>",…],"dal":[<s>,…]}  (le voci di un elenco scritte in verticale sui lati, alternate destra/sinistra, ognuna sulla sua parola: insieme a una "cornice" con "cambi")'],
    ["logo", '- {"tipo":"logo","testo":"<il nome del brand o di chi pubblica, max 24>","sotto":"<facoltativo: sito o profilo, max 40>","src":""}  (chiusura: il nome si svela da sinistra e una linea si disegna; su fondo pieno scuro)'],
    ["parola", '- {"tipo":"parola","testo":"<1–2 parole, la parola che porta il concetto, max 14 caratteri>","sopra":"<facoltativo, il pezzo di frase detto prima, max 32: riga piccola in corsivo>","sotto":"<facoltativo, riga piccola sotto, max 32>","barrata":<facoltativo, secondo della battuta in cui una linea la cancella>,"evidenza":<facoltativo "riquadro"|"selezione">,"corsivo":<facoltativo true>,"posto":<"centro"|"alto"|"basso">,"modo":<"scrive"|"salta"|"scorre"|"digitale">,"cambi":[{"sopra":"…","testo":"…","dal":<s>},…]}  (cambi: in un elenco la parola si riscrive a ogni voce, con le parole esatte della voce: è la scritta dell\'elenco quando c\'è solo l\'audio, insieme a una "cornice" che cambia contenuto negli stessi secondi; posto: il testo è impaginazione, cambia posto con la scena (in alto a sinistra se l\'oggetto sta al centro, in basso se l\'immagine sta sopra); modo: «scrive» di base, «salta» lettere a altezze diverse solo sul gancio, «scorre» per una frase più larga dello schermo che scorre, «digitale» una sola volta sulla rottura. Testo a due livelli: la riga «sopra» compare parola per parola insieme alla voce, la parola grande si scrive lettera per lettera quando viene detta; con un "oggetto" in posizione "basso" nella stessa battuta, l\'oggetto le sta davanti. "evidenza": "riquadro" = riquadro pieno che si apre dietro la parola (la cosa che pesa: un numero, una conseguenza), "selezione" = riquadro tratteggiato con le maniglie (la parola da tenere a mente), al massimo una evidenza ogni 3–4 battute; "corsivo": per i numeri e le cifre (20.000, 3)). Scrivi «sopra» e «testo» con le parole ESATTE della voce, così si sincronizzano'],
    ["polaroid", '- {"tipo":"polaroid","foto":[{"genera":"<la foto da generare, una scena intera e concreta, in bianco e nero>"},…1–3],"didascalie":["<la frase detta su quella foto, max 50>",…],"fuoco":<indice della foto su cui va la camera, facoltativo>,"prima":<indice della foto della battuta prima, se la camera arriva da lì>}  (foto appese a un filo con le mollette, che oscillano: per un elenco di 2–3 casi, tipi di persone o esempi. Si fa una battuta per foto con lo stesso "foto" e "didascalie", "fuoco" 0, 1, 2 e "prima" = fuoco precedente: la camera scorre lungo il filo; un\'ultima battuta senza "fuoco" mostra tutta la fila. Ogni foto costa 1 credito)'],
    ["pillole", '- {"tipo":"pillole","titolo":"<facoltativo, max 16, es. «3 cose»>","sotto":"<facoltativo, max 32>","righe":["<max 34>",…],"dal":[<s>,…]}  (lista: pillole piene impilate che entrano una alla volta sulla loro parola; la battuta può durare fino a 8 s se entra una riga nuova ogni 1,5–2 s)'],
    ["sagome", `- {"tipo":"sagome","forme":[${FORME.map((f) => `"${f}"`).join(",")}]}`],
    ["icone", `- {"tipo":"icone","icone":[${ICONE.map((f) => `"${f}"`).join(",")}],"dal":[<s>,<s>,<s>]}`],
  ] as const).filter(([t]) => ok(pe, t)).map(([, l]) => l).join("\n");
  const vincoli = permessi
    ? `\nVINCOLI DELLO STILE (prevalgono sulla logica comune e sugli esempi del metodo): si usano SOLO i fondi e gli elementi elencati qui sotto, nient'altro. Dove la logica direbbe «clip» e il clip non è permesso, la stessa idea si mostra con quello che lo stile ha (di solito un "oggetto" letterale, una "parola" gigante o una riga delle "pillole").${permessi.sottotitoli === false ? " Questo stile NON ha sottotitoli che scorrono: il testo a schermo sono le parole giganti e le pillole, quindi ogni battuta ha il suo testo grande; \"chiave\" può restare []." : ""}\n`
    : "";
  return `DURATA DEL VIDEO: ${durata.toFixed(2)} s. ${avatar ? "C'È il girato/avatar di chi parla (puoi usare girato, girato_con_video e ritaglio)." : "NON c'è girato né avatar: solo voce. Non usare girato, girato_con_video né ritaglio."}
${vincoli}
Rispondi SOLO con un oggetto JSON (niente testo prima o dopo, niente commenti) con questa forma:
{
  "titolo": ${conTitolo ? '{ "riga1": "<argomento, MAIUSCOLO, max 18 caratteri>", "riga2": "<max 32 caratteri, minuscolo>", "fino": <secondi, 2–3> }' : "null (questo stile non ha il titolo d'apertura: i sottotitoli partono da subito)"},
  "chiave": ["<radici delle parole chiave dei sottotitoli, minuscolo, 15–30>"],
  "correzioni": { "<parola trascritta male, minuscolo>": "<giusta>" },
${conClip ? `  "sfondo": { "cerca": "<il clip da usare sfocato dietro gli elementi quando non c'è un clip del momento>" },\n` : ""}
  "battute": [
    { "a": <secondi>, "b": <secondi>, "perche": "<perché questa immagine, max 100 caratteri>",${regia ? `
      "scena": "<id corto della scena: stesso valore per le battute della stessa idea>", "set": <${SET.map((x) => `"${x}"`).join("|")}>, "passaggio": <${PASSAGGI.map((x) => `"${x}"`).join("|")}>,` : ""}
      "fondo": <FONDO>, "elementi": [<ELEMENTO>…], "sopra": [<ELEMENTO>…] }
  ],
  "ritaglio": [ { "a": <s>, "b": <s>, "modo": "basso", "entra": <true|false> } ],
  "colpi": [<secondi del ri-aggancio>],
  "suoni": [ { "t": <secondi>, "nome": ${SUONI.map((x) => `"${x}"`).join("|")}, "vol": <0.08–0.35>, "perche": "<quale momento sottolinea, max 80 caratteri>" } ]
}

${regia ? `REGIA PER SCENE (lo stile la chiede: un'idea = una scena = un set; la camera la decide il discorso):
- "scena": le battute della stessa idea (1–4 frasi, 3–10 s) hanno lo stesso id. Il "set" è lo stesso per tutta la scena e cambia solo quando cambia l'idea; due scene vicine hanno set diversi. Set: archi (carta con grandi archi e curve), punte (forme a punta grigie dietro e davanti), quaderno (carta a quadretti con le matite: per una domanda, un compito, una scelta), nuvole (futuro, sogno, ambizione), scrivania (laptop in primo piano: il lavoro, il digitale), filo (per le polaroid), scuro (la rottura: UNA scena sola nel video, fondo pieno #1C1C1C), vuoto (carta semplice).
- "passaggio" = perché si arriva a questa battuta dalla precedente: "continua" (la frase prosegue la stessa idea: la camera scende, l'oggetto di prima resta tagliato in alto come ponte, quindi il testo nuovo sta al centro o in basso; solo dentro la stessa scena), "colpisce" (la parola che colpisce: tuffo dentro l'immagine), "riassume" (il quadro d'insieme, la domanda finale: zoom indietro), "cambia" (cambio d'argomento: frusta laterale; di solito al cambio di scena), "elenca" (la voce successiva di un elenco: panoramica laterale), "taglio" (stacco netto, raro). La prima battuta ha "taglio".
- VARIETÀ (il sito rifiuta il piano se non c'è): mai lo stesso passaggio due volte di fila (tranne "continua", al massimo 2 di fila); nel video almeno 4 passaggi diversi; mai lo stesso "ingresso" degli oggetti tre volte di fila; il testo cambia "posto" almeno ogni 2–3 battute; nessun "modo" «salta» o «digitale» più di una volta.
` : ""}SUONI (gli effetti sotto la voce): pochi e scelti, ognuno con il suo perché. Si mettono solo dove il video cambia passo o
dove arriva qualcosa che pesa: la prima riga di una lista e le righe dopo, la svolta, il contrasto, la rivelazione, la
chiusura. MAI uno per battuta, mai su ogni oggetto o parola che entra, mai due a meno di 1,5 s. Al massimo uno ogni
4 secondi di video in media. Il volume sta basso (0.12–0.25; i click di mouse 0.3): la voce comanda. Solo effetti profondi (pop_deep, whoosh_deep, thump) o click di mouse veri (click_mouse, per spuntare le righe di una lista): niente suoni digitali. Se lo stile descrive il suo suono, segui
quello. Se il riferimento non ha effetti, "suoni": [].

FONDO (uno):
${fondiTxt}

ELEMENTO (tutti accettano "da" e "a": secondi dall'inizio della battuta in cui entra ed esce; senza, per tutta la battuta):
${elementiTxt}

Regole di forma: le battute coprono tutto il video senza buchi né sovrapposizioni (la prima da 0, l'ultima fino a ${durata.toFixed(2)}), in ordine; i tempi a 0,01 s presi dalle parole; "foto", "copertine", "avatar" e "src" degli oggetti restano stringhe vuote (le mette dopo chi monta); ${conClip ? '"cerca" in italiano, concreto, come per cercarlo su TikTok.' : ""} Se non conosci un numero vero (follower, visualizzazioni), non usare l'elemento che lo richiede o metti un numero plausibile solo se la frase lo dice.`;
}

// ---------------------------------------------------------------------------- validazione
const num = (v: unknown, min: number, max: number): number | undefined => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n * 100) / 100)) : undefined;
};
const str = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const togliVuoti = <T extends Record<string, unknown>>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== "")) as T;

function clip(v: unknown): Record<string, unknown> | null {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const cerca = str(o.cerca, 220);
  if (!cerca) return null;
  const z = Array.isArray(o.zoom) && o.zoom.length === 2 ? [num(o.zoom[0], 1, 1.6) ?? 1, num(o.zoom[1], 1, 1.6) ?? 1.06] : undefined;
  return togliVuoti({
    cerca, zoom: z, ox: num(o.ox, 0, 1), oy: num(o.oy, 0, 1), sfoca: num(o.sfoca, 0, 30), scuro: num(o.scuro, 0, 0.8),
    frusta: typeof o.frusta === "boolean" ? o.frusta : undefined, velocita: num(o.velocita, 0.3, 3),
  });
}

function fondo(v: unknown, avatar: boolean): Record<string, unknown> {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const tipo = FONDI.includes(o.tipo as (typeof FONDI)[number]) ? (o.tipo as string) : "sfondo";
  if (tipo === "clip") { const c = clip(o); return c ? { tipo, ...c } : { tipo: "sfondo" }; }
  if (tipo === "girato") return avatar ? togliVuoti({ tipo, zoom: num(o.zoom, 1, 1.3), dal_basso: o.dal_basso === true ? true : undefined }) : { tipo: "sfondo" };
  if (tipo === "girato_con_video") {
    const video = (Array.isArray(o.video) ? o.video : []).map(clip).filter(Boolean).slice(0, 3);
    return avatar && video.length ? { tipo, video } : { tipo: "sfondo" };
  }
  if (tipo === "diviso") {
    const sopra = clip(o.sopra), sotto = clip(o.sotto);
    if (!sopra || !sotto) return { tipo: "sfondo" };
    const et = Array.isArray(o.etichette) ? o.etichette.map((x) => str(x, 14)) : [];
    return togliVuoti({ tipo, sopra, sotto, etichette: et.length === 2 && et[0] && et[1] ? et : undefined });
  }
  if (tipo === "pannello") return avatar ? { tipo } : { tipo: "sfondo" };
  if (tipo === "pieno") {
    const colore = typeof o.colore === "string" && /^#[0-9a-fA-F]{6}$/.test(o.colore) ? o.colore : "#000000";
    return { tipo, colore };
  }
  return { tipo: "sfondo" };
}

function elemento(v: unknown, d: number): Record<string, unknown> | null {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const tipo = o.tipo as string;
  if (!ELEMENTI.includes(tipo as (typeof ELEMENTI)[number])) return null;
  const base = togliVuoti({ tipo, da: num(o.da, 0, d), a: num(o.a, 0, d) });
  const coppie = (x: unknown, max: number, lk: number, lv: number) =>
    (Array.isArray(x) ? x : []).slice(0, max).map((r) => (Array.isArray(r) ? [str(r[0], lk), str(r[1], lv)] : null)).filter((r): r is string[] => !!r && !!r[0] && !!r[1]);
  const dals = (x: unknown, max: number) => (Array.isArray(x) ? x : []).slice(0, max).map((n) => num(n, 0, d) ?? 0);
  switch (tipo) {
    case "contatore": { const n = num(o.n, 1, 9) ?? 1; return { ...base, n: Math.round(n), di: Math.round(num(o.di, 1, 9) ?? 3), ...(o.entra === true ? { entra: true } : {}) }; }
    case "carte": { const st = (Array.isArray(o.stati) ? o.stati : []).map((x) => (x === "ok" || x === "su" ? x : "?")).slice(0, 5); return st.length ? { ...base, stati: st } : null; }
    case "freccia": { const t = str(o.testo, 20); return t ? { ...base, testo: t } : null; }
    case "views": { const t = str(o.testo, 16); return t ? togliVuoti({ ...base, testo: t, dal: num(o.dal, 0, d) }) : null; }
    case "profilo": {
      const f = Array.isArray(o.follower) ? [num(o.follower[0], 0, 99999) ?? 0, num(o.follower[1], 0, 99999) ?? 0] : [1, 2];
      return { ...base, foto: "", nome: str(o.nome, 30) || "profilo", follower: f, post: str(o.post, 8) || "0", seguiti: str(o.seguiti, 8) || "0" };
    }
    case "segui": return base;
    case "scheda": { const c = clip(o.clip); return c ? { ...base, clip: c } : null; }
    case "notifiche": { const t = str(o.titolo, 36); return t ? { ...base, titolo: t, sotto: str(o.sotto, 36), quante: Math.round(num(o.quante, 1, 4) ?? 3) } : null; }
    case "episodi": {
      const segni = Array.isArray(o.segni) ? o.segni.map((x) => (SEGNI.includes(x as string) ? x : "commento")).slice(0, 3) : undefined;
      return togliVuoti({ ...base, copertine: ["", "", ""], prezzo: str(o.prezzo, 10) || undefined, segni: segni?.length === 3 ? segni : undefined, primo: Math.round(num(o.primo, 1, 20) ?? 1) });
    }
    case "variabili": { const r = coppie(o.righe, 4, 14, 22); return r.length ? { ...base, titolo: str(o.titolo, 24), righe: r, dal: dals(o.dal, r.length) } : null; }
    case "campioni": {
      const c = (Array.isArray(o.colori) ? o.colori : []).filter((x) => typeof x === "string" && /^#[0-9a-fA-F]{6}$/.test(x)).slice(0, 4);
      return c.length ? togliVuoti({ ...base, colori: c, giusto: o.giusto === undefined ? undefined : Math.round(num(o.giusto, 0, c.length - 1) ?? 0) }) : null;
    }
    case "scontrino": {
      const voci = (Array.isArray(o.voci) ? o.voci : []).slice(0, 6).map((r) => (Array.isArray(r) ? [str(r[0], 14), Math.round(num(r[1], 0, 99999) ?? 0)] : null)).filter((r): r is [string, number] => !!r && !!r[0]);
      return voci.length ? togliVuoti({ ...base, voci, budget: Math.round(num(o.budget, 0, 999999) ?? 0), dal: num(o.dal, 0, d) }) : null;
    }
    case "risposta": { const t = str(o.testo, 70); return t ? { ...base, utente: str(o.utente, 24) || "utente", testo: t } : null; }
    case "celebrita": { const e = str(o.etichetta, 20); return e ? { ...base, foto: "", etichetta: e } : null; }
    case "prima_dopo": return { ...base, foto: "" };
    case "direct": { const m = coppie(o.messaggi, 4, 18, 40); return m.length ? { ...base, messaggi: m } : null; }
    case "mazzo": { const c = (Array.isArray(o.carte) ? o.carte : []).map((x) => str(x, 20)).filter(Boolean).slice(0, 4); return c.length >= 2 ? { ...base, carte: c } : null; }
    case "oggetto": {
      const g = str(o.genera, 300);
      return g ? togliVuoti({ ...base, src: "", genera: g, dimensione: num(o.dimensione, 0.3, 0.95), posizione: o.posizione === "alto" || o.posizione === "basso" ? o.posizione : undefined, ingresso: INGRESSI.includes(o.ingresso as string) && o.ingresso !== "apre" ? o.ingresso : undefined, movimento: MOVIMENTI.includes(o.movimento as string) ? o.movimento : undefined }) : null;
    }
    case "parola": {
      const t = str(o.testo, 16);
      return t ? togliVuoti({ ...base, testo: t, sopra: str(o.sopra, 36) || undefined, sotto: str(o.sotto, 36) || undefined, barrata: num(o.barrata, 0, d),
        evidenza: o.evidenza === "riquadro" || o.evidenza === "selezione" ? o.evidenza : undefined, corsivo: o.corsivo === true ? true : undefined,
        posto: ["alto", "basso", "centro"].includes(o.posto as string) ? o.posto : undefined, modo: ["scrive", "salta", "scorre", "digitale"].includes(o.modo as string) ? o.modo : undefined,
        cambi: (() => { const c = (Array.isArray(o.cambi) ? o.cambi : []).map((x) => { const y = (x ?? {}) as Record<string, unknown>; const tt = str(y.testo, 16); const dal = num(y.dal, 0.3, d); return tt && dal !== undefined ? togliVuoti({ testo: tt, sopra: str(y.sopra, 36) || undefined, dal }) : null; }).filter(Boolean).slice(0, 7); return c.length ? c : undefined; })() }) : null;
    }
    case "cornice": {
      const g = str(o.genera, 300); if (!g) return null;
      const cambi = (Array.isArray(o.cambi) ? o.cambi : []).map((x) => { const c = (x ?? {}) as Record<string, unknown>; const gg = str(c.genera, 300); const dal = num(c.dal, 0, d); return gg && dal !== undefined ? { src: "", genera: gg, dal } : null; }).filter(Boolean).slice(0, 4);
      return togliVuoti({ ...base, forma: o.forma === "cerchio" ? "cerchio" : "scheda", src: "", genera: g, cambi: cambi.length ? cambi : undefined, ingresso: INGRESSI.includes(o.ingresso as string) ? o.ingresso : undefined, posizione: o.posizione === "basso" ? "basso" : undefined });
    }
    case "verticali": {
      const voci = (Array.isArray(o.voci) ? o.voci : []).map((x) => str(x, 32)).filter(Boolean).slice(0, 4);
      return voci.length ? { ...base, voci, dal: dals(o.dal, voci.length) } : null;
    }
    case "polaroid": {
      const foto = (Array.isArray(o.foto) ? o.foto : []).map((x) => str((x as Record<string, unknown>)?.genera, 300)).filter(Boolean).slice(0, 3).map((g) => ({ src: "", genera: g }));
      if (!foto.length) return null;
      const did = (Array.isArray(o.didascalie) ? o.didascalie : []).map((x) => str(x, 60)).slice(0, foto.length);
      const idx = (v: unknown) => { const n = Number(v); return Number.isInteger(n) && n >= 0 && n < foto.length ? n : undefined; };
      return togliVuoti({ ...base, foto, didascalie: did.some(Boolean) ? did : undefined, fuoco: idx(o.fuoco), prima: idx(o.prima) });
    }
    case "oggetto3d": {
      const mod = typeof o.modello === "string" ? o.modello : "";
      // un oggetto 3D deve restare in scena almeno ~1 s per fare la sua azione: se entra più tardi, si anticipa
      const da = base.da as number | undefined;
      const ingresso = da !== undefined && d - da < 1 ? Math.max(0, Math.round((d - 1) * 100) / 100) : da;
      return MODELLI_3D[mod] ? togliVuoti({ ...base, da: ingresso, modello: mod, dimensione: num(o.dimensione, 0.4, 0.85), posizione: o.posizione === "centro" ? "centro" : "basso", ingresso: INGRESSI.includes(o.ingresso as string) && o.ingresso !== "apre" ? o.ingresso : undefined }) : null;
    }
    case "logo": {
      const t = str(o.testo, 24);
      return t ? togliVuoti({ ...base, testo: t, sotto: str(o.sotto, 40) || undefined, src: "" }) : null;
    }
    case "pillole": {
      const righe = (Array.isArray(o.righe) ? o.righe : []).map((x) => str(x, 38)).filter(Boolean).slice(0, 4);
      // solo il titolo, senza righe, è la svolta prima della lista («3 cose…» e poi le righe nella battuta dopo)
      const titolo = str(o.titolo, 18);
      return righe.length || titolo ? togliVuoti({ ...base, titolo: titolo || undefined, sotto: str(o.sotto, 36) || undefined, righe, dal: dals(o.dal, righe.length) }) : null;
    }
    case "pillola": { const h = str(o.handle, 30); return h ? { ...base, handle: h, avatar: "" } : null; }
    case "sagome": { const f = (Array.isArray(o.forme) ? o.forme : []).filter((x) => FORME.includes(x as string)).slice(0, 5); return f.length ? { ...base, forme: f } : null; }
    case "icone": { const ic = (Array.isArray(o.icone) ? o.icone : []).filter((x) => ICONE.includes(x as string)).slice(0, 3); return ic.length ? { ...base, icone: ic, dal: dals(o.dal, ic.length) } : null; }
  }
  return null;
}

/** Il piano creativo ripulito: battute ordinate e contigue da 0 a `durata`, solo tipi e campi noti. */
export function validaRetention(grezzo: unknown, durata: number, avatar: boolean, conTitolo = true, permessi?: Permessi | null, regia = false): { piano: Record<string, unknown> | null; errori: string[] } {
  const errori: string[] = [];
  const o = (grezzo && typeof grezzo === "object" ? grezzo : null) as Record<string, unknown> | null;
  if (!o) return { piano: null, errori: ["la risposta non è un JSON leggibile"] };
  const battuteIn = Array.isArray(o.battute) ? o.battute : [];
  if (battuteIn.length < 6) errori.push(`troppe poche battute (${battuteIn.length}): servono cambi ogni 2–3 s`);
  if (battuteIn.length > 80) errori.push("troppe battute (oltre 80)");
  type B = { a: number; b: number; perche?: string; fondo: Record<string, unknown>; elementi: Record<string, unknown>[]; sopra: Record<string, unknown>[] };
  let battute: B[] = battuteIn
    .map((x) => {
      const r = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
      const a = num(r.a, 0, durata), b = num(r.b, 0, durata);
      if (a === undefined || b === undefined || b - a < 0.2) return null;
      return { a, b, perche: str(r.perche, 120) || undefined, fondo: fondo(r.fondo, avatar), elementi: [], sopra: [], _el: r.elementi, _so: r.sopra,
        ...(regia ? { scena: str(r.scena, 24) || undefined, set: SET.includes(r.set as string) ? r.set : undefined, passaggio: PASSAGGI.includes(r.passaggio as string) ? r.passaggio : undefined } : {}) } as B & { _el: unknown; _so: unknown };
    })
    .filter((x): x is B & { _el: unknown; _so: unknown } => !!x)
    .sort((x, y) => x.a - y.a)
    .map((x) => {
      const ext = x as B & { _el: unknown; _so: unknown };
      const d = ext.b - ext.a;
      const el = (Array.isArray(ext._el) ? ext._el : []).map((e) => elemento(e, d)).filter((e): e is Record<string, unknown> => !!e).slice(0, 6);
      const so = (Array.isArray(ext._so) ? ext._so : []).map((e) => elemento(e, d)).filter((e): e is Record<string, unknown> => !!e).slice(0, 2);
      const rg = ext as unknown as Record<string, unknown>;
      // nel pannello (la scheda nella metà alta) gli elementi stanno dentro la scheda: parola in alto, oggetto sotto di lei
      if (ext.fondo.tipo === "pannello") for (const e of el) {
        if (e.tipo === "parola") e.posto = "alto";
        if (e.tipo === "oggetto") { e.posizione = "alto"; e.dimensione = Math.min(0.42, Number(e.dimensione ?? 0.36)); }
      }
      return togliVuoti({ a: ext.a, b: ext.b, perche: ext.perche, scena: rg.scena, set: rg.set, passaggio: rg.passaggio, fondo: ext.fondo, elementi: el.length ? el : undefined, sopra: so.length ? so : undefined }) as unknown as B;
    });
  if (!battute.length) return { piano: null, errori: [...errori, "nessuna battuta valida"] };
  // contigue: la prima da 0, ogni battuta fino all'inizio della successiva, l'ultima fino alla durata
  battute = battute.filter((x, i, arr) => i === 0 || x.a > arr[i - 1].a + 0.15);
  battute[0].a = 0;
  for (let i = 0; i < battute.length - 1; i++) battute[i].b = battute[i + 1].a;
  battute[battute.length - 1].b = Math.round(durata * 100) / 100;
  // la lista che cresce (pillole) può restare fino a ~8 s, come nel riferimento; tutto il resto al massimo 6 s
  // la lista che cresce (pillole) o la scheda con i cambi di un elenco possono restare di più (fino a 8,5 / 10 s)
  const tetto = (x: B) => ((x.elementi ?? []).some((e) => e.tipo === "cornice" && e.cambi) ? 10 : (x.elementi ?? []).some((e) => e.tipo === "pillole") ? 8.5 : 6);
  if (battute.some((x) => x.b - x.a > tetto(x))) errori.push("una battuta dura troppo (più di 6 s; 8,5 s con le pillole; 10 s con una scheda che cambia): dividila sulle parole");
  if (regia) errori.push(...controllaRegia(battute as unknown as Record<string, unknown>[]));
  // i vincoli dello stile: un fondo o un elemento che lo stile non ha = piano rifiutato, con l'elenco per rifarlo
  if (permessi) {
    const fuori = new Set<string>();
    for (const x of battute) {
      if (!ok(permessi.fondi, x.fondo.tipo as string)) fuori.add(`fondo «${x.fondo.tipo}»`);
      for (const e of [...(x.elementi ?? []), ...(x.sopra ?? [])]) if (!ok(permessi.elementi, e.tipo as string)) fuori.add(`elemento «${e.tipo}»`);
    }
    if (fuori.size) errori.push(`hai usato ${[...fuori].join(", ")}, che lo stile non permette: usa SOLO fondi ${permessi.fondi?.join(", ")} ed elementi ${permessi.elementi?.join(", ") || "nessuno"}`);
  }

  const t = (o.titolo && typeof o.titolo === "object" ? o.titolo : {}) as Record<string, unknown>;
  const riga1 = str(t.riga1, 22).toUpperCase();
  if (!riga1 && conTitolo) errori.push("manca il titolo d'apertura (riga1)");
  const chiave = (Array.isArray(o.chiave) ? o.chiave : []).map((x) => str(x, 24).toLowerCase().replace(/[^a-zàèéìòù0-9]/g, "")).filter((x) => x.length >= 3).slice(0, 40);
  const correzioni: Record<string, string> = {};
  if (o.correzioni && typeof o.correzioni === "object") {
    for (const [k, v] of Object.entries(o.correzioni as Record<string, unknown>).slice(0, 30)) {
      const kk = str(k, 30).toLowerCase(), vv = str(v, 30);
      if (kk && vv) correzioni[kk] = vv;
    }
  }
  const sfondo = permessi && !ok(permessi.fondi, "clip") ? undefined : clip(o.sfondo) ?? { cerca: "il mestiere del video in azione, inquadratura larga" };
  const ritaglio = avatar
    ? (Array.isArray(o.ritaglio) ? o.ritaglio : []).map((r) => {
      const x = (r && typeof r === "object" ? r : {}) as Record<string, unknown>;
      const a = num(x.a, 0, durata), b = num(x.b, 0, durata);
      return a !== undefined && b !== undefined && b > a ? togliVuoti({ a, b, modo: "basso", entra: x.entra === true ? true : undefined }) : null;
    }).filter(Boolean).slice(0, 20)
    : [];
  const colpi = (Array.isArray(o.colpi) ? o.colpi : []).map((c) => num(c, 0, durata)).filter((c): c is number => c !== undefined).slice(0, 3);
  // suoni: solo effetti noti, col perché, a distanza di almeno 1,5 s, al massimo uno ogni 4 s di video
  const suoni: Record<string, unknown>[] = [];
  for (const x of (Array.isArray(o.suoni) ? o.suoni : [])
    .map((v) => (v && typeof v === "object" ? v : {}) as Record<string, unknown>)
    .map((v) => ({ t: num(v.t, 0, durata), nome: SUONI.includes(v.nome as string) ? (v.nome as string) : undefined, vol: num(v.vol, 0.05, 0.35) ?? 0.18, perche: str(v.perche, 90) }))
    .filter((v) => v.t !== undefined && v.nome && v.perche)
    .sort((a, b) => (a.t as number) - (b.t as number))) {
    if (suoni.length >= Math.ceil(durata / 4)) break;
    if (suoni.length && (x.t as number) - (suoni[suoni.length - 1].t as number) < 1.5) continue;
    suoni.push(x);
  }

  if (errori.length) return { piano: null, errori };
  return {
    piano: togliVuoti({
      titolo: riga1 && conTitolo ? togliVuoti({ riga1, riga2: str(t.riga2, 36) || undefined, fino: num(t.fino, 1, 4) ?? 2.5 }) : undefined,
      chiave, correzioni, sfondo, battute, ritaglio: ritaglio.length ? ritaglio : undefined, colpi: colpi.length ? colpi : undefined,
      suoni: suoni.length ? suoni : undefined,
    }),
    errori: [],
  };
}

/** La varietà della regia (05/12/2026, Wesley: «sempre la stessa animazione e non un mix»): errori da far correggere. */
export function controllaRegia(battute: Record<string, unknown>[]): string[] {
  const e: string[] = [];
  const pas = battute.map((b, i) => (i === 0 ? "taglio" : (b.passaggio as string) ?? "taglio"));
  if (battute.some((b, i) => i > 0 && !b.passaggio)) e.push("ogni battuta (tranne la prima) deve avere il suo «passaggio»");
  if (battute.some((b) => !b.scena || !b.set)) e.push("ogni battuta deve avere «scena» e «set»");
  for (let i = 1; i < pas.length; i++) {
    if (pas[i] !== "continua" && pas[i] !== "taglio" && pas[i] === pas[i - 1]) { e.push(`passaggio «${pas[i]}» due volte di fila (battute ${battute[i - 1].a}–${battute[i].a})`); break; }
    if (i >= 2 && pas[i] === "continua" && pas[i - 1] === "continua" && pas[i - 2] === "continua") { e.push(`tre «continua» di fila (battuta ${battute[i].a})`); break; }
  }
  if (new Set(pas.slice(1)).size < Math.min(4, pas.length - 1)) e.push(`passaggi troppo uguali: ne servono almeno 4 diversi nel video (hai ${[...new Set(pas.slice(1))].join(", ")})`);
  const setDi = new Map<string, string>();
  for (const b of battute) {
    const sc = b.scena as string, st = b.set as string;
    if (sc && st) { if (setDi.has(sc) && setDi.get(sc) !== st) { e.push(`la scena «${sc}» ha due set diversi`); break; } setDi.set(sc, st); }
  }
  if ([...setDi.values()].filter((x) => x === "scuro").length > 1) e.push("più di una scena «scuro»: la scena scura è una sola, sulla rottura");
  for (let i = 1; i < battute.length; i++) if (battute[i].scena === battute[i - 1].scena && battute[i].passaggio === "cambia") { e.push(`«cambia» dentro la stessa scena (battuta ${battute[i].a}): il cambio d'argomento apre una scena nuova`); break; }
  const ingressi = battute.flatMap((b) => ((b.elementi as Record<string, unknown>[] | undefined) ?? []).filter((x) => ["oggetto", "oggetto3d", "cornice"].includes(x.tipo as string)).map((x) => (x.ingresso as string) ?? "sale"));
  for (let i = 2; i < ingressi.length; i++) if (ingressi[i] === ingressi[i - 1] && ingressi[i] === ingressi[i - 2]) { e.push(`lo stesso ingresso «${ingressi[i]}» tre volte di fila: varia come entrano gli oggetti`); break; }
  // dopo «continua» l'oggetto di prima resta in alto come ponte: il testo nuovo non va in alto
  for (const b of battute) if (b.passaggio === "continua" && ((b.elementi as Record<string, unknown>[] | undefined) ?? []).some((x) => x.tipo === "parola" && x.posto === "alto")) { e.push(`battuta ${b.a}: dopo «continua» il testo sta al centro o in basso, non in alto (in alto resta il ponte)`); break; }
  const modi = battute.flatMap((b) => ((b.elementi as Record<string, unknown>[] | undefined) ?? []).filter((x) => x.tipo === "parola").map((x) => x.modo as string));
  if (modi.filter((m) => m === "salta").length > 1 || modi.filter((m) => m === "digitale").length > 1) e.push("«salta» e «digitale» al massimo una volta ciascuno");
  return e;
}

/** I testi scritti dal regista, per il controllo anti-fuga. */
export function testiRetention(piano: Record<string, unknown>): string[] {
  const out: string[] = [];
  const giro = (v: unknown) => {
    if (typeof v === "string") out.push(v);
    else if (Array.isArray(v)) v.forEach(giro);
    else if (v && typeof v === "object") Object.values(v).forEach(giro);
  };
  giro({ ...piano, chiave: undefined });
  return out.filter((x) => x.split(/\s+/).length >= 8);
}
