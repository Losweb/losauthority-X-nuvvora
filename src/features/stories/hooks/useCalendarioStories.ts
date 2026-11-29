import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PianoStories } from "@stories-forma/forma";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { erroreMutation } from "@/shared/utils/invocaEdge";
import { dataDelGiorno, type GiornoCalendarioStories, type StatoStoria } from "../calendario";

export const chiaveCalendarioStories = (clienteId: string) => ["stories", "calendario", clienteId] as const;

const COLONNE = "id, cliente_id, data, titolo, per, fine, reel, storie, dopo, stato, note, piano_id, giorno";

/** Le storie del cliente messe nel calendario, in ordine di data. */
export function useCalendarioStories(clienteId: string | undefined) {
  return useQuery({
    queryKey: chiaveCalendarioStories(clienteId ?? ""),
    enabled: !!clienteId,
    queryFn: async (): Promise<GiornoCalendarioStories[]> => {
      const { data, error } = await supabase.from("storie_calendario").select(COLONNE).eq("cliente_id", clienteId ?? "").order("data");
      if (error) throw error;
      return (data ?? []) as unknown as GiornoCalendarioStories[];
    },
  });
}

function useInvalida() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: ["stories", "calendario"] });
}

/** Cambia data, stato o note di un giorno del calendario. La data cambia subito a schermo (trascinamento). */
export function useAggiornaGiornoStories(clienteId: string) {
  const queryClient = useQueryClient();
  const chiave = chiaveCalendarioStories(clienteId);
  return useMutation({
    mutationFn: async (m: { id: string; data?: string; stato?: StatoStoria; note?: string | null }) => {
      const { id, ...campi } = m;
      const { error } = await supabase.from("storie_calendario").update(campi).eq("id", id);
      if (error) throw error;
    },
    onMutate: async (m) => {
      await queryClient.cancelQueries({ queryKey: chiave });
      const prima = queryClient.getQueryData<GiornoCalendarioStories[]>(chiave);
      const { id, ...campi } = m;
      queryClient.setQueryData<GiornoCalendarioStories[]>(chiave, (lista) => lista?.map((g) => (g.id === id ? { ...g, ...campi } : g)));
      return { prima };
    },
    onError: (e, _m, contesto) => {
      if (contesto?.prima) queryClient.setQueryData(chiave, contesto.prima);
      erroreMutation("Modifica non salvata")(e);
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: chiave }),
  });
}

/** Toglie un giorno dal calendario (il piano da cui viene resta). */
export function useEliminaGiornoStories() {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("storie_calendario").delete().eq("id", id);
      if (error) throw error;
    },
    onSettled: invalida,
    onError: erroreMutation("Non è stato possibile toglierlo dal calendario"),
  });
}

/**
 * Porta un piano nel calendario: un giorno del calendario per ogni giorno del piano, partendo
 * dal lunedì scelto. Riportare lo stesso piano aggiorna date e storie (vincolo piano + giorno),
 * senza toccare stato e note di quello che c'era già.
 */
export function usePortaPianoNelCalendario(clienteId: string) {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async (m: { pianoId: string; piano: PianoStories; lunedi: string }) => {
      const righe = (m.piano.giorni ?? [])
        .filter((g) => g.storie.length > 0)
        .map((g) => ({
          cliente_id: clienteId,
          piano_id: m.pianoId,
          giorno: g.giorno,
          data: dataDelGiorno(m.lunedi, g.giorno),
          titolo: (g.titolo || "Storie").slice(0, 120),
          per: g.per || null,
          fine: g.fine || null,
          reel: g.reel ?? null,
          storie: g.storie as unknown as Json,
          dopo: g.dopo as unknown as Json,
        }));
      if (!righe.length) throw new Error("Il piano non ha storie da portare nel calendario.");
      const { error } = await supabase.from("storie_calendario").upsert(righe, { onConflict: "piano_id,giorno" });
      if (error) throw error;
      return righe.length;
    },
    onSettled: invalida,
    onError: erroreMutation("Non è stato possibile portarlo nel calendario"),
  });
}
