import { z } from "zod";
import type { Database, Json } from "../../src/integrations/supabase/types";
import {
  GIORNI,
  NOME_GIORNO,
  PILASTRI,
  TIPI_STORIA,
  pulisciGiorno,
  pulisciPiano,
  type Giorno,
  type GiornoPiano,
  type PianoStories,
  type RigaDopo,
  type Storia,
} from "../../supabase/functions/_shared/stories/forma";
import { CLIENTE, DATA, ErroreStrumento, ID, clientePer, strumento, type Contesto, type EsitoStrumento } from "./comune";

/**
 * Gli strumenti MCP delle storie Instagram (30/11/2026, richiesta di Wesley: «facciamo collegare
 * alle stories: leggere il piano storie, aggiornare le storie riempiendo le [parentesi], e anche
 * il calendario delle stories»). Il Claude del cliente conosce la sua vita: legge le storie che
 * ha scritto Aura e completa le parti tra parentesi quadre con i fatti veri, chiedendoli al
 * cliente quando non li sa. La struttura (giorni, ordine, pilastri, segnali) è di Aura.
 *
 * Lavorano con il token dell'utente (RLS di `piano_stories` e `storie_calendario`). Il contenuto
 * del piano si può cambiare dal browser solo quando è «pronto» (trigger, migrazione 95) e passa
 * sempre da `pulisciPiano` / `pulisciGiorno`, come quello che scrive Aura. Niente eliminazione.
 */

type RigaPiano = Pick<Database["public"]["Tables"]["piano_stories"]["Row"], "id" | "cliente_id" | "nome" | "contenuto" | "stato" | "created_at" | "updated_at">;
type RigaCalendario = Database["public"]["Tables"]["storie_calendario"]["Row"];

const COLONNE_PIANO = "id, cliente_id, nome, contenuto, stato, created_at, updated_at";

export const STATI_CALENDARIO = ["da_fare", "pronta", "pubblicata"] as const;
const ETICHETTA_STATO: Record<(typeof STATI_CALENDARIO)[number], string> = { da_fare: "Da girare", pronta: "Pronta", pubblicata: "Pubblicata" };

// ---------------------------------------------------------------------------------------------
// Le parti da completare: i segnaposto tra parentesi quadre ([risultato vero], [nome del cliente])
// ---------------------------------------------------------------------------------------------

const SEGNAPOSTO = /\[[^\]\n]{2,80}\]/g;

function segnaposto(testi: (string | undefined)[]): string[] {
  return testi.flatMap((t) => t?.match(SEGNAPOSTO) ?? []);
}

const testiStoria = (s: Storia) => [s.ripresa, ...s.testo, s.voce, s.sottotitolo, s.sondaggio?.domanda, s.sondaggio?.a, s.sondaggio?.b, s.alternativa];
const segnapostoStoria = (s: Storia) => segnaposto(testiStoria(s));
const segnapostoDopo = (dopo: RigaDopo[]) => segnaposto(dopo.map((r) => r.testo));
const contaGiorno = (g: GiornoPiano) => g.storie.reduce((n, s) => n + segnapostoStoria(s).length, 0) + segnapostoDopo(g.dopo).length;
const contaPiano = (p: PianoStories) => (p.giorni ?? []).reduce((n, g) => n + contaGiorno(g), 0);

/** Un giorno come lo legge Claude: le storie numerate da 1, con le parti da completare di ognuna. */
function giornoPerClaude(g: GiornoPiano) {
  return {
    giorno: g.giorno,
    nome_giorno: NOME_GIORNO[g.giorno],
    titolo: g.titolo,
    per: g.per,
    fine: g.fine,
    reel: g.reel,
    perche: g.perche,
    pilastro: g.pilastro,
    storie: g.storie.map((s, i) => ({ numero: i + 1, ...s, da_completare: segnapostoStoria(s) })),
    dopo: g.dopo,
    da_completare_nel_dopo: segnapostoDopo(g.dopo),
  };
}

// ---------------------------------------------------------------------------------------------
// Date (ora italiana) e nomi
// ---------------------------------------------------------------------------------------------

const ISO_ROMA = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" });
const oggiRoma = () => ISO_ROMA.format(new Date());

function piuGiorni(iso: string, n: number): string {
  const [a, m, g] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, g + n)).toISOString().slice(0, 10);
}

