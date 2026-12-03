/**
 * aura-laboratorio — il «Laboratorio video» dell'area cliente (03/12/2026, decisioni di Wesley: dati privati
 * del cliente, analisi automatica quando preme «Analizza»). Il cliente porta un suo reel pubblicato con la curva
 * di retention; il browser estrae audio e fogli di fotogrammi e li carica nel bucket `laboratorio-video` (il
 * video non lascia il suo computer), poi chiama la funzione.
 *
 * Body (cliente): { video_id } → la riga (sua, in `bozza` o `errore`, o `in_corso` ferma da 10 minuti) passa a
 *   `in_corso` e la funzione risponde subito { ok, video_id }. Il lavoro va in sottofondo, in tre tempi, ognuno in
 *   una chiamata nuova della funzione con i suoi ~150 s (la funzione richiama sé stessa col CRON_SECRET, come aura-serie):
 *     1. trascrizione (whisper-1, parole con i tempi) → `trascrizione`; l'audio si cancella;
 *     2. { azione: "analizza", video_id } → curva classificata (port di retention.py), finestre dei cali, fogli dei
 *        fotogrammi (primi 10 s + finestre, max 12) → Claude Opus 5.5 (effort medium, dal 3/12) → `analisi`, `pronta`;
 *     3. { azione: "logica", cliente_id } → con 2+ video pronti riscrive `laboratorio_logica`.
 *   In errore: stato `errore` + messaggio in italiano (la pagina mostra «Riprova»).
 * Per ora aperto solo all'account personale «Wesley ME» (`laboratorio_aperto`, migrazione 20261203000127): gli altri 403.
 * Crediti del mese (controllaCrediti) e limite 10 analisi all'ora (scope `laboratorio`).
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { HAS_ANTHROPIC } from "../_shared/anthropic.ts";
import { HAS_OPENAI } from "../_shared/config.ts";
import { controllaCrediti } from "../_shared/crediti.ts";
import { gestisciErrore, HttpError, json, leggiBody, preflight } from "../_shared/http.ts";
import { logError } from "../_shared/log.ts";
import { adminClient, autorizzatoCron, richiediUtente } from "../_shared/supabase.ts";
import { analizza, COLONNE, contaPronti, inErrore, leggiVideo, type RigaVideo, scriviLogica, trascrivi } from "./lavoro.ts";

type Body = { video_id?: unknown; azione?: unknown; cliente_id?: unknown };

/** Lavoro dopo la risposta: su Supabase la funzione resta viva finché la promessa finisce (come aura-serie). */
function inSottofondo(p: Promise<unknown>): void {
  const er = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
  if (er) er.waitUntil(p);
}

/** Una riga `in_corso` da più di tanto è morta (la funzione è stata fermata): si può rifare. */
const FERMA_DOPO_MS = 10 * 60_000;

/** Fa partire il tempo dopo in una chiamata nuova della funzione. Se non si può, lo fa qui. */
async function avvia(admin: SupabaseClient, corpo: { azione: "analizza"; video_id: string } | { azione: "logica"; cliente_id: string }) {
  const url = Deno.env.get("SUPABASE_URL");
  const segreto = Deno.env.get("CRON_SECRET");
  if (url && segreto) {
    try {
      const r = await fetch(`${url}/functions/v1/aura-laboratorio`, {
        method: "POST",
        headers: { Authorization: `Bearer ${segreto}`, "Content-Type": "application/json" },
        body: JSON.stringify(corpo),
      });
      if (r.ok) return;
      await logError("aura-laboratorio:avvia", new Error(`HTTP ${r.status}`), corpo, { silent: true });
    } catch (e) {
      await logError("aura-laboratorio:avvia", e, corpo, { silent: true });
    }
  }
  if (corpo.azione === "analizza") await tempoAnalisi(admin, corpo.video_id);
  else await scriviLogica(admin, corpo.cliente_id);
}

async function tempoTrascrizione(admin: SupabaseClient, v: RigaVideo) {
  if (await trascrivi(admin, v)) await avvia(admin, { azione: "analizza", video_id: v.id });
}

