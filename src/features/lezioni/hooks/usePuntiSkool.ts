import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { invocaEdge, messaggioErrore } from "@/shared/utils/invocaEdge";
import { logDev } from "@/shared/utils/errors";

const CHIAVE = ["skool-punti", "team"] as const;

export interface MembroSkool {
  skool_user_id: string;
  nome: string;
  punti: number;
  livello: number;
  abbinato_con: string | null;
  cliente_nome: string | null;
  letto_il: string;
}

export interface PremioLivello {
  livello: number;
  titolo: string | null;
  soglia: number;
  premio: string | null;
}

/** Membri Skool letti da `skool-punti` (con il cliente abbinato) e premi dei livelli. Solo team. */
export function usePuntiSkoolTeam() {
  return useQuery({
    queryKey: CHIAVE,
    queryFn: async () => {
      const [membri, premi, clienti] = await Promise.all([
        supabase.from("skool_punti").select("skool_user_id, nome, punti, livello, abbinato_con, cliente_id, letto_il").order("punti", { ascending: false }),
        supabase.from("skool_premi").select("livello, titolo, soglia, premio").order("livello"),
        supabase.from("user_roles").select("id, nombre").eq("rol", "cliente"),
      ]);
      if (membri.error) throw membri.error;
      if (premi.error) throw premi.error;
      if (clienti.error) throw clienti.error;
      const nomi = new Map((clienti.data ?? []).map((c) => [c.id, c.nombre]));
      return {
        membri: (membri.data ?? []).map(
          (m): MembroSkool => ({ ...m, cliente_nome: m.cliente_id ? (nomi.get(m.cliente_id) ?? "Cliente") : null }),
        ),
        premi: (premi.data ?? []) as PremioLivello[],
      };
    },
  });
}

/** Il team scrive il premio di un livello. */
export function useSalvaPremio() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ livello, premio }: { livello: number; premio: string }) => {
      const { error } = await supabase.from("skool_premi").update({ premio: premio.trim() || null }).eq("livello", livello);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Premio salvato");
      void queryClient.invalidateQueries({ queryKey: ["skool-punti"] });
    },
    onError: (error) => {
      logDev(error);
      toast.error("Premio non salvato", { description: messaggioErrore(error) });
    },
  });
}

interface RispostaPunti {
  stato?: "avviata" | "in_corso" | "salvata" | "aggiornata" | "vuota";
  letti?: number;
  salvati?: number;
  abbinati?: number;
  senza_membro?: string[];
}

const attendi = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * «Aggiorna i punti»: la prima chiamata avvia la lettura della lista membri su Skool (l'attore ci mette ~4 minuti),
 * poi si richiama la funzione ogni 30 secondi finché non ha salvato (massimo 12 minuti).
 */
export function useAggiornaPunti() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      let r = await invocaEdge<RispostaPunti>("skool-punti", {});
      for (let giro = 0; giro < 24 && (r.stato === "avviata" || r.stato === "in_corso"); giro++) {
        await attendi(30_000);
        r = await invocaEdge<RispostaPunti>("skool-punti", {});
      }
      if (r.stato !== "salvata") throw new Error("La lettura di Skool non è finita: riprova tra qualche minuto.");
      return r;
    },
    onSuccess: (r) => {
      toast.success(`Punti aggiornati: ${r.salvati ?? 0} membri, ${r.abbinati ?? 0} abbinati a un cliente`);
      void queryClient.invalidateQueries({ queryKey: ["skool-punti"] });
    },
    onError: (error) => {
      logDev(error);
      toast.error("Punti non aggiornati", { description: messaggioErrore(error) });
    },
  });
}
