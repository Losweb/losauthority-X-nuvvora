import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/lib/utils";
import { comeGiornoPiano, ETICHETTA_STATO_STORIA, STATI_STORIA, type GiornoCalendarioStories } from "../calendario";
import { useAggiornaGiornoStories, useEliminaGiornoStories } from "../hooks/useCalendarioStories";
import { GiornoStories } from "./GiornoStories";

const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;

interface SchedaStoriesDialogProps {
  clienteId: string;
  /** Il giorno aperto; null = popup chiuso. */
  giorno: GiornoCalendarioStories | null;
  /** Il nome utente Instagram da mostrare nelle storie disegnate. */
  utente: string;
  onChiudi: () => void;
}

/** Il corpo della scheda: sta in un componente a parte così le note ripartono da quelle salvate a ogni apertura. */
function Corpo({ clienteId, giorno, utente, onChiudi }: { clienteId: string; giorno: GiornoCalendarioStories; utente: string; onChiudi: () => void }) {
  const aggiorna = useAggiornaGiornoStories(clienteId);
  const elimina = useEliminaGiornoStories();
  const [note, setNote] = useState(giorno.note ?? "");
  const [conferma, setConferma] = useState(false);

  return (
    <div className="grid gap-6 overflow-y-auto px-6 py-5">
      <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-end">
        <label className="grid gap-1.5 text-[13px] font-semibold">
          Giorno
          <Input
            type="date"
            value={giorno.data}
            onChange={(e) => {
              if (DATA_ISO.test(e.target.value)) aggiorna.mutate({ id: giorno.id, data: e.target.value });
            }}
            className="w-fit font-normal"
          />
        </label>
        <div className="grid gap-1.5">
          <span className="text-[13px] font-semibold" id="stato-stories">
            A che punto sono
          </span>
          <div role="group" aria-labelledby="stato-stories" className="flex flex-wrap gap-1.5">
            {STATI_STORIA.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={giorno.stato === s}
                onClick={() => aggiorna.mutate({ id: giorno.id, stato: s })}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-[14px] font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-2.5",
                  giorno.stato === s ? "border-transparent bg-action text-on-action" : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {ETICHETTA_STATO_STORIA[s]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <GiornoStories g={comeGiornoPiano(giorno)} utente={utente} senzaTitolo />

      <label className="grid gap-1.5 text-[13px] font-semibold">
        Note
        <Textarea
          rows={2}
          maxLength={2000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => {
            const pulite = note.trim();
            if (pulite !== (giorno.note ?? "")) aggiorna.mutate({ id: giorno.id, note: pulite || null });
          }}
          placeholder="Es. com'è andata, quante risposte, cosa cambieresti"
          className="font-normal"
        />
      </label>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
        {conferma ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[14px]">Toglierle dal calendario? Il piano resta.</span>
            <Button variant="destructive" size="sm" disabled={elimina.isPending} onClick={() => elimina.mutate(giorno.id, { onSuccess: onChiudi })}>
              Sì, togli
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConferma(false)}>
              Annulla
            </Button>
          </div>
        ) : (
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setConferma(true)}>
            <Trash2 aria-hidden /> Togli dal calendario
          </Button>
        )}
        <Button onClick={onChiudi}>Chiudi</Button>
      </div>
    </div>
  );
}

/**
 * La scheda di un giorno di stories (29/11/2026): in alto il giorno e lo stato (da girare, pronta,
 * pubblicata), poi le storie disegnate come nel piano, con cosa dire e i messaggi del dopo, e le
 * note. Giorno e stato si salvano al tocco, le note quando si esce dal campo.
 */
export function SchedaStoriesDialog({ clienteId, giorno, utente, onChiudi }: SchedaStoriesDialogProps) {
  return (
    <Dialog open={!!giorno} onOpenChange={(aperto) => (aperto ? null : onChiudi())}>
      <DialogContent className="max-h-[92dvh] gap-0 overflow-hidden p-0 pb-0 sm:max-w-[980px] sm:pb-0">
        <DialogHeader className="border-b border-line px-6 py-[18px] pr-14">
          <DialogTitle className="text-xl font-semibold">{giorno?.titolo ?? "Storie"}</DialogTitle>
          <DialogDescription>
            {giorno ? `${giorno.storie.length} ${giorno.storie.length === 1 ? "storia" : "storie"}${giorno.per ? ` · per ${giorno.per}` : ""}` : ""}
          </DialogDescription>
        </DialogHeader>
        {giorno ? <Corpo key={giorno.id} clienteId={clienteId} giorno={giorno} utente={utente} onChiudi={onChiudi} /> : null}
      </DialogContent>
    </Dialog>
  );
}
