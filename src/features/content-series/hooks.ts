import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { pulisciSeries, type ContentSeries, type Disponibilita, type SchedaSerie } from "@serie-forma/forma";
import { supabase } from "@/integrations/supabase/client";
import { erroreMutation, invocaEdge } from "@/shared/utils/invocaEdge";

export interface RigaSeries {
  id: string;
  contenuto: ContentSeries;
  stato: "in_corso" | "pronto" | "errore";
  errore: string | null;
  richiesta: string | null;
  created_at: string;
  updated_at: string;
}

export const chiaveSeries = (clienteId: string) => ["content-series", clienteId] as const;

const FERMA_DOPO_MS = 5 * 60_000;
/** Un gruppo «in corso» da più di 5 minuti è caduto (la funzione lo chiude alla chiamata dopo). */
export const eFermo = (r: { stato: string; updated_at: string }) => r.stato === "in_corso" && Date.now() - new Date(r.updated_at).getTime() > FERMA_DOPO_MS;

/** I gruppi di serie del cliente, il più recente per primo. Mentre Aura scrive si ricarica ogni 4 s. */
export function useContentSeries(clienteId: string | undefined) {
  return useQuery({
    queryKey: chiaveSeries(clienteId ?? ""),
    enabled: !!clienteId,
    refetchInterval: (q) => ((q.state.data as RigaSeries[] | undefined)?.some((r) => r.stato === "in_corso" && !eFermo(r)) ? 4000 : false),
    queryFn: async (): Promise<RigaSeries[]> => {
      const { data, error } = await supabase
        .from("content_series")
        .select("id, contenuto, stato, errore, richiesta, created_at, updated_at")
        .eq("cliente_id", clienteId ?? "")
        .order("created_at", { ascending: false })
        .limit(8);
      if (error) throw error;
      return (data ?? []).map((r) => ({ ...r, stato: r.stato as RigaSeries["stato"], contenuto: pulisciSeries(r.contenuto) }));
    },
  });
}

function useInvalida() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: ["content-series"] });
}

/** Aura scrive un gruppo nuovo di serie (in sottofondo: la riga nasce «in corso»). */
export function useCreaSeries() {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async (m: { richiesta: string; disponibilita: Disponibilita }) => invocaEdge<{ gruppo_id: string }>("aura-serie", { azione: "crea", richiesta: m.richiesta, disponibilita: m.disponibilita }),
    onSettled: invalida,
    onError: erroreMutation("Aura non è riuscita a iniziare le serie"),
  });
}

/** Aura scrive la scheda completa di una serie (circa un minuto). */
export function useSchedaSerie() {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async (m: { gruppoId: string; serieId: string; richiesta?: string }) =>
      (await invocaEdge<{ scheda: SchedaSerie }>("aura-serie", { azione: "scheda", gruppo_id: m.gruppoId, serie_id: m.serieId, richiesta: m.richiesta })).scheda,
    onSettled: invalida,
    onError: erroreMutation("Aura non è riuscita a scrivere la scheda"),
  });
}

/** La serie diventa uno Stile (pagina Stili): poi in Idea Script si scrivono le puntate con «/». */
export function useSerieInStile() {
  const invalida = useInvalida();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (m: { gruppoId: string; serieId: string }) => (await invocaEdge<{ stile_id: string }>("aura-serie", { azione: "stile", gruppo_id: m.gruppoId, serie_id: m.serieId })).stile_id,
    onSettled: () => {
      invalida();
      // Gli stili stanno sotto la chiave «idee» (features/idee/hooks/useStili.ts).
      void queryClient.invalidateQueries({ queryKey: ["idee"] });
    },
    onError: erroreMutation("Non è stato possibile creare lo stile"),
  });
}

export function useEliminaSeries() {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("content_series").delete().eq("id", id);
      if (error) throw error;
    },
    onSettled: invalida,
    onError: erroreMutation("Non è stato possibile eliminare le serie"),
  });
}
