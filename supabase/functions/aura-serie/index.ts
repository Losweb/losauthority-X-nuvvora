/**
 * aura-serie — le «Content Series» della sezione Idee (30/11/2026, richiesta di Wesley). Metodo
 * della sua skill LosContentSeries (prompt.ts), con i tre tipi di contenuto delle lezioni
 * (valore, connessione, vendita). Si fa solo con l'avatar chiuso e un'offerta scritta.
 * Body:
 *   { azione: "crea", richiesta?, disponibilita? }        → gruppo nuovo (4-6 serie in breve, da dove partire,
 *                                                           scartate, da verificare). { ok, gruppo_id }. Aura scrive
 *                                                           in sottofondo, IN DUE TEMPI (30/11/2026, come le stories):
 *                                                           1. le idee larghe (10-14, `SYSTEM_IDEE`), salvate in
 *                                                              `contenuto.candidate` + `idee_trovate`;
 *                                                           2. la funzione richiama sé stessa (CRON_SECRET, body
 *                                                              { azione: "scegli", gruppo_id }) e in una chiamata nuova,
 *                                                              con i suoi ~150 s, sceglie e scrive il gruppo (`SYSTEM_SCEGLI`).
 *                                                           La riga passa da `in_corso` a `pronto`/`errore`.
 *                                                           `disponibilita` = dove e come può girare (forma.ts) e
 *                                                           finisce, in testo, nella `richiesta` salvata.
 *   { azione: "scheda", gruppo_id, serie_id, richiesta? } → la scheda completa di una serie (apertura fissa, scaletta,
 *                                                           prime 5 puntate…), salvata dentro la serie. { ok, scheda }
 *   { azione: "stile", gruppo_id, serie_id }              → la serie (con la scheda) diventa uno Stile della pagina Stili,
 *                                                           pronto da usare in Idea Script con «/». { ok, stile_id }
 * Si tengono gli ultimi 8 gruppi per cliente. Opus 5.5 effort medium con riserva; crediti del mese;
 * rate limit 20/ora scope `serie` (la trasformazione in stile non chiama Aura e non conta).
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { gestisciErrore, HttpError, json, leggiBody, preflight } from "../_shared/http.ts";
import { adminClient, autorizzatoCron, type Chiamante, richiediUtente } from "../_shared/supabase.ts";
import { ANTHROPIC_MODEL, blocchiPrompt, HAS_ANTHROPIC, streamAnthropicText } from "../_shared/anthropic.ts";
import { logError } from "../_shared/log.ts";
import { controllaCrediti } from "../_shared/crediti.ts";
import { estraiDati, fondamentaCliente, inSottofondo, testoFondamenta } from "../_shared/fondamenta-cliente.ts";
import { mappaInTesto, pulisciMappa } from "../_shared/mappa/forma.ts";
import { disponibilitaInTesto, istruzioniStile, pulisciDisponibilita, pulisciScheda, pulisciSeries, type ContentSeries, type Serie } from "../_shared/serie/forma.ts";
import { avatarDi } from "../aura-offerta/avatar.ts";
import { offertaDi } from "../aura-stories/dati.ts";
import { promptIdee, promptScegli, promptScheda, SYSTEM_IDEE, SYSTEM_SCEGLI, SYSTEM_SCHEDA } from "./prompt.ts";

type Body = { azione?: unknown; richiesta?: unknown; gruppo_id?: unknown; serie_id?: unknown; disponibilita?: unknown };

const MODELLO_SERIE = "claude-opus-5-5";
const MAX_RICHIESTA = 1500;
const MAX_GRUPPI = 8;
const FERMA_DOPO_MS = 5 * 60_000;
const ERRORE = "Aura non è riuscita a scriverle";

/** La mappa di idee più recente, in breve: dà ad Aura i temi e le parole della gente del cliente. */
async function mappaDi(admin: SupabaseClient, clienteId: string): Promise<string | undefined> {
  const { data } = await admin.from("mappa_idee").select("contenuto").eq("cliente_id", clienteId).eq("stato", "pronto").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!data) return undefined;
  const m = pulisciMappa((data as { contenuto: unknown }).contenuto);
  return m.pilastri.length ? mappaInTesto(m) : undefined;
}

const testo = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Le idee del primo tempo, pulite e corte (vanno nel prompt del secondo). */
function pulisciIdee(v: unknown): Record<string, unknown>[] {
  const lista = Array.isArray((v as { idee?: unknown } | null)?.idee) ? (v as { idee: unknown[] }).idee : [];
  return lista
    .map((x) => (x && typeof x === "object" ? (x as Record<string, unknown>) : {}))
    .map((x) => ({ nome: testo(x.nome, 60), gioco: testo(x.gioco, 300), dove: testo(x.dove, 80), lavori: Array.isArray(x.lavori) ? x.lavori.slice(0, 2) : [], ponte: testo(x.ponte, 12), perche_sua: testo(x.perche_sua, 300) }))
    .filter((x) => x.nome && x.gioco)
    .slice(0, 16);
}

