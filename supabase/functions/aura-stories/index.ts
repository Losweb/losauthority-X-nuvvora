/**
 * aura-stories — la pagina «Piano Stories» del cliente (29/11/2026, richiesta di Wesley).
 * Aura scrive una settimana di storie Instagram, storia per storia, partendo da onboarding,
 * avatar, offerta e posizionamento. Si fa solo con l'avatar chiuso e un'offerta scritta.
 * Ogni piano è una riga di `piano_stories`: la pagina mostra l'ultimo.
 * Body:
 *   { azione: "domande" }                         → le domande di inizio (3-4), NON salvate: cosa succede questa
 *                                                   settimana e quello che manca ad Aura. { ok, domande: [{domanda, esempio}] }
 *   { azione: "crea", risposte?, richiesta?, mix? } → piano nuovo (mix = {valore, connessione, vendita} in %). risposte = [{domanda, risposta}] alle
 *                                                   domande di inizio; richiesta = testo libero. { ok, piano_id }
 *                                                   Dal 30/11/2026 in TRE TEMPI: questa chiamata decide solo la strategia
 *                                                   della settimana (Opus) e la salva in `strategia_decisa`; il trigger
 *                                                   `piano_stories_scrivi` richiama la funzione col CRON_SECRET e body {}
 *                                                   e la coda trova gli angoli, poi in un'altra chiamata scrive le storie
 *                                                   (`codaScrittura`). Il piano resta
 *                                                   `in_corso` finché le storie non sono scritte.
 *   (CRON_SECRET, body {})                        → la coda: angoli o storie di un piano con la strategia decisa, chiude
 *                                                   in errore i piani fermi da 20 minuti. Anche dal cron ogni 5 minuti.
 *   { azione: "cambia", piano_id, richiesta }     → Aura riscrive quel piano con la richiesta del cliente. { ok }
 *   { azione: "oggi", richiesta, mix? }           → «Storie per oggi» (29/11/2026): la chat del set di storie del giorno
 *                                                   (oggi.ts, tabella storie_oggi). { ok, messaggio_id }
 * Rate limit: aura_help_allowed(user, 15, 3600, 'stories'); per «oggi» 30 l'ora nel suo ambito 'stories-oggi'.
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { gestisciErrore, HttpError, json, leggiBody, preflight } from "../_shared/http.ts";
import { adminClient, autorizzatoCron, richiediUtente } from "../_shared/supabase.ts";
import { ANTHROPIC_MODEL, HAS_ANTHROPIC, streamAnthropicText } from "../_shared/anthropic.ts";
import { logError } from "../_shared/log.ts";
import { controllaCrediti } from "../_shared/crediti.ts";
import { comePilastro, contaStorie, pulisciMix, pulisciPiano, type MixPilastri, type PianoStories, type StrategiaSettimana } from "../_shared/stories/forma.ts";
import { avatarDi } from "../aura-offerta/avatar.ts";
import { datiCliente, fattiVeri, offertaDi, riga } from "./dati.ts";
import { costruisciPrompt, costruisciPromptDomande, SYSTEM, SYSTEM_DOMANDE } from "./prompt.ts";
import { storieOggi } from "./oggi.ts";
import { decidiSettimana, trovaAngoli } from "./strategia.ts";

type Body = { azione?: unknown; richiesta?: unknown; piano_id?: unknown; risposte?: unknown; mix?: unknown };

/** Il mix in testo per il prompt. */
export const testoMix = (m: MixPilastri | null): string | undefined => (m ? `valore ${m.valore}%, connessione ${m.connessione}%, vendita ${m.vendita}%` : undefined);

const MAX_RICHIESTA = 1500;
/** Quanti piani si tengono per cliente: i più vecchi si cancellano quando ne nasce uno nuovo. */
const MAX_PIANI = 12;
// Come Crea idee: il copy lo scrive il modello più forte, con il normale di riserva.
const MODELLO_STORIES = "claude-opus-5-5";
// Le domande di inizio sono un compito leggero: il modello piccolo, come la scelta degli argomenti del Coach.
const MODELLO_DOMANDE = "claude-haiku-5-5";

