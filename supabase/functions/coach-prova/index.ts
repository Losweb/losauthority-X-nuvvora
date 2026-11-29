/**
 * coach-prova — il test fisso di Wesley Coach (29/11/2026): le stesse 20 domande
 * (`domande.ts`) passate al coach vero (`aura-coach/rispondi.ts`), ognuna da sola, senza la
 * chat del cliente. Le risposte vanno in `coach_prove` (un `giro` per lancio) e non in
 * `coach_messaggi`: il cliente non le vede. Serve a confrontare il coach prima e dopo un
 * cambio di metodo (`metodo_hash` = impronta del cervello attivo) o di modello.
 *
 * Body (cron secret o team): { giro?, cliente_id?, domande? }. Senza `cliente_id` si usa
 * l'account personale di Wesley (Wesley ME). Senza `giro` ne nasce uno nuovo con le domande.
 * Ogni chiamata risponde finché ha tempo (~100 s) e poi richiama se stessa con lo stesso
 * `giro` finché restano domande. Niente crediti: i consumi vanno in `aura_consumi` col tag
 * `aura-coach-prova`. Risposta { ok, giro, fatte, restano }.
 */
import { gestisciErrore, HttpError, json, leggiBody, preflight } from "../_shared/http.ts";
import { adminClient, richiediCronOTeam } from "../_shared/supabase.ts";
import { ANTHROPIC_MODEL, HAS_ANTHROPIC } from "../_shared/anthropic.ts";
import { logError } from "../_shared/log.ts";
import { rispondiCoach } from "../aura-coach/rispondi.ts";
import { DOMANDE_PROVA } from "./domande.ts";

type Body = { giro?: unknown; cliente_id?: unknown; domande?: unknown };

const TEMPO_MS = 100_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function impronta(testo: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(testo));
  return [...new Uint8Array(buf)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Richiama la funzione per il resto del giro (con lo stesso permesso di chi ha chiamato). */
function continua(req: Request, giro: string): void {
  const url = `${Deno.env.get("SUPABASE_URL")}/functions/v1/coach-prova`;
  const p = fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", Authorization: req.headers.get("Authorization") ?? "" },
    body: JSON.stringify({ giro }),
  }).then((r) => r.body?.cancel()).catch((err) => logError("coach-prova:continua", err, { giro }, { silent: true }));
  const er = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
  if (er) er.waitUntil(p);
}

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  const inizio = Date.now();
  try {
    await richiediCronOTeam(req);
    if (!HAS_ANTHROPIC) throw new HttpError(500, "ANTHROPIC_API_KEY non configurata.");
    const body = await leggiBody<Body>(req).catch(() => ({} as Body));
    const admin = adminClient();

    let giro = typeof body.giro === "string" && UUID.test(body.giro) ? body.giro : null;
    if (!giro) {
      // Giro nuovo: cliente, domande e impronta del cervello di adesso.
      let clienteId = typeof body.cliente_id === "string" && UUID.test(body.cliente_id) ? body.cliente_id : null;
      if (!clienteId) {
        const { data } = await admin.from("clienti").select("id").eq("account_personale", true).maybeSingle();
        clienteId = (data as { id: string } | null)?.id ?? null;
      }
      if (!clienteId) throw new HttpError(400, "Nessun cliente per la prova.");
      const domande = Array.isArray(body.domande) && body.domande.every((d) => typeof d === "string" && d.trim().length >= 3)
        ? (body.domande as string[]).map((d) => d.trim().slice(0, 4000)).slice(0, 100)
        : [...DOMANDE_PROVA];
      const { data: cervello } = await admin.from("aura_conoscenza").select("contenuto").eq("ambito", "generale").eq("attivo", true).order("ordine");
      const metodo = await impronta(((cervello ?? []) as Array<{ contenuto: string }>).map((b) => b.contenuto).join("\n"));
      giro = crypto.randomUUID();
      const { error } = await admin.from("coach_prove").insert(
        domande.map((domanda, ordine) => ({ giro, ordine, cliente_id: clienteId, domanda, modello: ANTHROPIC_MODEL, metodo_hash: metodo })),
      );
      if (error) throw error;
    }

    let fatte = 0;
    for (;;) {
      if (Date.now() - inizio > TEMPO_MS) break;
      const { data: prossima } = await admin
        .from("coach_prove")
        .select("id, cliente_id, domanda")
        .eq("giro", giro)
        .is("risposta", null)
        .is("errore", null)
        .order("ordine")
        .limit(1)
        .maybeSingle();
      const p = prossima as { id: string; cliente_id: string; domanda: string } | null;
      if (!p) break;
      try {
        const esito = await rispondiCoach(admin, { clienteId: p.cliente_id, messaggio: p.domanda, conStorico: false, tag: "aura-coach-prova" });
        if (!esito) {
          await admin.from("coach_prove").update({ errore: "Nessuna risposta dal modello" }).eq("id", p.id);
          // Senza risposta (crediti API finiti, modello giù) inutile andare avanti.
          break;
        }
        const lezioni = esito.scelte.flatMap((s) => {
          const l = esito.catalogo.get(s.id);
          return l ? [{ id: l.id, titolo: l.titolo, corso: l.corso, minuto: s.capitolo?.tempo ?? null }] : [];
        });
        await admin.from("coach_prove").update({ risposta: esito.risposta.slice(0, 20000), lezioni, scoperta: esito.scoperta }).eq("id", p.id);
        fatte++;
      } catch (err) {
        await admin.from("coach_prove").update({ errore: String((err as Error)?.message ?? err).slice(0, 500) }).eq("id", p.id);
      }
    }

    const { count } = await admin.from("coach_prove").select("id", { count: "exact", head: true }).eq("giro", giro).is("risposta", null).is("errore", null);
    const restano = count ?? 0;
    if (restano > 0 && fatte > 0) continua(req, giro);
    return json({ ok: true, giro, fatte, restano });
  } catch (err) {
    return gestisciErrore(err);
  }
});
