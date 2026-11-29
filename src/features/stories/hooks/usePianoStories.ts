import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { pulisciPiano, type MixPilastri, type PianoStories } from "@stories-forma/forma";
import { supabase } from "@/integrations/supabase/client";
import { erroreMutation, invocaEdge } from "@/shared/utils/invocaEdge";

export interface RigaPiano {
  id: string;
  cliente_id: string;
  contenuto: PianoStories;
  stato: "in_corso" | "pronto" | "errore";
  errore: string | null;
  richiesta: string | null;
  /** Il nome scelto dal cliente (29/11/2026); null = «Settimana del …». */
  nome: string | null;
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
        .select("id, cliente_id, contenuto, stato, errore, richiesta, nome, created_at, updated_at")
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
    mutationFn: async (m: { risposte: RispostaPiano[]; mix: MixPilastri }) => invocaEdge<{ piano_id: string }>("aura-stories", { azione: "crea", risposte: m.risposte, mix: m.mix }),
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

/** Rinomina un piano (solo il nome: il resto lo scrive Aura). Il nome cambia subito a schermo. */
export function useRinominaPiano(clienteId: string) {
  const queryClient = useQueryClient();
  const chiave = chiavePiani(clienteId);
  return useMutation({
    mutationFn: async (m: { id: string; nome: string | null }) => {
      const { error } = await supabase.from("piano_stories").update({ nome: m.nome }).eq("id", m.id);
      if (error) throw error;
    },
    onMutate: async (m) => {
      await queryClient.cancelQueries({ queryKey: chiave });
      const prima = queryClient.getQueryData<RigaPiano[]>(chiave);
      queryClient.setQueryData<RigaPiano[]>(chiave, (lista) => lista?.map((p) => (p.id === m.id ? { ...p, nome: m.nome } : p)));
      return { prima };
    },
    onError: (e, _m, contesto) => {
      if (contesto?.prima) queryClient.setQueryData(chiave, contesto.prima);
      erroreMutation("Nome non salvato")(e);
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: chiave }),
  });
}
