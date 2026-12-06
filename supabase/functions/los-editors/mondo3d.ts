/**
 * Il motore «mondo3d» del regista (06/12/2026, Wesley: «Mondo 3D in miniatura… trasformalo in uno stile»): un video di
 * sola voce disegnato come un plastico 3D (un'isola con una casetta a spaccato) dove ogni oggetto FA la cosa detta.
 * Il regista non scrive coordinate: sceglie dal catalogo inquadrature, oggetti, azioni e posti. Il catalogo è lo stesso
 * di `los-video/src/mondo3d/catalogo.ts` (il motore): le due liste vanno tenute uguali.
 * Uscita: { motore: "mondo3d", mondo, scene, oggetti, azioni, titoli } (la CLI aggiunge voce, parole e durata).
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { HttpError } from "../_shared/http.ts";
import { ANTHROPIC_MODEL, streamAnthropicText } from "../_shared/anthropic.ts";
import { estraiOggetto } from "../_shared/json.ts";
import { inSottofondo } from "../_shared/fondamenta-cliente.ts";
import { ultimo, type Documento } from "./documenti.ts";
import { system } from "./regista.ts";
import { leggiParole, paroleInTesto } from "./retention.ts";
import { fughe, impronta } from "./fuga.ts";

const MODELLO = Deno.env.get("LOS_EDITORS_MODEL") || "claude-opus-5-5";
const PROGETTO = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// ---------------------------------------------------------------------------- catalogo (uguale al motore)
export const INQUADRATURE: Record<string, { interno: boolean; descr: string }> = {
  isola: { interno: false, descr: "tutta l'isola da lontano, la casa piccola al centro (apertura, numeri grandi, il quadro)" },
  isola_vicina: { interno: false, descr: "la casa e il giardino, più vicino" },
  giardino: { interno: false, descr: "il prato davanti alla casa, bassa, dove si posano gli oggetti in «giardino»" },
  casa_aperta: { interno: true, descr: "la casa aperta dall'alto: si vedono tutte e due le stanze con chi lavora" },
  soggiorno: { interno: true, descr: "il soggiorno dall'alto: divano, tavolino, tenda, lampada" },
  angolo: { interno: true, descr: "l'angolo davanti a sinistra, dove si nasconde lo sporco" },
  tavolo: { interno: true, descr: "il tavolino del soggiorno da vicino: gli oggetti posati in «tavolo»" },
  cucina: { interno: true, descr: "i fornelli da vicino" },
  bancone: { interno: true, descr: "il bancone lungo il muro della cucina: gli oggetti posati in «bancone»" },
  cappa: { interno: true, descr: "la cappa sopra i fornelli" },
  frigo: { interno: true, descr: "il frigo" },
  finestra: { interno: true, descr: "la finestra del soggiorno con tenda e zanzariera" },
  lampada: { interno: true, descr: "la lampada accanto al divano" },
};
export const OGGETTI: Record<string, { azioni: string[]; descr: string }> = {
  casa: { azioni: ["apri"], descr: "la casetta: «apri» = il tetto si alza e la facciata si abbassa (si apre da sola alla prima inquadratura interna)" },
  sporco: { azioni: ["illumina", "pulisci"], descr: "un batuffolo di sporco nell'angolo: «illumina» = lo trovano con la torcia, «pulisci» = sparisce" },
  fornelli: { azioni: ["smonta"], descr: "il piano cottura: «smonta» = griglie e spartifiamma si alzano e si aprono a ventaglio" },
  cappa: { azioni: ["apri"], descr: "la cappa con la ventola: «apri» = lo sportello si apre e la ventola gira" },
  frigo: { azioni: ["apri"], descr: "il frigo: «apri» = la porta si apre e dentro c'è la luce" },
  tenda: { azioni: ["togli"], descr: "la tenda della finestra: «togli» = i teli si aprono e si sfilano verso l'alto" },
  zanzariera: { azioni: ["togli"], descr: "la zanzariera della finestra: «togli» = esce e va appoggiata al muro" },
  lampada: { azioni: ["svita", "accendi"], descr: "la lampada da tavolo: «svita» = la lampadina gira e sale, «accendi» = si illumina" },
  pulitore: { azioni: ["va", "torcia"], descr: "un omino in tuta blu (parte nel soggiorno): «va» in un posto (campo «dove»), «torcia» = accende la torcia" },
  pulitore2: { azioni: ["va"], descr: "un secondo omino (parte in cucina): «va» in un posto" },
};
export const DA_POSARE: Record<string, { azioni: string[]; descr: string }> = {
  monete: { azioni: ["appare", "cresce", "cade", "sparisce"], descr: "una pila di monete d'oro: «cresce» = le monete si impilano (soldi, prezzo, guadagno)" },
  banconote: { azioni: ["appare", "cade", "sparisce"], descr: "un mazzetto di banconote" },
  cartellino: { azioni: ["appare", "oscilla", "sparisce"], descr: "il cartellino del prezzo appeso a un filo, con la cifra scritta sopra («testo», es. «20.000 $»)" },
  telefono: { azioni: ["appare", "accendi", "sparisce"], descr: "uno smartphone in piedi sul suo supporto: «accendi» = lo schermo si illumina e mostra il «testo» (es. «PRENOTA»)" },
  laptop: { azioni: ["appare", "apri", "sparisce"], descr: "un portatile: «apri» = lo schermo si alza, si accende e mostra il «testo» (es. «IL SITO») o il «disegno» (es. il logo)" },
  cartello: { azioni: ["appare", "cade", "sparisce"], descr: "un cartello di legno su un palo con una scritta grande («testo», es. «OFFERTA», «1.000 €»); «cade» quando c'è già = si ribalta a terra (scartato)" },
  pacco: { azioni: ["appare", "apri", "sparisce"], descr: "un pacco: «apri» = le alette si aprono (consegna, prodotto, sorpresa)" },
  grafico: { azioni: ["appare", "cresce", "sparisce"], descr: "un grafico a tre barre: «cresce» = le barre salgono (risultati, crescita)" },
  orologio: { azioni: ["appare", "gira", "sparisce"], descr: "una sveglia: «gira» = le lancette corrono (tempo, ore di lavoro)" },
  secchio: { azioni: ["appare", "sparisce"], descr: "un secchio con lo straccio" },
  spray: { azioni: ["appare", "spruzza", "sparisce"], descr: "uno spruzzino: «spruzza» = una nuvoletta d'acqua" },
  sacco: { azioni: ["appare", "sparisce"], descr: "un sacco della spazzatura chiuso" },
  chiave: { azioni: ["appare", "gira", "sparisce"], descr: "una chiave: «gira» = ruota come in una serratura (soluzione, accesso)" },
  profilo: { azioni: ["appare", "segui", "sparisce"], descr: "il popup del profilo Instagram (solo l'@ e il tasto «Segui», niente foto né logo): «testo» = l'@ del profilo di chi parla (es. «@nomeprofilo»); «segui» = il tasto blu «Segui» viene premuto e diventa «Segui già». Per «seguimi», «sul profilo», «trovi altro sul profilo»; di solito in «sopra_casa». Se non sai l'@, non usarlo" },
};
export const POSTI: Record<string, { descr: string; inquadratura: string }> = {
  tavolo: { descr: "il tavolino del soggiorno", inquadratura: "tavolo" },
  pavimento: { descr: "il pavimento del soggiorno, davanti", inquadratura: "soggiorno" },
  angolo: { descr: "vicino all'angolo davanti a sinistra", inquadratura: "angolo" },
  bancone: { descr: "il bancone della cucina", inquadratura: "bancone" },
  cucina: { descr: "accanto ai fornelli", inquadratura: "cucina" },
  finestra: { descr: "davanti alla finestra", inquadratura: "finestra" },
  giardino: { descr: "il prato davanti alla casa", inquadratura: "giardino" },
  sopra_casa: { descr: "in aria accanto alla casa, sopra il prato, grande (si vede da «isola» e «isola_vicina»; va via da solo a fine scena o quando la camera entra in casa)", inquadratura: "isola_vicina" },
};

/** Gli oggetti che mostrano una scritta: senza «testo» non si capiscono senza audio. */
const CON_TESTO = ["cartellino", "telefono", "laptop", "cartello", "profilo"];

