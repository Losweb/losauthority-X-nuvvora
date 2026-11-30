import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Layers, RotateCcw } from "lucide-react";
import { NOME_PONTE, type Serie } from "@serie-forma/forma";
import { linkCreaIdee } from "@/features/idee";
import { Button } from "@/shared/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/shared/components/ui/sheet";
import { EtichetteLavoro } from "./CardSerie";

function Blocco({ titolo, children }: { titolo: string; children: ReactNode }) {
  return (
    <section className="grid gap-1.5">
      <h4 className="text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">{titolo}</h4>
      <div className="text-[15px] leading-relaxed">{children}</div>
    </section>
  );
}

interface Props {
  serie: Serie | null;
  occupato: boolean;
  onChiudi: () => void;
  onStile: () => void;
  onRiscrivi: () => void;
}

/** La scheda completa di una serie: quello che serve per girarla da domani (30/11/2026). */
export function SchedaSerieSheet({ serie, occupato, onChiudi, onStile, onRiscrivi }: Props) {
  const k = serie?.scheda;
  return (
    <Sheet open={!!serie} onOpenChange={(v) => (v ? null : onChiudi())}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[640px]">
        {serie && k ? (
          <div className="grid gap-6 p-5 md:p-7">
            <SheetHeader className="gap-2 p-0">
              <EtichetteLavoro lavori={serie.lavori} />
              <SheetTitle className="font-display text-[28px] leading-tight font-semibold">{serie.nome}</SheetTitle>
              <SheetDescription className="text-[15px] leading-relaxed text-foreground">{serie.gioco}</SheetDescription>
              <p className="text-[13px] text-muted-foreground">
                {NOME_PONTE[serie.ponte]}
                {serie.a_chi ? ` · per ${serie.a_chi}` : ""}
              </p>
            </SheetHeader>

            {k.apertura ? (
              <div className="rounded-xl bg-foreground px-4 py-3 text-background">
                <p className="text-[12px] opacity-70">Apertura fissa, uguale in ogni puntata</p>
                <p className="text-[17px] leading-snug font-medium">{k.apertura}</p>
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              {k.fisso ? <Blocco titolo="Cosa resta fisso">{k.fisso}</Blocco> : null}
              {k.cambia ? <Blocco titolo="Cosa cambia">{k.cambia}</Blocco> : null}
            </div>

            {k.scaletta.length ? (
              <Blocco titolo={`La scaletta${k.secondi ? `, circa ${k.secondi} secondi` : ""}`}>
                <ol className="grid gap-1.5">
                  {k.scaletta.map((p, i) => (
                    <li key={p} className="flex gap-3">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full border text-[12px] font-semibold">{i + 1}</span>
                      <span>{p}</span>
                    </li>
                  ))}
                </ol>
              </Blocco>
            ) : null}

            {k.perche_ferma ? <Blocco titolo="Perché ferma chi guarda">{k.perche_ferma}</Blocco> : null}
            {k.si_porta_via ? <Blocco titolo="Cosa si porta via">{k.si_porta_via}</Blocco> : null}
            {k.dove_porta ? <Blocco titolo="Dove lo porta">{k.dove_porta}</Blocco> : null}

            {k.puntate.length ? (
              <Blocco titolo="Le prime puntate">
                <ul className="grid gap-1.5">
                  {k.puntate.map((p) => (
                    <li key={p} className="flex gap-2">
                      <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-muted-foreground" aria-hidden />
                      {p}
                    </li>
                  ))}
                </ul>
              </Blocco>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              {k.come_si_gira ? <Blocco titolo="Come si gira">{k.come_si_gira}</Blocco> : null}
              {k.commenti ? <Blocco titolo="Richiesta nei commenti">{k.commenti}</Blocco> : null}
              {k.porta ? <Blocco titolo="Porta">{k.porta}</Blocco> : null}
              {k.come_capisci ? <Blocco titolo="Come capisci se funziona">{k.come_capisci}</Blocco> : null}
            </div>

            {k.attenzioni.length ? (
              <Blocco titolo="Attenzioni">
                <ul className="grid gap-1 text-[14px]">
                  {k.attenzioni.map((a) => (
                    <li key={a}>· {a}</li>
                  ))}
                </ul>
              </Blocco>
            ) : null}

            <div className="sticky bottom-0 -mx-5 flex flex-wrap gap-2 border-t bg-background/95 px-5 py-3 backdrop-blur-sm md:-mx-7 md:px-7">
              {serie.stile_id ? (
                <Link to={linkCreaIdee(serie.stile_id)} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-sm font-medium text-background">
                  Scrivi una puntata in Idea Script <ArrowRight className="size-4" aria-hidden />
                </Link>
              ) : (
                <Button disabled={occupato} onClick={onStile}>
                  <Layers aria-hidden /> Usa come stile
                </Button>
              )}
              <Button variant="outline" disabled={occupato} onClick={onRiscrivi}>
                <RotateCcw aria-hidden /> Riscrivi la scheda
              </Button>
            </div>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
