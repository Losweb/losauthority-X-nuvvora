import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { logDev } from "@/shared/utils/errors";

/**
 * Crediti di Aura del mese (27/11/2026, migrazione 083): 1 credito = 1 centesimo di costo
 * reale, base 1000 al mese (migrazione 101) + quelli aggiunti dal team, ricarica il 1° del mese. Il team e
 * l'account del team non hanno limiti (`illimitato`). Il blocco vero lo fanno le Edge Function.
 */
export interface StatoCrediti {
  limite: number;
  usati: number;
  residui: number;
  /** Data della ricarica (YYYY-MM-DD, sempre il primo del mese). */
  ricarica: string;
  illimitato: boolean;
}

const chiave = (userId: string) => ["crediti-aura", userId] as const;

/** Lo stato dei crediti: del cliente loggato (senza `userId`) o di un cliente (team). */
export function useCreditiAura(userId: string | undefined) {
  return useQuery({
    queryKey: chiave(userId ?? ""),
    enabled: !!userId,
    // Si consumano mentre il cliente usa Aura: si rilegge ogni minuto e quando torna sulla pagina.
    refetchInterval: 60_000,
    queryFn: async (): Promise<StatoCrediti | null> => {
      const { data, error } = await supabase.rpc("aura_crediti_stato", { p_user: userId });
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });
}

/** Il team aggiunge crediti a un cliente per il mese corrente. */
export function useAggiungiCrediti(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { crediti: number; nota?: string }) => {
      const { error } = await supabase.rpc("aura_crediti_aggiungi", { p_user: userId, p_crediti: input.crediti, p_nota: input.nota });
      if (error) throw error;
    },
    onSuccess: (_d, input) => {
      // Anche lo storico (stessa radice) e la colonna della lista Clienti.
      void queryClient.invalidateQueries({ queryKey: chiave(userId) });
      void queryClient.invalidateQueries({ queryKey: ["crediti-aura", "clienti"] });
      toast.success(`${input.crediti > 0 ? "Aggiunti" : "Tolti"} ${Math.abs(input.crediti)} crediti per questo mese.`);
    },
    onError: (error) => {
      toast.error("Crediti non aggiunti", { description: "Riprova tra poco." });
      logDev(error);
    },
  });
}

/** «1° dicembre» dalla data della ricarica. */
export function dataRicarica(ricarica: string): string {
  const mese = new Date(`${ricarica}T12:00:00Z`).toLocaleDateString("it-IT", { month: "long", timeZone: "Europe/Rome" });
  return `1° ${mese}`;
}

/** Crediti usati e limite di un cliente in un mese. */
export interface CreditiMese {
  limite: number;
  usati: number;
}

/**
 * Gestionale → lista Clienti (30/11/2026, migrazione 100): i crediti usati da ogni cliente nel
 * mese corrente, per id del cliente. Solo team.
 */
export function useCreditiClienti() {
  return useQuery({
    queryKey: ["crediti-aura", "clienti"],
    staleTime: 60_000,
    queryFn: async (): Promise<Map<string, CreditiMese>> => {
      const { data, error } = await supabase.rpc("aura_crediti_clienti", {});
      if (error) throw error;
      return new Map((data ?? []).map((r) => [r.cliente_id, { limite: r.limite, usati: r.usati }]));
    },
  });
}

/** Lo storico di un cliente: gli ultimi `mesi` mesi, dal più recente (anche quelli a zero). Solo team. */
export function useCreditiMesi(userId: string, mesi = 12) {
  return useQuery({
    queryKey: ["crediti-aura", userId, "mesi", mesi],
    queryFn: async (): Promise<(CreditiMese & { mese: string })[]> => {
      const { data, error } = await supabase.rpc("aura_crediti_mesi", { p_user: userId, p_mesi: mesi });
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** «novembre 2026» dal primo del mese (YYYY-MM-DD). */
export function nomeMese(mese: string): string {
  return new Date(`${mese}T12:00:00Z`).toLocaleDateString("it-IT", { month: "long", year: "numeric", timeZone: "Europe/Rome" });
}
