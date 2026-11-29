import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { comePilastro, pulisciGiorno, type GiornoPiano, type MixPilastri, type Pilastro } from "@stories-forma/forma";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { erroreMutation, invocaEdge } from "@/shared/utils/invocaEdge";

/** Un'idea proposta da Aura quando il cliente non sa cosa pubblicare: lui sceglie, lei scrive il set. */
export interface IdeaOggi {
  titolo: string;
  perche: string;
  scena: string;
  pilastro?: Pilastro;
}

/** Un messaggio della chat «Storie per oggi» (29/11/2026). Aura risponde con due righe e il set del giorno, o con 3 idee. */
export interface MessaggioOggi {
  id: string;
  ruolo: "cliente" | "aura";
  testo: string;
  giorno: GiornoPiano | null;
  idee: IdeaOggi[] | null;
  stato: "in_corso" | "completato" | "errore";
  errore: string | null;
  /** Il giorno del calendario in cui il set è stato portato (null = non ancora, o tolto dal calendario). */
  calendario_id: string | null;
  created_at: string;
}

export const chiaveOggi = (clienteId: string) => ["stories", "oggi", clienteId] as const;

/** La chat del cliente, dal più vecchio al più nuovo (gli ultimi 80). Mentre Aura scrive si ricarica ogni 3 s. */
export function useStorieOggi(clienteId: string | undefined) {
  return useQuery({
    queryKey: chiaveOggi(clienteId ?? ""),
    enabled: !!clienteId,
    refetchInterval: (q) => ((q.state.data as MessaggioOggi[] | undefined)?.some((m) => m.stato === "in_corso") ? 3000 : false),
    queryFn: async (): Promise<MessaggioOggi[]> => {
      const { data, error } = await supabase
        .from("storie_oggi")
        .select("id, ruolo, testo, giorno, idee, stato, errore, calendario_id, created_at")
        .eq("cliente_id", clienteId ?? "")
        .order("created_at", { ascending: false })
        .limit(80);
      if (error) throw error;
      return ((data ?? []) as unknown as (Omit<MessaggioOggi, "giorno" | "idee"> & { giorno: unknown; idee: unknown })[])
        .map((m) => ({
          ...m,
          giorno: m.giorno && typeof m.giorno === "object" ? pulisciGiorno(m.giorno as Record<string, unknown>) : null,
          idee: Array.isArray(m.idee) ? (m.idee as IdeaOggi[]).filter((x) => x?.titolo).map((x) => ({ ...x, pilastro: comePilastro(x.pilastro) })) : null,
        }))
        .reverse();
    },
  });
}

/** Il cliente scrive ad Aura (cosa fa oggi, «fai tu», una modifica al set di prima). */
export function useChiediOggi(clienteId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (m: { richiesta: string; mix: MixPilastri }) => invocaEdge<{ messaggio_id: string }>("aura-stories", { azione: "oggi", richiesta: m.richiesta, mix: m.mix }),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: chiaveOggi(clienteId) }),
    onError: erroreMutation("Aura non è riuscita a rispondere"),
  });
}

/** Porta un set della chat nel calendario delle stories, nel giorno scelto, e se lo ricorda. */
export function usePortaOggiNelCalendario(clienteId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (m: { messaggio: MessaggioOggi; data: string }) => {
      const g = m.messaggio.giorno;
      if (!g?.storie.length) throw new Error("Questo messaggio non ha storie da portare nel calendario.");
      const { data: riga, error } = await supabase
        .from("storie_calendario")
        .insert({
          cliente_id: clienteId,
          data: m.data,
          titolo: (g.titolo || "Storie di oggi").slice(0, 120),
          per: g.per || null,
          fine: g.fine || null,
          reel: g.reel ?? null,
          storie: g.storie as unknown as Json,
          dopo: g.dopo as unknown as Json,
        })
        .select("id")
        .single();
      if (error || !riga) throw error ?? new Error("giorno non creato");
      const { error: errLink } = await supabase.from("storie_oggi").update({ calendario_id: riga.id }).eq("id", m.messaggio.id);
      if (errLink) throw errLink;
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: chiaveOggi(clienteId) });
      void queryClient.invalidateQueries({ queryKey: ["stories", "calendario"] });
    },
    onError: erroreMutation("Non è stato possibile portarlo nel calendario"),
  });
}

/** Cancella tutta la chat (i giorni già portati nel calendario restano). */
export function useSvuotaOggi(clienteId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("storie_oggi").delete().eq("cliente_id", clienteId);
      if (error) throw error;
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: chiaveOggi(clienteId) }),
    onError: erroreMutation("Non è stato possibile cancellare la chat"),
  });
}
