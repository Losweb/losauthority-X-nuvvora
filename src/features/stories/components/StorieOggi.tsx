import { useEffect, useRef, useState } from "react";
import { format, isToday, isYesterday, parseISO } from "date-fns";
import { it } from "date-fns/locale";
import { CalendarCheck, CalendarPlus, PenLine, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";
import { NOME_PILASTRO, type MixPilastri } from "@stories-forma/forma";
import { ComposerAura, PensieroAura } from "@/features/idee";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import { cn } from "@/lib/utils";
import { COLORE_PILASTRO } from "../pilastri";
import { BarraMix, MixStorie } from "./MixStorie";
import { AuraSfera } from "@/shared/components/brand/AuraSfera";
import { Button } from "@/shared/components/ui/button";
import { ErroreCaricamento, SkeletonBlocco } from "@/shared/components/layout/StatoCaricamento";
import { useChiediOggi, useStorieOggi, type IdeaOggi, type MessaggioOggi } from "../hooks/useStorieOggi";
import { GiornoStories } from "./GiornoStories";
import { PortaOggiDialog } from "./PortaOggiDialog";

const FASI = ["Leggo cosa fai oggi", "Scelgo il segnale che ti serve", "Scrivo le storie, una per una"] as const;

/** Gli spunti della chat vuota: riempiono il campo, il cliente li completa e manda. */
const SPUNTI = ["Non ho idee: proponimi tu", "Oggi ho una call con un cliente", "Oggi voglio far capire come lavoro", "Oggi voglio che qualcuno mi scriva"] as const;

function etichettaGiorno(iso: string) {
  const d = parseISO(iso);
  if (isToday(d)) return "Oggi";
  if (isYesterday(d)) return "Ieri";
  return format(d, "EEEE d MMMM", { locale: it });
}

function BollaCliente({ testo }: { testo: string }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-action px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-on-action">{testo}</p>
    </div>
  );
}

function BollaAura({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <AuraSfera dimensione={30} conNome={false} viva={false} className="mt-0.5 shrink-0" />
      <div className="grid min-w-0 flex-1 gap-3 pt-1 text-[15px] leading-relaxed">{children}</div>
    </div>
  );
}

/** Le tre strade proposte quando il cliente non ha idee: si sceglie con «Scrivi questa». */
function IdeeProposte({ idee, onScegli, occupato }: { idee: IdeaOggi[]; onScegli: (idea: IdeaOggi) => void; occupato: boolean }) {
  return (
    <ol className="grid gap-2.5 md:ml-[42px]">
      {idee.map((idea, i) => (
        <li key={i} className="grid gap-2 rounded-2xl border bg-card/70 p-4">
          {idea.pilastro ? (
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border bg-card px-2 py-0.5 text-[12px] font-semibold">
              <span className={cn("size-2 rounded-full", COLORE_PILASTRO[idea.pilastro])} aria-hidden />
              {NOME_PILASTRO[idea.pilastro]}
            </span>
          ) : null}
          <p className="flex items-baseline gap-2 text-[16px] leading-snug font-bold">
            <span className="text-muted-foreground tabular-nums">{i + 1}.</span>
            {idea.titolo}
          </p>
          {idea.perche ? <p className="text-[14px] leading-snug text-muted-foreground">{idea.perche}</p> : null}
          <p className="text-[14px] leading-snug">
            <span className="font-semibold">Cosa giri: </span>
            {idea.scena}
          </p>
          <Button variant="outline" className="mt-1 w-full sm:w-fit" disabled={occupato} onClick={() => onScegli(idea)}>
            <PenLine aria-hidden /> Scrivi questa
          </Button>
        </li>
      ))}
    </ol>
  );
}

