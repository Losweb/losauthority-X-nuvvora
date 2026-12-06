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
  laptop: { azioni: ["appare", "apri", "sparisce"], descr: "un portatile: «apri» = lo schermo si alza, si accende e mostra il «testo» (es. «IL LOGO»)" },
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

const elenco = (o: Record<string, { descr: string }>, extra?: (k: string) => string) =>
  Object.entries(o).map(([k, v]) => `- ${k}: ${v.descr}${extra ? extra(k) : ""}`).join("\n");

export function formaMondo(durata: number): string {
  return `FORMA DEL PIANO (motore «mondo 3D in miniatura»: un plastico 3D su un'isola che galleggia, una casetta a spaccato con soggiorno e cucina, due omini in tuta blu). Il video dura ${durata} s.
Rispondi SOLO con JSON:
{"scene":[{"a":0,"b":<s>,"inquadratura":"<nome>","perche":"<cosa si vede e perché, max 100>"},…],
 "oggetti":[{"id":"<nome breve, es. soldi>","tipo":"<tipo da posare>","posto":"<posto>","testo":"<solo per cartellino, telefono, laptop, cartello: la scritta sull'oggetto, MAIUSCOLO, max 14; per profilo: l'@ del profilo>"},…],
 "azioni":[{"t":<secondo del video>,"cosa":"<oggetto del mondo o id di un oggetto posato>","fa":"<azione>","dove":"<posto, solo con «va»>"},…],
 "titoli":[{"da":<s>,"a":<s>,"testo":"<il NOME dell'elemento, MAIUSCOLO, max 16>","su":"<oggetto, id o posto a cui si attacca>"},…]}
Contratto:
- scene contigue da 0 a ${durata}: ogni scena 1,2–6 s; l'inquadratura mostra l'oggetto che agisce in quel tratto.
- ogni azione cade sul secondo in cui la voce dice la parola (guarda <parole>), al massimo 0,2 s prima; l'azione dell'oggetto è il senso della frase.
- gli oggetti posati si vedono solo dall'inquadratura del loro posto (o da una che lo comprende): mettili dove la camera andrà.
- SI DEVE CAPIRE ANCHE SENZA AUDIO: chi guarda col volume spento deve capire cosa succede. Ogni oggetto deve dire da solo cosa rappresenta: un prezzo, un'offerta, un nome stanno SCRITTI sull'oggetto («testo» di cartellino, cartello, telefono, laptop); niente oggetti vuoti o simbolici che si capiscono solo sentendo la frase.
- titoli: solo il nome dell'elemento importante (es. «I FORNELLI», «20.000 $»), uno per volta, 0,6–3 s, attaccato all'oggetto; i sottotitoli della voce li mette il motore da solo.
- al massimo 12 oggetti posati e 40 azioni.

INQUADRATURE:
${elenco(INQUADRATURE)}

OGGETTI DEL MONDO (sempre presenti) e le loro azioni:
${elenco(OGGETTI, (k) => ` — azioni: ${OGGETTI[k].azioni.join(", ")}`)}

OGGETTI DA POSARE (campo «tipo») e le loro azioni:
${elenco(DA_POSARE, (k) => ` — azioni: ${DA_POSARE[k].azioni.join(", ")}`)}

POSTI:
${elenco(POSTI, (k) => ` (si vede da «${POSTI[k].inquadratura}»)`)}`;
}

// ---------------------------------------------------------------------------- validazione
const num = (v: unknown, min: number, max: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n * 100) / 100)) : undefined; };
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
type Obj = Record<string, unknown>;

