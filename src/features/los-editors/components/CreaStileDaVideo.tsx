import { useEffect, useId, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2, Loader2, Plus, Upload } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Progress } from "@/shared/components/ui/progress";
import { Textarea } from "@/shared/components/ui/textarea";
import { MAX_MB, type AnalisiLos, useAnalisiLos, useCreaStileDaVideo, useRifaiAnalisi } from "../hooks/useAnalisiLos";

const FASE: Record<string, string> = {
  misura: "Misuro il ritmo del video (tieni aperta la pagina)…",
  carica: "Carico il video…",
  parte: "Avvio l'analisi…",
};
const STATO: Record<AnalisiLos["stato"], string> = {
  caricamento: "Caricamento non finito",
  guarda: "Gemini guarda e ascolta il video",
  guardato: "Sta per scrivere lo stile",
  scrive: "L'analista scrive lo stile",
  pronto: "Stile pronto",
  errore: "Non riuscito",
};

/**
 * «Crea uno stile da un video» (sezione «I miei stili», 04/12/2026; Wesley: «il lavoro di analisi deve essere fatto
 * direttamente dal nostro sistema… l'utente lo carica dal sistema»): il cliente sceglie il file, il browser lo misura e
 * lo carica, il sito fa il resto. Dal 05/12/2026 il modulo sta in una finestra aperta dal tasto «Crea da un video»
 * (resta aperta finché il browser misura e carica); le analisi recenti sono in `AnalisiRecenti`.
 */
