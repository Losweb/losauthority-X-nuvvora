import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { logDev, MESSAGGIO_ERRORE_GENERICO } from "@/shared/utils/errors";
import type { NotaVoce, TipoNotaVoce } from "../types";

export const chiaviVoce = {
  note: (clienteId: string) => ["idee", clienteId, "voce"] as const,
};

/** «Cosa Aura ha imparato di te»: le note sulla voce e sulla visione del cliente (le scrive aura-idee). */
export function useVoceCliente(clienteId: string | undefined) {
  return useQuery({
    queryKey: chiaviVoce.note(clienteId ?? ""),
    enabled: !!clienteId,
    queryFn: async (): Promise<NotaVoce[]> => {
      const { data, error } = await supabase.from("voce_cliente").select("*").eq("cliente_id", clienteId ?? "").order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });
}

function useAggiornaVoce(clienteId: string) {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: chiaviVoce.note(clienteId) });
}

const erroreNota = (error: unknown) => {
  toast.error("Impossibile salvare la nota", { description: error instanceof Error && error.message.includes("80 note") ? error.message : MESSAGGIO_ERRORE_GENERICO });
  logDev(error);
};

export function useSalvaNotaVoce(clienteId: string) {
  const aggiorna = useAggiornaVoce(clienteId);
  return useMutation({
    mutationFn: async (nota: { id?: string; tipo: TipoNotaVoce; testo: string }) => {
      const testo = nota.testo.trim();
      const { error } = nota.id
        ? await supabase.from("voce_cliente").update({ tipo: nota.tipo, testo }).eq("id", nota.id)
        : await supabase.from("voce_cliente").insert({ cliente_id: clienteId, tipo: nota.tipo, testo });
      if (error) throw error;
    },
    onSuccess: aggiorna,
    onError: erroreNota,
  });
}

export function useEliminaNotaVoce(clienteId: string) {
  const aggiorna = useAggiornaVoce(clienteId);
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("voce_cliente").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast("Nota eliminata");
      aggiorna();
    },
    onError: erroreNota,
  });
}
