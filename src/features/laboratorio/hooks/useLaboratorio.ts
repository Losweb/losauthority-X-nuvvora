import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { erroreMutation, invocaEdge } from "@/shared/utils/invocaEdge";
import { logDev, MESSAGGIO_ERRORE_GENERICO } from "@/shared/utils/errors";
import { BUCKET_LABORATORIO, daRiga, type LogicaLaboratorio, type VideoLaboratorio } from "../types";

export const chiaviLaboratorio = {
  video: (clienteId: string) => ["laboratorio", "video", clienteId] as const,
  logica: (clienteId: string) => ["laboratorio", "logica", clienteId] as const,
};

/** I video del cliente, dal più recente. Si aggiorna da solo finché Aura ne sta guardando uno. */
export function useVideoLaboratorio(clienteId: string | undefined) {
  return useQuery({
    queryKey: chiaviLaboratorio.video(clienteId ?? ""),
    enabled: !!clienteId,
    refetchInterval: (query) => (query.state.data?.some((v) => v.stato === "in_corso") ? 4000 : false),
    queryFn: async (): Promise<VideoLaboratorio[]> => {
      const { data, error } = await supabase
        .from("laboratorio_video")
        .select("*")
        .eq("cliente_id", clienteId ?? "")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map(daRiga);
    },
  });
}

/**
 * L'indirizzo (firmato, un'ora) del foglio da cui si ritaglia la copertina. Un percorso che inizia con «/»
 * è già un indirizzo (la simulazione locale).
 */
export function useCopertina(percorso: string | null) {
  const locale = percorso?.startsWith("/") ?? false;
  return useQuery({
    queryKey: ["laboratorio", "copertina", percorso],
    enabled: !!percorso && !locale,
    staleTime: 50 * 60_000,
    queryFn: async (): Promise<string> => {
      const { data, error } = await supabase.storage.from(BUCKET_LABORATORIO).createSignedUrl(percorso ?? "", 3600);
      if (error) throw error;
      return data.signedUrl;
    },
    ...(locale ? { initialData: percorso ?? undefined } : {}),
  });
}

/** La logica personale scritta da Aura (null finché non ci sono due video analizzati). */
export function useLogicaLaboratorio(clienteId: string | undefined, versione: number) {
  return useQuery({
    queryKey: [...chiaviLaboratorio.logica(clienteId ?? ""), versione],
    enabled: !!clienteId,
    queryFn: async (): Promise<LogicaLaboratorio | null> => {
      const { data, error } = await supabase.from("laboratorio_logica").select("*").eq("cliente_id", clienteId ?? "").maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/** Riprova l'analisi di un video in errore (o fermo): la funzione lo rimette «in corso». */
export function useRiprovaVideo(clienteId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => invocaEdge<{ video_id: string }>("aura-laboratorio", { video_id: id }),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: chiaviLaboratorio.video(clienteId) }),
    onError: erroreMutation("Aura non è riuscita a ripartire"),
  });
}

/** Elimina il video: prima i suoi fogli (e l'audio rimasto) nel bucket, poi la riga. */
export function useEliminaVideo(clienteId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const cartella = `${clienteId}/${id}`;
      const { data: file } = await supabase.storage.from(BUCKET_LABORATORIO).list(cartella, { limit: 300 });
      if (file && file.length > 0) await supabase.storage.from(BUCKET_LABORATORIO).remove(file.map((f) => `${cartella}/${f.name}`));
      const { error } = await supabase.from("laboratorio_video").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast("Video eliminato");
      void queryClient.invalidateQueries({ queryKey: chiaviLaboratorio.video(clienteId) });
    },
    onError: (error) => {
      toast.error("Impossibile eliminare il video", { description: MESSAGGIO_ERRORE_GENERICO });
      logDev(error);
    },
  });
}
