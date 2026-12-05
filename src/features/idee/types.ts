import type { Tables } from "@/integrations/supabase/types";

export type Sessione = Tables<"idee_sessioni">;
export type Messaggio = Tables<"idee_messaggi">;
export type Idea = Tables<"idee">;
/** «Cosa Aura ha imparato di te» (05/12/2026): una nota sulla voce o sulla visione del cliente. */
export type NotaVoce = Tables<"voce_cliente">;
export type TipoNotaVoce = "voce" | "visione";
export const ETICHETTA_TIPO_NOTA: Record<TipoNotaVoce, string> = { voce: "Come parli", visione: "Come la pensi" };
export const eTipoNotaVoce = (v: string): v is TipoNotaVoce => v === "voce" || v === "visione";
/** Lunghezza massima di una nota (come nel DB). */
export const MAX_NOTA_VOCE = 400;

/**
 * Le idee di una conversazione come le vede la pagina: le card (senza le versioni precedenti, numerate come le
 * vede Aura: «Idea 3») e, per ognuna, le versioni di prima dalla più recente.
 */
export interface IdeeConversazione {
  correnti: Idea[];
  numero: Map<string, number>;
  versioni: Map<string, Idea[]>;
}
export function ordinaIdee(idee: Idea[]): IdeeConversazione {
  const correnti = idee.filter((i) => !i.versione_di);
  const numero = new Map([...correnti].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((i, n) => [i.id, n + 1] as const));
  const versioni = new Map<string, Idea[]>();
  for (const v of idee) {
    if (!v.versione_di) continue;
    versioni.set(v.versione_di, [...(versioni.get(v.versione_di) ?? []), v]);
  }
  for (const lista of versioni.values()) lista.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return { correnti, numero, versioni };
}

/** Pagina "Stili": un format che Aura ha imparato dagli script del cliente e che riusa in Crea idee. */
export type Stile = Tables<"stili">;

/** `idee_messaggi.errore` quando il cliente ferma Aura con il tasto stop (lo scrive aura-idee). */
export const ERRORE_FERMATA = "Fermata";

/**
 * Aura sta ancora lavorando su questa riga? Dal 03/12/2026 una risposta si fa in due giri e la riga resta
 * «in_corso» anche dopo la prima chiamata: se la funzione muore a metà, senza questo limite la conversazione
 * resterebbe bloccata per sempre. Oltre 6 minuti dall'ultimo aggiornamento la riga si considera ferma e
 * la chat mostra «Riprova».
 */
const MAX_ATTESA_AURA_MS = 6 * 60_000;
export function auraLavora(m: Pick<Messaggio, "stato" | "updated_at">): boolean {
  return m.stato === "in_corso" && Date.now() - new Date(m.updated_at ?? 0).getTime() < MAX_ATTESA_AURA_MS;
}

export type StatoIdea = "proposta" | "salvata" | "usata" | "scartata";

export const ETICHETTA_STATO_IDEA: Record<StatoIdea, string> = {
  proposta: "Proposta",
  salvata: "Salvata",
  usata: "Nel Workflow",
  scartata: "Scartata",
};

export function eStatoIdea(v: string): v is StatoIdea {
  return v === "proposta" || v === "salvata" || v === "usata" || v === "scartata";
}

export type StatoStile = "in_corso" | "pronta" | "errore";

export function eStatoStile(v: string): v is StatoStile {
  return v === "in_corso" || v === "pronta" || v === "errore";
}

/** Massimo di script che si possono incollare per uno stile (stesso limite del DB). */
export const MAX_SCRIPT_STILE = 10;

/** Link alla pagina "Crea idee" con lo stile già agganciato al composer. */
export const linkCreaIdee = (stileId: string) => `/area/crea-idee?stile=${stileId}`;

/** Spunti per la schermata vuota: un clic li mette nel composer. */
export const SPUNTI = [
  "Un video che insegna una cosa pratica sul problema più grande dei miei clienti",
  "Un video di connessione: come lavoro e perché lo faccio così",
  "Un contenuto di vendita per la mia offerta principale, senza sembrare uno spot",
  "Proponimi una content series che posso ripetere ogni settimana",
] as const;