export interface Domanda {
  domanda: string;
  esempio: string;
}
/** Se Aura non risponde, il cliente non resta bloccato: queste valgono per qualsiasi mestiere. */
const DOMANDE_BASE: Domanda[] = [
  { domanda: "C'è qualcosa di particolare che farai questa settimana?", esempio: "Es. un evento, una registrazione, una giornata con un cliente, un progetto che parte" },
  { domanda: "Hai un cliente o un risultato che puoi mostrare in questi giorni?", esempio: "Es. un messaggio ricevuto, un prima e dopo, un numero vero. Dimmi anche se hai il permesso" },
  { domanda: "Quanto tempo hai per le storie e te la senti di parlare in video?", esempio: "Es. dieci minuti al giorno, in video sì ma non tutti i giorni" },
];


/** Le domande di inizio scritte da Aura; se non arrivano o non si leggono, quelle di base. */
async function domande(admin: SupabaseClient, clienteId: string, signal: AbortSignal): Promise<Domanda[]> {
  const testo = await streamAnthropicText({
    system: SYSTEM_DOMANDE,
    user: costruisciPromptDomande(await datiCliente(admin, clienteId)),
    maxTokens: 900,
    model: MODELLO_DOMANDE,
    effort: "low",
    riserva: { model: ANTHROPIC_MODEL, effort: "low" },
    tag: "aura-stories-domande",
    utente: clienteId,
    signal,
    timeoutMs: 40_000,
  });
  try {
    const m = testo?.match(/<dati>\s*([\s\S]*?)\s*<\/dati>/) ?? testo?.match(/(\{[\s\S]*\})/);
    const lista = m ? (JSON.parse(m[1]) as { domande?: unknown }).domande : null;
    const pulite = (Array.isArray(lista) ? lista : [])
      .map((d) => ({ domanda: riga((d as Record<string, unknown>)?.domanda, 180), esempio: riga((d as Record<string, unknown>)?.esempio, 180) }))
      .filter((d) => d.domanda.length > 8)
      .slice(0, 4);
    if (pulite.length >= 2) return pulite;
  } catch {
    // sotto: le domande di base
  }
  await logError("aura-stories:domande", new Error(testo ? "risposta senza domande" : "nessuna risposta"), { cliente: clienteId, inizio: testo?.slice(0, 200) ?? null }, { silent: true });
  return DOMANDE_BASE;
}

/** Le risposte del cliente alle domande di inizio, in testo («D: … / R: …»). Le domande senza risposta si saltano. */
function testoRisposte(v: unknown): string {
  if (!Array.isArray(v)) return "";
  return v
    .slice(0, 6)
    .map((x) => ({ d: riga((x as Record<string, unknown>)?.domanda, 200), r: riga((x as Record<string, unknown>)?.risposta, 700) }))
    .filter((x) => x.d && x.r.length > 1)
    .map((x) => `D: ${x.d}\nR: ${x.r}`)
    .join("\n\n");
}

/** Estrae il JSON dal blocco <dati>. null se non c'è, non si legge o non ha storie. */
function estrai(testo: string): PianoStories | null {
  const m = testo.match(/<dati>\s*([\s\S]*?)\s*<\/dati>/) ?? testo.match(/(\{[\s\S]*\})/);
  if (!m) return null;
  try {
    const p = pulisciPiano(JSON.parse(m[1]));
    return contaStorie(p) > 0 ? p : null;
  } catch {
    return null;
  }
}

/** Attacca al piano scritto la strategia decisa prima (diagnosi, obiettivo, arco, perché dei giorni). */
function conStrategia(p: PianoStories | null, strategia: string | null, attuale: PianoStories | undefined): PianoStories | null {
  if (!p) return null;
  if (!strategia) {
    if (!p.strategia && attuale?.strategia) p.strategia = attuale.strategia;
    return p;
  }
  try {
    const o = JSON.parse(strategia) as { diagnosi?: unknown; obiettivo?: unknown; arco?: unknown; giorni?: { giorno?: unknown; perche?: unknown; pilastro?: unknown }[] };
    const decisa = pulisciPiano({ strategia: { diagnosi: o.diagnosi, obiettivo: o.obiettivo, arco: o.arco } }).strategia as StrategiaSettimana | undefined;
    if (decisa) p.strategia = decisa;
    const perche = new Map((o.giorni ?? []).map((g) => [g.giorno, typeof g.perche === "string" ? g.perche.slice(0, 240) : undefined]));
    for (const g of p.giorni ?? []) if (!g.perche && perche.get(g.giorno)) g.perche = perche.get(g.giorno);
    const pil = new Map((o.giorni ?? []).map((g) => [g.giorno, g.pilastro]));
    for (const g of p.giorni ?? []) if (!g.pilastro) g.pilastro = comePilastro(pil.get(g.giorno));
  } catch {
    // la strategia è un di più: il piano resta valido anche senza
  }
  return p;
}

