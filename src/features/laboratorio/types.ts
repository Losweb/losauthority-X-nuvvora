import type { Tables } from "@/integrations/supabase/types";
import { leggiCurva, retentionA, type PuntoCurva } from "@laboratorio-forma/curva";
import { pulisciAnalisi, type AnalisiVideo } from "@laboratorio-forma/analisi";

export type RigaLaboratorio = Tables<"laboratorio_video">;
export type LogicaLaboratorio = Tables<"laboratorio_logica">;

export const ESITI = ["ha_funzionato", "da_migliorare"] as const;
export type EsitoVideo = (typeof ESITI)[number];
export const ETICHETTA_ESITO: Record<EsitoVideo, string> = { ha_funzionato: "Ha funzionato", da_migliorare: "Da migliorare" };

export const PIATTAFORME = ["instagram", "tiktok", "youtube", "altro"] as const;
export type PiattaformaVideo = (typeof PIATTAFORME)[number];
export const ETICHETTA_PIATTAFORMA: Record<PiattaformaVideo, string> = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube Shorts", altro: "Altro" };

export type StatoVideo = "bozza" | "in_corso" | "pronta" | "errore";

export const BUCKET_LABORATORIO = "laboratorio-video";
/** Il laboratorio è per i video brevi: oltre 10 minuti non si analizza (audio e fotogrammi restano piccoli). */
export const MAX_DURATA_LABORATORIO = 600;
/** Asse del grafico quando la durata del file non si legge. */
export const DURATA_PREDEFINITA = 60;
/** Una riga `in_corso` da più di tanto è ferma: si può riprovare (come in aura-laboratorio). */
export const FERMA_DOPO_MS = 10 * 60_000;

/** Il video come lo usa la pagina: la riga più curva e analisi già lette. */
export interface VideoLaboratorio {
  id: string;
  titolo: string;
  esito: EsitoVideo;
  piattaforma: PiattaformaVideo;
  durata: number;
  visualizzazioni: number | null;
  curva: PuntoCurva[];
  stato: StatoVideo;
  analisi: AnalisiVideo | null;
  errore: string | null;
  /** Il primo foglio dei fotogrammi nel bucket: la copertina si ritaglia da lì (null se non ci sono fogli). */
  copertina: string | null;
  creato: string;
  aggiornato: string;
}

const eEsito = (v: string): v is EsitoVideo => (ESITI as readonly string[]).includes(v);
const ePiattaforma = (v: string): v is PiattaformaVideo => (PIATTAFORME as readonly string[]).includes(v);
const eStato = (v: string): v is StatoVideo => ["bozza", "in_corso", "pronta", "errore"].includes(v);

export function daRiga(r: RigaLaboratorio): VideoLaboratorio {
  return {
    id: r.id,
    titolo: r.titolo,
    esito: eEsito(r.esito) ? r.esito : "da_migliorare",
    piattaforma: ePiattaforma(r.piattaforma) ? r.piattaforma : "altro",
    durata: Number(r.durata_s),
    visualizzazioni: r.visualizzazioni,
    curva: leggiCurva(r.curva),
    stato: eStato(r.stato) ? r.stato : "bozza",
    analisi: r.analisi ? pulisciAnalisi(r.analisi) : null,
    errore: r.errore,
    copertina: r.fogli.find((f) => /foglio-000\.jpg$/.test(f)) ?? r.fogli[0] ?? null,
    creato: r.created_at,
    aggiornato: r.updated_at,
  };
}

/** «In corso» da troppo tempo: la funzione si è fermata. */
export const eFermo = (v: VideoLaboratorio) => v.stato === "in_corso" && Date.now() - new Date(v.aggiornato).getTime() > FERMA_DOPO_MS;

/** «1:46» */
export function durataBreve(s: number): string {
  const tot = Math.round(s);
  return `${Math.floor(tot / 60)}:${String(tot % 60).padStart(2, "0")}`;
}

/** «71%» */
export const percento = (curva: PuntoCurva[], t: number) => `${Math.round(retentionA(curva, t))}%`;
