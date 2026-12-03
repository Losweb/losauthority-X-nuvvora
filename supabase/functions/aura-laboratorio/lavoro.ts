/**
 * Il lavoro di aura-laboratorio, in tre tempi (ognuno in una chiamata sua della funzione, con i suoi ~150 s):
 *   1. trascrivi: audio → parole (whisper-1), salvate in `trascrizione`; l'audio si cancella;
 *   2. analizza:  curva + finestre + trascrizione + fogli dei fotogrammi → Claude → `analisi`, stato `pronta`;
 *   3. logica:    con 2+ video pronti, Aura riscrive `laboratorio_logica` del cliente.
 * In errore la riga va a `errore` con un messaggio per il cliente (e il dettaglio in error_log).
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { type Blocco, bloccoTesto, streamAnthropicText } from "../_shared/anthropic.ts";

const MODELLO_ANALISI = "claude-opus-5-5";
import { leggiJsonModello } from "../_shared/json.ts";
import { logError } from "../_shared/log.ts";
import { analisiValida, pulisciAnalisi } from "../_shared/laboratorio/analisi.ts";
import { classifica, finestre, fogliDaGuardare, leggiCurva, mmss, type Parola, SECONDI_FOGLIO } from "../_shared/laboratorio/curva.ts";
import { type AnalisiPerLogica, type Esito, promptAnalisi, promptLogica, SYSTEM_ANALISI, SYSTEM_LOGICA } from "./prompt.ts";
import { BUCKET, trascriviVideo } from "./trascrivi.ts";

export interface RigaVideo {
  id: string;
  cliente_id: string;
  titolo: string;
  esito: Esito;
  piattaforma: string;
  durata_s: number | string;
  visualizzazioni: number | null;
  curva: unknown;
  trascrizione: Parola[] | null;
  fogli: string[];
  stato: string;
}

export const COLONNE = "id, cliente_id, titolo, esito, piattaforma, durata_s, visualizzazioni, curva, trascrizione, fogli, stato";
const MSG_AURA = "Aura non è riuscita a guardare il video. Riprova tra poco.";
const NOME_PIATTAFORMA: Record<string, string> = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube Shorts", altro: "altro" };

export async function leggiVideo(admin: SupabaseClient, id: string): Promise<RigaVideo | null> {
  const { data } = await admin.from("laboratorio_video").select(COLONNE).eq("id", id).maybeSingle();
  return (data as RigaVideo | null) ?? null;
}

export async function inErrore(admin: SupabaseClient, id: string, messaggio: string, dettaglio: unknown): Promise<void> {
  await logError("aura-laboratorio", dettaglio, { video: id }, { silent: true });
  await admin.from("laboratorio_video").update({ stato: "errore", errore: messaggio.slice(0, 500) }).eq("id", id).eq("stato", "in_corso");
}

/** Primo tempo: le parole con i tempi. Se la trascrizione c'è già (Riprova), non si rifà. */
export async function trascrivi(admin: SupabaseClient, v: RigaVideo): Promise<boolean> {
  if (Array.isArray(v.trascrizione)) return true;
  try {
    const esito = await trascriviVideo(admin, `${v.cliente_id}/${v.id}`);
    if (!esito.ok) {
      await inErrore(admin, v.id, esito.messaggio, esito.dettaglio);
      return false;
    }
    const { error } = await admin.from("laboratorio_video").update({ trascrizione: esito.parole }).eq("id", v.id);
    if (error) throw error;
    // L'audio serviva solo a questo: si cancella (la trascrizione resta per un'eventuale Riprova).
    await admin.storage.from(BUCKET).remove(esito.percorsi);
    return true;
  } catch (e) {
    await inErrore(admin, v.id, MSG_AURA, e);
    return false;
  }
}

/** I fogli scelti, scaricati e pronti per Claude (con il tratto di tempo scritto prima di ognuno). */
async function immaginiFogli(admin: SupabaseClient, v: RigaVideo, indici: number[]): Promise<Blocco[]> {
  const perIndice = new Map<number, string>();
  for (const p of v.fogli) {
    const m = /foglio-(\d+)\.jpg$/.exec(p);
    if (m) perIndice.set(Number(m[1]), p);
  }
  const blocchi: Blocco[] = [];
  for (const k of indici) {
    const percorso = perIndice.get(k);
    if (!percorso) continue;
    const { data } = await admin.storage.from(BUCKET).download(percorso);
    if (!data) continue;
    const da = k * SECONDI_FOGLIO;
    blocchi.push(bloccoTesto(`Foglio ${k + 1}: fotogrammi da ${mmss(da)} a ${mmss(da + SECONDI_FOGLIO - 0.5)}, uno ogni 0,5 s, il tempo è scritto sopra ognuno.`));
    blocchi.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: base64Da(await data.arrayBuffer()) } });
  }
  return blocchi;
}

