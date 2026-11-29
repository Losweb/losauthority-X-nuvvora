import type { Storia, TipoStoria } from "@stories-forma/forma";
import { cn } from "@/lib/utils";
import { ConSegnaposto } from "./ConSegnaposto";

/**
 * Lo sfondo del telefono per tipo di ripresa. È un'anteprima di Instagram: colori fissi,
 * uguali col tema chiaro e scuro del sito (come `ProfiloInstagram`).
 */
const SFONDO: Record<TipoStoria, string> = {
  pov: "bg-linear-to-br from-slate-600 to-slate-900 text-white",
  foto: "bg-linear-to-br from-stone-600 to-stone-900 text-white",
  lavagna: "bg-linear-to-br from-stone-100 to-stone-300 text-neutral-900",
  parlato: "bg-linear-to-br from-violet-900 to-neutral-900 text-white",
  schermo: "bg-linear-to-br from-teal-800 to-neutral-900 text-white",
  screenshot: "bg-linear-to-br from-zinc-600 to-zinc-900 text-white",
  testo: "bg-linear-to-br from-neutral-800 to-black text-white",
};

/**
 * Una storia come si vedrebbe sul telefono (29/11/2026): in alto le barrette e cosa si
 * riprende, al centro il testo scritto sulla storia, il sondaggio o i sottotitoli, in
 * basso la barra di risposta (con la parola da scrivere quando c'è).
 */
export function TelefonoStoria({ s, indice, totale, utente }: { s: Storia; indice: number; totale: number; utente: string }) {
  const chiara = s.tipo === "lavagna";
  return (
    <figure aria-label={`Storia ${indice + 1} di ${totale}`} className={cn("flex aspect-[9/16] w-full flex-col overflow-hidden rounded-[22px] shadow-md", SFONDO[s.tipo])}>
      <div className="flex gap-[3px] px-2.5 pt-2.5" aria-hidden>
        {Array.from({ length: totale }, (_, k) => (
          <span key={k} className={cn("h-[2.5px] flex-1 rounded-full", chiara ? "bg-neutral-900" : "bg-white", k > indice && "opacity-30")} />
        ))}
      </div>
      <div className="flex items-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold">
        <span className="size-5 shrink-0 rounded-full bg-amber-200" aria-hidden />
        <span className="truncate">{utente}</span>
      </div>
      <figcaption className={cn("mx-2.5 rounded-lg border border-dashed px-2 py-1.5 text-[11.5px] leading-snug", chiara ? "border-neutral-500" : "border-white/50")}>
        <span className="block text-[9.5px] font-bold tracking-wider opacity-75">COSA RIPRENDI</span>
        <ConSegnaposto testo={s.ripresa} />
      </figcaption>
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-2 px-3 py-2">
        {s.testo.map((t, i) => (
          <p key={i} className={cn("w-fit max-w-full rounded-md px-2 py-1 text-[13.5px] leading-tight font-bold break-words", chiara ? "bg-neutral-900 text-white" : "bg-white text-neutral-900")}>
            <ConSegnaposto testo={t} />
          </p>
        ))}
        {s.sondaggio ? (
          <div className="grid gap-1.5 rounded-xl bg-white p-2 text-[12.5px] text-neutral-900">
            <p className="text-center font-bold">
              <ConSegnaposto testo={s.sondaggio.domanda} />
            </p>
            <p className="rounded-lg border border-neutral-300 px-2 py-1.5 font-semibold">
              <ConSegnaposto testo={s.sondaggio.a} />
            </p>
            <p className="rounded-lg border border-neutral-300 px-2 py-1.5 font-semibold">
              <ConSegnaposto testo={s.sondaggio.b} />
            </p>
          </div>
        ) : null}
        {s.sottotitolo ? <p className="self-center rounded-sm bg-black/60 px-2 py-1 text-center text-[12px] leading-snug text-white">
            <ConSegnaposto testo={s.sottotitolo} />
          </p> : null}
      </div>
      <p className={cn("mx-2.5 mb-2.5 rounded-full border px-3 py-1.5 text-[11px]", chiara ? "border-neutral-500" : "border-white/60")}>
        {s.parola ? (
          <>
            Rispondi con <b className={cn("rounded-sm px-1", chiara ? "bg-neutral-900 text-white" : "bg-white text-neutral-900")}>{s.parola}</b>
          </>
        ) : (
          "Invia un messaggio"
        )}
      </p>
    </figure>
  );
}
