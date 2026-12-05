/**
 * Immagini generate per gli stili (Los-editors, 04/12/2026; Wesley: «possiamo aggiungere kie per vendere con crediti.
 * per fare le immagini green screen se servono per lo stile»). Il piano chiede un `oggetto` con `genera` (cosa deve
 * mostrare); la CLI `los genera` lo chiede qui, il sito lo fa con KIE (google/nano-banana, chiave di Wesley) e scala
 * 1 credito; se KIE fallisce il credito torna. L'immagine arriva su green screen e la ritaglia il computer.
 *   { azione: "genera", prompt, progetto?, verde?, formato? } → { ok, generazione_id, saldo }
 *   { azione: "genera_stato", generazione_id }                  → { ok, stato, url?, errore? }
 *   { azione: "crediti" }                                        → { ok, saldo }
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { HttpError } from "../_shared/http.ts";

const KIE_KEY = Deno.env.get("KIE_API_KEY") ?? "";
const KIE = "https://api.kie.ai/api/v1";
const COSTO = 1;
const FORMATI = ["1:1", "9:16", "16:9", "4:5", "3:4"];

// Green screen pulito: il ritaglio sul computer (scripts/asset_green.py) toglie il verde; l'ombra la mette il motore.
const VERDE = "Isolated on a perfectly flat, vivid, saturated chroma key green background (#00B140), evenly lit, no shadow and no floor on the background, " +
  "subject fully visible with sharp clean edges and generous empty green space around it, no green on the subject itself, no text, no watermark, no logo. Subject: ";

/**
 * Il look di uno stile spesso dice «isolato su fondo bianco caldo, ombra morbida sotto»: col green screen il modello
 * disegnava pavimento e parete di quel colore e il ritaglio toglieva solo il verde (05/12/2026, 12 immagini su 15 da
 * rifare). Qui si tolgono fondo, pavimento e ombra a terra dal prompt: il fondo è il verde, l'ombra la mette il motore.
 */
export function senzaFondo(p: string): string {
  return p
    .replace(/,?\s*(isolat[oaie]\s+)?(su|in|con)\s+(un[oa]?\s+)?(s?fondo|background|pavimento|superficie)\b[^,.;]*/gi, "")
    .replace(/,?\s*(con\s+)?ombr[ae]\s+(morbid[ae]\s+)?(sotto|a terra|portat[ae])[^,.;]*/gi, "")
    .replace(/\s{2,}/g, " ").replace(/^[,\s]+|[,\s]+$/g, "").trim();
}
const SOLO_OGGETTO = ". Only the object itself floating on the flat green: no floor, no table, no wall, no corner, no base or plinth, no cast shadow, no text or numbers anywhere.";

