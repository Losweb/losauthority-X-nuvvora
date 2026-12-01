import { Check } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import type { Tappa } from "../../hooks/usePercorso";

/**
 * Il percorso in una linea con i punti (01/12/2026, Wesley: «il percorso si vede in una linea con i
 * punti»): un punto per tappa, verde con la spunta se fatta, pieno e più grande se è quella di adesso,
 * vuoto se viene dopo. Le tappe fatte e quella di adesso si aprono toccandole.
 */
export function LineaPercorso({ tappe }: { tappe: Tappa[] }) {
  const ora = tappe.findIndex((t) => t.stato === "ora");
  const fino = ora === -1 ? tappe.length - 1 : ora;
  const quota = tappe.length > 1 ? (fino / (tappe.length - 1)) * 100 : 0;
  return (
    <nav aria-label="Il tuo percorso" className="relative px-1 pt-1">
      {/* La linea passa al centro dei punti: grigia, e colorata fino alla tappa di adesso. */}
      <div aria-hidden className="absolute top-[18px] right-[calc(100%/(var(--n)*2))] left-[calc(100%/(var(--n)*2))] h-0.5 rounded-full bg-line-strong" style={{ ["--n" as string]: tappe.length }}>
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${quota}%` }} />
      </div>
      <ol className="relative grid" style={{ gridTemplateColumns: `repeat(${tappe.length}, minmax(0, 1fr))` }}>
        {tappe.map((t, i) => {
          const punto = (
            <>
              <span
                className={cn(
                  "grid place-items-center rounded-full text-[12px] font-semibold ring-4 ring-background transition-transform",
                  t.stato === "fatta" && "size-8 bg-status-active text-white",
                  t.stato === "ora" && "size-9 bg-primary text-primary-foreground shadow-md",
                  t.stato === "dopo" && "size-8 border-2 border-line-strong bg-background text-muted-foreground",
                )}
              >
                {t.stato === "fatta" ? <Check className="size-4" strokeWidth={3} aria-hidden /> : i + 1}
              </span>
              <span lang="it" className={cn("line-clamp-3 w-full hyphens-auto text-center text-[10.5px] leading-tight break-words sm:text-[12.5px]", t.stato === "dopo" ? "text-muted-foreground" : "font-semibold text-foreground")}>{t.titolo}</span>
              <span className="sr-only">{t.stato === "fatta" ? "fatta" : t.stato === "ora" ? "adesso" : "viene dopo"}</span>
            </>
          );
          const classi = "flex w-full min-w-0 flex-col items-center gap-1.5 px-0.5";
          return (
            <li key={t.chiave} aria-current={t.stato === "ora" ? "step" : undefined} className="flex justify-center">
              {t.stato === "dopo" ? (
                <div className={classi}>{punto}</div>
              ) : (
                <Link to={t.href} className={cn(classi, "rounded-lg hover:[&>span:first-child]:scale-110")}>
                  {punto}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
