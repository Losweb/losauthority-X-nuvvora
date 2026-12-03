/**
 * aura-idee — "Crea idee" dell'area cliente. Il cliente scrive ad Aura; Aura
 * risponde e propone 1-3 idee di video (titolo, hook, script, tipologia).
 * Body: { messaggio, sessione_id?, stile_id?, idea_id? } oppure { riprova_messaggio_id } per rifare
 * una risposta finita in errore. Risposta: { ok, sessione_id, messaggio_id, risposta, idee }.
 * stile_id = uno stile della pagina "Stili" (tabella stili, richiamato con "/"): entra nel
 * prompt con le istruzioni E gli script originali (`script_fonte`, il riferimento esatto) e le
 * proposte lo seguono; si salva sul messaggio del cliente.
 *
 * idea_id (03/12/2026, la matita sulla scheda): il messaggio chiede di modificare QUELLA idea. Un giro solo, e la
 * versione nuova prende il posto della vecchia (stesso id: resta salvata se lo era); la vecchia resta nella
 * conversazione come «scartata», così il testo di prima non si perde.
 * La banca del metodo (`metodo_pezzi`, `_shared/metodo/banca.ts`) entra nel prompt; i fatti sul suo modo di
 * lavorare che il cliente racconta qui Aura li scrive nel blocco <metodo> e finiscono nella banca.
 *
 * Traccia dello stato: la riga di Aura in idee_messaggi nasce 'in_corso' e
 * finisce 'completato' o 'errore' (con il motivo). Le proposte vanno in `idee`
 * con stato 'proposta': è il cliente che le conferma.
 * Rate limit: aura_help_allowed(user, 30, 3600).
 * Tasto stop: il browser chiude la richiesta → req.signal interrompe lo stream di Anthropic
 * (niente altri token) e la riga di Aura finisce 'errore' con errore = ERRORE_FERMATA.
 */
import { gestisciErrore, HttpError, json, leggiBody, preflight } from "../_shared/http.ts";
import { adminClient, autorizzatoCron, richiediUtente } from "../_shared/supabase.ts";
import { ANTHROPIC_MODEL, HAS_ANTHROPIC, streamAnthropicText } from "../_shared/anthropic.ts";
import { logError } from "../_shared/log.ts";
import { leggiMateriale, nomeCliente, renderScheda } from "../_shared/materiale.ts";
import { bloccoPosizionamento } from "../_shared/posizionamento/blocco.ts";
import { bloccoFondamenta } from "./fondamenta.ts";
import { METODO_IDEE } from "../_shared/idee/metodo.ts";
import { METODO_GANCI } from "../_shared/idee/ganci.ts";
import { METODO_RETENTION } from "../_shared/idee/retention.ts";
import { METODO_SCRITTURA } from "../_shared/idee/scrittura.ts";
import { bloccoMetodo, estraiPezzi, salvaPezzi } from "../_shared/metodo/banca.ts";
import { costruisciPrompt, estraiProposte, type IdeaDaModificare, SYSTEM, SYSTEM_STILE, type StileScelto, type Storico, type TopPubblicazione } from "./prompt.ts";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { controllaCrediti } from "../_shared/crediti.ts";

type Body = {
  messaggio?: unknown;
  sessione_id?: unknown;
  stile_id?: unknown;
  /** La matita di Crea idee: l'idea (proposta o salvata) che il cliente vuole modificare con questo messaggio. */
  idea_id?: unknown;
  riprova_messaggio_id?: unknown;
  /** Solo dalla funzione stessa (CRON_SECRET): l'id della riga di Aura da rivedere. */
  rivedi?: unknown;
};

