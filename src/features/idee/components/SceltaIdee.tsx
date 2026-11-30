import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ChevronRight, Lightbulb } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import { useSidebarCompattaAttiva } from "@/shared/hooks/useSidebarCompatta";
import { cn } from "@/lib/utils";
import { ePaginaIdee, LIVELLI_IDEE } from "../livelli";

/** Le righe del menu: stesso stile del «+» della chat (`MenuPiu`). */
const VOCE = "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[14px] transition-colors outline-none hover:bg-muted focus-visible:bg-muted pointer-coarse:py-2.5";

/**
 * La voce «Idee» del menu (30/11/2026): non porta a una pagina ma apre i tre livelli (Idea Script,
 * Content Series, Mappa di idee). Prima era una finestra al centro dello schermo; Wesley, lo stesso
 * giorno: «deve uscire una finestra simile a quella del "+" nella chat, non invasiva» → un piccolo
 * menu accanto alla voce. Stesso aspetto delle altre voci (`VoceNavSeto`), attiva su tutte e tre le pagine.
 */
export function VoceIdee() {
  const [aperta, setAperta] = useState(false);
  const { pathname } = useLocation();
  const compatta = useSidebarCompattaAttiva();
  const attiva = ePaginaIdee(pathname);
  return (
    <Popover open={aperta} onOpenChange={setAperta}>
      <PopoverTrigger
        title={compatta ? "Idee" : undefined}
        aria-label={compatta ? "Idee" : undefined}
        className={cn(
          "relative flex h-10 shrink-0 items-center rounded-md text-sm leading-5 font-medium transition-colors",
          compatta ? "mx-auto w-10 justify-center" : "w-full gap-3 px-3 text-left",
          attiva || aperta ? "bg-surface-hover font-semibold text-foreground [&_svg]:text-foreground" : "text-muted-foreground hover:bg-surface hover:text-foreground",
        )}
      >
        <Lightbulb className="size-[18px] shrink-0 text-muted-foreground" strokeWidth={2} aria-hidden />
        {compatta ? null : <span className="min-w-0 flex-1 truncate">Idee</span>}
        {compatta ? null : <ChevronRight className={cn("size-4 shrink-0 transition-transform", aperta && "rotate-90 md:rotate-0")} aria-hidden />}
      </PopoverTrigger>
      <PopoverContent side="right" align="start" sideOffset={8} className="w-[min(18.5rem,calc(100vw-2rem))] gap-0 p-1.5">
        <ul className="grid">
          {LIVELLI_IDEE.map((l) => {
            const Icona = l.icona;
            const qui = pathname === l.href;
            return (
              <li key={l.chiave}>
                <Link to={l.href} onClick={() => setAperta(false)} aria-current={qui ? "page" : undefined} className={cn(VOCE, qui && "bg-muted")}>
                  <Icona className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="grid min-w-0 flex-1">
                    <span className="font-semibold">{l.titolo}</span>
                    <span className="line-clamp-2 text-[12.5px] leading-snug text-muted-foreground">{l.descrizione}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

/** In cima alle tre pagine: si passa da un livello all'altro senza riaprire il menu. */
export function LivelliIdee({ className }: { className?: string }) {
  return (
    <nav aria-label="Livelli delle idee" className={cn("grid w-full grid-cols-3 gap-1 rounded-full border bg-card p-1 sm:inline-flex sm:w-fit", className)}>
      {LIVELLI_IDEE.map((l) => {
        const Icona = l.icona;
        return (
          <NavLink
            key={l.chiave}
            to={l.href}
            aria-label={l.titolo}
            className={({ isActive }) =>
              cn(
                "inline-flex h-8 min-w-0 items-center justify-center gap-1.5 rounded-full px-2 text-[13px] font-medium whitespace-nowrap transition-colors sm:px-3 pointer-coarse:h-10",
                isActive ? "bg-foreground text-background" : "text-muted-foreground hover:bg-surface hover:text-foreground",
              )
            }
          >
            {/* Sul telefono solo il nome (corto): le tre pastiglie stanno in una riga. */}
            <Icona className="hidden size-3.5 shrink-0 sm:block" aria-hidden />
            <span className="truncate sm:hidden">{l.corto}</span>
            <span className="hidden sm:inline">{l.titolo}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
