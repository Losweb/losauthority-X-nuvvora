import { ThumbsDown, ThumbsUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { useValutaCoach } from "../hooks/useCoach";
import type { MessaggioCoach } from "../types";

/**
 * 👍/👎 sotto una risposta del coach (29/11/2026). Toccare di nuovo lo stesso pollice toglie il voto.
 * I 👎 arrivano a Wesley nel riepilogo del lunedì (coach-riepilogo), con la domanda.
 */
export function VotoRisposta({ messaggio }: { messaggio: MessaggioCoach }) {
  const valuta = useValutaCoach(messaggio.cliente_id);
  const voto = messaggio.valutazione;
  const vota = (v: 1 | -1) => valuta.mutate({ id: messaggio.id, voto: voto === v ? null : v });
  const base =
    "inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [@media(pointer:coarse)]:size-11";
  return (
    <div className="flex items-center gap-1 md:pl-11" role="group" aria-label="Ti è stata utile questa risposta?">
      <button type="button" className={cn(base, voto === 1 && "bg-muted text-foreground")} aria-pressed={voto === 1} aria-label="Utile" title="Utile" onClick={() => vota(1)}>
        <ThumbsUp className="size-4" aria-hidden fill={voto === 1 ? "currentColor" : "none"} />
      </button>
      <button type="button" className={cn(base, voto === -1 && "bg-muted text-foreground")} aria-pressed={voto === -1} aria-label="Non utile" title="Non utile" onClick={() => vota(-1)}>
        <ThumbsDown className="size-4" aria-hidden fill={voto === -1 ? "currentColor" : "none"} />
      </button>
      {voto === -1 ? <span className="ml-1 text-[13px] text-muted-foreground">Grazie: Wesley lo legge e migliora il coach.</span> : null}
    </div>
  );
}
