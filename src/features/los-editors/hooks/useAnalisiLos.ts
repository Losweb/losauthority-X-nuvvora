import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { misuraVideo } from "../misura";
import { useSimulazioneLos } from "./useLosEditors";

/**
 * «Stile da un video» dalla pagina (04/12/2026, Wesley: «l'utente lo carica dal sistema»): il browser misura il video
 * (`misura.ts`), la funzione `los-editors` dà i link firmati, la pagina carica video, copertina e fogli, poi il sito fa
 * tutto il resto (Gemini, poi l'analista) anche a pagina chiusa. Lo stato si legge con `analisi_elenco`.
 */
export type StatoAnalisi = "caricamento" | "guarda" | "guardato" | "scrive" | "pronto" | "errore";
export interface AnalisiLos {
  analisi_id: string;
  nome: string;
  stato: StatoAnalisi;
  errore: string | null;
  creata: string;
  risultato: {
    slug: string; descrizione: string; durata: string;
    preso_dal_video: string[]; da_costruire: { cosa: string; al_posto: string }[];
    /** dal 05/12/2026: le ricette (pezzi da costruire con la scheda tecnica) e se è stata rifatta */
    ricette?: { id: string; cosa: string; priorita?: string; stato?: string; libreria?: string }[]; rifatta?: boolean;
  } | null;
}

/** «Rifai l'analisi»: riscrive lo stile con il metodo di oggi dai fogli già salvati (senza ricaricare il video). */
export function useRifaiAnalisi() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (analisiId: string) => chiama<{ ok: boolean }>({ azione: "analisi_rifai", analisi_id: analisiId }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["los-editors", "analisi"] }),
  });
}

export const MAX_MB = 80;
const TIPI = ["video/mp4", "video/quicktime", "video/webm"];

async function chiama<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("los-editors", { body });
  if (error) {
    let msg = error.message;
    try { msg = ((await (error as { context?: Response }).context?.json()) as { error?: string })?.error ?? msg; } catch { /* resta il messaggio */ }
    throw new Error(msg);
  }
  return data as T;
}

function carica(url: string, file: Blob, tipo: string, progresso?: (p: number) => void): Promise<void> {
  return new Promise((ok, ko) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.setRequestHeader("Content-Type", tipo);
    x.upload.onprogress = (e) => { if (e.lengthComputable) progresso?.(e.loaded / e.total); };
    x.onload = () => (x.status < 300 ? ok() : ko(new Error(`Caricamento non riuscito (${x.status}).`)));
    x.onerror = () => ko(new Error("Caricamento interrotto: controlla la connessione e riprova."));
    x.send(file);
  });
}

const ANALISI_FINTE: AnalisiLos[] = [
  { analisi_id: "a1", nome: "Documentario", stato: "scrive", errore: null, creata: "2026-12-04T10:00:00Z", risultato: null },
];

export function useAnalisiLos(attivo: boolean) {
  const sim = useSimulazioneLos();
  return useQuery({
    queryKey: ["los-editors", "analisi", sim ? "simulazione" : ""],
    enabled: attivo,
    queryFn: async () => (sim ? ANALISI_FINTE : (await chiama<{ analisi: AnalisiLos[] }>({ azione: "analisi_elenco" })).analisi),
    // finché qualcosa è in corso si ricontrolla ogni 5 s
    refetchInterval: (q) => ((q.state.data ?? []).some((a) => !["pronto", "errore"].includes(a.stato)) && !sim ? 5000 : false),
  });
}

export type FaseCreazione = { fase: "misura" | "carica" | "parte"; progresso: number } | null;

export function useCreaStileDaVideo() {
  const qc = useQueryClient();
  const [fase, setFase] = useState<FaseCreazione>(null);
  const mutation = useMutation({
    mutationFn: async ({ file, nome, nota }: { file: File; nome: string; nota: string }) => {
      const est = file.name.split(".").pop()?.toLowerCase() ?? "";
      const tipo = TIPI.includes(file.type) ? file.type : ({ mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm" } as Record<string, string>)[est];
      if (!tipo) throw new Error("Carica un video MP4, MOV o WEBM.");
      if (file.size > MAX_MB * 1024 * 1024) throw new Error(`Il video supera ${MAX_MB} MB: esportalo più leggero (1080p o meno) e riprova.`);
      setFase({ fase: "misura", progresso: 0 });
      const m = await misuraVideo(file, (p) => setFase({ fase: "misura", progresso: p }));
      setFase({ fase: "carica", progresso: 0 });
      const avvio = await chiama<{ analisi_id: string; carica: { video: string; copertina: string; fogli: string[] } }>({
        azione: "analisi_avvia", nome, nota, durata: m.durata, tipo, dimensione: file.size, larghezza: m.larghezza,
        altezza: m.altezza, fogli: m.fogli.length, misure: m.misure, nome_file: file.name.replace(/\.[^.]+$/, ""),
      });
      await carica(avvio.carica.video, file, tipo, (p) => setFase({ fase: "carica", progresso: p * 0.9 }));
      await Promise.all([
        carica(avvio.carica.copertina, m.copertina, "image/jpeg"),
        ...m.fogli.map((f, i) => carica(avvio.carica.fogli[i], f, "image/jpeg")),
      ]);
      setFase({ fase: "parte", progresso: 1 });
      await chiama({ azione: "analisi_parti", analisi_id: avvio.analisi_id });
      return avvio.analisi_id;
    },
    onSettled: () => {
      setFase(null);
      void qc.invalidateQueries({ queryKey: ["los-editors", "analisi"] });
    },
  });
  return { ...mutation, fase };
}
