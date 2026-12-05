import { useEffect, useRef } from "react";
import { ArrowDown, Palette, RotateCcw, Sparkles } from "lucide-react";
import { AuraSfera } from "@/shared/components/brand/AuraSfera";
import { Button } from "@/shared/components/ui/button";
import { scorriChatInFondo } from "../scorriChat";
import { auraLavora, ERRORE_FERMATA, ordinaIdee, type Idea, type Messaggio, type NotaVoce, type Stile } from "../types";
import { BottoneCopia } from "./BottoneCopia";
import { CardIdea } from "./CardIdea";
import { PensieroAura } from "./PensieroAura";

interface FlussoMessaggiProps {
  messaggi: Messaggio[];
  idee: Idea[];
  /** Gli stili del cliente, per mostrare quale è stato richiamato in un messaggio. */
  stili?: Stile[];
  /** Messaggio appena inviato e non ancora arrivato dal server: lo mostriamo subito con Aura che pensa. */
  pendente: string | null;
  /** Stile agganciato al messaggio pendente. */
  pendenteStile?: string | null;
  occupato: boolean;
  onRiprova: (messaggio: Messaggio) => void;
  onSalva: (idea: Idea) => void;
  onScarta: (idea: Idea) => void;
  onWorkflow: (idea: Idea) => void;
  /** La matita su una proposta: «modifica questo script con Aura». */
  onModifica?: (idea: Idea) => void;
  /** L'idea che il cliente sta modificando adesso. */
  ideaInModifica?: string | null;
  /** «Rimetti questa» su una versione di prima. */
  onRipristina?: (versione: Idea) => void;
  /** Una frase selezionata nello script: «Chiedi ad Aura». */
  onCita?: (idea: Idea, frase: string) => void;
  /** Le note sulla voce del cliente: quelle imparate in una risposta si vedono sotto quella risposta. */
  noteVoce?: NotaVoce[];
  onApriVoce?: () => void;
}

function BollaCliente({ testo, stile }: { testo: string; stile?: string | null }) {
  return (
    <div className="flex flex-col items-end gap-1">
      {stile ? (
        <span className="inline-flex items-center gap-1 text-[12px] text-muted-foreground">
          <Palette className="size-3" aria-hidden /> Stile · {stile}
        </span>
      ) : null}
      {/* La selezione globale è dello stesso colore della bolla: qui si inverte, o il testo evidenziato sparisce. */}
      <p className="max-w-[80%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-primary-foreground selection:bg-(--on-action) selection:text-(--action)">
        {testo}
      </p>
      <BottoneCopia testo={testo} />
    </div>
  );
}

/** Con idee già nella conversazione il messaggio può essere una domanda o un ritocco: frasi d'attesa che vanno bene per tutto. */
const FASI_INSIEME = [
  "Leggo il tuo messaggio…",
  "Rileggo gli script di questa conversazione…",
  "Ragiono su cosa ti serve…",
  "Scrivo…",
  "Ancora un attimo, controllo che filino…",
] as const;

