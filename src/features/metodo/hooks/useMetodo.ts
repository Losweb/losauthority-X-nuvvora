import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { erroreMutation, invocaEdge } from "@/shared/utils/invocaEdge";
import { BUCKET_METODO, DIMENSIONE_MAX_DOCUMENTO, type DocumentoMetodo, type MessaggioMetodo, type PezzoMetodo, type TipoPezzo } from "../types";

export const chiaviMetodo = {
  pezzi: (clienteId: string) => ["metodo", "pezzi", clienteId] as const,
  messaggi: (clienteId: string) => ["metodo", "messaggi", clienteId] as const,
  documenti: (clienteId: string) => ["metodo", "documenti", clienteId] as const,
};

/** La banca del metodo del cliente. Con `attivo` (Aura sta scrivendo o leggendo) si ricarica ogni 2,5 s. */
export function usePezziMetodo(clienteId: string | undefined, attivo = false) {
  return useQuery({
    queryKey: chiaviMetodo.pezzi(clienteId ?? ""),
    enabled: !!clienteId,
    refetchInterval: attivo ? 2500 : false,
    queryFn: async (): Promise<PezzoMetodo[]> => {
      const { data, error } = await supabase.from("metodo_pezzi").select("*").eq("cliente_id", clienteId ?? "").order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** La conversazione «Spiegami come lavori». Si ricarica da sola finché Aura sta scrivendo. */
export function useMessaggiMetodo(clienteId: string | undefined) {
  return useQuery({
    queryKey: chiaviMetodo.messaggi(clienteId ?? ""),
    enabled: !!clienteId,
    refetchInterval: (query) => (query.state.data?.some((m) => m.stato === "in_corso") ? 2500 : false),
    queryFn: async (): Promise<MessaggioMetodo[]> => {
      const { data, error } = await supabase.from("metodo_messaggi").select("*").eq("cliente_id", clienteId ?? "").order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** I documenti caricati. Si ricarica da sola finché Aura ne sta leggendo uno. */
export function useDocumentiMetodo(clienteId: string | undefined) {
  return useQuery({
    queryKey: chiaviMetodo.documenti(clienteId ?? ""),
    enabled: !!clienteId,
    refetchInterval: (query) => (query.state.data?.some((d) => d.stato === "in_corso" || d.stato === "da_leggere") ? 3000 : false),
    queryFn: async (): Promise<DocumentoMetodo[]> => {
      const { data, error } = await supabase.from("metodo_documenti").select("*").eq("cliente_id", clienteId ?? "").order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

function useInvalidaMetodo() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: ["metodo"] });
}

/** Apre l'intervista: Aura scrive il primo messaggio (solo se la conversazione è vuota). */
export function useIniziaMetodo() {
  const invalida = useInvalidaMetodo();
  return useMutation({
    mutationFn: async () => invocaEdge<{ messaggio_id: string | null }>("aura-metodo", { azione: "inizia" }),
    onSettled: invalida,
    onError: erroreMutation("Aura non è riuscita a iniziare"),
  });
}

/** Un turno dell'intervista (o la riprova di una risposta in errore). */
export function useInviaMetodo() {
  const invalida = useInvalidaMetodo();
  return useMutation({
    mutationFn: async (input: ({ messaggio: string } | { riprovaId: string }) & { signal?: AbortSignal }) =>
      invocaEdge<{ messaggio_id: string; risposta: string; pezzi: number }>("aura-metodo", "riprovaId" in input ? { riprova_messaggio_id: input.riprovaId } : { messaggio: input.messaggio }, { signal: input.signal }),
    onSettled: invalida,
    onError: erroreMutation("Aura non ha risposto"),
  });
}

/** Tasto stop: chiude la richiesta nel browser e dice alla funzione di scartare la risposta in corso. */
export function useFermaMetodo() {
  const invalida = useInvalidaMetodo();
  return (controller: AbortController | null) => {
    controller?.abort();
    void invocaEdge<Record<string, never>>("aura-metodo", { azione: "ferma" }).catch(() => null).finally(invalida);
  };
}

/** Il cliente aggiunge o corregge a mano un pezzo della sua banca. */
export function useSalvaPezzo(clienteId: string) {
  const invalida = useInvalidaMetodo();
  return useMutation({
    mutationFn: async (p: { id?: string; tipo: TipoPezzo; testo: string }) => {
      const { error } = p.id
        ? await supabase.from("metodo_pezzi").update({ tipo: p.tipo, testo: p.testo }).eq("id", p.id)
        : await supabase.from("metodo_pezzi").insert({ cliente_id: clienteId, tipo: p.tipo, testo: p.testo });
      if (error) throw error;
    },
    onSuccess: invalida,
    onError: erroreMutation("Pezzo non salvato"),
  });
}

export function useEliminaPezzo() {
  const invalida = useInvalidaMetodo();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("metodo_pezzi").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalida,
    onError: erroreMutation("Pezzo non eliminato"),
  });
}

const ESTENSIONI: Record<string, string> = { pdf: "application/pdf", txt: "text/plain", md: "text/markdown" };

/** Motivo per cui un documento non si può caricare, o null se va bene. */
export function motivoDocumentoNonValido(file: File): string | null {
  const ext = file.name.slice(file.name.lastIndexOf(".") + 1).toLowerCase();
  if (!ESTENSIONI[ext]) return "Carica un PDF o un file di testo. Se hai un Word o delle slide, salvali in PDF.";
  if (file.size > DIMENSIONE_MAX_DOCUMENTO) return `«${file.name}» supera i 15 MB.`;
  if (file.size === 0) return `«${file.name}» è vuoto.`;
  return null;
}

/** Carica un documento nel bucket, crea la riga e chiede ad Aura di leggerlo (può volerci un minuto o due). */
export function useCaricaDocumento(clienteId: string) {
  const invalida = useInvalidaMetodo();
  return useMutation({
    mutationFn: async (file: File) => {
      const motivo = motivoDocumentoNonValido(file);
      if (motivo) throw new Error(motivo);
      const ext = file.name.slice(file.name.lastIndexOf(".") + 1).toLowerCase();
      const path = `${clienteId}/${crypto.randomUUID()}.${ext}`;
      const { error: erroreUpload } = await supabase.storage.from(BUCKET_METODO).upload(path, file, { contentType: ESTENSIONI[ext], upsert: false });
      if (erroreUpload) throw erroreUpload;
      const { data, error } = await supabase.from("metodo_documenti").insert({ cliente_id: clienteId, nome: file.name.slice(0, 200), dimensione: file.size, storage_path: path }).select("id").single();
      if (error || !data) {
        await supabase.storage.from(BUCKET_METODO).remove([path]);
        throw error ?? new Error("documento non salvato");
      }
      invalida();
      return invocaEdge<{ pezzi: number; nota: string }>("aura-metodo", { azione: "documento", documento_id: data.id });
    },
    onSuccess: (r) => {
      if (r.pezzi > 0) toast.success(`Aura ha letto il documento: ${r.pezzi} ${r.pezzi === 1 ? "pezzo nuovo" : "pezzi nuovi"} nella tua banca.`);
      else toast("Aura ha letto il documento, ma non ha trovato niente di nuovo sul tuo modo di lavorare.");
    },
    onSettled: invalida,
    onError: erroreMutation("Documento non letto"),
  });
}

/** Rilegge un documento che non era andato a buon fine. */
export function useRileggiDocumento() {
  const invalida = useInvalidaMetodo();
  return useMutation({
    mutationFn: async (id: string) => invocaEdge<{ pezzi: number; nota: string }>("aura-metodo", { azione: "documento", documento_id: id }),
    onSettled: invalida,
    onError: erroreMutation("Documento non letto"),
  });
}

/** Elimina il documento (file e riga). I pezzi che Aura ne ha ricavato restano nella banca. */
export function useEliminaDocumento() {
  const invalida = useInvalidaMetodo();
  return useMutation({
    mutationFn: async (d: DocumentoMetodo) => {
      const { error } = await supabase.from("metodo_documenti").delete().eq("id", d.id);
      if (error) throw error;
      await supabase.storage.from(BUCKET_METODO).remove([d.storage_path]);
    },
    onSuccess: invalida,
    onError: erroreMutation("Documento non eliminato"),
  });
}
