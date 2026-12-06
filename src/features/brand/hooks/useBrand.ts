import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { erroreMutation } from "@/shared/utils/invocaEdge";

/**
 * Il brand del cliente (Fondamenta → Brand, 05/12/2026; tabella `brand_cliente`, migrazione 20261205000143).
 * Wesley: «ogni cliente quando entra nella scheda [dello stile] potrà selezionare "usa il tuo kit brand", così il regista
 * darà le indicazioni con font, colori e tutte le caratteristiche del brand». Il regista di Los-editors lo legge con
 * `los piano … --brand`. Una riga per cliente (id = cliente); logo nel bucket privato `brand`.
 */
export interface Brand {
  nome_brand: string | null;
  handle: string | null;
  colore_sfondo: string | null;
  colore_testo: string | null;
  colore_accento: string | null;
  colore_secondario: string | null;
  font_titoli: string | null;
  font_testo: string | null;
  logo_path: string | null;
  tono: string | null;
}
export const BRAND_VUOTO: Brand = { nome_brand: null, handle: null, colore_sfondo: null, colore_testo: null, colore_accento: null, colore_secondario: null, font_titoli: null, font_testo: null, logo_path: null, tono: null };

/** I font che il motore di montaggio sa usare (stessa lista del check in DB e di `FONT` nella funzione los-editors). */
export const FONT_BRAND = ["Montserrat", "Inter", "Poppins", "DM Sans", "Roboto", "Anton", "Bebas Neue", "Oswald", "Archivo Black", "Playfair Display", "Instrument Serif", "Lora", "Proxima", "Hiragino", "TikTok Sans"] as const;

/** Solo in sviluppo: `/dev/brand?simulazione=1` mostra la pagina con il brand di Wesley ME, senza login né salvataggi. */
export function useSimulazioneBrand(): boolean {
  const [params] = useSearchParams();
  return import.meta.env.DEV && params.has("simulazione");
}
const FINTO: Brand = { ...BRAND_VUOTO, nome_brand: "Wesley Caicedo", handle: "@wesleycaicedo_", colore_sfondo: "#D9CFBD", colore_testo: "#111111", colore_accento: "#8C7A5B", font_titoli: "Montserrat", font_testo: "Playfair Display" };

export const chiaveBrand = (id: string) => ["brand", id] as const;

export function useBrand(clienteId: string | undefined) {
  const sim = useSimulazioneBrand();
  return useQuery({
    queryKey: chiaveBrand(sim ? "simulazione" : clienteId ?? ""),
    enabled: sim || !!clienteId,
    queryFn: async (): Promise<Brand | null> => {
      if (sim) return FINTO;
      const { data, error } = await supabase.from("brand_cliente")
        .select("nome_brand, handle, colore_sfondo, colore_testo, colore_accento, colore_secondario, font_titoli, font_testo, logo_path, tono")
        .eq("id", clienteId ?? "").maybeSingle();
      if (error) throw error;
      return (data as Brand | null) ?? null;
    },
  });
}

/** Il brand ha qualcosa che il regista può usare (colori, font o handle)? */
export const brandUsabile = (b: Brand | null | undefined) => !!b && !!(b.colore_sfondo || b.colore_accento || b.font_titoli || b.handle);

export function useSalvaBrand(clienteId: string | undefined) {
  const qc = useQueryClient(); const sim = useSimulazioneBrand();
  return useMutation({
    mutationFn: async (b: Brand) => {
      if (sim) return;
      if (!clienteId) throw new Error("Sessione scaduta: rientra.");
      const { error } = await supabase.from("brand_cliente").upsert({ id: clienteId, ...b });
      if (error) throw error;
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["brand"] }); toast.success("Brand salvato"); },
    onError: erroreMutation("Non è stato possibile salvare il brand"),
  });
}

/** Carica il logo nel bucket `brand` (<cliente>/logo.<ext>) e restituisce il percorso da salvare. */
export function useCaricaLogo(clienteId: string | undefined) {
  return useMutation({
    mutationFn: async (file: File): Promise<string> => {
      if (!clienteId) throw new Error("Sessione scaduta: rientra.");
      if (file.size > 5 * 1024 * 1024) throw new Error("Il logo deve pesare meno di 5 MB.");
      const ext = (file.name.split(".").pop() ?? "png").toLowerCase().replace(/[^a-z]/g, "") || "png";
      const percorso = `${clienteId}/logo-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("brand").upload(percorso, file, { contentType: file.type, upsert: true });
      if (error) throw error;
      return percorso;
    },
    onError: erroreMutation("Il logo non si è caricato"),
  });
}

/** Link firmato (1 ora) al logo, per vederlo nella pagina. */
export function useLogoUrl(percorso: string | null | undefined) {
  return useQuery({
    queryKey: ["brand", "logo", percorso ?? ""],
    enabled: !!percorso,
    staleTime: 50 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("brand").createSignedUrl(percorso ?? "", 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  });
}