/** I disegni che laptop, telefono, cartello e cartellino sanno mostrare, al posto della scritta o accanto (Wesley,
 *  06/12/2026: «al posto della scritta "logo" poteva fare il logo»; nel confronto, ogni prezzo con la sua versione).
 *  Copia in los-video `src/mondo3d/catalogo.ts` (DISEGNI): vanno tenute uguali. */
export const DISEGNI: Record<string, string> = {
  logo_semplice: "un logo fatto in fretta: colori che litigano, ombra nera, forme storte (il logo economico, la prima versione)",
  logo_curato: "un logo professionale: quadrato scuro, anello e foglia dorati, pulito (il logo fatto bene, la versione più bella)",
};
const CON_DISEGNO = ["cartellino", "telefono", "laptop", "cartello"];
/** Le azioni che durano a lungo nel motore (secondi): le altre sono quasi istantanee. Uguale a `Piano.tsx`. */
const DURATE: Record<string, number> = { cresce: 1.4, gira: 2.5 };

const elenco = (o: Record<string, { descr: string }>, extra?: (k: string) => string) =>
  Object.entries(o).map(([k, v]) => `- ${k}: ${v.descr}${extra ? extra(k) : ""}`).join("\n");

export function formaMondo(durata: number): string {
  return `FORMA DEL PIANO (motore «mondo 3D in miniatura»: un plastico 3D su un'isola che galleggia, una casetta a spaccato con soggiorno e cucina, due omini in tuta blu). Il video dura ${durata} s.
Rispondi SOLO con JSON:
{"scene":[{"a":0,"b":<s>,"inquadratura":"<nome>","perche":"<cosa si vede e perché, max 100>"},…],
 "oggetti":[{"id":"<nome breve, es. soldi>","tipo":"<tipo da posare>","posto":"<posto>","testo":"<solo per cartellino, telefono, laptop, cartello: la scritta sull'oggetto, MAIUSCOLO, max 14; per profilo: l'@ del profilo>","disegno":"<facoltativo, solo per cartellino, telefono, laptop, cartello: un nome da DISEGNI>"},…],
 "azioni":[{"t":<secondo del video>,"cosa":"<oggetto del mondo o id di un oggetto posato>","fa":"<azione>","dove":"<posto, solo con «va»>"},…],
 "titoli":[{"da":<s>,"a":<s>,"testo":"<il NOME dell'elemento, MAIUSCOLO, max 16>","su":"<oggetto, id o posto a cui si attacca>"},…]}
Contratto:
- scene contigue da 0 a ${durata}: ogni scena 1,2–6 s; l'inquadratura mostra l'oggetto che agisce in quel tratto.
- ogni azione cade sul secondo in cui la voce dice la parola (guarda <parole>), al massimo 0,2 s prima; l'azione dell'oggetto è il senso della frase.
- gli oggetti posati si vedono solo dall'inquadratura del loro posto (o da una che lo comprende): mettili dove la camera andrà.
- SI DEVE CAPIRE ANCHE SENZA AUDIO: chi guarda col volume spento deve capire cosa succede. Ogni oggetto deve dire da solo cosa rappresenta: un prezzo, un'offerta, un nome stanno SCRITTI sull'oggetto («testo» di cartellino, cartello, telefono, laptop); niente oggetti vuoti o simbolici che si capiscono solo sentendo la frase.
- MOSTRA LA COSA, NON LA SUA PAROLA: se la frase parla di una cosa che si può disegnare (un logo), l'oggetto mostra la cosa («disegno»), non la parola «LOGO». In un confronto ogni opzione mostra cosa compri: il prezzo basso accanto alla versione semplice, il prezzo alto accanto a quella curata (cartello con «testo» = il prezzo e «disegno» = la sua versione). Chi guarda senza audio deve capire perché uno costa di più.
- UN CONCETTO, UN POSTO: gli oggetti di uno stesso esempio o confronto (il portatile col logo e i cartelli dei prezzi) stanno nello stesso posto o in posti che si vedono dalla stessa inquadratura (da «soggiorno» si vedono tavolo e pavimento). La camera non va avanti e indietro tra due inquadrature (A, B, A, B): ogni cambio di scena deve portare a una cosa nuova.
- le azioni che durano (cresce 1,4 s, gira 2,5 s) devono finire almeno 1 s prima del cambio di scena: se la frase è corta, falle partire all'inizio della frase o lascia la scena un po' più a lungo.
- titoli: solo il nome dell'elemento importante (es. «I FORNELLI», «100 ORE»), uno per volta, 0,6–3 s, attaccato all'oggetto; mai la stessa scritta che l'oggetto ha già (un cartellino «20.000 $» non vuole il titolo «20.000 $»); i sottotitoli della voce li mette il motore da solo.
- al massimo 12 oggetti posati e 40 azioni.

INQUADRATURE:
${elenco(INQUADRATURE)}

OGGETTI DEL MONDO (sempre presenti) e le loro azioni:
${elenco(OGGETTI, (k) => ` — azioni: ${OGGETTI[k].azioni.join(", ")}`)}

OGGETTI DA POSARE (campo «tipo») e le loro azioni:
${elenco(DA_POSARE, (k) => ` — azioni: ${DA_POSARE[k].azioni.join(", ")}`)}

DISEGNI (campo «disegno»):
${elenco(Object.fromEntries(Object.entries(DISEGNI).map(([k, v]) => [k, { descr: v }])))}

POSTI:
${elenco(POSTI, (k) => ` (si vede da «${POSTI[k].inquadratura}»)`)}`;
}

