import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, ShieldAlert, Sparkles } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/lib/utils";
import { angoliDi, ETICHETTA_CATEGORIA, spuntoLeva, type Leva } from "../types";

interface CardLevaProps {
  leva: Leva;
  numero: number;
  /** Cliente: «Usa questo angolo» porta in Idea Script. */
  conUsa?: boolean;
  azioni?: ReactNode;
}

/**
 * Un argomento leva (01/12/2026): cosa succede, il cuore della notizia (cosa sente la gente) e 3 angoli
 * diversi per agganciarla al proprio lavoro, ognuno con un esempio.
 */
export function CardLeva({ leva, numero, conUsa = false, azioni }: CardLevaProps) {
  const angoli = angoliDi(leva);
  const usabile = conUsa && !leva.delicata;
  return (
    <article className={cn("grid content-start gap-3 rounded-2xl border bg-card p-4 sm:p-5", leva.nascosta && "opacity-55")}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="grid size-6 place-items-center rounded-full bg-muted text-[12px] font-semibold tabular-nums">{numero}</span>
        <Badge variant="secondary">{ETICHETTA_CATEGORIA[leva.categoria] ?? "Attualità"}</Badge>
        {leva.delicata ? (
          <Badge variant="outline" className="gap-1 border-amber-500/60 text-amber-700 dark:text-amber-400">
            <ShieldAlert className="size-3" aria-hidden />
            Da trattare con rispetto
          </Badge>
        ) : null}
      </div>
      <h3 className="text-[18px] leading-snug font-bold">{leva.titolo}</h3>
      <p className="text-[14px] leading-relaxed">{leva.cosa_succede}</p>
      {leva.perche_se_ne_parla ? <p className="text-[13.5px] leading-relaxed text-muted-foreground">{leva.perche_se_ne_parla}</p> : null}

      {leva.cuore ? (
        <div className="grid gap-1 rounded-xl border-l-4 border-primary bg-primary/5 px-3.5 py-3">
          <p className="text-[11.5px] font-semibold tracking-wide text-primary uppercase">Il cuore della notizia</p>
          <p className="text-[15px] leading-snug font-semibold">{leva.cuore}</p>
          {leva.come_usarla ? <p className="text-[13.5px] leading-relaxed text-muted-foreground">{leva.come_usarla}</p> : null}
        </div>
      ) : leva.come_usarla ? (
        <p className="rounded-xl bg-muted/60 p-3 text-[13.5px] leading-relaxed">
          <span className="font-semibold">Come usarla: </span>
          {leva.come_usarla}
        </p>
      ) : null}

      {angoli.length > 0 ? (
        <ol className="grid gap-2">
          {angoli.map((a, i) => (
            <li key={i} className="grid gap-1.5 rounded-xl bg-muted/50 p-3">
              <p className="text-[12px] font-semibold text-muted-foreground">
                Angolo {i + 1} · {a.tipo}
              </p>
              <p className="text-[14px] leading-snug font-semibold">{a.idea}</p>
              <p className="text-[13.5px] leading-relaxed italic">«{a.esempio.replace(/^«|»$/g, "")}»</p>
              {usabile ? (
                <Button variant="outline" size="sm" className="justify-self-start" nativeButton={false} render={<Link to={`/area/crea-idee?spunto=${encodeURIComponent(spuntoLeva(leva, a))}`} />}>
                  <Sparkles aria-hidden />
                  Usa questo angolo
                </Button>
              ) : null}
            </li>
          ))}
        </ol>
      ) : usabile ? (
        <Button variant="outline" size="sm" className="justify-self-start" nativeButton={false} render={<Link to={`/area/crea-idee?spunto=${encodeURIComponent(spuntoLeva(leva))}`} />}>
          <Sparkles aria-hidden />
          Usala in un video
        </Button>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {leva.fonte_url ? (
          <a href={leva.fonte_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12.5px] text-muted-foreground underline-offset-2 hover:underline">
            <ExternalLink className="size-3.5" aria-hidden />
            {leva.fonte_nome ? `Fonte: ${leva.fonte_nome}` : "Fonte"}
          </a>
        ) : null}
        {azioni ? <div className="ml-auto flex items-center gap-1.5">{azioni}</div> : null}
      </div>
    </article>
  );
}
