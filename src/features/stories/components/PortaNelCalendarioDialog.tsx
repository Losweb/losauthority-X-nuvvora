import { useState } from "react";
import { format, parseISO } from "date-fns";
import { it } from "date-fns/locale";
import { NOME_GIORNO, type PianoStories } from "@stories-forma/forma";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { dataDelGiorno, lunediDi, lunediProposto } from "../calendario";
import { usePortaPianoNelCalendario } from "../hooks/useCalendarioStories";

interface PortaNelCalendarioDialogProps {
  clienteId: string;
  /** Il piano da portare; null = popup chiuso. */
  piano: { id: string; contenuto: PianoStories } | null;
  onChiudi: () => void;
  /** Dopo averlo portato: di solito si va al calendario delle stories. */
  onFatto: () => void;
}

/**
 * «Porta nel calendario» (29/11/2026): si sceglie la settimana (qualsiasi giorno: conta il suo
 * lunedì) e ogni giorno del piano finisce nel suo giorno del calendario delle stories.
 */
export function PortaNelCalendarioDialog({ clienteId, piano, onChiudi, onFatto }: PortaNelCalendarioDialogProps) {
  const porta = usePortaPianoNelCalendario(clienteId);
  const [scelta, setScelta] = useState(lunediProposto);
  const valida = /^\d{4}-\d{2}-\d{2}$/.test(scelta);
  const lunedi = valida ? lunediDi(scelta) : null;
  const giorni = (piano?.contenuto.giorni ?? []).filter((g) => g.storie.length > 0);

  return (
    <Dialog open={!!piano} onOpenChange={(aperto) => (aperto ? null : onChiudi())}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Porta nel calendario</DialogTitle>
          <DialogDescription>Scegli la settimana: ogni giorno del piano va nel suo giorno del calendario delle stories.</DialogDescription>
        </DialogHeader>
        <label className="grid gap-1.5 text-[13px] font-semibold">
          Un giorno della settimana
          <Input type="date" value={scelta} onChange={(e) => setScelta(e.target.value)} className="w-fit font-normal" />
        </label>
        {lunedi ? (
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-1 text-[14px]">
            {giorni.map((g) => (
              <li key={g.giorno} className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate">
                  <span className="font-semibold">{NOME_GIORNO[g.giorno]}</span>
                  {g.titolo ? ` · ${g.titolo}` : ""}
                </span>
                <span className="shrink-0 text-muted-foreground tabular-nums">{format(parseISO(dataDelGiorno(lunedi, g.giorno)), "d MMM", { locale: it })}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <DialogFooter>
          <Button variant="ghost" onClick={onChiudi}>
            Annulla
          </Button>
          <Button
            disabled={!piano || !lunedi || porta.isPending}
            onClick={() => {
              if (piano && lunedi) porta.mutate({ pianoId: piano.id, piano: piano.contenuto, lunedi }, { onSuccess: onFatto });
            }}
          >
            {porta.isPending ? "Un attimo…" : "Porta nel calendario"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
