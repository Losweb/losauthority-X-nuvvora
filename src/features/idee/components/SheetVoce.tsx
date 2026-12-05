import { useState } from "react";
import { Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/shared/components/ui/sheet";
import { Textarea } from "@/shared/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useEliminaNotaVoce, useSalvaNotaVoce, useVoceCliente } from "../hooks/useVoce";
import { ETICHETTA_TIPO_NOTA, eTipoNotaVoce, MAX_NOTA_VOCE, type NotaVoce, type TipoNotaVoce } from "../types";

interface SheetVoceProps {
  clienteId: string;
  aperto: boolean;
  onApertoChange: (aperto: boolean) => void;
}

/**
 * «Cosa Aura ha imparato di te» (05/12/2026): le note che Aura ricava dalle correzioni del cliente in Idea Script,
 * su come parla e come la pensa. Il cliente le legge, le corregge, le cancella o ne scrive di sue: valgono in ogni
 * script che Aura scrive per lui.
 */
export function SheetVoce({ clienteId, aperto, onApertoChange }: SheetVoceProps) {
  const note = useVoceCliente(clienteId);
  const lista = note.data ?? [];
  return (
    <Sheet open={aperto} onOpenChange={onApertoChange}>
      <SheetContent className="w-full gap-0 overflow-x-hidden overflow-y-auto sm:max-w-[520px]">
        <SheetHeader className="border-b px-4 py-[18px] pr-12 sm:px-6">
          <SheetTitle className="font-display text-xl font-semibold">Cosa Aura ha imparato di te</SheetTitle>
          <SheetDescription>
            Quando correggi uno script («troppo da venditore», «io non lo direi così»), Aura se lo annota qui e ne tiene conto in ogni script. Puoi
            correggere, cancellare o aggiungere tu.
          </SheetDescription>
        </SheetHeader>
        <div className="grid gap-6 p-4 sm:p-6">
          {(["voce", "visione"] as const).map((tipo) => (
            <SezioneNote key={tipo} tipo={tipo} note={lista.filter((n) => n.tipo === tipo)} clienteId={clienteId} />
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}

const SPIEGAZIONE: Record<TipoNotaVoce, string> = {
  voce: "Le parole che usi e quelle che eviti, il tono, come apri e chiudi i video.",
  visione: "Come la pensi sul tuo lavoro e sui tuoi clienti, cosa non diresti mai.",
};

function SezioneNote({ tipo, note, clienteId }: { tipo: TipoNotaVoce; note: NotaVoce[]; clienteId: string }) {
  const [nuova, setNuova] = useState(false);
  return (
    <section className="grid gap-2" aria-label={ETICHETTA_TIPO_NOTA[tipo]}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[15px] font-semibold">{ETICHETTA_TIPO_NOTA[tipo]}</h3>
        {!nuova ? (
          <Button size="xs" variant="ghost" onClick={() => setNuova(true)}>
            <Plus aria-hidden /> Aggiungi
          </Button>
        ) : null}
      </div>
      <p className="text-[13px] text-muted-foreground">{SPIEGAZIONE[tipo]}</p>
      {note.length === 0 && !nuova ? <p className="rounded-xl border border-dashed px-3 py-3 text-[13px] text-muted-foreground">Ancora niente.</p> : null}
      <ul className="grid gap-2">
        {note.map((n) => (
          <RigaNota key={n.id} nota={n} clienteId={clienteId} />
        ))}
      </ul>
      {nuova ? <FormNota clienteId={clienteId} tipo={tipo} onFine={() => setNuova(false)} /> : null}
    </section>
  );
}

function RigaNota({ nota, clienteId }: { nota: NotaVoce; clienteId: string }) {
  const [modifica, setModifica] = useState(false);
  const elimina = useEliminaNotaVoce(clienteId);
  if (modifica) return <FormNota clienteId={clienteId} tipo={eTipoNotaVoce(nota.tipo) ? nota.tipo : "voce"} nota={nota} onFine={() => setModifica(false)} />;
  return (
    <li className="group flex items-start gap-2 rounded-xl border bg-card px-3 py-2.5">
      <Sparkles className={cn("mt-0.5 size-3.5 shrink-0", nota.origine === "cliente" ? "opacity-0" : "text-muted-foreground")} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] leading-relaxed">{nota.testo}</p>
        <p className="text-[12px] text-muted-foreground">
          {nota.origine === "cliente" ? "Scritta da te" : nota.conferme > 1 ? `Imparata da Aura · confermata ${nota.conferme} volte` : "Imparata da Aura"}
        </p>
      </div>
      <div className="flex shrink-0 items-center">
        <Button size="icon-xs" variant="ghost" className="text-muted-foreground" aria-label="Correggi la nota" title="Correggi" onClick={() => setModifica(true)}>
          <Pencil aria-hidden />
        </Button>
        <Button size="icon-xs" variant="ghost" className="text-muted-foreground" aria-label="Elimina la nota" title="Elimina" disabled={elimina.isPending} onClick={() => elimina.mutate(nota.id)}>
          <Trash2 aria-hidden />
        </Button>
      </div>
    </li>
  );
}

function FormNota({ clienteId, tipo, nota, onFine }: { clienteId: string; tipo: TipoNotaVoce; nota?: NotaVoce; onFine: () => void }) {
  const [testo, setTesto] = useState(nota?.testo ?? "");
  const salva = useSalvaNotaVoce(clienteId);
  const valido = testo.trim().length >= 3;
  return (
    <form
      className="grid gap-2 rounded-xl border bg-card p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valido) return;
        salva.mutate({ id: nota?.id, tipo, testo }, { onSuccess: onFine });
      }}
    >
      <Textarea
        autoFocus
        value={testo}
        maxLength={MAX_NOTA_VOCE}
        rows={2}
        placeholder={tipo === "voce" ? "Es. Do del lei ai pazienti, mai del tu" : "Es. Per me la dieta non è un sacrificio"}
        onChange={(e) => setTesto(e.target.value)}
        aria-label="Testo della nota"
      />
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={onFine}>
          Annulla
        </Button>
        <Button type="submit" size="sm" disabled={!valido || salva.isPending}>
          Salva
        </Button>
      </div>
    </form>
  );
}
