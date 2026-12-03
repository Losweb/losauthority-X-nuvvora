import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth";
import { logDev } from "@/shared/utils/errors";

/**
 * Il Laboratorio video è aperto per questo utente? (03/12/2026, Wesley: per ora solo «Wesley ME», l'account
 * personale; gli altri vedono la voce col lucchetto e la pagina «arriva presto».)
 *
 * L'INTERRUTTORE È UNO SOLO, nel database: `private.laboratorio_aperto(cliente)` (migrazione
 * 20261203000127). Questo hook lo legge con `public.laboratorio_aperto()`, quindi per aprirlo a tutti basta
 * cambiare la funzione SQL (CLAUDE.md, «Laboratorio video: come aprirlo a tutti»): niente deploy del frontend.
 * Il team non usa questa pagina: per lui resta chiuso (passa a Wesley ME).
 *
 * Solo in sviluppo, nella simulazione (`?simulazione=1`), è aperto; con `&chiuso=1` si vede chiuso.
 */
export function useLaboratorioAperto(): { aperto: boolean; caricamento: boolean } {
  const { utente } = useAuth();
  const [params] = useSearchParams();
  const simulazione = import.meta.env.DEV && params.has("simulazione");
  const query = useQuery({
    queryKey: ["laboratorio", "aperto", utente?.id ?? ""],
    enabled: !simulazione && utente?.rol === "cliente",
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase.rpc("laboratorio_aperto");
      if (error) {
        logDev(error);
        return false;
      }
      return data === true;
    },
  });
  if (simulazione) return { aperto: !params.has("chiuso"), caricamento: false };
  return { aperto: query.data === true, caricamento: query.isLoading };
}
