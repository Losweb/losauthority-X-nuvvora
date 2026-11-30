/**
 * Quello che Aura legge del cliente per la Mappa di idee e le Content Series (30/11/2026), già in
 * testo per il prompt: onboarding, avatar (mappa + scheda principale), offerta, la sua voce (script
 * del Calendario), posizionamento e i fatti veri. Riusa i pezzi di Crea idee e del Piano Stories.
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { leggiMateriale, nomeCliente, renderScheda } from "./materiale.ts";
import { bloccoPosizionamento } from "./posizionamento/blocco.ts";
import { bloccoFondamenta } from "../aura-idee/fondamenta.ts";
import { fattiVeri } from "../aura-stories/dati.ts";

export interface FondamentaCliente {
  nome: string;
  onboarding: string;
  /** Avatar, voce e offerta (null se il cliente non ha ancora né avatar né offerta). */
  fondamenta: string | null;
  posizionamento: string | null;
  fatti: string;
}

export async function fondamentaCliente(admin: SupabaseClient, clienteId: string): Promise<FondamentaCliente> {
  const [materiale, nome, fondamenta, posizionamento, fatti] = await Promise.all([
    leggiMateriale(admin, clienteId).catch(() => null),
    nomeCliente(admin, clienteId),
    bloccoFondamenta(admin, clienteId).catch(() => null),
    bloccoPosizionamento(admin, clienteId).catch(() => null),
    fattiVeri(admin, clienteId).catch(() => "(nessun fatto marcato vero)"),
  ]);
  return { nome, onboarding: renderScheda(materiale), fondamenta, posizionamento, fatti };
}

/** Il materiale del cliente in un blocco solo (la parte «cliente» del prompt, uguale tra le chiamate). */
export function testoFondamenta(f: FondamentaCliente): string {
  return [
    `=== CLIENTE: ${f.nome} ===`,
    `=== ONBOARDING (le sue risposte) ===\n${f.onboarding || "(vuoto)"}`,
    f.fondamenta ?? "=== AVATAR E OFFERTA ===\n(non ancora fatti)",
    f.posizionamento ?? "",
    `=== FATTI VERI DEL CLIENTE (le uniche cose che puoi dare per vere) ===\n${f.fatti}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/**
 * Ripara gli errori tipici del JSON scritto dal modello: virgole prima di } o ], virgolette doppie
 * dentro un testo (una " che non apre né chiude una stringa si protegge con \").
 */
export function riparaJson(t: string): string {
  const senzaVirgole = t.replace(/,(\s*[}\]])/g, "$1");
  let fuori = "";
  let inStringa = false;
  for (let i = 0; i < senzaVirgole.length; i++) {
    const c = senzaVirgole[i];
    if (c === "\\" && inStringa) {
      fuori += c + (senzaVirgole[i + 1] ?? "");
      i++;
      continue;
    }
    if (c === '"') {
      if (!inStringa) {
        inStringa = true;
      } else {
        // Chiude la stringa solo se dopo viene , : } ] (o la fine): altrimenti è una virgoletta del testo.
        const dopo = senzaVirgole.slice(i + 1).match(/^\s*([,:}\]]|$)/);
        if (dopo) inStringa = false;
        else {
          fuori += '\\"';
          continue;
        }
      }
    } else if (inStringa && (c === "\n" || c === "\r")) {
      fuori += c === "\n" ? "\\n" : "";
      continue;
    }
    fuori += c;
  }
  return fuori;
}

/** Estrae il JSON dal blocco <dati> (o il primo oggetto della risposta). null se non si legge nemmeno riparato. */
export function estraiDati(testo: string | null): unknown {
  if (!testo) return null;
  const m = testo.match(/<dati>\s*([\s\S]*?)\s*(?:<\/dati>|$)/) ?? testo.match(/(\{[\s\S]*\})/);
  if (!m) return null;
  const grezzo = m[1].trim().replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(grezzo);
  } catch {
    try {
      return JSON.parse(riparaJson(grezzo));
    } catch {
      return null;
    }
  }
}

/** Lavoro dopo la risposta: su Supabase la funzione resta viva finché finisce (come aura-coach). */
export function inSottofondo(p: Promise<unknown>): void {
  const er = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
  if (er) er.waitUntil(p);
}
