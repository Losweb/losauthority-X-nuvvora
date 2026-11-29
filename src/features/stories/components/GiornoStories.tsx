import { Clock } from "lucide-react";
import { contaSegnaposto, NOME_GIORNO, type GiornoPiano, type RigaDopo } from "@stories-forma/forma";
import { cn } from "@/lib/utils";
import { Dettaglio } from "@/shared/components/layout/Dettaglio";
import { ConSegnaposto } from "./ConSegnaposto";
import { TelefonoStoria } from "./TelefonoStoria";

/** La conversazione privata del dopo: le bolle di chi scrive e le note. */
function ConversazioneDopo({ righe, titolo = true }: { righe: RigaDopo[]; titolo?: boolean }) {
  return (
    <section aria-label="Dopo: i messaggi privati" className={cn("grid gap-3", titolo && "rounded-2xl border bg-card/70 p-4 md:p-5")}>
      {titolo ? <h4 className="text-[15px] font-semibold">Dopo: i messaggi privati</h4> : null}
      <div className="flex max-w-[560px] flex-col gap-1.5">
        {righe.map((r, i) =>
          r.chi === "nota" ? (
            <p key={i} className="py-0.5 text-[13px] text-muted-foreground">
              <ConSegnaposto testo={r.testo} />
            </p>
          ) : (
            <p key={i} className={cn("max-w-[88%] rounded-2xl px-3 py-1.5 text-[14px]", r.chi === "tu" ? "self-end bg-action text-on-action" : "self-start bg-muted")}>
              <span className="sr-only">{r.chi === "tu" ? "Tu: " : "Chi ti scrive: "}</span>
              <ConSegnaposto testo={r.testo} />
            </p>
          ),
        )}
      </div>
    </section>
  );
}

/**
 * Un giorno del piano: titolo della sequenza, a chi parla, cosa deve succedere alla fine,
 * poi le storie disegnate una per una e la conversazione del dopo.
 */
export function GiornoStories({
  g,
  utente,
  senzaTitolo = false,
  compatto = false,
}: {
  g: GiornoPiano;
  utente: string;
  /** Il titolo è già scritto sopra (la scheda del calendario). */
  senzaTitolo?: boolean;
  /** Dentro la chat «Storie per oggi» (29/11/2026): i telefoni in una striscia che scorre di lato e il dopo chiuso. */
  compatto?: boolean;
}) {
  const totale = g.storie.length;
  const daCompletare = contaSegnaposto(g);
  return (
    <section className={cn("grid", compatto ? "min-w-0 gap-3" : "gap-4")}>
      <header className="grid gap-1.5">
        <div className={cn("flex flex-wrap items-baseline gap-x-3 gap-y-1", senzaTitolo && "hidden")}>
          {/* Il giorno è già scritto nella scheda scelta sopra: qui basta il nome della sequenza. */}
          <h3 className={cn("leading-tight font-bold", compatto ? "text-[17px]" : "text-[20px]")}>{g.titolo || NOME_GIORNO[g.giorno]}</h3>
          {g.per ? <span className="rounded-full border bg-card px-2.5 py-0.5 text-[12px] font-semibold">per {g.per}</span> : null}
        </div>
        {g.fine ? (
          <p className="text-[15px]">
            Alla fine la persona <strong>{g.fine}</strong>
          </p>
        ) : null}
        {g.reel ? <p className="text-[13px] text-muted-foreground">Reel del giorno: {g.reel}</p> : null}
        {daCompletare ? (
          <p className="flex w-fit items-center gap-2 rounded-lg bg-amber-100 px-2.5 py-1 text-[13px] text-neutral-900">
            <span className="size-2 rounded-full bg-amber-500" aria-hidden />
            {daCompletare === 1 ? "Una parte da completare con le tue cose (in giallo) prima di pubblicare." : `${daCompletare} parti da completare con le tue cose (in giallo) prima di pubblicare.`}
          </p>
        ) : null}
      </header>

      <ol
        className={cn(
          compatto
            ? "-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]"
            : "grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-x-4 gap-y-6",
        )}
      >
        {g.storie.map((s, i) => (
          <li key={i} className={cn("grid content-start gap-2.5", compatto ? "w-[180px] shrink-0 snap-start sm:w-[200px]" : "max-w-[270px]")}>
            <TelefonoStoria s={s} indice={i} totale={totale} utente={utente} />
            <div className="grid gap-1.5 text-[13.5px] leading-snug">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-bold">
                  Storia {i + 1} di {totale}
                </span>
                {s.segnale ? <span className="rounded-full border bg-card px-2 py-px text-[11.5px] font-semibold">{s.segnale}</span> : null}
              </p>
              {s.quando ? (
                <p className="flex items-center gap-1.5 font-semibold">
                  <Clock className="size-3.5 shrink-0" aria-hidden /> {s.quando}
                </p>
              ) : null}
              {s.formato ? <p className="text-muted-foreground">{s.formato}</p> : null}
              {s.fonte ? <p className="text-[12.5px] text-muted-foreground">Da: {s.fonte}</p> : null}
              {s.voce ? (
                <p className="rounded-r-lg border-l-[3px] border-foreground/60 bg-card px-2.5 py-1.5">
                  <span className="mb-0.5 block text-[11px] font-semibold tracking-wide text-muted-foreground">COSA DICI</span>
                  <ConSegnaposto testo={s.voce} />
                </p>
              ) : null}
              {s.alternativa ? (
                <p className="rounded-r-lg border-l-[3px] border-border bg-card px-2.5 py-1.5">
                  <span className="mb-0.5 block text-[11px] font-semibold tracking-wide text-muted-foreground">ALTERNATIVA</span>
                  <ConSegnaposto testo={s.alternativa} />
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ol>

      {g.dopo.length ? (
        compatto ? (
          <Dettaglio titolo="Dopo: i messaggi privati" riassunto={`${g.dopo.length} righe`} className="border-t">
            <ConversazioneDopo righe={g.dopo} titolo={false} />
          </Dettaglio>
        ) : (
          <ConversazioneDopo righe={g.dopo} />
        )
      ) : null}
    </section>
  );
}