// ---------------------------------------------------------------------------- validazione
const num = (v: unknown, min: number, max: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n * 100) / 100)) : undefined; };
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
type Obj = Record<string, unknown>;

export function validaMondo(grezzo: unknown, durata: number): { piano: Obj | null; errori: string[]; avvisi: string[] } {
  const o = (grezzo && typeof grezzo === "object" ? grezzo : null) as Obj | null;
  if (!o) return { piano: null, errori: ["la risposta non è un JSON leggibile"], avvisi: [] };
  const errori: string[] = [];
  let scene = (Array.isArray(o.scene) ? o.scene : [])
    .map((x) => { const r = (x ?? {}) as Obj; const a = num(r.a, 0, durata), b = num(r.b, 0, durata); const q = str(r.inquadratura, 20);
      return a !== undefined && b !== undefined && INQUADRATURE[q] ? { a, b, inquadratura: q, perche: str(r.perche, 120) || undefined } : null; })
    .filter((x): x is { a: number; b: number; inquadratura: string; perche: string | undefined } => !!x)
    .sort((x, y) => x.a - y.a);
  scene = scene.filter((x, i, arr) => i === 0 || x.a > arr[i - 1].a + 0.3);
  if (scene.length < 3) errori.push(`troppe poche scene valide (${scene.length}): servono inquadrature del catalogo, una ogni 2–4 s`);
  if (scene.length) {
    scene[0].a = 0;
    for (let i = 0; i < scene.length - 1; i++) scene[i].b = scene[i + 1].a;
    scene[scene.length - 1].b = Math.round(durata * 100) / 100;
    const lunga = scene.find((x) => x.b - x.a > 8);
    if (lunga) errori.push(`la scena da ${lunga.a} s dura più di 8 s: dividila in due inquadrature`);
  }
  const oggetti = (Array.isArray(o.oggetti) ? o.oggetti : [])
    .map((x) => { const r = (x ?? {}) as Obj; const id = str(r.id, 24).toLowerCase().replace(/[^a-z0-9_]/g, ""); const tipo = str(r.tipo, 20); const posto = str(r.posto, 20);
      const testo = tipo === "profilo" ? (() => { const h = str(r.testo, 31).replace(/\s+/g, "").toLowerCase(); return h ? (h.startsWith("@") ? h : "@" + h) : ""; })()
        : CON_TESTO.includes(tipo) ? str(r.testo, 14).toUpperCase() : "";
      const disegno = CON_DISEGNO.includes(tipo) && DISEGNI[str(r.disegno, 24)] ? str(r.disegno, 24) : "";
      return id && DA_POSARE[tipo] && POSTI[posto] && !OGGETTI[id] ? { id, tipo, posto, ...(testo ? { testo } : {}), ...(disegno ? { disegno } : {}) } : null; })
    .filter((x): x is { id: string; tipo: string; posto: string; testo?: string; disegno?: string } => !!x)
    .filter((x, i, arr) => arr.findIndex((y) => y.id === x.id) === i)
    // il prompt chiede 12 oggetti e 40 azioni, ma un ritocco ne aggiunge a un piano già pieno: qui solo un tetto largo
    // (prima .slice(0, 12/40) tagliava in silenzio l'oggetto nuovo e l'ultima azione, il «segui» del profilo)
    .slice(0, 20);
  const muti = oggetti.filter((x) => (x.tipo === "cartellino" || x.tipo === "cartello" || x.tipo === "profilo") && !x.testo && !x.disegno).map((x) => x.id);
  if (muti.length) errori.push(`${muti.join(", ")}: un cartellino o un cartello senza «testo» né «disegno» non si capisce senza audio, scrivi la cifra o la parola`);
  const tipoDi = new Map(oggetti.map((x) => [x.id, x.tipo]));
  const azioni = (Array.isArray(o.azioni) ? o.azioni : [])
    .map((x) => { const r = (x ?? {}) as Obj; const t = num(r.t, 0, durata); const cosa = str(r.cosa, 24).toLowerCase(); const fa = str(r.fa, 16); const dove = str(r.dove, 20);
      if (t === undefined) return null;
      const lecite = OGGETTI[cosa]?.azioni ?? (tipoDi.has(cosa) ? DA_POSARE[tipoDi.get(cosa)!].azioni : null);
      if (!lecite?.includes(fa)) return null;
      if (fa === "va" && !POSTI[dove]) return null;
      return { t, cosa, fa, ...(fa === "va" ? { dove } : {}) }; })
    .filter(Boolean)
    .sort((x, y) => (x as { t: number }).t - (y as { t: number }).t)
    .slice(0, 70);
  const ancore = new Set([...Object.keys(OGGETTI), ...oggetti.map((x) => x.id), ...Object.keys(POSTI)]);
  const titoli = (Array.isArray(o.titoli) ? o.titoli : [])
    .map((x) => { const r = (x ?? {}) as Obj; const da = num(r.da, 0, durata), a = num(r.a, 0, durata); const testo = str(r.testo, 16).toUpperCase(); const su = str(r.su, 24).toLowerCase();
      return da !== undefined && a !== undefined && a - da >= 0.4 && testo && ancore.has(su) ? { da, a: Math.min(a, da + 3.5), testo, su } : null; })
    .filter((x): x is { da: number; a: number; testo: string; su: string } => !!x)
    .sort((x, y) => x.da - y.da);
  // un titolo uguale alla scritta del suo oggetto è un doppione (prova del 06/12: «20.000 $» due volte)
  const scritta = new Map(oggetti.map((x) => [x.id, x.testo ?? ""]));
  for (let i = titoli.length - 1; i >= 0; i--) if (scritta.get(titoli[i].su) === titoli[i].testo) titoli.splice(i, 1);
  for (let i = 0; i < titoli.length - 1; i++) if (titoli[i].a > titoli[i + 1].da) titoli[i].a = titoli[i + 1].da;
  if (!azioni.length) errori.push("nessuna azione valida: ogni frase importante deve far fare qualcosa a un oggetto del catalogo");
  if (errori.length) return { piano: null, errori, avvisi: [] };
  sistemaTempi(azioni as Azione[], oggetti, scene);
  // avvisi: il piano si può usare, ma al primo tentativo il regista lo rifà (Wesley, 06/12/2026: «la camera si sposta
  // avanti e indietro troppe volte inutilmente per un concetto»)
  const avvisi: string[] = [];
  for (let i = 0; i + 3 < scene.length; i++) {
    const [p, q, r, t] = scene.slice(i, i + 4).map((x) => x.inquadratura);
    if (p === r && q === t && p !== q && scene[i + 3].b - scene[i].a <= 14) {
      avvisi.push(`da ${scene[i].a} s la camera va avanti e indietro tra «${p}» e «${q}» (${p}, ${q}, ${p}, ${q}) per un concetto solo: metti gli oggetti dello stesso esempio o confronto in un posto solo, o in posti che si vedono dalla stessa inquadratura (da «soggiorno» si vedono tavolo e pavimento), oppure fai prima tutto in un posto e poi nell'altro senza tornare`);
      break;
    }
  }
  return { piano: { motore: "mondo3d", mondo: "casa", scene, oggetti, azioni, titoli: titoli.filter((x) => x.a - x.da >= 0.4) }, errori: [], avvisi };
}