/** Il lunedì della settimana di una data ("YYYY-MM-DD"). */
function lunediDi(iso: string): string {
  const [a, m, g] = iso.split("-").map(Number);
  const giorno = new Date(Date.UTC(a, m - 1, g)).getUTCDay(); // 0 = domenica
  return piuGiorni(iso, giorno === 0 ? -6 : 1 - giorno);
}

/** Come nell'app: oggi se è lunedì, altrimenti il prossimo lunedì. */
function lunediProposto(): string {
  const oggi = oggiRoma();
  const lunedi = lunediDi(oggi);
  return lunedi === oggi ? oggi : piuGiorni(lunedi, 7);
}

const dataDelGiorno = (lunedi: string, giorno: Giorno) => piuGiorni(lunedi, GIORNI.indexOf(giorno));

const giornoMese = (iso: string) => new Date(iso).toLocaleDateString("it-IT", { timeZone: "Europe/Rome", day: "numeric", month: "long" });

/** Il nome del piano: quello scelto dal cliente, se no «Settimana del 29 novembre», come nell'app. */
const nomePiano = (r: Pick<RigaPiano, "nome" | "created_at">) => r.nome?.trim() || `Settimana del ${giornoMese(r.created_at)}`;

// ---------------------------------------------------------------------------------------------
// Lettura
// ---------------------------------------------------------------------------------------------

/** Un piano per id (il cliente solo tra i suoi), oppure l'ultimo pronto del cliente. */
async function leggiPiano(ctx: Contesto, id: string | undefined, cliente: string | undefined): Promise<RigaPiano> {
  if (id) {
    let q = ctx.db.from("piano_stories").select(COLONNE_PIANO).eq("id", id);
    if (ctx.clienteFisso) q = q.eq("cliente_id", ctx.clienteFisso);
    const { data, error } = await q.maybeSingle();
    if (error) throw error;
    if (!data) throw new ErroreStrumento(`Nessun piano con id ${id}. Usa \`elenca_piani_stories\` per vedere quelli che ci sono.`);
    return data;
  }
  const c = await clientePer(ctx, cliente);
  const { data, error } = await ctx.db
    .from("piano_stories")
    .select(COLONNE_PIANO)
    .eq("cliente_id", c.id)
    .eq("stato", "pronto")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new ErroreStrumento("Non c'è ancora nessun piano di storie pronto. Il piano lo scrive Aura dal sito, nella pagina Piano Stories.");
  return data;
}

function pianoPronto(r: RigaPiano) {
  if (r.stato !== "pronto") {
    throw new ErroreStrumento(r.stato === "in_corso" ? "Aura sta ancora scrivendo questo piano: riprova tra un minuto." : "Questo piano non è stato scritto (errore di Aura): scegline un altro.");
  }
}

/** Un giorno del calendario per id (il cliente solo tra i suoi). */
async function leggiCalendario(ctx: Contesto, id: string): Promise<RigaCalendario> {
  let q = ctx.db.from("storie_calendario").select("*").eq("id", id);
  if (ctx.clienteFisso) q = q.eq("cliente_id", ctx.clienteFisso);
  const { data, error } = await q.maybeSingle();
  if (error) throw error;
  if (!data) throw new ErroreStrumento(`Nessun giorno del calendario delle storie con id ${id}. Usa \`elenca_calendario_stories\`.`);
  return data;
}

/** Le storie di una riga del calendario nella forma del piano (pulite come quelle di Aura). */
function giornoDiCalendario(r: RigaCalendario): GiornoPiano {
  const g = pulisciGiorno({ giorno: r.giorno ?? "lun", titolo: r.titolo, per: r.per ?? "", fine: r.fine ?? "", reel: r.reel ?? undefined, storie: r.storie, dopo: r.dopo });
  return g ?? { giorno: "lun", titolo: r.titolo, per: "", fine: "", storie: [], dopo: [] };
}

function calendarioPerClaude(r: RigaCalendario) {
  const g = giornoDiCalendario(r);
  const { giorno: _g, nome_giorno: _n, perche: _p, pilastro: _pi, ...resto } = giornoPerClaude(g);
  return {
    id: r.id,
    data: r.data,
    stato: r.stato,
    stato_etichetta: ETICHETTA_STATO[r.stato as keyof typeof ETICHETTA_STATO] ?? r.stato,
    note: r.note,
    piano_id: r.piano_id,
    giorno_del_piano: r.giorno,
    ...resto,
    titolo: r.titolo,
    parti_da_completare: contaGiorno(g),
  };
}

