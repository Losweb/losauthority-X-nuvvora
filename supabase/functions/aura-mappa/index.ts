/**
 * aura-mappa — la «Mappa di idee» della sezione Idee (30/11/2026, richiesta di Wesley: «mappa di
 * idee è basata sulla mia skill Mappa di Idee»). Aura scrive in un colpo la mappa del cliente
 * (metodo in prompt.ts) da onboarding, avatar, offerta e posizionamento.
 * Body:
 *   { azione: "crea", richiesta? }            → mappa nuova. { ok, mappa_id }
 *   { azione: "cambia", mappa_id, richiesta } → Aura riscrive quella mappa con la richiesta. { ok, mappa_id }
 * La risposta arriva subito: Aura scrive in sottofondo (`EdgeRuntime.waitUntil`) e la riga passa da
 * `in_corso` a `pronto` o `errore`; la pagina la ricarica finché è in corso. Le mappe `in_corso` da
 * più di 5 minuti (funzione caduta) vanno in errore alla chiamata dopo.
 * Si tengono le ultime 8 mappe per cliente. Opus 5.5 effort medium con riserva; crediti del mese;
 * rate limit 10/ora scope `mappa`.
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { gestisciErrore, HttpError, json, leggiBody, preflight } from "../_shared/http.ts";
import { adminClient, richiediUtente } from "../_shared/supabase.ts";
import { ANTHROPIC_MODEL, blocchiPrompt, HAS_ANTHROPIC, streamAnthropicText } from "../_shared/anthropic.ts";
import { logError } from "../_shared/log.ts";
import { controllaCrediti } from "../_shared/crediti.ts";
import { estraiDati, fondamentaCliente, inSottofondo, testoFondamenta } from "../_shared/fondamenta-cliente.ts";
import { contaParole, pulisciMappa, type MappaIdee } from "../_shared/mappa/forma.ts";
import { costruisciPrompt, SYSTEM } from "./prompt.ts";

type Body = { azione?: unknown; richiesta?: unknown; mappa_id?: unknown };

const MODELLO_MAPPA = "claude-opus-5-5";
const MAX_RICHIESTA = 1500;
const MAX_MAPPE = 8;
const FERMA_DOPO_MS = 5 * 60_000;
const ERRORE = "Aura non è riuscita a scriverla";

async function scrivi(admin: SupabaseClient, clienteId: string, mappaId: string, richiesta: string | undefined, attuale: MappaIdee | undefined): Promise<void> {
  try {
    const f = await fondamentaCliente(admin, clienteId);
    const variabile = costruisciPrompt("", richiesta, attuale ? JSON.stringify(attuale) : undefined).trim();
    const testo = await streamAnthropicText({
      system: SYSTEM,
      user: blocchiPrompt([], [testoFondamenta(f)], [variabile]),
      maxTokens: 6000,
      model: MODELLO_MAPPA,
      effort: "medium",
      riserva: { model: ANTHROPIC_MODEL, effort: "low" },
      tag: "aura-mappa",
      utente: clienteId,
      // Sta nei 150 s della Edge Function con il margine per la riserva.
      timeoutMs: 100_000,
    });
    const mappa = pulisciMappa(estraiDati(testo));
    if (mappa.pilastri.length < 2 || contaParole(mappa) < 8) {
      await logError("aura-mappa:scrivi", new Error(testo ? "risposta senza mappa" : "nessuna risposta"), { cliente: clienteId, lunghezza: testo?.length ?? 0, fine: testo?.slice(-400) ?? null }, { silent: true });
      // In una modifica resta la mappa di prima.
      await admin.from("mappa_idee").update(attuale ? { stato: "pronto" } : { stato: "errore", errore: ERRORE }).eq("id", mappaId);
      return;
    }
    const { error } = await admin.from("mappa_idee").update({ contenuto: mappa, stato: "pronto", errore: null }).eq("id", mappaId);
    if (error) throw error;
  } catch (e) {
    await logError("aura-mappa:sottofondo", e, { cliente: clienteId, mappa: mappaId }, { silent: true });
    await admin.from("mappa_idee").update(attuale ? { stato: "pronto" } : { stato: "errore", errore: ERRORE }).eq("id", mappaId);
  }
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const c = await richiediUtente(req);
    if (c.rol !== "cliente") throw new HttpError(403, "La mappa di idee è riservata ai clienti.");
    const body = await leggiBody<Body>(req);
    if (body.azione !== "crea" && body.azione !== "cambia") throw new HttpError(400, "Azione non valida.");
    const admin = adminClient();

    await controllaCrediti(admin, c, "aura-mappa");
    const { data: permesso, error: errLimite } = await admin.rpc("aura_help_allowed", { p_user: c.id, p_max: 10, p_window_secs: 3600, p_scope: "mappa" });
    if (errLimite) await logError("aura-mappa:rate_limit", errLimite, { user: c.id }, { silent: true });
    else if (permesso === false) throw new HttpError(429, "Hai chiesto molte mappe in poco tempo: riprova tra un'ora.");
    if (!HAS_ANTHROPIC) throw new HttpError(500, "ANTHROPIC_API_KEY non configurata.");

    // Le mappe rimaste in corso (funzione caduta) non bloccano più la pagina: una modifica caduta
    // torna alla mappa di prima, una mappa nuova va in errore.
    const { data: ferme } = await admin
      .from("mappa_idee")
      .select("id, contenuto")
      .eq("cliente_id", c.id)
      .eq("stato", "in_corso")
      .lt("updated_at", new Date(Date.now() - FERMA_DOPO_MS).toISOString());
    for (const r of (ferme ?? []) as { id: string; contenuto: unknown }[]) {
      const conMappa = pulisciMappa(r.contenuto).pilastri.length > 0;
      await admin.from("mappa_idee").update(conMappa ? { stato: "pronto" } : { stato: "errore", errore: ERRORE }).eq("id", r.id);
    }
    const { count } = await admin.from("mappa_idee").select("id", { count: "exact", head: true }).eq("cliente_id", c.id).eq("stato", "in_corso");
    if ((count ?? 0) > 0) throw new HttpError(409, "Aura sta già scrivendo una mappa: aspetta che finisca.");

    const richiesta = typeof body.richiesta === "string" ? body.richiesta.trim().slice(0, MAX_RICHIESTA) : "";

    if (body.azione === "cambia") {
      if (richiesta.length < 3) throw new HttpError(400, "Scrivi cosa vuoi cambiare.");
      const mappaId = typeof body.mappa_id === "string" ? body.mappa_id : "";
      const { data } = await admin.from("mappa_idee").select("id, contenuto, stato").eq("id", mappaId).eq("cliente_id", c.id).maybeSingle();
      if (!data) throw new HttpError(404, "Mappa non trovata.");
      if ((data as { stato: string }).stato !== "pronto") throw new HttpError(409, "Questa mappa non è pronta.");
      await admin.from("mappa_idee").update({ stato: "in_corso", richiesta }).eq("id", mappaId);
      const lavoro = scrivi(admin, c.id, mappaId, richiesta, pulisciMappa((data as { contenuto: unknown }).contenuto));
      inSottofondo(lavoro);
      return json({ ok: true, mappa_id: mappaId });
    }

    const { data: nuova, error } = await admin
      .from("mappa_idee")
      .insert({ cliente_id: c.id, stato: "in_corso", richiesta: richiesta || null, modello: MODELLO_MAPPA })
      .select("id")
      .single();
    if (error || !nuova) throw error ?? new Error("mappa non creata");
    const mappaId = (nuova as { id: string }).id;
    // Si tengono le ultime MAX_MAPPE: le più vecchie escono.
    const { data: vecchie } = await admin.from("mappa_idee").select("id").eq("cliente_id", c.id).order("created_at", { ascending: false }).range(MAX_MAPPE, MAX_MAPPE + 50);
    const ids = ((vecchie ?? []) as { id: string }[]).map((r) => r.id);
    if (ids.length) await admin.from("mappa_idee").delete().in("id", ids);

    inSottofondo(scrivi(admin, c.id, mappaId, richiesta || undefined, undefined));
    return json({ ok: true, mappa_id: mappaId });
  } catch (err) {
    return gestisciErrore(err);
  }
});
