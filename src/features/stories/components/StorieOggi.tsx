import { useEffect, useRef, useState } from "react";
import { format, isToday, isYesterday, parseISO } from "date-fns";
import { it } from "date-fns/locale";
import { CalendarCheck, CalendarPlus, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";
import { ComposerAura, PensieroAura } from "@/features/idee";
import { AuraSfera } from "@/shared/components/brand/AuraSfera";
import { Button } from "@/shared/components/ui/button";
import { ErroreCaricamento, SkeletonBlocco } from "@/shared/components/layout/StatoCaricamento";
import { useChiediOggi, useStorieOggi, type MessaggioOggi } from "../hooks/useStorieOggi";
import { GiornoStories } from "./GiornoStories";
import { PortaOggiDialog } from "./PortaOggiDialog";

const FASI = ["Leggo cosa fai oggi", "Scelgo il segnale che ti serve", "Scrivo le storie, una per una"] as const;

/** Gli spunti della chat vuota: riempiono il campo, il cliente li completa e manda. */
const SPUNTI = ["Fai tu: scegli tu cosa mi serve oggi", "Oggi ho una call con un cliente", "Oggi lavoro al computer tutto il giorno", "Voglio che oggi qualcuno mi scriva"] as const;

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

/** Una risposta di Aura: le due righe e, se c'è, il set con «Porta nel calendario». */
function RispostaAura({ m, utente, onPorta, onRiprova, occupato }: { m: MessaggioOggi; utente: string; onPorta: () => void; onRiprova: () => void; occupato: boolean }) {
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
    </div>
  );
}

/**
 * «Storie per oggi» (29/11/2026, richiesta di Wesley: «creami un set di storie per oggi, e questo
 * glielo dà in chat direttamente; se lo vuole usare lo porta in calendario»). Una chat sola: il
 * cliente dice cosa fa oggi (o «fai tu»), Aura risponde con due righe e il set disegnato come sul
 * telefono; si chiede una modifica scrivendo ancora. I messaggi sono divisi per giorno.
 */
export function StorieOggi({ clienteId, utente, nome }: { clienteId: string; utente: string; nome?: string }) {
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
    chiedi.mutate(testo, {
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
      {vuota ? (
        <div className="grid gap-5 rounded-2xl border bg-card/70 p-6 md:p-8">
          <div className="flex items-start gap-4">
            <AuraSfera dimensione={56} conNome={false} />
            <div className="grid gap-2">
              <h2 className="text-[22px] leading-tight font-bold">{nome ? `${nome}, cosa fai oggi?` : "Cosa fai oggi?"}</h2>
              <p className="text-[15px] leading-relaxed text-muted-foreground">
                Dimmi cosa fai oggi e ti preparo le storie da pubblicare, una per una. Se ti piacciono le porti nel calendario. Se non sai cosa dire, scrivi «fai tu».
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
                  <RispostaAura m={m} utente={utente} occupato={auraScrive} onPorta={() => setDaPortare(m)} onRiprova={() => riprova(m)} />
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
          placeholder={conSet ? "Chiedi una modifica o altre storie" : "Cosa fai oggi? O scrivi «fai tu»"}
        />
      </div>

      <PortaOggiDialog key={daPortare?.id ?? "chiuso"} clienteId={clienteId} messaggio={daPortare} onChiudi={() => setDaPortare(null)} onFatto={() => setDaPortare(null)} />
    </section>
  );
}