type Azione = { t: number; cosa: string; fa: string; dove?: string };
/**
 * Due correzioni ai tempi che il regista sbaglia spesso (prova del 06/12/2026 su prova-mondo3d):
 * - un oggetto posato che ha finito il suo lavoro resta in giro fino a una «pulizia» finale (lo spruzzino da 13 s a 46 s,
 *   la sveglia accanto al portatile di un'altra frase): fermo da 6 s, sparisce al primo cambio di scena;
 * - il popup del profilo arrivava 0,2 s prima di «segui», e il tasto blu non si vedeva: appare almeno 2,5 s prima.
 */
function sistemaTempi(azioni: Azione[], oggetti: { id: string; tipo: string; posto?: string }[], scene: { a: number; b: number; inquadratura: string }[]) {
  // le azioni che durano (cresce 1,4 s, gira 2,5 s) devono finire dentro la loro scena e restare ferme ~1 s (Wesley,
  // 06/12/2026, sulle monete di «più della media»: «troppo veloce, diventa inutile; anticipa o falla durare di più»):
  // prima si allunga la scena rubando alla successiva, poi si anticipa l'azione (non prima che l'oggetto compaia)
  const r2 = (x: number) => Math.round(x * 100) / 100;
  for (const az of [...azioni].sort((x, y) => x.t - y.t)) {
    const dura = DURATE[az.fa];
    if (!dura) continue;
    const k = scene.findIndex((x) => az.t >= x.a && az.t < x.b);
    if (k < 0) continue;
    const serve = az.t + dura + 1;
    const dopo = scene[k + 1];
    if (serve > scene[k].b && dopo) {
      const prossima = azioni.filter((x) => x.t >= dopo.a && x !== az).map((x) => x.t).sort((x, y) => x - y)[0] ?? dopo.b;
      const nuovo = r2(Math.min(serve, dopo.b - 1.2, prossima - 0.3));
      if (nuovo > scene[k].b) { scene[k].b = nuovo; dopo.a = nuovo; }
    }
    if (serve > scene[k].b) {
      const comparsa = azioni.find((x) => x.cosa === az.cosa && (x.fa === "appare" || x.fa === "cade") && x.t <= az.t);
      az.t = r2(Math.max(scene[k].a + 0.3, comparsa ? comparsa.t + 0.3 : 0, Math.min(az.t, scene[k].b - dura - 1)));
    }
  }
  for (const o of oggetti) {
    const az = azioni.filter((x) => x.cosa === o.id).sort((x, y) => x.t - y.t);
    if (o.tipo === "profilo") {
      const segui = az.find((x) => x.fa === "segui"), appare = az.find((x) => x.fa === "appare");
      if (segui && appare && appare.t > segui.t - 2.5) {
        // non prima della scena di «segui», o di quella prima se anche lei guarda l'isola da fuori: da un'altra camera
        // (il giardino) il popup in aria esce tagliato
        const fuori = (x?: { inquadratura: string }) => x?.inquadratura === "isola" || x?.inquadratura === "isola_vicina";
        let k = scene.findIndex((x, i) => segui.t >= x.a && (i + 1 >= scene.length || segui.t < scene[i + 1].a));
        if (k > 0 && fuori(scene[k]) && fuori(scene[k - 1])) k--;
        const minimo = k >= 0 ? scene[k].a + 0.1 : 0;
        appare.t = Math.min(appare.t, Math.max(minimo, Math.round((segui.t - 2.5) * 100) / 100));
      }
      continue;
    }
    const ultima = [...az].reverse().find((x) => x.fa !== "sparisce");
    if (!ultima) continue;
    const via = az.find((x) => x.fa === "sparisce" && x.t > ultima.t);
    // se la camera torna sul suo posto dopo l'azione (es. «si torna sul logo»), resta fino alla fine di quella scena
    // (prova del 06/12: il portatile spariva proprio all'inizio della scena che lo mostrava di nuovo)
    const suo = POSTI[o.posto ?? ""]?.inquadratura;
    // solo i ritorni a catena (ognuno entro 6 s dal precedente): una scena del tavolo 20 s dopo è per un altro oggetto
    let ritorno: { a: number; b: number; inquadratura: string } | undefined, appiglio = ultima.t;
    for (let i = 0; i + 1 < scene.length; i++) {
      const x = scene[i];
      if (x.inquadratura !== suo || x.a <= ultima.t) continue;
      if (x.a > appiglio + 6 || x.a > (via?.t ?? Infinity) + 0.05) break;
      ritorno = x; appiglio = x.a;
    }
    const fine = ritorno ? scene[scene.indexOf(ritorno) + 1].a : undefined;
    const confine = fine !== undefined ? scene.find((x) => x.a >= Math.max(fine, ultima.t + 1.5))?.a : scene.find((x) => x.a >= ultima.t + 6)?.a;
    if (confine === undefined) continue;
    if (via && via.t <= confine + 0.01 && (fine === undefined || via.t >= fine - 0.01)) continue;
    if (via) via.t = confine; else azioni.push({ t: confine, cosa: o.id, fa: "sparisce" });
  }
  // al massimo due oggetti posati nello stesso posto (metodo §4): quando ne entra un terzo, il più vecchio va via
  const tratto = (id: string) => {
    const az = azioni.filter((x) => x.cosa === id).sort((x, y) => x.t - y.t);
    const via = az.find((x) => x.fa === "sparisce");
    return { da: az[0]?.t ?? 0, a: via?.t ?? Infinity, ultima: Math.max(...az.filter((x) => x.fa !== "sparisce").map((x) => x.t), -1), via };
  };
  for (const posto of new Set(oggetti.map((o) => o.posto))) {
    if (!posto || posto === "sopra_casa") continue;
    const qui = oggetti.filter((o) => o.posto === posto).map((o) => ({ id: o.id, ...tratto(o.id) })).sort((x, y) => x.da - y.da);
    for (const nuovo of qui) {
      const accesi = qui.filter((x) => x.id !== nuovo.id && x.da <= nuovo.da && x.a > nuovo.da).sort((x, y) => x.da - y.da);
      if (accesi.length < 2) continue;
      const vecchio = accesi.find((x) => x.ultima < nuovo.da - 0.3);
      if (!vecchio) continue;
      const t = Math.round((nuovo.da - 0.1) * 100) / 100;
      if (vecchio.via) vecchio.via.t = t; else azioni.push({ t, cosa: vecchio.id, fa: "sparisce" });
      vecchio.a = t;
    }
  }
  azioni.sort((x, y) => x.t - y.t);
}

