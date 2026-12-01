import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { logDev } from "@/shared/utils/errors";
import type { Leva, Mestiere, Settimana, VideoTendenza } from "../types";

const RADICE = ["tendenze"] as const;

export interface DatiSettimana {
  settimana: Settimana | null;
  video: VideoTendenza[];
  leve: Leva[];
}

async function leggiSettimana(settimana: Settimana | null): Promise<DatiSettimana> {
  if (!settimana) return { settimana: null, video: [], leve: [] };
  const [video, leve] = await Promise.all([
    supabase.from("tendenze_video").select("*").eq("settimana", settimana.settimana).order("ordine").order("created_at"),
    supabase.from("tendenze_leve").select("*").eq("settimana", settimana.settimana).order("ordine"),
  ]);
  if (video.error) throw video.error;
  if (leve.error) throw leve.error;
  return { settimana, video: video.data ?? [], leve: leve.data ?? [] };
}

/** Area cliente: le settimane già uscite (le ultime 4; la RLS mostra solo quelle dal loro sabato alle 19:00). */
export function useSettimaneCliente(attivo = true) {
  return useQuery({
    queryKey: [...RADICE, "cliente", "settimane"],
    enabled: attivo,
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<Settimana[]> => {
      const { data, error } = await supabase.from("tendenze_settimane").select("*").order("settimana", { ascending: false }).limit(4);
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** Area cliente: video e argomenti di una settimana uscita (video pronti e voci non nascoste, per la RLS). */
export function useTendenzeCliente(settimana: Settimana | null) {
  return useQuery({
    queryKey: [...RADICE, "cliente", "settimana", settimana?.settimana ?? null],
    enabled: !!settimana,
    staleTime: 10 * 60_000,
    queryFn: () => leggiSettimana(settimana),
  });
}

/** Gestionale: le settimane (dalla prossima in giù). */
export function useSettimaneTendenze() {
  return useQuery({
    queryKey: [...RADICE, "settimane"],
    queryFn: async () => {
      const { data, error } = await supabase.from("tendenze_settimane").select("*").order("settimana", { ascending: false }).limit(12);
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** Gestionale: tutto di una settimana. Si rilegge da solo mentre qualcosa è in lavorazione. */
export function useTendenzeSettimana(settimana: string | null) {
  return useQuery({
    queryKey: [...RADICE, "settimana", settimana],
    enabled: !!settimana,
    queryFn: async () => {
      const { data, error } = await supabase.from("tendenze_settimane").select("*").eq("settimana", settimana!).maybeSingle();
      if (error) throw error;
      const dati = await leggiSettimana(data ?? null);
      return data ? dati : { settimana: null, video: dati.video, leve: dati.leve };
    },
    refetchInterval: (q) => {
      const d = q.state.data as DatiSettimana | undefined;
      const inLavoro = d?.settimana && (["in_corso", "angoli", "angoli_in_corso"].includes(d.settimana.leve_stato) || d.settimana.video_stato === "in_corso");
      return inLavoro || d?.video.some((v) => v.stato === "da_leggere") ? 8000 : false;
    },
  });
}

function useInvalida() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: RADICE });
}

/** Wesley aggiunge un video dal link: va nella prossima settimana e lo legge la funzione. */
export function useAggiungiVideo() {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async (url: string) => {
      const { error } = await supabase.from("tendenze_video").insert({ url, origine: "wesley", stato: "da_leggere", piattaforma: "instagram", codice: url });
      if (error) throw error;
    },
    onSuccess: () => {
      invalida();
      toast.success("Video aggiunto: Aura lo legge tra pochi secondi.");
    },
    onError: (error: { code?: string; message?: string }) => {
      const doppio = error.code === "23505";
      toast.error(doppio ? "Questo video c'è già." : error.message?.includes("Instagram o di TikTok") ? "Il link deve essere di Instagram o di TikTok." : "Video non aggiunto", {
        description: doppio ? undefined : "Controlla il link e riprova.",
      });
      logDev(error);
    },
  });
}

export function useModificaVideo() {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async ({ id, ...campi }: { id: string; nascosto?: boolean; ordine?: number }) => {
      const { error } = await supabase.from("tendenze_video").update(campi).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalida,
    onError: (e) => {
      toast.error("Modifica non salvata");
      logDev(e);
    },
  });
}

export function useRiprovaVideo() {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("tendenze_video").update({ stato: "da_leggere", tentativi: 0, errore: null, lettura_avviata_il: null }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalida,
    onError: (e) => {
      toast.error("Non riesco a riprovare");
      logDev(e);
    },
  });
}

export function useEliminaVideo() {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("tendenze_video").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalida,
    onError: (e) => {
      toast.error("Video non eliminato");
      logDev(e);
    },
  });
}

export function useNascondiLeva() {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async ({ id, nascosta }: { id: string; nascosta: boolean }) => {
      const { error } = await supabase.from("tendenze_leve").update({ nascosta }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalida,
    onError: (e) => {
      toast.error("Modifica non salvata");
      logDev(e);
    },
  });
}

/** Rifà a mano gli argomenti leva o la ricerca dei video di una settimana. */
export function useAvviaTendenze() {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async (input: { azione: "leve" | "ricerca"; settimana: string }) => {
      const { error } = await supabase.functions.invoke("tendenze", { body: input });
      if (error) throw error;
    },
    onSuccess: (_d, input) => {
      invalida();
      toast.success(input.azione === "leve" ? "Aura sta scrivendo gli argomenti leva (1-2 minuti)." : "Ricerca avviata: i video arrivano in 10-20 minuti.");
    },
    onError: (e) => {
      toast.error("Non è partito", { description: "Riprova tra poco." });
      logDev(e);
    },
  });
}

export function useMestieri() {
  return useQuery({
    queryKey: [...RADICE, "mestieri"],
    queryFn: async (): Promise<Mestiere[]> => {
      const { data, error } = await supabase.from("tendenze_mestieri").select("*").order("ordine").order("nome");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useSalvaMestiere() {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async (m: { id?: string; nome: string; hashtag: string[]; parole_estere: string[]; attivo: boolean; ordine?: number }) => {
      const campi = { nome: m.nome, hashtag: m.hashtag, parole_estere: m.parole_estere, attivo: m.attivo };
      const { error } = m.id
        ? await supabase.from("tendenze_mestieri").update(campi).eq("id", m.id)
        : await supabase.from("tendenze_mestieri").insert({ ...campi, ordine: m.ordine ?? 999 });
      if (error) throw error;
    },
    onSuccess: invalida,
    onError: (e: { code?: string }) => {
      toast.error(e.code === "23505" ? "Questo mestiere c'è già." : "Mestiere non salvato");
      logDev(e);
    },
  });
}

export function useEliminaMestiere() {
  const invalida = useInvalida();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("tendenze_mestieri").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalida,
    onError: (e) => {
      toast.error("Mestiere non eliminato");
      logDev(e);
    },
  });
}