const MAX_MESSAGGIO = 4000;
const MAX_STORICO = 12;
const MSG_ERRORE_AURA = "Aura non riesce a rispondere in questo momento. Riprova tra poco.";
/** Stesso testo di ERRORE_FERMATA nel frontend (features/idee/types.ts): lì diventa «Hai fermato Aura». */
const ERRORE_FERMATA = "Fermata";
/**
 * Crea idee scrive con Opus (prove A/B del 28/11/2026, con e senza stile: idee molto più concrete;
 * scelta di Wesley). Dal 03/12/2026 (Wesley: «sta usando ragionamento alto? hai il ragionamento in
 * loop?») in DUE GIRI, ognuno nella sua chiamata della funzione (~150 s ciascuna):
 *  1. la richiesta del cliente: Opus a ragionamento MEDIO scrive una bozza (giri di angoli, scaletta di
 *     retention e 7 passaggi di scrittura nel pensiero). Medio e non alto: con tre idee e il metodo intero
 *     l'alto superava i 115 s (prova del 03/12: la stesura si è fermata a 115 s). La bozza va in `idee_messaggi.contenuto` con la riga ancora
 *     'in_corso' (il frontend mostra «Aura pensa» e ricarica finché è in corso, la bozza non si vede);
 *  2. la funzione richiama sé stessa col CRON_SECRET ({ rivedi: id }): Opus a ragionamento alto
 *     rilegge la bozza (`bloccoRevisione`), la riscrive dove non regge e salva le idee.
 * Se il secondo giro non risponde si salvano le idee della bozza; se il primo non risponde, il secondo
 * scrive da zero (con il modello normale di riserva). Domande e pareri (senza <idee> né ganci) non
 * passano dal secondo giro. Costa circa il doppio di prima in crediti e il cliente aspetta ~2 minuti.
 */
const MODELLO_IDEE = "claude-opus-5-5";
/** Primo giro: sotto i ~150 s della funzione, con il margine per salvare. */
const TEMPO_PRIMO_GIRO = 115_000;
const TEMPO_REVISIONE = 120_000;

/** Lavoro dopo la risposta: su Supabase la funzione resta viva finché finisce. */
function inSottofondo(p: Promise<unknown>): void {
  const er = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
  if (er) er.waitUntil(p);
  else p.catch(() => {});
}

/** C'è qualcosa da rivedere: proposte di idee o un elenco di ganci. Domande e pareri no. */
function daRivedere(testo: string): boolean {
  return testo.includes("<idee>") || /\bDetto:/.test(testo);
}

interface Messaggio {
  id: string;
  sessione_id: string;
  ruolo: "cliente" | "aura";
  contenuto: string;
  stato: string;
  created_at: string;
}

/** Sessione esistente (verificata) o nuova, intitolata con l'inizio del messaggio. */
async function sessionePer(admin: SupabaseClient, clienteId: string, sessioneId: string | null, messaggio: string): Promise<string> {
  if (sessioneId) {
    const { data } = await admin.from("idee_sessioni").select("id").eq("id", sessioneId).eq("cliente_id", clienteId).maybeSingle();
    if (!data) throw new HttpError(404, "Sessione non trovata.");
    return sessioneId;
  }
  const titolo = messaggio.replace(/\s+/g, " ").slice(0, 80);
  const { data, error } = await admin.from("idee_sessioni").insert({ cliente_id: clienteId, titolo }).select("id").single();
  if (error || !data) throw error ?? new Error("sessione non creata");
  return (data as { id: string }).id;
}

/** Stile del cliente pronto all'uso (null se non richiesto). Stile altrui o non pronto → 404. */
async function stilePer(admin: SupabaseClient, clienteId: string, stileId: string | null): Promise<StileScelto | null> {
  if (!stileId) return null;
  const { data } = await admin
    .from("stili")
    .select("titolo, istruzioni, script_fonte")
    .eq("id", stileId)
    .eq("cliente_id", clienteId)
    .eq("stato", "pronta")
    .maybeSingle();
  if (!data) throw new HttpError(404, "Stile non trovato o non ancora pronto.");
  const s = data as { titolo: string; istruzioni: string; script_fonte: string[] | null };
  // Gli script incollati dal cliente entrano nel prompt: sono il riferimento esatto dello stile.
  return { titolo: s.titolo, istruzioni: s.istruzioni, script: s.script_fonte ?? [] };
}