export function testiMondo(piano: Obj): string[] {
  const out: string[] = [];
  for (const s of (piano.scene as Obj[] | undefined) ?? []) if (typeof s.perche === "string") out.push(s.perche);
  return out.filter((x) => x.split(/\s+/).length >= 8);
}

// ---------------------------------------------------------------------------- il piano (in sottofondo, come retention)
/** L'@ di chi parla per il popup del profilo (Fondamenta → Brand); senza, il regista non usa «profilo». */
async function handleDi(admin: SupabaseClient, utente: string): Promise<string> {
  const { data } = await admin.from("brand_cliente").select("handle").eq("id", utente).maybeSingle();
  const h = ((data as { handle: string | null } | null)?.handle ?? "").trim().replace(/\s+/g, "");
  return h ? (h.startsWith("@") ? h : "@" + h).toLowerCase().slice(0, 31) : "";
}
const rigaProfilo = (handle: string) => handle ? `PROFILO DI CHI PARLA: ${handle} (è il «testo» del popup «profilo»)` : "PROFILO DI CHI PARLA: non lo sappiamo (non usare «profilo»: per l'invito usa un cartello)";

async function metodo(admin: SupabaseClient, slugs: string[]): Promise<Documento[]> {
  const docs: Documento[] = [];
  for (const slug of slugs) {
    const d = await ultimo(admin, slug);
    if (!d || d.tipo !== "segreto") throw new HttpError(409, `Manca il documento ${slug}: pubblicalo prima con \`los pubblica\`.`);
    docs.push(d);
  }
  return docs;
}