// ---------------------------------------------------------------------------------------------
// Scrittura
// ---------------------------------------------------------------------------------------------

function erroreDb(error: { message?: string; code?: string }): never {
  const msg = error.message ?? "";
  if (error.code === "42501") throw new ErroreStrumento("Il tuo account non può modificare queste storie.");
  if (error.code === "23514" || error.code === "23505") throw new ErroreStrumento(`Valore non accettato: ${msg}`);
  if (error.code === "P0001") throw new ErroreStrumento(msg);
  throw error;
}

const URL_PIANO = (ctx: Contesto, clienteId: string) => (ctx.clienteFisso ? `${ctx.sito}/area/piano-stories?vista=settimana` : `${ctx.sito}/clienti/${clienteId}`);
const URL_CALENDARIO = (ctx: Contesto, clienteId: string) => (ctx.clienteFisso ? `${ctx.sito}/area/workflow?tipo=stories` : `${ctx.sito}/clienti/${clienteId}`);

/** Salva il piano solo se nessuno l'ha cambiato da quando è stato letto (stesso `updated_at`). */
async function salvaPiano(ctx: Contesto, riga: RigaPiano, piano: PianoStories): Promise<void> {
  const { data, error } = await ctx.db
    .from("piano_stories")
    .update({ contenuto: piano as unknown as Json })
    .eq("id", riga.id)
    .eq("cliente_id", riga.cliente_id)
    .eq("updated_at", riga.updated_at)
    .select("id");
  if (error) erroreDb(error);
  if (!data?.length) throw new ErroreStrumento("Il piano è cambiato mentre ci lavoravi: rileggilo con `leggi_piano_stories` e riprova.");
}

type CampiStoria = Partial<{
  tipo: Storia["tipo"];
  ripresa: string;
  testo: string[];
  voce: string | null;
  sottotitolo: string | null;
  sondaggio: Storia["sondaggio"] | null;
  parola: string | null;
  segnale: string;
  formato: string;
  alternativa: string | null;
  quando: string | null;
  fonte: string | null;
  pilastro: Storia["pilastro"] | null;
}>;

const CHIAVI_STORIA = ["tipo", "ripresa", "testo", "voce", "sottotitolo", "sondaggio", "parola", "segnale", "formato", "alternativa", "quando", "fonte", "pilastro"] as const;

/** Applica i campi a una storia del giorno e ripulisce il giorno come fa Aura. */
function cambiaStoria(g: GiornoPiano, numero: number, campi: CampiStoria): { giorno: GiornoPiano; cambiati: string[] } {
  if (numero > g.storie.length) {
    throw new ErroreStrumento(`${NOME_GIORNO[g.giorno]} ha ${g.storie.length} storie: il numero va da 1 a ${g.storie.length}.`);
  }
  const storia: Record<string, unknown> = { ...g.storie[numero - 1] };
  const cambiati: string[] = [];
  for (const k of CHIAVI_STORIA) {
    const v = campi[k];
    if (v === undefined) continue;
    cambiati.push(k);
    if (v === null) delete storia[k];
    else storia[k] = v;
  }
  if (!cambiati.length) throw new ErroreStrumento("Nessun campo da modificare.");
  const storie = g.storie.map((s, i) => (i === numero - 1 ? storia : s));
  const pulito = pulisciGiorno({ ...g, storie } as unknown as Record<string, unknown>);
  if (!pulito || pulito.storie.length !== g.storie.length) {
    throw new ErroreStrumento("Così la storia resterebbe senza ripresa o senza testo: ogni storia ha la ripresa e almeno una riga di testo, un sondaggio o un sottotitolo.");
  }
  return { giorno: pulito, cambiati };
}

function riepilogoStoria(g: GiornoPiano, numero: number): string {
  const resta = segnapostoStoria(g.storie[numero - 1]);
  const totale = contaGiorno(g);
  return (
    (resta.length ? `In questa storia restano da completare: ${resta.join(", ")}.` : "In questa storia non resta niente tra parentesi.") +
    ` In tutto ${NOME_GIORNO[g.giorno].toLowerCase()} ${totale === 1 ? "resta 1 parte" : `restano ${totale} parti`} da completare.`
  );
}

