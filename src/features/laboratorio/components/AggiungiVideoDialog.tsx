import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { AuraSfera } from "@/shared/components/brand/AuraSfera";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Form } from "@/shared/components/ui/form";
import { Progress } from "@/shared/components/ui/progress";
import { cn } from "@/lib/utils";
import { useAnalizzaVideo, messaggioAnalisi, type FaseAnalisi } from "../hooks/useAnalizzaVideo";
import { estraiFogli, leggiDurata } from "../lib/fotogrammi";
import { CAMPI_PASSO, CURVA_INIZIALE, ID_FINE, NUOVO_VIDEO_INIZIALE, curvaDaInviare, nuovoVideoSchema, visualizzazioniInNumero, type NuovoVideoFormValues } from "../schema";
import { MAX_DURATA_LABORATORIO, type EsitoVideo } from "../types";
import { EditorCurva } from "./EditorCurva";
import { PassoEsito, PassoVideo } from "./PassiVideo";

const PASSI = ["Il video", "Com'è andato?", "La curva di retention"] as const;
const BOTTONE_AVANTI = ["Prosegui con l'esito", "Prosegui con la curva"] as const;

interface AggiungiVideoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clienteId: string;
  /** Solo in sviluppo (`?simulazione=1`): niente rete, i fotogrammi si preparano davvero e restano nel browser. */
  simulazione?: boolean;
  /** Solo in simulazione: il passo da cui aprire, per guardarlo. */
  passoIniziale?: number;
}

