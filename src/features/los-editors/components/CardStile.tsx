import { Film } from "lucide-react";
import type { StileLos } from "../hooks/useLosEditors";
import { BloccoDaCopiare } from "./BloccoDaCopiare";

/**
 * Uno stile di Los-editors: il video d'esempio a sinistra (copertina, si guarda con i controlli), a destra cosa fa,
 * formato e durata, cosa serve e la richiesta da copiare nel proprio Claude Code. Il metodo dello stile non è qui:
 * resta sul sito e lo applica il regista.
 */
export function CardStile({ stile }: { stile: StileLos }) {
  const verticale = stile.formato === "9:16";
  return (
    <article className="grid overflow-hidden rounded-lg border border-line bg-card shadow-xs md:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
      <div className="grid place-items-center bg-black">
        <div
          className={`grid w-full place-items-center ${verticale ? "aspect-[9/16] max-w-[300px] md:max-w-none" : "aspect-video"}`}
        >
          {stile.videoUrl ? (
            <video
              src={stile.videoUrl}
              poster={stile.copertinaUrl ?? undefined}
              controls
              playsInline
              preload="none"
              className="h-full w-full object-contain"
              aria-label={`Esempio dello stile ${stile.nome}`}
            />
          ) : stile.copertinaUrl ? (
            <img src={stile.copertinaUrl} alt={`Il video da cui è nato lo stile ${stile.nome}`} className="h-full w-full object-contain" loading="lazy" />
          ) : (
            <span className="grid justify-items-center gap-2 text-sm text-white/60">
              <Film className="size-6" aria-hidden />
              Esempio in arrivo
            </span>
          )}
        </div>
      </div>
      <div className="grid min-w-0 content-start gap-4 p-5 md:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-sans text-xl font-bold">{stile.nome}</h3>
          {stile.proprio ? (
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
              Da un tuo video
            </span>
          ) : null}
          {stile.stato === "in_prova" ? (
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
              In prova
            </span>
          ) : null}
        </div>
        <p className="max-w-prose text-[15px] leading-relaxed">
          {stile.descrizione}
        </p>
        <p className="text-[13px] text-muted-foreground">
          Formato {stile.formato}
          {stile.durata ? ` · ${stile.durata}` : ""}
        </p>
        {stile.serve.length ? (
          <div className="grid gap-1.5">
            <p className="text-sm font-medium">Cosa serve</p>
            <ul className="grid gap-1 text-[14px] leading-snug text-muted-foreground">
              {stile.serve.map((s) => (
                <li key={s}>· {s}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="grid gap-1.5">
          <p className="text-sm font-medium">Da chiedere al tuo Claude</p>
          <BloccoDaCopiare
            testo={`${stile.richiesta}[il testo o la cartella del video]`}
            etichetta="Copia richiesta"
          />
        </div>
      </div>
    </article>
  );
}
