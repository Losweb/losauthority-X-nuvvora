import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/integrations/supabase/types";

/**
 * Pezzi comuni agli strumenti del server MCP (Workflow e Storie): il contesto della chiamata,
 * gli errori pensati per Claude, la scelta del cliente per gli account del team.
 */

export type Db = SupabaseClient<Database>;

export interface Contesto {
  db: Db;
  /** Chi è collegato: va in `contenuti.creato_da`. */
  utenteId: string;
  /** Account cliente: il suo id (= `contenuti.cliente_id`). null = account del team, il cliente si sceglie a ogni chiamata. */
  clienteFisso: string | null;
  /** Origine del sito, per i link nelle risposte. */
  sito: string;
}

/** Il cliente su cui lavora una chiamata. */
interface ClienteScelto {
  id: string;
  nome: string | null;
}

/** Risultato di uno strumento: testo per Claude e, se c'è, il dato strutturato. */
export interface EsitoStrumento {
  testo: string;
  dati?: Record<string, unknown>;
  errore?: boolean;
}

/** Errore pensato per Claude: il messaggio arriva com'è nella risposta. */
export class ErroreStrumento extends Error {}

export const DATA = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data nel formato AAAA-MM-GG");

export const ID = z.string().uuid("Id non valido");

/** Solo per gli account del team (gli account cliente non lo vedono nemmeno nello schema). */
export const CLIENTE = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .describe("Solo account del team: il cliente su cui lavorare (nome, email o id; vedi `elenca_clienti`).");

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Testo sicuro dentro un filtro `ilike` / `or` di PostgREST. */
export function perFiltro(testo: string): string {
  return testo.replace(/[%_\\,()*]/g, " ").trim();
}

/**
 * Su quale cliente lavora la chiamata. Account cliente: sempre il suo. Account del team: quello indicato
 * in `cliente` (id, email o nome; con più omonimi chiede di scegliere).
 */
export async function clientePer(ctx: Contesto, valore: string | undefined): Promise<ClienteScelto> {
  if (ctx.clienteFisso) return { id: ctx.clienteFisso, nome: null };
  if (!valore) {
    throw new ErroreStrumento("Con un account del team serve il cliente: passa `cliente` (nome, email o id). Per trovarlo usa `elenca_clienti`.");
  }
  const cercato = valore.trim();
  let q = ctx.db.from("user_roles").select("id, nombre, email").eq("rol", "cliente");
  if (UUID.test(cercato)) q = q.eq("id", cercato);
  else if (cercato.includes("@")) q = q.ilike("email", cercato.replace(/[%_\\]/g, (c) => `\\${c}`));
  else q = q.ilike("nombre", `%${perFiltro(cercato)}%`);
  const { data, error } = await q.order("nombre").limit(20);
  if (error) throw error;
  const trovati = data ?? [];
  const esatto = trovati.filter((c) => (c.nombre ?? "").toLowerCase() === cercato.toLowerCase());
  const scelti = esatto.length === 1 ? esatto : trovati;
  if (scelti.length === 0) throw new ErroreStrumento(`Nessun cliente trovato con «${cercato}». Usa \`elenca_clienti\` per vedere i nomi.`);
  if (scelti.length > 1) {
    throw new ErroreStrumento(
      `Più clienti corrispondono a «${cercato}»: ${scelti.map((c) => `${c.nombre ?? "senza nome"} (${c.email}, id ${c.id})`).join("; ")}. Indica l'id o l'email.`,
    );
  }
  return { id: scelti[0].id, nome: scelti[0].nombre };
}

export interface Strumento<S extends z.ZodType> {
  nome: string;
  titolo: string;
  descrizione: string;
  schema: S;
  soloLettura: boolean;
  /** Solo per gli account del team: non compare agli account cliente. */
  soloTeam?: boolean;
  esegui: (input: z.infer<S>, ctx: Contesto) => Promise<EsitoStrumento>;
}

export function strumento<S extends z.ZodType>(s: Strumento<S>): Strumento<S> {
  return s;
}
