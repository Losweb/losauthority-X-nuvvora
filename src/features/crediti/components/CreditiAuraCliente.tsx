import { useState } from "react";
import { Coins } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { cn } from "@/lib/utils";
import { dataRicarica, nomeMese, useAggiungiCrediti, useCreditiAura, useCreditiMesi } from "../hooks/useCreditiAura";

/**
 * Gestionale → scheda cliente → Impostazioni: i crediti di Aura del cliente questo mese
 * e il modulo per aggiungerne (valgono fino alla ricarica del 1°; un numero negativo li toglie).
 * Sotto, mese per mese, quanti ne ha usati (30/11/2026, Wesley: «così so ogni mese quanto hanno usato»).
 */
export function CreditiAuraCliente({ clienteId }: { clienteId: string }) {
  const { data, isLoading } = useCreditiAura(clienteId);
  const aggiungi = useAggiungiCrediti(clienteId);
  const [crediti, setCrediti] = useState("100");
  const [nota, setNota] = useState("");
  const numero = Number.parseInt(crediti, 10);
  const valido = Number.isFinite(numero) && numero !== 0 && Math.abs(numero) <= 100000;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Crediti di Aura</CardTitle>
        <CardDescription>1 credito = 1 centesimo di costo. 1000 al mese, si ricaricano il 1°.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {isLoading ? (
          <span className="text-sm text-muted-foreground">Carico…</span>
        ) : data ? (
          data.illimitato ? (
            <span className="text-sm text-muted-foreground">Account del team: nessun limite ({data.usati} usati questo mese).</span>
          ) : (
            <span className="text-sm">
              <strong className="tabular-nums">{data.residui}</strong> rimasti di {data.limite} · {data.usati} usati · ricarica il {dataRicarica(data.ricarica)}
            </span>
          )
        ) : null}
        {data && !data.illimitato ? (
          <form
            className="grid gap-2 border-t pt-3 sm:grid-cols-[110px_1fr_auto] sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              if (!valido) return;
              aggiungi.mutate({ crediti: numero, nota: nota.trim() || undefined }, { onSuccess: () => setNota("") });
            }}
          >
            <div className="grid gap-1">
              <Label htmlFor="crediti-n">Crediti</Label>
              <Input id="crediti-n" type="number" inputMode="numeric" value={crediti} onChange={(e) => setCrediti(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="crediti-nota">Nota (facoltativa)</Label>
              <Input id="crediti-nota" value={nota} maxLength={200} placeholder="Es. lancio del nuovo servizio" onChange={(e) => setNota(e.target.value)} />
            </div>
            <Button type="submit" size="sm" disabled={!valido || aggiungi.isPending}>
              <Coins aria-hidden />
              {aggiungi.isPending ? "Aggiungo…" : "Aggiungi"}
            </Button>
          </form>
        ) : null}
        <StoricoCrediti clienteId={clienteId} illimitato={data?.illimitato ?? false} />
      </CardContent>
    </Card>
  );
}

/** I mesi dal primo in cui ha usato Aura (al massimo gli ultimi 12), dal più recente. */
function StoricoCrediti({ clienteId, illimitato }: { clienteId: string; illimitato: boolean }) {
  const { data } = useCreditiMesi(clienteId);
  if (!data) return null;
  // Il più vecchio con un uso (la lista va dal più recente al più vecchio).
  let primo = -1;
  data.forEach((m, i) => {
    if (m.usati > 0) primo = i;
  });
  if (primo < 0) return <p className="border-t pt-3 text-sm text-muted-foreground">Non ha ancora usato Aura.</p>;
  const mesi = data.slice(0, primo + 1);
  return (
    <div className="grid gap-2 border-t pt-3">
      <h3 className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Mese per mese</h3>
      <ul className="grid gap-2">
        {mesi.map((m, i) => {
          const quota = m.limite > 0 ? Math.min(1, m.usati / m.limite) : 1;
          const alto = !illimitato && quota >= 0.8;
          return (
            <li key={m.mese} className="grid grid-cols-[8.5rem_1fr_auto] items-center gap-3 text-sm">
              <span className={cn("capitalize", i === 0 ? "font-medium" : "text-muted-foreground")}>
                {nomeMese(m.mese)}
                {i === 0 ? <span className="sr-only"> (in corso)</span> : null}
              </span>
              <span className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                {illimitato ? null : (
                  <span className={cn("block h-full rounded-full", alto ? "bg-amber-500" : "bg-primary")} style={{ width: `${Math.round(quota * 100)}%` }} />
                )}
              </span>
              <span className={cn("tabular-nums", alto ? "font-semibold text-amber-600 dark:text-amber-400" : "text-muted-foreground")}>
                {illimitato ? `${m.usati} usati` : `${m.usati} / ${m.limite}`}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
