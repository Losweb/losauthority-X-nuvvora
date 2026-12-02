import { useEffect, useLayoutEffect, useRef } from "react";
import { Clock, ExternalLink, Radio, RotateCcw } from "lucide-react";
import { PensieroAura, scorriChatInFondo } from "@/features/idee";
import { AuraSfera } from "@/shared/components/brand/AuraSfera";
import { Button } from "@/shared/components/ui/button";
import { type CapitoloCoach, FASI_COACH, leggiCapitolo, type LezioneCoach, type MessaggioCoach } from "../types";
import { CardLezione } from "./CardLezione";
import { VotoRisposta } from "./VotoRisposta";

interface FlussoCoachProps {
  messaggi: MessaggioCoach[];
  lezioni: LezioneCoach[];
  /** Messaggio appena inviato e non ancora arrivato dal server ("" per una riprova). */
  pendente: string | null;
  occupato: boolean;
  onRiprova: (messaggio: MessaggioCoach) => void;
}

function BollaCliente({ testo }: { testo: string }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[80%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-primary-foreground">{testo}</p>
    </div>
  );
}

/** La conversazione con il coach: il cliente a destra, Aura a sinistra con le lezioni consigliate sotto ogni risposta. */
export function FlussoCoach({ messaggi, lezioni, pendente, occupato, onRiprova }: FlussoCoachProps) {
  const fineRef = useRef<HTMLDivElement>(null);
  const ultimoId = messaggi.at(-1)?.id;
  const ultimoStato = messaggi.at(-1)?.stato;

  // Da md scorre solo il contenitore della chat, sul telefono la finestra (vedi scorriChatInFondo).
  // All'apertura si è già in fondo, prima che la pagina si disegni (03/12/2026, Wesley: «già all'ultimo messaggio
  // fin dal secondo 0:00»): per il primo secondo ogni cambio (le schede delle lezioni arrivano dopo i messaggi) salta
  // senza animazione; poi, per i messaggi nuovi, lo scorrimento torna morbido.
  const apertura = useRef(true);
  useLayoutEffect(() => {
    scorriChatInFondo(fineRef.current, apertura.current);
  }, [ultimoId, ultimoStato, lezioni.length, pendente]);
  useEffect(() => {
    const t = window.setTimeout(() => {
      apertura.current = false;
    }, 1000);
    return () => window.clearTimeout(t);
  }, []);

  /** Le lezioni consigliate in una risposta, ciascuna con il capitolo salvato allo stesso indice (se c'è). */
  const lezioniDi = (m: MessaggioCoach) =>
    m.lezioni_ids.flatMap((id, i) => {
      const lezione = lezioni.find((l) => l.id === id);
      return lezione ? [{ lezione, capitolo: leggiCapitolo(m.lezioni_capitoli[i]) }] : [];
    });

  return (
    // Una colonna che non si allarga oltre la chat (minmax(0,1fr)): senza, sul telefono la colonna prendeva la
    // larghezza del contenuto più largo e i messaggi uscivano dallo schermo (03/12/2026).
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      {messaggi.map((m) => {
        if (m.ruolo === "cliente") return <BollaCliente key={m.id} testo={m.contenuto} />;
        const consigliate = lezioniDi(m);
        return (
          <div key={m.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
            {m.stato === "in_corso" ? (
              <PensieroAura fasi={FASI_COACH} />
            ) : (
              <div className="flex items-start gap-3">
                <AuraSfera dimensione={32} conNome={false} className="mt-0.5" />
                <div className="min-w-0 flex-1 pt-1">
                  {m.stato === "completato" && m.contenuto ? (
                    <p className="text-[15px] leading-relaxed text-foreground whitespace-pre-wrap">{m.contenuto}</p>
                  ) : null}
                  {m.stato === "errore" ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="text-sm text-muted-foreground">Il coach non è riuscito a rispondere{m.errore ? ` (${m.errore.toLowerCase()})` : ""}.</p>
                      <Button size="sm" variant="outline" disabled={occupato} onClick={() => onRiprova(m)}>
                        <RotateCcw aria-hidden /> Riprova
                      </Button>
                    </div>
                  ) : null}
                </div>
              </div>
            )}
            {consigliate.length > 0 ? <LezioniELive consigliate={consigliate} /> : null}
            {m.stato === "completato" && m.contenuto ? <VotoRisposta messaggio={m} /> : null}
          </div>
        );
      })}

      {pendente !== null ? (
        <>
          {pendente ? <BollaCliente testo={pendente} /> : null}
          <PensieroAura fasi={FASI_COACH} />
        </>
      ) : null}

      <div ref={fineRef} />
    </div>
  );
}

type Consigliata = { lezione: LezioneCoach; capitolo: CapitoloCoach | null };

/**
 * Sotto la risposta: prima le lezioni (schede), poi «Nelle live ne parlo qui» con i pezzi di live, ognuno con il
 * minuto e il link (03/12/2026, Wesley: «mettere le lezioni e poi sotto le live con minutaggio con link»).
 * Una lezione con il minuto è un pezzo di live: Skool non apre il video a un minuto, quindi il minuto si scrive.
 */
function LezioniELive({ consigliate }: { consigliate: Consigliata[] }) {
  const lezioniCorso = consigliate.filter((c) => !c.capitolo);
  const pezziLive = consigliate.filter((c): c is { lezione: LezioneCoach; capitolo: CapitoloCoach } => !!c.capitolo);
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 md:pl-11">
      {lezioniCorso.length > 0 ? (
        // Colonne in base allo spazio della chat (non dello schermo): ogni scheda almeno 16rem, così titolo e
        // tasto non si stringono quando la chat è stretta (tablet, finestra piccola, sidebar aperta).
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-3">
          {lezioniCorso.map((c, i) => (
            <CardLezione key={c.lezione.id} lezione={c.lezione} indice={i} />
          ))}
        </div>
      ) : null}
      {pezziLive.length > 0 ? (
        <section className="grid gap-2" aria-label="Nelle live ne parlo qui">
          <h3 className="flex items-center gap-1.5 text-[12.5px] font-semibold tracking-wide text-muted-foreground uppercase">
            <Radio className="size-3.5" aria-hidden /> Nelle live ne parlo qui
          </h3>
          <ul className="grid divide-y overflow-hidden rounded-2xl border bg-card">
            {pezziLive.map((c) => (
              <li key={c.lezione.id} className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="text-[14.5px] leading-snug font-semibold break-words">{c.lezione.titolo}</span>
                  <span className="flex items-start gap-1.5 text-[13px] leading-snug text-muted-foreground">
                    <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    <span>
                      <span className="font-medium text-foreground">
                        dal minuto <span className="font-mono">{c.capitolo.tempo}</span>
                      </span>{" "}
                      · {c.capitolo.titolo}
                    </span>
                  </span>
                </span>
                {c.lezione.url ? (
                  <Button size="sm" variant="outline" className="w-fit shrink-0" nativeButton={false} render={<a href={c.lezione.url} target="_blank" rel="noopener noreferrer" />}>
                    Apri la live <ExternalLink aria-hidden />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
