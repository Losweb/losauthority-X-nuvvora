import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { contaStorie, mixDelleStorie, NOME_GIORNO, type Giorno, type PianoStories } from "@stories-forma/forma";
import { Dettaglio } from "@/shared/components/layout/Dettaglio";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/lib/utils";
import { GiornoStories } from "./GiornoStories";
import { BarraMix } from "./MixStorie";

/** Una riga dell'angolo della settimana: etichetta piccola e testo. */
function Voce({ etichetta, testo }: { etichetta: string; testo: string }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">{etichetta}</dt>
      <dd className="text-[15px] leading-snug">{testo}</dd>
    </div>
  );
}

/**
 * Il piano della settimana (29/11/2026). In alto due righe chiuse («Angolo della settimana» e
 * «Da preparare»: si aprono al clic), poi i giorni come schede: se ne vede uno alla volta, il
 * primo aperto. Così la pagina mostra subito le storie e il resto resta a un clic (richiesta di
 * Wesley: meno testo all'inizio, gerarchia, spazio).
 */
export function SchedaPiano({ p, utente }: { p: PianoStories; utente: string }) {
  const giorni = (p.giorni ?? []).filter((g) => g.storie.length > 0);
  const [scelto, setScelto] = useState<Giorno | null>(null);
  const barra = useRef<HTMLDivElement>(null);
  const totale = contaStorie(p);
  const indice = Math.max(0, giorni.findIndex((g) => g.giorno === scelto));
  const giorno = giorni[indice];
  const dopo = giorni[indice + 1];

  /** Cambia giorno; se la barra è già attaccata in alto, riporta l'inizio del giorno in vista. */
  function apri(g: Giorno) {
    setScelto(g);
    const el = barra.current;
    // Sul telefono la barra del sito resta in alto (64 px): la barra dei giorni si attacca subito sotto.
    const alto = window.matchMedia("(min-width: 768px)").matches ? 8 : 72;
    if (el && el.getBoundingClientRect().top < alto) el.scrollIntoView({ block: "start" });
  }

  const haAngolo = !!(p.promessa || p.per_chi || p.segnale || p.regalo || p.strategia);
  const st = p.strategia;
  const reale = mixDelleStorie(giorni.flatMap((g) => g.storie));

  return (
    <div className="grid grid-cols-1 gap-5">
      {haAngolo || p.da_preparare?.length ? (
        <section className="max-w-[860px] divide-y rounded-2xl border bg-card/70 px-4 md:px-5">
          {haAngolo ? (
            <Dettaglio titolo="Angolo della settimana" riassunto={`${totale} storie`}>
              {st?.obiettivo ? (
                <p className="text-[15px]">
                  <span className="block text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">L'obiettivo della settimana</span>
                  <strong>{st.obiettivo}</strong>
                </p>
              ) : null}
              {p.promessa ? <p className="text-[18px] leading-snug font-bold">{p.promessa}</p> : null}
              <dl className="grid gap-3">
                {st?.diagnosi.length ? (
                  <div className="grid gap-1">
                    <dt className="text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">A che punto sei</dt>
                    <dd>
                      <ul className="grid list-disc gap-1 pl-5 text-[15px] leading-snug">
                        {st.diagnosi.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                ) : null}
                {st?.arco ? <Voce etichetta="Come va la settimana" testo={st.arco} /> : null}
                {p.mix || reale.contate ? (
                  <div className="grid gap-3">
                    {p.mix ? <BarraMix mix={p.mix} etichetta="Il mix che hai scelto" piccola /> : null}
                    {reale.contate ? <BarraMix mix={reale.mix} etichetta="Il mix nelle storie del piano" piccola /> : null}
                  </div>
                ) : null}
                {p.per_chi ? <Voce etichetta="A chi parla" testo={p.per_chi} /> : null}
                {p.segnale ? <Voce etichetta="Il segnale della settimana" testo={p.segnale} /> : null}
                {p.regalo ? <Voce etichetta={`Il regalo · parola ${p.regalo.parola}`} testo={p.regalo.cosa} /> : null}
              </dl>
              <p className="text-[13px] text-muted-foreground">In ogni storia: nel riquadro tratteggiato cosa riprendi, nell'etichetta il testo che scrivi sullo schermo.</p>
            </Dettaglio>
          ) : null}
          {p.da_preparare?.length ? (
            <Dettaglio titolo="Da preparare prima di partire" riassunto={`${p.da_preparare.length} cose`}>
              <ul className="grid list-disc gap-1.5 pl-5 text-[15px] leading-snug">
                {p.da_preparare.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </Dettaglio>
          ) : null}
        </section>
      ) : null}

      {giorni.length > 1 ? (
        <div ref={barra} role="tablist" aria-label="Giorni del piano" className="sticky top-(--header-h) z-10 -mx-4 flex scroll-mt-(--header-h) gap-1.5 overflow-x-auto bg-background/95 px-4 py-2.5 backdrop-blur-sm [scrollbar-width:none] md:top-0 md:-mx-1 md:scroll-mt-0 md:px-1">
          {giorni.map((g, i) => {
            const attivo = i === indice;
            return (
              <button
                key={g.giorno}
                type="button"
                role="tab"
                id={`scheda-${g.giorno}`}
                aria-selected={attivo}
                aria-controls="giorno-aperto"
                onClick={() => apri(g.giorno)}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-[14px] font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:py-2.5",
                  attivo ? "border-transparent bg-action text-on-action" : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {NOME_GIORNO[g.giorno]}
                <span className={cn("rounded-full px-1.5 text-[12px] tabular-nums", attivo ? "bg-on-action/20" : "bg-muted")}>{g.storie.length}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      {giorno ? (
        <div id="giorno-aperto" role={giorni.length > 1 ? "tabpanel" : undefined} aria-labelledby={giorni.length > 1 ? `scheda-${giorno.giorno}` : undefined} className="grid grid-cols-1 gap-6">
          <GiornoStories key={giorno.giorno} g={giorno} utente={utente} />
          {dopo ? (
            <Button variant="outline" className="h-auto min-h-10 w-full justify-between py-2 text-left whitespace-normal sm:w-auto sm:justify-self-start" onClick={() => apri(dopo.giorno)}>
              <span className="min-w-0">
                <span className="block text-[12px] font-normal text-muted-foreground">Giorno dopo</span>
                {NOME_GIORNO[dopo.giorno]}
                {dopo.titolo ? `: ${dopo.titolo}` : ""}
              </span>
              <ArrowRight aria-hidden />
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
