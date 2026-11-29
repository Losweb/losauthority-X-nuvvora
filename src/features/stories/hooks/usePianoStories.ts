import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { pulisciPiano, type PianoStories } from "@stories-forma/forma";
import { supabase } from "@/integrations/supabase/client";
import { erroreMutation, invocaEdge } from "@/shared/utils/invocaEdge";

export interface RigaPiano {
  id: string;
  cliente_id: string;
  contenuto: PianoStories;
  stato: "in_corso" | "pronto" | "errore";
  errore: string | null;
  richiesta: string | null;
  created_at: string;
  updated_at: string;
}

export const chiavePiani = (clienteId: string) => ["stories", "piani", clienteId] as const;

/** I piani del cliente, il più recente per primo. Mentre Aura scrive si ricarica ogni 3 s. */
export function usePianiStories(clienteId: string | undefined) {
  return useQuery({
    queryKey: chiavePiani(clienteId ?? ""),
    enabled: !!clienteId,
    refetchInterval: (q) => ((q.state.data as RigaPiano[] | undefined)?.some((p) => p.stato === "in_corso") ? 3000 : false),
    queryFn: async (): Promise<RigaPiano[]> => {
      const { data, error } = await supabase
        .from("piano_stories")
        .select("id, cliente_id, contenuto, stato, errore, richiesta, created_at, updated_at")
        .eq("cliente_id", clienteId ?? "")
        .order("created_at", { ascending: false })
        .limit(12);
      if (error) throw error;
      // Il contenuto si ripulisce anche in lettura: i piani scritti prima di una correzione della forma restano in ordine.
      return ((data ?? []) as unknown as RigaPiano[]).map((r) => ({ ...r, contenuto: pulisciPiano(r.contenuto) }));
    },
  });
}

function useInvalida() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: ["stories", "piani"] });
}

/** Una domanda di inizio scritta da Aura, con una risposta d'esempio. */
export interface DomandaPiano {
  domanda: string;
  esempio: string;
}
/** La risposta del cliente a una domanda di inizio. */
export interface RispostaPiano {
  domanda: string;
  risposta: string;
}

/** Aura prepara le domande di inizio (3-4) guardando cosa le manca per scrivere il piano. Non si salvano. */
export function useDomandePiano() {
  return useMutation({
    mutationFn: async () => (await invocaEdge<{ domande: DomandaPiano[] }>("aura-stories", { azione: "domande" })).domande,
    onError: erroreMutation("Aura non è riuscita a preparare le domande"),
  });
}

/** Aura scrive un piano nuovo (una settimana) con le risposte alle domande di inizio (tutte facoltative). */
export function useCreaPiano() {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async (risposte: RispostaPiano[]) => invocaEdge<{ piano_id: string }>("aura-stories", { azione: "crea", risposte }),
    onSettled: invalida,
    onError: erroreMutation("Aura non è riuscita a scrivere il piano"),
  });
}

/** Aura riscrive un piano con la richiesta del cliente («meno video parlati», «il giovedì parla del prezzo»…). */
export function useCambiaPiano() {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async (m: { pianoId: string; richiesta: string }) => invocaEdge<Record<string, never>>("aura-stories", { azione: "cambia", piano_id: m.pianoId, richiesta: m.richiesta }),
    onSettled: invalida,
    onError: erroreMutation("Modifica non riuscita"),
  });
}

/** Cancella un piano. */
export function useEliminaPiano() {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("piano_stories").delete().eq("id", id);
      if (error) throw error;
    },
    onSettled: invalida,
    onError: erroreMutation("Non è stato possibile eliminare il piano"),
  });
}
