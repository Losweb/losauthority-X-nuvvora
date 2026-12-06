import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSimulazioneLos } from "./useLosEditors";

/**
 * «I miei video» (05/12/2026, Wesley: «una volta editato il video e soddisfatto il cliente potrà caricarlo nel mio
 * store»): i video finiti che il cliente carica dalla revisione sul suo PC (`los revisione` → «Carica nei miei video»).
 * Righe `los_video`, file nel bucket privato `los-editors`; la funzione dà i link firmati (3 ore).
 */
export interface VideoLos {
  id: string;
  stile: string;
  nome_stile: string;
  progetto: string;
  titolo: string;
  durata: number | null;
  dimensione: number | null;
  ritocchi: number;
  regole: number;
  created_at: string;
  url: string | null;
  copertina_url: string | null;
}

async function chiama<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("los-editors", { body });
  if (error) {
    let msg = error.message;
    try { msg = ((await (error as { context?: Response }).context?.json()) as { error?: string })?.error ?? msg; } catch { /* resta il messaggio */ }
    throw new Error(msg);
  }
  return data as T;
}

/** Solo in sviluppo (`?simulazione=1`): un video d'esempio da `public/prova-los/` se c'è, per vedere la sezione senza login. */
const VIDEO_FINTI: VideoLos[] = [
  { id: "sim-1", stile: "foto-animazioni-motion-f4d6", nome_stile: "Foto + Animazioni Motion", progetto: "prova-foto-motion", titolo: "Chi smonta le borse di lusso", durata: 56.4, dimensione: 41_000_000, ritocchi: 2, regole: 2, created_at: "2026-12-05T17:40:00Z", url: "/prova-los/video.mp4", copertina_url: "/prova-los/copertina.jpg" },
];

export function useVideoLos(attivo: boolean) {
  const sim = useSimulazioneLos();
  const vera = useQuery({
    queryKey: ["los-editors", "video"],
    enabled: attivo && !sim,
    // i link firmati durano 3 ore: si rileggono prima che scadano
    staleTime: 60 * 60_000,
    refetchInterval: 2 * 60 * 60_000,
    queryFn: async () => (await chiama<{ video: VideoLos[] }>({ azione: "video_elenco" })).video,
  });
  const finta = useQuery({ queryKey: ["los-editors", "video", "sim"], enabled: !!sim, queryFn: async () => VIDEO_FINTI });
  return sim ? finta : vera;
}

export function useEliminaVideoLos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => chiama<{ eliminato: string }>({ azione: "video_elimina", video_id: id }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["los-editors", "video"] }),
  });
}
