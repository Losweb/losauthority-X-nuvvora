/**
 * aura-stories — la pagina «Piano Stories» del cliente (29/11/2026, richiesta di Wesley).
 * Aura scrive una settimana di storie Instagram, storia per storia, partendo da onboarding,
 * avatar, offerta e posizionamento. Si fa solo con l'avatar chiuso e un'offerta scritta.
 * Ogni piano è una riga di `piano_stories`: la pagina mostra l'ultimo.
 * Body:
 *   { azione: "crea", richiesta? }             → scrive un piano nuovo (richiesta = cosa succede questa settimana). { ok, piano_id }
 *   { azione: "cambia", piano_id, richiesta }  → Aura riscrive quel piano con la richiesta del cliente. { ok }
 * Rate limit: aura_help_allowed(user, 10, 3600, 'stories').
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { gestisciErrore, HttpError, json, leggiBody, preflight } from "../_shared/http.ts";
import { adminClient, richiediUtente } from "../_shared/supabase.ts";
import { ANTHROPIC_MODEL, HAS_ANTHROPIC, streamAnthropicText } from "../_shared/anthropic.ts";
import { logError } from "../_shared/log.ts";
import { leggiMateriale, nomeCliente, renderScheda } from "../_shared/materiale.ts";
import { controllaCrediti } from "../_shared/crediti.ts";
import { contaStorie, pulisciPiano, type PianoStories } from "../_shared/stories/forma.ts";
import { avatarDi, renderAvatar } from "../aura-offerta/avatar.ts";
import { costruisciPrompt, SYSTEM } from "./prompt.ts";

type Body = { azione?: unknown; richiesta?: unknown; piano_id?: unknown };

const MAX_RICHIESTA = 1500;
/** Quanti piani si tengono per cliente: i più vecchi si cancellano quando ne nasce uno nuovo. */
const MAX_PIANI = 12;
// Come Crea idee: il copy lo scrive il modello più forte, con il normale di riserva.
const MODELLO_STORIES = "claude-opus-5-5";

interface RigaOfferta {
  frase: string | null;
  scheda: Record<string, unknown> | null;
}

