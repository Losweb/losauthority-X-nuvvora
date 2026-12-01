import { errore, json } from "../_shared/http.ts";
import { adminClient } from "../_shared/supabase.ts";
import { logError } from "../_shared/log.ts";
import { FATHOM_WEBHOOK_TOKEN } from "../_shared/config.ts";
import { segretiUguali } from "../_shared/confronto.ts";
import { firmaWebhookValida } from "../_shared/firma-webhook.ts";
import { cleanCallTitle, emailsInPayload, parseFathomCall, traduciRiassunto } from "../_shared/fathom.ts";
import { abbinaCliente, clientiPerEmail, scriviAzioni, upsertChiamata } from "../_shared/chiamate.ts";

/**
 * Webhook Fathom "new meeting content ready" (verify_jwt: false).
 * Auth: `?token=` oppure header `x-fathom-token` = FATHOM_WEBHOOK_TOKEN, e in più (audit 01/12/2026)
 * la firma di Fathom (header webhook-id/-timestamp/-signature) quando `fathom_webhook_segreto`
 * ha il secret del webhook, salvato da fathom-webhook-setup alla creazione.
 * Dopo l'auth risponde SEMPRE 200 { ok }: Fathom non deve ritentare all'infinito;
 * gli errori finiscono in error_log via logError. Il payload grezzo resta in
 * fathom_webhook_log per l'assegnazione manuale dei casi non abbinati.
 */

async function autenticato(req: Request): Promise<boolean> {
  if (!FATHOM_WEBHOOK_TOKEN) return false;
  const daQuery = new URL(req.url).searchParams.get("token");
  const token = daQuery ?? req.headers.get("x-fathom-token");
  return token !== null && (await segretiUguali(token, FATHOM_WEBHOOK_TOKEN));
}

async function elabora(payload: Record<string, unknown>): Promise<void> {
  const admin = adminClient();
  const parsed = parseFathomCall(payload);
  const emails = emailsInPayload(payload);

  let cliente: ReturnType<typeof abbinaCliente> = null;
  try {
    cliente = abbinaCliente(await clientiPerEmail(admin), emails);
  } catch (err) {
    await logError("fathom-webhook:clienti", err, { recordingId: parsed.recordingId });
  }

  const { error: eLog } = await admin.from("fathom_webhook_log").insert({
    payload,
    emails,
    matched_email: cliente?.email ?? null,
  });
  if (eLog) await logError("fathom-webhook:log", eLog, { recordingId: parsed.recordingId }, { silent: true });

  if (!parsed.recordingId) {
    console.warn("[fathom-webhook] payload senza recording_id: solo log");
    return;
  }

  // Prima la riga (con l'originale), poi la traduzione: se Aura è lenta la call esiste già.
  const esito = await upsertChiamata(admin, {
    fathom_recording_id: parsed.recordingId,
    cliente_id: cliente?.id ?? null,
    titolo: cleanCallTitle(parsed.title, parsed.recordedAt),
    registrata_il: parsed.recordedAt,
    share_url: parsed.shareUrl,
    riassunto_originale: parsed.summary,
    riassunto: null,
  });

  if (esito.nuova && parsed.actionItems.length > 0) {
    try {
      await scriviAzioni(admin, esito.id, parsed.actionItems);
    } catch (err) {
      await logError("fathom-webhook:azioni", err, { chiamataId: esito.id }, { silent: true });
    }
  }

  if (parsed.summary) {
    const riassunto = await traduciRiassunto(parsed.summary);
    const { error } = await admin.from("chiamate").update({ riassunto }).eq("id", esito.id);
    if (error) await logError("fathom-webhook:riassunto", error, { chiamataId: esito.id });
  }

  // Niente PII nei log del runtime: solo l'esito.
  console.info(
    "[fathom-webhook]",
    JSON.stringify({ recordingId: parsed.recordingId, abbinato: cliente !== null, nuova: esito.nuova }),
  );
}

/** Il secret della firma salvato da fathom-webhook-setup; "" se il webhook è ancora quello senza firma. */
async function secretFirma(): Promise<string> {
  const { data, error } = await adminClient().from("fathom_webhook_segreto").select("secret").eq("id", true).maybeSingle();
  if (error) throw error;
  return (data as { secret?: string } | null)?.secret ?? "";
}

function comeJson(testo: string): Record<string, unknown> {
  try {
    const v = JSON.parse(testo) as unknown;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return errore("Metodo non consentito", 405);
  if (!(await autenticato(req))) return errore("Non autorizzato", 401);

  // La firma si calcola sul corpo grezzo, prima di leggerlo come JSON.
  const corpo = await req.text();
  let secret: string;
  try {
    secret = await secretFirma();
  } catch (err) {
    // Senza sapere se la firma è obbligatoria non si accetta nulla (Fathom riproverà o la call si recupera a mano).
    await logError("fathom-webhook:secret", err, {}, { silent: true });
    return errore("Errore temporaneo", 503);
  }
  if (secret) {
    const valida = await firmaWebhookValida(secret, {
      id: req.headers.get("webhook-id"),
      timestamp: req.headers.get("webhook-timestamp"),
      firma: req.headers.get("webhook-signature"),
    }, corpo);
    if (!valida) {
      console.warn("[fathom-webhook] firma assente o non valida: richiesta rifiutata");
      return errore("Firma non valida", 401);
    }
  }

  const payload = comeJson(corpo);
  if (Object.keys(payload).length === 0) {
    console.warn("[fathom-webhook] payload vuoto o non JSON");
    return json({ ok: true });
  }

  try {
    await elabora(payload);
  } catch (err) {
    const parsed = parseFathomCall(payload);
    await logError("fathom-webhook:elabora", err, { recordingId: parsed.recordingId });
  }
  return json({ ok: true });
});