/** Il gruppo va in errore (e lo si scrive nel log). */
async function inErrore(admin: SupabaseClient, gruppoId: string, dove: string, e: unknown, contesto: Record<string, unknown> = {}) {
  await logError(`aura-serie:${dove}`, e, { gruppo: gruppoId, ...contesto }, { silent: true });
  await admin.from("content_series").update({ stato: "errore", errore: ERRORE }).eq("id", gruppoId).eq("stato", "in_corso");
}

/** Fa partire il secondo tempo in una chiamata nuova della funzione (ha i suoi ~150 s). Se non si può, lo fa qui. */
async function avviaScelta(admin: SupabaseClient, clienteId: string, gruppoId: string) {
  const url = Deno.env.get("SUPABASE_URL");
  const segreto = Deno.env.get("CRON_SECRET");
  if (url && segreto) {
    try {
      const r = await fetch(`${url}/functions/v1/aura-serie`, {
        method: "POST",
        headers: { Authorization: `Bearer ${segreto}`, "Content-Type": "application/json" },
        body: JSON.stringify({ azione: "scegli", gruppo_id: gruppoId }),
      });
      if (r.ok) return;
      await logError("aura-serie:avvia_scelta", new Error(`HTTP ${r.status}`), { gruppo: gruppoId }, { silent: true });
    } catch (e) {
      await logError("aura-serie:avvia_scelta", e, { gruppo: gruppoId }, { silent: true });
    }
  }
  await scegli(admin, clienteId, gruppoId);
}

/** Primo tempo: le idee larghe. Se non arrivano, il secondo tempo sceglie lo stesso (ragionando da zero). */
async function trovaIdee(admin: SupabaseClient, clienteId: string, gruppoId: string, richiesta: string | undefined): Promise<void> {
  try {
    const [f, mappa] = await Promise.all([fondamentaCliente(admin, clienteId), mappaDi(admin, clienteId)]);
    const t = await streamAnthropicText({
      system: SYSTEM_IDEE,
      user: blocchiPrompt([], [testoFondamenta(f)], [promptIdee(richiesta, mappa)]),
      maxTokens: 4500,
      model: MODELLO_SERIE,
      effort: "medium",
      riserva: { model: ANTHROPIC_MODEL, effort: "low" },
      tag: "aura-serie-idee",
      utente: clienteId,
      timeoutMs: 110_000,
    });
    const idee = pulisciIdee(estraiDati(t));
    if (idee.length < 4) await logError("aura-serie:idee", new Error(t ? "risposta senza idee" : "nessuna risposta"), { cliente: clienteId, lunghezza: t?.length ?? 0, fine: t?.slice(-400) ?? null }, { silent: true });
    else await admin.from("content_series").update({ contenuto: { candidate: idee, idee_trovate: idee.length } }).eq("id", gruppoId).eq("stato", "in_corso");
  } catch (e) {
    await logError("aura-serie:idee", e, { gruppo: gruppoId }, { silent: true });
  }
  await avviaScelta(admin, clienteId, gruppoId);
}

/** Secondo tempo: mette alla prova le idee e scrive il gruppo (4-6 serie). */
async function scegli(admin: SupabaseClient, clienteId: string, gruppoId: string): Promise<void> {
  try {
    const { data } = await admin.from("content_series").select("stato, richiesta, contenuto").eq("id", gruppoId).maybeSingle();
    const riga = data as { stato: string; richiesta: string | null; contenuto: { candidate?: unknown } } | null;
    if (!riga || riga.stato !== "in_corso") return;
    const [f, mappa] = await Promise.all([fondamentaCliente(admin, clienteId), mappaDi(admin, clienteId)]);
    const idee = Array.isArray(riga.contenuto?.candidate) && riga.contenuto.candidate.length ? JSON.stringify(riga.contenuto.candidate) : "(il primo tempo non ha dato idee: trovale tu, ragionando come dice il metodo)";
    const t = await streamAnthropicText({
      system: SYSTEM_SCEGLI,
      user: blocchiPrompt([], [testoFondamenta(f)], [promptScegli(riga.richiesta ?? undefined, mappa, idee)]),
      maxTokens: 5000,
      model: MODELLO_SERIE,
      effort: "medium",
      riserva: { model: ANTHROPIC_MODEL, effort: "low" },
      tag: "aura-serie",
      utente: clienteId,
      timeoutMs: 110_000,
    });
    const gruppo = pulisciSeries(estraiDati(t));
    if (gruppo.serie.length < 2) return void (await inErrore(admin, gruppoId, "scegli", new Error(t ? "risposta senza serie" : "nessuna risposta"), { cliente: clienteId, lunghezza: t?.length ?? 0, fine: t?.slice(-400) ?? null }));
    const { error } = await admin.from("content_series").update({ contenuto: gruppo, stato: "pronto", errore: null }).eq("id", gruppoId);
    if (error) throw error;
  } catch (e) {
    await inErrore(admin, gruppoId, "scegli", e);
  }
}

