import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompiti } from "@/features/clienti";
import type { FaseRoadmap, Roadmap } from "../roadmap";

interface FaseSalvata {
  titolo?: string;
  dal?: string;
  al?: string;
  risultato?: string;
  perche?: string;
  tappe?: string[];
  da_definire?: boolean;
}

/**
 * La roadmap del cliente (tabella `roadmap`, scritta da `aura-roadmap`) con dentro le tappe e i compiti veri di
 * `compiti`: così le spunte sono quelle del piano d'azione. `stato`: null se Aura non l'ha ancora iniziata.
 */
export function useRoadmap(clienteId: string | undefined) {
  const riga = useQuery({
    queryKey: ["roadmap", clienteId],
    enabled: !!clienteId,
    // Mentre Aura la scrive si ricontrolla ogni 10 secondi.
    refetchInterval: (q) => ((q.state.data as { stato?: string } | null)?.stato === "in_corso" ? 10_000 : false),
    queryFn: async () => {
      const { data, error } = await supabase.from("roadmap").select("stato, meta, meta_onboarding, da_evitare, partenza, inizio, fine, fasi").eq("cliente_id", clienteId!).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const compiti = useCompiti(clienteId ?? "");
  const r = riga.data;
  let roadmap: Roadmap | null = null;
  if (r?.stato === "pronta" && r.inizio && r.fine && compiti.data) {
    const perId = new Map(compiti.data.map((c) => [c.id, c]));
    const figli = (padre: string) =>
      compiti.data
        .filter((c) => c.padre_id === padre)
        .map((c) => ({ id: c.id, testo: c.testo, fatto: c.stato === "fatto", pagina: c.pagina, linkSkool: c.link_skool }));
    const fasi: FaseRoadmap[] = ((r.fasi ?? []) as FaseSalvata[]).map((f) => ({
      titolo: f.titolo ?? "",
      dal: f.dal ?? r.inizio!,
      al: f.al ?? r.fine!,
      risultato: f.risultato ?? "",
      perche: f.perche ?? "",
      daDefinire: f.da_definire === true,
      // Una tappa cancellata dal team sparisce dalla fase finché Aura non riscrive la roadmap.
      tappe: (f.tappe ?? []).flatMap((id) => {
        const t = perId.get(id);
        return t ? [{ id: t.id, titolo: t.testo, compiti: figli(t.id) }] : [];
      }),
    }));
    roadmap = {
      meta: r.meta ?? "",
      metaOnboarding: r.meta_onboarding ?? "",
      daEvitare: r.da_evitare,
      partenza: r.partenza,
      inizio: r.inizio,
      fine: r.fine,
      fasi,
    };
  }
  return { stato: (r?.stato ?? null) as "in_corso" | "pronta" | "errore" | null, roadmap, caricamento: riga.isLoading || compiti.isLoading };
}