/** «Aggiungi video»: tre passi brevi, un solo bottone pieno per passo, poi «Analizza». */
export function AggiungiVideoDialog({ open, onOpenChange, clienteId, simulazione = false, passoIniziale = 0 }: AggiungiVideoDialogProps) {
  const analizza = useAnalizzaVideo(clienteId);
  const [faseSim, setFaseSim] = useState<FaseAnalisi | null>(null);
  const occupato = analizza.isPending || faseSim !== null;
  return (
    <Dialog open={open} onOpenChange={(v) => (occupato ? null : onOpenChange(v))}>
      <DialogContent className="sm:max-w-[680px]" showCloseButton={!occupato}>
        {open ? (
          <Contenuto
            key={String(open)}
            passoIniziale={simulazione ? passoIniziale : 0}
            simulazione={simulazione}
            analizza={analizza}
            faseSim={faseSim}
            setFaseSim={setFaseSim}
            onChiudi={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

interface ContenutoProps {
  passoIniziale: number;
  simulazione: boolean;
  analizza: ReturnType<typeof useAnalizzaVideo>;
  faseSim: FaseAnalisi | null;
  setFaseSim: (f: FaseAnalisi | null) => void;
  onChiudi: () => void;
}

function Contenuto({ passoIniziale, simulazione, analizza, faseSim, setFaseSim, onChiudi }: ContenutoProps) {
  const [passo, setPasso] = useState(passoIniziale);
  const [file, setFile] = useState<File | null>(null);
  const [durata, setDurata] = useState<number | null>(simulazione ? 106 : null);
  const [erroreFile, setErroreFile] = useState<string | null>(null);
  const [erroreInvio, setErroreInvio] = useState<string | null>(null);
  const form = useForm<NuovoVideoFormValues>({
    resolver: zodResolver(nuovoVideoSchema),
    defaultValues: simulazione && passoIniziale > 0 ? valoriSimulazione(passoIniziale) : NUOVO_VIDEO_INIZIALE,
  });
  const curva = form.watch("curva");
  const fase = analizza.fase ?? faseSim;

  async function scegliFile(f: File | null) {
    setFile(f);
    setErroreFile(null);
    if (!f) return setDurata(null);
    const d = await leggiDurata(f);
    setDurata(d);
    // la fine della curva è la fine del video: il suo secondo è la durata del file
    form.setValue("curva", form.getValues("curva").map((q) => (q.id === ID_FINE ? { ...q, t: d === null ? null : Math.round(d * 10) / 10 } : q)));
    if (d !== null && d > MAX_DURATA_LABORATORIO) setErroreFile(`Il Laboratorio è per i video brevi: massimo ${MAX_DURATA_LABORATORIO / 60} minuti.`);
    if (!form.getValues("titolo")) form.setValue("titolo", f.name.replace(/\.[^.]+$/, "").slice(0, 120));
  }

  async function prosegui() {
    if (passo === 0 && !file && !simulazione) return setErroreFile("Scegli il file del video.");
    if (passo === 0 && erroreFile) return;
    if (await form.trigger([...CAMPI_PASSO[passo]])) {
      // l'avviso sulla curva compare solo dopo «Analizza», non appena si arriva al passo
      if (passo + 1 === 2) form.clearErrors("curva");
      setPasso(passo + 1);
    }
  }

  async function invia(v: NuovoVideoFormValues) {
    setErroreInvio(null);
    if (simulazione) return simula();
    if (!file) return setPasso(0);
    analizza.mutate(
      {
        file,
        titolo: v.titolo,
        piattaforma: v.piattaforma,
        esito: v.esito as EsitoVideo,
        visualizzazioni: visualizzazioniInNumero(v.visualizzazioni),
        curva: curvaDaInviare(v.curva),
        durata,
      },
      {
        onSuccess: () => {
          toast.success("Aura sta guardando il video", { description: "Ci mette uno o due minuti: l'analisi compare nella lista." });
          onChiudi();
        },
        onError: (e) => setErroreInvio(messaggioAnalisi(e)),
      },
    );
  }

  /** Simulazione: i fotogrammi si preparano davvero (se c'è un file) e il primo foglio resta in `window.__foglioLaboratorio`. */
  async function simula() {
    try {
      if (file) {
        const fogli = await estraiFogli(file, durata ?? 60, (fatti, totale) => setFaseSim({ testo: "Preparo i fotogrammi…", percento: Math.round((fatti / totale) * 100) }));
        (window as unknown as { __foglioLaboratorio?: string }).__foglioLaboratorio = URL.createObjectURL(fogli[0]);
        toast.success(`Simulazione: ${fogli.length} fogli pronti`, { description: "Niente è stato caricato." });
      } else {
        setFaseSim({ testo: "Aura sta guardando il video…", percento: null });
        await new Promise((r) => setTimeout(r, 1500));
        toast.success("Simulazione: nessun file, niente è stato caricato.");
      }
    } finally {
      setFaseSim(null);
      onChiudi();
    }
  }

  if (fase) return <Avanzamento fase={fase} />;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(invia)} className="grid min-w-0 gap-5" noValidate>
        <DialogHeader>
          <DialogTitle>Aggiungi video</DialogTitle>
          <DialogDescription>
            Passo {passo + 1} di 3 · {PASSI[passo]}
          </DialogDescription>
          <div className="mt-1 grid grid-cols-3 gap-1.5" aria-hidden>
            {PASSI.map((p, i) => (
              <span key={p} className={cn("h-1 rounded-full", i <= passo ? "bg-foreground" : "bg-muted")} />
            ))}
          </div>
        </DialogHeader>

        {passo === 0 ? <PassoVideo form={form} file={file} durata={durata} erroreFile={erroreFile} onFile={(f) => void scegliFile(f)} /> : null}
        {passo === 1 ? <PassoEsito form={form} /> : null}
        {passo === 2 ? (
          <div className="grid min-w-0 gap-3">
            <p className="text-[14px] leading-relaxed text-muted-foreground">
              Copia i punti dal grafico Retention negli insights del reel: almeno uno a 3 s, uno a metà, la fine e ogni punto in cui la curva scende di colpo.
            </p>
            <EditorCurva
              punti={curva}
              durata={durata}
              onChange={(p) => form.setValue("curva", p, { shouldValidate: form.formState.isSubmitted })}
              errore={form.formState.errors.curva?.message ?? form.formState.errors.curva?.root?.message}
            />
          </div>
        ) : null}

        {erroreInvio ? (
          <p role="alert" className="text-[13px] text-danger">
            {erroreInvio}
          </p>
        ) : null}

        <DialogFooter className="sm:justify-between">
          {passo === 0 ? (
            <Button type="button" variant="ghost" onClick={onChiudi}>
              Annulla
            </Button>
          ) : (
            <Button type="button" variant="outline" onClick={() => setPasso(passo - 1)}>
              Torna indietro
            </Button>
          )}
          {passo < 2 ? (
            <Button type="button" onClick={() => void prosegui()}>
              {BOTTONE_AVANTI[passo]}
            </Button>
          ) : (
            <Button type="submit">Analizza</Button>
          )}
        </DialogFooter>
      </form>
    </Form>
  );
}

/** Solo simulazione: i passi già compilati, per guardare il secondo e il terzo. */
function valoriSimulazione(passo: number): NuovoVideoFormValues {
  return {
    ...NUOVO_VIDEO_INIZIALE,
    titolo: "Il trucco per la pelle d'inverno",
    esito: passo > 1 ? "da_migliorare" : undefined,
    curva:
      passo > 1
        ? [
            { id: 0, t: 0, p: 100 },
            { id: 1, t: 3, p: 71 },
            { id: 2, t: 5, p: 59 },
            { id: 3, t: 7, p: 29 },
            { id: 4, t: 20, p: 15 },
            { id: ID_FINE, t: 106, p: 9 },
          ]
        : CURVA_INIZIALE.map((q) => (q.id === ID_FINE ? { ...q, t: 106 } : q)),
  };
}

/** Mentre il browser prepara il video: Aura e la frase di quello che succede. */
function Avanzamento({ fase }: { fase: FaseAnalisi }) {
  return (
    <div className="grid justify-items-center gap-4 py-8 text-center" role="status" aria-live="polite">
      <DialogTitle className="sr-only">Preparo il video</DialogTitle>
      <AuraSfera dimensione={72} conNome={false} stato="thinking" />
      <p className="text-base font-medium">{fase.testo}</p>
      {fase.percento !== null ? <Progress value={fase.percento} className="w-full max-w-xs" aria-label="Avanzamento" /> : null}
      <p className="max-w-sm text-[13px] text-muted-foreground">Tieni aperta questa finestra: il video si legge sul tuo computer. Di solito ci vuole meno di un minuto.</p>
    </div>
  );
}
