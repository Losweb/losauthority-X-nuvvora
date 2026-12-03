/**
 * La banca del metodo del cliente (03/12/2026, Wesley: «l'utente potrebbe chattare o passare un PDF o
 * documento con tutte queste informazioni, così si crea la sua banca dati»). Una riga di `metodo_pezzi` =
 * un fatto vero su come lavora, con le sue parole. La riempiono `aura-metodo` (intervista «Spiegami come
 * lavori» e documenti), `aura-idee` (quello che il cliente racconta mentre chiede un video) e il cliente a
 * mano. La leggono gli agenti che scrivono i suoi contenuti: è la sostanza degli script.
 * Qui: i tipi, la lettura, il blocco per i prompt e il salvataggio dei pezzi che Aura scrive tra i tag.
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

export const TIPI_PEZZO = ["passo", "regola", "errore", "caso", "numero", "frase", "strumento", "limite"] as const;
export type TipoPezzo = (typeof TIPI_PEZZO)[number];
export type OriginePezzo = "chat" | "documento" | "idee";

/** Titoli delle sezioni nei prompt (nell'ordine in cui servono a chi scrive). */
const TITOLI: Record<TipoPezzo, string> = {
  passo: "I PASSI DEL SUO METODO",
  regola: "LE SUE REGOLE (cosa fa fare, cosa vieta, e perché)",
  errore: "GLI ERRORI CHE VEDE FARE",
  caso: "CASI DEI SUOI CLIENTI",
  numero: "NUMERI E TEMPI",
  frase: "FRASI CHE DICE O CHE GLI DICONO",
  strumento: "STRUMENTI CHE USA",
  limite: "COSA NON FA (i suoi limiti)",
};

/** Cosa va in ogni tipo: lo stesso testo per l'intervista, i documenti e Crea idee. */
export const GUIDA_TIPI = `- passo: una cosa che fa fare o che fa lui, nell'ordine del suo metodo, con il perché.
- regola: una cosa che dice sempre di fare, o che vieta, con il motivo.
- errore: uno sbaglio che vede fare alle persone prima che arrivino da lui (o durante).
- caso: la storia di un cliente vero: da dove partiva, cosa ha fatto, cosa è cambiato.
- numero: tempi, quantità, risultati, prezzi: tutto quello che si conta.
- frase: una frase che ripete spesso, o che gli dicono i clienti, parola per parola.
- strumento: una cosa che usa (un diario, un foglio, un test, un attrezzo) e a cosa gli serve.
- limite: cosa non fa, e quando manda da un altro professionista.`;

export interface Pezzo {
  id: string;
  tipo: TipoPezzo;
  testo: string;
}

export interface PezzoNuovo {
  tipo: TipoPezzo;
  testo: string;
  /** id di un pezzo già in banca che questo corregge o completa. */
  sostituisce: string | null;
}

const MAX_PEZZI = 400;
const eTipo = (v: string): v is TipoPezzo => (TIPI_PEZZO as readonly string[]).includes(v);
const normalizza = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export async function leggiBanca(admin: SupabaseClient, clienteId: string): Promise<Pezzo[]> {
  const { data } = await admin.from("metodo_pezzi").select("id, tipo, testo").eq("cliente_id", clienteId).order("created_at").limit(MAX_PEZZI);
  return ((data ?? []) as Array<{ id: string; tipo: string; testo: string }>).filter((p): p is Pezzo => eTipo(p.tipo));
}

/**
 * Il blocco `=== IL METODO DEL CLIENTE ===` per i prompt, null se la banca è vuota. Con `conId` ogni
 * pezzo porta il suo id (serve ad Aura per correggerlo con `sostituisce`). `max` = caratteri in tutto.
 */
