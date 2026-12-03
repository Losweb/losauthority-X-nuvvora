/**
 * L'audio del reel → parole con i tempi, via OpenAI `whisper-1` (come skool-trascrivi, ma con i tempi
 * di ogni PAROLA: servono per le finestre dei cali). L'audio lo carica il browser nel bucket
 * `laboratorio-video` (`<cliente>/<video>/audio-N.mp3`, mono 16 kHz, blocchi da 10 minuti) e dopo la
 * trascrizione si cancella: il video non lascia mai il computer del cliente.
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { OPENAI_API_KEY } from "../_shared/config.ts";
import type { Parola } from "../_shared/laboratorio/curva.ts";

export const BUCKET = "laboratorio-video";
const MODELLO = Deno.env.get("OPENAI_MODEL_TRASCRIZIONE") || "whisper-1";
const TIMEOUT_MS = 90_000;
/** I blocchi audio del browser durano 10 minuti (estraiAudio). */
const BLOCCO_SEC = 600;

export type EsitoTrascrizione = { ok: true; parole: Parola[]; percorsi: string[] } | { ok: false; messaggio: string; dettaglio: string };

/** I file audio caricati dal browser per questo video, in ordine. */
async function fileAudio(admin: SupabaseClient, cartella: string): Promise<Array<{ percorso: string; indice: number }>> {
  const { data, error } = await admin.storage.from(BUCKET).list(cartella, { limit: 100 });
  if (error) throw error;
  return (data ?? [])
    .map((f) => ({ nome: f.name, m: /^audio-(\d+)\.mp3$/.exec(f.name) }))
    .filter((f): f is { nome: string; m: RegExpExecArray } => f.m !== null)
    .map((f) => ({ percorso: `${cartella}/${f.nome}`, indice: Number(f.m[1]) }))
    .sort((a, b) => a.indice - b.indice);
}

function leggiParole(dati: unknown, offsetSec: number): Parola[] {
  const o = dati && typeof dati === "object" ? (dati as Record<string, unknown>) : {};
  const lista = Array.isArray(o.words) ? o.words : [];
  return lista
    .map((w): Parola | null => {
      const x = w && typeof w === "object" ? (w as Record<string, unknown>) : {};
      const text = typeof x.word === "string" ? x.word.trim() : "";
      if (!text || typeof x.start !== "number") return null;
      const fine = typeof x.end === "number" ? x.end : x.start;
      return { startMs: Math.round((x.start + offsetSec) * 1000), endMs: Math.round((fine + offsetSec) * 1000), text };
    })
    .filter((p): p is Parola => p !== null);
}

export async function trascriviVideo(admin: SupabaseClient, cartella: string): Promise<EsitoTrascrizione> {
  if (!OPENAI_API_KEY) return { ok: false, messaggio: "La trascrizione non è disponibile in questo momento.", dettaglio: "OPENAI_API_KEY mancante" };
  const audio = await fileAudio(admin, cartella);
  if (audio.length === 0) return { ok: false, messaggio: "Manca l'audio del video: elimina il video e aggiungilo di nuovo.", dettaglio: "nessun audio nel bucket" };

  const parole: Parola[] = [];
  for (const a of audio) {
    const { data: blob, error } = await admin.storage.from(BUCKET).download(a.percorso);
    if (error || !blob) return { ok: false, messaggio: "Non riesco a leggere l'audio del video. Riprova.", dettaglio: `download ${a.percorso}: ${error?.message ?? "vuoto"}` };
    const form = new FormData();
    form.append("file", blob, `audio-${a.indice}.mp3`);
    form.append("model", MODELLO);
    form.append("language", "it");
    form.append("response_format", "verbose_json");
    form.append("timestamp_granularities[]", "word");
    form.append("temperature", "0");
    let res: Response;
    try {
      res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${OPENAI_API_KEY}` },
        body: form,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      return { ok: false, messaggio: "La trascrizione non è riuscita. Riprova tra poco.", dettaglio: `rete OpenAI: ${err instanceof Error ? err.message : String(err)}` };
    }
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      return { ok: false, messaggio: "La trascrizione non è riuscita. Riprova tra poco.", dettaglio: `OpenAI ${res.status}: ${t.slice(0, 200)}` };
    }
    const dati = await res.json().catch(() => null);
    parole.push(...leggiParole(dati, a.indice * BLOCCO_SEC));
  }
  return { ok: true, parole, percorsi: audio.map((a) => a.percorso) };
}