/** Riprova: la riga di Aura in errore e il messaggio del cliente che la precede. */
async function perRiprova(admin: SupabaseClient, clienteId: string, auraId: string) {
  const { data: aura } = await admin
    .from("idee_messaggi")
    .select("id, sessione_id, ruolo, stato, created_at, idee_sessioni!inner(cliente_id)")
    .eq("id", auraId)
    .eq("ruolo", "aura")
    .eq("idee_sessioni.cliente_id", clienteId)
    .maybeSingle();
  if (!aura) throw new HttpError(404, "Messaggio non trovato.");
  const a = aura as unknown as Messaggio;
  const { data: prec } = await admin
    .from("idee_messaggi")
    .select("id, contenuto, stile_id, idea_id")
    .eq("sessione_id", a.sessione_id)
    .eq("ruolo", "cliente")
    .lt("created_at", a.created_at)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!prec) throw new HttpError(400, "Nessun messaggio da riprovare.");
  await admin.from("idee_messaggi").update({ stato: "in_corso", errore: null, contenuto: "" }).eq("id", a.id);
  const p = prec as { contenuto: string; stile_id: string | null; idea_id: string | null };
  return { sessioneId: a.sessione_id, auraId: a.id, messaggio: p.contenuto, stileId: p.stile_id, ideaId: p.idea_id };
}

async function contesto(admin: SupabaseClient, clienteId: string, sessioneId: string, escludiAuraId: string) {
  const [scheda, analisi, storico, idee, top, nome, posizionamento, fondamenta, metodo] = await Promise.all([
    leggiMateriale(admin, clienteId).catch(() => null),
    admin.from("analisi").select("contenuto").eq("cliente_id", clienteId).maybeSingle(),
    admin
      .from("idee_messaggi")
      .select("ruolo, contenuto, stato")
      .eq("sessione_id", sessioneId)
      .neq("id", escludiAuraId)
      .eq("stato", "completato")
      .order("created_at", { ascending: false })
      .limit(MAX_STORICO),
    admin.from("idee").select("titolo").eq("cliente_id", clienteId).neq("stato", "scartata").order("created_at", { ascending: false }).limit(15),
    admin
      .from("pubblicazioni_metriche")
      .select("visualizzazioni, piattaforma, pubblicazioni!inner(titolo, cliente_id)")
      .eq("pubblicazioni.cliente_id", clienteId)
      .not("visualizzazioni", "is", null)
      .order("visualizzazioni", { ascending: false })
      .limit(5),
    nomeCliente(admin, clienteId),
    bloccoPosizionamento(admin, clienteId),
    bloccoFondamenta(admin, clienteId).catch(() => null),
    bloccoMetodo(admin, clienteId).catch(() => null),
  ]);
  const storicoOrdinato = ((storico.data ?? []) as Storico[]).reverse();
  const topPubblicazioni: TopPubblicazione[] = ((top.data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    titolo: (r.pubblicazioni as { titolo: string }).titolo,
    piattaforma: String(r.piattaforma),
    visualizzazioni: typeof r.visualizzazioni === "number" ? r.visualizzazioni : null,
  }));
  return {
    nome,
    scheda: renderScheda(scheda),
    analisi: (analisi.data as { contenuto: string } | null)?.contenuto ?? null,
    posizionamento,
    fondamenta,
    // La banca del metodo del cliente («Spiegami come lavori»): la sostanza degli script.
    metodo,
    // Il metodo vive nel codice dal 28/11/2026 (_shared/idee/metodo.ts), non più in aura_conoscenza.
    // Con il metodo dei ganci (30/11/2026, skill «ganci» di Wesley): ganci, titoli e copy da sistemare.
    // Con la retention dello script (03/12/2026, dal report «Retention dei reel e cali»).
    // E i 7 passaggi di scrittura e revisione (03/12/2026, «Logiche per Aura»: correzioni di Victoria Hatero).
    conoscenza: `${METODO_IDEE}\n\n${METODO_GANCI}\n\n${METODO_RETENTION}\n\n${METODO_SCRITTURA}`,
    storico: storicoOrdinato,
    ideeRecenti: ((idee.data ?? []) as Array<{ titolo: string }>).map((i) => i.titolo),
    topPubblicazioni,
  };
}

interface RigaIdea {
  id: string;
  sessione_id: string;
  messaggio_id: string | null;
  titolo: string;
  hook: string | null;
  script: string | null;
  tipologia: string | null;
  stato: string;
  created_at: string;
}