function base64Da(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** Secondo tempo: l'analisi. Torna true se la riga è pronta. */
export async function analizza(admin: SupabaseClient, v: RigaVideo): Promise<boolean> {
  try {
    const durata = Number(v.durata_s);
    const curva = leggiCurva(v.curva);
    const parole = Array.isArray(v.trascrizione) ? v.trascrizione : [];
    const { tratti } = classifica(curva, durata);
    const f = finestre(tratti, parole, durata, 10);
    const nFogli = Math.ceil(durata / SECONDI_FOGLIO);
    const immagini = await immaginiFogli(admin, v, fogliDaGuardare(f, nFogli, 24));
    const testo = promptAnalisi({
      titolo: v.titolo,
      piattaforma: NOME_PIATTAFORMA[v.piattaforma] ?? v.piattaforma,
      esito: v.esito,
      durata,
      visualizzazioni: v.visualizzazioni,
      curva,
      parole,
      finestre: f,
    });
    const risposta = await streamAnthropicText({
      system: SYSTEM_ANALISI,
      user: [...immagini, bloccoTesto(immagini.length ? testo : `${testo}\n\n(I fogli dei fotogrammi non sono arrivati: giudica da curva e parole e dillo.)`)],
      // Opus (3/12, Wesley: «i risultati sul sito sono nettamente peggiori delle tue analisi»): l'analisi è rara e va letta
      // bene sui fotogrammi; con Sonnet il gancio nella norma diventava un «crollo» e le cause restavano generiche.
      // effort alto (3/12, Wesley: «voglio che lo provi alto»): da misurare contro il limite di 150 s per passaggio.
      maxTokens: 10000,
      model: MODELLO_ANALISI,
      effort: "high",
      timeoutMs: 140_000,
      tag: "aura-laboratorio",
      utente: v.cliente_id,
    });
    if (!risposta) {
      await inErrore(admin, v.id, MSG_AURA, "nessuna risposta dal modello");
      return false;
    }
    const { json, errore } = leggiJsonModello(risposta);
    const analisi = pulisciAnalisi(json);
    if (!analisiValida(analisi)) {
      await inErrore(admin, v.id, MSG_AURA, `analisi incompleta: ${errore ?? "senza momenti"} · ${risposta.slice(0, 300)}`);
      return false;
    }
    if (v.esito === "da_migliorare") analisi.da_ripetere = [];
    const { error } = await admin.from("laboratorio_video").update({ stato: "pronta", analisi, errore: null }).eq("id", v.id).eq("stato", "in_corso");
    if (error) throw error;
    return true;
  } catch (e) {
    await inErrore(admin, v.id, MSG_AURA, e);
    return false;
  }
}

/** Quanti video pronti ha il cliente (la logica si scrive da 2 in su). */
export async function contaPronti(admin: SupabaseClient, clienteId: string): Promise<number> {
  const { count } = await admin.from("laboratorio_video").select("id", { count: "exact", head: true }).eq("cliente_id", clienteId).eq("stato", "pronta");
  return count ?? 0;
}

/** Terzo tempo: la logica personale dalle analisi pronte (le 20 più recenti). Un fallimento non tocca i video. */
export async function scriviLogica(admin: SupabaseClient, clienteId: string): Promise<void> {
  try {
    const { data, error } = await admin
      .from("laboratorio_video")
      .select("titolo, esito, analisi")
      .eq("cliente_id", clienteId)
      .eq("stato", "pronta")
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) throw error;
    const righe = (data ?? []) as Array<{ titolo: string; esito: Esito; analisi: unknown }>;
    if (righe.length < 2) return;
    const lista: AnalisiPerLogica[] = righe.map((r) => {
      const a = pulisciAnalisi(r.analisi);
      return { titolo: r.titolo, esito: r.esito, quadro: a.quadro, momenti: a.momenti, da_tenere: a.da_tenere, da_ripetere: a.da_ripetere };
    });
    const testo = await streamAnthropicText({
      system: SYSTEM_LOGICA,
      user: promptLogica(lista),
      maxTokens: 900,
      effort: "medium",
      timeoutMs: 120_000,
      tag: "aura-laboratorio:logica",
      utente: clienteId,
    });
    const pulito = (testo ?? "").replace(/[*#]/g, "").trim().slice(0, 3000);
    if (pulito.length < 20) throw new Error("logica vuota");
    const { error: errSalva } = await admin
      .from("laboratorio_logica")
      .upsert({ cliente_id: clienteId, testo: pulito, basata_su: righe.length }, { onConflict: "cliente_id" });
    if (errSalva) throw errSalva;
  } catch (e) {
    await logError("aura-laboratorio:logica", e, { cliente: clienteId }, { silent: true });
  }
}
