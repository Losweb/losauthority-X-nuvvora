import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth";
import { chiaviClaude } from "@/features/claude/hooks/useCollegamentoClaude";
import { logDev } from "@/shared/utils/errors";
import { LOS_EDITORS_CLIENT_ID } from "../testi";

/**
 * Solo in sviluppo, senza login: `/dev/los-editors?simulazione=1` (aperta, da collegare), `&collegato=1`
 * (collegata, con due lavori finti), `&chiuso=1` (col lucchetto). In produzione è sempre null.
 */
export function useSimulazioneLos(): { chiuso: boolean; collegato: boolean } | null {
  const [params] = useSearchParams();
  if (!import.meta.env.DEV || !params.has("simulazione")) return null;
  return { chiuso: params.has("chiuso"), collegato: params.has("collegato") };
}

const PIANI_FINTI: PianoLos[] = [
  { id: "1", stile: "carosello", progetto: "3-errori-nei-reel", stato: "pronto", created_at: "2026-12-03T10:00:00Z" },
  { id: "2", stile: "carosello", progetto: "prova-beta", stato: "errore", created_at: "2026-12-02T18:30:00Z" },
];

/**
 * Los-editors è aperto per questo utente? Oggi solo «Wesley ME» (come il Laboratorio video). UN SOLO INTERRUTTORE
 * nel database: `private.los_editors_aperto(cliente)` (migrazione 20261203000129), letto qui con
 * `public.los_editors_aperto()` e usato anche dalla funzione `los-editors`. Per aprirlo basta cambiare la funzione SQL.
 */
export function useLosEditorsAperto(): { aperto: boolean; caricamento: boolean } {
  const { utente } = useAuth();
  const sim = useSimulazioneLos();
  const query = useQuery({
    queryKey: ["los-editors", "aperto", utente?.id ?? ""],
    enabled: !sim && utente?.rol === "cliente",
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase.rpc("los_editors_aperto");
      if (error) {
        logDev(error);
        return false;
      }
      return data === true;
    },
  });
  if (sim) return { aperto: !sim.chiuso, caricamento: false };
  return { aperto: query.data === true, caricamento: query.isLoading };
}

/**
 * Il collegamento della CLI `los` (il consenso dato all'app fissa), o null. Stessa chiave della pagina «Collega
 * Claude»: la cache è una. Finché non c'è, la pagina ricontrolla ogni 4 secondi, così diventa «Collegato» da sola
 * appena l'utente preme «Consenti» nell'altra scheda.
 */
export function useCollegamentoLosEditors(attivo: boolean) {
  const sim = useSimulazioneLos();
  return useQuery({
    queryKey: sim ? ["los-editors", "simulazione", sim.collegato] : chiaviClaude.collegamenti,
    enabled: attivo,
    queryFn: async () => {
      if (sim) return sim.collegato ? [{ client: { id: LOS_EDITORS_CLIENT_ID, name: "Los-editors", uri: "", logo_uri: "" }, scopes: [], granted_at: "2026-12-03T09:00:00Z" }] : [];
      const { data, error } = await supabase.auth.oauth.listGrants();
      if (error) throw error;
      return data ?? [];
    },
    refetchInterval: (q) => (q.state.data?.some((g) => g.client.id === LOS_EDITORS_CLIENT_ID) ? false : 4000),
    select: (lista) => lista.find((g) => g.client.id === LOS_EDITORS_CLIENT_ID) ?? null,
  });
}

export interface PianoLos {
  id: string;
  stile: string;
  progetto: string;
  stato: string;
  created_at: string;
}