/** La matita: l'idea da modificare, se è del cliente e si può ancora cambiare (proposta o salvata). */
async function ideaPer(admin: SupabaseClient, clienteId: string, ideaId: string | null): Promise<RigaIdea | null> {
  if (!ideaId) return null;
  const { data } = await admin.from("idee").select("id, sessione_id, messaggio_id, titolo, hook, script, tipologia, stato, created_at").eq("id", ideaId).eq("cliente_id", clienteId).maybeSingle();
  const i = data as RigaIdea | null;
  if (!i || !i.sessione_id) throw new HttpError(404, "Idea non trovata.");
  if (i.stato !== "proposta" && i.stato !== "salvata") throw new HttpError(409, "Questa idea è già nel Workflow: modificala lì.");
  return i;
}

const comeDaModificare = (i: RigaIdea): IdeaDaModificare => ({ titolo: i.titolo, hook: i.hook, script: i.script, tipologia: i.tipologia });

/**
 * Separa la parte parlata dalle proposte, salva le idee e chiude la riga di Aura come 'completato'.
 * I fatti sul metodo che il cliente ha raccontato (blocco <metodo>) vanno nella sua banca.
 * Con `daModificare` (la matita) la prima proposta prende il posto di quell'idea: stesso id e stesso stato,
 * spostata sotto questa risposta; il testo di prima resta dov'era, come idea scartata.
 */
async function salvaRisposta(admin: SupabaseClient, clienteId: string, sessioneId: string, auraId: string, grezzo: string, daModificare: RigaIdea | null = null) {
  const { testo, pezzi } = estraiPezzi(grezzo, "metodo");
  if (pezzi.length > 0) await salvaPezzi(admin, clienteId, pezzi, "idee").catch((e) => logError("aura-idee:metodo", e, { user: clienteId }, { silent: true }));
  const { risposta, proposte } = estraiProposte(testo);
  let idee: unknown[] = [];
  if (daModificare && proposte.length > 0) {
    const nuova = proposte[0];
    const { error: e1 } = await admin.from("idee").insert({
      cliente_id: clienteId,
      sessione_id: daModificare.sessione_id,
      messaggio_id: daModificare.messaggio_id,
      origine: "aura",
      stato: "scartata",
      titolo: daModificare.titolo,
      hook: daModificare.hook,
      script: daModificare.script,
      tipologia: daModificare.tipologia,
      created_at: daModificare.created_at,
    });
    const { data, error: e2 } = e1
      ? { data: null, error: e1 }
      : await admin.from("idee").update({ titolo: nuova.titolo, hook: nuova.hook, script: nuova.script, tipologia: nuova.tipologia ?? daModificare.tipologia, messaggio_id: auraId, created_at: new Date().toISOString() }).eq("id", daModificare.id).select("*");
    if (e2) {
      await admin.from("idee_messaggi").update({ stato: "errore", errore: "Modifica non salvata" }).eq("id", auraId);
      await logError("aura-idee:modifica", e2, { user: clienteId, sessioneId, idea: daModificare.id });
      throw new HttpError(500, "Aura ha riscritto lo script ma non sono riuscita a salvarlo. Riprova.");
    }
    idee = data ?? [];
  } else if (proposte.length > 0) {
    const { data, error } = await admin
      .from("idee")
      // Un millisecondo di distanza tra una proposta e l'altra: la pagina le ordina per created_at e,
      // salvate nello stesso istante, uscivano in ordine casuale (non quello in cui Aura le presenta).
      .insert(
        proposte.map((p, i) => ({
          ...p,
          cliente_id: clienteId,
          sessione_id: sessioneId,
          messaggio_id: auraId,
          origine: "aura",
          stato: "proposta",
          created_at: new Date(Date.now() + i).toISOString(),
        })),
      )
      .select("*");
    if (error) {
      await admin.from("idee_messaggi").update({ stato: "errore", errore: "Proposte non salvate" }).eq("id", auraId);
      await logError("aura-idee:idee", error, { user: clienteId, sessioneId });
      throw new HttpError(500, "Aura ha risposto ma non sono riuscita a salvare le idee. Riprova.");
    }
    idee = data ?? [];
  }
  const contenuto = risposta || (proposte.length > 0 ? "Ecco le mie proposte." : testo.trim());
  await admin.from("idee_messaggi").update({ stato: "completato", contenuto, errore: null }).eq("id", auraId);
  await admin.from("idee_sessioni").update({ stato: "aperta" }).eq("id", sessioneId); // tocca updated_at
  return { risposta: contenuto, idee };
}