export function renderBanca(pezzi: Pezzo[], conId = false, max = 14000): string | null {
  if (pezzi.length === 0) return null;
  const sezioni = TIPI_PEZZO.flatMap((tipo) => {
    const suoi = pezzi.filter((p) => p.tipo === tipo);
    return suoi.length === 0 ? [] : [`${TITOLI[tipo]}\n${suoi.map((p) => `- ${conId ? `[${p.id}] ` : ""}${p.testo}`).join("\n")}`];
  });
  const testo = sezioni.join("\n\n");
  return `=== IL METODO DEL CLIENTE (la sua banca: fatti veri, detti da lui) ===\n${testo.length > max ? `${testo.slice(0, max)}…` : testo}`;
}

export async function bloccoMetodo(admin: SupabaseClient, clienteId: string): Promise<string | null> {
  return renderBanca(await leggiBanca(admin, clienteId));
}

/**
 * Separa la parte parlata dal blocco dei pezzi (`<pezzi>` nell'intervista e nei documenti, `<metodo>` in
 * Crea idee). Il blocco può non essere chiuso (risposta tagliata): si leggono i pezzi interi che ci sono.
 */
export function estraiPezzi(grezzo: string, blocco: "pezzi" | "metodo" = "pezzi"): { testo: string; pezzi: PezzoNuovo[] } {
  const apre = grezzo.indexOf(`<${blocco}>`);
  if (apre === -1) return { testo: grezzo.trim(), pezzi: [] };
  const chiude = grezzo.indexOf(`</${blocco}>`, apre);
  const dentro = chiude === -1 ? grezzo.slice(apre) : grezzo.slice(apre, chiude);
  const testo = (grezzo.slice(0, apre) + (chiude === -1 ? "" : grezzo.slice(chiude + blocco.length + 3))).trim();
  const pezzi: PezzoNuovo[] = [];
  for (const m of dentro.matchAll(/<pezzo\s+([^>]*)>([\s\S]*?)<\/pezzo>/g)) {
    const tipo = m[1].match(/tipo="([a-z]+)"/)?.[1] ?? "";
    const sostituisce = m[1].match(/sostituisce="([0-9a-f-]{36})"/)?.[1] ?? null;
    const t = m[2].replace(/\s+/g, " ").trim().slice(0, 1200);
    if (eTipo(tipo) && t.length >= 3) pezzi.push({ tipo, testo: t, sostituisce });
  }
  return { testo, pezzi };
}

/**
 * Salva i pezzi nella banca: quelli con `sostituisce` aggiornano il pezzo indicato (se è del cliente),
 * gli altri si aggiungono se non c'è già un pezzo con lo stesso testo. Ritorna quanti ne ha scritti.
 */
export async function salvaPezzi(admin: SupabaseClient, clienteId: string, nuovi: PezzoNuovo[], origine: OriginePezzo, documentoId: string | null = null): Promise<number> {
  if (nuovi.length === 0) return 0;
  const banca = await leggiBanca(admin, clienteId);
  const visti = new Set(banca.map((p) => normalizza(p.testo)));
  const ids = new Set(banca.map((p) => p.id));
  let scritti = 0;
  const daInserire: Array<Record<string, unknown>> = [];
  for (const n of nuovi) {
    if (n.sostituisce && ids.has(n.sostituisce)) {
      const { error } = await admin.from("metodo_pezzi").update({ tipo: n.tipo, testo: n.testo }).eq("id", n.sostituisce).eq("cliente_id", clienteId);
      if (!error) scritti++;
      continue;
    }
    const chiave = normalizza(n.testo);
    if (visti.has(chiave) || banca.length + daInserire.length >= MAX_PEZZI) continue;
    visti.add(chiave);
    // Un millisecondo tra uno e l'altro: la banca si legge in ordine di created_at, cioè nell'ordine in cui li ha detti.
    daInserire.push({ cliente_id: clienteId, tipo: n.tipo, testo: n.testo, origine, documento_id: documentoId, created_at: new Date(Date.now() + daInserire.length).toISOString() });
  }
  if (daInserire.length > 0) {
    const { error } = await admin.from("metodo_pezzi").insert(daInserire);
    if (!error) scritti += daInserire.length;
  }
  return scritti;
}