async function leggiGruppo(admin: SupabaseClient, clienteId: string, gruppoId: unknown): Promise<ContentSeries & { richiestaGruppo?: string }> {
  const id = typeof gruppoId === "string" ? gruppoId : "";
  const { data } = await admin.from("content_series").select("contenuto, stato, richiesta").eq("id", id).eq("cliente_id", clienteId).maybeSingle();
  if (!data) throw new HttpError(404, "Serie non trovate.");
  if ((data as { stato: string }).stato !== "pronto") throw new HttpError(409, "Queste serie non sono ancora pronte.");
  return { ...pulisciSeries((data as { contenuto: unknown }).contenuto), richiestaGruppo: (data as { richiesta: string | null }).richiesta ?? undefined };
}

/** Salva una serie aggiornata rileggendo il gruppo subito prima (due schede scritte insieme non si cancellano). */
async function salvaSerie(admin: SupabaseClient, gruppoId: string, serieId: string, cambia: (s: Serie) => Serie): Promise<void> {
  const { data } = await admin.from("content_series").select("contenuto").eq("id", gruppoId).maybeSingle();
  const g = pulisciSeries((data as { contenuto: unknown } | null)?.contenuto);
  const nuovo = { ...g, serie: g.serie.map((s) => (s.id === serieId ? cambia(s) : s)) };
  const { error } = await admin.from("content_series").update({ contenuto: nuovo }).eq("id", gruppoId);
  if (error) throw error;
}

async function scheda(admin: SupabaseClient, c: Chiamante, body: Body, richiesta: string | undefined) {
  const gruppo = await leggiGruppo(admin, c.id, body.gruppo_id);
  const serie = gruppo.serie.find((s) => s.id === body.serie_id);
  if (!serie) throw new HttpError(404, "Serie non trovata.");
  const f = await fondamentaCliente(admin, c.id);
  const breve = gruppo.serie.map((s) => `${s.id} · ${s.nome}: ${s.gioco} (lavoro ${s.lavori.join(" + ")}, ponte ${s.ponte}${s.dove ? `, si gira: ${s.dove}` : ""})`).join("\n");
  const { scheda: _vecchia, stile_id: _stile, ...questa } = serie;
  const testo = await streamAnthropicText({
    system: SYSTEM_SCHEDA,
    user: blocchiPrompt([], [testoFondamenta(f)], [promptScheda(breve, JSON.stringify(questa), richiesta, gruppo.richiestaGruppo)]),
    maxTokens: 3000,
    model: MODELLO_SERIE,
    effort: "medium",
    riserva: { model: ANTHROPIC_MODEL, effort: "low" },
    tag: "aura-serie-scheda",
    utente: c.id,
    timeoutMs: 100_000,
  });
  const nuova = pulisciScheda(estraiDati(testo));
  if (!nuova) {
    await logError("aura-serie:scheda", new Error(testo ? "risposta senza scheda" : "nessuna risposta"), { cliente: c.id, lunghezza: testo?.length ?? 0, fine: testo?.slice(-400) ?? null }, { silent: true });
    throw new HttpError(502, "Aura non è riuscita a scrivere la scheda. Riprova tra poco.");
  }
  await salvaSerie(admin, body.gruppo_id as string, serie.id, (s) => ({ ...s, scheda: nuova }));
  return nuova;
}

