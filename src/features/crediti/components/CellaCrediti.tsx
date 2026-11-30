import { cn } from "@/lib/utils";
import type { CreditiMese } from "../hooks/useCreditiAura";

/**
 * Gestionale → lista Clienti, colonna «Crediti» (30/11/2026): quanti crediti di Aura ha usato
 * il cliente questo mese su quanti ne ha. Dall'80 % in ambra. L'account del team non ha limite.
 */
export function CellaCrediti({ crediti, illimitato = false }: { crediti: CreditiMese | undefined; illimitato?: boolean }) {
  if (!crediti) return <span className="text-muted-foreground">—</span>;
  if (illimitato) {
    return (
      <span className="grid gap-0.5 text-muted-foreground">
        <span className="text-sm tabular-nums">{crediti.usati}</span>
        <span className="text-xs">senza limite</span>
      </span>
    );
  }
  const quota = crediti.limite > 0 ? Math.min(1, crediti.usati / crediti.limite) : 1;
  const alto = quota >= 0.8;
  return (
    <span className="grid w-24 gap-1" aria-label={`${crediti.usati} crediti usati su ${crediti.limite} questo mese`}>
      <span className={cn("text-sm tabular-nums", alto ? "font-semibold text-amber-600 dark:text-amber-400" : "text-muted-foreground")}>
        {crediti.usati} / {crediti.limite}
      </span>
      <span className="h-1 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
        <span className={cn("block h-full rounded-full", alto ? "bg-amber-500" : "bg-primary")} style={{ width: `${Math.round(quota * 100)}%` }} />
      </span>
    </span>
  );
}
