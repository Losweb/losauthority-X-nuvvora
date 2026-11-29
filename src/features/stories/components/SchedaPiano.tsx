import { contaStorie, NOME_GIORNO, type PianoStories } from "@stories-forma/forma";
import { GiornoStories } from "./GiornoStories";

/** Una riga del quadro in alto: etichetta piccola e testo. */
function Voce({ etichetta, testo }: { etichetta: string; testo: string }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">{etichetta}</dt>
      <dd className="text-[15px] leading-snug">{testo}</dd>
    </div>
  );
}

/**
 * Il piano della settimana (29/11/2026): in alto la promessa e il perché, la riga dei
 * giorni per saltare, poi ogni giorno con le storie disegnate, in fondo cosa preparare.
 */
export function SchedaPiano({ p, utente }: { p: PianoStories; utente: string }) {
  const giorni = (p.giorni ?? []).filter((g) => g.storie.length > 0);
  const totale = contaStorie(p);
  return (
    <div className="grid gap-9">
      <section className="grid max-w-[860px] gap-4 rounded-2xl border bg-card/70 p-5 md:p-6">
        {p.promessa ? <p className="text-[20px] leading-snug font-bold">{p.promessa}</p> : null}
        <dl className="grid gap-3">
          {p.per_chi ? <Voce etichetta="A chi parla" testo={p.per_chi} /> : null}
          {p.segnale ? <Voce etichetta="Il segnale della settimana" testo={p.segnale} /> : null}
          {p.regalo ? <Voce etichetta={`Il regalo · parola ${p.regalo.parola}`} testo={p.regalo.cosa} /> : null}
        </dl>
        <p className="text-[13px] text-muted-foreground">
          {totale} storie in {giorni.length} giorni. Nel riquadro tratteggiato cosa riprendi, nell'etichetta il testo che scrivi sulla storia.
        </p>
      </section>

      {giorni.length > 1 ? (
        <nav aria-label="Giorni del piano" className="sticky top-0 z-10 -my-4 flex flex-wrap gap-1.5 bg-background/95 py-3 backdrop-blur-sm">
          {giorni.map((g) => (
            <a key={g.giorno} href={`#giorno-${g.giorno}`} className="rounded-full border bg-card px-3 py-1 text-[13px] transition-colors hover:bg-muted pointer-coarse:py-2">
              {NOME_GIORNO[g.giorno]} · {g.storie.length}
            </a>
          ))}
        </nav>
      ) : null}

      {giorni.map((g) => (
        <GiornoStories key={g.giorno} g={g} utente={utente} />
      ))}

      {p.da_preparare?.length ? (
        <section className="grid max-w-[860px] gap-3 rounded-2xl border bg-card/70 p-5 md:p-6">
          <h3 className="text-[17px] font-bold">Da preparare prima di partire</h3>
          <ul className="grid list-disc gap-1.5 pl-5 text-[15px] leading-snug">
            {p.da_preparare.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