/** Gli ultimi piani chiesti dal Claude del cliente (RLS: solo i suoi). */
export function usePianiLosEditors(clienteId: string | undefined) {
  const sim = useSimulazioneLos();
  return useQuery({
    queryKey: ["los-editors", "piani", sim ? "simulazione" : (clienteId ?? "")],
    enabled: Boolean(sim || clienteId),
    queryFn: async (): Promise<PianoLos[]> => {
      if (sim) return PIANI_FINTI;
      const { data, error } = await supabase
        .from("los_piani")
        .select("id, stile, progetto, stato, created_at")
        .eq("cliente_id", clienteId!)
        .order("created_at", { ascending: false })
        .limit(8);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export interface StileLos {
  slug: string;
  nome: string;
  descrizione: string;
  formato: string;
  durata: string | null;
  serve: string[];
  richiesta: string;
  stato: "attivo" | "in_prova";
  /** personaggio = chi parla compare nel video; solo_voce = tutto grafica sopra la voce (la pagina divide così) */
  categoria: "personaggio" | "solo_voce";
  /** true = stile creato dal cliente da un video di riferimento (suo, non cambia con quelli di Wesley) */
  proprio: boolean;
  /** link firmati (1 ora) al video e alla copertina d'esempio nel bucket privato `los-editors` */
  videoUrl: string | null;
  /** link firmato all'anteprima: video corto e muto che mostra lo stile (parte da solo, in loop; migrazione 20261205000139) */
  anteprimaUrl: string | null;
  copertinaUrl: string | null;
}

const STILI_FINTI: StileLos[] = [
  {
    slug: "retention", nome: "Retention", formato: "9:16", durata: "55–65 secondi", stato: "in_prova", categoria: "personaggio", proprio: false, videoUrl: null, anteprimaUrl: null, copertinaUrl: null,
    descrizione: "Ogni 2–3 secondi succede qualcosa di nuovo, e ogni cosa nuova fa vedere la parola che si sente: clip vere a tutto schermo, prove social, schede che entrano a rimbalzo. Chi parla torna sulle frasi di passaggio e sparisce sugli esempi. Un filo a carte coperte («il piano in 3 mosse») tiene fino alla fine, con barra di avanzamento e titolo d'apertura.",
    serve: ["la voce montata (girato o voce)", "avatar o girato di chi parla (facoltativo)", "clip vere sul tema"],
    richiesta: "Fammi questo video nello stile Retention di Los-editors: ",
  },
  {
    slug: "editoriale-a1b2", nome: "Editoriale", formato: "9:16", durata: "45–65 secondi", stato: "in_prova", categoria: "solo_voce", proprio: true, videoUrl: null, anteprimaUrl: null, copertinaUrl: null,
    descrizione: "Creato da un tuo video di riferimento: tagli rapidi sul parlato, parole chiave grandi in giallo e clip a tutto schermo sugli esempi.",
    serve: ["la voce montata", "clip sul tema"],
    richiesta: "Fammi questo video nel mio stile «Editoriale» di Los-editors: ",
  },
];

/** Gli stili di Los-editors (tabella `los_stili`, migrazioni 20261204000133/134: quelli di Wesley e quelli creati dal cliente da un video), con i link firmati agli esempi. */
export function useStiliLos(attivo: boolean) {
  const sim = useSimulazioneLos();
  return useQuery({
    queryKey: ["los-editors", "stili", sim ? "simulazione" : ""],
    enabled: attivo,
    staleTime: 30 * 60_000,
    queryFn: async (): Promise<StileLos[]> => {
      if (sim) return STILI_FINTI;
      const { data, error } = await supabase
        .from("los_stili")
        .select("slug, nome, descrizione, formato, durata, serve, video, anteprima, copertina, richiesta, stato, categoria, cliente_id")
        .order("ordine")
        .order("created_at");
      if (error) throw error;
      const percorsi = (data ?? []).flatMap((s) => [s.anteprima ?? s.video, s.copertina]).filter((p): p is string => Boolean(p));
      const link = new Map<string, string>();
      if (percorsi.length) {
        const { data: firmati, error: e2 } = await supabase.storage.from("los-editors").createSignedUrls(percorsi, 3600);
        if (e2) logDev(e2);
        for (const f of firmati ?? []) if (f.path && f.signedUrl) link.set(f.path, f.signedUrl);
      }
      return (data ?? []).map((s) => ({
        slug: s.slug, nome: s.nome, descrizione: s.descrizione, formato: s.formato, durata: s.durata, serve: s.serve,
        richiesta: s.richiesta, stato: s.stato === "attivo" ? "attivo" : "in_prova",
        categoria: s.categoria === "solo_voce" ? "solo_voce" : "personaggio", proprio: Boolean(s.cliente_id),
        // con l'anteprima non si firma (né si scarica) il video intero
        videoUrl: !s.anteprima && s.video ? (link.get(s.video) ?? null) : null,
        anteprimaUrl: s.anteprima ? (link.get(s.anteprima) ?? null) : null,
        copertinaUrl: s.copertina ? (link.get(s.copertina) ?? null) : null,
      }));
    },
  });
}