/** Una risposta di Aura: le due righe e il set con «Porta nel calendario», oppure le tre idee. */
function RispostaAura({ m, utente, onPorta, onRiprova, onScegli, occupato }: { m: MessaggioOggi; utente: string; onPorta: () => void; onRiprova: () => void; onScegli: (idea: IdeaOggi) => void; occupato: boolean }) {
  if (m.stato === "errore") {
    return (
      <BollaAura>
        <p className="text-muted-foreground">Non sono riuscita a scrivere le storie.</p>
        <Button variant="outline" size="sm" className="w-fit" disabled={occupato} onClick={onRiprova}>
          <RotateCcw aria-hidden /> Riprova
        </Button>
      </BollaAura>
    );
  }
  return (
    <div className="grid gap-3">
      {m.testo ? (
        <BollaAura>
          <p>{m.testo}</p>
        </BollaAura>
      ) : null}
      {/* Il set prende tutta la larghezza sul telefono; da md in poi sta allineato al testo di Aura. */}
      {m.giorno ? (
        <div className="grid min-w-0 gap-3 rounded-2xl border bg-card/70 p-3 md:ml-[42px] md:p-4">
          <GiornoStories g={m.giorno} utente={utente} compatto />
          <div className="flex flex-wrap items-center gap-2 border-t pt-3">
            {m.calendario_id ? (
              <>
                <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold">
                  <CalendarCheck className="size-4" aria-hidden /> Nel calendario
                </span>
                <Link to="/area/workflow?tipo=stories" className="text-[13.5px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                  Apri il calendario
                </Link>
              </>
            ) : (
              <Button className="w-full sm:w-auto" onClick={onPorta}>
                <CalendarPlus aria-hidden /> Porta nel calendario
              </Button>
            )}
          </div>
        </div>
      ) : null}
      {!m.giorno && m.idee?.length ? <IdeeProposte idee={m.idee} onScegli={onScegli} occupato={occupato} /> : null}
    </div>
  );
}

/**
 * «Storie per oggi» (29/11/2026, richiesta di Wesley: «creami un set di storie per oggi, e questo
 * glielo dà in chat direttamente; se lo vuole usare lo porta in calendario»). Se il cliente non ha idee
 * Aura propone 3 strade (varianti sul calendario, o idee dalle sue informazioni) e lui ne sceglie una. Una chat sola: il
 * cliente dice cosa fa oggi (o «fai tu»), Aura risponde con due righe e il set disegnato come sul
 * telefono; si chiede una modifica scrivendo ancora. I messaggi sono divisi per giorno.
 */
