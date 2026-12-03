import type { Tables } from "@/integrations/supabase/types";

export type PezzoMetodo = Tables<"metodo_pezzi">;
export type MessaggioMetodo = Tables<"metodo_messaggi">;
export type DocumentoMetodo = Tables<"metodo_documenti">;

/** I tipi di pezzo della banca, nell'ordine in cui si mostrano (gli stessi di `_shared/metodo/banca.ts`). */
export const TIPI_PEZZO = ["passo", "regola", "errore", "caso", "numero", "frase", "strumento", "limite"] as const;
export type TipoPezzo = (typeof TIPI_PEZZO)[number];

export const TIPO_PEZZO: Record<TipoPezzo, { titolo: string; breve: string; aiuto: string }> = {
  passo: { titolo: "I passi del tuo metodo", breve: "Passo", aiuto: "Cosa fai fare, in che ordine, e perché." },
  regola: { titolo: "Le tue regole", breve: "Regola", aiuto: "Cosa dici sempre di fare, o cosa vieti." },
  errore: { titolo: "Gli errori che vedi fare", breve: "Errore", aiuto: "Lo sbaglio che fanno quasi tutti prima di arrivare da te." },
  caso: { titolo: "Casi dei tuoi clienti", breve: "Caso", aiuto: "Da dove partiva, cosa ha fatto, cosa è cambiato." },
  numero: { titolo: "Numeri e tempi", breve: "Numero", aiuto: "Giorni, quantità, risultati: tutto quello che si conta." },
  frase: { titolo: "Frasi che dici o che ti dicono", breve: "Frase", aiuto: "Parola per parola." },
  strumento: { titolo: "Strumenti che usi", breve: "Strumento", aiuto: "Un diario, un foglio, un test, un attrezzo." },
  limite: { titolo: "Cosa non fai", breve: "Limite", aiuto: "Dove finisce il tuo lavoro e a chi mandi." },
};

export function eTipoPezzo(v: string): v is TipoPezzo {
  return (TIPI_PEZZO as readonly string[]).includes(v);
}

/** Da dove viene un pezzo, per la piccola etichetta accanto. */
export const ORIGINE_PEZZO: Record<string, string> = {
  chat: "detto ad Aura",
  documento: "da un documento",
  idee: "detto in Idea Script",
  cliente: "scritto da te",
};

export const LINK_COME_LAVORI = "/area/cervello/offerta/come-lavori";

/** Frasi di stato mentre Aura risponde nell'intervista. */
export const FASI_AURA_METODO = ["Aura legge la tua risposta", "Segna i pezzi nella tua banca", "Prepara la prossima domanda"] as const;

export const BUCKET_METODO = "metodo";
export const DIMENSIONE_MAX_DOCUMENTO = 15 * 1024 * 1024;
export const MAX_DOCUMENTI = 10;