async function tempoAnalisi(admin: SupabaseClient, videoId: string) {
  const v = await leggiVideo(admin, videoId);
  if (!v || v.stato !== "in_corso") return;
  if (!(await analizza(admin, v))) return;
  if ((await contaPronti(admin, v.cliente_id)) >= 2) await avvia(admin, { azione: "logica", cliente_id: v.cliente_id });
}

/** La riga del cliente, se si può analizzare adesso. */
async function prendiPerAnalisi(admin: SupabaseClient, clienteId: string, videoId: string): Promise<RigaVideo> {
  const { data } = await admin.from("laboratorio_video").select(`${COLONNE}, updated_at`).eq("id", videoId).eq("cliente_id", clienteId).maybeSingle();
  const v = data as (RigaVideo & { updated_at: string }) | null;
  if (!v) throw new HttpError(404, "Video non trovato.");
  const ferma = v.stato === "in_corso" && Date.now() - new Date(v.updated_at).getTime() > FERMA_DOPO_MS;
  if (v.stato === "in_corso" && !ferma) throw new HttpError(409, "Aura sta già guardando questo video.");
  if (v.stato === "pronta") throw new HttpError(409, "Questo video è già analizzato.");
  if (v.fogli.length === 0) throw new HttpError(409, "Mancano i fotogrammi del video: eliminalo e aggiungilo di nuovo.");
  return v;
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    // Secondo e terzo tempo, chiamati dalla funzione stessa: risponde subito e lavora in sottofondo.
    if (autorizzatoCron(req)) {
      const b = await leggiBody<Body>(req);
      const admin = adminClient();
      if (b.azione === "analizza" && typeof b.video_id === "string") {
        inSottofondo(tempoAnalisi(admin, b.video_id));
        return json({ ok: true });
      }
      if (b.azione === "logica" && typeof b.cliente_id === "string") {
        inSottofondo(scriviLogica(admin, b.cliente_id));
        return json({ ok: true });
      }
      throw new HttpError(400, "Azione non valida.");
    }

    const c = await richiediUtente(req);
    if (c.rol !== "cliente") throw new HttpError(403, "Il Laboratorio video è riservato ai clienti.");
    if (!HAS_ANTHROPIC || !HAS_OPENAI) throw new HttpError(500, "Aura non è configurata per guardare i video.");
    const body = await leggiBody<Body>(req);
    if (typeof body.video_id !== "string" || !body.video_id) throw new HttpError(400, "Quale video?");
    const admin = adminClient();
    // Per ora aperto solo a «Wesley ME»: l'interruttore è private.laboratorio_aperto (migrazione 20261203000127).
    const { data: aperto, error: errAperto } = await admin.rpc("laboratorio_aperto", { p_cliente: c.id });
    if (errAperto) await logError("aura-laboratorio:aperto", errAperto, { user: c.id }, { silent: true });
    if (aperto !== true) throw new HttpError(403, "Il Laboratorio video arriva presto: per ora non è ancora aperto per il tuo account.");
    const v = await prendiPerAnalisi(admin, c.id, body.video_id);

    await controllaCrediti(admin, c, "aura-laboratorio");
    const { data: permesso, error: errLimite } = await admin.rpc("aura_help_allowed", { p_user: c.id, p_max: 10, p_window_secs: 3600, p_scope: "laboratorio" });
    if (errLimite) await logError("aura-laboratorio:rate_limit", errLimite, { user: c.id }, { silent: true });
    else if (permesso === false) throw new HttpError(429, "Hai analizzato molti video in poco tempo: riprova tra un'ora.");

    const { error } = await admin.from("laboratorio_video").update({ stato: "in_corso", errore: null }).eq("id", v.id).eq("stato", v.stato);
    if (error) throw error;
    inSottofondo(
      tempoTrascrizione(admin, { ...v, stato: "in_corso" }).catch((e) => inErrore(admin, v.id, "Aura non è riuscita a guardare il video. Riprova tra poco.", e)),
    );
    return json({ ok: true, video_id: v.id });
  } catch (err) {
    return gestisciErrore(err);
  }
});