/**
 * Fa scrivere il piano ad Aura e lo salva nella riga `pianoId`. Lancia HttpError se non riesce.
 * `strategia`: la strategia decisa nel primo tempo (JSON) o null (modifica di un piano, o strategia non riuscita).
 */
async function scrivi(admin: SupabaseClient, clienteId: string, pianoId: string, richiesta: string | undefined, attuale: PianoStories | undefined, signal: AbortSignal, mix: MixPilastri | null = null, strategia: string | null = null) {
  // In una modifica vale il mix con cui il piano era nato.
  const mixUsato = mix ?? attuale?.mix ?? null;
  const [dati, fatti] = await Promise.all([datiCliente(admin, clienteId, pianoId), fattiVeri(admin, clienteId)]);
  const testo = await streamAnthropicText({
    system: SYSTEM,
    user: costruisciPrompt({ ...dati, fatti, richiesta, mix: testoMix(mixUsato), strategia: strategia ?? undefined, attuale: attuale ? JSON.stringify(attuale) : undefined }),
    // Il piano è lungo (una ventina di storie): spazio largo e poco ragionamento, o la risposta si taglia
    // e supera i 150 s della Edge Function (prima prova, 29/11/2026: 13.000 token in 115 s, JSON troncato).
    maxTokens: 10000,
    model: MODELLO_STORIES,
    effort: "low",
    riserva: { model: ANTHROPIC_MODEL, effort: "low" },
    tag: "aura-stories",
    utente: clienteId,
    signal,
    // Dal 30/11/2026 la scrittura ha una chiamata tutta sua (la Edge Function ha ~150 s).
    timeoutMs: 130_000,
  });
  const p = testo ? conStrategia(estrai(testo), strategia, attuale) : null;
  if (p && mixUsato) p.mix = mixUsato;
  if (!p) {
    await logError("aura-stories:scrivi", new Error(testo ? "risposta senza dati" : "nessuna risposta"), { cliente: clienteId, inizio: testo?.slice(0, 200) ?? null }, { silent: true });
    // In una modifica resta il piano di prima; in uno nuovo la riga resta in errore (la pagina offre «Riprova»).
    await admin.from("piano_stories").update({ stato: attuale ? "pronto" : "errore", errore: attuale ? null : "Aura non è riuscita a scriverlo" }).eq("id", pianoId);
    throw new HttpError(502, "Aura non è riuscita a scrivere il piano. Riprova tra poco.");
  }
  const { error } = await admin.from("piano_stories").update({ contenuto: p, stato: "pronto", errore: null }).eq("id", pianoId);
  if (error) throw error;
}

/**
 * Primo tempo di un piano nuovo: decide la strategia della settimana e la salva in `strategia_decisa` (il
 * trigger fa partire la coda: prima gli angoli, poi la scrittura). Se la strategia non riesce salva {}: le storie si scrivono lo stesso, in un tempo solo.
 * Nel contenuto va già diagnosi/obiettivo/arco (la pagina può dire «ho deciso, ora scrivo») e il mix.
 */
async function decidi(admin: SupabaseClient, clienteId: string, pianoId: string, richiesta: string | undefined, mix: MixPilastri | null, signal: AbortSignal) {
  const [dati, fatti] = await Promise.all([datiCliente(admin, clienteId, pianoId), fattiVeri(admin, clienteId)]);
  const decisa = (await decidiSettimana(clienteId, { ...dati, fatti, richiesta, mix: testoMix(mix) }, signal)) ?? {};
  const contenuto = pulisciPiano({ strategia: { diagnosi: decisa.diagnosi, obiettivo: decisa.obiettivo, arco: decisa.arco } });
  if (mix) contenuto.mix = mix;
  const { error } = await admin.from("piano_stories").update({ strategia_decisa: decisa, contenuto }).eq("id", pianoId);
  if (error) throw error;
}

