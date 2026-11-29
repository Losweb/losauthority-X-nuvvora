import { useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { ComposerAura, PensieroAura } from "@/features/idee";
import { AuraSfera } from "@/shared/components/brand/AuraSfera";
import { Button } from "@/shared/components/ui/button";
import type { MixPilastri } from "@stories-forma/forma";
import { useDomandePiano, type RispostaPiano } from "../hooks/usePianoStories";
import { MixStorie } from "./MixStorie";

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
  /** Quanto spazio a valore, connessione e vendita (29/11/2026). */
  mix: MixPilastri;
  onMix: (m: MixPilastri) => void;
}

/** Quello che dice Aura: a sinistra, con la sfera. */
function BollaAura({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <AuraSfera dimensione={30} conNome={false} viva={false} className="mt-0.5" />
      <div className="grid min-w-0 flex-1 gap-1 pt-1 text-[15px] leading-relaxed">{children}</div>
    </div>
  );
}

/** Quello che risponde il cliente: a destra. */
function BollaCliente({ testo }: { testo: string }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-primary-foreground">{testo}</p>
    </div>
  );
}

/**
 * Come inizia un piano (29/11/2026, richiesta di Wesley): una chiacchierata con Aura. Lei fa le
 * domande che le servono per scrivere il piano su misura (cosa succede questa settimana, una prova
 * da mostrare, le novità), UNA alla volta; il cliente risponde nel campo in basso, come nelle altre
 * chat con Aura. Non c'è «salta»: se non sa cosa dire scrive «fai tu» e decide Aura. Dopo l'ultima
 * risposta il piano parte da solo.
 */
export function InizioPiano({ nome, nuova = false, errore = false, onCrea, onAnnulla, mix, onMix }: InizioPianoProps) {
  const domande = useDomandePiano();
  const [risposte, setRisposte] = useState<string[]>([]);
  const fine = useRef<HTMLDivElement>(null);
  const lista = domande.data ?? [];
  const finite = lista.length > 0 && risposte.length >= lista.length;

  // A ogni domanda nuova la chat resta in vista sull'ultima riga.
  useEffect(() => {
    if (risposte.length > 0) fine.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [risposte.length]);

  function rispondi(testo: string) {
    const tutte = [...risposte, testo.trim()];
    setRisposte(tutte);
    if (tutte.length >= lista.length) onCrea(lista.map((d, i) => ({ domanda: d.domanda, risposta: tutte[i] ?? "" })).filter((r) => r.risposta.length > 1));
  }

  const indietro = onAnnulla ? (
    <button type="button" onClick={onAnnulla} className="inline-flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground pointer-coarse:min-h-9">
      <ArrowLeft className="size-3.5" aria-hidden /> Torna al piano
    </button>
  ) : null;

  // L'invito: la chat con Aura parte solo quando il cliente la chiede.
  if (!domande.isPending && !lista.length) {
    const titolo = errore ? "Aura non è riuscita a scriverlo" : nuova ? "Una nuova settimana di storie" : nome ? `${nome}, prepariamo le tue storie` : "Prepariamo le tue storie";
    const testo = errore
      ? "Riprova: di solito al secondo giro va."
      : "Aura ti fa qualche domanda su questa settimana: cosa farai, cosa puoi mostrare, cosa c'è di nuovo. Poi scrive le storie una per una: cosa riprendi, cosa scrivi sullo schermo, cosa dici e cosa rispondi a chi ti scrive.";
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
          <div className="grid gap-2 border-t pt-5">
            <p className="text-[15px] font-semibold">Il mix della settimana</p>
            <p className="text-[13.5px] text-muted-foreground">Quanto spazio dare a storie che danno valore, che creano connessione e che vendono.</p>
            <MixStorie mix={mix} onChange={onMix} />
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

  const attuale = lista[risposte.length];
  return (
    <div className="grid w-full max-w-[680px] gap-4">
      {indietro}
      <section aria-label="Le domande di Aura" className="grid gap-5 rounded-2xl border bg-card/70 p-4 md:p-6">
        {domande.isPending ? (
          <PensieroAura fasi={FASI_DOMANDE} stima="Pochi secondi." intervalloMs={5000} />
        ) : (
          <>
            <BollaAura>
              <p>
                {nome ? `${nome}, prima` : "Prima"} di scrivere le tue storie ti faccio {lista.length} domande. Bastano poche parole. Se su una non sai cosa dire, scrivimi «fai tu».
              </p>
            </BollaAura>
            {lista.slice(0, risposte.length + 1).map((d, i) => (
              <div key={i} className="grid gap-5">
                <BollaAura>
                  <p className="font-semibold">{d.domanda}</p>
                  {d.esempio && i === risposte.length ? <p className="text-[13.5px] text-muted-foreground">{d.esempio}</p> : null}
                </BollaAura>
                {risposte[i] !== undefined ? <BollaCliente testo={risposte[i]} /> : null}
              </div>
            ))}
            {finite ? (
              <BollaAura>
                <p>Ho tutto. Scrivo la tua settimana.</p>
              </BollaAura>
            ) : (
              <ComposerAura key={risposte.length} inAttesa={false} onInvia={rispondi} placeholder={`Domanda ${risposte.length + 1} di ${lista.length}: rispondi qui, o scrivi «fai tu»`} auraViva={false} focusAllApertura />
            )}
            <p className="sr-only" role="status">
              {attuale ? `Domanda ${risposte.length + 1} di ${lista.length}: ${attuale.domanda}` : "Aura scrive il piano"}
            </p>
            <div ref={fine} />
          </>
        )}
      </section>
    </div>
  );
}
