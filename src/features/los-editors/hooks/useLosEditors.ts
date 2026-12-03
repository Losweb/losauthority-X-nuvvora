import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth";
import { chiaviClaude } from "@/features/claude/hooks/useCollegamentoClaude";
import { logDev } from "@/shared/utils/errors";
import { LOS_EDITORS_CLIENT_ID } from "../testi";

/**
 * Solo in sviluppo, senza login: `/dev/los-editors?simulazione=1` (aperta, da collegare), `&collegato=1`
 * (collegata, con due lavori finti), `&chiuso=1` (col lucchetto). In produzione è sempre null.
 */
export function useSimulazioneLos(): { chiuso: boolean; collegato: boolean } | null {
  const [params] = useSearchParams();
  if (!import.meta.env.DEV || !params.has("simulazione")) return null;
  return { chiuso: params.has("chiuso"), collegato: params.has("collegato") };
}

const PIANI_FINTI: PianoLos[] = [
  { id: "1", stile: "carosello", progetto: "3-errori-nei-reel", stato: "pronto", created_at: "2026-12-03T10:00:00Z" },
  { id: "2", stile: "carosello", progetto: "prova-beta", stato: "errore", created_at: "2026-12-02T18:30:00Z" },
];

/**
 * Los-editors è aperto per questo utente? Oggi solo «Wesley ME» (come il Laboratorio video). UN SOLO INTERRUTTORE
 * nel database: `private.los_editors_aperto(cliente)` (migrazione 20261203000129), letto qui con
 * `public.los_editors_aperto()` e usato anche dalla funzione `los-editors`. Per aprirlo basta cambiare la funzione SQL.
 */
export function useLosEditorsAperto(): { aperto: boolean; caricamento: boolean } {
  const { utente } = useAuth();
  const sim = useSimulazioneLos();
  const query = useQuery({
    queryKey: ["los-editors", "aperto", utente?.id ?? ""],
    enabled: !sim && utente?.rol === "cliente",
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase.rpc("los_editors_aperto");
      if (error) {
        logDev(error);
        return false;
      }
      return data === true;
    },
  });
  if (sim) return { aperto: !sim.chiuso, caricamento: false };
  return { aperto: query.data === true, caricamento: query.isLoading };
}

/**
 * Il collegamento della CLI `los` (il consenso dato all'app fissa), o null. Stessa chiave della pagina «Collega
 * Claude»: la cache è una. Finché non c'è, la pagina ricontrolla ogni 4 secondi, così diventa «Collegato» da sola
 * appena l'utente preme «Consenti» nell'altra scheda.
 */
export function useCollegamentoLosEditors(attivo: boolean) {
  const sim = useSimulazioneLos();
  return useQuery({
    queryKey: sim ? ["los-editors", "simulazione", sim.collegato] : chiaviClaude.collegamenti,
    enabled: attivo,
    queryFn: async () => {
      if (sim) return sim.collegato ? [{ client: { id: LOS_EDITORS_CLIENT_ID, name: "Los-editors", uri: "", logo_uri: "" }, scopes: [], granted_at: "2026-12-03T09:00:00Z" }] : [];
      const { data, error } = await supabase.auth.oauth.listGrants();
      if (error) throw error;
      return data ?? [];
    },
    refetchInterval: (q) => (q.state.data?.some((g) => g.client.id === LOS_EDITORS_CLIENT_ID) ? false : 4000),
    select: (lista) => lista.find((g) => g.client.id === LOS_EDITORS_CLIENT_ID) ?? null,
  });
}

export interface PianoLos {
  id: string;
  stile: string;
  progetto: string;
  stato: string;
  created_at: string;
}

/** Gli ultimi piani chiesti dal Claude del cliente (RLS: solo i suoi). */
export function usePianiLosEditors(clienteId: string | undefined) {
  const sim = useSimulazioneLos();
  return useQuery({
    queryKey: ["los-editors", "piani", sim ? "simulazione" : (clienteId ?? "")],
    enabled: Boolean(sim || clienteId),
    queryFn: async (): Promise<PianoLos[]> => {
      if (sim) return PIANI_FINTI;
      const { data, error } = await supabase
        .from("los_piani")
        .select("id, stile, progetto, stato, created_at")
        .eq("cliente_id", clienteId!)
        .order("created_at", { ascending: false })
        .limit(8);
      if (error) throw error;
      return data ?? [];
    },
  });
}