/** La conversazione: il cliente a destra, Aura a sinistra con le sue proposte sotto ogni risposta. */
export function FlussoMessaggi({
  messaggi,
  idee,
  stili = [],
  pendente,
  pendenteStile = null,
  occupato,
  onRiprova,
  onSalva,
  onScarta,
  onWorkflow,
  onModifica,
  ideaInModifica = null,
  onRipristina,
  onCita,
  noteVoce = [],
  onApriVoce,
}: FlussoMessaggiProps) {
  const { correnti, numero, versioni } = ordinaIdee(idee);
  // L'ultima risposta di Aura finita: le idee che ha cambiato mostrano subito le parole nuove.
  const ultimaAura = messaggi.filter((m) => m.ruolo === "aura" && m.stato === "completato").at(-1)?.id ?? null;
  const titoloStile = (id: string | null) => (id ? (stili.find((s) => s.id === id)?.titolo ?? null) : null);
  const fineRef = useRef<HTMLDivElement>(null);
  const ultimoId = messaggi.at(-1)?.id;
  const ultimoStato = messaggi.at(-1)?.stato;

  // Da md scorre SOLO il contenitore della chat, sul telefono la finestra (vedi scorriChatInFondo).
  useEffect(() => {
    scorriChatInFondo(fineRef.current);
  }, [ultimoId, ultimoStato, idee.length, pendente]);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      {messaggi.map((m) => {
        if (m.ruolo === "cliente") return <BollaCliente key={m.id} testo={m.contenuto} stile={titoloStile(m.stile_id)} />;
        const proposte = correnti.filter((i) => i.messaggio_id === m.id);
        // Idee che erano qui e che Aura ha cambiato più avanti: un rimando al posto della card.
        const spostate = correnti.filter((i) => i.messaggio_id !== m.id && (versioni.get(i.id) ?? []).some((v) => v.messaggio_id === m.id));
        const imparate = noteVoce.filter((n) => n.messaggio_id === m.id);
        return (
          <div key={m.id} className="grid gap-4">
            {auraLavora(m) ? (
              <PensieroAura fasi={correnti.length > 0 ? FASI_INSIEME : undefined} />
            ) : (
              <div className="flex items-start gap-3">
                <AuraSfera dimensione={32} conNome={false} className="mt-0.5" />
                <div className="min-w-0 flex-1 pt-1">
                  {m.stato === "completato" && m.contenuto ? (
                    <>
                      <p className="text-[15px] leading-relaxed text-foreground whitespace-pre-wrap [overflow-wrap:anywhere]">{m.contenuto}</p>
                      {imparate.length > 0 ? (
                        <div className="mt-2 grid gap-1 text-[13px] text-muted-foreground">
                          {imparate.map((n) => (
                            <p key={n.id} className="flex items-start gap-1.5">
                              <Sparkles className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                              <span>
                                Ho imparato: «{n.testo}»
                                {onApriVoce ? (
                                  <>
                                    {" · "}
                                    <button type="button" onClick={onApriVoce} className="font-medium underline-offset-4 hover:text-foreground hover:underline">
                                      Cosa so di te
                                    </button>
                                  </>
                                ) : null}
                              </span>
                            </p>
                          ))}
                        </div>
                      ) : null}
                      <div className="mt-1 flex justify-end">
                        <BottoneCopia testo={m.contenuto} />
                      </div>
                    </>
                  ) : null}
                  {m.stato === "errore" || m.stato === "in_corso" ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="text-sm text-muted-foreground">
                        {m.stato === "in_corso" ? "Aura ci ha messo troppo e si è fermata." : m.errore === ERRORE_FERMATA ? "Hai fermato Aura." : `Aura non è riuscita a rispondere${m.errore ? ` (${m.errore.toLowerCase()})` : ""}.`}
                      </p>
                      <Button size="sm" variant="outline" disabled={occupato} onClick={() => onRiprova(m)}>
                        <RotateCcw aria-hidden /> Riprova
                      </Button>
                    </div>
                  ) : null}
                </div>
              </div>
            )}
            {/* Una proposta per riga, sotto la risposta di Aura; la card non arriva al bordo destro (si legge meglio). */}
            {spostate.length > 0 ? (
              <div className="grid max-w-[860px] gap-1.5 md:pl-11">
                {spostate.map((idea) => (
                  <button
                    key={idea.id}
                    type="button"
                    onClick={() => document.getElementById(`idea-${idea.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" })}
                    className="flex w-fit items-center gap-1.5 rounded-xl border border-dashed px-3 py-2 text-left text-[13px] text-muted-foreground hover:text-foreground"
                  >
                    <ArrowDown className="size-3.5 shrink-0" aria-hidden />
                    <span>
                      Idea {numero.get(idea.id)} «{idea.titolo}»: la versione nuova è più sotto
                    </span>
                  </button>
                ))}
              </div>
            ) : null}
            {proposte.length > 0 ? (
              <div className="grid max-w-[860px] gap-3 md:pl-11">
                {proposte.map((idea, i) => (
                  <div key={idea.id} id={`idea-${idea.id}`} className="scroll-mt-24">
                    <CardIdea
                      idea={idea}
                      indice={i}
                      numero={numero.get(idea.id)}
                      versioni={versioni.get(idea.id)}
                      appenaCambiata={m.id === ultimaAura && (versioni.get(idea.id)?.length ?? 0) > 0}
                      occupato={occupato}
                      onSalva={onSalva}
                      onScarta={onScarta}
                      onWorkflow={onWorkflow}
                      onModifica={onModifica}
                      inModifica={ideaInModifica === idea.id}
                      onRipristina={onRipristina}
                      onCita={onCita}
                    />
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        );
      })}

      {pendente !== null ? (
        <>
          {pendente ? <BollaCliente testo={pendente} stile={pendenteStile} /> : null}
          <PensieroAura fasi={correnti.length > 0 ? FASI_INSIEME : undefined} />
        </>
      ) : null}

      <div ref={fineRef} />
    </div>
  );
}
