import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Palette, Plus, Settings2 } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/shared/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import type { Stile } from "../types";

interface MenuPiuProps {
  /** Gli stili pronti del cliente. */
  stili: Stile[];
  stileScelto: Stile | null;
  onScegli: (stile: Stile) => void;
  disabilitato?: boolean;
}

const VOCE = "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[14px] transition-colors outline-none hover:bg-muted focus-visible:bg-muted pointer-coarse:py-2.5";

/**
 * Il tasto «+» del composer (29/11/2026, richiesta di Wesley: «un tasto + come su Claude: si apre la finestra
 * con le opzioni, una sarà Stile, dove si aprono gli stili salvati, oltre che con "/"»). Due viste nella
 * stessa finestra: le opzioni, poi l'elenco degli stili. Nuove opzioni si aggiungono alla prima vista.
 */
export function MenuPiu({ stili, stileScelto, onScegli, disabilitato = false }: MenuPiuProps) {
  const [aperto, setAperto] = useState(false);
  const [vista, setVista] = useState<"opzioni" | "stili">("opzioni");

  return (
    <Popover
      open={aperto}
      onOpenChange={(v) => {
        setAperto(v);
        if (!v) setVista("opzioni");
      }}
    >
      <PopoverTrigger render={<Button type="button" size="icon" variant="outline" aria-label="Altre opzioni" title="Altre opzioni" disabled={disabilitato} className="rounded-full text-muted-foreground" />}>
        <Plus aria-hidden />
      </PopoverTrigger>
      <PopoverContent side="top" align="start" className="w-[min(20rem,calc(100vw-2rem))] gap-0 p-1.5">
        {vista === "opzioni" ? (
          <div className="grid">
            <button type="button" className={VOCE} onClick={() => setVista("stili")}>
              <Palette className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="grid min-w-0 flex-1">
                <span className="font-semibold">Stile</span>
                <span className="truncate text-[12.5px] text-muted-foreground">{stileScelto ? `In uso: ${stileScelto.titolo}` : "Scrivi seguendo un tuo stile"}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          </div>
        ) : (
          <div className="grid">
            <button type="button" className={cn(VOCE, "text-muted-foreground")} onClick={() => setVista("opzioni")}>
              <ChevronLeft className="size-4 shrink-0" aria-hidden /> I tuoi stili
            </button>
            <div className="my-1 border-t" />
            {stili.length ? (
              <ul className="grid max-h-[min(50vh,18rem)] overflow-y-auto">
                {stili.map((s) => {
                  const scelto = stileScelto?.id === s.id;
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        className={VOCE}
                        aria-pressed={scelto}
                        onClick={() => {
                          onScegli(s);
                          setAperto(false);
                          setVista("opzioni");
                        }}
                      >
                        <span className="grid min-w-0 flex-1">
                          <span className="truncate font-semibold">{s.titolo}</span>
                          {s.descrizione ? <span className="line-clamp-2 text-[12.5px] text-muted-foreground">{s.descrizione}</span> : null}
                        </span>
                        {scelto ? <Check className="size-4 shrink-0" aria-label="in uso" /> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-2.5 py-2 text-[13.5px] text-muted-foreground">Non hai ancora uno stile pronto. Crealo dai video che ti piacciono: Aura impara come sono fatti.</p>
            )}
            <div className="my-1 border-t" />
            <Link to="/area/stili" className={cn(VOCE, "text-muted-foreground")} onClick={() => setAperto(false)}>
              <Settings2 className="size-4 shrink-0" aria-hidden /> {stili.length ? "Gestisci i tuoi stili" : "Crea uno stile"}
            </Link>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