async function offertaDi(admin: SupabaseClient, clienteId: string): Promise<RigaOfferta | null> {
  const { data } = await admin.from("offerta").select("frase, scheda").eq("cliente_id", clienteId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  return (data as RigaOfferta | null) ?? null;
}

/** L'offerta per il prompt: la frase e le parti che servono alle storie (promessa, prove, garanzia, scarsità, freni). */
function renderOfferta(o: RigaOfferta): string {
  const s = o.scheda ?? {};
  const utili = Object.fromEntries(
    ["gradini", "promessa", "presentazione", "bonus", "garanzia", "scarsita", "arrivo", "centro", "come_fanno_tutti", "freni", "dipende_da_te", "dipende_dal_cliente"].filter((k) => k in s).map((k) => [k, s[k]]),
  );
  return [o.frase ? `Frase dell'offerta: ${o.frase}` : "", JSON.stringify(utili)].filter(Boolean).join("\n").slice(0, 12000);
}

async function posizionamentoDi(admin: SupabaseClient, clienteId: string): Promise<string> {
  const { data } = await admin.from("posizionamento").select("contenuto, stato").eq("cliente_id", clienteId).maybeSingle();
  const r = data as { contenuto: Record<string, unknown>; stato: string } | null;
  if (!r || r.stato !== "pronto") return "(non ancora scritto)";
  const { chi_sei, perche_tu, come_lo_dimostri } = r.contenuto;
  return JSON.stringify({ chi_sei, perche_tu, come_lo_dimostri }).slice(0, 4000);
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

/** Fa scrivere il piano ad Aura e lo salva nella riga `pianoId`. Lancia HttpError se non riesce. */
async function scrivi(admin: SupabaseClient, clienteId: string, pianoId: string, richiesta: string | undefined, attuale: PianoStories | undefined, signal: AbortSignal) {
  const [o, materiale, nome, avatar, posizionamento] = await Promise.all([
    offertaDi(admin, clienteId),
    leggiMateriale(admin, clienteId).catch(() => null),
    nomeCliente(admin, clienteId),
    avatarDi(admin, clienteId),
    posizionamentoDi(admin, clienteId),
  ]);
  const testo = await streamAnthropicText({
    system: SYSTEM,
    user: costruisciPrompt({
      nome,
      onboarding: renderScheda(materiale),
      avatar: renderAvatar(avatar),
      offerta: o ? renderOfferta(o) : "(nessuna)",
      posizionamento,
      richiesta,
      attuale: attuale ? JSON.stringify(attuale) : undefined,
    }),
    // Il piano è lungo (una ventina di storie): spazio largo e poco ragionamento, o la risposta si taglia
    // e supera i 150 s della Edge Function (prima prova, 29/11/2026: 13.000 token in 115 s, JSON troncato).
    maxTokens: 10000,
    model: MODELLO_STORIES,
    effort: "low",
    riserva: { model: ANTHROPIC_MODEL, effort: "low" },
    tag: "aura-stories",
    utente: clienteId,
    signal,
    timeoutMs: 130_000,
  });
  const p = testo ? estrai(testo) : null;
  if (!p) {
    await logError("aura-stories:scrivi", new Error(testo ? "risposta senza dati" : "nessuna risposta"), { cliente: clienteId, inizio: testo?.slice(0, 200) ?? null }, { silent: true });
    // In una modifica resta il piano di prima; in uno nuovo la riga resta in errore (la pagina offre «Riprova»).
    await admin.from("piano_stories").update({ stato: attuale ? "pronto" : "errore", errore: attuale ? null : "Aura non è riuscita a scriverlo" }).eq("id", pianoId);
    throw new HttpError(502, "Aura non è riuscita a scrivere il piano. Riprova tra poco.");
  }
  const { error } = await admin.from("piano_stories").update({ contenuto: p, stato: "pronto", errore: null }).eq("id", pianoId);
  if (error) throw error;
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const c = await richiediUtente(req);
    if (c.rol !== "cliente") throw new HttpError(403, "Il Piano Stories è riservato ai clienti.");
    const body = await leggiBody<Body>(req);
    if (body.azione !== "crea" && body.azione !== "cambia") throw new HttpError(400, "Azione non valida.");
    const admin = adminClient();

    const [avatar, offerta] = await Promise.all([avatarDi(admin, c.id), offertaDi(admin, c.id)]);
    if (!avatar.approvata) throw new HttpError(409, "Prima chiudi il tuo avatar: il piano delle storie parte da lì.");
    if (!offerta?.frase && !offerta?.scheda) throw new HttpError(409, "Prima scrivi la tua offerta: il piano delle storie parte da lì.");

    // Crediti del mese (_shared/crediti.ts): a credito finito Aura si ferma, prima di ogni altra cosa.
    await controllaCrediti(admin, c, "aura-stories");
    const { data: permesso, error: errLimite } = await admin.rpc("aura_help_allowed", { p_user: c.id, p_max: 10, p_window_secs: 3600, p_scope: "stories" });
    if (errLimite) await logError("aura-stories:rate_limit", errLimite, { user: c.id }, { silent: true });
    else if (permesso === false) throw new HttpError(429, "Hai chiesto molti piani in poco tempo: riprova tra un'ora.");
    if (!HAS_ANTHROPIC) throw new HttpError(500, "ANTHROPIC_API_KEY non configurata.");

    const richiesta = typeof body.richiesta === "string" ? body.richiesta.trim().slice(0, MAX_RICHIESTA) : "";

    if (body.azione === "crea") {
      const { data: nuovo, error } = await admin
        .from("piano_stories")
        .insert({ cliente_id: c.id, stato: "in_corso", richiesta: richiesta || null, modello: MODELLO_STORIES })
        .select("id")
        .single();
      if (error || !nuovo) throw error ?? new Error("piano non creato");
      const pianoId = (nuovo as { id: string }).id;
      await scrivi(admin, c.id, pianoId, richiesta || undefined, undefined, req.signal);
      // Si tengono gli ultimi MAX_PIANI: i più vecchi escono.
      const { data: vecchi } = await admin.from("piano_stories").select("id").eq("cliente_id", c.id).order("created_at", { ascending: false }).range(MAX_PIANI, MAX_PIANI + 50);
      const ids = ((vecchi ?? []) as { id: string }[]).map((r) => r.id);
      if (ids.length) await admin.from("piano_stories").delete().in("id", ids);
      return json({ ok: true, piano_id: pianoId });
    }

    if (richiesta.length < 3) throw new HttpError(400, "Scrivi cosa vuoi cambiare.");
    const pianoId = typeof body.piano_id === "string" ? body.piano_id : "";
    const { data } = await admin.from("piano_stories").select("id, contenuto").eq("id", pianoId).eq("cliente_id", c.id).maybeSingle();
    if (!data) throw new HttpError(404, "Piano non trovato.");
    await admin.from("piano_stories").update({ stato: "in_corso" }).eq("id", pianoId);
    await scrivi(admin, c.id, pianoId, richiesta, pulisciPiano((data as { contenuto: unknown }).contenuto), req.signal);
    return json({ ok: true });
  } catch (err) {
    return gestisciErrore(err);
  }
});
