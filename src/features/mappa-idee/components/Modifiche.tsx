import { useState, type FormEvent, type ReactNode } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * I comandi per correggere la mappa a mano (30/11/2026, richiesta di Wesley: «un simbolo nell'angolo con
 * una matita, sul lato un "+" per aggiungere rami»). Sul computer compaiono passando sopra il box
 * (`group`), in modalità «Modifica» sempre (anche sul telefono, dove non c'è il passaggio del mouse).
 */
const visibile = (sempre: boolean) => (sempre ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 pointer-coarse:hidden");

/** Il riquadrino piccolo con il campo: per correggere un testo o scriverne uno nuovo. */
function Campo({ etichetta, iniziale, max, conferma, onSalva, onElimina, eliminaTesto }: {
  etichetta: string;
  iniziale: string;
  max: number;
  conferma: string;
  onSalva: (t: string) => void;
  onElimina?: () => void;
  /** Cosa si perde eliminando (per i rami con parole): chiede una seconda conferma. */
  eliminaTesto?: string;
}) {
  const [testo, setTesto] = useState(iniziale);
  const [sicuro, setSicuro] = useState(false);
  const invia = (e: FormEvent) => {
    e.preventDefault();
    if (testo.trim()) onSalva(testo.trim());
  };
  return (
    <form onSubmit={invia} className="grid gap-2">
      <label className="text-[12px] font-medium text-muted-foreground">
        {etichetta}
        <Input autoFocus className="mt-1 h-8 text-[13px]" maxLength={max} value={testo} onChange={(e) => setTesto(e.target.value)} />
      </label>
      <div className="flex items-center gap-1.5">
        <Button type="submit" size="sm" disabled={!testo.trim()}>
          {conferma}
        </Button>
        {onElimina ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="ml-auto text-destructive hover:text-destructive"
            onClick={() => (eliminaTesto && !sicuro ? setSicuro(true) : onElimina())}
          >
            <Trash2 aria-hidden /> {sicuro ? "Sicuro?" : "Elimina"}
          </Button>
        ) : null}
      </div>
      {sicuro && eliminaTesto ? <p className="text-[12px] text-muted-foreground">{eliminaTesto}</p> : null}
    </form>
  );
}

interface MatitaProps {
  etichetta: string;
  valore: string;
  max: number;
  sempre: boolean;
  onSalva: (t: string) => void;
  onElimina?: () => void;
  eliminaTesto?: string;
  /** Per le parole: fa partire un ramo nuovo da questo box («+ Ramo da qui»). */
  onAggiungiSotto?: (t: string) => void;
  maxSotto?: number;
  className?: string;
}

/** La matita nell'angolo di un box: apre il campo per correggere il testo (ed eliminare il box, o farne partire un ramo). */
export function Matita({ etichetta, valore, max, sempre, onSalva, onElimina, eliminaTesto, onAggiungiSotto, maxSotto = 60, className }: MatitaProps) {
  const [aperto, setAperto] = useState(false);
  const [sotto, setSotto] = useState(false);
  return (
    <Popover
      open={aperto}
      onOpenChange={(v) => {
        setAperto(v);
        if (!v) setSotto(false);
      }}
    >
      <PopoverTrigger
        aria-label={`Modifica «${valore}»`}
        className={cn(
          "absolute -top-2 -right-2 z-10 grid size-6 place-items-center rounded-full border bg-card text-muted-foreground shadow-sm transition-opacity hover:text-foreground pointer-coarse:size-7",
          visibile(sempre),
          className,
        )}
      >
        <Pencil className="size-3" aria-hidden />
      </PopoverTrigger>
      <PopoverContent className="w-60 p-3">
        {aperto && sotto && onAggiungiSotto ? (
          <Campo
            key="sotto"
            etichetta={`Nuovo ramo da «${valore}»`}
            iniziale=""
            max={maxSotto}
            conferma="Aggiungi"
            onSalva={(t) => {
              onAggiungiSotto(t);
              setAperto(false);
              setSotto(false);
            }}
          />
        ) : aperto ? (
          <div className="grid gap-2.5">
            <Campo
              etichetta={etichetta}
              iniziale={valore}
              max={max}
              conferma="Salva"
              onSalva={(t) => {
                onSalva(t);
                setAperto(false);
              }}
              onElimina={
                onElimina
                  ? () => {
                      onElimina();
                      setAperto(false);
                    }
                  : undefined
              }
              eliminaTesto={eliminaTesto}
            />
            {onAggiungiSotto ? (
              <button type="button" className="inline-flex items-center gap-1 justify-self-start border-t pt-2 text-[12px] font-medium text-muted-foreground hover:text-foreground" onClick={() => setSotto(true)}>
                <Plus className="size-3.5" aria-hidden /> Ramo da qui
              </button>
            ) : null}
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

interface PiuProps {
  etichetta: string;
  max: number;
  sempre: boolean;
  onAggiungi: (t: string) => void;
  className?: string;
  /** Il contenuto del tasto (di base il «+» tondo). */
  children?: ReactNode;
}

/** Il «+» sul lato di un box: apre il campo per aggiungere un ramo o una parola. */
export function Piu({ etichetta, max, sempre, onAggiungi, className, children }: PiuProps) {
  const [aperto, setAperto] = useState(false);
  return (
    <Popover open={aperto} onOpenChange={setAperto}>
      <PopoverTrigger
        aria-label={etichetta}
        title={etichetta}
        className={cn(
          children ? "" : "grid size-6 place-items-center rounded-full border bg-card text-muted-foreground shadow-sm transition-opacity hover:bg-foreground hover:text-background pointer-coarse:size-7",
          children ? "" : visibile(sempre),
          className,
        )}
      >
        {children ?? <Plus className="size-3.5" aria-hidden />}
      </PopoverTrigger>
      <PopoverContent className="w-60 p-3">
        {aperto ? (
          <Campo
            etichetta={etichetta}
            iniziale=""
            max={max}
            conferma="Aggiungi"
            onSalva={(t) => {
              onAggiungi(t);
              setAperto(false);
            }}
          />
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
