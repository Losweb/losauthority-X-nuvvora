import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { NOME_PILASTRO, PILASTRI, type MixPilastri, type Pilastro } from "@stories-forma/forma";
import { cn } from "@/lib/utils";
import { Button } from "@/shared/components/ui/button";
import { cambiaMix, COLORE_PILASTRO, PRESET_MIX, stessoMix } from "../pilastri";

/** La barra a tre colori del mix, con le percentuali sotto. */
export function BarraMix({ mix, etichetta, piccola = false }: { mix: MixPilastri; etichetta?: string; piccola?: boolean }) {
  return (
    <div className="grid gap-1.5">
      {etichetta ? <p className="text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">{etichetta}</p> : null}
      <div className={cn("flex w-full overflow-hidden rounded-full bg-muted", piccola ? "h-2" : "h-3")} role="img" aria-label={PILASTRI.map((p) => `${NOME_PILASTRO[p]} ${mix[p]}%`).join(", ")}>
        {PILASTRI.map((p) => (mix[p] > 0 ? <span key={p} className={cn("h-full transition-[width]", COLORE_PILASTRO[p])} style={{ width: `${mix[p]}%` }} /> : null))}
      </div>
      <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-[13px]">
        {PILASTRI.map((p) => (
          <span key={p} className="inline-flex items-center gap-1.5">
            <span className={cn("size-2 rounded-full", COLORE_PILASTRO[p])} aria-hidden />
            {NOME_PILASTRO[p]} <strong className="tabular-nums">{mix[p]}%</strong>
          </span>
        ))}
      </p>
    </div>
  );
}

/**
 * Quanto spazio dare a valore, connessione e vendita (29/11/2026, richiesta di Wesley: «una barra nella
 * creazione storie: chi inizia 70 valore, 20 connessione, 10 vendita; chi è avviato, in lancio o vuole
 * vendere 40 valore, 40 vendita, 20 connessione»). Due partenze pronte e «Personalizza» a passi di 10.
 */
export function MixStorie({ mix, onChange }: { mix: MixPilastri; onChange: (m: MixPilastri) => void }) {
  const preset = PRESET_MIX.find((p) => stessoMix(p.mix, mix));
  const [personalizza, setPersonalizza] = useState(!preset);

  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {PRESET_MIX.map((p) => (
          <button
            key={p.etichetta}
            type="button"
            aria-pressed={preset?.etichetta === p.etichetta}
            onClick={() => {
              onChange(p.mix);
              setPersonalizza(false);
            }}
            className={cn(
              "grid rounded-xl border px-3 py-2 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
              preset?.etichetta === p.etichetta ? "border-transparent bg-action text-on-action" : "bg-card hover:bg-muted",
            )}
          >
            <span className="text-[14px] font-semibold">{p.etichetta}</span>
            <span className={cn("text-[12px]", preset?.etichetta === p.etichetta ? "opacity-80" : "text-muted-foreground")}>
              {p.mix.valore}/{p.mix.connessione}/{p.mix.vendita} · {p.dettaglio}
            </span>
          </button>
        ))}
        <button
          type="button"
          aria-pressed={personalizza}
          onClick={() => setPersonalizza((v) => !v)}
          className={cn("col-span-2 rounded-xl border px-3 py-2 text-[14px] font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring sm:col-span-1", !preset ? "border-transparent bg-action text-on-action" : "bg-card hover:bg-muted")}
        >
          Personalizza
        </button>
      </div>

      <BarraMix mix={mix} />

      {personalizza ? (
        <ul className="grid gap-1.5">
          {PILASTRI.map((p: Pilastro) => (
            <li key={p} className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-1.5">
              <span className="inline-flex items-center gap-2 text-[14px] font-semibold">
                <span className={cn("size-2.5 rounded-full", COLORE_PILASTRO[p])} aria-hidden />
                {NOME_PILASTRO[p]}
              </span>
              <span className="flex items-center gap-1.5">
                <Button type="button" variant="outline" size="icon-sm" aria-label={`Meno ${NOME_PILASTRO[p].toLowerCase()}`} disabled={mix[p] <= 0} onClick={() => onChange(cambiaMix(mix, p, -10))}>
                  <Minus aria-hidden />
                </Button>
                <span className="w-11 text-center text-[15px] font-semibold tabular-nums">{mix[p]}%</span>
                <Button type="button" variant="outline" size="icon-sm" aria-label={`Più ${NOME_PILASTRO[p].toLowerCase()}`} disabled={mix[p] >= 100} onClick={() => onChange(cambiaMix(mix, p, 10))}>
                  <Plus aria-hidden />
                </Button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