export function validaMondo(grezzo: unknown, durata: number): { piano: Obj | null; errori: string[] } {
  const o = (grezzo && typeof grezzo === "object" ? grezzo : null) as Obj | null;
  if (!o) return { piano: null, errori: ["la risposta non è un JSON leggibile"] };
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
      return id && DA_POSARE[tipo] && POSTI[posto] && !OGGETTI[id] ? { id, tipo, posto, ...(testo ? { testo } : {}) } : null; })
    .filter((x): x is { id: string; tipo: string; posto: string; testo?: string } => !!x)
    .filter((x, i, arr) => arr.findIndex((y) => y.id === x.id) === i)
    .slice(0, 12);
  const muti = oggetti.filter((x) => (x.tipo === "cartellino" || x.tipo === "cartello" || x.tipo === "profilo") && !x.testo).map((x) => x.id);
  if (muti.length) errori.push(`${muti.join(", ")}: un cartellino o un cartello senza «testo» non si capisce senza audio, scrivi la cifra o la parola`);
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
    .slice(0, 40);
  const ancore = new Set([...Object.keys(OGGETTI), ...oggetti.map((x) => x.id), ...Object.keys(POSTI)]);
  const titoli = (Array.isArray(o.titoli) ? o.titoli : [])
    .map((x) => { const r = (x ?? {}) as Obj; const da = num(r.da, 0, durata), a = num(r.a, 0, durata); const testo = str(r.testo, 16).toUpperCase(); const su = str(r.su, 24).toLowerCase();
      return da !== undefined && a !== undefined && a - da >= 0.4 && testo && ancore.has(su) ? { da, a: Math.min(a, da + 3.5), testo, su } : null; })
    .filter((x): x is { da: number; a: number; testo: string; su: string } => !!x)
    .sort((x, y) => x.da - y.da);
  for (let i = 0; i < titoli.length - 1; i++) if (titoli[i].a > titoli[i + 1].da) titoli[i].a = titoli[i + 1].da;
  if (!azioni.length) errori.push("nessuna azione valida: ogni frase importante deve far fare qualcosa a un oggetto del catalogo");
  if (errori.length) return { piano: null, errori };
  return { piano: { motore: "mondo3d", mondo: "casa", scene, oggetti, azioni, titoli: titoli.filter((x) => x.a - x.da >= 0.4) }, errori: [] };
}

export function testiMondo(piano: Obj): string[] {
  const out: string[] = [];
  for (const s of (piano.scene as Obj[] | undefined) ?? []) if (typeof s.perche === "string") out.push(s.perche);
  return out.filter((x) => x.split(/\s+/).length >= 8);
}

// ---------------------------------------------------------------------------- il piano (in sottofondo, come retention)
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
  // l'@ di chi parla per il popup del profilo (Fondamenta → Brand); senza, il regista non usa «profilo»
  const { data: br } = await admin.from("brand_cliente").select("handle").eq("id", utente).maybeSingle();
  const h = ((br as { handle: string | null } | null)?.handle ?? "").trim().replace(/\s+/g, "");
  const handle = h ? (h.startsWith("@") ? h : "@" + h).toLowerCase().slice(0, 31) : "";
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
${nota ? `NOTA DI CHI MONTA: ${nota}\n` : ""}${handle ? `PROFILO DI CHI PARLA: ${handle} (è il «testo» del popup «profilo»)` : "PROFILO DI CHI PARLA: non lo sappiamo (non usare «profilo»: per l'invito usa un cartello)"}
<parole>
${paroleInTesto(parole)}
</parole>

${formaMondo(durata)}`;
    let correzione = "";
    for (let tentativo = 1; tentativo <= 2; tentativo++) {
      const risposta = await streamAnthropicText({
        system: sys,
        user: correzione ? `${base}\n\nLa versione precedente non andava: ${correzione}\nRifalla tutta.` : base,
        maxTokens: 12000, tag: "los-editors:piano-mondo3d", utente, model: MODELLO, effort: "medium", timeoutMs: 300_000, riserva: { model: ANTHROPIC_MODEL },
      });
      const { piano, errori } = validaMondo(risposta ? estraiOggetto(risposta) : null, durata);
      const trovate = piano ? fughe(testiMondo(piano), set) : [];
      if (piano && trovate.length === 0) {
        await admin.from("los_piani").update({ piano, stato: "pronto" }).eq("id", pianoId);
        return;
      }
      correzione = risposta === null ? "nessuna risposta." : trovate.length ? "contiene frasi copiate dal metodo: scrivi tutto con parole tue." : errori.join("; ");
    }
    await admin.from("los_piani").update({ stato: "errore", errore: `piano non valido: ${correzione}`.slice(0, 480) }).eq("id", pianoId);
  } catch (e) {
    await admin.from("los_piani").update({ stato: "errore", errore: (e instanceof Error ? e.message : "errore").slice(0, 480) }).eq("id", pianoId);
  }
}
