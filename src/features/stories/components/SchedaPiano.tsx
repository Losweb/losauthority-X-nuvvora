import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { contaStorie, NOME_GIORNO, type Giorno, type PianoStories } from "@stories-forma/forma";
import { Dettaglio } from "@/shared/components/layout/Dettaglio";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/lib/utils";
import { GiornoStories } from "./GiornoStories";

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
    if (el && el.getBoundingClientRect().top < 8) el.scrollIntoView({ block: "start" });
  }

  const haAngolo = !!(p.promessa || p.per_chi || p.segnale || p.regalo);

  return (
    <div className="grid grid-cols-1 gap-5">
      {haAngolo || p.da_preparare?.length ? (
        <section className="max-w-[860px] divide-y rounded-2xl border bg-card/70 px-4 md:px-5">
          {haAngolo ? (
            <Dettaglio titolo="Angolo della settimana" riassunto={`${totale} storie in ${giorni.length} giorni`}>
              {p.promessa ? <p className="text-[18px] leading-snug font-bold">{p.promessa}</p> : null}
              <dl className="grid gap-3">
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
        <div ref={barra} role="tablist" aria-label="Giorni del piano" className="sticky top-0 z-10 -mx-1 flex gap-1.5 overflow-x-auto bg-background/95 px-1 py-2.5 backdrop-blur-sm [scrollbar-width:none]">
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
            <Button variant="outline" className="justify-self-start" onClick={() => apri(dopo.giorno)}>
              {NOME_GIORNO[dopo.giorno]}
              {dopo.titolo ? `: ${dopo.titolo}` : ""} <ArrowRight aria-hidden />
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
