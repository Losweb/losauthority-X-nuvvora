/**
 * aura-serie — le «Content Series» della sezione Idee (30/11/2026, richiesta di Wesley). Metodo
 * della sua skill LosContentSeries (prompt.ts), con i tre tipi di contenuto delle lezioni
 * (valore, connessione, vendita). Si fa solo con l'avatar chiuso e un'offerta scritta.
 * Body:
 *   { azione: "crea", richiesta? }                        → gruppo nuovo (4-6 serie in breve, da dove partire,
 *                                                           scartate, da verificare). { ok, gruppo_id }. Aura scrive
 *                                                           in sottofondo: la riga passa da `in_corso` a `pronto`/`errore`.
 *   { azione: "scheda", gruppo_id, serie_id, richiesta? } → la scheda completa di una serie (apertura fissa, scaletta,
 *                                                           prime 5 puntate…), salvata dentro la serie. { ok, scheda }
 *   { azione: "stile", gruppo_id, serie_id }              → la serie (con la scheda) diventa uno Stile della pagina Stili,
 *                                                           pronto da usare in Idea Script con «/». { ok, stile_id }
 * Si tengono gli ultimi 8 gruppi per cliente. Opus 5.5 effort medium con riserva; crediti del mese;
 * rate limit 20/ora scope `serie` (la trasformazione in stile non chiama Aura e non conta).
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { gestisciErrore, HttpError, json, leggiBody, preflight } from "../_shared/http.ts";
import { adminClient, type Chiamante, richiediUtente } from "../_shared/supabase.ts";
import { ANTHROPIC_MODEL, blocchiPrompt, HAS_ANTHROPIC, streamAnthropicText } from "../_shared/anthropic.ts";
import { logError } from "../_shared/log.ts";
import { controllaCrediti } from "../_shared/crediti.ts";
import { estraiDati, fondamentaCliente, inSottofondo, testoFondamenta } from "../_shared/fondamenta-cliente.ts";
import { mappaInTesto, pulisciMappa } from "../_shared/mappa/forma.ts";
import { istruzioniStile, pulisciScheda, pulisciSeries, type ContentSeries, type Serie } from "../_shared/serie/forma.ts";
import { avatarDi } from "../aura-offerta/avatar.ts";
import { offertaDi } from "../aura-stories/dati.ts";
import { promptCrea, promptScheda, SYSTEM_CREA, SYSTEM_SCHEDA } from "./prompt.ts";

type Body = { azione?: unknown; richiesta?: unknown; gruppo_id?: unknown; serie_id?: unknown };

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

async function scriviGruppo(admin: SupabaseClient, clienteId: string, gruppoId: string, richiesta: string | undefined): Promise<void> {
  try {
    const [f, mappa] = await Promise.all([fondamentaCliente(admin, clienteId), mappaDi(admin, clienteId)]);
    const testo = await streamAnthropicText({
      system: SYSTEM_CREA,
      user: blocchiPrompt([], [testoFondamenta(f)], [promptCrea(richiesta, mappa)]),
      maxTokens: 5000,
      model: MODELLO_SERIE,
      effort: "medium",
      riserva: { model: ANTHROPIC_MODEL, effort: "low" },
      tag: "aura-serie",
      utente: clienteId,
      timeoutMs: 100_000,
    });
    const gruppo = pulisciSeries(estraiDati(testo));
    if (gruppo.serie.length < 2) {
      await logError("aura-serie:crea", new Error(testo ? "risposta senza serie" : "nessuna risposta"), { cliente: clienteId, lunghezza: testo?.length ?? 0, fine: testo?.slice(-400) ?? null }, { silent: true });
      await admin.from("content_series").update({ stato: "errore", errore: ERRORE }).eq("id", gruppoId);
      return;
    }
    const { error } = await admin.from("content_series").update({ contenuto: gruppo, stato: "pronto", errore: null }).eq("id", gruppoId);
    if (error) throw error;
  } catch (e) {
    await logError("aura-serie:sottofondo", e, { cliente: clienteId, gruppo: gruppoId }, { silent: true });
    await admin.from("content_series").update({ stato: "errore", errore: ERRORE }).eq("id", gruppoId);
  }
}

async function leggiGruppo(admin: SupabaseClient, clienteId: string, gruppoId: unknown): Promise<ContentSeries> {
  const id = typeof gruppoId === "string" ? gruppoId : "";
  const { data } = await admin.from("content_series").select("contenuto, stato").eq("id", id).eq("cliente_id", clienteId).maybeSingle();
  if (!data) throw new HttpError(404, "Serie non trovate.");
  if ((data as { stato: string }).stato !== "pronto") throw new HttpError(409, "Queste serie non sono ancora pronte.");
  return pulisciSeries((data as { contenuto: unknown }).contenuto);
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
  const breve = gruppo.serie.map((s) => `${s.id} · ${s.nome}: ${s.gioco} (lavoro ${s.lavori.join(" + ")}, ponte ${s.ponte})`).join("\n");
  const { scheda: _vecchia, stile_id: _stile, ...questa } = serie;
  const testo = await streamAnthropicText({
    system: SYSTEM_SCHEDA,
    user: blocchiPrompt([], [testoFondamenta(f)], [promptScheda(breve, JSON.stringify(questa), richiesta)]),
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

    const richiesta = typeof body.richiesta === "string" ? body.richiesta.trim().slice(0, MAX_RICHIESTA) || undefined : undefined;
    if (body.azione === "scheda") return json({ ok: true, scheda: await scheda(admin, c, body, richiesta) });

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

    inSottofondo(scriviGruppo(admin, c.id, gruppoId, richiesta));
    return json({ ok: true, gruppo_id: gruppoId });
  } catch (err) {
    return gestisciErrore(err);
  }
});