async function kie(metodo: string, url: string, corpo?: unknown) {
  const r = await fetch(url, {
    method: metodo,
    headers: { Authorization: `Bearer ${KIE_KEY}`, ...(corpo ? { "Content-Type": "application/json" } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const j = (await r.json().catch(() => ({}))) as { code?: number; msg?: string; data?: Record<string, unknown> };
  if (!r.ok || (j.code !== undefined && j.code !== 200)) throw new Error(`KIE ${j.code ?? r.status}: ${j.msg ?? "errore"}`);
  return j.data ?? {};
}

export async function saldo(admin: SupabaseClient, utente: string): Promise<number> {
  const { data, error } = await admin.rpc("los_saldo_crediti", { p_cliente: utente });
  if (error) throw new Error(`saldo: ${error.message}`);
  return Number(data ?? 0);
}

export async function genera(admin: SupabaseClient, utente: string, b: Record<string, unknown>) {
  if (!KIE_KEY) throw new HttpError(503, "La generazione di immagini non è configurata.");
  const prompt = typeof b.prompt === "string" ? b.prompt.trim().slice(0, 1500) : "";
  if (prompt.length < 3) throw new HttpError(400, "prompt: cosa deve mostrare l'immagine");
  const verde = b.verde !== false;
  const formato = FORMATI.includes(b.formato as string) ? (b.formato as string) : "1:1";
  const progetto = typeof b.progetto === "string" ? b.progetto.slice(0, 120) : null;

  const { data: riga, error } = await admin.from("los_generazioni")
    .insert({ cliente_id: utente, progetto, prompt, verde, formato, crediti: COSTO }).select("id").single();
  if (error || !riga) throw new Error(`los_generazioni: ${error?.message}`);
  const id = (riga as { id: string }).id;
  const { data: ok, error: e2 } = await admin.rpc("los_scala_crediti", { p_cliente: utente, p_n: COSTO, p_motivo: "immagine", p_rif: id });
  if (e2) throw new Error(`crediti: ${e2.message}`);
  if (ok !== true) {
    await admin.from("los_generazioni").update({ stato: "errore", errore: "crediti finiti" }).eq("id", id);
    throw new HttpError(402, "Crediti finiti: ricaricali per generare altre immagini.");
  }
  try {
    const d = await kie("POST", `${KIE}/jobs/createTask`, compito("google/nano-banana", prompt, verde, formato));
    await admin.from("los_generazioni").update({ task_id: String(d.taskId ?? "") }).eq("id", id);
  } catch (e) {
    await rimborsa(admin, utente, id, e instanceof Error ? e.message : "errore");
    throw new HttpError(502, "La generazione non è partita: il credito è stato restituito. Riprova.");
  }
  return { generazione_id: id, saldo: await saldo(admin, utente) };
}

/**
 * La richiesta a KIE per un modello. Riserva Seedream (05/12/2026): nano-banana falliva ogni task con «Insufficient
 * balance» mentre l'account aveva saldo e Seedream sulla stessa chiave generava; se nano-banana fallisce, la stessa
 * immagine si rifà con Seedream (stesso credito del cliente, niente secondo addebito).
 */
const RISERVA = "bytedance/seedream-v4-text-to-image";
const MISURE_SEEDREAM: Record<string, string> = { "1:1": "square_hd", "9:16": "portrait_16_9", "16:9": "landscape_16_9", "4:5": "portrait_4_3", "3:4": "portrait_4_3" };
function compito(modello: string, prompt: string, verde: boolean, formato: string) {
  const testo = verde ? VERDE + senzaFondo(prompt) + SOLO_OGGETTO : prompt;
  return modello === RISERVA
    ? { model: modello, input: { prompt: testo, image_size: MISURE_SEEDREAM[formato] ?? "square_hd", max_images: 1 } }
    : { model: modello, input: { prompt: testo, output_format: "png", image_size: formato } };
}

async function rimborsa(admin: SupabaseClient, utente: string, id: string, motivo: string) {
  await admin.from("los_generazioni").update({ stato: "errore", errore: motivo.slice(0, 480) }).eq("id", id);
  await admin.from("los_crediti").insert({ cliente_id: utente, delta: COSTO, motivo: "rimborso", rif: id });
}

export async function statoGenera(admin: SupabaseClient, utente: string, b: Record<string, unknown>) {
  const id = typeof b.generazione_id === "string" ? b.generazione_id : "";
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new HttpError(400, "generazione_id mancante");
  const { data, error } = await admin.from("los_generazioni").select("stato, task_id, url, errore, prompt, verde, formato").eq("id", id).eq("cliente_id", utente).maybeSingle();
  if (error) throw new Error(`los_generazioni: ${error.message}`);
  const r = data as { stato: string; task_id: string | null; url: string | null; errore: string | null; prompt: string; verde: boolean; formato: string } | null;
  if (!r) throw new HttpError(404, "Generazione non trovata.");
  if (r.stato !== "in_corso" || !r.task_id) return { stato: r.stato, url: r.url, errore: r.errore };
  const d = await kie("GET", `${KIE}/jobs/recordInfo?taskId=${encodeURIComponent(r.task_id)}`);
  if (d.state === "success") {
    const url = (JSON.parse(String(d.resultJson ?? "{}")) as { resultUrls?: string[] }).resultUrls?.[0] ?? "";
    await admin.from("los_generazioni").update({ stato: "pronto", url }).eq("id", id);
    return { stato: "pronto", url };
  }
  if (d.state === "fail" && d.model !== RISERVA) {
    // nano-banana non ce l'ha fatta: la stessa immagine con la riserva, la generazione resta «in corso»
    try {
      const n = await kie("POST", `${KIE}/jobs/createTask`, compito(RISERVA, r.prompt, r.verde !== false, r.formato || "1:1"));
      await admin.from("los_generazioni").update({ task_id: String(n.taskId ?? "") }).eq("id", id);
      return { stato: "in_corso" };
    } catch { /* anche la riserva non parte: si rimborsa qui sotto */ }
  }
  if (d.state === "fail") {
    await rimborsa(admin, utente, id, String(d.failMsg ?? "KIE non è riuscito"));
    return { stato: "errore", errore: "KIE non è riuscito a generarla: il credito è stato restituito." };
  }
  return { stato: "in_corso" };
}