export async function faiPianoMondo(admin: SupabaseClient, utente: string, b: Obj, stile: string, conf: { nome: string; segreti: string[] }) {
  const progetto = typeof b.progetto === "string" ? b.progetto.trim() : "";
  if (!PROGETTO.test(progetto) || progetto.length > 120) throw new HttpError(400, "progetto: solo minuscole, numeri e trattini");
  const parole = leggiParole(b.parole);
  const durata = Number(b.durata);
  if (!Number.isFinite(durata) || durata < 5 || durata > 180) throw new HttpError(400, "durata: da 5 a 180 secondi");
  const nota = typeof b.nota === "string" ? b.nota.trim().slice(0, 1000) : "";
  const docs = await metodo(admin, conf.segreti);
  const handle = await handleDi(admin, utente);
  const { data: riga, error } = await admin.from("los_piani")
    .insert({ cliente_id: utente, stile, progetto, ingresso: { parole: parole.length, durata, nota, motore: "mondo3d", handle: handle || null }, documenti: docs.map((d) => ({ slug: d.slug, versione: d.versione })), modello: MODELLO })
    .select("id").single();
  if (error || !riga) throw new Error(`los_piani insert: ${error?.message}`);
  const pianoId = (riga as { id: string }).id;
  inSottofondo(lavoro(admin, utente, pianoId, progetto, parole, durata, nota, handle, docs, conf.nome));
  return { piano_id: pianoId, stato: "in_corso", documenti: docs.map((d) => `${d.slug} v${d.versione}`) };
}

async function lavoro(admin: SupabaseClient, utente: string, pianoId: string, progetto: string, parole: ReturnType<typeof leggiParole>, durata: number, nota: string, handle: string, docs: Documento[], nome: string) {
  try {
    const sys = system(`Sei il «regista» di Los-editors, lo strumento di montaggio di Wesley Caicedo: ricevi le parole di un video di sola voce con i loro tempi e ne fai il piano nello stile «${nome}», un mondo 3D in miniatura, applicando il METODO.`, docs);
    const set = impronta(docs.map((d) => d.testo));
    const base = `PROGETTO: ${progetto}
${nota ? `NOTA DI CHI MONTA: ${nota}\n` : ""}${rigaProfilo(handle)}
<parole>
${paroleInTesto(parole)}
</parole>

${formaMondo(durata)}`;
    let correzione = "";
    let riserva: Obj | null = null;
    for (let tentativo = 1; tentativo <= 2; tentativo++) {
      const risposta = await streamAnthropicText({
        system: sys,
        user: correzione ? `${base}\n\nLa versione precedente non andava: ${correzione}\nRifalla tutta.` : base,
        maxTokens: 24000, tag: "los-editors:piano-mondo3d", utente, model: MODELLO, effort: "medium", timeoutMs: 300_000, riserva: { model: ANTHROPIC_MODEL },
      });
      const { piano, errori, avvisi } = validaMondo(risposta ? estraiOggetto(risposta) : null, durata);
      const trovate = piano ? fughe(testiMondo(piano), set) : [];
      if (piano && trovate.length === 0) {
        // un piano con solo avvisi va bene, ma al primo giro si chiede una versione migliore (e si tiene questo di riserva)
        if (avvisi.length && tentativo === 1) { riserva = piano; correzione = avvisi.join("; "); continue; }
        await admin.from("los_piani").update({ piano, stato: "pronto" }).eq("id", pianoId);
        return;
      }
      correzione = risposta === null ? "nessuna risposta." : trovate.length ? "contiene frasi copiate dal metodo: scrivi tutto con parole tue." : errori.join("; ");
    }
    if (riserva) { await admin.from("los_piani").update({ piano: riserva, stato: "pronto" }).eq("id", pianoId); return; }
    await admin.from("los_piani").update({ stato: "errore", errore: `piano non valido: ${correzione}`.slice(0, 480) }).eq("id", pianoId);
  } catch (e) {
    await admin.from("los_piani").update({ stato: "errore", errore: (e instanceof Error ? e.message : "errore").slice(0, 480) }).eq("id", pianoId);
  }
}


// ---------------------------------------------------------------------------- ritocco (revisione sul PC del cliente)
/**
 * La revisione a parole per il mondo 3D (06/12/2026): il cliente sceglie una o più scene di fila e dice cosa cambiare;
 * il regista rifà SOLO quel tratto (scene, azioni e titoli che cadono dentro, oggetti nuovi o cambiati) e il resto
 * resta com'è. Il piano intero ripassa da `validaMondo`; al PC torna il piano intero (scene, oggetti, azioni, titoli).
 */
