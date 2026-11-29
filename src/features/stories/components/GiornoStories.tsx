import { NOME_GIORNO, type GiornoPiano, type RigaDopo } from "@stories-forma/forma";
import { cn } from "@/lib/utils";
import { TelefonoStoria } from "./TelefonoStoria";

/** La conversazione privata del dopo: le bolle di chi scrive e le note. */
function ConversazioneDopo({ righe }: { righe: RigaDopo[] }) {
  return (
    <section aria-label="Dopo: i messaggi privati" className="grid gap-3 rounded-2xl border bg-card/70 p-4 md:p-5">
      <h4 className="text-[15px] font-semibold">Dopo: i messaggi privati</h4>
      <div className="flex max-w-[560px] flex-col gap-1.5">
        {righe.map((r, i) =>
          r.chi === "nota" ? (
            <p key={i} className="py-0.5 text-[13px] text-muted-foreground">
              {r.testo}
            </p>
          ) : (
            <p key={i} className={cn("max-w-[88%] rounded-2xl px-3 py-1.5 text-[14px]", r.chi === "tu" ? "self-end bg-action text-on-action" : "self-start bg-muted")}>
              <span className="sr-only">{r.chi === "tu" ? "Tu: " : "Chi ti scrive: "}</span>
              {r.testo}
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
export function GiornoStories({ g, utente, senzaTitolo = false }: { g: GiornoPiano; utente: string; /** Il titolo è già scritto sopra (la scheda del calendario). */ senzaTitolo?: boolean }) {
  const totale = g.storie.length;
  return (
    <section className="grid gap-4">
      <header className="grid gap-1.5">
        <div className={cn("flex flex-wrap items-baseline gap-x-3 gap-y-1", senzaTitolo && "hidden")}>
          {/* Il giorno è già scritto nella scheda scelta sopra: qui basta il nome della sequenza. */}
          <h3 className="text-[20px] leading-tight font-bold">{g.titolo || NOME_GIORNO[g.giorno]}</h3>
          {g.per ? <span className="rounded-full border bg-card px-2.5 py-0.5 text-[12px] font-semibold">per {g.per}</span> : null}
        </div>
        {g.fine ? (
          <p className="text-[15px]">
            Alla fine la persona <strong>{g.fine}</strong>
          </p>
        ) : null}
        {g.reel ? <p className="text-[13px] text-muted-foreground">Reel del giorno: {g.reel}</p> : null}
      </header>

      <ol className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-x-4 gap-y-6">
        {g.storie.map((s, i) => (
          <li key={i} className="grid max-w-[270px] content-start gap-2.5">
            <TelefonoStoria s={s} indice={i} totale={totale} utente={utente} />
            <div className="grid gap-1.5 text-[13.5px] leading-snug">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-bold">
                  Storia {i + 1} di {totale}
                </span>
                {s.segnale ? <span className="rounded-full border bg-card px-2 py-px text-[11.5px] font-semibold">{s.segnale}</span> : null}
              </p>
              {s.formato ? <p className="text-muted-foreground">{s.formato}</p> : null}
              {s.voce ? (
                <p className="rounded-r-lg border-l-[3px] border-foreground/60 bg-card px-2.5 py-1.5">
                  <span className="mb-0.5 block text-[11px] font-semibold tracking-wide text-muted-foreground">COSA DICI</span>
                  {s.voce}
                </p>
              ) : null}
              {s.alternativa ? (
                <p className="rounded-r-lg border-l-[3px] border-border bg-card px-2.5 py-1.5">
                  <span className="mb-0.5 block text-[11px] font-semibold tracking-wide text-muted-foreground">ALTERNATIVA</span>
                  {s.alternativa}
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ol>

      {g.dopo.length ? <ConversazioneDopo righe={g.dopo} /> : null}
    </section>
  );
}
