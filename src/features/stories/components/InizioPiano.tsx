import { useState, type FormEvent } from "react";
import { ArrowLeft } from "lucide-react";
import { PensieroAura } from "@/features/idee";
import { AuraSfera } from "@/shared/components/brand/AuraSfera";
import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";
import { useDomandePiano, type RispostaPiano } from "../hooks/usePianoStories";

const FASI_DOMANDE = ["Guardo cosa so già di te", "Scelgo cosa mi manca per la tua settimana"] as const;

interface InizioPianoProps {
  /** Il primo nome del cliente, per il saluto. */
  nome?: string;
  /** C'è già un piano: il testo parla di «nuova settimana» e si può tornare indietro. */
  nuova?: boolean;
  /** L'ultimo tentativo è finito in errore. */
  errore?: boolean;
  onCrea: (risposte: RispostaPiano[]) => void;
  onAnnulla?: () => void;
}

/**
 * Come inizia un piano (29/11/2026, richiesta di Wesley): prima Aura fa le domande che le servono
 * per scriverlo su misura (cosa succede questa settimana, una prova da mostrare, il tempo che c'è),
 * poi lo scrive. Tre momenti: l'invito, Aura che prepara le domande, le domande. Tutte facoltative:
 * si può rispondere a una sola o saltarle.
 */
export function InizioPiano({ nome, nuova = false, errore = false, onCrea, onAnnulla }: InizioPianoProps) {
  const domande = useDomandePiano();
  const [risposte, setRisposte] = useState<Record<number, string>>({});
  const lista = domande.data;

  function invia(e: FormEvent) {
    e.preventDefault();
    onCrea((lista ?? []).map((d, i) => ({ domanda: d.domanda, risposta: (risposte[i] ?? "").trim() })).filter((r) => r.risposta.length > 1));
  }

  const indietro = onAnnulla ? (
    <button type="button" onClick={onAnnulla} className="inline-flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground pointer-coarse:min-h-9">
      <ArrowLeft className="size-3.5" aria-hidden /> Torna al piano
    </button>
  ) : null;

  // 2. Aura sta preparando le domande.
  if (domande.isPending) {
    return (
      <section className="grid w-full max-w-[680px] gap-5 rounded-2xl border bg-card/70 p-6 md:p-8">
        <PensieroAura fasi={FASI_DOMANDE} stima="Pochi secondi." intervalloMs={5000} />
      </section>
    );
  }

  // 3. Le domande.
  if (lista?.length) {
    return (
      <div className="grid w-full max-w-[680px] gap-4">
        {indietro}
        <form onSubmit={invia} className="grid gap-6 rounded-2xl border bg-card/70 p-6 md:p-8">
          <div className="flex items-start gap-4">
            <AuraSfera dimensione={44} conNome={false} />
            <div className="grid gap-1">
              <h2 className="text-[20px] leading-tight font-bold">Prima di scrivere, {lista.length} domande</h2>
              <p className="text-[14px] leading-relaxed text-muted-foreground">Rispondi a quelle che vuoi, anche con poche parole. Più mi dici, più il piano è tuo.</p>
            </div>
          </div>
          <ol className="grid gap-5">
            {lista.map((d, i) => (
              <li key={i} className="grid gap-2">
                <label htmlFor={`domanda-${i}`} className="flex gap-2.5 text-[15px] leading-snug font-semibold">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-[12px] tabular-nums" aria-hidden>
                    {i + 1}
                  </span>
                  {d.domanda}
                </label>
                <Textarea
                  id={`domanda-${i}`}
                  rows={2}
                  maxLength={700}
                  autoFocus={i === 0}
                  value={risposte[i] ?? ""}
                  onChange={(e) => setRisposte((r) => ({ ...r, [i]: e.target.value }))}
                  placeholder={d.esempio}
                  className="ml-8.5 w-auto"
                />
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap items-center gap-2 border-t pt-5">
            <Button type="submit" size="lg">
              Scrivi il piano
            </Button>
            <Button type="button" size="lg" variant="ghost" onClick={() => onCrea([])}>
              Salta le domande
            </Button>
          </div>
        </form>
      </div>
    );
  }

  // 1. L'invito.
  const titolo = errore ? "Aura non è riuscita a scriverlo" : nuova ? "Una nuova settimana di storie" : nome ? `${nome}, prepariamo le tue storie` : "Prepariamo le tue storie";
  const testo = errore
    ? "Riprova: di solito al secondo giro va."
    : "Aura ti fa qualche domanda su questa settimana: cosa farai, cosa puoi mostrare, quanto tempo hai. Poi scrive le storie una per una: cosa riprendi, cosa scrivi sullo schermo, cosa dici e cosa rispondi a chi ti scrive.";
  return (
    <div className="grid w-full max-w-[680px] gap-4">
      {indietro}
      <section className="grid gap-5 rounded-2xl border bg-card/70 p-6 md:p-8">
        <div className="flex items-start gap-4">
          <AuraSfera dimensione={56} conNome={false} />
          <div className="grid gap-2">
            <h2 className="text-[22px] leading-tight font-bold">{titolo}</h2>
            <p className="text-[15px] leading-relaxed text-muted-foreground">{testo}</p>
          </div>
        </div>
        <div className="border-t pt-5">
          <Button size="lg" onClick={() => domande.mutate()}>
            {errore ? "Riprova" : "Inizia con Aura"}
          </Button>
        </div>
      </section>
    </div>
  );
}