/** La serie diventa uno Stile (tabella stili, già `pronta`): la scheda è la sua istruzione. */
async function inStile(admin: SupabaseClient, c: Chiamante, body: Body): Promise<string> {
  const gruppo = await leggiGruppo(admin, c.id, body.gruppo_id);
  const serie = gruppo.serie.find((s) => s.id === body.serie_id);
  if (!serie) throw new HttpError(404, "Serie non trovata.");
  if (!serie.scheda) throw new HttpError(409, "Prima scrivi la scheda completa della serie.");
  // Già trasformata e lo stile esiste ancora: si riusa.
  if (serie.stile_id) {
    const { data } = await admin.from("stili").select("id").eq("id", serie.stile_id).eq("cliente_id", c.id).maybeSingle();
    if (data) return serie.stile_id;
  }
  const { data, error } = await admin
    .from("stili")
    .insert({
      cliente_id: c.id,
      titolo: serie.nome.slice(0, 120),
      descrizione: serie.gioco.slice(0, 300),
      istruzioni: istruzioniStile(serie),
      note: "Nato da una content series",
      script_fonte: [],
      stato: "pronta",
      modello: null,
    })
    .select("id")
    .single();
  if (error || !data) throw error ?? new Error("stile non creato");
  const stileId = (data as { id: string }).id;
  await salvaSerie(admin, body.gruppo_id as string, serie.id, (s) => ({ ...s, stile_id: stileId }));
  return stileId;
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    // Secondo tempo, chiamato dalla funzione stessa: risponde subito e lavora in sottofondo.
    if (autorizzatoCron(req)) {
      const b = await leggiBody<Body>(req);
      if (b.azione !== "scegli" || typeof b.gruppo_id !== "string") throw new HttpError(400, "Azione non valida.");
      const admin = adminClient();
      const { data } = await admin.from("content_series").select("cliente_id").eq("id", b.gruppo_id).maybeSingle();
      if (!data) throw new HttpError(404, "Serie non trovate.");
      inSottofondo(scegli(admin, (data as { cliente_id: string }).cliente_id, b.gruppo_id));
      return json({ ok: true });
    }
    const c = await richiediUtente(req);
    if (c.rol !== "cliente") throw new HttpError(403, "Le content series sono riservate ai clienti.");
    const body = await leggiBody<Body>(req);
    if (body.azione !== "crea" && body.azione !== "scheda" && body.azione !== "stile") throw new HttpError(400, "Azione non valida.");
    const admin = adminClient();

    if (body.azione === "stile") return json({ ok: true, stile_id: await inStile(admin, c, body) });

    const [avatar, offerta] = await Promise.all([avatarDi(admin, c.id), offertaDi(admin, c.id)]);
    if (!avatar.approvata) throw new HttpError(409, "Prima chiudi il tuo avatar: le serie parlano a lui.");
    if (!offerta?.frase && !offerta?.scheda) throw new HttpError(409, "Prima scrivi la tua offerta: le serie portano lì.");

    await controllaCrediti(admin, c, "aura-serie");
    const { data: permesso, error: errLimite } = await admin.rpc("aura_help_allowed", { p_user: c.id, p_max: 20, p_window_secs: 3600, p_scope: "serie" });
    if (errLimite) await logError("aura-serie:rate_limit", errLimite, { user: c.id }, { silent: true });
    else if (permesso === false) throw new HttpError(429, "Hai chiesto molte serie in poco tempo: riprova tra un'ora.");
    if (!HAS_ANTHROPIC) throw new HttpError(500, "ANTHROPIC_API_KEY non configurata.");

    const libera = typeof body.richiesta === "string" ? body.richiesta.trim().slice(0, MAX_RICHIESTA) || undefined : undefined;
    if (body.azione === "scheda") return json({ ok: true, scheda: await scheda(admin, c, body, libera) });
    // Per un gruppo nuovo: dove e come può girare (le risposte di inizio) + quello che ha scritto.
    const richiesta = [disponibilitaInTesto(pulisciDisponibilita(body.disponibilita)), libera ? `Cosa chiede: ${libera}` : ""].filter(Boolean).join("\n").slice(0, MAX_RICHIESTA) || undefined;

    await admin
      .from("content_series")
      .update({ stato: "errore", errore: ERRORE })
      .eq("cliente_id", c.id)
      .eq("stato", "in_corso")
      .lt("updated_at", new Date(Date.now() - FERMA_DOPO_MS).toISOString());
    const { count } = await admin.from("content_series").select("id", { count: "exact", head: true }).eq("cliente_id", c.id).eq("stato", "in_corso");
    if ((count ?? 0) > 0) throw new HttpError(409, "Aura sta già scrivendo le tue serie: aspetta che finisca.");

    const { data: nuovo, error } = await admin
      .from("content_series")
      .insert({ cliente_id: c.id, stato: "in_corso", richiesta: richiesta ?? null, modello: MODELLO_SERIE })
      .select("id")
      .single();
    if (error || !nuovo) throw error ?? new Error("serie non create");
    const gruppoId = (nuovo as { id: string }).id;
    const { data: vecchi } = await admin.from("content_series").select("id").eq("cliente_id", c.id).order("created_at", { ascending: false }).range(MAX_GRUPPI, MAX_GRUPPI + 50);
    const ids = ((vecchi ?? []) as { id: string }[]).map((r) => r.id);
    if (ids.length) await admin.from("content_series").delete().in("id", ids);

    inSottofondo(trovaIdee(admin, c.id, gruppoId, richiesta));
    return json({ ok: true, gruppo_id: gruppoId });
  } catch (err) {
    return gestisciErrore(err);
  }
});
