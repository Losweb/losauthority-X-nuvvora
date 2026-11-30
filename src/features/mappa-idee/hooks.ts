import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { pulisciMappa, type MappaIdee } from "@mappa-forma/forma";
import { supabase } from "@/integrations/supabase/client";
import { erroreMutation, invocaEdge } from "@/shared/utils/invocaEdge";

export interface RigaMappa {
  id: string;
  contenuto: MappaIdee;
  stato: "in_corso" | "pronto" | "errore";
  errore: string | null;
  richiesta: string | null;
  created_at: string;
  updated_at: string;
}

export const chiaveMappe = (clienteId: string) => ["mappa-idee", clienteId] as const;

/** Una mappa «in corso» da più di 5 minuti è caduta: la funzione la chiude alla chiamata dopo, la pagina la tratta già come errore. */
const FERMA_DOPO_MS = 5 * 60_000;
export const eFerma = (r: { stato: string; updated_at: string }) => r.stato === "in_corso" && Date.now() - new Date(r.updated_at).getTime() > FERMA_DOPO_MS;

/** Le mappe del cliente, la più recente per prima. Mentre Aura scrive si ricarica ogni 4 s. */
export function useMappe(clienteId: string | undefined) {
  return useQuery({
    queryKey: chiaveMappe(clienteId ?? ""),
    enabled: !!clienteId,
    refetchInterval: (q) => ((q.state.data as RigaMappa[] | undefined)?.some((m) => m.stato === "in_corso" && !eFerma(m)) ? 4000 : false),
    queryFn: async (): Promise<RigaMappa[]> => {
      const { data, error } = await supabase
        .from("mappa_idee")
        .select("id, contenuto, stato, errore, richiesta, created_at, updated_at")
        .eq("cliente_id", clienteId ?? "")
        .order("created_at", { ascending: false })
        .limit(8);
      if (error) throw error;
      return (data ?? []).map((r) => ({ ...r, stato: r.stato as RigaMappa["stato"], contenuto: pulisciMappa(r.contenuto) }));
    },
  });
}

function useInvalida() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: ["mappa-idee"] });
}

/** Aura scrive una mappa nuova (in sottofondo: la riga nasce «in corso»). */
export function useCreaMappa() {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async (richiesta: string) => invocaEdge<{ mappa_id: string }>("aura-mappa", { azione: "crea", richiesta }),
    onSettled: invalida,
    onError: erroreMutation("Aura non è riuscita a iniziare la mappa"),
  });
}

/** Aura riscrive una mappa con la richiesta del cliente. */
export function useCambiaMappa() {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async (m: { mappaId: string; richiesta: string }) => invocaEdge<{ mappa_id: string }>("aura-mappa", { azione: "cambia", mappa_id: m.mappaId, richiesta: m.richiesta }),
    onSettled: invalida,
    onError: erroreMutation("Modifica non riuscita"),
  });
}

export function useEliminaMappa() {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("mappa_idee").delete().eq("id", id);
      if (error) throw error;
    },
    onSettled: invalida,
    onError: erroreMutation("Non è stato possibile eliminare la mappa"),
  });
}