export async function ritoccaMondo(admin: SupabaseClient, utente: string, b: Obj, stile: string, progetto: string, conf: { nome: string; segreti: string[] }) {
  const piano = (b.piano && typeof b.piano === "object" ? b.piano : null) as Obj | null;
  if (!piano || JSON.stringify(piano).length > 400_000) throw new HttpError(400, "piano mancante o troppo grande");
  const scene = Array.isArray(piano.scene) ? (piano.scene as Obj[]) : [];
  const durata = Number(piano.durata);
  if (scene.length < 2 || scene.length > 80 || !Number.isFinite(durata) || durata < 5 || durata > 180) throw new HttpError(400, "piano: scene o durata non valide");
  const da = Number(b.da), a = Number(b.a);
  if (!Number.isInteger(da) || !Number.isInteger(a) || da < 0 || a < da || a >= scene.length || a - da > 11) throw new HttpError(400, "da/a: le scene da rifare (indici, al massimo 12 di fila)");
  const richiesta = typeof b.richiesta === "string" ? b.richiesta.trim().slice(0, 1000) : "";
  if (richiesta.length < 3) throw new HttpError(400, "richiesta: scrivi cosa cambiare");
  const parole = leggiParole((piano.sottotitoli as Obj | undefined)?.parole ?? b.parole);
  const storia = (Array.isArray(b.storia) ? b.storia : []).map((x) => (typeof x === "string" ? x.trim().slice(0, 400) : "")).filter(Boolean).slice(-12);
  const docs = await metodo(admin, conf.segreti);
  const handle = await handleDi(admin, utente);
  const A = Number(scene[da].a), B = Number(scene[a].b);
  const dentro = (t: unknown) => Number(t) >= A - 0.01 && Number(t) < B - 0.01;
  const prima = { scene: scene.slice(da, a + 1), azioni: ((piano.azioni as Obj[] | undefined) ?? []).filter((x) => dentro(x.t)), titoli: ((piano.titoli as Obj[] | undefined) ?? []).filter((x) => dentro(x.da)) };
  const { data: riga, error } = await admin.from("los_piani")
    .insert({ cliente_id: utente, stile, progetto, ingresso: { tipo: "ritocco", motore: "mondo3d", da, a, tempo: [A, B], richiesta, prima }, documenti: docs.map((d) => ({ slug: d.slug, versione: d.versione })), modello: MODELLO })
    .select("id").single();
  if (error || !riga) throw new Error(`los_piani insert: ${error?.message}`);
  const pianoId = (riga as { id: string }).id;
  inSottofondo(lavoroRitocco(admin, utente, pianoId, { piano, scene, durata, da, a, A, B, richiesta, storia, parole, handle, docs, nome: conf.nome }));
  return { piano_id: pianoId, stato: "in_corso" };
}

type LavoroRitocco = { piano: Obj; scene: Obj[]; durata: number; da: number; a: number; A: number; B: number; richiesta: string; storia: string[]; parole: ReturnType<typeof leggiParole>; handle: string; docs: Documento[]; nome: string };