export function CreaStileDaVideo() {
  const id = useId();
  const [aperta, setAperta] = useState(false);
  const [nome, setNome] = useState("");
  const [nota, setNota] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const crea = useCreaStileDaVideo();
  const occupato = crea.isPending;

  const invia = (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || nome.trim().length < 2) return;
    crea.mutate(
      { file, nome: nome.trim(), nota: nota.trim() },
      {
        onSuccess: () => {
          setNome(""); setNota(""); setFile(null); setAperta(false);
          toast.success("Video caricato", { description: "Lo stile arriva tra qualche minuto: puoi chiudere la pagina." });
        },
      },
    );
  };

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setAperta(true)}>
        <Plus aria-hidden /> Crea da un video
      </Button>
      {/* mentre il browser misura e carica il video la finestra resta aperta: chiuderla fermerebbe la misura */}
      <Dialog open={aperta} onOpenChange={(o) => { if (!occupato) setAperta(o); }}>
        <DialogContent className="sm:max-w-[520px]" showCloseButton={!occupato}>
          <form onSubmit={invia} className="grid gap-4">
            <div className="grid gap-1 pr-6">
              <DialogTitle className="font-sans text-lg font-bold">Crea uno stile da un video</DialogTitle>
              <DialogDescription className="text-[14px] text-muted-foreground">
                Carica un video montato come piace a te. Los-editors misura il ritmo, lo guarda, lo ascolta e ne fa uno stile tuo, con i suoi colori, font e sottotitoli.
              </DialogDescription>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-nome`}>Nome dello stile</Label>
              <Input id={`${id}-nome`} value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} placeholder="es. Editoriale chiaro" disabled={occupato} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-nota`}>Cosa ti piace di questo video (facoltativo)</Label>
              <Textarea id={`${id}-nota`} value={nota} onChange={(e) => setNota(e.target.value)} maxLength={1000} rows={2} placeholder="es. il ritmo, come entrano le scritte, i sottotitoli" disabled={occupato} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-file`}>Video</Label>
              <Input id={`${id}-file`} type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" disabled={occupato}
                onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              <p className="text-[13px] text-muted-foreground">
                MP4, MOV o WEBM fino a {MAX_MB} MB. Meglio un reel intero tra 20 e 90 secondi; dei video più lunghi si analizzano i primi 3 minuti.
              </p>
            </div>
            {crea.fase ? (
              <div className="grid gap-2" aria-live="polite">
                <p className="text-sm">{FASE[crea.fase.fase]}</p>
                <Progress value={Math.round(crea.fase.progresso * 100)} />
              </div>
            ) : null}
            {crea.isError ? (
              <p className="flex items-start gap-2 text-sm text-destructive" role="alert">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {crea.error.message}
              </p>
            ) : null}
            <div>
              <Button type="submit" disabled={occupato || !file || nome.trim().length < 2}>
                {occupato ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />} Crea lo stile
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Le analisi delle ultime 48 ore con lo stato (si aggiornano da sole); quando una finisce, lo stile compare nella galleria. */
export function AnalisiRecenti() {
  const analisi = useAnalisiLos(true);
  const qc = useQueryClient();
  const pronti = (analisi.data ?? []).filter((a) => a.stato === "pronto").length;
  useEffect(() => { if (pronti) void qc.invalidateQueries({ queryKey: ["los-editors", "stili"] }); }, [pronti, qc]);
  if (!(analisi.data ?? []).length) return null;
  return (
    <ul className="grid gap-2" aria-label="Analisi recenti">
      {(analisi.data ?? []).map((a) => <RigaAnalisi key={a.analisi_id} a={a} />)}
    </ul>
  );
}

function RigaAnalisi({ a }: { a: AnalisiLos }) {
  const inCorso = !["pronto", "errore"].includes(a.stato);
  const rifai = useRifaiAnalisi();
  const ricette = a.risultato?.ricette ?? [];
  return (
    <li className="grid gap-2 rounded-lg border border-line bg-card px-4 py-3">
      <div className="flex flex-wrap items-center gap-2 text-[14px]">
        {a.stato === "pronto" ? <CheckCircle2 className="size-4 text-emerald-600" aria-hidden /> : a.stato === "errore" ? <AlertCircle className="size-4 text-destructive" aria-hidden /> : <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden />}
        <span className="font-medium">{a.nome}</span>
        <span className="text-muted-foreground">· {STATO[a.stato]}{inCorso ? " (puoi chiudere la pagina)" : ""}</span>
      </div>
      {a.stato === "errore" && a.errore ? <p className="text-[13px] text-destructive">{a.errore}</p> : null}
      {!inCorso && a.risultato ? (
        <div>
          <Button type="button" variant="outline" size="sm" disabled={rifai.isPending} onClick={() => rifai.mutate(a.analisi_id)}>
            {rifai.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}Rifai l'analisi
          </Button>
          <p className="mt-1 text-[12px] text-muted-foreground">Riscrive lo stile con il metodo di oggi, dai fotogrammi già salvati: non serve ricaricare il video.</p>
          {rifai.isError ? <p className="mt-1 text-[13px] text-destructive">{(rifai.error as Error).message}</p> : null}
        </div>
      ) : null}
      {a.risultato ? (
        <details className="text-[14px]">
          <summary className="cursor-pointer text-muted-foreground">Cosa ha preso dal video</summary>
          <ul className="mt-2 grid gap-1 leading-snug">
            {a.risultato.preso_dal_video.map((x) => <li key={x}>· {x}</li>)}
          </ul>
          {ricette.length ? (
            <>
              <p className="mt-3 font-medium">Da costruire nel motore</p>
              <p className="text-[12px] text-muted-foreground">Le costruisce il tuo Claude Code con <code>los costruisci {a.risultato.slug}</code>.</p>
              <ul className="mt-1 grid gap-1 leading-snug">
                {ricette.map((x) => <li key={x.id} className={x.stato === "fatta" ? "text-emerald-700" : "text-muted-foreground"}>{x.stato === "fatta" ? "✓" : "·"} {x.cosa}{x.priorita === "alta" ? " (priorità alta)" : ""}</li>)}
              </ul>
            </>
          ) : a.risultato.da_costruire.length ? (
            <>
              <p className="mt-3 font-medium">Non ancora possibile (per ora usa altro)</p>
              <ul className="mt-1 grid gap-1 leading-snug text-muted-foreground">
                {a.risultato.da_costruire.map((x) => <li key={x.cosa}>· {x.cosa}{x.al_posto ? ` → ${x.al_posto}` : ""}</li>)}
              </ul>
            </>
          ) : null}
        </details>
      ) : null}
    </li>
  );
}
