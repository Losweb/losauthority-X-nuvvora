/**
 * coach-riepilogo — il lunedì mattina (pg_cron alle 07:00 UTC, prima della live) un Telegram a
 * Wesley con com'è andato Wesley Coach nella settimana (richiesta del 29/11/2026):
 * - quante risposte, quanti 👍 e 👎 dei clienti;
 * - le DOMANDE SCOPERTE: i dubbi che il suo materiale non copriva (`coach_messaggi.scoperta`,
 *   lo segna il coach con <scoperta/>) — sono le lezioni o le risposte in live che mancano;
 * - le risposte col 👎, con la domanda del cliente prima.
 * Fuori l'account personale di Wesley (Wesley ME: sono prove), salvo `anche_personale`.
 * Body facoltativo (lancio a mano dal team): { giorni?: 1-31, anche_personale?: boolean }.
 * Risposta { ok, risposte, su, giu, scoperte, inviato }. Se la settimana è vuota non scrive.
 */
import { gestisciErrore, HttpError, json, leggiBody, preflight } from "../_shared/http.ts";
import { adminClient, richiediCronOTeam } from "../_shared/supabase.ts";
import { notifyTelegramConEsito } from "../_shared/telegram.ts";
import { logError } from "../_shared/log.ts";

type Body = { giorni?: unknown; anche_personale?: unknown };

interface Riga {
  id: string;
  cliente_id: string;
  ruolo: "cliente" | "aura";
  contenuto: string;
  created_at: string;
  stato: string;
  valutazione: number | null;
  scoperta: boolean;
}

const MAX_VOCI = 12;
const corto = (t: string, n: number) => {
  const pulito = t.replace(/\s+/g, " ").trim();
  return pulito.length > n ? `${pulito.slice(0, n)}…` : pulito;
};

Deno.serve(async (req: Request) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    await richiediCronOTeam(req);
    const body = await leggiBody<Body>(req).catch(() => ({} as Body));
    const giorni = typeof body.giorni === "number" && body.giorni >= 1 && body.giorni <= 31 ? Math.floor(body.giorni) : 7;
    const anchePersonale = body.anche_personale === true;
    const admin = adminClient();
    const dal = new Date(Date.now() - giorni * 86_400_000).toISOString();

    const [{ data: messaggi, error }, { data: personali }] = await Promise.all([
      admin
        .from("coach_messaggi")
        .select("id, cliente_id, ruolo, contenuto, created_at, stato, valutazione, scoperta")
        .gte("created_at", dal)
        .order("created_at")
        .limit(5000),
      admin.from("clienti").select("id").eq("account_personale", true),
    ]);
    if (error) {
      await logError("coach-riepilogo:lettura", error, {});
      throw new HttpError(500, "Non sono riuscito a leggere i messaggi del coach.");
    }
    const esclusi = new Set(anchePersonale ? [] : ((personali ?? []) as Array<{ id: string }>).map((p) => p.id));
    const righe = ((messaggi ?? []) as Riga[]).filter((m) => !esclusi.has(m.cliente_id));
    const risposte = righe.filter((m) => m.ruolo === "aura" && m.stato === "completato");
    const su = risposte.filter((m) => m.valutazione === 1).length;
    const giu = risposte.filter((m) => m.valutazione === -1);
    const scoperte = risposte.filter((m) => m.scoperta);
    if (risposte.length === 0) return json({ ok: true, risposte: 0, su: 0, giu: 0, scoperte: 0, inviato: false });

    // La domanda del cliente che precede ogni risposta (stessa chat, subito prima).
    const domandaPrima = (r: Riga) => {
      let ultima: Riga | null = null;
      for (const m of righe) {
        if (m.created_at >= r.created_at) break;
        if (m.cliente_id === r.cliente_id && m.ruolo === "cliente") ultima = m;
      }
      return ultima?.contenuto ?? "(domanda fuori dalla settimana)";
    };
    const ids = [...new Set([...giu, ...scoperte].map((m) => m.cliente_id))];
    const { data: utenti } = ids.length
      ? await admin.from("user_roles").select("id, nombre, email").in("id", ids)
      : { data: [] };
    const nomi = new Map(((utenti ?? []) as Array<{ id: string; nombre: string | null; email: string | null }>).map((u) => [u.id, u.nombre || u.email || "Cliente"]));
    const voce = (m: Riga, conRisposta: boolean) =>
      `• ${nomi.get(m.cliente_id) ?? "Cliente"}: «${corto(domandaPrima(m), 220)}»${conRisposta ? `\n  Aura: ${corto(m.contenuto, 160)}` : ""}`;

    const parti = [
      `🧭 Wesley Coach — ultimi ${giorni} giorni`,
      `${risposte.length} risposte · 👍 ${su} · 👎 ${giu.length} · ${scoperte.length} domande scoperte`,
    ];
    if (scoperte.length > 0) {
      parti.push(
        `❓ DOMANDE SCOPERTE (il tuo materiale non le copriva: lezione nuova o risposta in live)\n${scoperte.slice(0, MAX_VOCI).map((m) => voce(m, false)).join("\n")}${scoperte.length > MAX_VOCI ? `\n…e altre ${scoperte.length - MAX_VOCI}` : ""}`,
      );
    }
    if (giu.length > 0) {
      parti.push(
        `👎 RISPOSTE NON UTILI\n${giu.slice(0, MAX_VOCI).map((m) => voce(m, true)).join("\n")}${giu.length > MAX_VOCI ? `\n…e altre ${giu.length - MAX_VOCI}` : ""}`,
      );
    }
    if (scoperte.length === 0 && giu.length === 0) parti.push("Nessuna domanda scoperta e nessun 👎 questa settimana.");

    const inviato = await notifyTelegramConEsito(parti.join("\n\n"));
    if (!inviato) await logError("coach-riepilogo:telegram", new Error("Telegram non ha accettato il messaggio"), { giorni });
    return json({ ok: true, risposte: risposte.length, su, giu: giu.length, scoperte: scoperte.length, inviato });
  } catch (err) {
    return gestisciErrore(err);
  }
});