async function lavoroRitocco(admin: SupabaseClient, utente: string, pianoId: string, l: LavoroRitocco) {
  try {
    const sys = system(`Sei il «regista» di Los-editors, lo strumento di montaggio di Wesley Caicedo. Hai già fatto il piano di questo video nello stile «${l.nome}», un mondo 3D in miniatura; chi monta lo guarda e ti chiede di cambiare un tratto. Rifai solo quel tratto, applicando il METODO.`, l.docs);
    const set = impronta(l.docs.map((d) => d.testo));
    const azioni = (l.piano.azioni as Obj[] | undefined) ?? [];
    const titoli = (l.piano.titoli as Obj[] | undefined) ?? [];
    const oggetti = (l.piano.oggetti as Obj[] | undefined) ?? [];
    const dentro = (t: unknown) => Number(t) >= l.A - 0.01 && Number(t) < l.B - 0.01;
    // gli oggetti posati visibili quando comincia il tratto: l'ultima loro azione prima del tratto non è «sparisce»
    const inScena = oggetti.map((o) => String(o.id)).filter((id) => {
      const prima = azioni.filter((x) => String(x.cosa) === id && Number(x.t) < l.A - 0.01).sort((x, y) => Number(x.t) - Number(y.t));
      return prima.length > 0 && prima[prima.length - 1].fa !== "sparisce";
    });
    const elenco = l.scene.map((x, i) => `[${i}]${i >= l.da && i <= l.a ? " ← DA RIFARE" : ""} ${JSON.stringify(x)}`).join("\n");
    const base = `${rigaProfilo(l.handle)}
<parole>
${paroleInTesto(l.parole)}
</parole>

IL PIANO DI ADESSO
scene (numerate):
${elenco}
oggetti posati: ${JSON.stringify(oggetti)}
azioni: ${JSON.stringify(azioni)}
titoli: ${JSON.stringify(titoli)}

${l.storia.length ? `LE RICHIESTE DI PRIMA su questo video (già fatte: valgono ancora, non disfarle):
${l.storia.map((x) => `- ${x}`).join("\n")}

` : ""}LA RICHIESTA DI CHI MONTA ADESSO sulle scene da [${l.da}] a [${l.a}] (da ${l.A} s a ${l.B} s), con parole sue:
«${l.richiesta}»

COSA FAI
- Rifai SOLO il tratto da ${l.A} s a ${l.B} s: le scene nuove coprono esattamente quel tratto (la prima parte a ${l.A}, l'ultima finisce a ${l.B}); le azioni e i titoli del tratto sono quelli che scrivi tu (t e da dentro il tratto). Quello che c'è prima e dopo resta com'è: lega il tratto alla scena prima e a quella dopo.
- Puoi aggiungere oggetti posati nuovi (con un id nuovo) o cambiare posto, testo o disegno di uno che c'è (stesso id, stesso tipo: mai trasformare un oggetto che c'è in un altro).
- Oggetti posati ancora in scena all'inizio del tratto: ${inScena.length ? inScena.join(", ") : "nessuno"}. Quelli che nel tratto non servono più: dagli «sparisce», così non coprono quelli nuovi.
- Segui la richiesta alla lettera dove è chiara; dove è vaga («più chiaro», «più movimento») scegli tu come farlo dentro lo stile e il catalogo.
- I tempi sono secondi del video; l'azione cade sulla parola che la nomina.

Il catalogo è qui sotto; per questo ritocco la risposta è SOLO:
{"scene":[ …le scene nuove del tratto… ], "oggetti":[ …solo gli oggetti nuovi o cambiati… ], "azioni":[ …tutte le azioni del tratto… ], "titoli":[ …i titoli del tratto… ], "cambiato":"<una frase semplice: cosa hai cambiato>"}

${formaMondo(l.durata)}`;
    let correzione = "";
    for (let tentativo = 1; tentativo <= 2; tentativo++) {
      const risposta = await streamAnthropicText({
        system: sys,
        user: correzione ? `${base}\n\nLa versione precedente non andava: ${correzione}\nRifai il tratto.` : base,
        maxTokens: 6000, tag: "los-editors:ritocco-mondo3d", utente, model: MODELLO, effort: "medium", timeoutMs: 240_000, riserva: { model: ANTHROPIC_MODEL },
      });
      const r = risposta ? (estraiOggetto(risposta) as Obj | null) : null;
      const nuove = (Array.isArray(r?.scene) ? (r!.scene as Obj[]) : [])
        .filter((x) => x && typeof x === "object" && Number(x.a) >= l.A - 0.05 && Number(x.a) < l.B - 0.3)
        .sort((x, y) => Number(x.a) - Number(y.a));
      if (!nuove.length) { correzione = "nessuna scena nel tratto da rifare."; continue; }
      nuove[0] = { ...nuove[0], a: l.A };
      // oggetti: quelli di prima, sostituiti o aggiunti per id. Un id che c'era già non cambia tipo: nella prova del
      // 06/12 il regista aveva trasformato il portatile «scelte» nel cartello SEGUIMI e la scena del portatile era saltata
      const perId = new Map(oggetti.map((o) => [String(o.id).toLowerCase(), o]));
      const riusati: string[] = [];
      for (const o of (Array.isArray(r?.oggetti) ? (r!.oggetti as Obj[]) : [])) {
        if (!o || typeof o !== "object" || !o.id) continue;
        const id = String(o.id).toLowerCase(), prima = perId.get(id);
        if (prima && String(prima.tipo) !== String(o.tipo)) riusati.push(`«${id}» è un ${prima.tipo}`);
        perId.set(id, o);
      }
      if (riusati.length) { correzione = `hai cambiato tipo a oggetti che ci sono già (${riusati.join(", ")}): un oggetto nuovo ha un id nuovo.`; continue; }
      const nuoveAzioni = (Array.isArray(r?.azioni) ? (r!.azioni as Obj[]) : []).filter((x) => x && dentro(x.t));
      // un oggetto che il piano faceva sparire in questo tratto e che il regista non nomina più: resterebbe in scena
      // fino alla fine (nella prova i cartelli dei loghi accanto a SEGUIMI). Il suo «sparisce» resta.
      const nominati = new Set(nuoveAzioni.map((x) => String(x.cosa).toLowerCase()));
      const restano = azioni.filter((x) => dentro(x.t) && x.fa === "sparisce" && !nominati.has(String(x.cosa).toLowerCase()));
      const tutteAzioni = [...azioni.filter((x) => !dentro(x.t)), ...restano, ...nuoveAzioni];
      // un oggetto senza nessuna azione resterebbe in scena da 0: fuori
      const usati = new Set(tutteAzioni.map((x) => String(x.cosa).toLowerCase()));
      const intero = {
        scene: [...l.scene.slice(0, l.da), ...nuove, ...l.scene.slice(l.a + 1)],
        oggetti: [...perId.values()].filter((o) => usati.has(String(o.id).toLowerCase())),
        azioni: tutteAzioni,
        titoli: [...titoli.filter((x) => !dentro(x.da)), ...(Array.isArray(r?.titoli) ? (r!.titoli as Obj[]) : []).filter((x) => x && dentro(x.da))],
      };
      const { piano: valido, errori } = validaMondo(intero, l.durata);
      if (!valido) { correzione = errori.join("; "); continue; }
      const cambiato = typeof r?.cambiato === "string" ? r.cambiato.trim().slice(0, 300) : "";
      const tratto = (valido.scene as Obj[]).filter((x) => dentro(x.a));
      if (fughe([...testiMondo({ scene: tratto }), cambiato], set).length) { correzione = "contiene frasi copiate dal metodo: scrivi tutto con parole tue."; continue; }
      await admin.from("los_piani").update({ piano: { ...valido, cambiato, da: l.da, a: l.a, tempo: [l.A, l.B] }, stato: "pronto" }).eq("id", pianoId);
      return;
    }
    await admin.from("los_piani").update({ stato: "errore", errore: `ritocco non valido: ${correzione}`.slice(0, 480) }).eq("id", pianoId);
  } catch (e) {
    await admin.from("los_piani").update({ stato: "errore", errore: (e instanceof Error ? e.message : "errore").slice(0, 480) }).eq("id", pianoId);
  }
}
