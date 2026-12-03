import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { formatRelative } from "@/shared/utils/formatDate";
import { useAggiornaPunti, usePuntiSkoolTeam, useSalvaPremio, type PremioLivello } from "../hooks/usePuntiSkool";

/**
 * Lezioni → «Punti e premi Skool» (02/12/2026): i premi dei livelli 5-6-7 che il cliente vede nella sua dashboard
 * con la barra di quanto gli manca, e i membri Skool letti ogni 3 giorni con il cliente abbinato (per email o nome).
 */
export function CardPuntiSkool() {
  const dati = usePuntiSkoolTeam();
  const aggiorna = useAggiornaPunti();
  const [tutti, setTutti] = useState(false);
  const membri = dati.data?.membri ?? [];
  const abbinati = membri.filter((m) => m.cliente_nome);
  const ultima = membri.reduce<string | null>((max, m) => (!max || m.letto_il > max ? m.letto_il : max), null);
  const elenco = tutti ? membri : abbinati;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Punti e premi Skool</CardTitle>
        <CardDescription>
          Ogni cliente vede nella sua dashboard i suoi punti della community e quanto gli manca ai premi dei livelli.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5">
        {dati.isLoading ? <Skeleton className="h-40 w-full" /> : null}
        {dati.isError ? <p className="text-sm text-destructive">Punti e premi non disponibili.</p> : null}

        {dati.data ? (
          <>
            <div className="grid gap-3">
              <h3 className="text-sm font-semibold">Premi</h3>
              {dati.data.premi.map((p) => (
                <RigaPremio key={p.livello} premio={p} />
              ))}
            </div>

            <div className="grid gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">
                  Membri · {abbinati.length} abbinati a un cliente su {membri.length}
                </h3>
                {membri.length > abbinati.length ? (
                  <Button variant="ghost" size="sm" onClick={() => setTutti((v) => !v)}>
                    {tutti ? "Solo i clienti" : "Mostra tutti"}
                  </Button>
                ) : null}
              </div>
              {elenco.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {membri.length === 0 ? "Ancora nessuna lettura: premi «Aggiorna i punti»." : "Nessun membro abbinato a un cliente."}
                </p>
              ) : (
                <ul className="grid divide-y rounded-lg border text-sm">
                  {elenco.map((m) => (
                    <li key={m.skool_user_id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <span className="grid min-w-0">
                        <span className="truncate font-medium">{m.cliente_nome ?? m.nome}</span>
                        {m.cliente_nome ? (
                          <span className="truncate text-xs text-muted-foreground">
                            Su Skool: {m.nome} · per {m.abbinato_con === "email" ? "email" : m.abbinato_con === "nome" ? "nome" : "scelta a mano"}
                          </span>
                        ) : null}
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <Badge variant="outline">Liv. {m.livello}</Badge>
                        <span className="w-16 text-right tabular-nums">{m.punti.toLocaleString("it-IT")} pt</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" size="sm" disabled={aggiorna.isPending} onClick={() => aggiorna.mutate()}>
            <RefreshCw className={aggiorna.isPending ? "animate-spin" : ""} aria-hidden />
            {aggiorna.isPending ? "Sto leggendo Skool…" : "Aggiorna i punti"}
          </Button>
          <span className="text-xs text-muted-foreground">
            {aggiorna.isPending ? "Ci vogliono 4-5 minuti: resta su questa pagina." :`Si aggiornano da soli ogni 3 giorni${ultima ? ` · ultima lettura ${formatRelative(ultima)}` : ""}.`}
          </span>
        </div>
        {aggiorna.data?.senza_membro?.length ? (
          <p className="text-xs text-muted-foreground">
            Clienti senza un membro Skool con la stessa email o lo stesso nome: {aggiorna.data.senza_membro.join(", ")}.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function RigaPremio({ premio }: { premio: PremioLivello }) {
  const salva = useSalvaPremio();
  const [testo, setTesto] = useState(premio.premio ?? "");
  const cambiato = testo.trim() !== (premio.premio ?? "");
  return (
    <form
      className="grid gap-1.5 sm:grid-cols-[10rem_1fr_auto] sm:items-center sm:gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        salva.mutate({ livello: premio.livello, premio: testo });
      }}
    >
      <label htmlFor={`premio-${premio.livello}`} className="text-sm">
        <span className="font-medium">Livello {premio.livello}</span>
        <span className="block text-xs text-muted-foreground">
          {premio.titolo ? `${premio.titolo} · ` : ""}
          {premio.soglia.toLocaleString("it-IT")} punti
        </span>
      </label>
      <Input id={`premio-${premio.livello}`} value={testo} maxLength={300} placeholder="Cosa si sblocca a questo livello?" onChange={(e) => setTesto(e.target.value)} />
      <Button type="submit" size="sm" disabled={!cambiato || salva.isPending}>
        Salva
      </Button>
    </form>
  );
}