/** Dopo quanto una scrittura presa e mai finita si può riprendere, e dopo quanto un piano fermo va in errore. */
const RIPRENDI_DOPO_MS = 4 * 60_000;
const FERMO_DOPO_MS = 20 * 60_000;

/**
 * La coda (trigger `piano_stories_scrivi` o cron ogni 5 minuti, col CRON_SECRET): prende UN piano con la
 * strategia decisa e fa il passo che manca: gli angoli dei giorni (secondo tempo) o le storie (terzo).
 * Ogni passo ha la sua chiamata e i suoi ~150 s. Prima chiude in errore i piani fermi da 20 minuti.
 */
async function codaScrittura(admin: SupabaseClient, signal: AbortSignal): Promise<{ scritto: string | null; fermi: number }> {
  const { data: fermi } = await admin
    .from("piano_stories")
    .update({ stato: "errore", errore: "Aura non è riuscita a scriverlo" })
    .eq("stato", "in_corso")
    .lt("created_at", new Date(Date.now() - FERMO_DOPO_MS).toISOString())
    .select("id");
  const soglia = new Date(Date.now() - RIPRENDI_DOPO_MS).toISOString();
  const libero = `scrittura_avviata_il.is.null,scrittura_avviata_il.lt.${soglia}`;
  const { data: candidati } = await admin
    .from("piano_stories")
    .select("id, cliente_id, richiesta, contenuto, strategia_decisa")
    .eq("stato", "in_corso")
    .not("strategia_decisa", "is", null)
    .or(libero)
    .order("created_at")
    .limit(1);
  const r = (candidati ?? [])[0] as { id: string; cliente_id: string; richiesta: string | null; contenuto: unknown; strategia_decisa: Record<string, unknown> } | undefined;
  if (!r) return { scritto: null, fermi: fermi?.length ?? 0 };
  // Lo prende solo se nessun altro l'ha preso nel frattempo (trigger e cron insieme).
  const { data: preso } = await admin.from("piano_stories").update({ scrittura_avviata_il: new Date().toISOString() }).eq("id", r.id).eq("stato", "in_corso").or(libero).select("id");
  if (!preso?.length) return { scritto: null, fermi: fermi?.length ?? 0 };
  const mix = pulisciMix((r.contenuto as { mix?: unknown } | null)?.mix);
  const decisa = r.strategia_decisa ?? {};
  // Secondo tempo: gli angoli di ogni giorno. Poi si rilascia il piano: salvare la strategia con gli
  // angoli fa ripartire il trigger, e la chiamata dopo (con i suoi 150 s) scrive le storie.
  if (Array.isArray(decisa.giorni) && decisa.giorni.length && !decisa.angoli_fatti) {
    const [dati, fatti] = await Promise.all([datiCliente(admin, r.cliente_id, r.id), fattiVeri(admin, r.cliente_id)]);
    const conAngoli = await trovaAngoli(r.cliente_id, { ...dati, fatti, richiesta: r.richiesta ?? undefined, mix: testoMix(mix) }, decisa, signal);
    const { error } = await admin.from("piano_stories").update({ strategia_decisa: { ...conAngoli, angoli_fatti: true }, scrittura_avviata_il: null }).eq("id", r.id).eq("stato", "in_corso");
    if (error) await logError("aura-stories:angoli", error, { piano: r.id }, { silent: true });
    return { scritto: null, fermi: fermi?.length ?? 0 };
  }
  // Terzo tempo: le storie.
  const { angoli_fatti: _fatto, ...pulita } = decisa;
  const strategia = Object.keys(pulita).length ? JSON.stringify(pulita) : null;
  try {
    await scrivi(admin, r.cliente_id, r.id, r.richiesta ?? undefined, undefined, signal, mix, strategia);
  } catch (e) {
    // `scrivi` ha già messo il piano in errore e scritto il log: qui non si rilancia.
    if (!(e instanceof HttpError)) await logError("aura-stories:coda", e, { piano: r.id }, { silent: true });
  }
  return { scritto: r.id, fermi: fermi?.length ?? 0 };
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    if (autorizzatoCron(req)) return json({ ok: true, ...(await codaScrittura(adminClient(), req.signal)) });
    const c = await richiediUtente(req);
    if (c.rol !== "cliente") throw new HttpError(403, "Il Piano Stories è riservato ai clienti.");
    const body = await leggiBody<Body>(req);
    if (body.azione !== "domande" && body.azione !== "crea" && body.azione !== "cambia" && body.azione !== "oggi") throw new HttpError(400, "Azione non valida.");
    const admin = adminClient();

    const [avatar, offerta] = await Promise.all([avatarDi(admin, c.id), offertaDi(admin, c.id)]);
    if (!avatar.approvata) throw new HttpError(409, "Prima chiudi il tuo avatar: il piano delle storie parte da lì.");
    if (!offerta?.frase && !offerta?.scheda) throw new HttpError(409, "Prima scrivi la tua offerta: il piano delle storie parte da lì.");

    // Crediti del mese (_shared/crediti.ts): a credito finito Aura si ferma, prima di ogni altra cosa.
    await controllaCrediti(admin, c, "aura-stories");
    const oggi = body.azione === "oggi";
    const { data: permesso, error: errLimite } = await admin.rpc("aura_help_allowed", { p_user: c.id, p_max: oggi ? 30 : 15, p_window_secs: 3600, p_scope: oggi ? "stories-oggi" : "stories" });
    if (errLimite) await logError("aura-stories:rate_limit", errLimite, { user: c.id }, { silent: true });
    else if (permesso === false) throw new HttpError(429, oggi ? "Hai chiesto molte storie in poco tempo: riprova tra un'ora." : "Hai chiesto molti piani in poco tempo: riprova tra un'ora.");
    if (!HAS_ANTHROPIC) throw new HttpError(500, "ANTHROPIC_API_KEY non configurata.");

    if (body.azione === "domande") return json({ ok: true, domande: await domande(admin, c.id, req.signal) });

    const libera = typeof body.richiesta === "string" ? body.richiesta.trim().slice(0, MAX_RICHIESTA) : "";

    if (oggi) {
      if (libera.length < 2) throw new HttpError(400, "Scrivi cosa fai oggi, o «fai tu».");
      return json({ ok: true, ...(await storieOggi(admin, c.id, libera, req.signal, pulisciMix(body.mix))) });
    }

    if (body.azione === "crea") {
      // Le risposte alle domande di inizio e l'eventuale testo libero entrano insieme nel prompt.
      const richiesta = [testoRisposte(body.risposte), libera].filter(Boolean).join("\n\n");
      const { data: nuovo, error } = await admin
        .from("piano_stories")
        .insert({ cliente_id: c.id, stato: "in_corso", richiesta: richiesta.slice(0, MAX_RICHIESTA) || null, modello: MODELLO_STORIES })
        .select("id")
        .single();
      if (error || !nuovo) throw error ?? new Error("piano non creato");
      const pianoId = (nuovo as { id: string }).id;
      // Primo tempo: la strategia. Le storie le scrive la chiamata che parte dal trigger (codaScrittura).
      try {
        await decidi(admin, c.id, pianoId, richiesta || undefined, pulisciMix(body.mix), req.signal);
      } catch (e) {
        await admin.from("piano_stories").update({ stato: "errore", errore: "Aura non è riuscita a scriverlo" }).eq("id", pianoId);
        throw e;
      }
      // Si tengono gli ultimi MAX_PIANI: i più vecchi escono.
      const { data: vecchi } = await admin.from("piano_stories").select("id").eq("cliente_id", c.id).order("created_at", { ascending: false }).range(MAX_PIANI, MAX_PIANI + 50);
      const ids = ((vecchi ?? []) as { id: string }[]).map((r) => r.id);
      if (ids.length) await admin.from("piano_stories").delete().in("id", ids);
      return json({ ok: true, piano_id: pianoId });
    }

    if (libera.length < 3) throw new HttpError(400, "Scrivi cosa vuoi cambiare.");
    const pianoId = typeof body.piano_id === "string" ? body.piano_id : "";
    const { data } = await admin.from("piano_stories").select("id, contenuto").eq("id", pianoId).eq("cliente_id", c.id).maybeSingle();
    if (!data) throw new HttpError(404, "Piano non trovato.");
    await admin.from("piano_stories").update({ stato: "in_corso" }).eq("id", pianoId);
    await scrivi(admin, c.id, pianoId, libera, pulisciPiano((data as { contenuto: unknown }).contenuto), req.signal);
    return json({ ok: true });
  } catch (err) {
    return gestisciErrore(err);
  }
});
