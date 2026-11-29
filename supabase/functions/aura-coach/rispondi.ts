/**
 * Il cuore di Wesley Coach: dal messaggio del cliente alla risposta con le lezioni.
 * Lo usano `aura-coach` (la chat vera, che salva in `coach_messaggi`) e `coach-prova`
 * (il test fisso di domande, che salva in `coach_prove`) — 29/11/2026.
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { streamAnthropicText } from "../_shared/anthropic.ts";
import { leggiMateriale, nomeCliente, renderScheda } from "../_shared/materiale.ts";
import { bloccoPosizionamento } from "../_shared/posizionamento/blocco.ts";
import { eRicompensa } from "../_shared/lezioni.ts";
import { leggiArgomenti, vociPerArgomenti } from "../_shared/argomenti.ts";
import { logError } from "../_shared/log.ts";
import { costruisciPrompt, eLive, estraiRisposta, lezioniPertinenti, type Lezione, type Scelta, type Storico, SYSTEM, type TestoCapitolo } from "./prompt.ts";
import { bloccoMappa, candidate, estraiScelti, MODELLO_SCEGLI, promptScegli, SYSTEM_SCEGLI } from "./mappa.ts";
import { fondamentaPerCoach, schedaPerCoach } from "./cliente.ts";

// 6 e non 12 (27/11/2026): le risposte ora sono più lunghe e la memoria lunga non serve a trovare una lezione.
const MAX_STORICO = 6;
// Sotto questo numero di argomenti la mappa non è ancora pronta: si usa il catalogo intero di prima.
const MIN_ARGOMENTI_MAPPA = 10;

/** Lavoro dopo la risposta (il riassunto della scheda): su Supabase la funzione resta viva finché finisce. */
function inSottofondo(lavoro: () => Promise<void>): void {
  const p = lavoro().catch((err) => logError("aura-coach:sottofondo", err, {}, { silent: true }));
  const er = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
  if (er) er.waitUntil(p);
}

async function contesto(admin: SupabaseClient, clienteId: string, escludiAuraId: string | null, conStorico: boolean) {
  const storicoQ = conStorico
    ? admin
      .from("coach_messaggi")
      .select("ruolo, contenuto")
      .eq("cliente_id", clienteId)
      .neq("id", escludiAuraId ?? "00000000-0000-0000-0000-000000000000")
      .eq("stato", "completato")
      .order("created_at", { ascending: false })
      .limit(MAX_STORICO)
    : Promise.resolve({ data: [] as Storico[] });
  const [scheda, conoscenza, lezioni, storico, nome, posizionamento, fondamenta] = await Promise.all([
    leggiMateriale(admin, clienteId).catch(() => null),
    admin.from("aura_conoscenza").select("titolo, contenuto").eq("ambito", "generale").eq("attivo", true).order("ordine"),
    admin.from("lezioni").select("id, corso, titolo, url, descrizione, keywords").eq("attiva", true).order("corso").order("ordine"),
    storicoQ,
    nomeCliente(admin, clienteId),
    bloccoPosizionamento(admin, clienteId),
    fondamentaPerCoach(admin, clienteId).catch(async (err) => {
      await logError("aura-coach:fondamenta", err, { cliente: clienteId }, { silent: true });
      return null;
    }),
  ]);
  if (lezioni.error) throw lezioni.error;
  const { testo: schedaTesto, daPreparare } = await schedaPerCoach(admin, clienteId, renderScheda(scheda));
  if (daPreparare) inSottofondo(daPreparare);
  // Le ricompense di livello non sono lezioni da guardare: il coach le conosce ma non le propone (_shared/lezioni.ts).
  const catalogo = (lezioni.data ?? []) as Lezione[];
  const blocchi = ((conoscenza.data ?? []) as Array<{ titolo: string; contenuto: string }>).map((b) => `## ${b.titolo}\n${b.contenuto}`);
  return {
    nome,
    scheda: schedaTesto,
    fondamenta,
    posizionamento,
    conoscenza: blocchi.join("\n\n"),
    lezioni: catalogo.filter((l) => !eRicompensa(l.corso)),
    ricompense: catalogo.filter((l) => eRicompensa(l.corso)),
    storico: ((storico.data ?? []) as Storico[]).reverse(),
  };
}

/**
 * Per le live tra le pertinenti pubblicate dal gestionale (`skool_video`, stesso url
 * della lezione): i capitoli con quello che Wesley dice davvero. Così il coach vede
 * se un capitolo è un tutorial o solo un accenno (26/11/2026). Se fallisce, si va avanti senza.
 */