export function StorieOggi({ clienteId, utente, nome, mix, onMix }: { clienteId: string; utente: string; nome?: string; mix: MixPilastri; onMix: (m: MixPilastri) => void }) {
  const messaggi = useStorieOggi(clienteId);
  const chiedi = useChiediOggi(clienteId);
  const [inAttesa, setInAttesa] = useState<string | null>(null);
  const [spunto, setSpunto] = useState<string>();
  const [daPortare, setDaPortare] = useState<MessaggioOggi | null>(null);
  const fine = useRef<HTMLDivElement>(null);

  const lista = messaggi.data ?? [];
  // Se la chat riletta ha già la riga di Aura in corso, la bolla «in attesa» locale non serve più.
  const inCorsoNelDb = lista.some((m) => m.stato === "in_corso");
  const pendente = inAttesa !== null && !inCorsoNelDb ? inAttesa : null;
  const auraScrive = chiedi.isPending || inCorsoNelDb;
  const vuota = messaggi.data !== undefined && lista.length === 0 && pendente === null;
  const conSet = lista.some((m) => m.giorno);

  useEffect(() => {
    if (lista.length || pendente) fine.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [lista.length, pendente]);

  function manda(testo: string) {
    setInAttesa(testo);
    chiedi.mutate({ richiesta: testo, mix }, {
      onSettled: () => setInAttesa(null),
      // Se fallisce il testo torna nel campo: basta un Invio per rimandarlo.
      onError: () => setSpunto(testo),
    });
  }
  function riprova(m: MessaggioOggi) {
    const i = lista.findIndex((x) => x.id === m.id);
    const domanda = [...lista.slice(0, i)].reverse().find((x) => x.ruolo === "cliente");
    manda(domanda?.testo || "fai tu");
  }

  if (messaggi.isLoading) return <SkeletonBlocco altezza="h-64" />;
  if (messaggi.isError) return <ErroreCaricamento />;

  return (
    <section aria-label="Storie per oggi" className="grid w-full max-w-[880px] gap-6">
      <Popover>
        <PopoverTrigger render={<button type="button" className="grid w-full gap-1 rounded-xl border bg-card/70 px-4 py-2.5 text-left transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:max-w-[460px]" />}>
          <span className="flex items-center justify-between text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
            Il tuo mix <span className="text-[13px] font-semibold tracking-normal text-foreground normal-case underline underline-offset-2">Cambia</span>
          </span>
          <BarraMix mix={mix} piccola />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[min(26rem,calc(100vw-2rem))] gap-3 p-4">
          <p className="text-[14px] font-semibold">Quanto spazio a valore, connessione e vendita</p>
          <MixStorie mix={mix} onChange={onMix} />
        </PopoverContent>
      </Popover>

      {vuota ? (
        <div className="grid gap-5 rounded-2xl border bg-card/70 p-6 md:p-8">
          <div className="flex items-start gap-4">
            <AuraSfera dimensione={56} conNome={false} />
            <div className="grid gap-2">
              <h2 className="text-[22px] leading-tight font-bold">{nome ? `${nome}, cosa fai oggi?` : "Cosa fai oggi?"}</h2>
              <p className="text-[15px] leading-relaxed text-muted-foreground">
                Dimmi cosa fai oggi o cosa vuoi far arrivare a chi ti segue: ti preparo le storie, una per una, e se ti piacciono le porti nel calendario. Se non hai idee, ti propongo io tre strade.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 border-t pt-5">
            {SPUNTI.map((s) => (
              <Button key={s} variant="outline" size="sm" className="h-auto min-h-8 py-1.5 whitespace-normal" onClick={() => setSpunto(s)}>
                {s}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid gap-6" aria-live="polite">
          {lista.map((m, i) => {
            const giorno = etichettaGiorno(m.created_at);
            const nuovoGiorno = i === 0 || etichettaGiorno(lista[i - 1].created_at) !== giorno;
            return (
              <div key={m.id} className="grid gap-6">
                {nuovoGiorno ? (
                  <p className="flex items-center gap-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">{giorno}</p>
                ) : null}
                {m.ruolo === "cliente" ? (
                  <BollaCliente testo={m.testo} />
                ) : m.stato === "in_corso" ? (
                  <PensieroAura fasi={FASI} stima="Di solito meno di un minuto." intervalloMs={9000} />
                ) : (
                  <RispostaAura m={m} utente={utente} occupato={auraScrive} onPorta={() => setDaPortare(m)} onRiprova={() => riprova(m)} onScegli={(idea) => manda(`Scrivimi le storie di questa idea: «${idea.titolo}»`)} />
                )}
              </div>
            );
          })}
          {pendente !== null ? (
            <>
              <BollaCliente testo={pendente} />
              <PensieroAura fasi={FASI} stima="Di solito meno di un minuto." intervalloMs={9000} />
            </>
          ) : null}
        </div>
      )}
      <div ref={fine} />

      <div className="sticky bottom-0 z-10 bg-linear-to-t from-background from-70% to-transparent pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <ComposerAura
          auraViva={!vuota}
          inAttesa={auraScrive}
          onInvia={manda}
          suggerito={spunto}
          onSuggeritoUsato={() => setSpunto(undefined)}
          placeholder={conSet ? "Chiedi una modifica o altre storie" : "Cosa fai o cosa vuoi trasmettere oggi?"}
        />
      </div>

      <PortaOggiDialog key={daPortare?.id ?? "chiuso"} clienteId={clienteId} messaggio={daPortare} onChiudi={() => setDaPortare(null)} onFatto={() => setDaPortare(null)} />
    </section>
  );
}