// ---------------------------------------------------------------------------------------------
// Schemi
// ---------------------------------------------------------------------------------------------

const GIORNO = z.enum(GIORNI).describe("Il giorno del piano: lun, mar, mer, gio, ven, sab, dom.");
const NUMERO = z.number().int().min(1).max(8).describe("Il numero della storia nel giorno (da 1, come in `leggi_piano_stories`).");

const campiStoria = {
  tipo: z.enum(TIPI_STORIA).optional().describe(`Come si gira: ${TIPI_STORIA.join(", ")}.`),
  ripresa: z.string().trim().min(1).max(260).optional().describe("Cosa si riprende (la scena)."),
  testo: z.array(z.string().trim().min(1).max(140)).max(4).optional().describe("Il testo scritto sulla storia, una riga per etichetta (massimo 4). Sostituisce tutte le righe: rimanda anche quelle che non cambiano."),
  voce: z.string().trim().max(700).nullable().optional().describe("Solo se si parla: le parole da dire, intere. null per toglierla."),
  sottotitolo: z.string().trim().max(140).nullable().optional().describe("Solo se si parla: la riga dei sottotitoli. null per toglierla."),
  sondaggio: z
    .object({ domanda: z.string().trim().min(1).max(90), a: z.string().trim().min(1).max(60), b: z.string().trim().min(1).max(60) })
    .nullable()
    .optional()
    .describe("Il sondaggio della storia (domanda e due risposte). null per toglierlo."),
  parola: z.string().trim().max(24).nullable().optional().describe("La parola da scrivere in risposta (lettere e numeri). null per toglierla."),
  segnale: z.string().trim().max(40).optional().describe("Il segnale che manda la storia («Ti capisco», «Ho clienti»…). Cambialo solo se il cliente lo chiede."),
  formato: z.string().trim().max(80).optional().describe("Il formato in poche parole («Foto + testo»)."),
  alternativa: z.string().trim().max(300).nullable().optional().describe("Una versione di riserva. null per toglierla."),
  quando: z.string().trim().max(40).nullable().optional().describe("Quando pubblicarla («Prima della call», «Alle 18»)."),
  fonte: z
    .string()
    .trim()
    .max(120)
    .nullable()
    .optional()
    .describe("Da dove viene il fatto vero che hai usato («Detto dal cliente a Claude il 30/11», «Caso vero: Luca, 3 clienti in 2 mesi»). Mettila sempre quando completi una parte tra parentesi."),
  pilastro: z.enum(PILASTRI).nullable().optional().describe("valore | connessione | vendita. Cambialo solo se il cliente lo chiede."),
};

const DOPO = z
  .array(z.object({ chi: z.enum(["tu", "lui", "nota"]), testo: z.string().trim().min(1).max(400) }))
  .max(8)
  .describe("La conversazione privata del dopo, intera (sostituisce quella che c'è): chi = tu (il cliente) | lui (chi gli scrive) | nota.");

const schemaElencaPiani = z.object({
  cliente: CLIENTE.optional(),
  limite: z.number().int().min(1).max(12).optional().describe("Quanti piani al massimo (predefinito 12, gli ultimi)."),
});

const schemaLeggiPiano = z.object({
  cliente: CLIENTE.optional(),
  id: ID.optional().describe("Id del piano (da `elenca_piani_stories`). Senza id: l'ultimo piano pronto."),
});

const schemaStoriaPiano = z.object({ piano_id: ID.describe("Id del piano."), giorno: GIORNO, numero: NUMERO, ...campiStoria });

const schemaGiornoPiano = z.object({
  piano_id: ID.describe("Id del piano."),
  giorno: GIORNO,
  titolo: z.string().trim().max(80).optional().describe("Il nome della sequenza («Valore + invito»)."),
  per: z.string().trim().max(40).optional().describe("A quale partenza dell'avatar parla, oppure «tutti»."),
  fine: z.string().trim().max(200).optional().describe("Cosa pensa o fa la persona dopo l'ultima storia."),
  reel: z.string().trim().max(160).nullable().optional().describe("Il reel abbinato. null per toglierlo."),
  dopo: DOPO.optional(),
});

