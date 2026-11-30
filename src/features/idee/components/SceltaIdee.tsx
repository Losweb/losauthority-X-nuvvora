import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ChevronRight, Lightbulb } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { useSidebarCompattaAttiva } from "@/shared/hooks/useSidebarCompatta";
import { cn } from "@/lib/utils";
import { ePaginaIdee, LIVELLI_IDEE } from "../livelli";

/**
 * La voce «Idee» del menu (30/11/2026): non porta a una pagina ma apre la finestra con i tre livelli
 * (Idea Script, Content Series, Mappa di idee). Stesso aspetto delle altre voci (`VoceNavSeto`),
 * attiva su tutte e tre le pagine.
 */
export function VoceIdee() {
  const [aperta, setAperta] = useState(false);
  const { pathname } = useLocation();
  const compatta = useSidebarCompattaAttiva();
  const attiva = ePaginaIdee(pathname);
  return (
    <>
      <button
        type="button"
        onClick={() => setAperta(true)}
        title={compatta ? "Idee" : undefined}
        aria-label={compatta ? "Idee" : undefined}
        aria-haspopup="dialog"
        className={cn(
          "relative flex h-10 shrink-0 items-center rounded-md text-sm leading-5 font-medium transition-colors",
          compatta ? "mx-auto w-10 justify-center" : "w-full gap-3 px-3 text-left",
          attiva ? "bg-surface-hover font-semibold text-foreground [&_svg]:text-foreground" : "text-muted-foreground hover:bg-surface hover:text-foreground",
        )}
      >
        <Lightbulb className="size-[18px] shrink-0 text-muted-foreground" strokeWidth={2} aria-hidden />
        {compatta ? null : <span className="min-w-0 flex-1 truncate">Idee</span>}
      </button>
      <SceltaIdeeDialog aperta={aperta} onChiudi={() => setAperta(false)} />
    </>
  );
}

function SceltaIdeeDialog({ aperta, onChiudi }: { aperta: boolean; onChiudi: () => void }) {
  return (
    <Dialog open={aperta} onOpenChange={(v) => (v ? null : onChiudi())}>
      <DialogContent className="gap-5 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Idee</DialogTitle>
          <DialogDescription>Da dove vuoi partire?</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-2">
          {LIVELLI_IDEE.map((l) => {
            const Icona = l.icona;
            return (
              <li key={l.chiave}>
                <Link
                  to={l.href}
                  onClick={onChiudi}
                  className="group flex items-center gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-foreground/25 hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground text-background">
                    <Icona className="size-5" aria-hidden />
                  </span>
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <span className="font-display text-[19px] leading-tight font-semibold text-foreground">{l.titolo}</span>
                    <span className="text-[13px] leading-snug text-muted-foreground">{l.descrizione}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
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