async function testiCapitoli(admin: SupabaseClient, pertinenti: Lezione[]): Promise<Map<string, TestoCapitolo[]>> {
  const mappa = new Map<string, TestoCapitolo[]>();
  const urls = pertinenti.filter(eLive).map((l) => l.url).filter((u): u is string => !!u).slice(0, 3);
  if (urls.length === 0) return mappa;
  const { data: video, error } = await admin.from("skool_video").select("id, skool_url").in("skool_url", urls);
  if (error || !video?.length) return mappa;
  const perVideo = new Map((video as Array<{ id: string; skool_url: string }>).map((v) => [v.id, v.skool_url]));
  const { data: capitoli, error: e2 } = await admin
    .from("skool_video_capitoli")
    .select("video_id, inizio_sec, titolo, testo")
    .in("video_id", [...perVideo.keys()])
    .order("ordine");
  if (e2) return mappa;
  for (const c of (capitoli ?? []) as Array<{ video_id: string; inizio_sec: number; titolo: string; testo: string | null }>) {
    const url = perVideo.get(c.video_id);
    if (!url || !c.testo) continue;
    mappa.set(url, [...(mappa.get(url) ?? []), { inizio_sec: c.inizio_sec, titolo: c.titolo, testo: c.testo }]);
  }
  return mappa;
}

export interface OpzioniRisposta {
  clienteId: string;
  messaggio: string;
  /** La riga di Aura che si sta scrivendo (fuori dallo storico). */
  escludiAuraId?: string | null;
  /** false per il test fisso: ogni domanda da sola, senza la chat vera del cliente. */
  conStorico?: boolean;
  tag?: string;
}

export interface RispostaCoach {
  risposta: string;
  scelte: Scelta[];
  /** Il materiale di Wesley non copriva il dubbio (marcatore <scoperta/>). */
  scoperta: boolean;
  catalogo: Map<string, Lezione>;
}

/** null se il modello non risponde. */
export async function rispondiCoach(admin: SupabaseClient, o: OpzioniRisposta): Promise<RispostaCoach | null> {
  const tag = o.tag ?? "aura-coach";
  const dati = await contesto(admin, o.clienteId, o.escludiAuraId ?? null, o.conStorico !== false);
  const pertinenti = lezioniPertinenti(dati.lezioni, o.messaggio);
  const argomenti = await leggiArgomenti(admin).catch(() => []);
  // La mappa si usa solo quando copre almeno il 90% delle lezioni: a metà passata il coach
  // non troverebbe le lezioni non ancora lette.
  const { count: lette } = await admin.from("lezioni_indice").select("lezione_id", { count: "exact", head: true }).eq("stato", "fatto");
  const mappaPronta = argomenti.length >= MIN_ARGOMENTI_MAPPA && (lette ?? 0) >= dati.lezioni.length * 0.9;
  let daMappa: string | null = null;
  let testi = new Map<string, TestoCapitolo[]>();
  if (mappaPronta) {
    // 1. Il modello piccolo sceglie gli argomenti dall'elenco (poche centinaia di token).
    const scelta = await streamAnthropicText({ system: SYSTEM_SCEGLI, user: promptScegli(argomenti, dati.storico, o.messaggio), maxTokens: 60, model: MODELLO_SCEGLI, tag: `${tag}-argomenti`, utente: o.clienteId, timeoutMs: 20_000 }).catch(() => null);
    const scelti = estraiScelti(scelta, argomenti);
    // 2. La mappa dà le lezioni; 3. il coach legge solo quelle.
    const voci = await vociPerArgomenti(admin, scelti.map((a) => a.id)).catch(() => []);
    const perId = new Map(dati.lezioni.map((l) => [l.id, l]));
    daMappa = bloccoMappa(scelti, candidate(scelti, voci, perId, pertinenti));
  } else {
    testi = await testiCapitoli(admin, pertinenti).catch(() => new Map<string, TestoCapitolo[]>());
  }
  const testo = await streamAnthropicText({ system: SYSTEM, user: costruisciPrompt({ ...dati, pertinenti, testiCapitoli: testi, daMappa, messaggio: o.messaggio }), maxTokens: 1200, tag, utente: o.clienteId });
  if (!testo) return null;
  const catalogo = new Map(dati.lezioni.map((l) => [l.id, l]));
  const { risposta, scelte, scoperta } = estraiRisposta(testo, catalogo);
  return { risposta: risposta || testo.replace(/<scoperta\s*\/?>/gi, "").trim(), scelte, scoperta, catalogo };
}