const schemaElencaCalendario = z.object({
  cliente: CLIENTE.optional(),
  da: DATA.optional().describe("Dal giorno (incluso). Predefinito: 7 giorni fa."),
  a: DATA.optional().describe("Fino al giorno (incluso)."),
  stato: z.enum(STATI_CALENDARIO).optional().describe("da_fare (da girare) | pronta (girata, da pubblicare) | pubblicata."),
  limite: z.number().int().min(1).max(100).optional().describe("Quanti giorni al massimo (predefinito 40)."),
});

const schemaIdCalendario = z.object({ id: ID.describe("Id del giorno nel calendario delle storie (da `elenca_calendario_stories`).") });

const schemaStoriaCalendario = z.object({ id: schemaIdCalendario.shape.id, numero: NUMERO.describe("Il numero della storia nel giorno (da 1)."), ...campiStoria });

const schemaGiornoCalendario = z.object({
  id: schemaIdCalendario.shape.id,
  data: DATA.optional().describe("Spostalo a un altro giorno (AAAA-MM-GG)."),
  stato: z.enum(STATI_CALENDARIO).optional().describe("da_fare (da girare) | pronta (girata, da pubblicare) | pubblicata."),
  titolo: z.string().trim().min(1).max(120).optional(),
  per: z.string().trim().max(40).nullable().optional(),
  fine: z.string().trim().max(200).nullable().optional(),
  reel: z.string().trim().max(160).nullable().optional(),
  note: z.string().trim().max(2000).nullable().optional().describe("Appunti del cliente."),
  dopo: DOPO.optional(),
});

const schemaPorta = z.object({
  piano_id: ID.describe("Id del piano."),
  settimana: DATA.optional().describe("Un giorno qualsiasi della settimana in cui pubblicarlo: conta il suo lunedì. Predefinito: oggi se è lunedì, se no il prossimo lunedì."),
});

// ---------------------------------------------------------------------------------------------
// Gli strumenti
// ---------------------------------------------------------------------------------------------