/** Fa partire il secondo giro in una chiamata nuova della funzione (ha i suoi ~150 s). false se non parte. */
async function avviaRevisione(nome: string, auraId: string): Promise<boolean> {
  const url = Deno.env.get("SUPABASE_URL");
  const segreto = Deno.env.get("CRON_SECRET");
  if (!url || !segreto) return false;
  try {
    const r = await fetch(`${url}/functions/v1/${nome}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${segreto}`, "Content-Type": "application/json" },
      body: JSON.stringify({ rivedi: auraId }),
    });
    if (r.ok) return true;
    await logError("aura-idee:avvia_revisione", new Error(`HTTP ${r.status}`), { auraId }, { silent: true });
  } catch (e) {
    await logError("aura-idee:avvia_revisione", e, { auraId }, { silent: true });
  }
  return false;
}

/**
 * Secondo giro: rilegge la bozza salvata nella riga di Aura e scrive la versione finale. Se la bozza
 * manca (il primo giro non ha risposto) scrive da zero. Lavora solo su una riga ancora 'in_corso'.
 */
async function secondoGiro(admin: SupabaseClient, auraId: string): Promise<void> {
  const { data: riga } = await admin
    .from("idee_messaggi")
    .select("id, sessione_id, ruolo, stato, contenuto, created_at, idee_sessioni!inner(cliente_id)")
    .eq("id", auraId)
    .eq("ruolo", "aura")
    .maybeSingle();
  if (!riga) return;
  const r = riga as unknown as Messaggio & { idee_sessioni: { cliente_id: string } };
  if (r.stato !== "in_corso") return;
  const clienteId = r.idee_sessioni.cliente_id;
  const bozza = r.contenuto?.trim() ? r.contenuto : null;
  try {
    const { data: prec } = await admin
      .from("idee_messaggi")
      .select("contenuto, stile_id")
      .eq("sessione_id", r.sessione_id)
      .eq("ruolo", "cliente")
      .lt("created_at", r.created_at)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!prec) throw new Error("messaggio del cliente non trovato");
    const p = prec as { contenuto: string; stile_id: string | null };
    const [dati, stile] = await Promise.all([contesto(admin, clienteId, r.sessione_id, auraId), stilePer(admin, clienteId, p.stile_id).catch(() => null)]);
    const finale = await streamAnthropicText({
      // Stesso SYSTEM del primo giro: metodo, scheda e stile si leggono dalla cache.
      system: stile ? SYSTEM + SYSTEM_STILE : SYSTEM,
      user: costruisciPrompt({ ...dati, stile, messaggio: p.contenuto, bozza }),
      // Ragionamento alto anche qui: la revisione deve rifare la scaletta di ogni script, non ritoccare parole.
      maxTokens: stile ? 15000 : 13000,
      model: MODELLO_IDEE,
      effort: "high",
      // Senza bozza è l'unica risposta: meglio il modello normale che niente.
      riserva: bozza ? undefined : { model: ANTHROPIC_MODEL, effort: "medium" },
      tag: bozza ? "aura-idee-revisione" : "aura-idee",
      utente: clienteId,
      timeoutMs: TEMPO_REVISIONE,
    });
    // La riga potrebbe essere stata chiusa nel frattempo (riprova, cancellazione): si scrive solo se è ancora in corso.
    const { data: ancora } = await admin.from("idee_messaggi").select("stato").eq("id", auraId).maybeSingle();
    if ((ancora as { stato: string } | null)?.stato !== "in_corso") return;
    const testo = finale && (daRivedere(finale) || !bozza) ? finale : bozza;
    if (!finale && bozza) await logError("aura-idee:revisione", "Nessuna risposta dalla revisione: salvo la bozza", { user: clienteId, auraId }, { silent: true });
    if (!testo) {
      await admin.from("idee_messaggi").update({ stato: "errore", errore: "Nessuna risposta dal modello", contenuto: "" }).eq("id", auraId);
      await logError("aura-idee:anthropic", "Nessuna risposta da Aura", { user: clienteId, auraId }, { silent: true });
      return;
    }
    await salvaRisposta(admin, clienteId, r.sessione_id, auraId, testo);
  } catch (e) {
    await logError("aura-idee:revisione", e, { user: clienteId, auraId }, { silent: true });
    if (bozza) {
      await salvaRisposta(admin, clienteId, r.sessione_id, auraId, bozza).catch(() => {});
    } else {
      await admin.from("idee_messaggi").update({ stato: "errore", errore: "Nessuna risposta dal modello", contenuto: "" }).eq("id", auraId);
    }
  }
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    // Secondo giro, chiamato dalla funzione stessa: risponde subito e lavora in sottofondo.
    if (autorizzatoCron(req)) {
      const b = await leggiBody<Body>(req);
      if (typeof b.rivedi !== "string" || !b.rivedi) throw new HttpError(400, "Azione non valida.");
      inSottofondo(secondoGiro(adminClient(), b.rivedi));
      return json({ ok: true });
    }
    const c = await richiediUtente(req);
    if (c.rol !== "cliente") throw new HttpError(403, "Crea idee è riservato ai clienti.");
    if (!HAS_ANTHROPIC) throw new HttpError(500, "ANTHROPIC_API_KEY non configurata.");
    const body = await leggiBody<Body>(req);
    const admin = adminClient();

    // Crediti del mese (_shared/crediti.ts): a credito finito Aura si ferma, prima di ogni altra cosa.
    await controllaCrediti(admin, c, "aura-idee");
    const { data: permesso, error: errLimite } = await admin.rpc("aura_help_allowed", { p_user: c.id, p_max: 30, p_window_secs: 3600 });
    if (errLimite) await logError("aura-idee:rate_limit", errLimite, { user: c.id }, { silent: true });
    else if (permesso === false) throw new HttpError(429, "Hai chiesto molte idee in poco tempo: riprova tra un'ora.");

    let sessioneId: string;
    let auraId: string;
    let messaggio: string;
    let stileId: string | null;
    let ideaId: string | null;
    if (typeof body.riprova_messaggio_id === "string" && body.riprova_messaggio_id) {
      ({ sessioneId, auraId, messaggio, stileId, ideaId } = await perRiprova(admin, c.id, body.riprova_messaggio_id));
    } else {
      messaggio = typeof body.messaggio === "string" ? body.messaggio.trim().slice(0, MAX_MESSAGGIO) : "";
      if (messaggio.length < 3) throw new HttpError(400, "Scrivi ad Aura cosa vuoi raccontare.");
      stileId = typeof body.stile_id === "string" && body.stile_id ? body.stile_id : null;
      // Verifica PRIMA di scrivere: uno stile altrui non deve lasciare tracce.
      await stilePer(admin, c.id, stileId);
      ideaId = typeof body.idea_id === "string" && body.idea_id ? body.idea_id : null;
      // La matita lavora dentro la conversazione dell'idea.
      const ideaChiesta = await ideaPer(admin, c.id, ideaId);
      sessioneId = await sessionePer(admin, c.id, ideaChiesta ? ideaChiesta.sessione_id : typeof body.sessione_id === "string" ? body.sessione_id : null, messaggio);
      const { error: e1 } = await admin
        .from("idee_messaggi")
        .insert({ sessione_id: sessioneId, ruolo: "cliente", contenuto: messaggio, stile_id: stileId, idea_id: ideaId });
      if (e1) throw e1;
      const { data: aura, error: e2 } = await admin
        .from("idee_messaggi")
        .insert({ sessione_id: sessioneId, ruolo: "aura", stato: "in_corso", modello: MODELLO_IDEE })
        .select("id")
        .single();
      if (e2 || !aura) throw e2 ?? new Error("messaggio aura non creato");
      auraId = (aura as { id: string }).id;
    }

    // In riprova lo stile (o l'idea) potrebbe essere stato eliminato nel frattempo: si prosegue senza.
    const [dati, stile, daModificare] = await Promise.all([
      contesto(admin, c.id, sessioneId, auraId),
      stilePer(admin, c.id, stileId).catch(() => null),
      ideaPer(admin, c.id, ideaId).catch(() => null),
    ]);
    const nomeFunzione = new URL(req.url).pathname.split("/").filter(Boolean).pop() ?? "aura-idee";

    if (daModificare) {
      // La matita: un giro solo (è un ritocco a uno script che il cliente ha già scelto, non deve aspettare due minuti).
      const testo = await streamAnthropicText({
        system: stile ? SYSTEM + SYSTEM_STILE : SYSTEM,
        user: costruisciPrompt({ ...dati, stile, messaggio, ideaDaModificare: comeDaModificare(daModificare) }),
        maxTokens: 9000,
        model: MODELLO_IDEE,
        effort: "medium",
        riserva: { model: ANTHROPIC_MODEL, effort: "medium" },
        tag: "aura-idee-modifica",
        utente: c.id,
        signal: req.signal,
        timeoutMs: TEMPO_PRIMO_GIRO,
      });
      if (req.signal.aborted) {
        await admin.from("idee_messaggi").update({ stato: "errore", errore: ERRORE_FERMATA, contenuto: "" }).eq("id", auraId);
        return json({ ok: false, error: "Fermata dal cliente." }, 499);
      }
      if (!testo) {
        await admin.from("idee_messaggi").update({ stato: "errore", errore: "Nessuna risposta dal modello" }).eq("id", auraId);
        await logError("aura-idee:anthropic", "Nessuna risposta da Aura (modifica)", { user: c.id, sessioneId }, { silent: true });
        throw new HttpError(503, MSG_ERRORE_AURA);
      }
      const { risposta, idee } = await salvaRisposta(admin, c.id, sessioneId, auraId, testo, daModificare);
      return json({ ok: true, sessione_id: sessioneId, messaggio_id: auraId, risposta, idee });
    }

    // Primo giro: la bozza, a ragionamento medio (il lavoro più severo lo fa la revisione, ad alto). Niente riserva qui: se Opus non risponde, il secondo
    // giro scrive da zero nella sua chiamata (qui il tempo non basterebbe).
    const bozza = await streamAnthropicText({
      // Con lo stile: le regole per trovare idee del livello degli script originali (SYSTEM_STILE).
      system: stile ? SYSTEM + SYSTEM_STILE : SYSTEM,
      user: costruisciPrompt({ ...dati, stile, messaggio }),
      // Fino a 5 script + la risposta (con lo stile più lunghi), più lo spazio per il ragionamento.
      maxTokens: stile ? 15000 : 13000,
      model: MODELLO_IDEE,
      effort: "medium",
      tag: "aura-idee",
      utente: c.id,
      signal: req.signal,
      timeoutMs: TEMPO_PRIMO_GIRO,
    });
    if (req.signal.aborted) {
      await admin.from("idee_messaggi").update({ stato: "errore", errore: ERRORE_FERMATA, contenuto: "" }).eq("id", auraId);
      return json({ ok: false, error: "Fermata dal cliente." }, 499);
    }
    if (bozza && !daRivedere(bozza)) {
      // Una domanda o un parere: niente da rivedere.
      const { risposta, idee } = await salvaRisposta(admin, c.id, sessioneId, auraId, bozza);
      return json({ ok: true, sessione_id: sessioneId, messaggio_id: auraId, risposta, idee });
    }
    if (!bozza) await logError("aura-idee:primo_giro", "Nessuna bozza dal primo giro: il secondo scrive da zero", { user: c.id, sessioneId }, { silent: true });
    await admin.from("idee_messaggi").update({ contenuto: bozza ?? "" }).eq("id", auraId);
    // I fatti sul metodo detti dal cliente si salvano già adesso: se il secondo giro dimentica il blocco <metodo>, non si perdono.
    if (bozza) await salvaPezzi(admin, c.id, estraiPezzi(bozza, "metodo").pezzi, "idee").catch(() => 0);
    if (!(await avviaRevisione(nomeFunzione, auraId))) {
      // Il secondo giro non parte: si salva la bozza così com'è (o l'errore se non c'è).
      if (!bozza) {
        await admin.from("idee_messaggi").update({ stato: "errore", errore: "Nessuna risposta dal modello" }).eq("id", auraId);
        throw new HttpError(503, MSG_ERRORE_AURA);
      }
      const { risposta, idee } = await salvaRisposta(admin, c.id, sessioneId, auraId, bozza);
      return json({ ok: true, sessione_id: sessioneId, messaggio_id: auraId, risposta, idee });
    }
    // La riga resta 'in_corso': il frontend ricarica la sessione finché il secondo giro non la chiude.
    return json({ ok: true, sessione_id: sessioneId, messaggio_id: auraId, risposta: "", idee: [], in_revisione: true });
  } catch (err) {
    return gestisciErrore(err);
  }
});