export const STRUMENTI_STORIE = [
  strumento({
    nome: "elenca_piani_stories",
    titolo: "Elenca i piani di storie",
    descrizione: "I piani di storie Instagram della settimana scritti da Aura (gli ultimi 12), con quante storie e quante parti tra [parentesi] restano da completare.",
    schema: schemaElencaPiani,
    soloLettura: true,
    async esegui(input, ctx): Promise<EsitoStrumento> {
      const c = await clientePer(ctx, input.cliente);
      const { data, error } = await ctx.db
        .from("piano_stories")
        .select(COLONNE_PIANO)
        .eq("cliente_id", c.id)
        .order("created_at", { ascending: false })
        .limit(input.limite ?? 12);
      if (error) throw error;
      const piani = (data ?? []).map((r) => {
        const p = pulisciPiano(r.contenuto);
        return {
          id: r.id,
          nome: nomePiano(r),
          creato_il: r.created_at,
          stato: r.stato,
          promessa: p.promessa ?? null,
          storie: (p.giorni ?? []).reduce((n, g) => n + g.storie.length, 0),
          parti_da_completare: contaPiano(p),
        };
      });
      const righe = piani.map((p) => `- ${p.nome}${p.stato === "pronto" ? ` · ${p.storie} storie · ${p.parti_da_completare} da completare` : ` · ${p.stato}`} (id ${p.id})`);
      return {
        testo: (c.nome ? `Piani di ${c.nome}. ` : "") + (piani.length ? `${piani.length} piani, dal più recente:\n${righe.join("\n")}` : "Nessun piano di storie: lo scrive Aura dal sito, nella pagina Piano Stories."),
        dati: { piani },
      };
    },
  }),
  strumento({
    nome: "leggi_piano_stories",
    titolo: "Leggi un piano di storie",
    descrizione:
      "Il piano intero: promessa, strategia, regalo, e giorno per giorno le storie numerate (ripresa, testo, voce, sondaggio, segnale, pilastro…) con le parti tra [parentesi quadre] da completare e la conversazione privata del dopo. Dice anche se il piano è già nel calendario. Senza id legge l'ultimo piano pronto.",
    schema: schemaLeggiPiano,
    soloLettura: true,
    async esegui(input, ctx): Promise<EsitoStrumento> {
      const r = await leggiPiano(ctx, input.id, input.cliente);
      pianoPronto(r);
      const p = pulisciPiano(r.contenuto);
      const { data: nelCalendario, error } = await ctx.db.from("storie_calendario").select("id, data, giorno").eq("piano_id", r.id).order("data");
      if (error) throw error;
      const piano = {
        id: r.id,
        nome: nomePiano(r),
        creato_il: r.created_at,
        promessa: p.promessa,
        per_chi: p.per_chi,
        segnale: p.segnale,
        regalo: p.regalo,
        strategia: p.strategia,
        mix: p.mix,
        da_preparare: p.da_preparare,
        giorni: (p.giorni ?? []).map(giornoPerClaude),
        parti_da_completare: contaPiano(p),
        nel_calendario: nelCalendario ?? [],
      };
      const avviso = nelCalendario?.length
        ? `\nATTENZIONE: questo piano è già nel calendario delle storie (${nelCalendario.map((g) => `${g.giorno} ${g.data}`).join(", ")}). Le modifiche al piano NON cambiano il calendario: completa le storie anche lì (aggiorna_storia_calendario) oppure riporta il piano nel calendario dopo averlo completato (porta_piano_nel_calendario).`
        : "";
      return {
        testo: `Piano «${piano.nome}»: ${piano.parti_da_completare} parti da completare.${avviso}\n${JSON.stringify(piano, null, 2)}`,
        dati: { piano },
      };
    },
  }),
  strumento({
    nome: "aggiorna_storia_piano",
    titolo: "Aggiorna una storia del piano",
    descrizione:
      "Cambia una storia del piano (giorno + numero): si mandano solo i campi da cambiare. Serve soprattutto per sostituire le parti tra [parentesi quadre] con i fatti veri del cliente, mettendo in `fonte` da dove vengono. Se un fatto non lo sai, chiedilo al cliente: non inventarlo.",
    schema: schemaStoriaPiano,
    soloLettura: false,
    async esegui(input, ctx): Promise<EsitoStrumento> {
      const r = await leggiPiano(ctx, input.piano_id, undefined);
      pianoPronto(r);
      const p = pulisciPiano(r.contenuto);
      const i = (p.giorni ?? []).findIndex((g) => g.giorno === input.giorno);
      if (i < 0) throw new ErroreStrumento(`Il piano non ha storie ${NOME_GIORNO[input.giorno].toLowerCase()}.`);
      const { piano_id: _p, giorno: _g, numero, ...campi } = input;
      const { giorno, cambiati } = cambiaStoria(p.giorni![i], numero, campi);
      const nuovo = pulisciPiano({ ...p, giorni: p.giorni!.map((g, j) => (j === i ? giorno : g)) });
      await salvaPiano(ctx, r, nuovo);
      return {
        testo: `Storia ${numero} di ${NOME_GIORNO[input.giorno].toLowerCase()} aggiornata (${cambiati.join(", ")}). ${riepilogoStoria(giorno, numero)} ${URL_PIANO(ctx, r.cliente_id)}`,
        dati: { storia: giornoPerClaude(giorno).storie[numero - 1] },
      };
    },
  }),
  strumento({
    nome: "aggiorna_giorno_piano",
    titolo: "Aggiorna un giorno del piano",
    descrizione:
      "Cambia le parti di un giorno del piano che non sono storie: titolo della sequenza, a chi parla, cosa succede alla fine, reel abbinato e la conversazione privata del dopo (anche lì ci sono parti tra [parentesi]).",
    schema: schemaGiornoPiano,
    soloLettura: false,
    async esegui(input, ctx): Promise<EsitoStrumento> {
      const r = await leggiPiano(ctx, input.piano_id, undefined);
      pianoPronto(r);
      const p = pulisciPiano(r.contenuto);
      const i = (p.giorni ?? []).findIndex((g) => g.giorno === input.giorno);
      if (i < 0) throw new ErroreStrumento(`Il piano non ha storie ${NOME_GIORNO[input.giorno].toLowerCase()}.`);
      const { piano_id: _p, giorno: _g, ...campi } = input;
      const cambiati = Object.entries(campi).filter(([, v]) => v !== undefined);
      if (!cambiati.length) throw new ErroreStrumento("Nessun campo da modificare.");
      const prima = p.giorni![i] as unknown as Record<string, unknown>;
      const modificato: Record<string, unknown> = { ...prima };
      for (const [k, v] of cambiati) {
        if (v === null) delete modificato[k];
        else modificato[k] = v;
      }
      const giorno = pulisciGiorno(modificato);
      if (!giorno) throw new ErroreStrumento("Giorno non valido.");
      await salvaPiano(ctx, r, pulisciPiano({ ...p, giorni: p.giorni!.map((g, j) => (j === i ? giorno : g)) }));
      const resta = contaGiorno(giorno);
      return {
        testo: `${NOME_GIORNO[input.giorno]} aggiornato (${cambiati.map(([k]) => k).join(", ")}). ${resta === 1 ? "Resta 1 parte" : `Restano ${resta} parti`} da completare in questo giorno. ${URL_PIANO(ctx, r.cliente_id)}`,
        dati: { giorno: giornoPerClaude(giorno) },
      };
    },
  }),
  strumento({
    nome: "porta_piano_nel_calendario",
    titolo: "Porta il piano nel calendario",
    descrizione:
      "Mette il piano nel calendario delle storie: un giorno del calendario per ogni giorno del piano con storie, nella settimana scelta. Se il piano era già nel calendario aggiorna date e storie di quei giorni (stato e note restano; le modifiche fatte solo nel calendario a quei giorni si perdono). Chiedi conferma al cliente prima di farlo.",
    schema: schemaPorta,
    soloLettura: false,
    async esegui(input, ctx): Promise<EsitoStrumento> {
      const r = await leggiPiano(ctx, input.piano_id, undefined);
      pianoPronto(r);
      const p = pulisciPiano(r.contenuto);
      const lunedi = input.settimana ? lunediDi(input.settimana) : lunediProposto();
      const righe = (p.giorni ?? [])
        .filter((g) => g.storie.length > 0)
        .map((g) => ({
          cliente_id: r.cliente_id,
          piano_id: r.id,
          giorno: g.giorno,
          data: dataDelGiorno(lunedi, g.giorno),
          titolo: (g.titolo || "Storie").slice(0, 120),
          per: g.per || null,
          fine: g.fine || null,
          reel: g.reel ?? null,
          storie: g.storie as unknown as Json,
          dopo: g.dopo as unknown as Json,
        }));
      if (!righe.length) throw new ErroreStrumento("Il piano non ha storie da portare nel calendario.");
      const { data, error } = await ctx.db.from("storie_calendario").upsert(righe, { onConflict: "piano_id,giorno" }).select("id, data, giorno").order("data");
      if (error) erroreDb(error);
      const giorni = data ?? [];
      return {
        testo: `Piano «${nomePiano(r)}» nel calendario dalla settimana del ${lunedi}: ${giorni.map((g) => `${g.giorno} ${g.data} (id ${g.id})`).join(", ")}. ${URL_CALENDARIO(ctx, r.cliente_id)}`,
        dati: { giorni },
      };
    },
  }),
  strumento({
    nome: "elenca_calendario_stories",
    titolo: "Elenca il calendario delle storie",
    descrizione: "I giorni del calendario delle storie, in ordine di data: titolo, stato (da girare, pronta, pubblicata), quante storie e quante parti tra [parentesi] restano. Senza filtri parte da 7 giorni fa.",
    schema: schemaElencaCalendario,
    soloLettura: true,
    async esegui(input, ctx): Promise<EsitoStrumento> {
      const c = await clientePer(ctx, input.cliente);
      let q = ctx.db.from("storie_calendario").select("*").eq("cliente_id", c.id).gte("data", input.da ?? piuGiorni(oggiRoma(), -7));
      if (input.a) q = q.lte("data", input.a);
      if (input.stato) q = q.eq("stato", input.stato);
      const { data, error } = await q.order("data").limit(input.limite ?? 40);
      if (error) throw error;
      const giorni = (data ?? []).map((r) => {
        const g = giornoDiCalendario(r);
        return { id: r.id, data: r.data, titolo: r.titolo, stato: r.stato, storie: g.storie.length, parti_da_completare: contaGiorno(g), piano_id: r.piano_id };
      });
      const righe = giorni.map((g) => `- ${g.data} · ${g.titolo} · ${ETICHETTA_STATO[g.stato as keyof typeof ETICHETTA_STATO] ?? g.stato} · ${g.storie} storie${g.parti_da_completare ? ` · ${g.parti_da_completare} da completare` : ""} (id ${g.id})`);
      return {
        testo: (c.nome ? `Calendario delle storie di ${c.nome}. ` : "") + (giorni.length ? `${giorni.length} giorni:\n${righe.join("\n")}` : "Nessun giorno nel calendario delle storie con questi filtri."),
        dati: { giorni },
      };
    },
  }),
  strumento({
    nome: "leggi_giorno_calendario",
    titolo: "Leggi un giorno del calendario delle storie",
    descrizione: "Un giorno del calendario delle storie per intero: data, stato, note, le storie numerate con le parti tra [parentesi] da completare e la conversazione del dopo.",
    schema: schemaIdCalendario,
    soloLettura: true,
    async esegui(input, ctx): Promise<EsitoStrumento> {
      const giorno = calendarioPerClaude(await leggiCalendario(ctx, input.id));
      return { testo: JSON.stringify(giorno, null, 2), dati: { giorno } };
    },
  }),
  strumento({
    nome: "aggiorna_storia_calendario",
    titolo: "Aggiorna una storia del calendario",
    descrizione:
      "Cambia una storia di un giorno del calendario (id + numero): si mandano solo i campi da cambiare. Come nel piano: sostituisci le parti tra [parentesi quadre] con i fatti veri del cliente e metti in `fonte` da dove vengono; se non li sai, chiedili.",
    schema: schemaStoriaCalendario,
    soloLettura: false,
    async esegui(input, ctx): Promise<EsitoStrumento> {
      const r = await leggiCalendario(ctx, input.id);
      const { id, numero, ...campi } = input;
      const { giorno, cambiati } = cambiaStoria(giornoDiCalendario(r), numero, campi);
      const { error } = await ctx.db.from("storie_calendario").update({ storie: giorno.storie as unknown as Json }).eq("id", id).eq("cliente_id", r.cliente_id);
      if (error) erroreDb(error);
      return {
        testo: `Storia ${numero} del ${r.data} aggiornata (${cambiati.join(", ")}). ${riepilogoStoria(giorno, numero).replace(/In tutto \S+/, "In tutto il giorno")} ${URL_CALENDARIO(ctx, r.cliente_id)}`,
        dati: { storia: giornoPerClaude(giorno).storie[numero - 1] },
      };
    },
  }),
  strumento({
    nome: "aggiorna_giorno_calendario",
    titolo: "Aggiorna un giorno del calendario delle storie",
    descrizione:
      "Cambia un giorno del calendario delle storie: spostarlo a un'altra data, segnarlo come pronto o pubblicato, le note, il titolo, a chi parla, la fine, il reel e la conversazione privata del dopo.",
    schema: schemaGiornoCalendario,
    soloLettura: false,
    async esegui(input, ctx): Promise<EsitoStrumento> {
      const r = await leggiCalendario(ctx, input.id);
      const { id, dopo, ...resto } = input;
      const modifiche: Database["public"]["Tables"]["storie_calendario"]["Update"] = {};
      for (const [k, v] of Object.entries(resto)) {
        if (v !== undefined) (modifiche as Record<string, unknown>)[k] = typeof v === "string" && k !== "titolo" ? v || null : v;
      }
      if (dopo !== undefined) {
        const giorno = pulisciGiorno({ ...giornoDiCalendario(r), dopo } as unknown as Record<string, unknown>);
        modifiche.dopo = (giorno?.dopo ?? []) as unknown as Json;
      }
      if (!Object.keys(modifiche).length) throw new ErroreStrumento("Nessun campo da modificare.");
      const { data, error } = await ctx.db.from("storie_calendario").update(modifiche).eq("id", id).eq("cliente_id", r.cliente_id).select("*").single();
      if (error) erroreDb(error);
      const giorno = calendarioPerClaude(data);
      return {
        testo: `Giorno ${giorno.data} «${giorno.titolo}» aggiornato (${Object.keys(modifiche).join(", ")}). Stato: ${giorno.stato_etichetta}. ${URL_CALENDARIO(ctx, r.cliente_id)}`,
        dati: { giorno },
      };
    },
  }),
] as const;
